export type StandardStroke =
  | 'Freestyle'
  | 'Backstroke'
  | 'Breaststroke'
  | 'Butterfly'
  | 'Individual Medley';

export const STANDARD_STROKES: StandardStroke[] = [
  'Freestyle',
  'Backstroke',
  'Breaststroke',
  'Butterfly',
  'Individual Medley',
];

export const STANDARD_DISTANCES = [
  '25m',
  '50m',
  '100m',
  '200m',
  '400m',
  '800m',
  '1500m',
] as const;

export type AgeGroup =
  | 'Group I'
  | 'Group II'
  | 'Group III'
  | 'Group IV'
  | 'Group V'
  | 'Group VI';

export const AGE_GROUPS: AgeGroup[] = [
  'Group I',
  'Group II',
  'Group III',
  'Group IV',
  'Group V',
  'Group VI',
];

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export const BLOOD_GROUPS: BloodGroup[] = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

export type ProfileThemeId =
  | 'olympic'
  | 'underwater'
  | 'dawn'
  | 'stadium'
  | 'waves'
  | 'night'
  | 'horizon'
  | 'crystal';

export interface ProfileTheme {
  id: ProfileThemeId;
  label: string;
  imageUrl: string;
  fallbackGradient: string;
}

export const WORKOUT_BANNER_IMAGE =
  '/src/assets/images/workout_pool_horizon_1797400148950.jpg';
export const MEMBERSHIP_BANNER_IMAGE =
  '/src/assets/images/pool_cover_crystal_lanes_1797400147477.jpg';

export const PROFILE_THEMES: ProfileTheme[] = [
  {
    id: 'horizon',
    label: 'Golden Horizon Pool',
    imageUrl: WORKOUT_BANNER_IMAGE,
    fallbackGradient: 'from-sky-800 via-cyan-700 to-navy-950',
  },
  {
    id: 'crystal',
    label: 'Crystal Lane Beams',
    imageUrl: MEMBERSHIP_BANNER_IMAGE,
    fallbackGradient: 'from-cyan-700 via-sky-700 to-navy-950',
  },
  {
    id: 'olympic',
    label: 'Olympic Daylight',
    imageUrl: '/src/assets/images/pool_cover_olympic_1797331328792.jpg',
    fallbackGradient: 'from-sky-700 via-cyan-600 to-navy-900',
  },
  {
    id: 'underwater',
    label: 'Sunlit Underwater',
    imageUrl: '/src/assets/images/pool_cover_underwater_1797331332074.jpg',
    fallbackGradient: 'from-blue-700 via-sky-600 to-indigo-950',
  },
  {
    id: 'dawn',
    label: 'Golden Dawn Lanes',
    imageUrl: '/src/assets/images/pool_cover_dawn_1797331331868.jpg',
    fallbackGradient: 'from-amber-700 via-teal-700 to-slate-900',
  },
  {
    id: 'stadium',
    label: 'Championship Arena',
    imageUrl: '/src/assets/images/pool_cover_stadium_1797331334209.jpg',
    fallbackGradient: 'from-slate-800 via-sky-800 to-navy-950',
  },
  {
    id: 'waves',
    label: 'Aqua Ripples',
    imageUrl: '/src/assets/images/pool_cover_waves_1797331331884.jpg',
    fallbackGradient: 'from-cyan-700 via-blue-700 to-navy-900',
  },
  {
    id: 'night',
    label: 'Twilight Pool',
    imageUrl: '/src/assets/images/pool_cover_night_1797331334609.jpg',
    fallbackGradient: 'from-navy-950 via-teal-900 to-slate-900',
  },
];

export function getProfileTheme(id?: ProfileThemeId): ProfileTheme {
  return PROFILE_THEMES.find((t) => t.id === id) ?? PROFILE_THEMES[0];
}

export const MONTHLY_COACHING_FEE = 1000; // ₹1,000 per month (Due 1st–5th)
export const QUARTERLY_MEMBERSHIP_FEE = 1500; // Separate 3-month membership renewal fee
export const MEMBERSHIP_CYCLE_MONTHS = 3; // Renewed every exactly 3 months

export interface WeeklyWorkoutSlot {
  dayIndex: number; // 0 = Sunday .. 6 = Saturday
  dayName: string;
  shortDay: string;
  category: string;
  shortCategory: string;
  description: string;
  isHoliday: boolean;
  defaultMetersHint: string;
}

export const WEEKLY_WORKOUT_SCHEDULE: WeeklyWorkoutSlot[] = [
  {
    dayIndex: 0,
    dayName: 'Sunday',
    shortDay: 'Sun',
    category: 'Timings & Long Distance',
    shortCategory: 'Timings · Long Dist',
    description:
      'Official race timings paired with long-distance aerobic volume (Freestyle & Main Stroke)',
    isHoliday: false,
    defaultMetersHint: '2400–3200m',
  },
  {
    dayIndex: 1,
    dayName: 'Monday',
    shortDay: 'Mon',
    category: 'Holiday (Rest Day)',
    shortCategory: 'Holiday',
    description:
      'Scheduled weekly pool holiday for full muscle recovery, mobility, and hydration',
    isHoliday: true,
    defaultMetersHint: 'Pool Holiday',
  },
  {
    dayIndex: 2,
    dayName: 'Tuesday',
    shortDay: 'Tue',
    category: 'Short Distance Workout',
    shortCategory: 'Short Distance',
    description:
      'Explosive 25m–100m sprint sets, dive breakouts, and fast turns (Freestyle & Main Stroke)',
    isHoliday: false,
    defaultMetersHint: '1600–2200m',
  },
  {
    dayIndex: 3,
    dayName: 'Wednesday',
    shortDay: 'Wed',
    category: 'Long Distance Workout',
    shortCategory: 'Long Distance',
    description:
      'Sustained 200m–800m aerobic threshold, negative splits, and conventional stroke efficiency',
    isHoliday: false,
    defaultMetersHint: '2800–3800m',
  },
  {
    dayIndex: 4,
    dayName: 'Thursday',
    shortDay: 'Thu',
    category: 'Timings Session',
    shortCategory: 'Timings',
    description:
      'Timed sprint & middle-distance benchmarks to log millisecond drops across strokes',
    isHoliday: false,
    defaultMetersHint: '1800–2400m',
  },
  {
    dayIndex: 5,
    dayName: 'Friday',
    shortDay: 'Fri',
    category: 'Short Distance Workout',
    shortCategory: 'Short Distance',
    description:
      'High-velocity short-distance repeats, underwater kicks, and finish-touch speed',
    isHoliday: false,
    defaultMetersHint: '1600–2200m',
  },
  {
    dayIndex: 6,
    dayName: 'Saturday',
    shortDay: 'Sat',
    category: 'Saturday Long Distance',
    shortCategory: 'Long Distance',
    description:
      'Extended Saturday long-distance endurance & pace control across Freestyle + Conventional strokes',
    isHoliday: false,
    defaultMetersHint: '3000–4000m',
  },
];

export const STROKE_PLAN_OPTIONS = [
  'Freestyle + Main Stroke (Conventional)',
  'Freestyle Conventional Focus',
  'Main Stroke: Backstroke + Freestyle',
  'Main Stroke: Breaststroke + Freestyle',
  'Main Stroke: Butterfly + Freestyle',
  'All 4 Conventional Strokes (IM)',
] as const;

export type ComparisonPeriod = 'daily' | 'weekly' | 'monthly';

export type ActiveTab =
  | 'performance'
  | 'trends'
  | 'logs'
  | 'swimmers'
  | 'fees-attendance'
  | 'ai-coach'
  | 'rankings-reports';

export interface TargetTiming {
  id: string;
  stroke: string;
  distance: string;
  targetSeconds: number; // Millisecond precision (e.g. 24.000)
  label?: string; // e.g. "State Qualifying"
}

export interface Swimmer {
  id: string;
  code: string; // e.g. "#01" .. "#25"
  name: string;
  ageGroup: AgeGroup;
  squad: 'Senior A' | 'Senior B' | 'Junior Performance' | 'Distance Group';
  primaryStroke: string;
  // Athlete Profile Details
  photoUrl?: string;
  profileTheme: ProfileThemeId;
  dateOfBirth: string; // YYYY-MM-DD
  gender?: 'Male' | 'Female' | 'Other';
  fatherName: string;
  motherName: string;
  bloodGroup: BloodGroup;
  phone: string;
  emergencyPhone?: string;
  address?: string;
  schoolOrClub?: string;
  joiningDate?: string;
  medicalNotes?: string;
  // Individual Access & Target Timings
  accessPin: string; // 4-digit PIN for Individual Profile-Only access
  targetTimings: TargetTiming[];
}

export interface SwimRecord {
  id: string;
  swimmerId: string;
  swimmerName: string; // fallback/display cache
  stroke: string;
  distance: string;
  timeSeconds: number; // Millisecond precision (e.g. 24.384)
  date: string; // YYYY-MM-DD
  notes?: string;
  createdAt: number;
}

export type PerformanceStatus = 'improved' | 'declined' | 'steady' | 'baseline';

export interface ComparisonRow {
  key: string;
  swimmerId: string;
  swimmerCode: string;
  swimmerName: string;
  ageGroup: AgeGroup;
  squad: string;
  stroke: string;
  distance: string;
  previousBest: number | null;
  previousDate: string | null;
  previousRecordId: string | null;
  currentBest: number | null;
  currentDate: string | null;
  currentRecordId: string | null;
  allTimePb: number;
  isNewPb: boolean;
  deltaSeconds: number | null; // current - previous (negative = seconds/ms going down = improvement)
  deltaMs: number | null; // Math.round(deltaSeconds * 1000)
  pctImprovement: number | null; // ((prev - curr) / prev) * 100
  targetSeconds: number | null;
  gapToTargetSeconds: number | null; // currentBest (or PB) - targetSeconds (<= 0 means target achieved)
  status: PerformanceStatus;
  totalSwims: number;
}

export type PaymentMethod = 'UPI' | 'Cash' | 'Bank Transfer' | 'Card';

export interface FeePayment {
  id: string;
  swimmerId: string;
  monthKey: string; // YYYY-MM
  amount: number; // Default ₹1,000
  paidDate: string; // YYYY-MM-DD
  method: PaymentMethod;
  referenceId?: string;
  receiptNo: string;
  notes?: string;
}

export interface MembershipRenewal {
  id: string;
  swimmerId: string;
  renewedDate: string; // YYYY-MM-DD
  validUntilDate: string; // YYYY-MM-DD (exact +3 calendar months)
  amount: number; // Separate from monthly coaching fee (default ₹1,500)
  method: PaymentMethod;
  referenceId?: string;
  receiptNo: string;
  notes?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

// Keyed by date (YYYY-MM-DD) -> swimmerId -> status
export type AttendanceStore = Record<string, Record<string, AttendanceStatus>>;

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

export interface AiSpeedTrick {
  title: string;
  detail: string;
  expectedGainMs: string;
}

export interface AiLowPerformanceAdvice {
  rowKey: string;
  snapshotSignature?: string;
  swimmerId: string;
  swimmerName: string;
  stroke: string;
  distance: string;
  diagnosis: string;
  bestAdvice: string;
  tricks: AiSpeedTrick[];
  fixDrill: {
    name: string;
    prescription: string;
    cue: string;
  };
  generatedAt: number;
}

export interface WorkoutSetItem {
  description: string;
  interval: string;
  intensity: string;
}

export interface WorkoutBlock {
  id: string;
  phase: string;
  meters: number;
  sets: WorkoutSetItem[];
  trickTip: string;
}

export interface DailyWorkout {
  dateISO: string; // YYYY-MM-DD
  dayName?: string;
  scheduleCategory?: string;
  strokePlan?: string;
  ageGroup: string;
  title: string;
  focusTag: string;
  totalMeters: number;
  durationMinutes: number;
  coachNote: string;
  dailyTricks: string[];
  blocks: WorkoutBlock[];
  generatedAt: number;
  autoSentAfter3PM?: boolean;
  sentAtISO?: string;
}

