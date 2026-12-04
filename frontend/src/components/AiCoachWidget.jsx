import React, { useState } from 'react';
import { Bot, X, Send, Sparkles, Loader2 } from 'lucide-react';

export function AiCoachWidget({
  realityCheck,
  aiLoading,
  coachLoading,
  onTriggerRealityCheck,
  onAskCoach,
  currency = 'INR'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);

  const handleSend = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || coachLoading) return;
    setMessages((prev) => [...prev, { user: true, text: q }]);
    setInput('');
    const res = await onAskCoach(q);
    if (res?.answer) {
      setMessages((prev) => [...prev, { user: false, text: res.answer }]);
    }
  };

  return (
    <>
      {/* Compact Corner Floating AI Coach Icon */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-40 w-11 h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 shadow-lg flex items-center justify-center transition-transform active:scale-95"
          title="Open AI Coach"
          aria-label="Open AI Coach"
        >
          <Bot className="w-5 h-5" />
        </button>
      )}

      {/* Floating Compact Chat Box */}
      {isOpen && (
        <div className="fixed bottom-20 right-3 left-3 sm:left-auto sm:bottom-6 sm:right-6 sm:w-[350px] z-50 rounded-2xl bg-[#121216] border border-zinc-800 shadow-2xl flex flex-col overflow-hidden max-h-[70vh]">
          {/* Chat Header */}
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/90">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-zinc-200" />
              <span className="text-xs font-semibold text-zinc-100">AI Money Coach</span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Chat Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
            {/* Quick Summary Button */}
            <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-zinc-200">Quick Spending Check</span>
                <button
                  onClick={() => onTriggerRealityCheck('balanced')}
                  disabled={aiLoading}
                  className="px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-950 font-semibold text-[11px] flex items-center gap-1"
                >
                  {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  <span>{aiLoading ? 'Checking...' : 'Check Now'}</span>
                </button>
              </div>
              {realityCheck && (
                <div className="space-y-1 pt-1 border-t border-zinc-800">
                  <div className="font-semibold text-zinc-100">{realityCheck.headline}</div>
                  <p className="text-zinc-400 leading-relaxed">{realityCheck.roast}</p>
                </div>
              )}
            </div>

            {messages.length === 0 && (
              <p className="text-[11px] text-zinc-500 text-center py-2">
                Ask anything: &quot;Can I buy 2000 shoes today?&quot;
              </p>
            )}

            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.user ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl leading-relaxed ${
                    m.user
                      ? 'bg-zinc-100 text-zinc-950 font-medium'
                      : 'bg-zinc-900 border border-zinc-800 text-zinc-200'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {coachLoading && (
              <div className="flex items-center gap-1.5 text-zinc-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Thinking...</span>
              </div>
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleSend} className="p-2.5 border-t border-zinc-800 flex items-center gap-2 bg-zinc-900/70">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AI Coach..."
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-600"
            />
            <button
              type="submit"
              disabled={coachLoading || !input.trim()}
              className="p-2 rounded-xl bg-zinc-100 text-zinc-950 disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
