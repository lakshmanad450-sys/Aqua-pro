import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  Coffee,
  Copy,
  Flame,
  Loader2,
  Printer,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Waves,
} from 'lucide-react';
import {
  AGE_GROUPS,
  AgeGroup,
  ComparisonRow,
  DailyWorkout,
  STROKE_PLAN_OPTIONS,
  WEEKLY_WORKOUT_SCHEDULE,
  WORKOUT_BANNER_IMAGE,
} from '../types/swim';
import { formatLongDate, toLocalDateISO } from '../utils/timeUtils';
import {
  addSwimmerNotification,
  loadSwimmerNotifications,
} from '../utils/swimmerNotifications';

export const STORAGE_WORKOUTS_KEY = 'aquapulse_pro_daily_workouts_v2';
const STORAGE_CHECKS_KEY = 'aquapulse_pro_workout_checks_v2';
const STORAGE_COACH_MESSAGES_KEY =
  'aquapulse_pro_coach_messages_v1';

interface DailyWorkoutPanelProps {
  comparisonRows: ComparisonRow[];
  onNotify?: (
    type: 'success' | 'info' | 'error',
    title: string,
    detail?: string
  ) => void;
}

export function loadStoredWorkouts(): Record<string, DailyWorkout> {
  try {
    const raw = localStorage.getItem(STORAGE_WORKOUTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

function loadStoredChecks(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(STORAGE_CHECKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

function getCountdownTo3PM(now: Date): { isAfter3PM: boolean; label: string } {
  const hour = now.getHours();
  if (hour >= 15) {
    return { isAfter3PM: true, label: 'After 3:00 PM · Auto-Send Active' };
  }
  const target = new Date(now);
  target.setHours(15, 0, 0, 0);
  const diffMin = Math.max(1, Math.ceil((target.getTime() - now.getTime()) / 60000));
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return {
    isAfter3PM: false,
    label:
      hrs > 0
        ? `Auto-sends at 3:00 PM (in ${hrs}h ${mins}m)`
        : `Auto-sends at 3:00 PM (in ${mins}m)`,
  };
}

function buildFallbackAIWorkout(
  slot: (typeof WEEKLY_WORKOUT_SCHEDULE)[number],
  ageGroup: string,
  strokePlan: string,
  dateISO: string,
  weakEventsSummary: string
) {
  const baseMeters = slot.isHoliday ? 1200 : slot.dayIndex === 0 || slot.dayIndex === 6 ? 2800 : 2200;
  const title = slot.isHoliday
    ? 'Mobility & Recovery Flow'
    : `${slot.shortCategory} AI Swim Session`;

  return {
    dateISO,
    dayName: slot.dayName,
    scheduleCategory: slot.category,
    strokePlan,
    ageGroup,
    title,
    focusTag: slot.isHoliday ? 'Recovery' : slot.category,
    totalMeters: baseMeters,
    durationMinutes: slot.isHoliday ? 45 : 75,
    coachNote:
      weakEventsSummary
        ? `Priority: ${weakEventsSummary}`
        : 'Complete the set with controlled turns, strong underwater work, and full recovery.',
    dailyTricks: [
      'Long exhale on every underwater cycle',
      'Count strokes and keep a steady kick tempo',
      'Use a strong finish touch on every repeat',
      'Hydrate and stretch between main-set blocks',
    ],
    blocks: slot.isHoliday
      ? [
          {
            id: 'holiday-mobility',
            phase: 'Mobility',
            meters: baseMeters,
            sets: [
              {
                description: 'Light mobility, stretching and active recovery',
                interval: '45 min',
                intensity: 'Easy',
              },
            ],
            trickTip: 'Keep effort below threshold.',
          },
        ]
      : [
          {
            id: 'warmup',
            phase: 'Warm-up',
            meters: Math.round(baseMeters * 0.2),
            sets: [
              { description: '4 x 100m mixed easy swim', interval: '1:45', intensity: 'Easy' },
              { description: '4 x 50m drill and swim', interval: '1:10', intensity: 'Technical' },
            ],
            trickTip: 'Build rhythm before pace.',
          },
          {
            id: 'main',
            phase: 'Main Set',
            meters: Math.round(baseMeters * 0.55),
            sets: [
              { description: '8 x 100m pace-control repeats', interval: '2:00', intensity: 'Threshold' },
              { description: '4 x 50m fast starts and finishes', interval: '1:30', intensity: 'Fast' },
            ],
            trickTip: 'Hold consistent stroke count.',
          },
          {
            id: 'cooldown',
            phase: 'Cool-down',
            meters: Math.round(baseMeters * 0.25),
            sets: [
              { description: '6 x 50m easy back/freestyle', interval: '1:10', intensity: 'Easy' },
              { description: '100m relaxed choice', interval: 'Easy', intensity: 'Easy' },
            ],
            trickTip: 'Flush the shoulders and breathe slowly.',
          },
        ],
    generatedAt: Date.now(),
  };
}

export function DailyWorkoutPanel({
  comparisonRows,
  onNotify,
}: DailyWorkoutPanelProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const todayISO = toLocalDateISO(now);
  const todayDayIndex = now.getDay(); // 0=Sun .. 6=Sat

  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(todayDayIndex);
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<'All' | AgeGroup>('All');
  const [selectedStrokePlan, setSelectedStrokePlan] = useState<string>(
    STROKE_PLAN_OPTIONS[0]
  );
  const [workoutsMap, setWorkoutsMap] = useState<Record<string, DailyWorkout>>(
    loadStoredWorkouts
  );
  const [checksMap, setChecksMap] = useState<Record<string, string[]>>(
    loadStoredChecks
  );
  const [activeKey, setActiveKey] = useState<string>(
    `${todayISO}__day${todayDayIndex}__All`
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [coachMessage, setCoachMessage] = useState('');

  const autoDispatchedKeyRef = useRef<string | null>(null);

  // Tick every 30s so 3:00 PM automatic dispatch triggers live without reload
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WORKOUTS_KEY, JSON.stringify(workoutsMap));
    } catch {
      // Ignore quota errors
    }
  }, [workoutsMap]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHECKS_KEY, JSON.stringify(checksMap));
    } catch {
      // Ignore quota errors
    }
  }, [checksMap]);

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_COACH_MESSAGES_KEY) || '{}'
      ) as Record<string, string>;
      setCoachMessage(saved[`${todayISO}__day${todayDayIndex}`] ?? '');
    } catch {
      setCoachMessage('');
    }
  }, [todayISO, todayDayIndex]);

  const activeSlot = WEEKLY_WORKOUT_SCHEDULE[selectedDayIndex];
  const todaySlot = WEEKLY_WORKOUT_SCHEDULE[todayDayIndex];
  const isViewingToday = selectedDayIndex === todayDayIndex;
  const dispatchClock = getCountdownTo3PM(now);

  const currentStorageKey = `${todayISO}__day${selectedDayIndex}__${selectedAgeGroup}`;
  const displayedWorkout =
    workoutsMap[activeKey] ?? workoutsMap[currentStorageKey];

  const weakEventsSummary = useMemo(() => {
    const declined = comparisonRows
      .filter((r) => r.status === 'declined')
      .filter((r) => selectedAgeGroup === 'All' || r.ageGroup === selectedAgeGroup)
      .sort((a, b) => (b.deltaSeconds ?? 0) - (a.deltaSeconds ?? 0))
      .slice(0, 5);

    if (declined.length === 0) return '';
    return declined
      .map(
        (r) =>
          `${r.distance} ${r.stroke} (${r.swimmerName}, +${Math.abs(
            r.deltaSeconds ?? 0
          ).toFixed(3)}s slower)`
      )
      .join('; ');
  }, [comparisonRows, selectedAgeGroup]);

  const topFivePerformers = useMemo(() => {
    return [...comparisonRows]
      .filter((row) => row.status === 'improved' || row.status === 'steady')
      .sort((a, b) => {
        const aDelta = a.deltaSeconds ?? 999;
        const bDelta = b.deltaSeconds ?? 999;
        if (aDelta !== bDelta) return aDelta - bDelta;
        return (a.currentBest ?? 999999) - (b.currentBest ?? 999999);
      })
      .filter(
        (row, index, rows) =>
          rows.findIndex((item) => item.swimmerId === row.swimmerId) === index
      )
      .slice(0, 5);
  }, [comparisonRows]);

  const previousWorkoutTitles = useMemo(() => {
    return Object.values(workoutsMap)
      .sort((a, b) => b.generatedAt - a.generatedAt)
      .map((w) => w.title)
      .slice(0, 10);
  }, [workoutsMap]);

  const generateScheduleWorkout = useCallback(
    async (
      options: {
        dayIdx?: number;
        forceRefresh?: boolean;
        autoSent?: boolean;
      } = {}
    ) => {
      const dayIdx = options.dayIdx ?? selectedDayIndex;
      const slot = WEEKLY_WORKOUT_SCHEDULE[dayIdx];
      const targetKey = `${todayISO}__day${dayIdx}__${selectedAgeGroup}`;

      if (!options.forceRefresh && workoutsMap[targetKey]) {
        setActiveKey(targetKey);
        return;
      }

      setIsGenerating(true);
      setError(null);

      try {
        const res = await fetch('/api/ai/daily-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dateISO: todayISO,
            dayName: slot.dayName,
            scheduleCategory: slot.isHoliday
              ? 'Monday Optional Active Mobility & Dryland Recovery (Holiday)'
              : `${slot.dayName} — ${slot.category}`,
            scheduleDescription: slot.description,
            strokePlan: selectedStrokePlan,
            ageGroup:
              selectedAgeGroup === 'All'
                ? 'All Age Groups (Groups I–VI)'
                : selectedAgeGroup,
            weakEventsSummary,
            previousWorkoutTitles,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data?.error || `Failed to generate workout (${res.status})`
          );
        }

        const sentTimestamp = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        const workout: DailyWorkout = {
          ...data.workout,
          dayName: slot.dayName,
          scheduleCategory: slot.category,
          strokePlan: selectedStrokePlan,
          autoSentAfter3PM: Boolean(options.autoSent || dispatchClock.isAfter3PM),
          sentAtISO: sentTimestamp,
        };

        setWorkoutsMap((prev) => ({ ...prev, [targetKey]: workout }));
        setChecksMap((prev) => ({ ...prev, [targetKey]: [] }));
        setActiveKey(targetKey);

        if (options.autoSent) {
          addSwimmerNotification({
            swimmerId: 'all',
            type: 'workout',
            title: `${slot.dayName} workout sent`,
            message: `${workout.title} · ${workout.totalMeters}m · ${coachMessage || workout.coachNote || 'Check your workout details.'}`,
            dateISO: todayISO,
          });
          topFivePerformers.forEach((row, index) => {
            addSwimmerNotification({
              swimmerId: row.swimmerId,
              type: 'top5',
              title: `Top ${index + 1} performance appreciation`,
              message:
                index === 0
                  ? '🥇 Gold Medal — your performance is ranked 1st.'
                  : index === 1
                    ? '🥈 Silver Medal — your performance is ranked 2nd.'
                    : index === 2
                      ? '🥉 Bronze Medal — your performance is ranked 3rd.'
                      : '🏅 Special Medal — your performance is ranked in the Top 5.',
              dateISO: todayISO,
            });
          });
        }

        if (options.autoSent) {
          onNotify?.(
            'success',
            `3:00 PM Auto-Workout Sent (${slot.dayName})`,
            `${workout.title} · ${workout.totalMeters}m`
          );
        } else if (options.forceRefresh) {
          onNotify?.(
            'success',
            `New ${slot.dayName} workout generated`,
            `${workout.title} · ${workout.totalMeters}m`
          );
        }
      } catch (err) {
        const fallback = buildFallbackAIWorkout(
          slot,
          selectedAgeGroup === 'All'
            ? 'All Age Groups (Groups I–VI)'
            : selectedAgeGroup,
          selectedStrokePlan,
          todayISO,
          weakEventsSummary
        );
        const workout = {
          ...fallback,
          autoSentAfter3PM: Boolean(
            options.autoSent || dispatchClock.isAfter3PM
          ),
          sentAtISO: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
        setWorkoutsMap((prev) => ({ ...prev, [targetKey]: workout }));
        setChecksMap((prev) => ({ ...prev, [targetKey]: [] }));
        setActiveKey(targetKey);
        setError(null);
        if (options.autoSent) {
          addSwimmerNotification({
            swimmerId: 'all',
            type: 'workout',
            title: `${slot.dayName} workout sent`,
            message: `${workout.title} · ${workout.totalMeters}m`,
            dateISO: todayISO,
          });
          topFivePerformers.forEach((row, index) => {
            addSwimmerNotification({
              swimmerId: row.swimmerId,
              type: 'top5',
              title: `Top ${index + 1} performance appreciation`,
              message:
                index === 0
                  ? '🥇 Gold Medal — your performance is ranked 1st.'
                  : index === 1
                    ? '🥈 Silver Medal — your performance is ranked 2nd.'
                    : index === 2
                      ? '🥉 Bronze Medal — your performance is ranked 3rd.'
                      : '🏅 Special Medal — your performance is ranked in the Top 5.',
              dateISO: todayISO,
            });
          });
        }
      } finally {
        setIsGenerating(false);
      }
    },
    [
      selectedDayIndex,
      todayISO,
      selectedAgeGroup,
      selectedStrokePlan,
      weakEventsSummary,
      previousWorkoutTitles,
      workoutsMap,
      dispatchClock.isAfter3PM,
      coachMessage,
      topFivePerformers,
      onNotify,
    ]
  );

  // Automatic 3:00 PM daily dispatch based on the weekly schedule (skips Monday Holiday automatically)
  useEffect(() => {
    const todayKey = `${todayISO}__day${todayDayIndex}__${selectedAgeGroup}`;
    if (selectedDayIndex === todayDayIndex) {
      setActiveKey(todayKey);
    }

    if (
      dispatchClock.isAfter3PM &&
      !todaySlot.isHoliday &&
      !workoutsMap[todayKey] &&
      autoDispatchedKeyRef.current !== todayKey &&
      !isGenerating
    ) {
      autoDispatchedKeyRef.current = todayKey;
      void generateScheduleWorkout({
        dayIdx: todayDayIndex,
        forceRefresh: false,
        autoSent: true,
      });
    }
  }, [
    todayISO,
    todayDayIndex,
    selectedDayIndex,
    selectedAgeGroup,
    dispatchClock.isAfter3PM,
    todaySlot.isHoliday,
    workoutsMap,
    isGenerating,
    generateScheduleWorkout,
  ]);

  const completedBlockIds = checksMap[activeKey] ?? [];
  const totalBlocks = displayedWorkout?.blocks?.length ?? 0;
  const completedCount = completedBlockIds.length;
  const completionPct =
    totalBlocks > 0 ? Math.round((completedCount / totalBlocks) * 100) : 0;

  const toggleBlockDone = (blockId: string) => {
    setChecksMap((prev) => {
      const current = prev[activeKey] ?? [];
      const exists = current.includes(blockId);
      return {
        ...prev,
        [activeKey]: exists
          ? current.filter((id) => id !== blockId)
          : [...current, blockId],
      };
    });
  };

  const handleCopyWorkoutShare = async () => {
    if (!displayedWorkout) return;
    const lines = [
      `AquaPulse Pro — ${displayedWorkout.dayName || activeSlot.dayName} Swimming Workout (${displayedWorkout.dateISO})`,
      `Schedule: ${displayedWorkout.scheduleCategory || activeSlot.category}`,
      `Stroke Plan: ${displayedWorkout.strokePlan || selectedStrokePlan}`,
      `Session: ${displayedWorkout.title} (${displayedWorkout.totalMeters}m · ${displayedWorkout.durationMinutes} min)`,
      '',
      ...displayedWorkout.blocks.map(
        (b) =>
          `${b.phase} (${b.meters}m):\n${b.sets
            .map((s) => `  • ${s.description} | ${s.interval} (${s.intensity})`)
            .join('\n')}`
      ),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      onNotify?.(
        'success',
        'Workout copied for Swimmers / WhatsApp',
        `${displayedWorkout.title} ready to share`
      );
    } catch {
      onNotify?.('info', 'Workout ready to copy');
    }
  };

  const handleCoachMessageChange = (value: string) => {
    setCoachMessage(value);
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_COACH_MESSAGES_KEY) || '{}'
      ) as Record<string, string>;
      saved[`${todayISO}__day${todayDayIndex}`] = value;
      localStorage.setItem(STORAGE_COACH_MESSAGES_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage errors
    }
  };

  const handleSendCoachMessage = () => {
    const message = coachMessage.trim();
    if (!message) {
      onNotify?.('error', 'Enter a workout message first');
      return;
    }
    addSwimmerNotification({
      swimmerId: 'all',
      type: 'coach-message',
      title: `Coach message · ${todaySlot.dayName}`,
      message,
      dateISO: todayISO,
    });

    topFivePerformers.forEach((row, index) => {
      addSwimmerNotification({
        swimmerId: row.swimmerId,
        type: 'top5',
        title: `Top ${index + 1} swimmer appreciation`,
        message:
          index === 0
            ? '🥇 Gold Medal — Top 1 performance.'
            : index === 1
              ? '🥈 Silver Medal — Top 2 performance.'
              : index === 2
                ? '🥉 Bronze Medal — Top 3 performance.'
                : '🏅 Special Medal — Top 5 performance.',
        dateISO: todayISO,
      });
    });

    onNotify?.(
      'success',
      'Workout message sent to every swimmer',
      'Top 5 swimmers also received their medal appreciation.'
    );

    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('AquaPulse workout message', { body: message });
    }
  };

  const recentKeys = useMemo(() => {
    return Object.keys(workoutsMap)
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 7);
  }, [workoutsMap]);

  return (
    <div className="space-y-5">
      {/* SEPARATE BOX #1: WEEKLY SWIMMING WORKOUT SCHEDULE & 3:00 PM AUTO-SEND PLANNER */}
      <section
        aria-label="Weekly Swimming Workout Schedule"
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
      >
        {/* Hero Banner with Golden Hour Olympic Pool Background */}
        <div className="relative min-h-[168px] bg-gradient-to-br from-sky-800 via-cyan-700 to-navy-950 text-white overflow-hidden">
          {!bannerImgFailed && (
            <img
              src={WORKOUT_BANNER_IMAGE}
              alt="Golden hour 50m Olympic swimming pool lanes"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-navy-950/92 via-navy-900/80 to-navy-950/55"
            aria-hidden="true"
          />

          <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-aqua-400 inline-flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                Weekly Swimming Workout Planning · Auto-AI Dispatch Every Day at 3:00 PM
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-1 tracking-tight">
                {todaySlot.dayName}: {todaySlot.category}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 mt-1">
                {formatLongDate(todayISO)} · Freestyle + Main Stroke (Conventional) · Fresh AI workout automatically sent after 3:00 PM every training day
              </p>
            </div>

            <div className="bg-navy-950/75 backdrop-blur-xs border border-white/15 rounded-xl px-4 py-3 shrink-0 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-aqua-300">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{dispatchClock.label}</span>
              </div>
              <p className="text-[11px] text-slate-200">
                {todaySlot.isHoliday
                  ? 'Monday is Pool Holiday · Next auto-send Tuesday 3:00 PM'
                  : workoutsMap[`${todayISO}__day${todayDayIndex}__${selectedAgeGroup}`]
                    ? `Today's AI workout sent & ready for swimmers`
                    : dispatchClock.isAfter3PM
                      ? 'Sending today’s unique AI workout automatically...'
                      : 'Scheduled for automatic AI release at 3:00 PM'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 border-b border-slate-200 bg-white">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label
                htmlFor="coach-daily-message"
                className="block text-xs font-bold text-navy-900 mb-1.5"
              >
                Everyday Coach Workout Message
              </label>
              <textarea
                id="coach-daily-message"
                value={coachMessage}
                onChange={(event) => handleCoachMessageChange(event.target.value)}
                rows={3}
                placeholder="Write today’s workout, advice, warm-up, or special instructions..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 resize-y focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>
            <button
              type="button"
              onClick={handleSendCoachMessage}
              className="h-11 px-5 rounded-xl bg-aqua-500 hover:bg-aqua-400 text-navy-950 font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              Send to Every Swimmer
            </button>
          </div>

          {topFivePerformers.length > 0 && (
            <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-900">
              <span className="font-bold">AI Top 5 Appreciation:</span>{' '}
              {topFivePerformers
                .map(
                  (row, index) =>
                    `${index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '🏅'} ${row.swimmerName}`
                )
                .join(' · ')}
            </div>
          )}
        </div>

        {/* 7-Day Schedule Cards Grid (Sun–Sat) */}
        <div className="p-4 sm:p-5 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="text-xs font-bold text-navy-900">
              7-Day Pool Schedule (Click any day to preview or generate its AI workout)
            </p>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              3:00 PM Daily AI Auto-Send
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {WEEKLY_WORKOUT_SCHEDULE.map((slot) => {
              const isToday = slot.dayIndex === todayDayIndex;
              const isSelected = slot.dayIndex === selectedDayIndex;
              const slotHasWorkout = Boolean(
                workoutsMap[`${todayISO}__day${slot.dayIndex}__${selectedAgeGroup}`]
              );

              return (
                <button
                  key={slot.dayIndex}
                  type="button"
                  onClick={() => {
                    setSelectedDayIndex(slot.dayIndex);
                    setActiveKey(
                      `${todayISO}__day${slot.dayIndex}__${selectedAgeGroup}`
                    );
                  }}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between min-h-[104px] ${
                    isSelected
                      ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                      : slot.isHoliday
                        ? 'bg-amber-50/70 border-amber-200 text-navy-900 hover:border-amber-400'
                        : 'bg-white border-slate-200 text-navy-900 hover:border-aqua-500'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-xs font-bold ${
                        isSelected ? 'text-aqua-400' : 'text-navy-900'
                      }`}
                    >
                      {slot.dayName}
                    </span>
                    {isToday && (
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          isSelected ? 'text-white' : 'text-aqua-600'
                        }`}
                      >
                        Today
                      </span>
                    )}
                  </div>

                  <div className="mt-2">
                    <p
                      className={`text-xs font-semibold leading-snug ${
                        isSelected
                          ? 'text-white'
                          : slot.isHoliday
                            ? 'text-amber-800'
                            : 'text-slate-800'
                      }`}
                    >
                      {slot.shortCategory}
                    </p>
                    <p
                      className={`text-[10px] mt-1 font-mono tabular-nums ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {slotHasWorkout
                        ? 'AI Ready ✓'
                        : slot.defaultMetersHint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SEPARATE BOX #2: TODAY'S / SELECTED DAY AI WORKOUT CARD */}
      <section
        aria-label="Daily AI Swimming Workout Details"
        className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
      >
        {/* Controls Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-aqua-600 uppercase tracking-wider">
                {activeSlot.dayName} · {activeSlot.category}
              </span>
              {displayedWorkout?.autoSentAfter3PM && (
                <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Auto-Sent {displayedWorkout.sentAtISO ? `at ${displayedWorkout.sentAtISO}` : 'after 3:00 PM'}
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold text-navy-900 mt-0.5">
              {displayedWorkout?.title ||
                (activeSlot.isHoliday
                  ? 'Monday Pool Holiday — Scheduled Rest & Recovery'
                  : `${activeSlot.dayName} ${activeSlot.category}`)}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select age group for workout"
              value={selectedAgeGroup}
              onChange={(e) => {
                const nextAge = e.target.value as 'All' | AgeGroup;
                setSelectedAgeGroup(nextAge);
                setActiveKey(`${todayISO}__day${selectedDayIndex}__${nextAge}`);
              }}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            >
              <option value="All">All Groups (I–VI)</option>
              {AGE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              aria-label="Select stroke planning focus"
              value={selectedStrokePlan}
              onChange={(e) => setSelectedStrokePlan(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-aqua-500 max-w-[230px]"
            >
              {STROKE_PLAN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={isGenerating}
              onClick={() =>
                generateScheduleWorkout({
                  dayIdx: selectedDayIndex,
                  forceRefresh: true,
                  autoSent: false,
                })
              }
              className="h-9 px-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {isGenerating ? (
                <Loader2
                  className="w-3.5 h-3.5 animate-spin text-aqua-400"
                  aria-hidden="true"
                />
              ) : displayedWorkout ? (
                <RefreshCw
                  className="w-3.5 h-3.5 text-aqua-400"
                  aria-hidden="true"
                />
              ) : (
                <Send
                  className="w-3.5 h-3.5 text-aqua-400"
                  aria-hidden="true"
                />
              )}
              {isGenerating
                ? 'Generating AI Workout...'
                : displayedWorkout
                  ? 'Generate Different Workout'
                  : activeSlot.isHoliday
                    ? 'Generate Optional Recovery'
                    : isViewingToday && !dispatchClock.isAfter3PM
                      ? 'Send Today’s AI Workout Now'
                      : `Generate ${activeSlot.shortDay} AI Workout`}
            </button>

            {displayedWorkout && (
              <>
                <button
                  type="button"
                  onClick={handleCopyWorkoutShare}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  Print
                </button>
              </>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  generateScheduleWorkout({
                    dayIdx: selectedDayIndex,
                    forceRefresh: true,
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white font-semibold shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {isGenerating && !displayedWorkout ? (
            <div className="py-12 text-center space-y-2.5">
              <Loader2
                className="w-7 h-7 text-aqua-600 animate-spin mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-navy-900">
                Creating a fresh {activeSlot.dayName} {activeSlot.category}...
              </p>
              <p className="text-xs text-slate-500">
                Planning {selectedStrokePlan} sets tailored to your squad’s latest splits
              </p>
            </div>
          ) : activeSlot.isHoliday && !displayedWorkout ? (
            <div className="py-10 px-6 text-center bg-amber-50/50 rounded-xl border border-amber-200">
              <Coffee
                className="w-8 h-8 text-amber-700 mx-auto"
                aria-hidden="true"
              />
              <h4 className="text-base font-bold text-navy-900 mt-2.5">
                Monday is Scheduled Pool Holiday
              </h4>
              <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                No mandatory pool session today. Swimmers focus on sleep, hydration, and light stretching. The next automatic AI workout dispatches Tuesday at 3:00 PM (Short Distance Workout).
              </p>
            </div>
          ) : displayedWorkout ? (
            <>
              {/* Metrics & Progress */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-8">
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-aqua-700 font-bold">
                    <span className="inline-flex items-center gap-1">
                      <Waves className="w-3.5 h-3.5" aria-hidden="true" />
                      {displayedWorkout.totalMeters.toLocaleString()}m
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {displayedWorkout.durationMinutes} min
                    </span>
                    <span className="font-sans text-slate-600 font-semibold">
                      {displayedWorkout.strokePlan || selectedStrokePlan}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                    {displayedWorkout.coachNote}
                  </p>
                </div>

                <div className="md:col-span-4 bg-slate-50 rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-navy-900">
                    <span>Session Progress</span>
                    <span className="font-mono tabular-nums">
                      {completedCount}/{totalBlocks} blocks ({completionPct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden mt-2">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-300"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Speed Tricks */}
              {displayedWorkout.dailyTricks?.length > 0 && (
                <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-4">
                  <p className="text-xs font-bold text-navy-900 inline-flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
                    Today&apos;s 3 Speed Tricks (Freestyle + Main Stroke)
                  </p>
                  <ul className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {displayedWorkout.dailyTricks.map((trick, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-700 bg-white rounded-lg border border-sky-100 p-2.5 leading-relaxed"
                      >
                        <span className="font-mono font-bold text-aqua-600 mr-1.5">
                          0{idx + 1}
                        </span>
                        {trick}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 5 Structured Workout Blocks */}
              <div className="space-y-3">
                {displayedWorkout.blocks.map((block, bIdx) => {
                  const blockId = block.id || `block-${bIdx}`;
                  const isDone = completedBlockIds.includes(blockId);
                  return (
                    <div
                      key={blockId}
                      className={`rounded-xl border transition-colors ${
                        isDone
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => toggleBlockDone(blockId)}
                          className="flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          {isDone ? (
                            <CheckSquare
                              className="w-4 h-4 text-emerald-600 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Square
                              className="w-4 h-4 text-slate-400 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`text-sm font-bold ${
                              isDone
                                ? 'text-emerald-800 line-through'
                                : 'text-navy-900'
                            }`}
                          >
                            {block.phase}
                          </span>
                        </button>

                        <span className="font-mono text-xs font-bold text-aqua-600 tabular-nums">
                          {block.meters}m
                        </span>
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="divide-y divide-slate-100">
                          {block.sets.map((s, sIdx) => (
                            <div
                              key={sIdx}
                              className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                            >
                              <span className="font-semibold text-navy-900">
                                {s.description}
                              </span>
                              <div className="flex items-center gap-3 font-mono tabular-nums text-[11px] text-slate-600 shrink-0">
                                <span>{s.interval}</span>
                                <span className="font-sans font-semibold text-aqua-700">
                                  {s.intensity}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        {block.trickTip && (
                          <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                            <span className="font-semibold text-navy-900">
                              Coach Trick:{' '}
                            </span>
                            {block.trickTip}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Saved Daily Workouts Switcher */}
              {recentKeys.length > 1 && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500 font-medium">
                    Recent AI Workouts:
                  </span>
                  {recentKeys.map((k) => {
                    const w = workoutsMap[k];
                    const selected = k === activeKey;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setActiveKey(k)}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono cursor-pointer transition-colors ${
                          selected
                            ? 'bg-navy-900 text-white font-semibold'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {w.dayName || w.dateISO} ({w.dateISO.slice(5)})
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="py-10 px-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-2.5">
              <Sparkles
                className="w-7 h-7 text-aqua-600 mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-navy-900">
                {isViewingToday && !dispatchClock.isAfter3PM
                  ? `Scheduled for Automatic AI Send at 3:00 PM (${activeSlot.dayName} — ${activeSlot.category})`
                  : `${activeSlot.dayName} — ${activeSlot.category}`}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {activeSlot.description}
              </p>
              <button
                type="button"
                onClick={() =>
                  generateScheduleWorkout({
                    dayIdx: selectedDayIndex,
                    forceRefresh: true,
                  })
                }
                className="mt-2 h-9 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
                Generate &amp; Send {activeSlot.dayName} AI Workout Now
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
