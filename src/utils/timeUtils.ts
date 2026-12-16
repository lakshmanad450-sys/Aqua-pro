import {
  AttendanceStore,
  ComparisonPeriod,
  ComparisonRow,
  FeePayment,
  MEMBERSHIP_CYCLE_MONTHS,
  MONTHLY_COACHING_FEE,
  MembershipRenewal,
  SwimRecord,
  Swimmer,
} from '../types/swim';

/**
 * Parses swim timing strings with millisecond precision (up to 3 decimal places):
 * - "28.45" or "28.456" or "28.456s" -> 28.456
 * - "1:02.305" -> 62.305
 * - "15:42.850" -> 942.85
 * - "1:02:15.500" -> 3735.5
 */
export function parseSwimTime(raw: string): number | null {
  const cleaned = raw.trim().replace(/s$/i, '').replace(/\s+/g, '');
  if (!cleaned) return null;

  if (cleaned.includes(':')) {
    const parts = cleaned.split(':');
    if (parts.length === 2) {
      const mins = Number(parts[0]);
      const secs = Number(parts[1]);
      if (
        Number.isNaN(mins) ||
        Number.isNaN(secs) ||
        mins < 0 ||
        secs < 0 ||
        secs >= 60 ||
        !Number.isInteger(mins)
      ) {
        return null;
      }
      const total = mins * 60 + secs;
      return total > 0 ? Math.round(total * 1000) / 1000 : null;
    }
    if (parts.length === 3) {
      const hrs = Number(parts[0]);
      const mins = Number(parts[1]);
      const secs = Number(parts[2]);
      if (
        Number.isNaN(hrs) ||
        Number.isNaN(mins) ||
        Number.isNaN(secs) ||
        hrs < 0 ||
        mins < 0 ||
        mins >= 60 ||
        secs < 0 ||
        secs >= 60 ||
        !Number.isInteger(hrs) ||
        !Number.isInteger(mins)
      ) {
        return null;
      }
      const total = hrs * 3600 + mins * 60 + secs;
      return total > 0 ? Math.round(total * 1000) / 1000 : null;
    }
    return null;
  }

  const seconds = Number(cleaned);
  if (Number.isNaN(seconds) || seconds <= 0 || !Number.isFinite(seconds)) {
    return null;
  }
  return Math.round(seconds * 1000) / 1000;
}

/**
 * Formats seconds with millisecond precision:
 * - < 60s: "24.384s"
 * - >= 60s: "1:00.250"
 */
export function formatSwimTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--.---s';
  if (seconds < 60) {
    return `${seconds.toFixed(3)}s`;
  }
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const secsStr = secs.toFixed(3).padStart(6, '0');
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${secsStr}`;
  }
  return `${mins}:${secsStr}`;
}

/**
 * Formats seconds delta with 3 decimal places (seconds & milliseconds):
 * e.g. -0.472 -> "-0.472s", +0.520 -> "+0.520s"
 */
export function formatDeltaSeconds(delta: number): string {
  const rounded = Math.round(delta * 1000) / 1000;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(3)}s`;
}

/**
 * Human-readable breakdown of seconds and milliseconds:
 * - -0.472 -> "472 ms down"
 * - -2.515 -> "2s 515ms down"
 * - +0.340 -> "340 ms up"
 */
export function formatDeltaMsBreakdown(deltaSeconds: number): string {
  const totalMs = Math.round(Math.abs(deltaSeconds) * 1000);
  if (totalMs === 0) return '0 ms (No change)';
  const wholeSec = Math.floor(totalMs / 1000);
  const remMs = totalMs % 1000;
  const direction = deltaSeconds < 0 ? 'down' : 'up';

  if (wholeSec === 0) {
    return `${remMs} ms ${direction}`;
  }
  if (remMs === 0) {
    return `${wholeSec}s ${direction}`;
  }
  return `${wholeSec}s ${remMs}ms ${direction}`;
}

export function formatPct(pct: number): string {
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function toLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const shifted = new Date(y, m - 1 + deltaMonths, 1);
  return getMonthKey(shifted);
}

/**
 * Adds exact calendar months to an ISO date string (YYYY-MM-DD), clamping to month end if needed.
 * E.g. 2026-11-30 + 3 months -> 2027-02-28.
 */
export function addExactMonthsISO(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const targetMonthIndex = m - 1 + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(
    targetYear,
    normalizedMonth + 1,
    0
  ).getDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return toLocalDateISO(new Date(targetYear, normalizedMonth, clampedDay));
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  const fromMs = new Date(fy, fm - 1, fd, 12, 0, 0).getTime();
  const toMs = new Date(ty, tm - 1, td, 12, 0, 0).getTime();
  return Math.round((toMs - fromMs) / 86400000);
}

export interface SwimmerMembershipStatus {
  latestRenewal: MembershipRenewal | null;
  renewedDate: string;
  validUntilDate: string;
  daysRemaining: number;
  status: 'active' | 'due-soon' | 'expired';
  totalRenewals: number;
}

export function getSwimmerMembershipStatus(
  swimmer: Swimmer,
  renewals: MembershipRenewal[],
  todayISO: string = toLocalDateISO(new Date())
): SwimmerMembershipStatus {
  const swRenewals = renewals
    .filter((r) => r.swimmerId === swimmer.id)
    .sort((a, b) => b.validUntilDate.localeCompare(a.validUntilDate));

  const latest = swRenewals[0] ?? null;
  const renewedDate = latest?.renewedDate ?? swimmer.joiningDate ?? todayISO;
  const validUntilDate =
    latest?.validUntilDate ??
    addExactMonthsISO(renewedDate, MEMBERSHIP_CYCLE_MONTHS);
  const daysRemaining = daysBetweenISO(todayISO, validUntilDate);

  let status: 'active' | 'due-soon' | 'expired' = 'active';
  if (daysRemaining < 0) status = 'expired';
  else if (daysRemaining <= 10) status = 'due-soon';

  return {
    latestRenewal: latest,
    renewedDate,
    validUntilDate,
    daysRemaining,
    status,
    totalRenewals: swRenewals.length,
  };
}

export function daysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return toLocalDateISO(d);
}

export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getPeriodRanges(period: ComparisonPeriod) {
  if (period === 'daily') {
    const currentStart = daysAgoISO(0);
    const currentEnd = daysAgoISO(0);
    const prevStart = daysAgoISO(1);
    const prevEnd = daysAgoISO(1);
    return {
      currentStart,
      currentEnd,
      prevStart,
      prevEnd,
      label: 'Daily',
      currentLabel: `${formatShortDate(currentStart)} (Today)`,
      prevLabel: `${formatShortDate(prevStart)} (Yesterday)`,
    };
  }
  if (period === 'weekly') {
    const currentStart = daysAgoISO(6);
    const currentEnd = daysAgoISO(0);
    const prevStart = daysAgoISO(13);
    const prevEnd = daysAgoISO(7);
    return {
      currentStart,
      currentEnd,
      prevStart,
      prevEnd,
      label: 'Weekly',
      currentLabel: `${formatShortDate(currentStart)} – ${formatShortDate(currentEnd)}`,
      prevLabel: `${formatShortDate(prevStart)} – ${formatShortDate(prevEnd)}`,
    };
  }
  const currentStart = daysAgoISO(29);
  const currentEnd = daysAgoISO(0);
  const prevStart = daysAgoISO(59);
  const prevEnd = daysAgoISO(30);
  return {
    currentStart,
    currentEnd,
    prevStart,
    prevEnd,
    label: 'Monthly',
    currentLabel: `${formatShortDate(currentStart)} – ${formatShortDate(currentEnd)}`,
    prevLabel: `${formatShortDate(prevStart)} – ${formatShortDate(prevEnd)}`,
  };
}

export function normalizeDistance(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '50m';
  if (/^\d+$/.test(trimmed)) return `${trimmed}m`;
  return trimmed;
}

export function distanceSortValue(dist: string): number {
  const match = dist.match(/(\d+)/);
  return match ? Number(match[1]) : 99999;
}

export function buildComparisonMatrix(
  records: SwimRecord[],
  swimmers: Swimmer[],
  period: ComparisonPeriod
): ComparisonRow[] {
  const ranges = getPeriodRanges(period);
  const swimmerMap = new Map(swimmers.map((s) => [s.id, s]));

  const groups = new Map<string, SwimRecord[]>();
  for (const rec of records) {
    const key = `${rec.swimmerId}__${rec.stroke}__${rec.distance}`;
    const list = groups.get(key);
    if (list) list.push(rec);
    else groups.set(key, [rec]);
  }

  const rows: ComparisonRow[] = [];

  for (const [key, groupRecords] of groups.entries()) {
    const sample = groupRecords[0];
    const swimmer = swimmerMap.get(sample.swimmerId);
    const swimmerCode = swimmer?.code ?? 'Custom';
    const swimmerName = swimmer?.name ?? sample.swimmerName;
    const ageGroup = swimmer?.ageGroup ?? 'Group I';
    const squad = swimmer?.squad ?? 'Unassigned';

    let currentBestRec: SwimRecord | null = null;
    let prevBestRec: SwimRecord | null = null;
    let allTimePb = Infinity;

    for (const r of groupRecords) {
      if (r.timeSeconds < allTimePb) allTimePb = r.timeSeconds;

      if (r.date >= ranges.currentStart && r.date <= ranges.currentEnd) {
        if (!currentBestRec || r.timeSeconds < currentBestRec.timeSeconds) {
          currentBestRec = r;
        }
      } else if (r.date >= ranges.prevStart && r.date <= ranges.prevEnd) {
        if (!prevBestRec || r.timeSeconds < prevBestRec.timeSeconds) {
          prevBestRec = r;
        }
      }
    }

    // In Daily view, if no Today/Yesterday pair exists yet, compare the swimmer's latest two distinct days
    if (period === 'daily' && (!currentBestRec || !prevBestRec)) {
      const bestByDate = new Map<string, SwimRecord>();
      for (const r of groupRecords) {
        const existing = bestByDate.get(r.date);
        if (!existing || r.timeSeconds < existing.timeSeconds) {
          bestByDate.set(r.date, r);
        }
      }
      const sortedDates = Array.from(bestByDate.keys()).sort((a, b) =>
        b.localeCompare(a)
      );
      if (!currentBestRec && sortedDates.length >= 1) {
        currentBestRec = bestByDate.get(sortedDates[0]) ?? null;
      }
      if (!prevBestRec && currentBestRec) {
        const prevDate = sortedDates.find((d) => d < currentBestRec!.date);
        if (prevDate) {
          prevBestRec = bestByDate.get(prevDate) ?? null;
        }
      }
    }

    if (!currentBestRec && !prevBestRec) continue;

    let deltaSeconds: number | null = null;
    let deltaMs: number | null = null;
    let pctImprovement: number | null = null;
    let status: ComparisonRow['status'] = 'baseline';

    if (currentBestRec && prevBestRec) {
      deltaSeconds =
        Math.round((currentBestRec.timeSeconds - prevBestRec.timeSeconds) * 1000) /
        1000;
      deltaMs = Math.round(deltaSeconds * 1000);
      pctImprovement =
        ((prevBestRec.timeSeconds - currentBestRec.timeSeconds) /
          prevBestRec.timeSeconds) *
        100;

      // Performance strictly driven by seconds & milliseconds going down vs going up
      if (deltaMs < 0) {
        status = 'improved';
      } else if (deltaMs > 0) {
        status = 'declined';
      } else {
        status = 'steady';
      }
    }

    const isNewPb = Boolean(
      currentBestRec &&
        Math.abs(currentBestRec.timeSeconds - allTimePb) < 0.0005 &&
        groupRecords.length > 1
    );

    // Match swimmer's target timing for this stroke & distance
    const matchedTarget = swimmer?.targetTimings?.find(
      (t) =>
        t.stroke.toLowerCase() === sample.stroke.toLowerCase() &&
        t.distance.toLowerCase() === sample.distance.toLowerCase()
    );
    const targetSeconds = matchedTarget ? matchedTarget.targetSeconds : null;
    const referenceBest = currentBestRec ? currentBestRec.timeSeconds : allTimePb;
    const gapToTargetSeconds =
      targetSeconds !== null
        ? Math.round((referenceBest - targetSeconds) * 1000) / 1000
        : null;

    rows.push({
      key,
      swimmerId: sample.swimmerId,
      swimmerCode,
      swimmerName,
      ageGroup,
      squad,
      stroke: sample.stroke,
      distance: sample.distance,
      previousBest: prevBestRec ? prevBestRec.timeSeconds : null,
      previousDate: prevBestRec ? prevBestRec.date : null,
      previousRecordId: prevBestRec ? prevBestRec.id : null,
      currentBest: currentBestRec ? currentBestRec.timeSeconds : null,
      currentDate: currentBestRec ? currentBestRec.date : null,
      currentRecordId: currentBestRec ? currentBestRec.id : null,
      allTimePb,
      isNewPb,
      deltaSeconds,
      deltaMs,
      pctImprovement,
      targetSeconds,
      gapToTargetSeconds,
      status,
      totalSwims: groupRecords.length,
    });
  }

  return rows;
}

function escapeCSVCell(val: string | number) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateRecordsCSV(
  records: SwimRecord[],
  swimmers: Swimmer[]
): string {
  const swimmerMap = new Map(swimmers.map((s) => [s.id, s]));
  const headers = [
    'Date',
    'Swimmer Code',
    'Swimmer Name',
    'Age Group',
    'Squad',
    'Stroke',
    'Distance',
    'Formatted Timing',
    'Seconds (ms)',
    'Notes',
  ];

  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const lines = [headers.join(',')];

  for (const r of sorted) {
    const sw = swimmerMap.get(r.swimmerId);
    lines.push(
      [
        r.date,
        sw?.code ?? '',
        sw?.name ?? r.swimmerName,
        sw?.ageGroup ?? '',
        sw?.squad ?? '',
        r.stroke,
        r.distance,
        formatSwimTime(r.timeSeconds),
        r.timeSeconds.toFixed(3),
        r.notes ?? '',
      ]
        .map(escapeCSVCell)
        .join(',')
    );
  }

  return lines.join('\n');
}

export function generateFeesCSV(
  swimmers: Swimmer[],
  payments: FeePayment[],
  monthKey: string
): string {
  const monthPayments = new Map(
    payments.filter((p) => p.monthKey === monthKey).map((p) => [p.swimmerId, p])
  );

  const headers = [
    'Month',
    'Swimmer Code',
    'Swimmer Name',
    'Age Group',
    'Squad',
    'Monthly Fee (INR)',
    'Status',
    'Paid Date',
    'Payment Method',
    'Reference ID',
    'Receipt No',
    'Notes',
  ];

  const lines = [headers.join(',')];
  for (const sw of swimmers) {
    const pay = monthPayments.get(sw.id);
    lines.push(
      [
        monthKey,
        sw.code,
        sw.name,
        sw.ageGroup,
        sw.squad,
        pay ? pay.amount : MONTHLY_COACHING_FEE,
        pay ? 'Paid' : 'Pending (Due 1st-5th)',
        pay?.paidDate ?? '',
        pay?.method ?? '',
        pay?.referenceId ?? '',
        pay?.receiptNo ?? '',
        pay?.notes ?? '',
      ]
        .map(escapeCSVCell)
        .join(',')
    );
  }

  return lines.join('\n');
}

export function generateAttendanceCSV(
  swimmers: Swimmer[],
  attendance: AttendanceStore,
  monthKey: string
): string {
  const monthDates = Object.keys(attendance)
    .filter((d) => d.startsWith(monthKey))
    .sort();

  const headers = [
    'Swimmer Code',
    'Swimmer Name',
    'Age Group',
    'Squad',
    ...monthDates,
    'Present Days',
    'Total Tracked Days',
    'Attendance %',
  ];

  const lines = [headers.join(',')];
  for (const sw of swimmers) {
    let presentCount = 0;
    let trackedCount = 0;
    const cells = monthDates.map((d) => {
      const st = attendance[d]?.[sw.id];
      if (!st) return '-';
      trackedCount += 1;
      if (st === 'present' || st === 'late') presentCount += 1;
      return st.charAt(0).toUpperCase() + st.slice(1);
    });
    const pct =
      trackedCount > 0 ? `${Math.round((presentCount / trackedCount) * 100)}%` : '0%';
    lines.push(
      [
        sw.code,
        sw.name,
        sw.ageGroup,
        sw.squad,
        ...cells,
        presentCount,
        trackedCount,
        pct,
      ]
        .map(escapeCSVCell)
        .join(',')
    );
  }

  return lines.join('\n');
}

export function calculateAge(dob?: string): number | null {
  if (!dob) return null;
  const parts = dob.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 && age < 120 ? age : null;
}

export function formatLongDate(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getSwimmerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function compressImageFile(
  file: File,
  maxDim = 280
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, maxDim, maxDim);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function generateSwimmersCSV(swimmers: Swimmer[]): string {
  const headers = [
    'Code',
    'Swimmer Name',
    'Age Group',
    'Date of Birth',
    'Age',
    'Gender',
    'Blood Group',
    'Father Name',
    'Mother Name',
    'Phone',
    'Emergency Phone',
    'Squad',
    'Primary Stroke',
    'Target Timings',
    'School / Club',
    'Joining Date',
    'Address',
    'Medical Notes',
  ];

  const lines = [headers.join(',')];
  for (const sw of swimmers) {
    const targetsStr = (sw.targetTimings ?? [])
      .map((t) => `${t.distance} ${t.stroke}: ${formatSwimTime(t.targetSeconds)}`)
      .join(' | ');
    lines.push(
      [
        sw.code,
        sw.name,
        sw.ageGroup,
        sw.dateOfBirth,
        calculateAge(sw.dateOfBirth) ?? '',
        sw.gender ?? '',
        sw.bloodGroup,
        sw.fatherName,
        sw.motherName,
        sw.phone,
        sw.emergencyPhone ?? '',
        sw.squad,
        sw.primaryStroke,
        targetsStr,
        sw.schoolOrClub ?? '',
        sw.joiningDate ?? '',
        sw.address ?? '',
        sw.medicalNotes ?? '',
      ]
        .map(escapeCSVCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function generateMembershipsCSV(
  swimmers: Swimmer[],
  renewals: MembershipRenewal[]
): string {
  const todayISO = toLocalDateISO(new Date());
  const headers = [
    'Swimmer Code',
    'Swimmer Name',
    'Age Group',
    'Last Renewed Date',
    'Exact 3-Month Expiry Date',
    'Days Remaining',
    'Membership Status',
    'Last Renewal Fee (INR)',
    'Payment Method',
    'Receipt No',
  ];

  const lines = [headers.join(',')];
  for (const sw of swimmers) {
    const info = getSwimmerMembershipStatus(sw, renewals, todayISO);
    lines.push(
      [
        sw.code,
        sw.name,
        sw.ageGroup,
        info.renewedDate,
        info.validUntilDate,
        info.daysRemaining,
        info.status === 'active'
          ? 'Active'
          : info.status === 'due-soon'
            ? 'Due Soon'
            : 'Expired / Renewal Needed',
        info.latestRenewal?.amount ?? '',
        info.latestRenewal?.method ?? '',
        info.latestRenewal?.receiptNo ?? '',
      ]
        .map(escapeCSVCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export type SwimmerDivision = 'kids' | 'juniors' | 'men' | 'women';

export function getSwimmerDivision(swimmer: Swimmer): SwimmerDivision {
  const age = calculateAge(swimmer.dateOfBirth);
  if (
    (age !== null && age <= 10) ||
    swimmer.ageGroup === 'Group V' ||
    swimmer.ageGroup === 'Group VI'
  ) {
    return 'kids';
  }
  if (
    (age !== null && age <= 14) ||
    swimmer.ageGroup === 'Group III' ||
    swimmer.ageGroup === 'Group IV'
  ) {
    return 'juniors';
  }
  return swimmer.gender === 'Female' ? 'women' : 'men';
}

export function getDivisionLabel(division: SwimmerDivision): string {
  switch (division) {
    case 'kids':
      return 'Kids (≤10 yrs)';
    case 'juniors':
      return 'Juniors (11–14 yrs)';
    case 'men':
      return 'Men (15+ yrs)';
    case 'women':
      return 'Women (15+ yrs)';
  }
}

