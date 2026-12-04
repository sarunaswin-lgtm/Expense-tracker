import React, { useState, useRef } from 'react';
import {
  Camera,
  Upload,
  Download,
  Sliders,
  Shield,
  User,
  CalendarClock,
  Users,
  History,
  ChevronRight,
  Lock,
  EyeOff,
  Palette,
  RefreshCw,
  Check,
  Sparkles,
  FileSpreadsheet
} from 'lucide-react';

export function SettingsHub({
  profile,
  currency,
  onCurrencyChange,
  onUpdateSalary,
  appPrefs,
  onUpdateAppPrefs,
  savedPin,
  onSetPin,
  onRemovePin,
  onOpenScanner,
  onBulkImportCsv,
  onExportCsv,
  onNavigateSubScreen,
  onResetDemo,
  logsCount = 0
}) {
  const csvInputRef = useRef(null);
  const [salaryDraft, setSalaryDraft] = useState(String(profile?.monthly_salary || 65000));
  const [salarySaved, setSalarySaved] = useState(false);

  const sym = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[currency] || '₹';

  const handleCsvFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !onBulkImportCsv) return;
    await onBulkImportCsv(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="px-1">
        <h2 className="text-xl font-bold font-heading text-white">Settings & Customizations</h2>
        <p className="text-xs text-slate-400">Scanner, file uploads, appearance & complete logs</p>
      </div>

      {/* 1. SCANNER & FILE UPLOAD SETTINGS */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-zinc-800">
          <Camera className="w-4 h-4 text-zinc-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Scanner & File Upload</h3>
        </div>

        {/* Quick Scanner / Statement Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={onOpenScanner}
            className="py-2.5 px-3 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Bill / UPI</span>
          </button>
          <input ref={csvInputRef} type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="hidden" />
          <button
            onClick={() => csvInputRef.current?.click()}
            className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Upload className="w-4 h-4 text-zinc-400" />
            <span>Upload CSV</span>
          </button>
        </div>

        {/* Default Payment Mode */}
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-300">Default Payment Mode (Manual & Scan)</div>
          <div className="grid grid-cols-4 gap-1.5">
            {['UPI', 'Cash', 'Bank', 'Credit Card'].map((mode) => (
              <button
                key={mode}
                onClick={() => onUpdateAppPrefs({ defaultPaymentMethod: mode })}
                className={`py-2 rounded-xl text-[11px] font-medium border transition-colors ${
                  appPrefs.defaultPaymentMethod === mode
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Scan Image Compression Quality */}
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-300">Bill Image Compression Quality</div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'fast', label: 'Fast (720px)' },
              { id: 'balanced', label: 'Balanced' },
              { id: 'sharp', label: 'Sharp (HD)' }
            ].map((q) => (
              <button
                key={q.id}
                onClick={() => onUpdateAppPrefs({ scanQuality: q.id })}
                className={`py-2 rounded-xl text-[11px] font-medium border transition-colors ${
                  appPrefs.scanQuality === q.id
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        {/* Auto-flag Impulse Waste on Scan */}
        <ToggleRow
          icon={<Sparkles className="w-4 h-4 text-rose-400" />}
          title="Auto-Flag Impulse Waste on Scan"
          subtitle="Automatically mark midnight food/impulse bills as Waste"
          checked={appPrefs.autoWasteOnScan}
          onChange={(v) => onUpdateAppPrefs({ autoWasteOnScan: v })}
        />

        {/* Export CSV */}
        <button
          onClick={onExportCsv}
          className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          <span>Export All Transactions (CSV)</span>
        </button>
      </section>

      {/* 2. APP CUSTOMIZATIONS */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-white/10">
          <Palette className="w-4 h-4 text-purple-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-purple-300">Appearance & Customizations</h3>
        </div>

        {/* Accent Theme */}
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-300">Accent Color</div>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'blue', label: 'Ocean', dot: 'bg-blue-500' },
              { id: 'cyan', label: 'Cyan', dot: 'bg-cyan-400' },
              { id: 'emerald', label: 'Mint', dot: 'bg-emerald-400' },
              { id: 'violet', label: 'Violet', dot: 'bg-violet-500' }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => onUpdateAppPrefs({ accentTheme: t.id })}
                className={`py-2 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 ${
                  appPrefs.accentTheme === t.id
                    ? 'bg-white/15 border-white/30 text-white'
                    : 'bg-surface-card border-white/5 text-slate-400'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${t.dot}`} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Currency */}
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-300">Primary Currency</div>
          <div className="grid grid-cols-4 gap-1.5">
            {['INR', 'USD', 'EUR', 'GBP'].map((c) => (
              <button
                key={c}
                onClick={() => onCurrencyChange(c)}
                className={`py-2 rounded-xl text-[11px] font-semibold border ${
                  currency === c
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                    : 'bg-surface-card border-white/5 text-slate-400'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          icon={<EyeOff className="w-4 h-4 text-amber-400" />}
          title="Privacy Mode on Launch"
          subtitle="Hide passbook balances until tapped"
          checked={appPrefs.hideBalanceByDefault}
          onChange={(v) => onUpdateAppPrefs({ hideBalanceByDefault: v })}
        />

        <ToggleRow
          icon={<Sliders className="w-4 h-4 text-cyan-400" />}
          title="Compact Card Spacing"
          subtitle="Fit more rows cleanly on smaller phone screens"
          checked={appPrefs.compactMode}
          onChange={(v) => onUpdateAppPrefs({ compactMode: v })}
        />
      </section>

      {/* 3. BUDGET & SECURITY */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-white/10">
          <Shield className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">Budget & Security</h3>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label className="text-[11px] text-slate-400 block mb-1">Monthly Salary ({sym})</label>
            <input
              type="number"
              value={salaryDraft}
              onChange={(e) => setSalaryDraft(e.target.value)}
              className="w-full bg-surface-card border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-semibold"
            />
          </div>
          <button
            onClick={() => {
              const val = Number(salaryDraft);
              if (val > 0) {
                onUpdateSalary(val);
                setSalarySaved(true);
                setTimeout(() => setSalarySaved(false), 2000);
              }
            }}
            className="mt-5 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1"
          >
            {salarySaved ? <Check className="w-4 h-4" /> : null}
            <span>{salarySaved ? 'Saved' : 'Update'}</span>
          </button>
        </div>

        <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-blue-400" />
            <div>
              <div className="text-xs font-semibold text-white">4-Digit App PIN Lock</div>
              <div className="text-[11px] text-slate-400">
                {savedPin ? 'PIN active on this device' : 'Protect your iPhone PWA with a PIN'}
              </div>
            </div>
          </div>
          <button
            onClick={savedPin ? onRemovePin : onSetPin}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
              savedPin ? 'bg-rose-500/20 text-rose-300' : 'bg-blue-600 text-white'
            }`}
          >
            {savedPin ? 'Disable' : 'Set PIN'}
          </button>
        </div>
      </section>

      {/* 4. TOOLS & COMPLETE AUDIT LOGS */}
      <section className="glass-card rounded-2xl divide-y divide-white/10 overflow-hidden">
        <NavRow
          icon={<User className="w-4 h-4 text-blue-400" />}
          title="Personal Profile"
          subtitle={profile?.email || 'Edit name, username & avatar'}
          onClick={() => onNavigateSubScreen('profile')}
        />
        <NavRow
          icon={<CalendarClock className="w-4 h-4 text-indigo-400" />}
          title="Fixed Monthly Bills"
          subtitle="Rent, SIPs, broadband & subscriptions"
          onClick={() => onNavigateSubScreen('recurring')}
        />
        <NavRow
          icon={<Users className="w-4 h-4 text-emerald-400" />}
          title="Split & Lend / Borrow"
          subtitle="Track friend IOUs and settlements"
          onClick={() => onNavigateSubScreen('splits')}
        />
        <NavRow
          icon={<History className="w-4 h-4 text-cyan-400" />}
          title="Complete Activity Logs"
          subtitle={`${logsCount} recorded actions & audit trail`}
          onClick={() => onNavigateSubScreen('logs')}
        />
        <NavRow
          icon={<RefreshCw className="w-4 h-4 text-rose-400" />}
          title="Reset Demo Data"
          subtitle="Restore sample demo transactions & bills"
          onClick={onResetDemo}
        />
      </section>
    </div>
  );
}

function ToggleRow({ icon, title, subtitle, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <div className="flex items-center gap-2.5 min-w-0">
        {icon}
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white">{title}</div>
          <div className="text-[11px] text-slate-400 truncate">{subtitle}</div>
        </div>
      </div>
      <label className="relative inline-flex items-center cursor-pointer shrink-0">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
        <div className="w-10 h-5 bg-slate-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
      </label>
    </div>
  );
}

function NavRow({ icon, title, subtitle, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition-all text-left"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="p-2 rounded-xl bg-white/5 shrink-0">{icon}</div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-white">{title}</div>
          <div className="text-[11px] text-slate-400 truncate">{subtitle}</div>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
    </button>
  );
}
