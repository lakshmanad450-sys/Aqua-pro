import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDown, ArrowUp, Award, TrendingDown, Users } from 'lucide-react';
import {
  AGE_GROUPS,
  ComparisonPeriod,
  ComparisonRow,
  SwimRecord,
  Swimmer,
} from '../types/swim';
import {
  SwimmerDivision,
  calculateAge,
  distanceSortValue,
  formatDeltaMsBreakdown,
  formatDeltaSeconds,
  formatPct,
  formatShortDate,
  formatSwimTime,
  getDivisionLabel,
  getSwimmerDivision,
} from '../utils/timeUtils';

interface PerformanceChartsProps {
  swimmers: Swimmer[];
  records: SwimRecord[];
  comparisonRows: ComparisonRow[];
  period: ComparisonPeriod;
  focusedTarget: { swimmerId: string; stroke: string; distance: string } | null;
  expanded?: boolean;
}

interface ProgressionPoint {
  date: string;
  label: string;
  timeSeconds: number | null;
  compareTimeSeconds: number | null;
  notes?: string;
  compareNotes?: string;
}

interface BarPoint {
  name: string;
  fullLabel: string;
  value: number;
  deltaSeconds: number;
  pct: number;
}

interface AgeChartPoint {
  bucket: string;
  subLabel: string;
  fastestPb: number;
  avgTime: number;
  swimmerCount: number;
  leaderCode: string;
  leaderName: string;
  leaderId: string;
  avgDropSeconds: number | null;
}

interface DivisionStat {
  division: SwimmerDivision;
  label: string;
  shortLabel: string;
  swimmerCount: number;
  fastestPb: number | null;
  fastestLeader: string;
  fastestSwimmerId: string | null;
  fastestEvent: string;
  avgImprovementSec: number;
  improvedCount: number;
}

const DIVISION_FILTERS: { id: 'all' | SwimmerDivision; label: string }[] = [
  { id: 'all', label: 'All Swimmers' },
  { id: 'kids', label: 'Kids (≤10 yrs)' },
  { id: 'juniors', label: 'Juniors (11–14)' },
  { id: 'men', label: 'Men (15+ yrs)' },
  { id: 'women', label: 'Women (15+ yrs)' },
];

export function PerformanceCharts({
  swimmers,
  records,
  comparisonRows,
  period,
  focusedTarget,
  expanded = false,
}: PerformanceChartsProps) {
  const [selectedSwimmerId, setSelectedSwimmerId] = useState<string>(
    focusedTarget?.swimmerId ?? swimmers[0]?.id ?? ''
  );
  const [compareSwimmerId, setCompareSwimmerId] = useState<string>('none');
  const [selectedStroke, setSelectedStroke] = useState<string>(
    focusedTarget?.stroke ?? 'Freestyle'
  );
  const [selectedDistance, setSelectedDistance] = useState<string>(
    focusedTarget?.distance ?? '50m'
  );
  const [fastestAtTop, setFastestAtTop] = useState(true);
  const [barMetric, setBarMetric] = useState<'seconds' | 'pct'>('seconds');

  // Age-wise performance graph state
  const [divisionFilter, setDivisionFilter] = useState<'all' | SwimmerDivision>(
    'all'
  );
  const [ageChartMode, setAgeChartMode] = useState<'groups' | 'exact-age'>(
    'groups'
  );
  const [ageEventFilter, setAgeEventFilter] = useState<string>('50m__Freestyle');

  useEffect(() => {
    if (focusedTarget) {
      setSelectedSwimmerId(focusedTarget.swimmerId);
      setSelectedStroke(focusedTarget.stroke);
      setSelectedDistance(focusedTarget.distance);
    }
  }, [focusedTarget]);

  const swimmerRecords = useMemo(
    () => records.filter((r) => r.swimmerId === selectedSwimmerId),
    [records, selectedSwimmerId]
  );

  const availableStrokes = useMemo(() => {
    const set = new Set<string>(swimmerRecords.map((r) => r.stroke));
    if (set.size === 0) return ['Freestyle'];
    return Array.from(set).sort();
  }, [swimmerRecords]);

  useEffect(() => {
    if (
      availableStrokes.length > 0 &&
      !availableStrokes.includes(selectedStroke)
    ) {
      setSelectedStroke(availableStrokes[0]);
    }
  }, [availableStrokes, selectedStroke]);

  const availableDistances = useMemo(() => {
    const set = new Set<string>(
      swimmerRecords
        .filter((r) => r.stroke === selectedStroke)
        .map((r) => r.distance)
    );
    if (set.size === 0) return ['50m'];
    return Array.from(set).sort(
      (a, b) => distanceSortValue(a) - distanceSortValue(b)
    );
  }, [swimmerRecords, selectedStroke]);

  useEffect(() => {
    if (
      availableDistances.length > 0 &&
      !availableDistances.includes(selectedDistance)
    ) {
      setSelectedDistance(availableDistances[0]);
    }
  }, [availableDistances, selectedDistance]);

  const selectedSwimmer = swimmers.find((s) => s.id === selectedSwimmerId);
  const compareSwimmer =
    compareSwimmerId !== 'none'
      ? swimmers.find((s) => s.id === compareSwimmerId)
      : undefined;

  // Candidates for head-to-head comparison who have swims in this event first, then rest
  const compareOptions = useMemo(() => {
    const withSameEvent = new Set(
      records
        .filter(
          (r) => r.stroke === selectedStroke && r.distance === selectedDistance
        )
        .map((r) => r.swimmerId)
    );
    return swimmers
      .filter((s) => s.id !== selectedSwimmerId)
      .sort((a, b) => {
        const aHas = withSameEvent.has(a.id) ? 0 : 1;
        const bHas = withSameEvent.has(b.id) ? 0 : 1;
        if (aHas !== bHas) return aHas - bHas;
        return a.code.localeCompare(b.code);
      })
      .map((s) => ({
        swimmer: s,
        hasEvent: withSameEvent.has(s.id),
      }));
  }, [swimmers, records, selectedSwimmerId, selectedStroke, selectedDistance]);

  // Merged timeline for Swimmer 1 + optional Swimmer 2 head-to-head
  const progressionData = useMemo<ProgressionPoint[]>(() => {
    const primaryList = swimmerRecords
      .filter(
        (r) => r.stroke === selectedStroke && r.distance === selectedDistance
      )
      .sort(
        (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt
      );

    const compareList = compareSwimmer
      ? records
          .filter(
            (r) =>
              r.swimmerId === compareSwimmer.id &&
              r.stroke === selectedStroke &&
              r.distance === selectedDistance
          )
          .sort(
            (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt
          )
      : [];

    const byDate = new Map<string, ProgressionPoint>();
    for (const r of primaryList) {
      byDate.set(r.date, {
        date: r.date,
        label: formatShortDate(r.date),
        timeSeconds: r.timeSeconds,
        compareTimeSeconds: null,
        notes: r.notes,
      });
    }
    for (const r of compareList) {
      const existing = byDate.get(r.date);
      if (existing) {
        existing.compareTimeSeconds = r.timeSeconds;
        existing.compareNotes = r.notes;
      } else {
        byDate.set(r.date, {
          date: r.date,
          label: formatShortDate(r.date),
          timeSeconds: null,
          compareTimeSeconds: r.timeSeconds,
          compareNotes: r.notes,
        });
      }
    }

    return Array.from(byDate.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }, [swimmerRecords, compareSwimmer, records, selectedStroke, selectedDistance]);

  const matchedTarget = useMemo(() => {
    return selectedSwimmer?.targetTimings?.find(
      (t) =>
        t.stroke.toLowerCase() === selectedStroke.toLowerCase() &&
        t.distance.toLowerCase() === selectedDistance.toLowerCase()
    );
  }, [selectedSwimmer, selectedStroke, selectedDistance]);

  const primaryTimesOnly = useMemo(
    () =>
      progressionData
        .map((p) => p.timeSeconds)
        .filter((v): v is number => v !== null),
    [progressionData]
  );

  const compareTimesOnly = useMemo(
    () =>
      progressionData
        .map((p) => p.compareTimeSeconds)
        .filter((v): v is number => v !== null),
    [progressionData]
  );

  const pbSeconds = useMemo(() => {
    if (primaryTimesOnly.length === 0) return null;
    return Math.min(...primaryTimesOnly);
  }, [primaryTimesOnly]);

  const primaryDropSeconds = useMemo(() => {
    if (primaryTimesOnly.length < 2) return null;
    const first = primaryTimesOnly[0];
    const latest = primaryTimesOnly[primaryTimesOnly.length - 1];
    return Math.round((latest - first) * 1000) / 1000;
  }, [primaryTimesOnly]);

  const headToHeadGap = useMemo(() => {
    if (primaryTimesOnly.length === 0 || compareTimesOnly.length === 0) {
      return null;
    }
    const pLatest = primaryTimesOnly[primaryTimesOnly.length - 1];
    const cLatest = compareTimesOnly[compareTimesOnly.length - 1];
    return Math.round((pLatest - cLatest) * 1000) / 1000;
  }, [primaryTimesOnly, compareTimesOnly]);

  const yDomain = useMemo<[number, number]>(() => {
    const times: number[] = [...primaryTimesOnly, ...compareTimesOnly];
    if (matchedTarget) times.push(matchedTarget.targetSeconds);
    if (times.length === 0) return [0, 60];
    const min = Math.min(...times);
    const max = Math.max(...times);
    const pad = Math.max(0.35, (max - min) * 0.22);
    return [
      Math.max(0, Math.floor((min - pad) * 10) / 10),
      Math.ceil((max + pad) * 10) / 10,
    ];
  }, [primaryTimesOnly, compareTimesOnly, matchedTarget]);

  // Squad delta bar chart
  const squadDeltaData = useMemo<BarPoint[]>(() => {
    const withDelta = comparisonRows.filter((r) => r.deltaSeconds !== null);
    const sorted = [...withDelta].sort((a, b) => {
      if (barMetric === 'seconds') {
        return (a.deltaSeconds ?? 0) - (b.deltaSeconds ?? 0);
      }
      return (b.pctImprovement ?? 0) - (a.pctImprovement ?? 0);
    });

    const maxBars = expanded ? 18 : 10;
    let picked = sorted;
    if (sorted.length > maxBars) {
      const topCount = Math.ceil(maxBars * 0.6);
      const bottomCount = maxBars - topCount;
      picked = [
        ...sorted.slice(0, topCount),
        ...sorted.slice(sorted.length - bottomCount),
      ];
    }

    return picked.map((r) => ({
      name: `${r.swimmerCode} ${r.swimmerName.split(' ')[0]}`,
      fullLabel: `${r.swimmerCode} ${r.swimmerName} · ${r.distance} ${r.stroke}`,
      value:
        barMetric === 'seconds'
          ? Number((r.deltaSeconds ?? 0).toFixed(3))
          : Number((r.pctImprovement ?? 0).toFixed(2)),
      deltaSeconds: r.deltaSeconds ?? 0,
      pct: Number((r.pctImprovement ?? 0).toFixed(2)),
    }));
  }, [comparisonRows, expanded, barMetric]);

  // Available event combinations for the Age-Wise Performance Graph
  const ageEventOptions = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; distance: string; stroke: string; count: number }
    >();
    for (const r of records) {
      const key = `${r.distance}__${r.stroke}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          label: `${r.distance} ${r.stroke}`,
          distance: r.distance,
          stroke: r.stroke,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        b.count - a.count ||
        distanceSortValue(a.distance) - distanceSortValue(b.distance)
    );
  }, [records]);

  useEffect(() => {
    if (
      ageEventOptions.length > 0 &&
      !ageEventOptions.some((e) => e.key === ageEventFilter)
    ) {
      setAgeEventFilter(ageEventOptions[0].key);
    }
  }, [ageEventOptions, ageEventFilter]);

  const activeAgeEvent = useMemo(
    () =>
      ageEventOptions.find((e) => e.key === ageEventFilter) ??
      ageEventOptions[0] ?? {
        key: '50m__Freestyle',
        label: '50m Freestyle',
        distance: '50m',
        stroke: 'Freestyle',
        count: 0,
      },
    [ageEventOptions, ageEventFilter]
  );

  const handleSelectDivision = (nextDiv: 'all' | SwimmerDivision) => {
    setDivisionFilter(nextDiv);
    if (nextDiv === 'all') return;
    const divSwimmerIds = new Set(
      swimmers.filter((s) => getSwimmerDivision(s) === nextDiv).map((s) => s.id)
    );
    const hasCurrent = records.some(
      (r) =>
        divSwimmerIds.has(r.swimmerId) &&
        `${r.distance}__${r.stroke}` === activeAgeEvent.key
    );
    if (!hasCurrent) {
      const counts = new Map<string, number>();
      for (const r of records) {
        if (!divSwimmerIds.has(r.swimmerId)) continue;
        const key = `${r.distance}__${r.stroke}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const best = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
      if (best) {
        setAgeEventFilter(best[0]);
      }
    }
  };

  // Swimmer PB map per event or all events
  const ageChartData = useMemo<AgeChartPoint[]>(() => {
    const swimmerMap = new Map(swimmers.map((s) => [s.id, s]));
    const filteredSwimmers = swimmers.filter((sw) => {
      if (divisionFilter === 'all') return true;
      return getSwimmerDivision(sw) === divisionFilter;
    });
    const allowedIds = new Set(filteredSwimmers.map((s) => s.id));

    // Records matching selected event (or if none in a group, fall back to swimmer's primary event in that age group? Better: strictly filter by selected event so seconds are apples-to-apples!)
    const eventRecords = records.filter(
      (r) =>
        allowedIds.has(r.swimmerId) &&
        r.stroke === activeAgeEvent.stroke &&
        r.distance === activeAgeEvent.distance
    );

    // Best time per swimmer for this event
    const bestBySwimmer = new Map<string, number>();
    for (const r of eventRecords) {
      const prev = bestBySwimmer.get(r.swimmerId);
      if (prev === undefined || r.timeSeconds < prev) {
        bestBySwimmer.set(r.swimmerId, r.timeSeconds);
      }
    }

    // Delta map from comparisonRows for this event
    const deltaBySwimmer = new Map<string, number>();
    for (const row of comparisonRows) {
      if (
        row.stroke === activeAgeEvent.stroke &&
        row.distance === activeAgeEvent.distance &&
        row.deltaSeconds !== null
      ) {
        deltaBySwimmer.set(row.swimmerId, row.deltaSeconds);
      }
    }

    if (ageChartMode === 'groups') {
      const points: AgeChartPoint[] = [];
      for (const grp of AGE_GROUPS) {
        const grpSwimmers = filteredSwimmers.filter((s) => s.ageGroup === grp);
        const entries: { sw: Swimmer; pb: number }[] = [];
        for (const sw of grpSwimmers) {
          const pb = bestBySwimmer.get(sw.id);
          if (pb !== undefined) entries.push({ sw, pb });
        }
        if (entries.length === 0) continue;

        entries.sort((a, b) => a.pb - b.pb);
        const fastest = entries[0];
        const avgTime =
          entries.reduce((acc, e) => acc + e.pb, 0) / entries.length;
        const deltas = entries
          .map((e) => deltaBySwimmer.get(e.sw.id))
          .filter((d): d is number => d !== undefined);
        const avgDrop =
          deltas.length > 0
            ? Math.round(
                (deltas.reduce((a, b) => a + b, 0) / deltas.length) * 1000
              ) / 1000
            : null;

        const ages = entries
          .map((e) => calculateAge(e.sw.dateOfBirth))
          .filter((a): a is number => a !== null);
        const minAge = ages.length > 0 ? Math.min(...ages) : null;
        const maxAge = ages.length > 0 ? Math.max(...ages) : null;
        const ageRange =
          minAge !== null && maxAge !== null
            ? minAge === maxAge
              ? `${minAge} yrs`
              : `${minAge}–${maxAge} yrs`
            : grp;

        points.push({
          bucket: grp,
          subLabel: ageRange,
          fastestPb: Number(fastest.pb.toFixed(3)),
          avgTime: Number(avgTime.toFixed(3)),
          swimmerCount: entries.length,
          leaderCode: fastest.sw.code,
          leaderName: fastest.sw.name,
          leaderId: fastest.sw.id,
          avgDropSeconds: avgDrop,
        });
      }
      return points;
    }

    // Exact Age (yrs) mode
    const byAge = new Map<number, { sw: Swimmer; pb: number }[]>();
    for (const [swId, pb] of bestBySwimmer.entries()) {
      const sw = swimmerMap.get(swId);
      if (!sw) continue;
      const age = calculateAge(sw.dateOfBirth);
      if (age === null) continue;
      const arr = byAge.get(age);
      if (arr) arr.push({ sw, pb });
      else byAge.set(age, [{ sw, pb }]);
    }

    return Array.from(byAge.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([age, entries]) => {
        entries.sort((a, b) => a.pb - b.pb);
        const fastest = entries[0];
        const avgTime =
          entries.reduce((acc, e) => acc + e.pb, 0) / entries.length;
        const deltas = entries
          .map((e) => deltaBySwimmer.get(e.sw.id))
          .filter((d): d is number => d !== undefined);
        const avgDrop =
          deltas.length > 0
            ? Math.round(
                (deltas.reduce((a, b) => a + b, 0) / deltas.length) * 1000
              ) / 1000
            : null;
        return {
          bucket: `${age} yrs`,
          subLabel: getDivisionLabel(getSwimmerDivision(fastest.sw)),
          fastestPb: Number(fastest.pb.toFixed(3)),
          avgTime: Number(avgTime.toFixed(3)),
          swimmerCount: entries.length,
          leaderCode: fastest.sw.code,
          leaderName: fastest.sw.name,
          leaderId: fastest.sw.id,
          avgDropSeconds: avgDrop,
        };
      });
  }, [
    swimmers,
    records,
    comparisonRows,
    divisionFilter,
    ageChartMode,
    activeAgeEvent,
  ]);

  // Division Breakdown (Kids, Juniors, Men, Women) across all events or active event
  const divisionBreakdown = useMemo<DivisionStat[]>(() => {
    const order: SwimmerDivision[] = ['kids', 'juniors', 'men', 'women'];
    const shortLabels: Record<SwimmerDivision, string> = {
      kids: 'Kids',
      juniors: 'Juniors',
      men: 'Men',
      women: 'Women',
    };

    return order.map((div) => {
      const divSwimmers = swimmers.filter(
        (s) => getSwimmerDivision(s) === div
      );
      const idSet = new Set(divSwimmers.map((s) => s.id));
      const divRecords = records.filter(
        (r) =>
          idSet.has(r.swimmerId) &&
          r.stroke === activeAgeEvent.stroke &&
          r.distance === activeAgeEvent.distance
      );
      const fallbackRecords =
        divRecords.length > 0
          ? divRecords
          : records.filter((r) => idSet.has(r.swimmerId));

      let fastestRec: SwimRecord | null = null;
      for (const r of fallbackRecords) {
        if (!fastestRec || r.timeSeconds < fastestRec.timeSeconds) {
          fastestRec = r;
        }
      }
      const fastestSw = fastestRec
        ? divSwimmers.find((s) => s.id === fastestRec!.swimmerId)
        : undefined;

      const divImproved = comparisonRows.filter(
        (row) =>
          idSet.has(row.swimmerId) &&
          row.status === 'improved' &&
          row.deltaSeconds !== null
      );
      const avgImp =
        divImproved.length > 0
          ? Math.abs(
              divImproved.reduce((acc, r) => acc + (r.deltaSeconds ?? 0), 0) /
                divImproved.length
            )
          : 0;

      return {
        division: div,
        label: getDivisionLabel(div),
        shortLabel: shortLabels[div],
        swimmerCount: divSwimmers.length,
        fastestPb: fastestRec ? fastestRec.timeSeconds : null,
        fastestLeader: fastestSw
          ? `${fastestSw.code} ${fastestSw.name}`
          : 'No swims',
        fastestSwimmerId: fastestSw?.id ?? null,
        fastestEvent: fastestRec
          ? `${fastestRec.distance} ${fastestRec.stroke}`
          : '—',
        avgImprovementSec: Number(avgImp.toFixed(3)),
        improvedCount: divImproved.length,
      };
    });
  }, [swimmers, records, comparisonRows, activeAgeEvent]);

  const ageYDomain = useMemo<[number, number]>(() => {
    if (ageChartData.length === 0) return [0, 60];
    const vals = ageChartData.flatMap((d) => [d.fastestPb, d.avgTime]);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max(0.5, (max - min) * 0.25);
    return [
      Math.max(0, Math.floor((min - pad) * 10) / 10),
      Math.ceil((max + pad) * 10) / 10,
    ];
  }, [ageChartData]);

  return (
    <div className="space-y-5">
      {/* ==================== TOP ROW: PROGRESSION CURVE + DELTA BAR CHART ==================== */}
      <section
        aria-label="Performance trend analytics"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Left: Individual Swimmer Progression & 2-Swimmer Head-to-Head Graph */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-navy-900 tracking-tight">
                Swimmer Performance Curve &amp; Head-to-Head Compare
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>
                  {selectedSwimmer
                    ? `${selectedSwimmer.code} ${selectedSwimmer.name} (${getDivisionLabel(getSwimmerDivision(selectedSwimmer))}) · ${selectedDistance} ${selectedStroke}`
                    : 'Select a swimmer to inspect splits'}
                </span>
                {pbSeconds !== null && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-aqua-600 tabular-nums">
                      PB {formatSwimTime(pbSeconds)}
                    </span>
                  </>
                )}
                {matchedTarget && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      Target {formatSwimTime(matchedTarget.targetSeconds)}
                    </span>
                  </>
                )}
                {primaryDropSeconds !== null && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        primaryDropSeconds <= 0
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {formatDeltaSeconds(primaryDropSeconds)} net
                    </span>
                  </>
                )}
                {compareSwimmer && headToHeadGap !== null && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-violet-700 tabular-nums">
                      vs {compareSwimmer.code}:{' '}
                      {headToHeadGap <= 0
                        ? `${Math.abs(headToHeadGap).toFixed(3)}s faster`
                        : `${headToHeadGap.toFixed(3)}s behind`}
                    </span>
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setFastestAtTop((prev) => !prev)}
              className="text-xs font-medium text-slate-600 hover:text-navy-900 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {fastestAtTop ? 'Y-Axis: Fastest on Top' : 'Y-Axis: Standard'}
            </button>
          </div>

          {/* Swimmer 1 / Compare Swimmer 2 / Stroke / Distance Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
            <select
              aria-label="Select primary swimmer for trend chart"
              value={selectedSwimmerId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedSwimmerId(nextId);
                if (compareSwimmerId === nextId) {
                  setCompareSwimmerId('none');
                }
              }}
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              {swimmers.map((sw) => {
                const age = calculateAge(sw.dateOfBirth);
                return (
                  <option key={sw.id} value={sw.id}>
                    {sw.code} {sw.name}
                    {age !== null ? ` (${age}y)` : ''}
                  </option>
                );
              })}
            </select>

            <select
              aria-label="Compare second swimmer on graph"
              value={compareSwimmerId}
              onChange={(e) => setCompareSwimmerId(e.target.value)}
              className="h-9 rounded-lg border border-violet-200 px-2.5 text-xs font-semibold bg-violet-50/40 text-violet-950 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="none">Compare: None (Solo)</option>
              {compareOptions.map(({ swimmer, hasEvent }) => (
                <option key={swimmer.id} value={swimmer.id}>
                  vs {swimmer.code} {swimmer.name}
                  {hasEvent ? '' : ' (no event)'}
                </option>
              ))}
            </select>

            <select
              aria-label="Select stroke for trend chart"
              value={selectedStroke}
              onChange={(e) => setSelectedStroke(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-medium bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              {availableStrokes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Select distance for trend chart"
              value={selectedDistance}
              onChange={(e) => setSelectedDistance(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-medium bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              {availableDistances.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {progressionData.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6">
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  No swims logged for this event
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Log at least one timing for this swimmer to render their speed
                  curve.
                </p>
              </div>
            </div>
          ) : (
            <div className={expanded ? 'h-[340px] w-full' : 'h-[275px] w-full'}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={progressionData}
                  margin={{ top: 12, right: 20, left: 8, bottom: 8 }}
                >
                  <defs>
                    <linearGradient
                      id="aquaSpeedGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#0ea5e9"
                        stopOpacity={0.32}
                      />
                      <stop
                        offset="95%"
                        stopColor="#0ea5e9"
                        stopOpacity={0.03}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={yDomain}
                    reversed={fastestAtTop}
                    tickFormatter={(v: number) => formatSwimTime(v)}
                    tick={{
                      fontSize: 11,
                      fill: '#64748b',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                    width={76}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as ProgressionPoint;
                      const gap =
                        matchedTarget && pt.timeSeconds !== null
                          ? pt.timeSeconds - matchedTarget.targetSeconds
                          : null;
                      return (
                        <div className="bg-navy-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg border border-navy-800 text-xs space-y-1">
                          <p className="font-semibold text-aqua-400">
                            {pt.date}
                          </p>
                          {pt.timeSeconds !== null && (
                            <p className="font-mono text-sm font-bold tabular-nums">
                              {selectedSwimmer?.code}:{' '}
                              {formatSwimTime(pt.timeSeconds)}
                            </p>
                          )}
                          {compareSwimmer && pt.compareTimeSeconds !== null && (
                            <p className="font-mono text-sm font-bold text-violet-300 tabular-nums">
                              {compareSwimmer.code}:{' '}
                              {formatSwimTime(pt.compareTimeSeconds)}
                            </p>
                          )}
                          {gap !== null && (
                            <p
                              className={`font-mono text-[11px] ${
                                gap <= 0
                                  ? 'text-emerald-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              {gap <= 0
                                ? `Target achieved (${formatDeltaSeconds(gap)})`
                                : `${gap.toFixed(3)}s from target`}
                            </p>
                          )}
                          {pt.notes && (
                            <p className="text-slate-300 max-w-[220px]">
                              {pt.notes}
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />
                  {pbSeconds !== null && (
                    <ReferenceLine
                      y={pbSeconds}
                      stroke="#0284c7"
                      strokeDasharray="4 4"
                      label={{
                        value: `PB ${formatSwimTime(pbSeconds)}`,
                        position: 'insideBottomRight',
                        fill: '#0284c7',
                        fontSize: 11,
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                  )}
                  {matchedTarget && (
                    <ReferenceLine
                      y={matchedTarget.targetSeconds}
                      stroke="#16a34a"
                      strokeWidth={1.5}
                      strokeDasharray="6 3"
                      label={{
                        value: `Target ${formatSwimTime(matchedTarget.targetSeconds)}`,
                        position: 'insideTopRight',
                        fill: '#15803d',
                        fontSize: 11,
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="timeSeconds"
                    connectNulls
                    stroke="#0f2942"
                    strokeWidth={2.75}
                    fill="url(#aquaSpeedGradient)"
                    dot={{
                      r: 4.5,
                      fill: '#0ea5e9',
                      stroke: '#ffffff',
                      strokeWidth: 2,
                    }}
                    activeDot={{
                      r: 6,
                      fill: '#0284c7',
                      stroke: '#ffffff',
                      strokeWidth: 2,
                    }}
                  />
                  {compareSwimmer && (
                    <Line
                      type="monotone"
                      dataKey="compareTimeSeconds"
                      connectNulls
                      stroke="#7c3aed"
                      strokeWidth={2.25}
                      strokeDasharray="5 3"
                      dot={{
                        r: 4,
                        fill: '#8b5cf6',
                        stroke: '#ffffff',
                        strokeWidth: 2,
                      }}
                      activeDot={{
                        r: 5.5,
                        fill: '#7c3aed',
                        stroke: '#ffffff',
                        strokeWidth: 2,
                      }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Clean unboxed legend footer */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
              <span className="w-3 h-0.5 bg-navy-900 inline-block" />
              {selectedSwimmer
                ? `${selectedSwimmer.code} ${selectedSwimmer.name}`
                : 'Primary Swimmer'}
            </span>
            {compareSwimmer && (
              <span className="inline-flex items-center gap-1.5 font-medium text-violet-800">
                <span className="w-3 h-0.5 bg-violet-600 inline-block" />
                {compareSwimmer.code} {compareSwimmer.name}
              </span>
            )}
            {matchedTarget && (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
                Target Timing
              </span>
            )}
          </div>
        </div>

        {/* Right: Squad Seconds & Milliseconds Going Down vs Up Bar Chart */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-navy-900 tracking-tight">
                {period === 'daily'
                  ? 'Daily'
                  : period === 'weekly'
                    ? 'Weekly'
                    : 'Monthly'}{' '}
                Time Drop &amp; Rise
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {barMetric === 'seconds'
                  ? 'Green (-s) going down = Improved · Red (+s) going up = Low Perf.'
                  : 'Green (+%) faster · Red (-%) slower'}
              </p>
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setBarMetric('seconds')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  barMetric === 'seconds'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Sec / ms
              </button>
              <button
                type="button"
                onClick={() => setBarMetric('pct')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  barMetric === 'pct'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                %
              </button>
            </div>
          </div>

          {squadDeltaData.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6">
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Waiting for comparison pairs
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Swimmers need timings in both the previous and current{' '}
                  {period === 'daily'
                    ? 'day'
                    : period === 'weekly'
                      ? 'week'
                      : 'month'}{' '}
                  to calculate seconds/ms drop or rise.
                </p>
              </div>
            </div>
          ) : (
            <div className={expanded ? 'h-[340px] w-full' : 'h-[314px] w-full'}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={squadDeltaData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="dropGreen" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#15803d" />
                      <stop offset="100%" stopColor="#22c55e" />
                    </linearGradient>
                    <linearGradient id="riseRed" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#dc2626" />
                      <stop offset="100%" stopColor="#f87171" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) =>
                      barMetric === 'seconds'
                        ? `${v > 0 ? '+' : ''}${v.toFixed(1)}s`
                        : `${v > 0 ? '+' : ''}${v}%`
                    }
                    tick={{
                      fontSize: 11,
                      fill: '#64748b',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={94}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine x={0} stroke="#64748b" strokeWidth={1} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const item = payload[0].payload as BarPoint;
                      const isImproved = item.deltaSeconds < 0;
                      return (
                        <div className="bg-navy-900 text-white px-3 py-2 rounded-lg shadow-lg border border-navy-800 text-xs">
                          <p className="font-semibold text-white">
                            {item.fullLabel}
                          </p>
                          <p
                            className={`font-mono font-bold mt-1 tabular-nums ${
                              isImproved ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {formatDeltaSeconds(item.deltaSeconds)} (
                            {formatDeltaMsBreakdown(item.deltaSeconds)})
                          </p>
                          <p className="text-[11px] text-slate-300 font-mono mt-0.5">
                            {isImproved ? 'Improved' : 'Lowest Performance'} ·{' '}
                            {formatPct(item.pct)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 4, 4]} barSize={16}>
                    {squadDeltaData.map((entry, index) => (
                      <Cell
                        key={`bar-${index}`}
                        fill={
                          entry.deltaSeconds <= 0
                            ? 'url(#dropGreen)'
                            : 'url(#riseRed)'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* ==================== BOTTOM ROW: AGE-WISE & DIVISION PERFORMANCE GRAPH ==================== */}
      <section
        aria-label="Age-wise swimmer performance graph"
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-navy-900 tracking-tight inline-flex items-center gap-2">
              <TrendingDown
                className="w-4 h-4 text-aqua-600"
                aria-hidden="true"
              />
              Age-Wise Performance Graph (Kids, Juniors, Men &amp; Women)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare fastest Personal Best, group average speed, and improvement
              across Age Groups I–VI and exact swimmer ages
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Event picker */}
            <select
              aria-label="Select event for age performance graph"
              value={activeAgeEvent.key}
              onChange={(e) => setAgeEventFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              {ageEventOptions.map((ev) => (
                <option key={ev.key} value={ev.key}>
                  {ev.label} ({ev.count} swims)
                </option>
              ))}
            </select>

            {/* Age Group vs Exact Age toggle */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setAgeChartMode('groups')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  ageChartMode === 'groups'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                By Age Group (I–VI)
              </button>
              <button
                type="button"
                onClick={() => setAgeChartMode('exact-age')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  ageChartMode === 'exact-age'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                By Exact Age (yrs)
              </button>
            </div>
          </div>
        </div>

        {/* Division Filter Bar: All / Kids / Juniors / Men / Women */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {DIVISION_FILTERS.map((df) => (
              <button
                key={df.id}
                type="button"
                onClick={() => handleSelectDivision(df.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  divisionFilter === df.id
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {df.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-aqua-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-aqua-500 inline-block" />
              Fastest PB
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
              <span className="w-2.5 h-2.5 rounded-xs bg-navy-900 inline-block" />
              Age Avg Time
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
              <span className="w-3 h-0.5 bg-amber-500 inline-block" />
              Age Speed Trend
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left (7 cols): Age-Wise PB vs Average Bar + Trend Curve */}
          <div className="lg:col-span-7">
            {ageChartData.length === 0 ? (
              <div className="h-[290px] flex items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6">
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    No {activeAgeEvent.label} timings in this division
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Choose another event above or switch back to All Swimmers to
                    compare across Kids, Juniors, Men, and Women.
                  </p>
                </div>
              </div>
            ) : (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={ageChartData}
                    margin={{ top: 12, right: 16, left: 8, bottom: 8 }}
                  >
                    <defs>
                      <linearGradient id="pbAquaBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0ea5e9" />
                        <stop offset="100%" stopColor="#0284c7" />
                      </linearGradient>
                      <linearGradient id="avgNavyBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0f2942" />
                        <stop offset="100%" stopColor="#1e3a5f" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucket"
                      tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={ageYDomain}
                      tickFormatter={(v: number) => formatSwimTime(v)}
                      tick={{
                        fontSize: 11,
                        fill: '#64748b',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                      width={74}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload as AgeChartPoint;
                        return (
                          <div className="bg-navy-900 text-white px-3.5 py-2.5 rounded-lg shadow-lg border border-navy-800 text-xs space-y-1">
                            <p className="font-bold text-aqua-400">
                              {pt.bucket} · {pt.subLabel}
                            </p>
                            <p className="text-slate-300">
                              {pt.swimmerCount}{' '}
                              {pt.swimmerCount === 1 ? 'swimmer' : 'swimmers'}{' '}
                              in {activeAgeEvent.label}
                            </p>
                            <p className="font-mono font-bold text-emerald-400 tabular-nums">
                              Fastest PB: {formatSwimTime(pt.fastestPb)} (
                              {pt.leaderCode} {pt.leaderName})
                            </p>
                            <p className="font-mono text-white tabular-nums">
                              Group Avg: {formatSwimTime(pt.avgTime)}
                            </p>
                            {pt.avgDropSeconds !== null && (
                              <p
                                className={`font-mono text-[11px] tabular-nums ${
                                  pt.avgDropSeconds <= 0
                                    ? 'text-emerald-300'
                                    : 'text-red-300'
                                }`}
                              >
                                Avg Change: {formatDeltaSeconds(pt.avgDropSeconds)}
                              </p>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="fastestPb"
                      fill="url(#pbAquaBar)"
                      radius={[5, 5, 0, 0]}
                      barSize={22}
                    />
                    <Bar
                      dataKey="avgTime"
                      fill="url(#avgNavyBar)"
                      radius={[5, 5, 0, 0]}
                      barSize={22}
                    />
                    <Line
                      type="monotone"
                      dataKey="fastestPb"
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      dot={{
                        r: 4,
                        fill: '#f59e0b',
                        stroke: '#ffffff',
                        strokeWidth: 2,
                      }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Right (5 cols): Kids, Juniors, Men & Women Division Summary & Clickable Leaders */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
              <span className="font-semibold text-navy-900 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
                Division Benchmarks ({activeAgeEvent.label})
              </span>
              <span>Click leader to graph</span>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {divisionBreakdown.map((item) => (
                <div
                  key={item.division}
                  className="px-3.5 py-2.5 bg-white hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-navy-900">
                        {item.label}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {item.swimmerCount} swimmers
                      </span>
                    </div>

                    {item.fastestSwimmerId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSwimmerId(item.fastestSwimmerId!);
                          setSelectedStroke(activeAgeEvent.stroke);
                          setSelectedDistance(activeAgeEvent.distance);
                          window.scrollTo({ top: 380, behavior: 'smooth' });
                        }}
                        className="text-xs font-medium text-aqua-700 hover:text-navy-900 hover:underline mt-0.5 truncate block cursor-pointer text-left"
                      >
                        <Award
                          className="w-3 h-3 inline mr-1 -mt-0.5 text-amber-500"
                          aria-hidden="true"
                        />
                        {item.fastestLeader} ({item.fastestEvent})
                      </button>
                    ) : (
                      <p className="text-xs text-slate-400 mt-0.5">
                        No timings recorded yet
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-navy-900 tabular-nums">
                      {item.fastestPb !== null
                        ? formatSwimTime(item.fastestPb)
                        : '—'}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums mt-0.5">
                      {item.improvedCount > 0 ? (
                        <span className="text-emerald-700 inline-flex items-center gap-0.5 font-semibold">
                          <ArrowDown className="w-3 h-3" aria-hidden="true" />
                          -{item.avgImprovementSec.toFixed(3)}s avg (
                          {item.improvedCount})
                        </span>
                      ) : (
                        <span className="text-slate-400 inline-flex items-center gap-0.5">
                          <ArrowUp className="w-3 h-3 opacity-0" aria-hidden="true" />
                          Baseline
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
