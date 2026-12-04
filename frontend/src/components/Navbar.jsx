import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  Check,
  Edit2,
  Upload,
  SlidersHorizontal
} from 'lucide-react';

export function Navbar({
  profile,
  onUpdateSalary,
  onResetDemo,
  currency = 'INR',
  loading,
  onOpenProfile,
  onQuickUploadBill,
  onOpenSettings
}) {
  const [isEditingSalary, setIsEditingSalary] = useState(false);
  const [salaryInput, setSalaryInput] = useState(profile?.monthly_salary || 65000);

  useEffect(() => {
    if (profile?.monthly_salary !== undefined && profile?.monthly_salary !== null) {
      setSalaryInput(profile.monthly_salary);
    }
  }, [profile?.monthly_salary]);

  const handleSalarySave = (e) => {
    e.preventDefault();
    const val = Number(salaryInput);
    if (!isNaN(val) && val > 0) {
      onUpdateSalary(val);
      setIsEditingSalary(false);
    }
  };

  const currSymbol = { INR: '₹', USD: '$', EUR: '€', GBP: '£' }[currency] || '₹';

  const getInitials = (name) => {
    if (!name) return 'AS';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-800/80 bg-[#09090b]/95 backdrop-blur-md pt-safe">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">

        {/* Left: User Avatar & Name */}
        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-2.5 text-left hover:opacity-85 transition-opacity focus:outline-none min-w-0"
        >
          <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700 overflow-hidden shrink-0 flex items-center justify-center">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.name} className="w-full h-full object-cover" />
            ) : (
              <span className="font-semibold text-xs text-zinc-200 tracking-wide">
                {getInitials(profile?.name || 'Arunaswin S')}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-zinc-100 leading-tight truncate">
              {profile?.name || 'Arunaswin S'}
            </div>
            <div className="text-[11px] text-zinc-500 leading-tight">
              INR (₹)
            </div>
          </div>
        </button>

        {/* Right Controls: Top-Right Quick Upload Bill + Salary (Desktop) + Settings */}
        <div className="flex items-center gap-2 shrink-0">

          {/* Desktop Monthly Salary */}
          <div className="relative hidden sm:block">
            {isEditingSalary ? (
              <form onSubmit={handleSalarySave} className="flex items-center gap-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1">
                <span className="text-xs text-zinc-400 font-medium">{currSymbol}</span>
                <input
                  type="number"
                  value={salaryInput}
                  onChange={(e) => setSalaryInput(e.target.value)}
                  className="w-20 bg-transparent text-xs font-semibold text-zinc-100 focus:outline-none tabular"
                  autoFocus
                />
                <button type="submit" className="p-0.5 text-emerald-400 hover:text-emerald-300">
                  <Check className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => {
                  setSalaryInput(profile?.monthly_salary || 65000);
                  setIsEditingSalary(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 transition-colors text-xs"
              >
                <span className="text-zinc-500">Salary:</span>
                <span className="font-semibold text-zinc-100 tabular">
                  {currSymbol}{Number(profile?.monthly_salary || 65000).toLocaleString()}
                </span>
                <Edit2 className="w-3 h-3 text-zinc-500" />
              </button>
            )}
          </div>

          {/* TOP-RIGHT QUICK UPLOAD BILL BUTTON (Mobile + Desktop) */}
          <button
            type="button"
            onClick={onQuickUploadBill}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors active:scale-95"
            title="Upload Bill or Screenshot"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Bill</span>
          </button>

          {/* Mobile Settings Shortcut */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="sm:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 active:scale-95 transition-transform"
            title="Settings"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {/* Desktop Refresh */}
          <button
            onClick={onResetDemo}
            disabled={loading}
            className="hidden sm:inline-flex p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
            title="Reset sample data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
    </header>
  );
}
