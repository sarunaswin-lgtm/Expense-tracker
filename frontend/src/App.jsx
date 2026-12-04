import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { OverviewCards } from './components/OverviewCards';
import { RealityCheckCard } from './components/RealityCheckCard';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { TransactionList } from './components/TransactionList';
import { RecurringManager } from './components/RecurringManager';
import { AddTransactionModal } from './components/AddTransactionModal';
import { api } from './api';
import confetti from 'canvas-confetti';
import { ProfileSettings } from './components/ProfileSettings';
import { BudgetsAndGoalsPanel, SplitsPanel, ActivityLogsPanel } from './components/ProFeaturesPanel';
import { SettingsHub } from './components/SettingsHub';
import { AiCoachWidget } from './components/AiCoachWidget';
import { 
  User,
  Wallet, 
  Bot, 
  PieChart, 
  CalendarClock, 
  Receipt, 
  Layers, 
  Plus, 
  Flame,
  Home,
  Calendar,
  Target,
  Users,
  History,
  Lock,
  SlidersHorizontal,
  ArrowLeft
} from 'lucide-react';

const DEFAULT_APP_PREFS = {
  defaultPaymentMethod: 'UPI',
  scanQuality: 'balanced',
  autoWasteOnScan: true,
  accentTheme: 'blue',
  hideBalanceByDefault: false,
  compactMode: false
};

const TABS = [
  { id: 'overview', label: 'Home', icon: Wallet },
  { id: 'transactions', label: 'History', icon: Receipt },
  { id: 'insights', label: 'Reports', icon: PieChart },
  { id: 'budgets', label: 'Budgets & Savings', icon: Target },
  { id: 'splits', label: 'Friends Split', icon: Users },
  { id: 'recurring', label: 'Monthly Bills', icon: CalendarClock },
  { id: 'logs', label: 'App History', icon: History },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal }
];

export default function App() {
  const [data, setData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [currency, setCurrency] = useState('INR');
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'ai' | 'analytics' | 'recurring' | 'transactions' | 'all'
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [coachLoading, setCoachLoading] = useState(false);
  const [realityCheck, setRealityCheck] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [autoPickBill, setAutoPickBill] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [budgets, setBudgets] = useState([]);
  const [splits, setSplits] = useState([]);
  const [goals, setGoals] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [lastDeletedTx, setLastDeletedTx] = useState(null);
  const [savedPin, setSavedPin] = useState(() => localStorage.getItem('wp_pin') || '');
  const [pinUnlocked, setPinUnlocked] = useState(() => !localStorage.getItem('wp_pin'));
  const [pinEntry, setPinEntry] = useState('');
  const [insightsSubTab, setInsightsSubTab] = useState('analytics');
  const [settingsSubScreen, setSettingsSubScreen] = useState(null);
  const [appPrefs, setAppPrefs] = useState(() => {
    try {
      return { ...DEFAULT_APP_PREFS, ...JSON.parse(localStorage.getItem('wp_app_prefs') || '{}') };
    } catch {
      return DEFAULT_APP_PREFS;
    }
  });

  const updateAppPrefs = (patch) => {
    setAppPrefs(prev => {
      const next = { ...prev, ...patch };
      localStorage.setItem('wp_app_prefs', JSON.stringify(next));
      return next;
    });
    showToast('⚙️ Preference saved');
  };

  const formatMonthLabel = (ym) => {
    if (!ym || ym === 'all') return 'All Time';
    const [y, m] = ym.split('-');
    const dt = new Date(Number(y), Number(m) - 1, 1);
    return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Fetch all initial data
  const fetchData = async (monthOverride = null) => {
    const targetMonth = typeof monthOverride === 'string' ? monthOverride : selectedMonth;
    try {
      setLoading(true);
      setConnectionError(false);
      const [sumRes, txRes, bRes, sRes, gRes, lRes] = await Promise.all([
        api.getSummary(targetMonth),
        api.getTransactions(),
        api.getBudgets().catch(() => ({ success: false })),
        api.getSplits().catch(() => ({ success: false })),
        api.getGoals().catch(() => ({ success: false })),
        api.getActivityLogs().catch(() => ({ success: false }))
      ]);

      if (sumRes.success) {
        setData(sumRes.data);
        if (sumRes.data.currency) setCurrency(sumRes.data.currency);
        if (sumRes.data.selectedMonth && monthOverride === null && !selectedMonth) {
          setSelectedMonth(sumRes.data.selectedMonth);
        }
      }
      if (txRes.success) {
        setTransactions(txRes.data);
      }
      if (bRes.success) setBudgets(bRes.data || []);
      if (sRes.success) setSplits(sRes.data || []);
      if (gRes.success) setGoals(gRes.data || []);
      if (lRes.success) setActivityLogs(lRes.data || []);
    } catch (err) {
      console.error('Failed to load data:', err);
      setConnectionError(true);
      showToast('⚠️ Cloud server is waking up. Tap Retry in a moment.');
    } finally {
      setLoading(false);
    }
  };

  const handleMonthChange = (monthVal) => {
    setSelectedMonth(monthVal);
    fetchData(monthVal);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Update Salary
  const handleUpdateSalary = async (salary) => {
    try {
      await api.updateProfile({ monthly_salary: salary });
      showToast('🎉 Monthly salary updated successfully!');
      fetchData();
    } catch (err) {
      showToast('Failed to update salary');
    }
  };

  // Add Transaction
  const handleAddTransaction = async (txData) => {
    try {
      const res = await api.addTransaction(txData);
      if (res.success) {
        if (txData.is_waste) {
          showToast('🚨 Impulse expense recorded & flagged as waste!');
        } else if (txData.type === 'income') {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
          showToast('💰 Income logged successfully!');
        } else {
          showToast('✅ Expense logged successfully.');
        }
        const txMonth = txData.date ? txData.date.slice(0, 7) : null;
        if (txMonth && selectedMonth !== 'all' && selectedMonth !== txMonth) {
          setSelectedMonth(txMonth);
          await fetchData(txMonth);
        } else {
          await fetchData();
        }
      }
    } catch (err) {
      showToast('Failed to add transaction');
    }
  };

  // Delete Transaction (with UNDO support)
  const handleDeleteTransaction = async (id) => {
    try {
      const res = await api.deleteTransaction(id);
      if (res.deleted) setLastDeletedTx(res.deleted);
      showToast('Transaction removed — tap UNDO if accidental');
      await fetchData();
    } catch (err) {
      showToast('Failed to delete transaction');
    }
  };

  const handleUndoDelete = async () => {
    if (!lastDeletedTx) return;
    try {
      await api.restoreTransaction(lastDeletedTx);
      setLastDeletedTx(null);
      showToast('🔄 Transaction restored!');
      await fetchData();
    } catch (err) {
      showToast('Failed to restore transaction');
    }
  };

  const handleBulkImport = async (rows, fileName) => {
    try {
      const res = await api.bulkImportTransactions(rows, fileName);
      showToast(`📥 Imported ${res.inserted} transactions (${res.skipped} duplicates skipped)`);
      await fetchData();
    } catch (err) {
      showToast('CSV import failed');
    }
  };

  // Recurring Bills handlers
  const handleAddBill = async (billData) => {
    try {
      await api.addRecurring(billData);
      showToast('Fixed recurring bill saved');
      await fetchData();
    } catch (err) {
      showToast('Failed to save recurring bill');
    }
  };

  const handleToggleBill = async (id, isActive) => {
    try {
      await api.toggleRecurring(id, isActive);
      await fetchData();
    } catch (err) {
      showToast('Failed to toggle bill status');
    }
  };

  const handleDeleteBill = async (id) => {
    try {
      await api.deleteRecurring(id);
      showToast('Recurring commitment deleted');
      await fetchData();
    } catch (err) {
      showToast('Failed to delete bill');
    }
  };

  // AI Reality Check Trigger
  const handleTriggerRealityCheck = async (tone = 'savage') => {
    try {
      setAiLoading(true);
      const res = await api.getRealityCheck(tone);
      if (res.success) {
        setRealityCheck(res.data);
        if (res.data.financialHealthScore >= 75) {
          confetti({ particleCount: 70, spread: 70 });
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to generate reality check');
    } finally {
      setAiLoading(false);
    }
  };

  // AI Coach Chat
  const handleAskCoach = async (question) => {
    try {
      setCoachLoading(true);
      const res = await api.askCoach(question);
      if (res.success) {
        return res.data;
      }
    } catch (err) {
      showToast('Coach failed to respond');
    } finally {
      setCoachLoading(false);
    }
  };

  // Reset demo data
  const handleResetDemo = async () => {
    try {
      await api.resetDemoData();
      showToast('🔄 Demo data reset with realistic transactions!');
      setRealityCheck(null);
      await fetchData();
    } catch (err) {
      showToast('Failed to reset demo data');
    }
  };

  if (savedPin && !pinUnlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080c15] text-slate-100 p-6">
        <div className="w-full max-w-xs glass-card rounded-3xl p-6 text-center space-y-4 border border-white/10">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold">WealthPulse Locked</h2>
          <p className="text-xs text-slate-400">Enter your 4-digit PIN to unlock</p>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinEntry}
            onChange={(e) => {
              const v = e.target.value;
              setPinEntry(v);
              if (v === savedPin) {
                setPinUnlocked(true);
                setPinEntry('');
              }
            }}
            placeholder="••••"
            className="w-full text-center tracking-[0.5em] text-xl font-bold bg-surface-card border border-white/15 rounded-xl py-3 text-white"
            autoFocus
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-zinc-100 selection:bg-zinc-200 selection:text-zinc-950 pb-24 sm:pb-8">
      
      {/* Toast Notification with optional UNDO */}
      {toastMessage && (
        <div className="fixed top-16 right-4 sm:right-6 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-100 text-xs font-medium shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4">
          <span>{toastMessage}</span>
          {lastDeletedTx && (
            <button onClick={handleUndoDelete} className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-950 font-semibold">
              UNDO
            </button>
          )}
        </div>
      )}

      {/* Top Navbar */}
      <Navbar
        profile={data?.profile}
        onUpdateSalary={handleUpdateSalary}
        onResetDemo={handleResetDemo}
        currency={currency}
        loading={loading}
        onOpenProfile={() => {
          setSettingsSubScreen('profile');
          setActiveTab('settings');
        }}
        onQuickUploadBill={() => {
          setAutoPickBill(true);
          setIsAddModalOpen(true);
        }}
        onOpenSettings={() => {
          setSettingsSubScreen(null);
          setActiveTab('settings');
        }}
      />

      {/* DESKTOP HORIZONTAL PILL TABS BAR (Hidden on mobile so mobile stays minimal) */}
      <div className="hidden sm:block sticky top-16 z-30 w-full border-b border-zinc-800/80 bg-[#09090b]/95 backdrop-blur-md py-2 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setSettingsSubScreen(null);
                setActiveTab(tab.id);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-black">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* MAIN TABBED CONTENT AREA */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
        
        {/* Cloud Server Cold Start Notice */}
        {connectionError && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-amber-200 text-xs shadow-lg animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                <Flame className="w-4 h-4" />
              </span>
              <span>
                <strong>Connecting to Cloud Server:</strong> Render free services sleep when inactive and require ~20–30s to boot on initial request.
              </span>
            </div>
            <button
              onClick={() => fetchData()}
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 shrink-0"
            >
              <span>{loading ? 'Waking up...' : 'Retry Connection'}</span>
            </button>
          </div>
        )}

        {/* Month Filter Bar for Overview & Analytics */}
        {(activeTab === 'overview' || activeTab === 'insights' || activeTab === 'all') && data?.availableMonths?.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-zinc-900/70 border border-zinc-800/80">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-medium">
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>Period</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {data.availableMonths.map((ym) => (
                <button
                  key={ym}
                  onClick={() => handleMonthChange(ym)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                    (selectedMonth || data.selectedMonth) === ym
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                  }`}
                >
                  {formatMonthLabel(ym)}
                </button>
              ))}
              <button
                onClick={() => handleMonthChange('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  (selectedMonth || data.selectedMonth) === 'all'
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                }`}
              >
                All Time
              </button>
            </div>
          </div>
        )}

        {/* TAB 0: PERSONAL PROFILE SETTINGS */}
        {(activeTab === 'profile' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <ProfileSettings
              initialProfile={data?.profile}
              onProfileUpdated={(updated) => {
                setData(prev => ({
                  ...prev,
                  profile: { ...(prev?.profile || {}), ...updated }
                }));
                showToast('🎉 Personal profile saved successfully!');
              }}
              onCancel={() => setActiveTab('overview')}
            />
          </div>
        )}

        {/* TAB 1: OVERALL */}
        {(activeTab === 'overview' || activeTab === 'all') && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <OverviewCards
              metrics={data?.metrics}
              paymentMethodBreakdown={data?.paymentMethodBreakdown || {}}
              defaultHideBalance={appPrefs.hideBalanceByDefault}
              loading={loading}
              currency={currency}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onSelectTab={(t) => {
                if (t === 'ai' || t === 'analytics') {
                  setInsightsSubTab(t);
                  setActiveTab('insights');
                } else {
                  setActiveTab(t);
                }
              }}
              onTriggerRoast={(tone) => {
                setInsightsSubTab('ai');
                setActiveTab('insights');
                handleTriggerRealityCheck(tone);
              }}
            />
          </div>
        )}

        {/* UNIFIED REPORTS TAB (Charts + Budgets & Savings) */}
        {activeTab === 'insights' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
              {[
                { id: 'analytics', label: 'Charts' },
                { id: 'budgets', label: 'Budgets & Savings' }
              ].map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setInsightsSubTab(sub.id)}
                  className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                    insightsSubTab === sub.id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {insightsSubTab === 'analytics' && (
              <AnalyticsCharts
                categoryBreakdown={data?.categoryBreakdown || []}
                dailyTrend={data?.dailyTrend || []}
                metrics={data?.metrics || {}}
                currency={currency}
              />
            )}

            {insightsSubTab === 'budgets' && (
              <BudgetsAndGoalsPanel
                budgets={budgets}
                goals={goals}
                categoryBreakdown={data?.categoryBreakdown || []}
                currency={currency}
                onSaveBudget={async (cat, limit) => {
                  await api.saveBudget(cat, limit);
                  showToast(`Budget updated for ${cat}`);
                  fetchData();
                }}
                onAddGoal={async (g) => {
                  await api.addGoal(g);
                  showToast('Savings goal created!');
                  fetchData();
                }}
                onContributeGoal={async (id, amt) => {
                  await api.contributeGoal(id, amt);
                  showToast('Added savings to goal!');
                  fetchData();
                }}
                onDeleteGoal={async (id) => {
                  await api.deleteGoal(id);
                  fetchData();
                }}
              />
            )}

            {insightsSubTab === 'ai' && (
              <RealityCheckCard
                realityCheck={realityCheck}
                onTriggerRealityCheck={handleTriggerRealityCheck}
                loading={aiLoading}
                onAskCoach={handleAskCoach}
                coachLoading={coachLoading}
                currency={currency}
              />
            )}
          </div>
        )}

        {/* SETTINGS HUB & SUB-SCREENS */}
        {activeTab === 'settings' && (
          <div className="animate-in fade-in duration-300 space-y-4">
            {settingsSubScreen && (
              <button
                onClick={() => setSettingsSubScreen(null)}
                className="flex items-center gap-1.5 text-xs font-bold text-cyan-400 hover:text-cyan-300"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Settings</span>
              </button>
            )}

            {!settingsSubScreen && (
              <SettingsHub
                profile={data?.profile}
                currency={currency}
                onCurrencyChange={setCurrency}
                onUpdateSalary={handleUpdateSalary}
                appPrefs={appPrefs}
                onUpdateAppPrefs={updateAppPrefs}
                savedPin={savedPin}
                onSetPin={() => {
                  const p = window.prompt('Enter a 4-digit PIN for WealthPulse:');
                  if (p && /^\d{4}$/.test(p)) {
                    localStorage.setItem('wp_pin', p);
                    setSavedPin(p);
                    showToast('4-digit PIN Lock enabled!');
                  }
                }}
                onRemovePin={() => {
                  localStorage.removeItem('wp_pin');
                  setSavedPin('');
                  showToast('PIN Lock disabled');
                }}
                onOpenScanner={() => setIsAddModalOpen(true)}
                onBulkImportCsv={async (file) => {
                  const text = await file.text();
                  const lines = text.split(/\r?\n/).filter(l => l.trim());
                  const rows = [];
                  for (const line of lines) {
                    const cols = line.split(',').map(c => c.replace(/^"|"$/g, '').trim());
                    if (cols.length < 3) continue;
                    const dateCol = cols.find(c => /^\d{4}-\d{2}-\d{2}$/.test(c) || /^\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}$/.test(c));
                    if (!dateCol) continue;
                    let isoDate = dateCol;
                    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateCol)) {
                      const parts = dateCol.split(/[/\-]/);
                      const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
                      isoDate = `${y}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                    }
                    const nums = cols.map(c => Number(c.replace(/[₹,\s]/g, ''))).filter(n => Number.isFinite(n) && n > 0);
                    if (nums.length === 0) continue;
                    const lower = line.toLowerCase();
                    const isIncome = lower.includes('credit') || lower.includes('salary') || lower.includes(' cr');
                    rows.push({
                      date: isoDate,
                      amount: nums[0],
                      type: isIncome ? 'income' : 'expense',
                      category: isIncome ? 'Salary' : lower.includes('swiggy') || lower.includes('zomato') ? 'Food' : 'Other',
                      is_waste: !isIncome && (lower.includes('swiggy') || lower.includes('zomato')),
                      payment_method: appPrefs.defaultPaymentMethod || 'Bank',
                      notes: cols.reduce((a, b) => (b.length > a.length ? b : a), '').slice(0, 80)
                    });
                  }
                  await handleBulkImport(rows, file.name);
                }}
                onExportCsv={() => {
                  const header = 'Date,Type,Category,PaymentMethod,Amount,Waste,Notes\n';
                  const body = transactions.map(t =>
                    `${t.date},${t.type},${t.category},${t.payment_method || 'UPI'},${t.amount},${Boolean(t.is_waste)},"${(t.notes || '').replace(/"/g, '""')}"`
                  ).join('\n');
                  const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `WealthPulse_Ledger_${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                onNavigateSubScreen={(screen) => setSettingsSubScreen(screen)}
                onResetDemo={handleResetDemo}
                logsCount={activityLogs.length}
              />
            )}

            {settingsSubScreen === 'profile' && (
              <ProfileSettings
                initialProfile={data?.profile}
                onProfileUpdated={(updated) => {
                  setData(prev => ({ ...prev, profile: { ...(prev?.profile || {}), ...updated } }));
                  showToast('🎉 Personal profile saved!');
                }}
                onCancel={() => setSettingsSubScreen(null)}
              />
            )}
            {settingsSubScreen === 'recurring' && (
              <RecurringManager
                bills={data?.recurringBills || []}
                onAddBill={handleAddBill}
                onToggleBill={handleToggleBill}
                onDeleteBill={handleDeleteBill}
                currency={currency}
              />
            )}
            {settingsSubScreen === 'splits' && (
              <SplitsPanel
                splits={splits}
                currency={currency}
                onAddSplit={async (s) => { await api.addSplit(s); showToast('Split entry added'); fetchData(); }}
                onSettleSplit={async (id) => { await api.settleSplit(id); showToast('Split settled!'); fetchData(); }}
                onDeleteSplit={async (id) => { await api.deleteSplit(id); fetchData(); }}
              />
            )}
            {settingsSubScreen === 'logs' && <ActivityLogsPanel logs={activityLogs} />}
          </div>
        )}

        {/* TAB 1B: BUDGETS & SAVINGS GOALS */}
        {(activeTab === 'budgets' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <BudgetsAndGoalsPanel
              budgets={budgets}
              goals={goals}
              categoryBreakdown={data?.categoryBreakdown || []}
              currency={currency}
              onSaveBudget={async (cat, limit) => {
                await api.saveBudget(cat, limit);
                showToast(`Budget updated for ${cat}`);
                fetchData();
              }}
              onAddGoal={async (g) => {
                await api.addGoal(g);
                showToast('Savings goal created!');
                fetchData();
              }}
              onContributeGoal={async (id, amt) => {
                await api.contributeGoal(id, amt);
                showToast('Added savings to goal!');
                fetchData();
              }}
              onDeleteGoal={async (id) => {
                await api.deleteGoal(id);
                fetchData();
              }}
            />
          </div>
        )}

        {/* TAB 1C: SPLITS & LEND/BORROW */}
        {(activeTab === 'splits' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <SplitsPanel
              splits={splits}
              currency={currency}
              onAddSplit={async (s) => {
                await api.addSplit(s);
                showToast('Split entry added');
                fetchData();
              }}
              onSettleSplit={async (id) => {
                await api.settleSplit(id);
                showToast('Split settled!');
                fetchData();
              }}
              onDeleteSplit={async (id) => {
                await api.deleteSplit(id);
                fetchData();
              }}
            />
          </div>
        )}

        {/* TAB 2: AI REALITY CHECK */}
        {(activeTab === 'ai' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <RealityCheckCard
              realityCheck={realityCheck}
              onTriggerRealityCheck={handleTriggerRealityCheck}
              loading={aiLoading}
              onAskCoach={handleAskCoach}
              coachLoading={coachLoading}
              currency={currency}
            />
          </div>
        )}

        {/* TAB 3: ANALYTICS */}
        {(activeTab === 'analytics' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <AnalyticsCharts
              categoryBreakdown={data?.categoryBreakdown || []}
              dailyTrend={data?.dailyTrend || []}
              metrics={data?.metrics || {}}
              currency={currency}
            />
          </div>
        )}

        {/* TAB 4: FIXED BILLS */}
        {(activeTab === 'recurring' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <RecurringManager
              bills={data?.recurringBills || []}
              onAddBill={handleAddBill}
              onToggleBill={handleToggleBill}
              onDeleteBill={handleDeleteBill}
              currency={currency}
            />
          </div>
        )}

        {/* TAB 5: TRANSACTIONS & LEDGER */}
        {(activeTab === 'transactions' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <TransactionList
              transactions={transactions}
              onDelete={handleDeleteTransaction}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onBulkImport={handleBulkImport}
              currency={currency}
            />
          </div>
        )}

        {/* TAB 6: COMPLETE ACTIVITY LOGS */}
        {(activeTab === 'logs' || activeTab === 'all') && (
          <div className="animate-in fade-in duration-300">
            <ActivityLogsPanel logs={activityLogs} />
          </div>
        )}

      </main>

      {/* Add Transaction Modal */}
      <AddTransactionModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setAutoPickBill(false);
        }}
        onAddTransaction={handleAddTransaction}
        currency={currency}
        scannerPrefs={appPrefs}
        autoPickFile={autoPickBill}
      />

      {/* Compact Corner AI Coach Floating Chat */}
      <AiCoachWidget
        realityCheck={realityCheck}
        aiLoading={aiLoading}
        coachLoading={coachLoading}
        onTriggerRealityCheck={handleTriggerRealityCheck}
        onAskCoach={handleAskCoach}
        currency={currency}
      />

      {/* CLEAN 4-TAB + CENTER SCAN/LOG MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#09090b]/95 backdrop-blur-md border-t border-zinc-800/80 px-5 pt-2 pb-safe flex items-center justify-between">
        
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'overview' ? 'text-zinc-100 font-semibold' : 'text-zinc-500'}`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px]">Home</span>
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'transactions' ? 'text-zinc-100 font-semibold' : 'text-zinc-500'}`}
        >
          <Receipt className="w-5 h-5" />
          <span className="text-[10px]">History</span>
        </button>

        <button
          onClick={() => {
            setAutoPickBill(false);
            setIsAddModalOpen(true);
          }}
          className="w-10 h-10 rounded-full bg-zinc-100 text-zinc-950 flex items-center justify-center shadow-md active:scale-95 transition-transform"
          aria-label="Add Expense"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>

        <button
          onClick={() => setActiveTab('insights')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'insights' ? 'text-zinc-100 font-semibold' : 'text-zinc-500'}`}
        >
          <PieChart className="w-5 h-5" />
          <span className="text-[10px]">Reports</span>
        </button>

        <button
          onClick={() => {
            setSettingsSubScreen(null);
            setActiveTab('settings');
          }}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'settings' ? 'text-zinc-100 font-semibold' : 'text-zinc-500'}`}
        >
          <SlidersHorizontal className="w-5 h-5" />
          <span className="text-[10px]">Settings</span>
        </button>

      </nav>

      {/* Desktop Footer */}
      <footer className="hidden sm:block border-t border-white/5 py-6 mt-12 bg-[#060911] text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-300">WealthPulse</span>
            <span>— 100% Free Production Ready</span>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <button
              onClick={() => {
                if (savedPin) {
                  localStorage.removeItem('wp_pin');
                  setSavedPin('');
                  showToast('PIN Lock disabled');
                } else {
                  const p = window.prompt('Enter a 4-digit PIN for WealthPulse:');
                  if (p && /^\d{4}$/.test(p)) {
                    localStorage.setItem('wp_pin', p);
                    setSavedPin(p);
                    showToast('4-digit PIN Lock enabled!');
                  }
                }
              }}
              className="underline hover:text-white"
            >
              {savedPin ? 'Disable PIN Lock' : 'Set 4-Digit PIN'}
            </button>
            <span>•</span>
            <span>MongoDB / Cloud Ready</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
