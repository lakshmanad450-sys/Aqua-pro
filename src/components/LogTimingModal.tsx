import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { STANDARD_DISTANCES, STANDARD_STROKES, Swimmer } from '../types/swim';
import {
  formatSwimTime,
  normalizeDistance,
  parseSwimTime,
  toLocalDateISO,
} from '../utils/timeUtils';

interface LogTimingModalProps {
  swimmers: Swimmer[];
  onClose: () => void;
  onSave: (payload: {
    swimmerId: string;
    stroke: string;
    distance: string;
    timeSeconds: number;
    date: string;
    notes?: string;
  }) => void;
}

export function LogTimingModal({
  swimmers,
  onClose,
  onSave,
}: LogTimingModalProps) {
  const [swimmerId, setSwimmerId] = useState(swimmers[0]?.id ?? '');
  const [stroke, setStroke] = useState('Freestyle');
  const [distanceSelect, setDistanceSelect] = useState('50m');
  const [customDistance, setCustomDistance] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [date, setDate] = useState(() => toLocalDateISO(new Date()));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const parsedPreview = useMemo(() => {
    if (!timeInput.trim()) return null;
    return parseSwimTime(timeInput);
  }, [timeInput]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!swimmerId) {
      setError('Select a swimmer.');
      return;
    }

    const trimmedStroke = stroke.trim();
    if (!trimmedStroke) {
      setError('Enter a stroke.');
      return;
    }

    const finalDistance =
      distanceSelect === 'custom'
        ? normalizeDistance(customDistance)
        : distanceSelect;
    if (!finalDistance) {
      setError('Enter a custom distance.');
      return;
    }

    const parsed = parseSwimTime(timeInput);
    if (parsed === null) {
      setError('Invalid timing. Use seconds (27.85) or mm:ss.cc (1:02.40).');
      return;
    }

    onSave({
      swimmerId,
      stroke: trimmedStroke,
      distance: finalDistance,
      timeSeconds: parsed,
      date,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
          <div>
            <h2 id="log-modal-title" className="text-base font-bold">
              Log Swim Timing
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Record a single multi-distance split with optional coach notes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="modal-swimmer"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Swimmer
            </label>
            <select
              id="modal-swimmer"
              value={swimmerId}
              onChange={(e) => setSwimmerId(e.target.value)}
              required
              className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              {swimmers.map((sw) => (
                <option key={sw.id} value={sw.id}>
                  {sw.code} {sw.name} ({sw.ageGroup} · {sw.squad})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="modal-stroke"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Stroke
              </label>
              <input
                id="modal-stroke"
                type="text"
                list="modal-stroke-list"
                value={stroke}
                onChange={(e) => setStroke(e.target.value)}
                required
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
              <datalist id="modal-stroke-list">
                {STANDARD_STROKES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="modal-distance"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Distance
              </label>
              <div className="flex gap-2">
                <select
                  id="modal-distance"
                  value={distanceSelect}
                  onChange={(e) => setDistanceSelect(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                >
                  {STANDARD_DISTANCES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                  <option value="custom">Custom...</option>
                </select>
                {distanceSelect === 'custom' && (
                  <input
                    type="text"
                    aria-label="Custom distance"
                    value={customDistance}
                    onChange={(e) => setCustomDistance(e.target.value)}
                    placeholder="75m"
                    required
                    className="w-24 shrink-0 h-10 rounded-lg border border-slate-300 px-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="modal-time"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Timing
                </label>
                {parsedPreview !== null && (
                  <span className="text-xs font-mono tabular-nums text-aqua-600 font-semibold">
                    {formatSwimTime(parsedPreview)}
                  </span>
                )}
              </div>
              <input
                id="modal-time"
                type="text"
                value={timeInput}
                onChange={(e) => {
                  setTimeInput(e.target.value);
                  if (error) setError(null);
                }}
                required
                placeholder="27.854 or 1:02.405"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>

            <div>
              <label
                htmlFor="modal-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Date
              </label>
              <input
                id="modal-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-notes"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Coach Notes (optional)
            </label>
            <input
              id="modal-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Block start, tight flip turns, post-threshold set"
              className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4 text-aqua-400" aria-hidden="true" />
              Save Timing
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
