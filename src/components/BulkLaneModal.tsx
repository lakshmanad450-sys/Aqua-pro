import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  AGE_GROUPS,
  AgeGroup,
  STANDARD_DISTANCES,
  STANDARD_STROKES,
  Swimmer,
} from '../types/swim';
import {
  formatSwimTime,
  normalizeDistance,
  parseSwimTime,
  toLocalDateISO,
} from '../utils/timeUtils';

interface BulkLaneModalProps {
  swimmers: Swimmer[];
  onClose: () => void;
  onBulkSave: (
    entries: {
      swimmerId: string;
      stroke: string;
      distance: string;
      timeSeconds: number;
      date: string;
      notes?: string;
    }[]
  ) => void;
}

export function BulkLaneModal({
  swimmers,
  onClose,
  onBulkSave,
}: BulkLaneModalProps) {
  const [stroke, setStroke] = useState('Freestyle');
  const [distanceSelect, setDistanceSelect] = useState('50m');
  const [customDistance, setCustomDistance] = useState('');
  const [date, setDate] = useState(() => toLocalDateISO(new Date()));
  const [ageGroupFilter, setAgeGroupFilter] = useState<'All' | AgeGroup>('All');
  const [sessionNote, setSessionNote] = useState('');
  const [timesBySwimmer, setTimesBySwimmer] = useState<Record<string, string>>({});

  const visibleSwimmers = useMemo(() => {
    if (ageGroupFilter === 'All') return swimmers;
    return swimmers.filter((s) => s.ageGroup === ageGroupFilter);
  }, [swimmers, ageGroupFilter]);

  const parsedEntries = useMemo(() => {
    const valid: { swimmerId: string; timeSeconds: number }[] = [];
    const invalidIds = new Set<string>();

    for (const [swId, raw] of Object.entries(timesBySwimmer)) {
      if (!raw.trim()) continue;
      const secs = parseSwimTime(raw);
      if (secs === null) {
        invalidIds.add(swId);
      } else {
        valid.push({ swimmerId: swId, timeSeconds: secs });
      }
    }
    return { valid, invalidIds };
  }, [timesBySwimmer]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedEntries.valid.length === 0 || parsedEntries.invalidIds.size > 0) {
      return;
    }

    const finalDistance =
      distanceSelect === 'custom'
        ? normalizeDistance(customDistance)
        : distanceSelect;
    if (!finalDistance || !stroke.trim()) return;

    onBulkSave(
      parsedEntries.valid.map((item) => ({
        swimmerId: item.swimmerId,
        stroke: stroke.trim(),
        distance: finalDistance,
        timeSeconds: item.timeSeconds,
        date,
        notes: sessionNote.trim() || undefined,
      }))
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 id="bulk-modal-title" className="text-base font-bold">
              Bulk Lane Entry
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Set the event once and tab down the 25-swimmer roster to record an entire training set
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

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Shared Event Settings */}
          <div className="p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 shrink-0">
            <div className="lg:col-span-3">
              <label
                htmlFor="bulk-stroke"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Stroke
              </label>
              <input
                id="bulk-stroke"
                type="text"
                list="bulk-stroke-list"
                value={stroke}
                onChange={(e) => setStroke(e.target.value)}
                required
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
              <datalist id="bulk-stroke-list">
                {STANDARD_STROKES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="bulk-distance"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Distance
              </label>
              <div className="flex gap-1.5">
                <select
                  id="bulk-distance"
                  value={distanceSelect}
                  onChange={(e) => setDistanceSelect(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-aqua-500"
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
                    className="w-20 shrink-0 h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-aqua-500"
                  />
                )}
              </div>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="bulk-date"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Session Date
              </label>
              <input
                id="bulk-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="bulk-age-group"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Filter Age Group
              </label>
              <select
                id="bulk-age-group"
                value={ageGroupFilter}
                onChange={(e) =>
                  setAgeGroupFilter(e.target.value as 'All' | AgeGroup)
                }
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-aqua-500"
              >
                <option value="All">All Groups ({swimmers.length})</option>
                {AGE_GROUPS.map((grp) => (
                  <option key={grp} value={grp}>
                    {grp}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-12">
              <input
                type="text"
                value={sessionNote}
                onChange={(e) => setSessionNote(e.target.value)}
                placeholder="Optional shared session note (e.g. Friday Time Trial, Push Start)..."
                aria-label="Shared session note"
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>
          </div>

          {/* Scrollable Swimmer Lane Rows */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {visibleSwimmers.map((sw) => {
              const rawVal = timesBySwimmer[sw.id] ?? '';
              const isInvalid = parsedEntries.invalidIds.has(sw.id);
              const parsed = rawVal.trim() ? parseSwimTime(rawVal) : null;

              return (
                <div
                  key={sw.id}
                  className="px-5 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs font-semibold text-aqua-600 tabular-nums">
                        {sw.code}
                      </span>
                      <span className="text-sm font-semibold text-navy-900 truncate">
                        {sw.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {sw.ageGroup} · {sw.squad} · {sw.primaryStroke}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {parsed !== null && (
                      <span className="text-xs font-mono tabular-nums text-emerald-700 font-semibold hidden sm:inline">
                        {formatSwimTime(parsed)}
                      </span>
                    )}
                    {isInvalid && (
                      <span className="text-[11px] font-medium text-red-600 hidden sm:inline">
                        Invalid format
                      </span>
                    )}
                    <input
                      type="text"
                      value={rawVal}
                      onChange={(e) =>
                        setTimesBySwimmer((prev) => ({
                          ...prev,
                          [sw.id]: e.target.value,
                        }))
                      }
                      placeholder="27.85 or 1:02.40"
                      aria-label={`Timing for ${sw.code} ${sw.name}`}
                      className={`w-36 h-9 rounded-lg border px-3 text-sm font-mono tabular-nums text-right focus:outline-none focus:ring-2 ${
                        isInvalid
                          ? 'border-red-400 bg-red-50/40 focus:ring-red-400'
                          : 'border-slate-300 bg-white focus:ring-aqua-500'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-slate-600 tabular-nums">
              {parsedEntries.invalidIds.size > 0 ? (
                <span className="text-red-700 font-semibold">
                  Fix {parsedEntries.invalidIds.size} invalid timing{' '}
                  {parsedEntries.invalidIds.size === 1 ? 'entry' : 'entries'} before saving.
                </span>
              ) : (
                <>
                  Ready to log{' '}
                  <span className="font-bold text-navy-900">
                    {parsedEntries.valid.length}
                  </span>{' '}
                  {parsedEntries.valid.length === 1 ? 'timing' : 'timings'}
                </>
              )}
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  parsedEntries.valid.length === 0 ||
                  parsedEntries.invalidIds.size > 0
                }
                className="h-10 px-5 rounded-lg bg-navy-900 hover:bg-navy-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 text-aqua-400" aria-hidden="true" />
                Save{' '}
                {parsedEntries.valid.length > 0
                  ? `${parsedEntries.valid.length} Timings`
                  : 'Timings'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
