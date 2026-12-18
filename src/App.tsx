/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BellRing,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Download,
  ListChecks,
  Lock,
  LogOut,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AGE_GROUPS,
  ActiveTab,
  AgeGroup,
  AttendanceStatus,
  AttendanceStore,
  BLOOD_GROUPS,
  ComparisonPeriod,
  ComparisonRow,
  FeePayment,
  MONTHLY_COACHING_FEE,
  MembershipRenewal,
  PROFILE_THEMES,
  STANDARD_DISTANCES,
  STANDARD_STROKES,
  SwimRecord,
  Swimmer,
  ToastMessage,
} from './types/swim';
import {
  DEFAULT_SWIMMERS,
  buildSampleAttendance,
  buildSampleFeePayments,
  buildSampleMembershipRenewals,
  buildSampleRecords,
} from './data/sampleData';
import {
  buildComparisonMatrix,
  distanceSortValue,
  formatINR,
  formatMonthLabel,
  formatSwimTime,
  generateRecordsCSV,
  getMonthKey,
  getSwimmerMembershipStatus,
  toLocalDateISO,
} from './utils/timeUtils';
import { TopNav } from './components/TopNav';
import { QuickLogBar } from './components/QuickLogBar';
import { KpiStrip } from './components/KpiStrip';
import { ComparisonMatrix } from './components/ComparisonMatrix';
import { PerformanceCharts } from './components/PerformanceCharts';
import { TimingLogTable } from './components/TimingLogTable';
import { SwimmersView } from './components/SwimmersView';
import { FeesAndAttendanceView } from './components/FeesAndAttendanceView';
import { LogTimingModal } from './components/LogTimingModal';
import { BulkLaneModal } from './components/BulkLaneModal';
import { ConfirmClearModal } from './components/ConfirmClearModal';
import { SwimmerProfileModal } from './components/SwimmerProfileModal';
import { IndividualAccessModal } from './components/IndividualAccessModal';
import { IndividualProfilePortal } from './components/IndividualProfilePortal';
import { AiCoachSubTab, AiCoachView } from './components/AiCoachView';
import { LoginScreen } from './components/LoginScreen';
import {
  PerformanceUpdatePayload,
  UpdatePerformanceModal,
} from './components/UpdatePerformanceModal';
import { updateSwimmerInGoogleSheet } from './utils/googleSheetsData';
import { RankingsReportsView } from './components/RankingsReportsView';

const STORAGE_SWIMMERS_KEY = 'aquapulse_pro_swimmers_v1';
const STORAGE_RECORDS_KEY = 'aquapulse_pro_records_v1';
const STORAGE_FEES_KEY = 'aquapulse_pro_fees_v1';
const STORAGE_MEMBERSHIPS_KEY = 'aquapulse_pro_memberships_v1';
const STORAGE_ATTENDANCE_KEY = 'aquapulse_pro_attendance_v1';
const STORAGE_SESSION_KEY = 'aquapulse_pro_session_v1';

interface StoredSession {
  mode: 'coach' | 'individual' | 'logged_out';
  swimmerId?: string | null;
}

function loadInitialSession(): StoredSession {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (
        parsed.mode === 'coach' ||
        parsed.mode === 'individual' ||
        parsed.mode === 'logged_out'
      ) {
        return {
          mode: parsed.mode,
          swimmerId: parsed.swimmerId ?? null,
        };
      }
    }
  } catch {
    // Fallback to coach session
  }
  return { mode: 'logged_out', swimmerId: null };
}

function loadInitialSwimmers(): Swimmer[] {
  try {
    const raw = localStorage.getItem(STORAGE_SWIMMERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const defaultById = new Map(DEFAULT_SWIMMERS.map((s) => [s.id, s]));
        return parsed.map((sw: Partial<Swimmer>, idx: number) => {
          const fallback =
            (sw.id ? defaultById.get(sw.id) : undefined) ??
            DEFAULT_SWIMMERS[idx % DEFAULT_SWIMMERS.length];
          return {
            id: sw.id ?? `sw-${idx + 1}`,
            code: sw.code ?? `#${String(idx + 1).padStart(2, '0')}`,
            name: sw.name ?? fallback.name,
            ageGroup:
              sw.ageGroup && AGE_GROUPS.includes(sw.ageGroup)
                ? sw.ageGroup
                : fallback.ageGroup,
            squad: sw.squad ?? fallback.squad,
            primaryStroke: sw.primaryStroke ?? fallback.primaryStroke,
            photoUrl: sw.photoUrl,
            profileTheme:
              sw.profileTheme &&
              PROFILE_THEMES.some((t) => t.id === sw.profileTheme)
                ? sw.profileTheme
                : fallback.profileTheme,
            dateOfBirth: sw.dateOfBirth ?? fallback.dateOfBirth,
            gender: sw.gender ?? fallback.gender,
            fatherName: sw.fatherName ?? fallback.fatherName,
            motherName: sw.motherName ?? fallback.motherName,
            bloodGroup:
              sw.bloodGroup && BLOOD_GROUPS.includes(sw.bloodGroup)
                ? sw.bloodGroup
                : fallback.bloodGroup,
            phone: sw.phone ?? fallback.phone,
            emergencyPhone: sw.emergencyPhone ?? fallback.emergencyPhone,
            address: sw.address ?? fallback.address,
            schoolOrClub: sw.schoolOrClub ?? fallback.schoolOrClub,
            joiningDate: sw.joiningDate ?? fallback.joiningDate,
            medicalNotes: sw.medicalNotes ?? fallback.medicalNotes,
            accessPin:
              sw.accessPin && sw.accessPin.trim()
                ? sw.accessPin
                : fallback.accessPin ?? String(1001 + idx),
            targetTimings: Array.isArray(sw.targetTimings)
              ? sw.targetTimings
              : fallback.targetTimings,
          };
        });
      }
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_SWIMMERS;
}

function loadInitialRecords(swimmers: Swimmer[]): SwimRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to sample dataset
  }
  return buildSampleRecords(swimmers);
}

function loadInitialFees(swimmers: Swimmer[]): FeePayment[] {
  try {
    const raw = localStorage.getItem(STORAGE_FEES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to sample fee payments
  }
  return buildSampleFeePayments(swimmers);
}

function loadInitialMemberships(swimmers: Swimmer[]): MembershipRenewal[] {
  try {
    const raw = localStorage.getItem(STORAGE_MEMBERSHIPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to sample 3-month memberships
  }
  return buildSampleMembershipRenewals(swimmers);
}

function loadInitialAttendance(swimmers: Swimmer[]): AttendanceStore {
  try {
    const raw = localStorage.getItem(STORAGE_ATTENDANCE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Fallback to sample attendance
  }
  return buildSampleAttendance(swimmers);
}

export default function App() {
  const [swimmers, setSwimmers] = useState<Swimmer[]>(loadInitialSwimmers);
  const [records, setRecords] = useState<SwimRecord[]>(() =>
    loadInitialRecords(loadInitialSwimmers())
  );
  const [feePayments, setFeePayments] = useState<FeePayment[]>(() =>
    loadInitialFees(loadInitialSwimmers())
  );
  const [membershipRenewals, setMembershipRenewals] = useState<
    MembershipRenewal[]
  >(() => loadInitialMemberships(loadInitialSwimmers()));
  const [attendance, setAttendance] = useState<AttendanceStore>(() =>
    loadInitialAttendance(loadInitialSwimmers())
  );


  const [activeTab, setActiveTab] = useState<ActiveTab>('performance');
  const [feesInitialSubTab, setFeesInitialSubTab] = useState<
    'fees' | 'membership' | 'attendance'
  >('fees');
  const [period, setPeriod] = useState<ComparisonPeriod>('weekly');
  const [ageGroupFilter, setAgeGroupFilter] = useState<'All' | AgeGroup>('All');
  const [distanceFilter, setDistanceFilter] = useState<string>('All');
  const [strokeFilter, setStrokeFilter] = useState<string>('All');

  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isDataMenuOpen, setIsDataMenuOpen] = useState(false);
  const [quickProfileSwimmerId, setQuickProfileSwimmerId] = useState<
    string | null
  >(null);
  const initialSession = useMemo(() => loadInitialSession(), []);
  const [sessionMode, setSessionMode] = useState<
    'coach' | 'individual' | 'logged_out'
  >(initialSession.mode);
  const [individualSwimmerId, setIndividualSwimmerId] = useState<string | null>(
    initialSession.mode === 'individual' ? (initialSession.swimmerId ?? null) : null
  );
  const [individualUsername, setIndividualUsername] = useState('');
  const [individualPassword, setIndividualPassword] = useState('');
  const [coachUsername, setCoachUsername] = useState('');
  const [coachPassword, setCoachPassword] = useState('');
  const [isIndividualModalOpen, setIsIndividualModalOpen] = useState(false);
  const [preselectedIndividualId, setPreselectedIndividualId] = useState<
    string | null
  >(null);
  const [editingPerformanceRow, setEditingPerformanceRow] =
    useState<ComparisonRow | null>(null);
  const [aiCoachSubTab, setAiCoachSubTab] = useState<AiCoachSubTab>('low-perf');
  const [aiFocusedSwimmerId, setAiFocusedSwimmerId] = useState<string | null>(
    null
  );

  const [focusedTrend, setFocusedTrend] = useState<{
    swimmerId: string;
    stroke: string;
    distance: string;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const dataMenuRef = useRef<HTMLDivElement | null>(null);

  // Check URL deep-link (?mode=profile&swimmer=<id>) on initial load
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'profile') {
        const linkedId = params.get('swimmer');
        if (linkedId) {
          setPreselectedIndividualId(linkedId);
        }
        setIsIndividualModalOpen(true);
      }
    } catch {
      // Ignore malformed search params
    }
  }, []);

  // Persist state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SWIMMERS_KEY, JSON.stringify(swimmers));
    } catch {
      // Ignore quota errors
    }
  }, [swimmers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(records));
    } catch {
      // Ignore quota errors
    }
  }, [records]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FEES_KEY, JSON.stringify(feePayments));
    } catch {
      // Ignore quota errors
    }
  }, [feePayments]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_MEMBERSHIPS_KEY,
        JSON.stringify(membershipRenewals)
      );
    } catch {
      // Ignore quota errors
    }
  }, [membershipRenewals]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ATTENDANCE_KEY, JSON.stringify(attendance));
    } catch {
      // Ignore quota errors
    }
  }, [attendance]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_SESSION_KEY,
        JSON.stringify({
          mode: sessionMode,
          swimmerId: individualSwimmerId,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [sessionMode, individualSwimmerId]);

  useEffect(() => {
    if (!isDataMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        dataMenuRef.current &&
        !dataMenuRef.current.contains(e.target as Node)
      ) {
        setIsDataMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isDataMenuOpen]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, detail?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const swimmerMap = useMemo(
    () => new Map(swimmers.map((s) => [s.id, s])),
    [swimmers]
  );

  // Current month fee reminder status (1st to 5th every month)
  const currentMonthKey = getMonthKey(new Date());
  const currentMonthLabel = formatMonthLabel(currentMonthKey);
  const currentDayOfMonth = new Date().getDate();
  const isFeeReminderWindow = currentDayOfMonth >= 1 && currentDayOfMonth <= 5;

  const pendingFeeCount = useMemo(() => {
    const paidIds = new Set(
      feePayments
        .filter((p) => p.monthKey === currentMonthKey)
        .map((p) => p.swimmerId)
    );
    return swimmers.filter((sw) => !paidIds.has(sw.id)).length;
  }, [swimmers, feePayments, currentMonthKey]);

  const membershipRenewalSummary = useMemo(() => {
    const todayISO = toLocalDateISO(new Date());
    let expired = 0;
    let dueSoon = 0;
    for (const sw of swimmers) {
      const st = getSwimmerMembershipStatus(sw, membershipRenewals, todayISO);
      if (st.status === 'expired') expired += 1;
      else if (st.status === 'due-soon') dueSoon += 1;
    }
    return { expired, dueSoon, totalAttention: expired + dueSoon };
  }, [swimmers, membershipRenewals]);

  const distanceOptions = useMemo(() => {
    const set = new Set<string>(STANDARD_DISTANCES);
    for (const r of records) {
      if (r.distance) set.add(r.distance);
    }
    return Array.from(set).sort(
      (a, b) => distanceSortValue(a) - distanceSortValue(b)
    );
  }, [records]);

  const strokeOptions = useMemo(() => {
    const set = new Set<string>(STANDARD_STROKES);
    for (const r of records) {
      if (r.stroke) set.add(r.stroke);
    }
    return Array.from(set);
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (ageGroupFilter !== 'All') {
        const sw = swimmerMap.get(r.swimmerId);
        if (!sw || sw.ageGroup !== ageGroupFilter) return false;
      }
      if (distanceFilter !== 'All' && r.distance !== distanceFilter) return false;
      if (strokeFilter !== 'All' && r.stroke !== strokeFilter) return false;
      return true;
    });
  }, [records, ageGroupFilter, distanceFilter, strokeFilter, swimmerMap]);

  const filteredRosterCount = useMemo(() => {
    if (ageGroupFilter === 'All') return swimmers.length;
    return swimmers.filter((s) => s.ageGroup === ageGroupFilter).length;
  }, [swimmers, ageGroupFilter]);

  const comparisonRows = useMemo(() => {
    return buildComparisonMatrix(filteredRecords, swimmers, period);
  }, [filteredRecords, swimmers, period]);

  const allComparisonRows = useMemo(() => {
    return buildComparisonMatrix(records, swimmers, period);
  }, [records, swimmers, period]);

  const handleQuickSave = useCallback(
    (payload: {
      stroke: string;
      distance: string;
      swimmerQuery: string;
      timeSeconds: number;
      date: string;
    }) => {
      const q = payload.swimmerQuery.trim();
      const qLower = q.toLowerCase();

      let matched = swimmers.find(
        (sw) =>
          `${sw.code} ${sw.name}`.toLowerCase() === qLower ||
          sw.code.toLowerCase() === qLower ||
          sw.code.replace('#', '') === qLower.replace('#', '') ||
          sw.name.toLowerCase() === qLower
      );

      if (!matched) {
        matched = swimmers.find(
          (sw) =>
            sw.name.toLowerCase().includes(qLower) ||
            `${sw.code} ${sw.name}`.toLowerCase().includes(qLower)
        );
      }

      let swimmerId: string;
      let swimmerName: string;

      if (matched) {
        swimmerId = matched.id;
        swimmerName = matched.name;
      } else {
        const nextCode = `#${String(swimmers.length + 1).padStart(2, '0')}`;
        const newSwimmer: Swimmer = {
          id: `sw-${Date.now()}`,
          code: nextCode,
          name: q,
          ageGroup: ageGroupFilter !== 'All' ? ageGroupFilter : 'Group I',
          squad: 'Senior B',
          primaryStroke: payload.stroke,
          profileTheme:
            PROFILE_THEMES[swimmers.length % PROFILE_THEMES.length].id,
          dateOfBirth: '2014-01-01',
          gender: 'Male',
          fatherName: '—',
          motherName: '—',
          bloodGroup: 'O+',
          phone: '—',
          joiningDate: toLocalDateISO(new Date()),
          accessPin: String(1001 + swimmers.length),
          targetTimings: [],
        };
        setSwimmers((prev) => [...prev, newSwimmer]);
        swimmerId = newSwimmer.id;
        swimmerName = newSwimmer.name;
      }

      const newRecord: SwimRecord = {
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        swimmerId,
        swimmerName,
        stroke: payload.stroke,
        distance: payload.distance,
        timeSeconds: payload.timeSeconds,
        date: payload.date,
        createdAt: Date.now(),
      };

      setRecords((prev) => [newRecord, ...prev]);
      pushToast(
        'success',
        'Timing saved',
        `${swimmerName} · ${payload.distance} ${payload.stroke} (${formatSwimTime(payload.timeSeconds)})`
      );
    },
    [swimmers, ageGroupFilter, pushToast]
  );

  const handleModalSave = useCallback(
    (payload: {
      swimmerId: string;
      stroke: string;
      distance: string;
      timeSeconds: number;
      date: string;
      notes?: string;
    }) => {
      const sw = swimmers.find((s) => s.id === payload.swimmerId);
      const swimmerName = sw?.name ?? 'Unknown Swimmer';
      const newRecord: SwimRecord = {
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        swimmerId: payload.swimmerId,
        swimmerName,
        stroke: payload.stroke,
        distance: payload.distance,
        timeSeconds: payload.timeSeconds,
        date: payload.date,
        notes: payload.notes,
        createdAt: Date.now(),
      };
      setRecords((prev) => [newRecord, ...prev]);
      pushToast(
        'success',
        'Timing logged',
        `${sw?.code ?? ''} ${swimmerName} · ${payload.distance} ${payload.stroke} (${formatSwimTime(payload.timeSeconds)})`
      );
    },
    [swimmers, pushToast]
  );

  const handleBulkSave = useCallback(
    (
      entries: {
        swimmerId: string;
        stroke: string;
        distance: string;
        timeSeconds: number;
        date: string;
        notes?: string;
      }[]
    ) => {
      const swMap = new Map(swimmers.map((s) => [s.id, s]));
      const now = Date.now();
      const created: SwimRecord[] = entries.map((e, idx) => ({
        id: `rec-bulk-${now}-${idx}`,
        swimmerId: e.swimmerId,
        swimmerName: swMap.get(e.swimmerId)?.name ?? 'Swimmer',
        stroke: e.stroke,
        distance: e.distance,
        timeSeconds: e.timeSeconds,
        date: e.date,
        notes: e.notes,
        createdAt: now + idx,
      }));
      setRecords((prev) => [...created, ...prev]);
      pushToast(
        'success',
        `Saved ${created.length} lane timings`,
        `${entries[0].distance} ${entries[0].stroke} on ${entries[0].date}`
      );
    },
    [swimmers, pushToast]
  );

  const handleUpdateRecord = useCallback(
    (id: string, patch: Partial<SwimRecord>) => {
      setRecords((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
      );
      pushToast('info', 'Timing record updated');
    },
    [pushToast]
  );

  const handleDeleteRecord = useCallback(
    (id: string) => {
      setRecords((prev) => prev.filter((r) => r.id !== id));
      pushToast('info', 'Timing record removed');
    },
    [pushToast]
  );

  const handleAddSwimmer = useCallback(
    (sw: Omit<Swimmer, 'id'>) => {
      const created: Swimmer = {
        ...sw,
        id: `sw-${Date.now()}`,
      };
      setSwimmers((prev) => [...prev, created]);
      pushToast(
        'success',
        'Swimmer added',
        `${created.code} ${created.name} · ${created.ageGroup}`
      );
    },
    [pushToast]
  );

  const handleUpdateSwimmer = useCallback(
    (id: string, patch: Partial<Swimmer>) => {
      setSwimmers((prev) =>
        prev.map((sw) => (sw.id === id ? { ...sw, ...patch } : sw))
      );
      if (patch.name) {
        setRecords((prev) =>
          prev.map((r) =>
            r.swimmerId === id ? { ...r, swimmerName: patch.name! } : r
          )
        );
      }
      if (sessionMode === 'individual' && individualUsername && individualPassword) {
        void updateSwimmerInGoogleSheet(
          id,
          individualUsername,
          individualPassword,
          patch as unknown as Record<string, unknown>
        ).then((result) => {
          if (!result.success) {
            pushToast('error', 'Google Sheet update failed', result.error);
          } else {
            pushToast('success', 'Google Sheet updated');
          }
        }).catch((error: unknown) => {
          pushToast(
            'error',
            'Could not update Google Sheet',
            error instanceof Error ? error.message : undefined
          );
        });
      }
      if (sessionMode === 'coach' && coachUsername && coachPassword) {
        void updateSwimmerInGoogleSheet(
          id,
          coachUsername,
          coachPassword,
          patch as unknown as Record<string, unknown>
        ).then((result) => {
          if (!result.success) {
            pushToast('error', 'Google Sheet update failed', result.error);
          }
        }).catch((error: unknown) => {
          pushToast(
            'error',
            'Could not update Google Sheet',
            error instanceof Error ? error.message : undefined
          );
        });
      }
      pushToast('info', 'Swimmer profile updated');
    },
    [
      pushToast,
      sessionMode,
      individualUsername,
      individualPassword,
      coachUsername,
      coachPassword,
    ]
  );

  const handleDeleteSwimmer = useCallback(
    (id: string) => {
      const target = swimmers.find((s) => s.id === id);
      setSwimmers((prev) => prev.filter((s) => s.id !== id));
      pushToast(
        'info',
        'Swimmer removed from roster',
        target ? `${target.code} ${target.name}` : undefined
      );
    },
    [swimmers, pushToast]
  );

  // Fee Payment handlers
  const handleRecordPayment = useCallback(
    (payment: Omit<FeePayment, 'id' | 'receiptNo'>) => {
      const sw = swimmers.find((s) => s.id === payment.swimmerId);
      const codeNum = (sw?.code ?? '00').replace('#', '');
      const receiptNo = `AQP-${payment.monthKey.replace('-', '')}-${codeNum}`;
      const newPay: FeePayment = {
        ...payment,
        id: `fee-${payment.monthKey}-${payment.swimmerId}-${Date.now()}`,
        receiptNo,
      };
      setFeePayments((prev) => [
        ...prev.filter(
          (p) =>
            !(
              p.swimmerId === payment.swimmerId &&
              p.monthKey === payment.monthKey
            )
        ),
        newPay,
      ]);
      pushToast(
        'success',
        `Payment recorded (${formatINR(payment.amount)})`,
        `${sw?.code ?? ''} ${sw?.name ?? ''} · Receipt ${receiptNo}`
      );
    },
    [swimmers, pushToast]
  );

  const handleUndoPayment = useCallback(
    (paymentId: string) => {
      setFeePayments((prev) => prev.filter((p) => p.id !== paymentId));
      pushToast('info', 'Payment reverted to pending');
    },
    [pushToast]
  );

  // 3-Month Membership Renewal handler (separate from monthly coaching fees)
  const handleRenewMembership = useCallback(
    (renewal: Omit<MembershipRenewal, 'id' | 'receiptNo'>) => {
      const sw = swimmers.find((s) => s.id === renewal.swimmerId);
      const codeNum = (sw?.code ?? '00').replace('#', '');
      const ym = renewal.renewedDate.slice(0, 7).replace('-', '');
      const receiptNo = `AQP-MEM-${ym}-${codeNum}`;
      const newRenewal: MembershipRenewal = {
        ...renewal,
        id: `mem-${renewal.swimmerId}-${Date.now()}`,
        receiptNo,
      };
      setMembershipRenewals((prev) => [newRenewal, ...prev]);
      pushToast(
        'success',
        `3-Month Membership renewed (${formatINR(renewal.amount)})`,
        `${sw?.code ?? ''} ${sw?.name ?? ''} · Valid until ${renewal.validUntilDate} · ${receiptNo}`
      );
    },
    [swimmers, pushToast]
  );

  // Attendance handlers
  const handleSetAttendance = useCallback(
    (dateISO: string, swimmerId: string, status: AttendanceStatus) => {
      setAttendance((prev) => ({
        ...prev,
        [dateISO]: {
          ...(prev[dateISO] ?? {}),
          [swimmerId]: status,
        },
      }));
    },
    []
  );

  const handleMarkAllPresent = useCallback(
    (dateISO: string, swimmerIds: string[]) => {
      setAttendance((prev) => {
        const nextDay = { ...(prev[dateISO] ?? {}) };
        for (const id of swimmerIds) {
          nextDay[id] = 'present';
        }
        return { ...prev, [dateISO]: nextDay };
      });
      pushToast(
        'success',
        'Attendance marked',
        `${swimmerIds.length} swimmers marked Present for ${dateISO}`
      );
    },
    [pushToast]
  );

  const handleExportCSV = useCallback(() => {
    const csv = generateRecordsCSV(filteredRecords, swimmers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aquapulse-timings-${toLocalDateISO(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast(
      'success',
      'CSV exported for Google Sheets',
      `${filteredRecords.length} swim records included`
    );
  }, [filteredRecords, swimmers, pushToast]);

  const handleRestoreSamples = useCallback(() => {
    const freshSwimmers = [...DEFAULT_SWIMMERS];
    const freshRecords = buildSampleRecords(freshSwimmers);
    const freshFees = buildSampleFeePayments(freshSwimmers);
    const freshMemberships = buildSampleMembershipRenewals(freshSwimmers);
    const freshAttendance = buildSampleAttendance(freshSwimmers);
    setSwimmers(freshSwimmers);
    setRecords(freshRecords);
    setFeePayments(freshFees);
    setMembershipRenewals(freshMemberships);
    setAttendance(freshAttendance);
    setAgeGroupFilter('All');
    setDistanceFilter('All');
    setStrokeFilter('All');
    setIsDataMenuOpen(false);
    pushToast(
      'success',
      'Restored 25 swimmers, timings, fees, memberships & attendance',
      `${freshRecords.length} benchmark swims loaded across Groups I–VI`
    );
  }, [pushToast]);

  const handleClearAllRecords = useCallback(() => {
    setRecords([]);
    pushToast(
      'info',
      'All timing records cleared',
      'Your 25-swimmer roster, fees, and attendance remain intact'
    );
  }, [pushToast]);

  const handleInspectTrend = useCallback(
    (swimmerId: string, stroke: string, distance: string) => {
      setFocusedTrend({ swimmerId, stroke, distance });
      setActiveTab('trends');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const openFeesOrAttendance = useCallback(
    (target: 'fees' | 'membership' | 'attendance') => {
      setFeesInitialSubTab(target);
      setActiveTab('fees-attendance');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleOpenAiAdvice = useCallback((swimmerId: string) => {
    setAiFocusedSwimmerId(swimmerId);
    setAiCoachSubTab('low-perf');
    setActiveTab('ai-coach');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSavePerformanceUpdate = useCallback(
    (payload: PerformanceUpdatePayload) => {
      const {
        row,
        period: activePeriod,
        currentTimeSeconds,
        currentDate,
        previousTimeSeconds,
        previousDate,
        targetSeconds,
        notes,
      } = payload;
      const now = Date.now();

      setRecords((prev) => {
        let next = [...prev];

        if (currentTimeSeconds !== null) {
          if (row.currentRecordId) {
            next = next.map((r) =>
              r.id === row.currentRecordId
                ? {
                    ...r,
                    timeSeconds: currentTimeSeconds,
                    date: currentDate,
                    notes: notes || r.notes,
                  }
                : r
            );
          } else {
            next = [
              {
                id: `rec-upd-curr-${now}`,
                swimmerId: row.swimmerId,
                swimmerName: row.swimmerName,
                stroke: row.stroke,
                distance: row.distance,
                timeSeconds: currentTimeSeconds,
                date: currentDate,
                notes: notes || `${activePeriod} update`,
                createdAt: now,
              },
              ...next,
            ];
          }
        }

        if (previousTimeSeconds !== null) {
          if (row.previousRecordId) {
            next = next.map((r) =>
              r.id === row.previousRecordId
                ? {
                    ...r,
                    timeSeconds: previousTimeSeconds,
                    date: previousDate,
                  }
                : r
            );
          } else {
            next = [
              {
                id: `rec-upd-prev-${now + 1}`,
                swimmerId: row.swimmerId,
                swimmerName: row.swimmerName,
                stroke: row.stroke,
                distance: row.distance,
                timeSeconds: previousTimeSeconds,
                date: previousDate,
                notes: `Previous ${activePeriod} baseline`,
                createdAt: now - 1000,
              },
              ...next,
            ];
          }
        }

        return next;
      });

      if (targetSeconds !== null) {
        setSwimmers((prev) =>
          prev.map((sw) => {
            if (sw.id !== row.swimmerId) return sw;
            const existingTargets = sw.targetTimings ?? [];
            const matchIdx = existingTargets.findIndex(
              (t) =>
                t.stroke.toLowerCase() === row.stroke.toLowerCase() &&
                t.distance.toLowerCase() === row.distance.toLowerCase()
            );
            if (matchIdx >= 0) {
              const updated = [...existingTargets];
              updated[matchIdx] = {
                ...updated[matchIdx],
                targetSeconds,
              };
              return { ...sw, targetTimings: updated };
            }
            return {
              ...sw,
              targetTimings: [
                ...existingTargets,
                {
                  id: `tgt-${sw.id}-${now}`,
                  stroke: row.stroke,
                  distance: row.distance,
                  targetSeconds,
                  label: 'Coach Target',
                },
              ],
            };
          })
        );
      }

      const periodLabel =
        activePeriod === 'daily'
          ? 'Day'
          : activePeriod === 'weekly'
            ? 'Weekly'
            : 'Monthly';
      pushToast(
        'success',
        `${periodLabel} performance updated`,
        `${row.swimmerCode} ${row.swimmerName} · ${row.distance} ${row.stroke}`
      );
    },
    [pushToast]
  );

  const handleOpenIndividualMode = useCallback((swimmerId: string) => {
    setQuickProfileSwimmerId(null);
    setIndividualSwimmerId(swimmerId);
    setSessionMode('individual');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLogout = useCallback(() => {
    setIndividualSwimmerId(null);
    setIndividualUsername('');
    setIndividualPassword('');
    setCoachUsername('');
    setCoachPassword('');
    setSessionMode('logged_out');
    setQuickProfileSwimmerId(null);
    setIsDataMenuOpen(false);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('mode') || url.searchParams.has('swimmer')) {
        url.searchParams.delete('mode');
        url.searchParams.delete('swimmer');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    } catch {
      // Ignore history API errors
    }
    pushToast('info', 'Logged out', 'Sign in as Coach Admin or Individual Swimmer');
  }, [pushToast]);

  const activeIndividualSwimmer =
    sessionMode === 'individual' && individualSwimmerId
      ? swimmerMap.get(individualSwimmerId)
      : undefined;

  if (sessionMode === 'logged_out') {
    return (
      <>
        <LoginScreen
          swimmers={swimmers}
          preselectedMode={preselectedIndividualId ? 'individual' : 'coach'}
          preselectedSwimmerId={preselectedIndividualId}
          onSwimmersLoaded={(loadedSwimmers) => setSwimmers(loadedSwimmers)}
          onLoginCoach={(username, password) => {
            setCoachUsername(username);
            setCoachPassword(password);
            setSessionMode('coach');
            setIndividualSwimmerId(null);
            pushToast('success', 'Signed in as Coach Admin');
          }}
          onLoginIndividual={(id, username, password) => {
            setIndividualUsername(username);
            setIndividualPassword(password);
            handleOpenIndividualMode(id);
            const sw = swimmerMap.get(id);
            if (sw) {
              pushToast(
                'info',
                'Individual Profile Access unlocked',
                `Signed in as ${sw.code} ${sw.name}`
              );
            }
          }}
        />

        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto bg-navy-900 text-white px-4 py-3 rounded-xl shadow-lg border border-navy-800 max-w-sm"
            >
              <p className="text-xs font-semibold text-white">{toast.title}</p>
              {toast.detail && (
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {toast.detail}
                </p>
              )}
            </div>
          ))}
        </div>
      </>
    );
  }

  if (activeIndividualSwimmer) {
    return (
      <>
        <IndividualProfilePortal
          key={activeIndividualSwimmer.id}
          swimmer={activeIndividualSwimmer}
          records={records}
          feePayments={feePayments}
          membershipRenewals={membershipRenewals}
          attendance={attendance}
          onUpdateOwnProfile={handleUpdateSwimmer}
          onLogOwnTiming={(payload) => {
            if (!activeIndividualSwimmer) return;
            handleModalSave({
              ...payload,
              swimmerId: activeIndividualSwimmer.id,
            });
          }}
          chatUsername={individualUsername}
          chatPassword={individualPassword}
          onExitToCoach={handleLogout}
        />

        {/* Toast Notifications */}
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto bg-navy-900 text-white px-4 py-3 rounded-xl shadow-lg border border-navy-800 max-w-sm"
            >
              <p className="text-xs font-semibold text-white">{toast.title}</p>
              {toast.detail && (
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {toast.detail}
                </p>
              )}
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-aquatic-canvas text-slate-900">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenLogModal={() => setIsLogModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Workspace Action Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {activeTab === 'performance' && 'Multi-Distance Performance Dashboard'}
              {activeTab === 'trends' && 'Progression & Speed Analytics'}
              {activeTab === 'logs' && 'Swimmer Timing Log'}
              {activeTab === 'swimmers' && 'Squad & Age Group Roster'}
              {activeTab === 'fees-attendance' && 'Monthly Fees, 3-Month Membership & Attendance'}
              {activeTab === 'ai-coach' && 'Auto Performance Feedback & 3 PM AI Workout Planner'}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Seconds &amp; ms tracking · Age Groups I–VI · ₹1,000/mo coaching fee · Exact 3-month membership · Auto 3:00 PM workouts
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPreselectedIndividualId(null);
                setIsIndividualModalOpen(true);
              }}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
              Individual Access
            </button>

            <button
              type="button"
              onClick={() => openFeesOrAttendance('attendance')}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <CalendarCheck
                className="w-3.5 h-3.5 text-aqua-600"
                aria-hidden="true"
              />
              Attendance
            </button>

            <button
              type="button"
              onClick={() => setIsBulkModalOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
              Bulk Lane Entry
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              Export CSV
            </button>

            <div className="relative" ref={dataMenuRef}>
              <button
                type="button"
                onClick={() => setIsDataMenuOpen((prev) => !prev)}
                aria-expanded={isDataMenuOpen}
                aria-haspopup="menu"
                className="h-9 px-3 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Data
              </button>

              {isDataMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-64 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleRestoreSamples}
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
                    Restore 25 Swimmers &amp; Samples
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDataMenuOpen(false);
                      setIsClearModalOpen(true);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear All Timing Records
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-red-50 text-red-700 border border-red-200 hover:border-red-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>

        {/* Monthly Fee & 3-Month Membership Reminder Strip on Performance View */}
        {activeTab === 'performance' &&
          (pendingFeeCount > 0 || membershipRenewalSummary.totalAttention > 0) && (
            <section
              aria-label="Fee and membership reminders"
              className="bg-amber-50/90 border border-amber-200 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {pendingFeeCount > 0 && (
                  <div className="flex items-center gap-2.5">
                    <BellRing
                      className="w-4 h-4 text-amber-700 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="text-xs text-navy-900">
                      <span className="font-bold">
                        {isFeeReminderWindow
                          ? `Monthly Fee Window (1st–5th ${currentMonthLabel})`
                          : `Monthly Coaching Fee (1st–5th)`}
                      </span>
                      <span className="mx-1.5 text-amber-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-700">
                        {pendingFeeCount} pending{' '}
                        <span className="font-mono font-semibold text-navy-900">
                          {formatINR(MONTHLY_COACHING_FEE)}
                        </span>
                      </span>
                    </p>
                  </div>
                )}

                {membershipRenewalSummary.totalAttention > 0 && (
                  <div className="flex items-center gap-2">
                    <Award
                      className="w-4 h-4 text-aqua-600 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="text-xs text-navy-900">
                      <span className="font-bold">3-Month Membership:</span>{' '}
                      <span className="text-red-700 font-semibold">
                        {membershipRenewalSummary.expired} expired
                      </span>
                      {membershipRenewalSummary.dueSoon > 0 && (
                        <>
                          <span className="mx-1 text-slate-400">·</span>
                          <span className="text-amber-700 font-semibold">
                            {membershipRenewalSummary.dueSoon} due within 10d
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
                {pendingFeeCount > 0 && (
                  <button
                    type="button"
                    onClick={() => openFeesOrAttendance('fees')}
                    className="h-8 px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    Monthly Fees
                  </button>
                )}
                {membershipRenewalSummary.totalAttention > 0 && (
                  <button
                    type="button"
                    onClick={() => openFeesOrAttendance('membership')}
                    className="h-8 px-3 rounded-lg bg-aqua-600 hover:bg-aqua-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    Renew 3-Month Memberships
                  </button>
                )}
              </div>
            </section>
          )}

        {/* PERFORMANCE TAB */}
        {activeTab === 'performance' && (
          <>
            <QuickLogBar swimmers={swimmers} onQuickSave={handleQuickSave} />

            <KpiStrip
              rosterCount={filteredRosterCount}
              totalFilteredLogs={filteredRecords.length}
              period={period}
              filteredRows={comparisonRows}
              filteredRecords={filteredRecords}
              onOpenSwimmers={() => setActiveTab('swimmers')}
            />

            {/* Global Period, Age Group, Distance & Stroke Controls */}
            <section
              aria-label="Comparison filters"
              className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Daily vs Weekly vs Monthly Toggle */}
                <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => setPeriod('daily')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      period === 'daily'
                        ? 'bg-navy-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-navy-900'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Day Performance
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriod('weekly')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      period === 'weekly'
                        ? 'bg-navy-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-navy-900'
                    }`}
                  >
                    <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                    Weekly Performance
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriod('monthly')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      period === 'monthly'
                        ? 'bg-navy-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-navy-900'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                    Monthly Performance
                  </button>
                </div>

                {/* Distance & Stroke Filters */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-2 bg-slate-100 px-3 h-9 rounded-lg">
                    <label
                      htmlFor="global-distance-filter"
                      className="text-xs font-medium text-slate-600 whitespace-nowrap"
                    >
                      Distance
                    </label>
                    <select
                      id="global-distance-filter"
                      value={distanceFilter}
                      onChange={(e) => setDistanceFilter(e.target.value)}
                      className="bg-transparent text-xs font-bold text-navy-900 focus:outline-none cursor-pointer"
                    >
                      <option value="All">All Distances</option>
                      {distanceOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setStrokeFilter('All')}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        strokeFilter === 'All'
                          ? 'bg-white text-navy-900 shadow-xs'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      All Strokes
                    </button>
                    {strokeOptions.map((stroke) => {
                      const shortLabel =
                        stroke === 'Individual Medley' ? 'IM' : stroke;
                      const active = strokeFilter === stroke;
                      return (
                        <button
                          key={stroke}
                          type="button"
                          onClick={() => setStrokeFilter(stroke)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-navy-900 shadow-xs'
                              : 'text-slate-600 hover:text-navy-900'
                          }`}
                        >
                          {shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Age Group I–VI Filter Row */}
              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Age Group:
                </span>
                <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAgeGroupFilter('All')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      ageGroupFilter === 'All'
                        ? 'bg-white text-navy-900 shadow-xs'
                        : 'text-slate-600 hover:text-navy-900'
                    }`}
                  >
                    All Groups
                  </button>
                  {AGE_GROUPS.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setAgeGroupFilter(grp)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        ageGroupFilter === grp
                          ? 'bg-white text-navy-900 shadow-xs'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <ComparisonMatrix
              rows={comparisonRows}
              period={period}
              onInspectTrend={handleInspectTrend}
              onOpenProfile={(swimmerId) => setQuickProfileSwimmerId(swimmerId)}
              onGetAiAdvice={handleOpenAiAdvice}
              onUpdateRow={(row) => setEditingPerformanceRow(row)}
              onOpenLogModal={() => setIsLogModalOpen(true)}
            />

            <PerformanceCharts
              swimmers={swimmers}
              records={records}
              comparisonRows={comparisonRows}
              period={period}
              focusedTarget={focusedTrend}
            />
          </>
        )}

        {/* TRENDS TAB */}
        {activeTab === 'trends' && (
          <>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPeriod('daily')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    period === 'daily'
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  Daily Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => setPeriod('weekly')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    period === 'weekly'
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  Weekly Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => setPeriod('monthly')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    period === 'monthly'
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  Monthly Leaderboard
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Select any swimmer and event below to analyze historical split progression and personal best targets.
              </p>
            </div>

            <PerformanceCharts
              swimmers={swimmers}
              records={records}
              comparisonRows={comparisonRows}
              period={period}
              focusedTarget={focusedTrend}
              expanded
            />
          </>
        )}

        {/* TIMING LOG TAB */}
        {activeTab === 'logs' && (
          <TimingLogTable
            records={records}
            swimmers={swimmers}
            onDeleteRecord={handleDeleteRecord}
            onUpdateRecord={handleUpdateRecord}
            onOpenLogModal={() => setIsLogModalOpen(true)}
          />
        )}

        {/* SWIMMERS ROSTER TAB */}
        {activeTab === 'swimmers' && (
          <SwimmersView
            swimmers={swimmers}
            records={records}
            feePayments={feePayments}
            attendance={attendance}
            onAddSwimmer={handleAddSwimmer}
            onUpdateSwimmer={handleUpdateSwimmer}
            onDeleteSwimmer={handleDeleteSwimmer}
            onInspectSwimmerTrend={handleInspectTrend}
            onOpenIndividualMode={handleOpenIndividualMode}
            onNotify={pushToast}
          />
        )}

        {/* FEES & ATTENDANCE TAB */}
        {activeTab === 'fees-attendance' && (
          <FeesAndAttendanceView
            key={feesInitialSubTab}
            swimmers={swimmers}
            feePayments={feePayments}
            membershipRenewals={membershipRenewals}
            attendance={attendance}
            initialSubTab={feesInitialSubTab}
            onRecordPayment={handleRecordPayment}
            onUndoPayment={handleUndoPayment}
            onRenewMembership={handleRenewMembership}
            onSetAttendance={handleSetAttendance}
            onMarkAllPresent={handleMarkAllPresent}
            onNotify={pushToast}
          />
        )}

        {/* AUTOMATIC FEEDBACK & EVERYDAY WORKOUT TAB */}
        {activeTab === 'ai-coach' && (
          <AiCoachView
            records={records}
            comparisonRows={allComparisonRows}
            period={period}
            initialSubTab={aiCoachSubTab}
            focusedSwimmerId={aiFocusedSwimmerId}
            onPeriodChange={setPeriod}
            onNotify={pushToast}
          />
        )}

        {/* RANKINGS & PERFORMANCE REPORTS */}
        {activeTab === 'rankings-reports' && (
          <RankingsReportsView
            swimmers={swimmers}
            records={records}
          />
        )}
      </main>

      {/* Modals */}
      {isLogModalOpen && (
        <LogTimingModal
          swimmers={swimmers}
          onClose={() => setIsLogModalOpen(false)}
          onSave={handleModalSave}
        />
      )}

      {isBulkModalOpen && (
        <BulkLaneModal
          swimmers={swimmers}
          onClose={() => setIsBulkModalOpen(false)}
          onBulkSave={handleBulkSave}
        />
      )}

      {isClearModalOpen && (
        <ConfirmClearModal
          recordCount={records.length}
          onClose={() => setIsClearModalOpen(false)}
          onConfirm={handleClearAllRecords}
        />
      )}

      {quickProfileSwimmerId && swimmerMap.get(quickProfileSwimmerId) && (
        <SwimmerProfileModal
          key={`quick-profile-${quickProfileSwimmerId}`}
          mode="view"
          swimmer={swimmerMap.get(quickProfileSwimmerId)}
          records={records}
          feePayments={feePayments}
          attendance={attendance}
          onClose={() => setQuickProfileSwimmerId(null)}
          onSaveNew={handleAddSwimmer}
          onSaveUpdate={handleUpdateSwimmer}
          onInspectTrend={handleInspectTrend}
          onOpenIndividualMode={handleOpenIndividualMode}
          onNotify={pushToast}
          chatUsername={sessionMode === 'coach' ? coachUsername : individualUsername}
          chatPassword={sessionMode === 'coach' ? coachPassword : individualPassword}
        />
      )}

      {isIndividualModalOpen && (
        <IndividualAccessModal
          swimmers={swimmers}
          preselectedSwimmerId={preselectedIndividualId}
          onClose={() => setIsIndividualModalOpen(false)}
          onUnlock={(id) => {
            handleOpenIndividualMode(id);
            const sw = swimmerMap.get(id);
            if (sw) {
              pushToast(
                'info',
                'Individual Profile Access unlocked',
                `Signed in as ${sw.code} ${sw.name} (profile editing only)`
              );
            }
          }}
        />
      )}

      {editingPerformanceRow && (
        <UpdatePerformanceModal
          row={editingPerformanceRow}
          period={period}
          onClose={() => setEditingPerformanceRow(null)}
          onSave={handleSavePerformanceUpdate}
        />
      )}

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-navy-900 text-white px-4 py-3 rounded-xl shadow-lg border border-navy-800 max-w-sm"
          >
            <p className="text-xs font-semibold text-white">{toast.title}</p>
            {toast.detail && (
              <p className="text-[11px] text-slate-300 mt-0.5">{toast.detail}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
