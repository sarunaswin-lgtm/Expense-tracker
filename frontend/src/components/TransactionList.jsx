import React, { useState, useRef, useMemo } from 'react';
import {
  Search,
  Flame,
  Trash2,
  Plus,
  Upload,
  Download,
  Calendar
} from 'lucide-react';

const CATEGORY_ICONS = {
  Food: '🍔',
  Shopping: '🛍️',
  Bills: '⚡',
  Travel: '✈️',
  Investments: '📈',
  Entertainment: '🎬',
  Health: '💊',
  Other: '📦',
  Salary: '💼',
  Income: '💰'
};

function parseBankCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const rows = [];
  for (const line of lines) {
    const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length < 3) continue;
    const dateCol = cols.find((c) => /^\d{4}-\d{2}-\d{2}$/.test(c) || /^\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}$/.test(c));
    if (!dateCol) continue;
    let isoDate = dateCol;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateCol)) {
      const parts = dateCol.split(/[/\-]/);
      const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
      isoDate = `${y}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    const nums = cols.map((c) => Number(c.replace(/[₹,\s]/g, ''))).filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length === 0) continue;
    const lower = line.toLowerCase();
    const isIncome = lower.includes('credit') || lower.includes('salary') || lower.includes(' cr');
    const notes = cols.reduce((a, b) => (b.length > a.length ? b : a), '').slice(0, 80);
    rows.push({
      date: isoDate,
      amount: nums[0],
      type: isIncome ? 'income' : 'expense',
      category: isIncome ? 'Salary' : lower.includes('swiggy') || lower.includes('zomato') || lower.includes('food') ? 'Food' : lower.includes('rent') || lower.includes('bill') ? 'Bills' : 'Other',
      is_waste: !isIncome && (lower.includes('swiggy') || lower.includes('zomato')),
      payment_method: 'Bank',
      notes
    });
  }
  return rows;
}

function formatMonthHeading(ym) {
  if (!ym || ym.length < 7) return 'Other';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function TransactionList({ transactions = [], onDelete, onOpenAddModal, onBulkImport, currency = 'INR' }) {
  const sym = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[currency] || '₹';

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'expense' | 'income' | 'waste'
  const [monthFilter, setMonthFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const csvInputRef = useRef(null);

  const availableMonths = useMemo(() => {
    return Array.from(
      new Set(transactions.map((t) => (t.date ? t.date.slice(0, 7) : null)).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const handleCsvPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !onBulkImport) return;
    const text = await file.text();
    const parsed = parseBankCsv(text);
    onBulkImport(parsed, file.name);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const header = 'Date,Type,Category,PaymentMethod,Amount,Waste,Notes\n';
    const body = transactions
      .map(
        (t) =>
          `${t.date},${t.type},${t.category},${t.payment_method || 'UPI'},${t.amount},${Boolean(t.is_waste)},"${(t.notes || '').replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WealthPulse_History_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyQuickDate = (mode) => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    if (mode === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
      setMonthFilter('all');
    } else if (mode === 'week') {
      const weekAgo = new Date(today.getTime() - 6 * 86400000).toISOString().split('T')[0];
      setFromDate(weekAgo);
      setToDate(todayStr);
      setMonthFilter('all');
    } else {
      setFromDate('');
      setToDate('');
      setMonthFilter('all');
    }
  };

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      const matchSearch =
        !search.trim() ||
        (t.notes && t.notes.toLowerCase().includes(search.toLowerCase())) ||
        (t.category && t.category.toLowerCase().includes(search.toLowerCase()));
      if (!matchSearch) return false;

      if (filterType === 'waste' && !t.is_waste) return false;
      if (filterType === 'expense' && t.type !== 'expense') return false;
      if (filterType === 'income' && t.type !== 'income') return false;

      if (monthFilter !== 'all' && (!t.date || !t.date.startsWith(monthFilter))) return false;
      if (fromDate && (!t.date || t.date < fromDate)) return false;
      if (toDate && (!t.date || t.date > toDate)) return false;

      return true;
    });
  }, [transactions, search, filterType, monthFilter, fromDate, toDate]);

  // Group filtered transactions month-by-month
  const groupedByMonth = useMemo(() => {
    const map = new Map();
    for (const tx of filtered) {
      const ym = tx.date ? tx.date.slice(0, 7) : 'Other';
      if (!map.has(ym)) {
        map.set(ym, { month: ym, items: [], spent: 0, income: 0 });
      }
      const g = map.get(ym);
      g.items.push(tx);
      if (tx.type === 'income') g.income += Number(tx.amount);
      else g.spent += Number(tx.amount);
    }
    return Array.from(map.values()).sort((a, b) => b.month.localeCompare(a.month));
  }, [filtered]);

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
        <div>
          <h3 className="font-semibold text-base text-zinc-100">History</h3>
          <p className="text-xs text-zinc-500">{filtered.length} transactions (grouped month by month)</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={csvInputRef} type="file" accept=".csv,text/csv" onChange={handleCsvPick} className="hidden" />
          <button
            onClick={() => csvInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-zinc-400" />
            <span>Import CSV</span>
          </button>
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-zinc-400" />
            <span>Export</span>
          </button>
          <button
            onClick={onOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Search + Type Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shop, item, or category..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-600"
          />
        </div>

        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1 text-xs">
          {[
            { id: 'all', label: 'All' },
            { id: 'expense', label: 'Spent' },
            { id: 'income', label: 'Income' },
            { id: 'waste', label: 'Extra/Waste' }
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setFilterType(pill.id)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                filterType === pill.id
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Month & Date-Wise Filter Bar */}
      <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Calendar className="w-3.5 h-3.5" />
            <span>Filter by Month or Date</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <button onClick={() => applyQuickDate('today')} className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200">
              Today
            </button>
            <button onClick={() => applyQuickDate('week')} className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200">
              Last 7 Days
            </button>
            {(fromDate || toDate || monthFilter !== 'all') && (
              <button onClick={() => applyQuickDate('clear')} className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300">
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200"
          >
            <option value="all">All Months</option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>{formatMonthHeading(ym)}</option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 shrink-0">From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-zinc-200"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 shrink-0">To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-zinc-200"
            />
          </div>
        </div>
      </div>

      {/* Month-by-Month Grouped Transactions */}
      <div className="space-y-5">
        {groupedByMonth.length === 0 ? (
          <div className="text-center py-10 text-zinc-500 text-xs">
            No transactions found for this filter.
          </div>
        ) : (
          groupedByMonth.map((group) => (
            <div key={group.month} className="space-y-2">
              {/* Month Summary Header */}
              <div className="flex items-center justify-between px-1 py-1.5 border-b border-zinc-800/80">
                <span className="text-xs font-semibold text-zinc-200">
                  {formatMonthHeading(group.month)}
                </span>
                <div className="flex items-center gap-3 text-[11px] tabular">
                  {group.income > 0 && (
                    <span className="text-emerald-400 font-medium">+{sym}{group.income.toLocaleString()}</span>
                  )}
                  <span className="text-zinc-400 font-medium">Spent: {sym}{group.spent.toLocaleString()}</span>
                </div>
              </div>

              {/* Transactions in that Month */}
              {group.items.map((t) => {
                const icon = CATEGORY_ICONS[t.category] || '📦';
                const isExpense = t.type === 'expense';
                return (
                  <div
                    key={t.id}
                    className={`p-3 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      t.is_waste
                        ? 'bg-[#181114] border-rose-500/20'
                        : 'bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-zinc-800/80 flex items-center justify-center text-base shrink-0">
                        {icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-medium text-zinc-100 truncate">
                            {t.notes || t.category}
                          </span>
                          {t.is_waste && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 flex items-center gap-1 shrink-0">
                              <Flame className="w-2.5 h-2.5" />
                              Extra
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5">
                          <span>{t.category}</span>
                          <span>•</span>
                          <span className="tabular">{t.date}</span>
                          <span>•</span>
                          <span className="text-zinc-400">{t.payment_method || 'UPI'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className={`text-xs sm:text-sm font-semibold tabular ${
                        isExpense ? (t.is_waste ? 'text-rose-400' : 'text-zinc-100') : 'text-emerald-400'
                      }`}>
                        {isExpense ? '-' : '+'}{sym}{Number(t.amount).toLocaleString()}
                      </div>
                      <button
                        onClick={() => onDelete(t.id)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
