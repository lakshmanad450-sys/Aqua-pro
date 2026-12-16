import { ArrowDown, ArrowUp, Trophy, Users } from 'lucide-react';
import { ComparisonPeriod, ComparisonRow, SwimRecord } from '../types/swim';
import {
  formatDeltaMsBreakdown,
  formatDeltaSeconds,
  formatSwimTime,
} from '../utils/timeUtils';

interface KpiStripProps {
  rosterCount: number;
  totalFilteredLogs: number;
  period: ComparisonPeriod;
  filteredRows: ComparisonRow[];
  filteredRecords: SwimRecord[];
  onOpenSwimmers: () => void;
}

export function KpiStrip({
  rosterCount,
  totalFilteredLogs,
  period,
  filteredRows,
  filteredRecords,
  onOpenSwimmers,
}: KpiStripProps) {
  const periodWord =
    period === 'daily' ? 'Daily' : period === 'weekly' ? 'Weekly' : 'Monthly';

  const improvedRows = filteredRows.filter((r) => r.status === 'improved');
  const declinedRows = filteredRows.filter((r) => r.status === 'declined');

  // Average seconds going down (negative number) for improved swimmers
  const avgSecDown =
    improvedRows.length > 0
      ? improvedRows.reduce((acc, r) => acc + (r.deltaSeconds ?? 0), 0) /
        improvedRows.length
      : 0;

  // Biggest drop (most negative deltaSeconds)
  const bestDropRow =
    improvedRows.length > 0
      ? improvedRows.reduce((best, r) =>
          (r.deltaSeconds ?? 0) < (best.deltaSeconds ?? 0) ? r : best
        )
      : null;

  // Average seconds going up (positive number) for lowest-performance swimmers
  const avgSecUp =
    declinedRows.length > 0
      ? declinedRows.reduce((acc, r) => acc + (r.deltaSeconds ?? 0), 0) /
        declinedRows.length
      : 0;

  // Biggest time rise (most positive deltaSeconds)
  const worstRiseRow =
    declinedRows.length > 0
      ? declinedRows.reduce((worst, r) =>
          (r.deltaSeconds ?? 0) > (worst.deltaSeconds ?? 0) ? r : worst
        )
      : null;

  let bestRecord: SwimRecord | null = null;
  for (const r of filteredRecords) {
    if (!bestRecord || r.timeSeconds < bestRecord.timeSeconds) {
      bestRecord = r;
    }
  }

  return (
    <section
      aria-label="Performance summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {/* 1. Roster Swimmers */}
      <button
        type="button"
        onClick={onOpenSwimmers}
        className="text-left bg-white rounded-xl p-5 border border-slate-200 hover:border-aqua-500 transition-colors flex items-start justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aqua-500"
      >
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">Roster Swimmers</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-navy-900 mt-1.5">
            {rosterCount}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {totalFilteredLogs} recorded {totalFilteredLogs === 1 ? 'swim' : 'swims'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-lg bg-slate-100 text-navy-800 flex items-center justify-center shrink-0">
          <Users className="w-5 h-5" aria-hidden="true" />
        </div>
      </button>

      {/* 2. Improved — Seconds & ms Going Down */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            {periodWord} Improved (Time Down)
          </p>
          <div className="flex items-baseline gap-2 mt-1.5">
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
              {improvedRows.length}
            </p>
            <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {improvedRows.length > 0 ? formatDeltaSeconds(avgSecDown) : '0.000s'} avg
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 truncate tabular-nums">
            {bestDropRow && bestDropRow.deltaSeconds !== null
              ? `Best drop: ${formatDeltaMsBreakdown(bestDropRow.deltaSeconds)} (${bestDropRow.swimmerCode})`
              : 'Seconds going down = faster'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
          <ArrowDown className="w-5 h-5" aria-hidden="true" />
        </div>
      </div>

      {/* 3. Lowest Performance — Seconds & ms Going Up */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            {periodWord} Lowest Perf. (Time Up)
          </p>
          <div className="flex items-baseline gap-2 mt-1.5">
            <p className="text-2xl font-bold font-mono tabular-nums text-red-700">
              {declinedRows.length}
            </p>
            <span className="text-xs font-mono font-semibold text-red-700 tabular-nums">
              {declinedRows.length > 0 ? formatDeltaSeconds(avgSecUp) : '0.000s'} avg
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 truncate tabular-nums">
            {worstRiseRow && worstRiseRow.deltaSeconds !== null
              ? `Highest rise: ${formatDeltaMsBreakdown(worstRiseRow.deltaSeconds)} (${worstRiseRow.swimmerCode})`
              : 'All tracked swimmers on pace'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0">
          <ArrowUp className="w-5 h-5" aria-hidden="true" />
        </div>
      </div>

      {/* 4. Best Filtered Record */}
      <div className="bg-navy-900 rounded-xl p-5 border border-navy-800 text-white flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-aqua-400">Best Filtered Record</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1.5">
            {bestRecord ? formatSwimTime(bestRecord.timeSeconds) : '--.---s'}
          </p>
          <p className="text-xs text-slate-300 mt-1.5 truncate">
            {bestRecord
              ? `${bestRecord.swimmerName} · ${bestRecord.distance} ${bestRecord.stroke}`
              : 'No matching swims'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-lg bg-navy-800 text-aqua-400 flex items-center justify-center shrink-0">
          <Trophy className="w-5 h-5" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
