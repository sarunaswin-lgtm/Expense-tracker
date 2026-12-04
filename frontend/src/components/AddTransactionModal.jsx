import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Flame,
  PlusCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  Camera,
  Upload,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { api } from '../api';

const CATEGORIES = [
  { id: 'Food', label: 'Food & Dining', icon: '🍔' },
  { id: 'Shopping', label: 'Shopping & Clothes', icon: '🛍️' },
  { id: 'Bills', label: 'Bills & Utilities', icon: '⚡' },
  { id: 'Travel', label: 'Travel & Commute', icon: '✈️' },
  { id: 'Investments', label: 'Investments & SIP', icon: '📈' },
  { id: 'Entertainment', label: 'Entertainment & OTT', icon: '🎬' },
  { id: 'Health', label: 'Health & Pharmacy', icon: '💊' },
  { id: 'Other', label: 'General / Other', icon: '📦' }
];

function compressImageToJpeg(file, maxSize = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width >= height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function AddTransactionModal({ isOpen, onClose, onAddTransaction, currency = 'INR', scannerPrefs = {}, autoPickFile = false }) {
  const currencySymbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
  const sym = currencySymbols[currency] || '₹';

  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [paymentMethod, setPaymentMethod] = useState(scannerPrefs.defaultPaymentMethod || 'UPI');
  const [isWaste, setIsWaste] = useState(false);
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);

  // Bill AI Scanner states
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState(null);
  const [scanStatus, setScanStatus] = useState(null); // { type: 'success' | 'error', text: string }
  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  useEffect(() => {
    if (isOpen && autoPickFile) {
      const timer = setTimeout(() => {
        galleryInputRef.current?.click();
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPickFile]);

  if (!isOpen) return null;

  const resetScanner = () => {
    setScanPreview(null);
    setScanStatus(null);
    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleBillFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanStatus(null);
    setScanning(true);
    try {
      const maxDim = scannerPrefs.scanQuality === 'fast' ? 720 : scannerPrefs.scanQuality === 'sharp' ? 1920 : 1280;
      const quality = scannerPrefs.scanQuality === 'fast' ? 0.72 : scannerPrefs.scanQuality === 'sharp' ? 0.9 : 0.82;
      const compressedDataUrl = await compressImageToJpeg(file, maxDim, quality);
      setScanPreview(compressedDataUrl);

      const res = await api.scanBill({
        image: compressedDataUrl,
        mimeType: 'image/jpeg',
        currency
      });

      if (res.success && res.data) {
        const d = res.data;
        if (d.amount > 0) setAmount(String(d.amount));
        if (d.type) setType(d.type);
        if (d.category && d.type !== 'income') setCategory(d.category);
        if (d.date) setDate(d.date);
        if (d.notes) setNotes(d.notes);
        setIsWaste(scannerPrefs.autoWasteOnScan !== false ? Boolean(d.is_waste) : false);

        setScanStatus({
          type: 'success',
          text: d.amount > 0
            ? `Bill scanned (${d.confidence} confidence). Verify details & save.`
            : 'Image read, please enter the amount manually.'
        });
      }
    } catch (err) {
      setScanStatus({
        type: 'error',
        text: err.message || 'Could not scan bill. You can still enter details manually.'
      });
    } finally {
      setScanning(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    setSubmitting(true);
    try {
      await onAddTransaction({
        amount: Number(amount),
        category: type === 'income' ? 'Income' : category,
        type,
        is_waste: type === 'expense' ? isWaste : false,
        payment_method: paymentMethod,
        source_type: scanPreview ? 'BILL_SCAN' : 'MANUAL',
        notes: notes.trim(),
        date
      });
      setAmount('');
      setNotes('');
      setIsWaste(false);
      resetScanner();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto glass-card rounded-2xl sm:rounded-3xl p-5 sm:p-7 border border-white/10 shadow-2xl relative">

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400">
              <PlusCircle className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold font-heading text-white">Log Transaction</h2>
          </div>
          <button
            onClick={() => {
              resetScanner();
              onClose();
            }}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* AI Bill / Receipt / UPI Screenshot Scanner */}
        <div className="mt-4 p-3.5 rounded-2xl bg-zinc-900/90 border border-zinc-800">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-zinc-300 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-zinc-100">Bill & UPI Scanner</div>
                <div className="text-[11px] text-zinc-400">Upload receipt or payment screenshot to auto-fill</div>
              </div>
            </div>
            {scanPreview && (
              <button
                type="button"
                onClick={resetScanner}
                className="text-[11px] text-slate-400 hover:text-white underline shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          {/* Hidden File Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleBillFile}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleBillFile}
            className="hidden"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={scanning}
              onClick={() => cameraInputRef.current?.click()}
              className="py-2 px-3 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
              <span>Take Photo</span>
            </button>
            <button
              type="button"
              disabled={scanning}
              onClick={() => galleryInputRef.current?.click()}
              className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>Upload Image</span>
            </button>
          </div>

          {/* Scanning Progress / Preview / Status */}
          {scanning && (
            <div className="mt-2.5 flex items-center gap-2 text-xs text-cyan-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Gemini AI is reading bill amount, merchant & category...</span>
            </div>
          )}

          {scanPreview && !scanning && scanStatus && (
            <div className={`mt-2.5 p-2 rounded-xl flex items-center gap-2.5 text-[11px] ${
              scanStatus.type === 'success'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-200'
                : 'bg-rose-500/15 border border-rose-500/30 text-rose-200'
            }`}>
              <img
                src={scanPreview}
                alt="Scanned bill preview"
                className="w-9 h-9 rounded-lg object-cover border border-white/20 shrink-0"
              />
              {scanStatus.type === 'success'
                ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                : <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
              <span className="leading-snug">{scanStatus.text}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">

          {/* Type Toggle: Expense vs Income */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-card border border-white/10 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                type === 'expense'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowDownCircle className="w-4 h-4 text-rose-400" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                type === 'income'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
              Income
            </button>
          </div>

          {/* Amount Input */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Amount ({sym})</label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-lg font-bold text-cyan-400">{sym}</span>
              <input
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-surface-card border border-white/10 rounded-xl pl-10 pr-4 py-3 text-xl font-bold text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500 transition-all"
                autoFocus
              />
            </div>
          </div>

          {/* Category Selector (only for expenses) */}
          {type === 'expense' && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Category</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`p-2.5 rounded-xl border text-xs text-left flex items-center gap-2 transition-all ${
                      category === cat.id
                        ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 font-semibold'
                        : 'bg-surface-card border-white/5 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <span>{cat.icon}</span>
                    <span className="truncate">{cat.id}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* CRUCIAL FEATURE: The "Waste Tag" Toggle (Only for expenses) */}
          {type === 'expense' && (
            <div className={`p-4 rounded-2xl border transition-all ${
              isWaste
                ? 'bg-rose-950/40 border-rose-500/50 shadow-glow-rose'
                : 'bg-surface-card/60 border-white/5'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl ${isWaste ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      Waste / Impulse Buying
                      {isWaste && <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500 text-white font-black">LEAK</span>}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Unnecessary craving, impulse shopping cart, or spontaneous splurge?
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isWaste}
                    onChange={(e) => setIsWaste(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-500"></div>
                </label>
              </div>
            </div>
          )}

          {/* Payment Mode Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Payment Mode / Account</label>
            <div className="grid grid-cols-4 gap-2">
              {['UPI', 'Cash', 'Bank', 'Credit Card'].map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPaymentMethod(pm)}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-semibold transition-all ${
                    paymentMethod === pm
                      ? 'bg-blue-500/20 border-blue-400/50 text-blue-200'
                      : 'bg-surface-card border-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>

          {/* Date & Description in 2 columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-surface-card border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-500 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Notes / Merchant</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Swiggy pizza, Starbucks, Zara"
                className="w-full bg-surface-card border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-all"
              />
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-3">
            <button
              type="submit"
              disabled={submitting || scanning || !amount}
              className="w-full py-3 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-sm transition-colors disabled:opacity-50 active:scale-[0.99]"
            >
              {submitting ? 'Recording...' : `Save ${type === 'expense' ? 'Expense' : 'Income'}`}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
