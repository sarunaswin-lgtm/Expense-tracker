import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Plus,
  PieChart,
  CalendarClock,
  Receipt,
  ArrowUpRight,
  Flame
} from 'lucide-react';

export function OverviewCards({
  metrics,
  paymentMethodBreakdown = {},
  defaultHideBalance = false,
  loading,
  currency = 'INR',
  onOpenAddModal,
  onSelectTab
}) {
  const [showBalance, setShowBalance] = useState(!defaultHideBalance);
  const sym = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[currency] || '₹';

  const {
    effectiveIncome = 65000,
    totalExpenses = 0,
    totalFixedCosts = 0,
    wasteExpenses = 0,
    wastePercentage = 0,
    remainingBalance = 0,
    burnRatePerDay = 0,
    safeDailyAllowance = 0,
    daysLeftInMonth = 15,
    savingsRatePercent = 0
  } = metrics || {};

  const percentSpent = Math.min(100, Math.round((totalExpenses / (effectiveIncome || 1)) * 100));

  const formatAmount = (val) => {
    if (!showBalance) return '••••••';
    if (loading && !metrics) return '—';
    return `${sym}${Number(val).toLocaleString()}`;
  };

  return (
    <div className="space-y-4">

      {/* 1. BALANCE CARD */}
      <div className="rounded-2xl p-5 sm:p-6 bg-gradient-to-b from-[#1a1a20] to-[#111114] border border-zinc-800 border-t-zinc-700/60 shadow-lg space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Money Left
            </div>
            <div className={`text-3xl sm:text-4xl font-semibold tracking-tight tabular mt-1 ${
              remainingBalance < 0 ? 'text-rose-400' : 'text-zinc-50'
            }`}>
              {formatAmount(remainingBalance)}
            </div>
          </div>

          <button
            onClick={() => setShowBalance(!showBalance)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors"
          >
            {showBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showBalance ? 'Hide' : 'Show'}</span>
          </button>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                percentSpent > 85 ? 'bg-rose-500' : 'bg-zinc-100'
              }`}
              style={{ width: `${percentSpent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular">
            <span>{percentSpent}% used</span>
            <span>{daysLeftInMonth} days left • {savingsRatePercent}% saved</span>
          </div>
        </div>

        {/* 3-Column Summary */}
        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-zinc-800/80">
          <div>
            <div className="text-[11px] text-zinc-500">Income</div>
            <div className="text-sm font-semibold text-zinc-100 tabular mt-0.5">{formatAmount(effectiveIncome)}</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Spent</div>
            <div className="text-sm font-semibold text-zinc-100 tabular mt-0.5">{formatAmount(totalExpenses)}</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Monthly Bills</div>
            <div className="text-sm font-semibold text-zinc-100 tabular mt-0.5">{formatAmount(totalFixedCosts)}</div>
          </div>
        </div>
      </div>

      {/* 2. KEY METRICS ROW */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-zinc-500 font-medium">Daily Limit</div>
          <div className="text-lg font-semibold text-emerald-400 tabular mt-1">
            {formatAmount(safeDailyAllowance)}
            <span className="text-xs text-zinc-500 font-normal">/day</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular">
            Avg: {formatAmount(burnRatePerDay)}/day
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-zinc-500 font-medium">Extra / Waste</span>
            <Flame className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-lg font-semibold text-rose-400 tabular mt-1">
            {formatAmount(wasteExpenses)}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 tabular">
            {wastePercentage.toFixed(0)}% of spent
          </div>
        </div>
      </div>

      {/* 3. SIMPLE 4-ITEM QUICK ACTIONS */}
      <div className="grid grid-cols-4 gap-2.5">
        <QuickAction icon={<Plus className="w-4 h-4" />} label="Add" onClick={onOpenAddModal} primary />
        <QuickAction icon={<PieChart className="w-4 h-4" />} label="Reports" onClick={() => onSelectTab?.('analytics')} />
        <QuickAction icon={<CalendarClock className="w-4 h-4" />} label="Bills" onClick={() => onSelectTab?.('recurring')} />
        <QuickAction icon={<Receipt className="w-4 h-4" />} label="History" onClick={() => onSelectTab?.('transactions')} />
      </div>

      {/* 4. PAID USING */}
      {Object.keys(paymentMethodBreakdown || {}).length > 0 && (
        <div className="glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Paid Using</span>
            <button
              onClick={() => onSelectTab?.('transactions')}
              className="text-[11px] text-zinc-400 hover:text-zinc-200 flex items-center gap-0.5"
            >
              <span>See all</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Object.entries(paymentMethodBreakdown).map(([mode, total]) => (
              <div key={mode} className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800/80">
                <div className="text-[11px] text-zinc-500">{mode}</div>
                <div className="text-sm font-semibold text-zinc-100 tabular mt-0.5">{formatAmount(total)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function QuickAction({ icon, label, onClick, primary = false }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center py-3 px-2 rounded-2xl border transition-colors active:scale-95 ${
        primary
          ? 'bg-zinc-100 border-zinc-100 text-zinc-950 hover:bg-white'
          : 'bg-[#121216] border-zinc-800 text-zinc-200 hover:border-zinc-700'
      }`}
    >
      <div className="mb-1">{icon}</div>
      <span className="text-[11px] font-medium">{label}</span>
    </button>
  );
}
