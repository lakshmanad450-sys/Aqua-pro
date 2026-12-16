import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  LineChart as LineChartIcon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  ComparisonPeriod,
  ComparisonRow,
  PerformanceStatus,
} from '../types/swim';
import {
  formatDeltaMsBreakdown,
  formatDeltaSeconds,
  formatPct,
  formatShortDate,
  formatSwimTime,
  getPeriodRanges,
} from '../utils/timeUtils';

type SortKey = 'swimmer' | 'currentBest' | 'delta' | 'target' | 'pb';

interface ComparisonMatrixProps {
  rows: ComparisonRow[];
  period: ComparisonPeriod;
  onInspectTrend: (swimmerId: string, stroke: string, distance: string) => void;
  onOpenProfile?: (swimmerId: string) => void;
  onGetAiAdvice?: (swimmerId: string) => void;
  onUpdateRow?: (row: ComparisonRow) => void;
  onOpenLogModal: () => void;
}

export function ComparisonMatrix({
  rows,
  period,
  onInspectTrend,
  onOpenProfile,
  onGetAiAdvice,
  onUpdateRow,
  onOpenLogModal,
}: ComparisonMatrixProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PerformanceStatus>('all');
  // Default sort: delta ascending (most seconds/ms going DOWN = biggest improvement first)
  const [sortKey, setSortKey] = useState<SortKey>('delta');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const ranges = useMemo(() => getPeriodRanges(period), [period]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const displayedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.swimmerName.toLowerCase().includes(q) ||
        row.swimmerCode.toLowerCase().includes(q) ||
        row.ageGroup.toLowerCase().includes(q) ||
        row.stroke.toLowerCase().includes(q) ||
        row.distance.toLowerCase().includes(q) ||
        row.squad.toLowerCase().includes(q)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case 'swimmer':
          return a.swimmerCode.localeCompare(b.swimmerCode) * mult;
        case 'currentBest': {
          const av = a.currentBest ?? 999999;
          const bv = b.currentBest ?? 999999;
          return (av - bv) * mult;
        }
        case 'pb':
          return (a.allTimePb - b.allTimePb) * mult;
        case 'target': {
          const av = a.gapToTargetSeconds ?? (sortDir === 'asc' ? 999999 : -999999);
          const bv = b.gapToTargetSeconds ?? (sortDir === 'asc' ? 999999 : -999999);
          return (av - bv) * mult;
        }
        case 'delta':
        default: {
          // Sort strictly by seconds & milliseconds delta (negative = down/improved, positive = up/lowest perf)
          const av = a.deltaSeconds ?? (sortDir === 'asc' ? 999999 : -999999);
          const bv = b.deltaSeconds ?? (sortDir === 'asc' ? 999999 : -999999);
          return (av - bv) * mult;
        }
      }
    });
  }, [rows, search, statusFilter, sortKey, sortDir]);

  const statusTabs: { id: 'all' | PerformanceStatus; label: string }[] = [
    { id: 'all', label: `All (${rows.length})` },
    {
      id: 'improved',
      label: `Time Down (${rows.filter((r) => r.status === 'improved').length})`,
    },
    {
      id: 'declined',
      label: `Time Up (${rows.filter((r) => r.status === 'declined').length})`,
    },
    {
      id: 'baseline',
      label: `Baseline (${rows.filter((r) => r.status === 'baseline' || r.status === 'steady').length})`,
    },
  ];

  return (
    <section
      aria-labelledby="comparison-matrix-heading"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      {/* Header & Local Controls */}
      <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2
            id="comparison-matrix-heading"
            className="text-lg font-bold text-navy-900 tracking-tight"
          >
            {ranges.label} Seconds &amp; Milliseconds Performance Report
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Current ({ranges.currentLabel}) vs. Previous ({ranges.prevLabel}) ·{' '}
            <span className="text-emerald-700 font-semibold">
              ↓ Seconds/ms Down = Improvement
            </span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="text-red-700 font-semibold">
              ↑ Seconds/ms Up = Lowest Performance
            </span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Status Filter Segmented Buttons */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-navy-900 shadow-xs'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search #01, swimmer, group..."
              aria-label="Search swimmers in comparison matrix"
              className="w-full sm:w-52 h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            />
          </div>
        </div>
      </div>

      {/* Data Table */}
      {displayedRows.length === 0 ? (
        <div className="py-14 px-6 text-center">
          <p className="text-sm font-semibold text-navy-900">
            No performance comparisons match the current filters
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Try switching to All Distances or All Strokes, or log a new timing for the current{' '}
            {period === 'daily' ? 'day' : period === 'weekly' ? 'week' : 'month'}.
          </p>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="mt-4 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold px-4 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Log First Timing
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('swimmer')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                  >
                    Swimmer
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Event</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  {period === 'daily'
                    ? 'Prev Day'
                    : period === 'weekly'
                      ? 'Prev Week'
                      : 'Prev Month'}
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('currentBest')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer ml-auto"
                  >
                    {period === 'daily' ? 'Today / Day Best' : 'Current Best'}
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('delta')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer ml-auto"
                  >
                    Performance (Sec &amp; ms)
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('target')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer ml-auto"
                  >
                    Target &amp; Gap
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('pb')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer ml-auto"
                  >
                    All-Time PB
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {displayedRows.map((row) => (
                <tr
                  key={row.key}
                  className="hover:bg-slate-50/90 transition-colors"
                >
                  {/* Swimmer */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenProfile?.(row.swimmerId)}
                      className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aqua-500 rounded-sm"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold text-aqua-600 tabular-nums">
                          {row.swimmerCode}
                        </span>
                        <span className="font-semibold text-navy-900 group-hover:text-aqua-600 transition-colors">
                          {row.swimmerName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {row.ageGroup} · {row.squad}
                      </p>
                    </button>
                  </td>

                  {/* Event */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-medium text-slate-800">{row.distance}</span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600">{row.stroke}</span>
                  </td>

                  {/* Previous Period Best */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="font-mono tabular-nums text-slate-700 text-xs sm:text-sm">
                      {row.previousBest !== null
                        ? formatSwimTime(row.previousBest)
                        : '—'}
                    </div>
                    {row.previousDate && (
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {formatShortDate(row.previousDate)}
                      </div>
                    )}
                  </td>

                  {/* Current Period Best */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="font-mono tabular-nums font-semibold text-navy-900 text-xs sm:text-sm">
                      {row.currentBest !== null
                        ? formatSwimTime(row.currentBest)
                        : '—'}
                    </div>
                    {row.currentDate && (
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {formatShortDate(row.currentDate)}
                      </div>
                    )}
                  </td>

                  {/* Primary Performance Column: Seconds & Milliseconds Going Down vs Up */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {row.deltaSeconds !== null ? (
                      row.status === 'improved' ? (
                        <div>
                          <div className="inline-flex items-center justify-end gap-1 font-mono tabular-nums text-xs sm:text-sm font-bold text-emerald-700">
                            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            {formatDeltaSeconds(row.deltaSeconds)}
                            <span className="font-sans text-[11px] font-semibold ml-0.5">
                              Improved
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-700/80 font-mono tabular-nums mt-0.5">
                            {formatDeltaMsBreakdown(row.deltaSeconds)}
                            {row.pctImprovement !== null &&
                              ` · ${formatPct(row.pctImprovement)}`}
                          </div>
                        </div>
                      ) : row.status === 'declined' ? (
                        <div>
                          <div className="inline-flex items-center justify-end gap-1 font-mono tabular-nums text-xs sm:text-sm font-bold text-red-700">
                            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            {formatDeltaSeconds(row.deltaSeconds)}
                            <span className="font-sans text-[11px] font-semibold ml-0.5">
                              Low Perf.
                            </span>
                          </div>
                          <div className="text-[11px] text-red-700/80 font-mono tabular-nums mt-0.5">
                            {formatDeltaMsBreakdown(row.deltaSeconds)}
                            {row.pctImprovement !== null &&
                              ` · ${formatPct(row.pctImprovement)}`}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs font-mono text-slate-500">
                          0.000s (0 ms · Steady)
                        </div>
                      )
                    ) : (
                      <span className="text-xs text-slate-500">
                        {row.currentBest !== null ? 'New baseline' : 'No current swim'}
                      </span>
                    )}
                  </td>

                  {/* Target Timing & Gap in Seconds/ms */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {row.targetSeconds !== null && row.gapToTargetSeconds !== null ? (
                      <div>
                        <div className="font-mono tabular-nums text-xs font-semibold text-navy-900 inline-flex items-center justify-end gap-1">
                          <Target
                            className="w-3 h-3 text-aqua-600"
                            aria-hidden="true"
                          />
                          {formatSwimTime(row.targetSeconds)}
                        </div>
                        <div
                          className={`text-[11px] font-mono tabular-nums mt-0.5 font-semibold ${
                            row.gapToTargetSeconds <= 0
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {row.gapToTargetSeconds <= 0
                            ? `Achieved (${formatDeltaSeconds(row.gapToTargetSeconds)})`
                            : `${row.gapToTargetSeconds.toFixed(3)}s to go`}
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenProfile?.(row.swimmerId)}
                        className="text-xs text-slate-400 hover:text-aqua-600 cursor-pointer"
                      >
                        Set target
                      </button>
                    )}
                  </td>

                  {/* All-Time PB */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="font-mono tabular-nums text-xs font-semibold text-slate-800">
                      {formatSwimTime(row.allTimePb)}
                    </div>
                    {row.isNewPb && (
                      <div className="text-[11px] font-semibold text-aqua-600">
                        New PB
                      </div>
                    )}
                  </td>

                  {/* Direct Update, Auto Feedback & Trend Actions */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1">
                      {onUpdateRow && (
                        <button
                          type="button"
                          onClick={() => onUpdateRow(row)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:bg-navy-900 hover:text-white transition-colors px-2 py-1 rounded-md bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          Update
                        </button>
                      )}
                      {row.status === 'declined' && onGetAiAdvice && (
                        <button
                          type="button"
                          onClick={() => onGetAiAdvice(row.swimmerId)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-white hover:bg-red-700 transition-colors px-2 py-1 rounded-md bg-red-50 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          Auto Feedback
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onInspectTrend(row.swimmerId, row.stroke, row.distance)
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-aqua-600 hover:text-navy-900 transition-colors px-2 py-1 rounded-md hover:bg-slate-100 cursor-pointer"
                      >
                        <LineChartIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        Chart
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
