import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Target, X } from 'lucide-react';
import { ComparisonPeriod, ComparisonRow } from '../types/swim';
import {
  daysAgoISO,
  formatDeltaMsBreakdown,
  formatDeltaSeconds,
  formatSwimTime,
  parseSwimTime,
} from '../utils/timeUtils';

export interface PerformanceUpdatePayload {
  row: ComparisonRow;
  period: ComparisonPeriod;
  currentTimeSeconds: number | null;
  currentDate: string;
  previousTimeSeconds: number | null;
  previousDate: string;
  targetSeconds: number | null;
  notes: string;
}

interface UpdatePerformanceModalProps {
  row: ComparisonRow;
  period: ComparisonPeriod;
  onClose: () => void;
  onSave: (payload: PerformanceUpdatePayload) => void;
}

function secondsToInputString(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '';
  if (seconds < 60) return seconds.toFixed(3);
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3).padStart(6, '0');
  return `${mins}:${secs}`;
}

export function UpdatePerformanceModal({
  row,
  period,
  onClose,
  onSave,
}: UpdatePerformanceModalProps) {
  const defaultCurrentDate = row.currentDate ?? daysAgoISO(0);
  const defaultPrevDate =
    row.previousDate ??
    (period === 'daily'
      ? daysAgoISO(1)
      : period === 'weekly'
        ? daysAgoISO(8)
        : daysAgoISO(35));

  const [currentTimeInput, setCurrentTimeInput] = useState(
    secondsToInputString(row.currentBest)
  );
  const [currentDate, setCurrentDate] = useState(defaultCurrentDate);

  const [prevTimeInput, setPrevTimeInput] = useState(
    secondsToInputString(row.previousBest)
  );
  const [prevDate, setPrevDate] = useState(defaultPrevDate);

  const [targetInput, setTargetInput] = useState(
    secondsToInputString(row.targetSeconds)
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const periodLabel =
    period === 'daily'
      ? 'Day'
      : period === 'weekly'
        ? 'Weekly'
        : 'Monthly';

  const currentHeading =
    period === 'daily'
      ? 'Today / Current Day Timing'
      : period === 'weekly'
        ? 'Current Week Best Timing'
        : 'Current Month Best Timing';

  const prevHeading =
    period === 'daily'
      ? 'Yesterday / Previous Day Timing'
      : period === 'weekly'
        ? 'Previous Week Best Timing'
        : 'Previous Month Best Timing';

  const preview = useMemo(() => {
    const curr = currentTimeInput.trim()
      ? parseSwimTime(currentTimeInput)
      : null;
    const prev = prevTimeInput.trim() ? parseSwimTime(prevTimeInput) : null;
    const tgt = targetInput.trim() ? parseSwimTime(targetInput) : null;

    const delta =
      curr !== null && prev !== null
        ? Math.round((curr - prev) * 1000) / 1000
        : null;
    const gap =
      curr !== null && tgt !== null
        ? Math.round((curr - tgt) * 1000) / 1000
        : null;

    return { curr, prev, tgt, delta, gap };
  }, [currentTimeInput, prevTimeInput, targetInput]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const curr = currentTimeInput.trim()
      ? parseSwimTime(currentTimeInput)
      : null;
    const prev = prevTimeInput.trim() ? parseSwimTime(prevTimeInput) : null;
    const tgt = targetInput.trim() ? parseSwimTime(targetInput) : null;

    if (currentTimeInput.trim() && curr === null) {
      setError('Enter a valid Current timing (e.g. 24.382 or 1:01.250).');
      return;
    }
    if (prevTimeInput.trim() && prev === null) {
      setError('Enter a valid Previous timing (e.g. 24.850 or 1:02.100).');
      return;
    }
    if (targetInput.trim() && tgt === null) {
      setError('Enter a valid Target timing (e.g. 24.000 or 1:00.000).');
      return;
    }
    if (curr === null && prev === null && tgt === null) {
      setError('Enter at least one timing value to update.');
      return;
    }

    onSave({
      row,
      period,
      currentTimeSeconds: curr,
      currentDate,
      previousTimeSeconds: prev,
      previousDate: prevDate,
      targetSeconds: tgt,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-perf-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="update-perf-modal-title"
              className="text-base font-bold truncate"
            >
              Update {periodLabel} Performance
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              {row.swimmerCode} {row.swimmerName} · {row.ageGroup} ·{' '}
              {row.distance} {row.stroke}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Current Period Block */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <p className="text-xs font-bold text-navy-900">{currentHeading}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="upd-curr-time"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Timing (sec.ms or mm:ss.ms)
                </label>
                <input
                  id="upd-curr-time"
                  type="text"
                  value={currentTimeInput}
                  onChange={(e) => {
                    setCurrentTimeInput(e.target.value);
                    setError(null);
                  }}
                  placeholder="e.g. 24.382 or 1:00.250"
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>
              <div>
                <label
                  htmlFor="upd-curr-date"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Date
                </label>
                <input
                  id="upd-curr-date"
                  type="date"
                  value={currentDate}
                  onChange={(e) => setCurrentDate(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>
            </div>
          </div>

          {/* Previous Period Block */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <p className="text-xs font-bold text-navy-900">{prevHeading}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="upd-prev-time"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Timing (sec.ms or mm:ss.ms)
                </label>
                <input
                  id="upd-prev-time"
                  type="text"
                  value={prevTimeInput}
                  onChange={(e) => {
                    setPrevTimeInput(e.target.value);
                    setError(null);
                  }}
                  placeholder="e.g. 24.850 or 1:01.000"
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>
              <div>
                <label
                  htmlFor="upd-prev-date"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Date
                </label>
                <input
                  id="upd-prev-date"
                  type="date"
                  value={prevDate}
                  onChange={(e) => setPrevDate(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>
            </div>
          </div>

          {/* Target Timing & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="upd-target-time"
                className="block text-xs font-semibold text-slate-700 mb-1 inline-flex items-center gap-1"
              >
                <Target className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
                Target Timing (Optional)
              </label>
              <input
                id="upd-target-time"
                type="text"
                value={targetInput}
                onChange={(e) => {
                  setTargetInput(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. 24.000"
                className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>

            <div>
              <label
                htmlFor="upd-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Coach Note (Optional)
              </label>
              <input
                id="upd-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Strong underwater breakout"
                className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>
          </div>

          {/* Live Millisecond Delta Preview */}
          {preview.delta !== null && (
            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-600">
                Updated {periodLabel} Result:
              </span>
              {preview.delta < 0 ? (
                <span className="font-mono font-bold text-emerald-700 inline-flex items-center gap-1 tabular-nums">
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  {formatDeltaSeconds(preview.delta)} (
                  {formatDeltaMsBreakdown(preview.delta)}) · Improved
                </span>
              ) : preview.delta > 0 ? (
                <span className="font-mono font-bold text-red-700 inline-flex items-center gap-1 tabular-nums">
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  {formatDeltaSeconds(preview.delta)} (
                  {formatDeltaMsBreakdown(preview.delta)}) · Low Perf.
                </span>
              ) : (
                <span className="font-mono text-slate-600">0.000s (Steady)</span>
              )}
              {preview.gap !== null && preview.tgt !== null && (
                <span className="w-full text-[11px] font-mono text-slate-500 tabular-nums">
                  Target {formatSwimTime(preview.tgt)}:{' '}
                  {preview.gap <= 0
                    ? `Achieved (${formatDeltaSeconds(preview.gap)})`
                    : `${preview.gap.toFixed(3)}s remaining`}
                </span>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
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
              <Check className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
              Save {periodLabel} Update
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
