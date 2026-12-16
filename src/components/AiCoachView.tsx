import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  AGE_GROUPS,
  AgeGroup,
  AiLowPerformanceAdvice,
  ComparisonPeriod,
  ComparisonRow,
  SwimRecord,
} from '../types/swim';
import {
  formatDeltaMsBreakdown,
  formatDeltaSeconds,
  formatShortDate,
  formatSwimTime,
} from '../utils/timeUtils';
import { DailyWorkoutPanel } from './DailyWorkoutPanel';

const STORAGE_ADVICE_KEY = 'aquapulse_pro_ai_advice_v2';

export type AiCoachSubTab = 'low-perf' | 'workout';

interface AiCoachViewProps {
  records: SwimRecord[];
  comparisonRows: ComparisonRow[];
  period: ComparisonPeriod;
  initialSubTab?: AiCoachSubTab;
  focusedSwimmerId?: string | null;
  onPeriodChange: (period: ComparisonPeriod) => void;
  onNotify?: (
    type: 'success' | 'info' | 'error',
    title: string,
    detail?: string
  ) => void;
}

function getRowSignature(row: ComparisonRow): string {
  return `${row.currentBest ?? 'na'}__${row.deltaSeconds ?? 'na'}__${row.targetSeconds ?? 'na'}`;
}

function loadStoredAdvice(): Record<string, AiLowPerformanceAdvice> {
  try {
    const raw = localStorage.getItem(STORAGE_ADVICE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function AiCoachView({
  records,
  comparisonRows,
  period,
  initialSubTab = 'low-perf',
  focusedSwimmerId = null,
  onPeriodChange,
  onNotify,
}: AiCoachViewProps) {
  const [subTab, setSubTab] = useState<AiCoachSubTab>(initialSubTab);
  const [ageFilter, setAgeFilter] = useState<'All' | AgeGroup>('All');
  const [adviceMap, setAdviceMap] = useState<
    Record<string, AiLowPerformanceAdvice>
  >(loadStoredAdvice);
  const [isAutoLoading, setIsAutoLoading] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [loadingKeys, setLoadingKeys] = useState<Record<string, boolean>>({});
  const [errorByKey, setErrorByKey] = useState<Record<string, string>>({});

  const attemptedBatchSigRef = useRef<string>('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ADVICE_KEY, JSON.stringify(adviceMap));
    } catch {
      // Ignore quota errors
    }
  }, [adviceMap]);

  // All swimmers with Low Performance (seconds/ms going UP), sorted by largest time increase first
  const lowPerformanceRows = useMemo(() => {
    const declined = comparisonRows
      .filter((r) => r.status === 'declined')
      .filter((r) => ageFilter === 'All' || r.ageGroup === ageFilter)
      .sort((a, b) => (b.deltaSeconds ?? 0) - (a.deltaSeconds ?? 0));

    if (focusedSwimmerId) {
      const prioritized = declined.filter((r) => r.swimmerId === focusedSwimmerId);
      const rest = declined.filter((r) => r.swimmerId !== focusedSwimmerId);
      return [...prioritized, ...rest];
    }
    return declined;
  }, [comparisonRows, ageFilter, focusedSwimmerId]);

  // Swimmers behind their Target Timings (not declined, still chasing target)
  const behindTargetRows = useMemo(() => {
    const declinedKeys = new Set(lowPerformanceRows.map((r) => r.key));
    return comparisonRows
      .filter(
        (r) =>
          !declinedKeys.has(r.key) &&
          r.gapToTargetSeconds !== null &&
          r.gapToTargetSeconds > 0
      )
      .filter((r) => ageFilter === 'All' || r.ageGroup === ageFilter)
      .sort((a, b) => (b.gapToTargetSeconds ?? 0) - (a.gapToTargetSeconds ?? 0))
      .slice(0, 6);
  }, [comparisonRows, lowPerformanceRows, ageFilter]);

  const buildRecentHistory = useCallback(
    (row: ComparisonRow) => {
      return records
        .filter(
          (r) =>
            r.swimmerId === row.swimmerId &&
            r.stroke.toLowerCase() === row.stroke.toLowerCase() &&
            r.distance.toLowerCase() === row.distance.toLowerCase()
        )
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-5)
        .map((r) => `${formatShortDate(r.date)}: ${formatSwimTime(r.timeSeconds)}`)
        .join(', ');
    },
    [records]
  );

  // Automatic batch feedback generator for all low-performance swimmers
  const runAutoBatchFeedback = useCallback(
    async (rowsToAnalyze: ComparisonRow[], notifyOnComplete = false) => {
      if (rowsToAnalyze.length === 0) return;

      setIsAutoLoading(true);
      setBatchError(null);

      try {
        const payloadSwimmers = rowsToAnalyze.slice(0, 12).map((row) => ({
          rowKey: row.key,
          swimmerName: row.swimmerName,
          swimmerCode: row.swimmerCode,
          ageGroup: row.ageGroup,
          squad: row.squad,
          stroke: row.stroke,
          distance: row.distance,
          currentBestSeconds: row.currentBest,
          previousBestSeconds: row.previousBest,
          deltaSeconds: row.deltaSeconds,
          targetSeconds: row.targetSeconds,
          gapToTargetSeconds: row.gapToTargetSeconds,
          recentHistory: buildRecentHistory(row),
        }));

        const res = await fetch('/api/ai/auto-low-performance-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ swimmers: payloadSwimmers }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data?.error || `Automatic feedback request failed (${res.status})`
          );
        }

        const items = Array.isArray(data.items) ? data.items : [];
        const rowByKey = new Map(rowsToAnalyze.map((r) => [r.key, r]));

        setAdviceMap((prev) => {
          const next = { ...prev };
          for (const item of items) {
            const matchedRow = rowByKey.get(item.rowKey);
            if (!matchedRow) continue;
            next[matchedRow.key] = {
              rowKey: matchedRow.key,
              snapshotSignature: getRowSignature(matchedRow),
              swimmerId: matchedRow.swimmerId,
              swimmerName: matchedRow.swimmerName,
              stroke: matchedRow.stroke,
              distance: matchedRow.distance,
              diagnosis: item.diagnosis,
              bestAdvice: item.bestAdvice,
              tricks: Array.isArray(item.tricks) ? item.tricks : [],
              fixDrill: item.fixDrill,
              generatedAt: Date.now(),
            };
          }
          return next;
        });

        if (notifyOnComplete) {
          onNotify?.(
            'success',
            'Automatic feedback updated',
            `Refreshed advice & speed tricks for ${items.length} low-performance ${
              items.length === 1 ? 'swimmer' : 'swimmers'
            }`
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to generate automatic feedback right now.';
        setBatchError(msg);
      } finally {
        setIsAutoLoading(false);
      }
    },
    [buildRecentHistory, onNotify]
  );

  // Automatically trigger feedback whenever unanalyzed or updated low-performance swimmers exist
  useEffect(() => {
    if (subTab !== 'low-perf') return;
    const missingRows = lowPerformanceRows.filter((row) => {
      const existing = adviceMap[row.key];
      return !existing || existing.snapshotSignature !== getRowSignature(row);
    });

    if (missingRows.length === 0) return;

    const batchSig = missingRows
      .map((r) => `${r.key}:${getRowSignature(r)}`)
      .join('|');
    if (attemptedBatchSigRef.current === batchSig || isAutoLoading) return;

    attemptedBatchSigRef.current = batchSig;
    runAutoBatchFeedback(missingRows, false);
  }, [subTab, lowPerformanceRows, adviceMap, isAutoLoading, runAutoBatchFeedback]);

  // Single-card refresh (for individual swimmer card or Behind-Target swimmer)
  const fetchAdviceForRow = useCallback(
    async (row: ComparisonRow) => {
      setLoadingKeys((prev) => ({ ...prev, [row.key]: true }));
      setErrorByKey((prev) => {
        const next = { ...prev };
        delete next[row.key];
        return next;
      });

      try {
        const res = await fetch('/api/ai/low-performance-advice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rowKey: row.key,
            swimmerName: row.swimmerName,
            swimmerCode: row.swimmerCode,
            ageGroup: row.ageGroup,
            squad: row.squad,
            stroke: row.stroke,
            distance: row.distance,
            currentBestSeconds: row.currentBest,
            previousBestSeconds: row.previousBest,
            deltaSeconds: row.deltaSeconds,
            targetSeconds: row.targetSeconds,
            gapToTargetSeconds: row.gapToTargetSeconds,
            recentHistory: buildRecentHistory(row),
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `Failed to fetch advice (${res.status})`);
        }

        const saved: AiLowPerformanceAdvice = {
          rowKey: row.key,
          snapshotSignature: getRowSignature(row),
          swimmerId: row.swimmerId,
          swimmerName: row.swimmerName,
          stroke: row.stroke,
          distance: row.distance,
          diagnosis: data.advice.diagnosis,
          bestAdvice: data.advice.bestAdvice,
          tricks: Array.isArray(data.advice.tricks) ? data.advice.tricks : [],
          fixDrill: data.advice.fixDrill,
          generatedAt: Date.now(),
        };

        setAdviceMap((prev) => ({ ...prev, [row.key]: saved }));
        onNotify?.(
          'success',
          'Feedback refreshed',
          `${row.swimmerCode} ${row.swimmerName} · ${row.distance} ${row.stroke}`
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to generate feedback.';
        setErrorByKey((prev) => ({ ...prev, [row.key]: msg }));
      } finally {
        setLoadingKeys((prev) => ({ ...prev, [row.key]: false }));
      }
    },
    [buildRecentHistory, onNotify]
  );

  const renderSwimmerFeedbackCard = (
    row: ComparisonRow,
    isBehindTargetOnly = false
  ) => {
    const advice = adviceMap[row.key];
    const isRowLoading =
      Boolean(loadingKeys[row.key]) ||
      (!isBehindTargetOnly &&
        isAutoLoading &&
        (!advice || advice.snapshotSignature !== getRowSignature(row)));
    const errMsg = errorByKey[row.key];
    const isFocused = focusedSwimmerId === row.swimmerId;

    return (
      <article
        key={row.key}
        className={`bg-white rounded-xl border overflow-hidden ${
          isFocused
            ? 'border-aqua-500 ring-2 ring-aqua-500/20'
            : 'border-slate-200'
        }`}
      >
        {/* Swimmer Alert Header */}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-aqua-600">
                {row.swimmerCode}
              </span>
              <h3 className="text-sm font-bold text-navy-900">
                {row.swimmerName}
              </h3>
              <span className="text-xs text-slate-500">
                · {row.ageGroup} · {row.distance} {row.stroke}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
              {!isBehindTargetOnly && row.deltaSeconds !== null ? (
                <span className="inline-flex items-center gap-1 font-bold text-red-700">
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  {formatDeltaSeconds(row.deltaSeconds)} Low Perf. (
                  {formatDeltaMsBreakdown(row.deltaSeconds)})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  {row.gapToTargetSeconds?.toFixed(3)}s behind target
                </span>
              )}

              <span className="text-slate-600">
                Current:{' '}
                <strong className="text-navy-900">
                  {row.currentBest !== null ? formatSwimTime(row.currentBest) : '—'}
                </strong>
              </span>
              {row.previousBest !== null && (
                <span className="text-slate-500">
                  Prev: {formatSwimTime(row.previousBest)}
                </span>
              )}
              {row.targetSeconds !== null && (
                <span className="text-aqua-700">
                  Target: {formatSwimTime(row.targetSeconds)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isRowLoading}
            onClick={() => fetchAdviceForRow(row)}
            className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            {isRowLoading ? (
              <Loader2
                className="w-3.5 h-3.5 animate-spin text-aqua-600"
                aria-hidden="true"
              />
            ) : advice ? (
              <RefreshCw className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
            )}
            {isRowLoading
              ? 'Analyzing...'
              : advice
                ? 'Refresh Feedback'
                : 'Generate Tricks'}
          </button>
        </div>

        {/* Error banner */}
        {errMsg && (
          <div className="px-4 py-3 bg-red-50 border-b border-red-100 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errMsg}</span>
          </div>
        )}

        {/* Loading skeleton while auto-feedback is generating */}
        {isRowLoading && !advice && (
          <div className="p-5 bg-slate-50/50 flex items-center gap-2.5 text-xs text-slate-600">
            <Loader2
              className="w-4 h-4 text-aqua-600 animate-spin shrink-0"
              aria-hidden="true"
            />
            <span>
              Automatically analyzing {row.distance} {row.stroke} splits and
              generating speed tricks...
            </span>
          </div>
        )}

        {/* Automatic Feedback & Speed Tricks Body */}
        {advice && (
          <div className="p-4 space-y-4 bg-slate-50/50">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white rounded-lg border border-slate-200 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">
                  Why Time Went Up
                </p>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  {advice.diagnosis}
                </p>
              </div>
              <div className="bg-white rounded-lg border border-emerald-200 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 inline-flex items-center gap-1">
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                  Best Coach Advice
                </p>
                <p className="text-xs text-navy-900 font-medium mt-1 leading-relaxed">
                  {advice.bestAdvice}
                </p>
              </div>
            </div>

            {/* Pro Speed Tricks Grid */}
            {advice.tricks.length > 0 && (
              <div>
                <p className="text-xs font-bold text-navy-900 mb-2 inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
                  Pro Swimming Tricks to Shave Seconds &amp; Milliseconds
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {advice.tricks.map((trick, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-lg border border-slate-200 p-3 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-bold text-navy-900">
                            {idx + 1}. {trick.title}
                          </h4>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {trick.detail}
                        </p>
                      </div>
                      <p className="font-mono text-[11px] font-bold text-emerald-700 mt-2 pt-2 border-t border-slate-100 tabular-nums">
                        Est. Gain: -{trick.expectedGainMs}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Targeted Fix Drill */}
            {advice.fixDrill && (
              <div className="bg-navy-900 text-white rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-aqua-400">
                    Targeted Pool Fix Drill · {advice.fixDrill.name}
                  </p>
                  <p className="text-xs text-white font-mono mt-0.5">
                    {advice.fixDrill.prescription}
                  </p>
                </div>
                <p className="text-xs text-slate-300 sm:text-right sm:max-w-sm">
                  Cue: &ldquo;{advice.fixDrill.cue}&rdquo;
                </p>
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation Bar: Automatic Low Performance Feedback | Everyday Swimming Workout */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSubTab('low-perf')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              subTab === 'low-perf'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            Automatic Low-Perf Feedback ({lowPerformanceRows.length})
          </button>

          <button
            type="button"
            onClick={() => setSubTab('workout')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              subTab === 'workout'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
            Everyday Swimming Workout
          </button>
        </div>

        {subTab === 'low-perf' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onPeriodChange('daily')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  period === 'daily'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => onPeriodChange('weekly')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  period === 'weekly'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => onPeriodChange('monthly')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  period === 'monthly'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Monthly
              </button>
            </div>

            <select
              aria-label="Filter low performers by age group"
              value={ageFilter}
              onChange={(e) => setAgeFilter(e.target.value as 'All' | AgeGroup)}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              <option value="All">All Age Groups</option>
              {AGE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            {lowPerformanceRows.length > 0 && (
              <button
                type="button"
                disabled={isAutoLoading}
                onClick={() => {
                  attemptedBatchSigRef.current = '';
                  runAutoBatchFeedback(lowPerformanceRows, true);
                }}
                className="h-8 px-3 rounded-lg bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {isAutoLoading ? (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin text-aqua-400"
                    aria-hidden="true"
                  />
                ) : (
                  <RefreshCw
                    className="w-3.5 h-3.5 text-aqua-400"
                    aria-hidden="true"
                  />
                )}
                {isAutoLoading ? 'Updating Feedback...' : 'Refresh All Feedback'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* AUTOMATIC LOW-PERFORMANCE FEEDBACK VIEW */}
      {subTab === 'low-perf' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
                <AlertTriangle
                  className="w-4 h-4 text-red-600"
                  aria-hidden="true"
                />
                Automatic Low-Performance Coaching Feedback
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every swimmer whose {period} seconds &amp; milliseconds went up is automatically diagnosed below with best advice, 4 speed tricks, and a targeted pool drill.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('workout')}
              className="h-8 px-3 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarDays
                className="w-3.5 h-3.5 text-aqua-600"
                aria-hidden="true"
              />
              Open Today&apos;s Workout
            </button>
          </div>

          {batchError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{batchError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  attemptedBatchSigRef.current = '';
                  runAutoBatchFeedback(lowPerformanceRows, true);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white font-semibold shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {lowPerformanceRows.length === 0 ? (
            <div className="bg-white rounded-xl border border-emerald-200 p-8 text-center">
              <CheckCircle2
                className="w-8 h-8 text-emerald-600 mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-navy-900 mt-2">
                Zero Low-Performance Regressions in this Period
              </p>
              <p className="text-xs text-slate-500 mt-1">
                No swimmers slowed down in the selected {period} filter. Check Today&apos;s Swimming Workout to keep pushing for faster Personal Bests.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {lowPerformanceRows.map((row) =>
                renderSwimmerFeedbackCard(row, false)
              )}
            </div>
          )}

          {/* Swimmers Behind Target Timings */}
          {behindTargetRows.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="px-1">
                <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  Chasing Target Timing (Seconds/ms Gap Remaining)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Swimmers not slowing down, but still needing speed tricks to reach their target time.
                </p>
              </div>
              <div className="space-y-3">
                {behindTargetRows.map((row) =>
                  renderSwimmerFeedbackCard(row, true)
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* EVERYDAY SWIMMING WORKOUT VIEW */}
      {subTab === 'workout' && (
        <DailyWorkoutPanel
          comparisonRows={comparisonRows}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
