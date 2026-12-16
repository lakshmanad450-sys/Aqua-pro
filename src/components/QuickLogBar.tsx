import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { STANDARD_DISTANCES, STANDARD_STROKES, Swimmer } from '../types/swim';
import {
  formatSwimTime,
  normalizeDistance,
  parseSwimTime,
  toLocalDateISO,
} from '../utils/timeUtils';

interface QuickLogBarProps {
  swimmers: Swimmer[];
  onQuickSave: (payload: {
    stroke: string;
    distance: string;
    swimmerQuery: string;
    timeSeconds: number;
    date: string;
  }) => void;
}

export function QuickLogBar({ swimmers, onQuickSave }: QuickLogBarProps) {
  const [stroke, setStroke] = useState('Freestyle');
  const [distanceSelect, setDistanceSelect] = useState('50m');
  const [customDistance, setCustomDistance] = useState('');
  const [swimmerQuery, setSwimmerQuery] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [date, setDate] = useState(() => toLocalDateISO(new Date()));
  const [error, setError] = useState<string | null>(null);

  const parsedPreview = useMemo(() => {
    if (!timeInput.trim()) return null;
    return parseSwimTime(timeInput);
  }, [timeInput]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedStroke = stroke.trim();
    if (!trimmedStroke) {
      setError('Enter a stroke name.');
      return;
    }

    const finalDistance =
      distanceSelect === 'custom'
        ? normalizeDistance(customDistance)
        : distanceSelect;
    if (!finalDistance) {
      setError('Enter a custom distance (e.g. 75m).');
      return;
    }

    if (!swimmerQuery.trim()) {
      setError('Select or enter a swimmer (#01–#25 or name).');
      return;
    }

    const parsedSeconds = parseSwimTime(timeInput);
    if (parsedSeconds === null) {
      setError('Invalid timing. Use seconds (27.85) or mm:ss.cc (1:02.40).');
      return;
    }

    onQuickSave({
      stroke: trimmedStroke,
      distance: finalDistance,
      swimmerQuery: swimmerQuery.trim(),
      timeSeconds: parsedSeconds,
      date,
    });

    setTimeInput('');
    setSwimmerQuery('');
  };

  return (
    <section
      aria-labelledby="quick-log-heading"
      className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-3.5">
        <h2
          id="quick-log-heading"
          className="text-sm font-bold text-navy-900 tracking-tight"
        >
          Quick Record Timing
        </h2>
        <p className="text-xs text-slate-500">
          Format <span className="font-mono text-slate-700">27.854</span> or{' '}
          <span className="font-mono text-slate-700">1:02.405</span> (sec &amp; ms)
          <span className="mx-1.5 text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-emerald-700 font-medium">
            Green ↓ Sec/ms Down (Improved)
          </span>
          <span className="mx-1.5 text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="text-red-700 font-medium">
            Red ↑ Sec/ms Up (Low Perf.)
          </span>
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
      >
        {/* 1. Stroke */}
        <div className="lg:col-span-2">
          <label
            htmlFor="quick-stroke"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            1. Stroke
          </label>
          <input
            id="quick-stroke"
            type="text"
            list="quick-stroke-list"
            value={stroke}
            onChange={(e) => setStroke(e.target.value)}
            required
            placeholder="Freestyle"
            className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500 focus:border-aqua-500"
          />
          <datalist id="quick-stroke-list">
            {STANDARD_STROKES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>

        {/* 2. Distance */}
        <div className="lg:col-span-2">
          <label
            htmlFor="quick-distance"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            2. Distance
          </label>
          <div className="flex gap-1.5">
            <select
              id="quick-distance"
              value={distanceSelect}
              onChange={(e) => setDistanceSelect(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 px-2.5 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500 focus:border-aqua-500"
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
                className="w-20 shrink-0 h-10 rounded-lg border border-slate-300 px-2.5 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            )}
          </div>
        </div>

        {/* 3. Swimmer */}
        <div className="lg:col-span-3">
          <label
            htmlFor="quick-swimmer"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            3. Swimmer (#01–#{String(swimmers.length).padStart(2, '0')})
          </label>
          <input
            id="quick-swimmer"
            type="text"
            list="quick-swimmer-list"
            value={swimmerQuery}
            onChange={(e) => setSwimmerQuery(e.target.value)}
            required
            placeholder="Type #01 or swimmer name"
            className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500 focus:border-aqua-500"
          />
          <datalist id="quick-swimmer-list">
            {swimmers.map((sw) => (
              <option key={sw.id} value={`${sw.code} ${sw.name}`} />
            ))}
          </datalist>
        </div>

        {/* 4. Timing */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="quick-time"
              className="block text-xs font-semibold text-slate-600"
            >
              4. Timing
            </label>
            {parsedPreview !== null && (
              <span className="text-[11px] font-mono tabular-nums text-aqua-600 font-medium">
                {formatSwimTime(parsedPreview)}
              </span>
            )}
          </div>
          <input
            id="quick-time"
            type="text"
            value={timeInput}
            onChange={(e) => {
              setTimeInput(e.target.value);
              if (error) setError(null);
            }}
            required
            placeholder="27.854 or 1:02.405"
            className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500 focus:border-aqua-500"
          />
        </div>

        {/* 5. Date */}
        <div className="lg:col-span-2">
          <label
            htmlFor="quick-date"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            5. Date
          </label>
          <input
            id="quick-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500 focus:border-aqua-500"
          />
        </div>

        {/* Save Button */}
        <div className="lg:col-span-1">
          <button
            type="submit"
            className="w-full h-10 bg-navy-900 hover:bg-navy-800 text-white font-semibold px-3 rounded-lg text-sm transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aqua-500"
          >
            <Check className="w-4 h-4 text-aqua-400" aria-hidden="true" />
            Save
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
