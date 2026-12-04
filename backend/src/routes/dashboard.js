import express from 'express';
import { getProfile, getTransactions, getRecurringBills, updateProfile } from '../db.js';

const router = express.Router();

router.get('/summary', async (req, res) => {
  try {
    const profile = await getProfile();
    const transactions = await getTransactions();
    const recurringBills = await getRecurringBills();

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const currentMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

    // Collect distinct YYYY-MM months present in transactions (descending)
    const availableMonths = Array.from(
      new Set(
        transactions
          .map(t => (t.date && t.date.length >= 7 ? t.date.slice(0, 7) : null))
          .filter(Boolean)
      )
    ).sort((a, b) => b.localeCompare(a));

    if (!availableMonths.includes(currentMonthPrefix)) {
      availableMonths.unshift(currentMonthPrefix);
    }

    // Determine active month filter: explicit query (?month=YYYY-MM or ?month=all),
    // otherwise current month if it has transactions, else latest month with data.
    const requestedMonth = typeof req.query.month === 'string' ? req.query.month.trim() : '';
    let selectedMonth = currentMonthPrefix;
    if (requestedMonth === 'all') {
      selectedMonth = 'all';
    } else if (/^\d{4}-\d{2}$/.test(requestedMonth)) {
      selectedMonth = requestedMonth;
    } else {
      const hasCurrentMonthTxs = transactions.some(t => t.date && t.date.startsWith(currentMonthPrefix));
      if (!hasCurrentMonthTxs && availableMonths.length > 1) {
        selectedMonth = availableMonths[1];
      }
    }

    let year = currentYear;
    let month = currentMonth;
    let totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    let currentDay = now.getDate();

    if (selectedMonth !== 'all') {
      const [yStr, mStr] = selectedMonth.split('-');
      year = Number(yStr);
      month = Number(mStr) - 1;
      totalDaysInMonth = new Date(year, month + 1, 0).getDate();
      currentDay = selectedMonth === currentMonthPrefix ? now.getDate() : totalDaysInMonth;
    }

    const daysLeftInMonth = selectedMonth === currentMonthPrefix ? Math.max(1, totalDaysInMonth - currentDay) : 1;
    const daysPassed = Math.max(1, currentDay);

    const salary = Number(profile?.monthly_salary) || 50000;
    const currency = profile?.currency || 'INR';

    const monthlyTxs = selectedMonth === 'all'
      ? transactions
      : transactions.filter(t => t.date && t.date.startsWith(selectedMonth));

    // Calculate totals
    let totalExpenses = 0;
    let extraIncome = 0;
    let wasteExpenses = 0;
    let wasteCount = 0;
    const categoryTotals = {};
    const paymentMethodTotals = {};
    const dailySpendMap = {};

    if (selectedMonth !== 'all') {
      for (let d = 1; d <= currentDay; d++) {
        const dayKey = `${selectedMonth}-${String(d).padStart(2, '0')}`;
        dailySpendMap[dayKey] = { date: dayKey, day: d, total: 0, waste: 0, essential: 0 };
      }
    }

    monthlyTxs.forEach(tx => {
      const amt = Number(tx.amount);
      if (tx.type === 'expense') {
        totalExpenses += amt;
        categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + amt;
        const pm = tx.payment_method || 'UPI';
        paymentMethodTotals[pm] = (paymentMethodTotals[pm] || 0) + amt;

        if (tx.is_waste) {
          wasteExpenses += amt;
          wasteCount++;
        }

        const key = tx.date;
        if (key) {
          if (!dailySpendMap[key]) {
            dailySpendMap[key] = { date: key, day: selectedMonth === 'all' ? key.slice(5) : Number(key.slice(8, 10)), total: 0, waste: 0, essential: 0 };
          }
          dailySpendMap[key].total += amt;
          if (tx.is_waste) {
            dailySpendMap[key].waste += amt;
          } else {
            dailySpendMap[key].essential += amt;
          }
        }
      } else if (tx.type === 'income') {
        // Additional income outside base monthly salary
        if (tx.category && tx.category.toLowerCase() !== 'salary') {
          extraIncome += amt;
        }
      }
    });

    // Active fixed recurring expenses
    const activeRecurring = recurringBills.filter(b => b.is_active);
    const totalFixedCosts = activeRecurring.reduce((sum, b) => sum + Number(b.amount), 0);

    // Effective income is user's monthly salary + any extra logged income
    const effectiveIncome = salary + extraIncome;
    const remainingBalance = effectiveIncome - totalExpenses;
    const wastePercentage = totalExpenses > 0 ? (wasteExpenses / totalExpenses) * 100 : 0;
    const burnRatePerDay = Math.round(totalExpenses / daysPassed);
    const safeDailyAllowance = Math.max(0, Math.round(remainingBalance / daysLeftInMonth));
    const projectedTotalExpense = selectedMonth === currentMonthPrefix
      ? Math.round(totalExpenses + (burnRatePerDay * daysLeftInMonth))
      : Math.round(totalExpenses);
    const projectedMonthEndBalance = Math.round(effectiveIncome - projectedTotalExpense);

    // Sorted categories
    const categoryList = Object.entries(categoryTotals)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Daily chart data
    const dailyTrend = Object.values(dailySpendMap).sort((a, b) => a.date.localeCompare(b.date));

    // Top recent waste transactions
    const recentWasteTxs = monthlyTxs.filter(t => t.is_waste).slice(0, 5);

    res.json({
      success: true,
      data: {
        profile,
        currency,
        selectedMonth,
        availableMonths,
        metrics: {
          salary,
          effectiveIncome,
          totalExpenses,
          totalFixedCosts,
          wasteExpenses,
          wasteCount,
          wastePercentage,
          remainingBalance,
          burnRatePerDay,
          safeDailyAllowance,
          projectedMonthEndBalance,
          daysPassed,
          daysLeftInMonth,
          totalDaysInMonth,
          savingsRatePercent: Math.max(0, Math.round(((effectiveIncome - totalExpenses) / effectiveIncome) * 100))
        },
        recurringBills,
        categoryBreakdown: categoryList,
        paymentMethodBreakdown: paymentMethodTotals,
        dailyTrend,
        recentWasteTxs
      }
    });
  } catch (err) {
    console.error('Error fetching dashboard summary:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update user profile/salary
router.patch('/profile', async (req, res) => {
  try {
    const updated = await updateProfile(req.body);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
