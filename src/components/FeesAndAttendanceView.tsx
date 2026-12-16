import React, { useMemo, useState } from 'react';
import {
  Award,
  BellRing,
  CalendarCheck,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  IndianRupee,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  AGE_GROUPS,
  AgeGroup,
  AttendanceStatus,
  AttendanceStore,
  FeePayment,
  MONTHLY_COACHING_FEE,
  MembershipRenewal,
  PaymentMethod,
  Swimmer,
} from '../types/swim';
import {
  daysAgoISO,
  formatINR,
  formatMonthLabel,
  formatShortDate,
  generateAttendanceCSV,
  generateFeesCSV,
  getMonthKey,
  getSwimmerMembershipStatus,
  shiftMonthKey,
  toLocalDateISO,
} from '../utils/timeUtils';
import { MembershipRenewalPanel } from './MembershipRenewalPanel';

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Bank Transfer',
  'Card',
];

const ATTENDANCE_OPTIONS: {
  id: AttendanceStatus;
  label: string;
  short: string;
  activeClass: string;
}[] = [
  {
    id: 'present',
    label: 'Present',
    short: 'P',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    id: 'late',
    label: 'Late',
    short: 'L',
    activeClass: 'bg-amber-600 text-white border-amber-600',
  },
  {
    id: 'absent',
    label: 'Absent',
    short: 'A',
    activeClass: 'bg-red-600 text-white border-red-600',
  },
  {
    id: 'excused',
    label: 'Excused',
    short: 'E',
    activeClass: 'bg-slate-700 text-white border-slate-700',
  },
];

interface FeesAndAttendanceViewProps {
  swimmers: Swimmer[];
  feePayments: FeePayment[];
  membershipRenewals: MembershipRenewal[];
  attendance: AttendanceStore;
  initialSubTab?: 'fees' | 'membership' | 'attendance';
  onRecordPayment: (payment: Omit<FeePayment, 'id' | 'receiptNo'>) => void;
  onUndoPayment: (paymentId: string) => void;
  onRenewMembership: (
    renewal: Omit<MembershipRenewal, 'id' | 'receiptNo'>
  ) => void;
  onSetAttendance: (
    dateISO: string,
    swimmerId: string,
    status: AttendanceStatus
  ) => void;
  onMarkAllPresent: (dateISO: string, swimmerIds: string[]) => void;
  onNotify: (
    type: 'success' | 'info' | 'error',
    title: string,
    detail?: string
  ) => void;
}

export function FeesAndAttendanceView({
  swimmers,
  feePayments,
  membershipRenewals,
  attendance,
  initialSubTab = 'fees',
  onRecordPayment,
  onUndoPayment,
  onRenewMembership,
  onSetAttendance,
  onMarkAllPresent,
  onNotify,
}: FeesAndAttendanceViewProps) {
  const [subTab, setSubTab] = useState<'fees' | 'membership' | 'attendance'>(
    initialSubTab
  );
  const [monthKey, setMonthKey] = useState(() => getMonthKey(new Date()));
  const [ageGroupFilter, setAgeGroupFilter] = useState<'All' | AgeGroup>('All');
  const [feeStatusFilter, setFeeStatusFilter] = useState<
    'all' | 'pending' | 'paid'
  >('all');
  const [search, setSearch] = useState('');

  // Attendance state
  const [selectedDate, setSelectedDate] = useState(() =>
    toLocalDateISO(new Date())
  );

  // Payment process modal state
  const [payingSwimmer, setPayingSwimmer] = useState<Swimmer | null>(null);
  const [payAmount, setPayAmount] = useState(String(MONTHLY_COACHING_FEE));
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payDate, setPayDate] = useState(() => toLocalDateISO(new Date()));
  const [payRefId, setPayRefId] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Receipt viewer modal state
  const [activeReceipt, setActiveReceipt] = useState<{
    swimmer: Swimmer;
    payment: FeePayment;
  } | null>(null);

  const today = new Date();
  const todayDayOfMonth = today.getDate();
  const currentSystemMonthKey = getMonthKey(today);
  const isCurrentMonthSelected = monthKey === currentSystemMonthKey;
  const isWithinReminderWindow = todayDayOfMonth >= 1 && todayDayOfMonth <= 5;
  const monthLabel = formatMonthLabel(monthKey);
  const nextMonthLabel = formatMonthLabel(shiftMonthKey(currentSystemMonthKey, 1));

  // Filter swimmers by Age Group & Search
  const filteredSwimmers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return swimmers.filter((sw) => {
      if (ageGroupFilter !== 'All' && sw.ageGroup !== ageGroupFilter) return false;
      if (!q) return true;
      return (
        sw.code.toLowerCase().includes(q) ||
        sw.name.toLowerCase().includes(q) ||
        sw.ageGroup.toLowerCase().includes(q) ||
        sw.squad.toLowerCase().includes(q)
      );
    });
  }, [swimmers, ageGroupFilter, search]);

  // Fee lookup map for selected month
  const monthPaymentsBySwimmer = useMemo(() => {
    const map = new Map<string, FeePayment>();
    for (const p of feePayments) {
      if (p.monthKey === monthKey) {
        map.set(p.swimmerId, p);
      }
    }
    return map;
  }, [feePayments, monthKey]);

  // Fee KPIs across filtered swimmers (or all swimmers for reminder)
  const allPendingForMonth = useMemo(
    () => swimmers.filter((sw) => !monthPaymentsBySwimmer.has(sw.id)),
    [swimmers, monthPaymentsBySwimmer]
  );

  // 3-Month Membership renewal alert count (Expired or Due Soon <= 10 days)
  const membershipAlertCount = useMemo(() => {
    const todayISO = toLocalDateISO(new Date());
    let count = 0;
    for (const sw of swimmers) {
      const st = getSwimmerMembershipStatus(sw, membershipRenewals, todayISO);
      if (st.status === 'expired' || st.status === 'due-soon') {
        count += 1;
      }
    }
    return count;
  }, [swimmers, membershipRenewals]);

  const feeSummary = useMemo(() => {
    let paidCount = 0;
    let collectedAmount = 0;
    for (const sw of filteredSwimmers) {
      const p = monthPaymentsBySwimmer.get(sw.id);
      if (p) {
        paidCount += 1;
        collectedAmount += p.amount;
      }
    }
    const totalExpected = filteredSwimmers.length * MONTHLY_COACHING_FEE;
    const pendingCount = filteredSwimmers.length - paidCount;
    const pendingAmount = pendingCount * MONTHLY_COACHING_FEE;
    return {
      totalExpected,
      collectedAmount,
      pendingAmount,
      paidCount,
      pendingCount,
    };
  }, [filteredSwimmers, monthPaymentsBySwimmer]);

  const displayedFeeSwimmers = useMemo(() => {
    return filteredSwimmers.filter((sw) => {
      const isPaid = monthPaymentsBySwimmer.has(sw.id);
      if (feeStatusFilter === 'paid') return isPaid;
      if (feeStatusFilter === 'pending') return !isPaid;
      return true;
    });
  }, [filteredSwimmers, monthPaymentsBySwimmer, feeStatusFilter]);

  // Attendance calculations
  const attendanceMonthKey = selectedDate.slice(0, 7);
  const last7Dates = useMemo(() => {
    const dates: string[] = [];
    for (let i = 6; i >= 0; i--) {
      dates.push(daysAgoISO(i));
    }
    return dates;
  }, []);

  const dayAttendanceMap = attendance[selectedDate] ?? {};

  const attendanceSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let lateOrExcused = 0;
    for (const sw of filteredSwimmers) {
      const st = dayAttendanceMap[sw.id];
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'late' || st === 'excused') lateOrExcused += 1;
    }

    // Monthly average attendance across all tracked dates in attendanceMonthKey
    const monthDates = Object.keys(attendance).filter((d) =>
      d.startsWith(attendanceMonthKey)
    );
    let totalChecks = 0;
    let totalAttended = 0;
    for (const d of monthDates) {
      const map = attendance[d];
      for (const sw of filteredSwimmers) {
        const st = map?.[sw.id];
        if (!st) continue;
        totalChecks += 1;
        if (st === 'present' || st === 'late') totalAttended += 1;
      }
    }
    const monthAvgPct =
      totalChecks > 0 ? Math.round((totalAttended / totalChecks) * 100) : 0;

    return {
      present,
      absent,
      lateOrExcused,
      markedCount: present + absent + lateOrExcused,
      monthAvgPct,
      trackedDaysCount: monthDates.length,
    };
  }, [filteredSwimmers, dayAttendanceMap, attendance, attendanceMonthKey]);

  const swimmerMonthStats = useMemo(() => {
    const monthDates = Object.keys(attendance).filter((d) =>
      d.startsWith(attendanceMonthKey)
    );
    const map = new Map<string, { attended: number; total: number; pct: number }>();
    for (const sw of swimmers) {
      let attended = 0;
      let total = 0;
      for (const d of monthDates) {
        const st = attendance[d]?.[sw.id];
        if (!st) continue;
        total += 1;
        if (st === 'present' || st === 'late') attended += 1;
      }
      map.set(sw.id, {
        attended,
        total,
        pct: total > 0 ? Math.round((attended / total) * 100) : 0,
      });
    }
    return map;
  }, [swimmers, attendance, attendanceMonthKey]);

  const openPaymentModal = (sw: Swimmer) => {
    setPayingSwimmer(sw);
    setPayAmount(String(MONTHLY_COACHING_FEE));
    setPayMethod('UPI');
    setPayDate(toLocalDateISO(new Date()));
    setPayRefId('');
    setPayNotes('');
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingSwimmer) return;
    const numericAmount = Math.max(1, Number(payAmount) || MONTHLY_COACHING_FEE);
    onRecordPayment({
      swimmerId: payingSwimmer.id,
      monthKey,
      amount: numericAmount,
      paidDate: payDate,
      method: payMethod,
      referenceId: payRefId.trim() || undefined,
      notes: payNotes.trim() || undefined,
    });
    setPayingSwimmer(null);
  };

  const copyTextToClipboard = async (text: string, title: string, detail: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', title, detail);
    } catch {
      onNotify('info', title, 'Ready to paste into WhatsApp or SMS');
    }
  };

  const handleCopySingleReminder = (sw: Swimmer) => {
    const msg = `AquaPulse Pro Coaching Fee Reminder: Dear Parent of ${sw.name} (${sw.code}, ${sw.ageGroup}), the monthly coaching fee of ₹${MONTHLY_COACHING_FEE} for ${monthLabel} is due between the 1st and 5th of every month. Please share payment confirmation once completed. Thank you!`;
    void copyTextToClipboard(
      msg,
      'Reminder message copied',
      `Ready to send for ${sw.code} ${sw.name}`
    );
  };

  const handleCopyBulkReminders = () => {
    const pendingNames = allPendingForMonth
      .map((sw) => `${sw.code} ${sw.name} (${sw.ageGroup})`)
      .join('\n');
    const msg = `AquaPulse Pro — ${monthLabel} Coaching Fee Reminder (₹${MONTHLY_COACHING_FEE}/month, Due 1st–5th):\nPending Swimmers (${allPendingForMonth.length}):\n${pendingNames}\n\nKindly submit the ₹${MONTHLY_COACHING_FEE} monthly fee between the 1st and 5th of every month.`;
    void copyTextToClipboard(
      msg,
      'Bulk reminder list copied',
      `${allPendingForMonth.length} pending swimmers formatted for WhatsApp/SMS`
    );
  };

  const handleExportFees = () => {
    const csv = generateFeesCSV(filteredSwimmers, feePayments, monthKey);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aquapulse-fees-${monthKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('success', 'Fee ledger exported', `${monthLabel} CSV downloaded`);
  };

  const handleExportAttendance = () => {
    const csv = generateAttendanceCSV(
      filteredSwimmers,
      attendance,
      attendanceMonthKey
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aquapulse-attendance-${attendanceMonthKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(
      'success',
      'Attendance sheet exported',
      `${formatMonthLabel(attendanceMonthKey)} CSV downloaded`
    );
  };

  return (
    <div className="space-y-6">
      {/* Sub-Section Switcher & Shared Age Group Filter */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg self-start gap-0.5">
          <button
            type="button"
            onClick={() => setSubTab('fees')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'fees'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
            Monthly Fees (₹1,000)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('membership')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'membership'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            3-Month Membership
            {membershipAlertCount > 0 && (
              <span
                className={`ml-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
                  subTab === 'membership'
                    ? 'bg-amber-400 text-navy-950'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {membershipAlertCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'attendance'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Daily Attendance
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Age Group I-VI Filter */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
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

          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search #01 or swimmer..."
              aria-label="Search swimmers"
              className="w-48 h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
            />
          </div>
        </div>
      </section>

      {/* ==================== COACHING FEES TAB ==================== */}
      {subTab === 'fees' && (
        <>
          {/* 1st to 5th Monthly Payment Reminder Notice */}
          <section
            aria-label="Monthly fee reminder schedule"
            className={`rounded-xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
              allPendingForMonth.length === 0
                ? 'bg-emerald-50/70 border-emerald-200'
                : isCurrentMonthSelected && isWithinReminderWindow
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-amber-50/60 border-amber-200'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  allPendingForMonth.length === 0
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <BellRing className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-navy-900">
                  {allPendingForMonth.length === 0
                    ? `All ${swimmers.length} swimmers paid for ${monthLabel}`
                    : isCurrentMonthSelected && isWithinReminderWindow
                      ? `Active Fee Reminder Window (1st–5th ${monthLabel}) · ${allPendingForMonth.length} Pending`
                      : `Monthly Fee Reminder (Due 1st–5th Every Month) · ${allPendingForMonth.length} Pending for ${monthLabel}`}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Standard coaching fee is{' '}
                  <span className="font-mono font-semibold text-navy-900">
                    {formatINR(MONTHLY_COACHING_FEE)}/month
                  </span>
                  , collected between the{' '}
                  <span className="font-semibold text-navy-900">
                    1st and 5th of every month
                  </span>
                  . Next scheduled reminder window:{' '}
                  <span className="font-semibold text-navy-900">
                    1st–5th {nextMonthLabel}
                  </span>
                  .
                </p>
              </div>
            </div>

            {allPendingForMonth.length > 0 && (
              <button
                type="button"
                onClick={handleCopyBulkReminders}
                className="h-9 px-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer self-start md:self-center"
              >
                <Copy className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
                Copy Pending Reminders ({allPendingForMonth.length})
              </button>
            )}
          </section>

          {/* 4-Column Fee Summary KPIs */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <p className="text-xs font-medium text-slate-500">
                Expected ({monthLabel})
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-navy-900 mt-1.5">
                {formatINR(feeSummary.totalExpected)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {filteredSwimmers.length} swimmers × {formatINR(MONTHLY_COACHING_FEE)}
              </p>
            </div>

            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <p className="text-xs font-medium text-slate-500">Collected</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
                {formatINR(feeSummary.collectedAmount)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {feeSummary.paidCount} of {filteredSwimmers.length} swimmers paid
              </p>
            </div>

            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <p className="text-xs font-medium text-slate-500">Pending Dues</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1.5">
                {formatINR(feeSummary.pendingAmount)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {feeSummary.pendingCount}{' '}
                {feeSummary.pendingCount === 1 ? 'swimmer' : 'swimmers'} awaiting payment
              </p>
            </div>

            <div className="bg-navy-900 rounded-xl p-5 border border-navy-800 text-white">
              <p className="text-xs font-medium text-aqua-400">Collection Window</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1.5">
                1st – 5th
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Every month · {formatINR(MONTHLY_COACHING_FEE)} standard fee
              </p>
            </div>
          </section>

          {/* Fee Payment Ledger Table */}
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Month Switcher */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
                  aria-label="Previous month"
                  className="h-9 w-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <div className="min-w-[160px] text-center">
                  <h2 className="text-base font-bold text-navy-900">
                    {monthLabel}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
                  aria-label="Next month"
                  className="h-9 w-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'all', label: `All (${filteredSwimmers.length})` },
                      {
                        id: 'pending',
                        label: `Pending (${feeSummary.pendingCount})`,
                      },
                      { id: 'paid', label: `Paid (${feeSummary.paidCount})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFeeStatusFilter(item.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        feeStatusFilter === item.id
                          ? 'bg-white text-navy-900 shadow-xs'
                          : 'text-slate-600 hover:text-navy-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleExportFees}
                  className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download
                    className="w-3.5 h-3.5 text-emerald-600"
                    aria-hidden="true"
                  />
                  Export Fees CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">Swimmer</th>
                    <th className="py-3 px-4 whitespace-nowrap">Age Group</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      Monthly Fee
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      Payment Status
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      Receipt / Ref
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {displayedFeeSwimmers.map((sw) => {
                    const payment = monthPaymentsBySwimmer.get(sw.id);
                    return (
                      <tr
                        key={sw.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-xs font-semibold text-aqua-600 tabular-nums">
                              {sw.code}
                            </span>
                            <span className="font-semibold text-navy-900">
                              {sw.name}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {sw.squad}
                          </p>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-navy-800">
                          {sw.ageGroup}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-navy-900">
                          {formatINR(payment?.amount ?? MONTHLY_COACHING_FEE)}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          {payment ? (
                            <div>
                              <span className="text-xs font-bold text-emerald-700">
                                Paid · {payment.method}
                              </span>
                              <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                                {payment.paidDate}
                              </p>
                            </div>
                          ) : (
                            <div>
                              <span className="text-xs font-bold text-amber-700">
                                Pending · Due 1st–5th
                              </span>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {monthLabel} cycle
                              </p>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap font-mono text-xs tabular-nums text-slate-600">
                          {payment ? (
                            <div>
                              <div>{payment.receiptNo}</div>
                              {payment.referenceId && (
                                <div className="text-[11px] text-slate-400">
                                  Ref: {payment.referenceId}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {payment ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveReceipt({ swimmer: sw, payment })
                                }
                                className="h-8 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-navy-900 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Receipt
                                  className="w-3.5 h-3.5 text-aqua-600"
                                  aria-hidden="true"
                                />
                                Receipt
                              </button>
                              <button
                                type="button"
                                onClick={() => onUndoPayment(payment.id)}
                                title="Mark as pending"
                                aria-label={`Revert payment for ${sw.name}`}
                                className="h-8 px-2 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <RotateCcw
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openPaymentModal(sw)}
                                className="h-8 px-3 rounded-md bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check
                                  className="w-3.5 h-3.5 text-aqua-400"
                                  aria-hidden="true"
                                />
                                Collect ₹1,000
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopySingleReminder(sw)}
                                title="Copy parent fee reminder (1st–5th)"
                                aria-label={`Copy reminder for ${sw.name}`}
                                className="h-8 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <BellRing
                                  className="w-3.5 h-3.5 text-amber-600"
                                  aria-hidden="true"
                                />
                                Remind
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ==================== 3-MONTH MEMBERSHIP RENEWAL TAB ==================== */}
      {subTab === 'membership' && (
        <MembershipRenewalPanel
          swimmers={filteredSwimmers}
          allSwimmers={swimmers}
          membershipRenewals={membershipRenewals}
          onRenewMembership={onRenewMembership}
          onNotify={onNotify}
        />
      )}

      {/* ==================== DAILY ATTENDANCE TAB ==================== */}
      {subTab === 'attendance' && (
        <>
          {/* 4-Column Attendance KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <p className="text-xs font-medium text-slate-500">
                Present ({formatShortDate(selectedDate)})
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
                {attendanceSummary.present}
                <span className="text-sm font-medium text-slate-400 ml-1">
                  / {filteredSwimmers.length}
                </span>
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {filteredSwimmers.length > 0
                  ? `${Math.round((attendanceSummary.present / filteredSwimmers.length) * 100)}% full attendance`
                  : 'No swimmers in filter'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <p className="text-xs font-medium text-slate-500">Absent</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1.5">
                {attendanceSummary.absent}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Missed session on {formatShortDate(selectedDate)}
              </p>
            </div>

            <div className="bg-white rounded-xl p-5 border border-slate-200">
              <p className="text-xs font-medium text-slate-500">
                Late / Excused
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1.5">
                {attendanceSummary.lateOrExcused}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {filteredSwimmers.length - attendanceSummary.markedCount} unmarked
              </p>
            </div>

            <div className="bg-navy-900 rounded-xl p-5 border border-navy-800 text-white">
              <p className="text-xs font-medium text-aqua-400">
                {formatMonthLabel(attendanceMonthKey)} Avg
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1.5">
                {attendanceSummary.monthAvgPct}%
              </p>
              <p className="text-xs text-slate-300 mt-1 tabular-nums">
                Across {attendanceSummary.trackedDaysCount} tracked training{' '}
                {attendanceSummary.trackedDaysCount === 1 ? 'day' : 'days'}
              </p>
            </div>
          </section>

          {/* Daily Attendance Roll Table */}
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <h2 className="text-base font-bold text-navy-900">
                    Daily Training Roll
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click Present, Late, Absent, or Excused for each swimmer
                  </p>
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  aria-label="Select attendance date"
                  className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-mono tabular-nums bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onMarkAllPresent(
                      selectedDate,
                      filteredSwimmers.map((s) => s.id)
                    )
                  }
                  className="h-9 px-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <CheckCheck
                    className="w-3.5 h-3.5 text-aqua-400"
                    aria-hidden="true"
                  />
                  Mark All Present
                </button>

                <button
                  type="button"
                  onClick={handleExportAttendance}
                  className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download
                    className="w-3.5 h-3.5 text-emerald-600"
                    aria-hidden="true"
                  />
                  Export Attendance CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">Swimmer</th>
                    <th className="py-3 px-4 whitespace-nowrap">Age Group</th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      Status ({formatShortDate(selectedDate)})
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">Last 7 Days</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      Month %
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSwimmers.map((sw) => {
                    const currentStatus = dayAttendanceMap[sw.id];
                    const monthStats = swimmerMonthStats.get(sw.id);

                    return (
                      <tr
                        key={sw.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-xs font-semibold text-aqua-600 tabular-nums">
                              {sw.code}
                            </span>
                            <span className="font-semibold text-navy-900">
                              {sw.name}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {sw.squad}
                          </p>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-navy-800">
                          {sw.ageGroup}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {ATTENDANCE_OPTIONS.map((opt) => {
                              const isSelected = currentStatus === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    onSetAttendance(selectedDate, sw.id, opt.id)
                                  }
                                  className={`h-8 px-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                                    isSelected
                                      ? opt.activeClass
                                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-navy-900'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                            {last7Dates.map((d) => {
                              const st = attendance[d]?.[sw.id];
                              const letter =
                                st === 'present'
                                  ? 'P'
                                  : st === 'late'
                                    ? 'L'
                                    : st === 'absent'
                                      ? 'A'
                                      : st === 'excused'
                                        ? 'E'
                                        : '·';
                              const colorClass =
                                st === 'present'
                                  ? 'text-emerald-700 font-bold'
                                  : st === 'late'
                                    ? 'text-amber-700 font-bold'
                                    : st === 'absent'
                                      ? 'text-red-700 font-bold'
                                      : st === 'excused'
                                        ? 'text-slate-600 font-semibold'
                                        : 'text-slate-300';
                              return (
                                <span
                                  key={d}
                                  title={`${formatShortDate(d)}: ${st ?? 'Not marked'}`}
                                  className={`w-5 text-center ${colorClass}`}
                                >
                                  {letter}
                                </span>
                              );
                            })}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-mono text-xs font-bold tabular-nums text-navy-900">
                            {monthStats ? `${monthStats.pct}%` : '0%'}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {monthStats
                              ? `${monthStats.attended}/${monthStats.total} days`
                              : '0/0 days'}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ==================== RECORD PAYMENT MODAL ==================== */}
      {payingSwimmer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-[2px]"
          onClick={() => setPayingSwimmer(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div>
                <h2 id="payment-modal-title" className="text-base font-bold">
                  Collect Coaching Fee
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {payingSwimmer.code} {payingSwimmer.name} ·{' '}
                  {payingSwimmer.ageGroup} · {monthLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingSwimmer(null)}
                aria-label="Close payment modal"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="fee-amount"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Fee Amount (₹)
                  </label>
                  <input
                    id="fee-amount"
                    type="number"
                    min={1}
                    step={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    required
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="fee-date"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Payment Date
                  </label>
                  <input
                    id="fee-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    required
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Payment Method
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`h-9 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        payMethod === m
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="fee-ref"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  UPI / Transaction Reference (optional)
                </label>
                <input
                  id="fee-ref"
                  type="text"
                  value={payRefId}
                  onChange={(e) => setPayRefId(e.target.value)}
                  placeholder="e.g. UPI435209871234"
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>

              <div>
                <label
                  htmlFor="fee-notes"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Notes (optional)
                </label>
                <input
                  id="fee-notes"
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="e.g. Received via GPay during morning session"
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPayingSwimmer(null)}
                  className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Confirm {formatINR(Number(payAmount) || MONTHLY_COACHING_FEE)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== PRINTABLE RECEIPT MODAL ==================== */}
      {activeReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-[2px]"
          onClick={() => setActiveReceipt(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div>
                <h2 id="receipt-modal-title" className="text-base font-bold">
                  Coaching Fee Receipt
                </h2>
                <p className="text-xs text-aqua-400 font-mono mt-0.5">
                  {activeReceipt.payment.receiptNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                aria-label="Close receipt"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-baseline justify-between border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    AquaPulse Pro Coaching
                  </p>
                  <p className="text-base font-bold text-navy-900 mt-0.5">
                    {activeReceipt.swimmer.code} {activeReceipt.swimmer.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {activeReceipt.swimmer.ageGroup} ·{' '}
                    {activeReceipt.swimmer.squad}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-emerald-700">PAID</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-navy-900">
                    {formatINR(activeReceipt.payment.amount)}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
                <dt className="text-slate-500">Billing Month</dt>
                <dd className="text-right font-semibold text-navy-900">
                  {formatMonthLabel(activeReceipt.payment.monthKey)}
                </dd>

                <dt className="text-slate-500">Payment Date</dt>
                <dd className="text-right font-mono tabular-nums text-navy-900">
                  {activeReceipt.payment.paidDate}
                </dd>

                <dt className="text-slate-500">Payment Method</dt>
                <dd className="text-right font-semibold text-navy-900">
                  {activeReceipt.payment.method}
                </dd>

                {activeReceipt.payment.referenceId && (
                  <>
                    <dt className="text-slate-500">Reference ID</dt>
                    <dd className="text-right font-mono text-navy-900">
                      {activeReceipt.payment.referenceId}
                    </dd>
                  </>
                )}

                {activeReceipt.payment.notes && (
                  <>
                    <dt className="text-slate-500">Notes</dt>
                    <dd className="text-right text-slate-700">
                      {activeReceipt.payment.notes}
                    </dd>
                  </>
                )}
              </dl>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const p = activeReceipt.payment;
                    const s = activeReceipt.swimmer;
                    const txt = `AquaPulse Pro Fee Receipt\nReceipt: ${p.receiptNo}\nSwimmer: ${s.code} ${s.name} (${s.ageGroup})\nMonth: ${formatMonthLabel(p.monthKey)}\nAmount Paid: ${formatINR(p.amount)}\nMethod: ${p.method}${p.referenceId ? ` (Ref: ${p.referenceId})` : ''}\nDate: ${p.paidDate}`;
                    void copyTextToClipboard(
                      txt,
                      'Receipt copied',
                      `${p.receiptNo} copied to clipboard`
                    );
                  }}
                  className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Receipt
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-9 px-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
                  Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
