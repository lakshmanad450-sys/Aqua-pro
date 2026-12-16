import React, { useState } from 'react';
import { KeyRound, Lock, X } from 'lucide-react';
import { Swimmer } from '../types/swim';

interface IndividualAccessModalProps {
  swimmers: Swimmer[];
  preselectedSwimmerId?: string | null;
  onClose: () => void;
  onUnlock: (swimmerId: string) => void;
}

export function IndividualAccessModal({
  swimmers,
  preselectedSwimmerId,
  onClose,
  onUnlock,
}: IndividualAccessModalProps) {
  const [selectedId, setSelectedId] = useState(
    preselectedSwimmerId && swimmers.some((s) => s.id === preselectedSwimmerId)
      ? preselectedSwimmerId
      : swimmers[0]?.id ?? ''
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedSwimmer = swimmers.find((s) => s.id === selectedId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedSwimmer) return;

    if (pin.trim() !== selectedSwimmer.accessPin) {
      setError('Incorrect Profile Access PIN. Please try again.');
      return;
    }

    onUnlock(selectedSwimmer.id);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="individual-access-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
          <div>
            <h2
              id="individual-access-title"
              className="text-base font-bold flex items-center gap-2"
            >
              <Lock className="w-4 h-4 text-aqua-400" aria-hidden="true" />
              Individual Profile Access
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Sign in with a swimmer&apos;s PIN to edit only their own profile
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="ind-swimmer-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Select Swimmer
            </label>
            <select
              id="ind-swimmer-select"
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setError(null);
              }}
              className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              {swimmers.map((sw) => (
                <option key={sw.id} value={sw.id}>
                  {sw.code} {sw.name} ({sw.ageGroup})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="ind-pin-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Profile Access PIN
              </label>
              {selectedSwimmer && (
                <span className="text-[11px] text-slate-400 font-mono">
                  Default PIN: {selectedSwimmer.accessPin}
                </span>
              )}
            </div>
            <div className="relative">
              <KeyRound
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="ind-pin-input"
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''));
                  setError(null);
                }}
                required
                placeholder="Enter 4-digit PIN"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm font-mono tracking-widest bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <p className="text-xs text-slate-500 leading-relaxed">
            In Individual Access mode, only this swimmer&apos;s personal profile can be edited. Other swimmers&apos; records, coaching fees ledger, and attendance sheets are hidden.
          </p>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
              Open My Profile Only
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
