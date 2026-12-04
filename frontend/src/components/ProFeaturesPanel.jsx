import React, { useState } from 'react';
import {
  Target,
  Users,
  History,
  Plus,
  CheckCircle2,
  Trash2,
  Search,
  AlertTriangle,
  PiggyBank
} from 'lucide-react';

const CATEGORIES = ['Food', 'Shopping', 'Bills', 'Travel', 'Investments', 'Entertainment', 'Health', 'Other'];

export function BudgetsAndGoalsPanel({
  budgets = [],
  goals = [],
  categoryBreakdown = [],
  currency = 'INR',
  onSaveBudget,
  onAddGoal,
  onContributeGoal,
  onDeleteGoal
}) {
  const sym = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[currency] || '₹';
  const [cat, setCat] = useState('Food');
  const [limit, setLimit] = useState('6000');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const spentMap = Object.fromEntries(categoryBreakdown.map(c => [c.name, c.value]));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Category Budgets */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="font-bold text-base text-white">Category Monthly Budgets</h3>
            <p className="text-xs text-slate-400">Visual alerts at 80% warning and 100% overspend</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          >
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder={`Limit (${sym})`}
            className="flex-1 min-w-[110px] bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          />
          <button
            onClick={() => { if (Number(limit) > 0) onSaveBudget(cat, Number(limit)); }}
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
          >
            Set Limit
          </button>
        </div>

        <div className="space-y-3">
          {budgets.length === 0 && <p className="text-xs text-slate-500">No category budgets set yet.</p>}
          {budgets.map(b => {
            const spent = spentMap[b.category] || 0;
            const pct = b.monthly_limit > 0 ? Math.round((spent / b.monthly_limit) * 100) : 0;
            const barColor = pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-emerald-400';
            const textColor = pct >= 100 ? 'text-rose-400' : pct >= 80 ? 'text-amber-300' : 'text-emerald-400';

            return (
              <div key={b.category} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-white">{b.category}</span>
                  <span className={textColor}>{sym}{spent.toLocaleString()} / {sym}{Number(b.monthly_limit).toLocaleString()} ({pct}%)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className={`h-full ${barColor} transition-all`} style={{ width: `${Math.min(100, pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Savings Goals */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <PiggyBank className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="font-bold text-base text-white">Savings Goals & Jars</h3>
            <p className="text-xs text-slate-400">Emergency fund, gadgets, travel targets</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Goal name (e.g. Emergency Fund)"
            className="flex-1 min-w-[140px] bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            placeholder={`Target (${sym})`}
            className="w-28 bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          />
          <button
            onClick={() => {
              if (goalTitle.trim() && Number(goalTarget) > 0) {
                onAddGoal({ title: goalTitle.trim(), target_amount: Number(goalTarget) });
                setGoalTitle('');
                setGoalTarget('');
              }
            }}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Create
          </button>
        </div>

        <div className="space-y-3">
          {goals.length === 0 && <p className="text-xs text-slate-500">Create your first savings jar above.</p>}
          {goals.map(g => {
            const pct = g.target_amount > 0 ? Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100)) : 0;
            return (
              <div key={g.id} className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">{g.title}</div>
                    <div className="text-xs text-cyan-400 font-semibold">
                      {sym}{Number(g.saved_amount).toLocaleString()} / {sym}{Number(g.target_amount).toLocaleString()} ({pct}%)
                    </div>
                  </div>
                  <button onClick={() => onDeleteGoal(g.id)} className="text-slate-500 hover:text-rose-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex gap-2">
                  {[500, 1000, 5000].map(amt => (
                    <button
                      key={amt}
                      onClick={() => onContributeGoal(g.id, amt)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white"
                    >
                      +{sym}{amt.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SplitsPanel({ splits = [], currency = 'INR', onAddSplit, onSettleSplit, onDeleteSplit }) {
  const sym = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[currency] || '₹';
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState('OWED_TO_ME');
  const [notes, setNotes] = useState('');

  const owedToMe = splits.filter(s => !s.is_settled && s.direction === 'OWED_TO_ME').reduce((a, b) => a + Number(b.amount), 0);
  const iOwe = splits.filter(s => !s.is_settled && s.direction === 'I_OWE').reduce((a, b) => a + Number(b.amount), 0);

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-400" />
          <div>
            <h3 className="font-bold text-base text-white">Split Bills & Lend / Borrow</h3>
            <p className="text-xs text-slate-400">Track who owes you and whom you need to pay back</p>
          </div>
        </div>
        <div className="flex gap-3 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
            Owed to you: {sym}{owedToMe.toLocaleString()}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-bold">
            You owe: {sym}{iOwe.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
          className="bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
        >
          <option value="OWED_TO_ME">Friend Owes Me</option>
          <option value="I_OWE">I Owe Friend</option>
        </select>
        <input
          type="text"
          value={person}
          onChange={(e) => setPerson(e.target.value)}
          placeholder="Friend Name"
          className="bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
        />
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={`Amount (${sym})`}
          className="bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Reason (e.g. Dinner)"
          className="bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
        />
        <button
          onClick={() => {
            if (person.trim() && Number(amount) > 0) {
              onAddSplit({ person_name: person.trim(), amount: Number(amount), direction, notes: notes.trim() });
              setPerson('');
              setAmount('');
              setNotes('');
            }
          }}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
        >
          Add Split
        </button>
      </div>

      <div className="space-y-2">
        {splits.length === 0 && <p className="text-xs text-slate-500">No split or lend/borrow entries yet.</p>}
        {splits.map(s => (
          <div key={s.id} className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2 text-xs">
            <div>
              <div className="font-bold text-white">{s.person_name}</div>
              <div className="text-slate-400">
                {s.direction === 'OWED_TO_ME' ? 'Owes you' : 'You owe'} • {s.notes || s.date}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`font-bold text-sm ${s.is_settled ? 'text-slate-500 line-through' : s.direction === 'OWED_TO_ME' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {sym}{Number(s.amount).toLocaleString()}
              </span>
              {!s.is_settled ? (
                <button onClick={() => onSettleSplit(s.id)} className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold">
                  Settle
                </button>
              ) : (
                <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                </span>
              )}
              <button onClick={() => onDeleteSplit(s.id)} className="text-slate-500 hover:text-rose-400">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActivityLogsPanel({ logs = [] }) {
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL');

  const filtered = logs.filter(l => {
    const matchType = filterType === 'ALL' || l.entity_type === filterType;
    const matchQ = !query.trim() ||
      (l.summary || '').toLowerCase().includes(query.toLowerCase()) ||
      (l.details || '').toLowerCase().includes(query.toLowerCase()) ||
      (l.action_type || '').toLowerCase().includes(query.toLowerCase());
    return matchType && matchQ;
  });

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-cyan-400" />
          <div>
            <h3 className="font-bold text-base text-white">Complete Activity Logs</h3>
            <p className="text-xs text-slate-400">{filtered.length} immutable audit records stored in cloud DB</p>
          </div>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search logs..."
            className="bg-surface-card border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['ALL', 'TRANSACTION', 'BUDGET', 'GOAL', 'SPLIT', 'RECURRING', 'SETTINGS'].map(t => (
          <button
            key={t}
            onClick={() => setFilterType(t)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold ${
              filterType === t ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
        {filtered.length === 0 && <p className="text-xs text-slate-500">No matching activity logs.</p>}
        {filtered.map(l => (
          <div key={l.id} className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-black text-cyan-400 text-[10px]">{l.action_type}</span>
              <span className="text-slate-500 text-[10px]">{new Date(l.timestamp).toLocaleString()}</span>
            </div>
            <div className="font-semibold text-white">{l.summary}</div>
            {l.details && <div className="text-slate-400 text-[11px]">{l.details}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
