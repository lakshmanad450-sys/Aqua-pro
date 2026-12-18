import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CalendarDays,
  Camera,
  Bell,
  Check,
  Clock,
  Coffee,
  Image as ImageIcon,
  Lock,
  LogOut,
  Pencil,
  Target,
  Trash2,
  Waves,
} from 'lucide-react';
import {
  AttendanceStore,
  BLOOD_GROUPS,
  BloodGroup,
  ComparisonPeriod,
  FeePayment,
  MONTHLY_COACHING_FEE,
  MembershipRenewal,
  PROFILE_THEMES,
  ProfileThemeId,
  SwimRecord,
  Swimmer,
  WEEKLY_WORKOUT_SCHEDULE,
  getProfileTheme,
} from '../types/swim';
import {
  buildComparisonMatrix,
  calculateAge,
  compressImageFile,
  formatDeltaMsBreakdown,
  formatDeltaSeconds,
  formatINR,
  formatLongDate,
  formatMonthLabel,
  formatSwimTime,
  getMonthKey,
  getSwimmerInitials,
  getSwimmerMembershipStatus,
  parseSwimTime,
  toLocalDateISO,
} from '../utils/timeUtils';
import { loadStoredWorkouts } from './DailyWorkoutPanel';
import {
  getNotificationsForSwimmer,
  markSwimmerNotificationRead,
  SwimmerNotification,
} from '../utils/swimmerNotifications';
import { SwimmerChatBox } from './SwimmerChatBox';

interface IndividualProfilePortalProps {
  swimmer: Swimmer;
  records: SwimRecord[];
  feePayments: FeePayment[];
  membershipRenewals?: MembershipRenewal[];
  attendance: AttendanceStore;
  onUpdateOwnProfile: (id: string, patch: Partial<Swimmer>) => void;
  onLogOwnTiming: (payload: {
    stroke: string;
    distance: string;
    timeSeconds: number;
    date: string;
    notes?: string;
  }) => void;
  chatUsername?: string;
  chatPassword?: string;
  onExitToCoach: () => void;
}

export function IndividualProfilePortal({
  swimmer,
  records,
  feePayments,
  membershipRenewals = [],
  attendance,
  onUpdateOwnProfile,
  onLogOwnTiming,
  chatUsername,
  chatPassword,
  onExitToCoach,
}: IndividualProfilePortalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [progressPeriod, setProgressPeriod] =
    useState<ComparisonPeriod>('daily');
  const [coverImgFailed, setCoverImgFailed] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notifications, setNotifications] = useState<SwimmerNotification[]>(
    () => getNotificationsForSwimmer(swimmer.id)
  );
  const [showNotifications, setShowNotifications] = useState(false);
  const latestNotificationIdRef = useRef<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      const next = getNotificationsForSwimmer(swimmer.id);
      setNotifications(next);
      const latest = next[0];
      if (
        latest &&
        latest.id !== latestNotificationIdRef.current &&
        !latest.readBy.includes(swimmer.id) &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(latest.title, { body: latest.message });
      }
      if (latest) latestNotificationIdRef.current = latest.id;
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    if (
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      void Notification.requestPermission();
    }
    return () => window.clearInterval(timer);
  }, [swimmer.id]);

  // Editable personal profile fields (strictly scoped to this user's own profile!)
  const [name, setName] = useState(swimmer.name);
  const [dateOfBirth, setDateOfBirth] = useState(swimmer.dateOfBirth);
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>(
    swimmer.gender ?? 'Male'
  );
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(swimmer.bloodGroup);
  const [fatherName, setFatherName] = useState(swimmer.fatherName);
  const [motherName, setMotherName] = useState(swimmer.motherName);
  const [phone, setPhone] = useState(swimmer.phone);
  const [emergencyPhone, setEmergencyPhone] = useState(
    swimmer.emergencyPhone ?? ''
  );
  const [schoolOrClub, setSchoolOrClub] = useState(swimmer.schoolOrClub ?? '');
  const [address, setAddress] = useState(swimmer.address ?? '');
  const [medicalNotes, setMedicalNotes] = useState(swimmer.medicalNotes ?? '');

  const activeTheme = getProfileTheme(swimmer.profileTheme);
  const ageYears = calculateAge(swimmer.dateOfBirth);
  const currentMonthKey = getMonthKey(new Date());

  // Strictly scoped read-only stats for THIS swimmer only
  const ownRecords = useMemo(
    () => records.filter((r) => r.swimmerId === swimmer.id),
    [records, swimmer.id]
  );

  const ownComparisonRows = useMemo(
    () => buildComparisonMatrix(ownRecords, [swimmer], progressPeriod),
    [ownRecords, swimmer, progressPeriod]
  );

  const ownPbByEvent = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of ownRecords) {
      const k = `${r.stroke.toLowerCase()}__${r.distance.toLowerCase()}`;
      const existing = map.get(k);
      if (existing === undefined || r.timeSeconds < existing) {
        map.set(k, r.timeSeconds);
      }
    }
    return map;
  }, [ownRecords]);

  const ownPayment = useMemo(
    () =>
      feePayments.find(
        (p) => p.swimmerId === swimmer.id && p.monthKey === currentMonthKey
      ),
    [feePayments, swimmer.id, currentMonthKey]
  );

  const ownAttendance = useMemo(() => {
    const monthDates = Object.keys(attendance).filter((d) =>
      d.startsWith(currentMonthKey)
    );
    let attended = 0;
    let total = 0;
    for (const d of monthDates) {
      const st = attendance[d]?.[swimmer.id];
      if (!st) continue;
      total += 1;
      if (st === 'present' || st === 'late') attended += 1;
    }
    return {
      attended,
      total,
      pct: total > 0 ? Math.round((attended / total) * 100) : 0,
    };
  }, [attendance, swimmer.id, currentMonthKey]);

  const todayNow = useMemo(() => new Date(), []);
  const todayISO = toLocalDateISO(todayNow);
  const [ownTimingDate, setOwnTimingDate] = useState(todayISO);
  const [ownStroke, setOwnStroke] = useState(swimmer.primaryStroke);
  const [ownDistance, setOwnDistance] = useState('50m');
  const [ownTiming, setOwnTiming] = useState('');
  const [ownTimingNotes, setOwnTimingNotes] = useState('');
  const todayDayIndex = todayNow.getDay();
  const todayScheduleSlot = WEEKLY_WORKOUT_SCHEDULE[todayDayIndex];

  const ownMembership = useMemo(
    () => getSwimmerMembershipStatus(swimmer, membershipRenewals, todayISO),
    [swimmer, membershipRenewals, todayISO]
  );

  const todayDispatchedWorkout = useMemo(() => {
    const map = loadStoredWorkouts();
    return (
      map[`${todayISO}__day${todayDayIndex}__${swimmer.ageGroup}`] ??
      map[`${todayISO}__day${todayDayIndex}__All`] ??
      Object.values(map).find((w) => w.dateISO === todayISO) ??
      null
    );
  }, [todayISO, todayDayIndex, swimmer.ageGroup]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose a valid image file (JPG, PNG, or WebP).');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 280);
      onUpdateOwnProfile(swimmer.id, { photoUrl: compressed });
    } catch {
      setPhotoError('Could not process that photo.');
    }
    e.target.value = '';
  };

  const handleThemeSelect = (themeId: ProfileThemeId) => {
    setCoverImgFailed(false);
    onUpdateOwnProfile(swimmer.id, { profileTheme: themeId });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateOwnProfile(swimmer.id, {
      name: name.trim(),
      dateOfBirth,
      gender,
      bloodGroup,
      fatherName: fatherName.trim() || '—',
      motherName: motherName.trim() || '—',
      phone: phone.trim() || '—',
      emergencyPhone: emergencyPhone.trim() || undefined,
      schoolOrClub: schoolOrClub.trim() || undefined,
      address: address.trim() || undefined,
      medicalNotes: medicalNotes.trim() || undefined,
    });
    setIsEditing(false);
  };

  const handleSaveOwnTiming = (e: React.FormEvent) => {
    e.preventDefault();
    const timeSeconds = parseSwimTime(ownTiming);
    if (timeSeconds === null) return;
    onLogOwnTiming({
      stroke: ownStroke,
      distance: ownDistance,
      timeSeconds,
      date: ownTimingDate,
      notes: ownTimingNotes.trim() || undefined,
    });
    setOwnTiming('');
    setOwnTimingNotes('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-aquatic-canvas text-slate-900">
      {/* Locked 3-Zone Top Bar for Individual Access */}
      <header className="bg-navy-900 text-white border-b border-navy-800 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            AquaPulse <span className="text-aqua-400">Pro</span>
          </span>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
            <Lock className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
            <span>
              Individual Profile Access · {swimmer.code} {swimmer.name}
            </span>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNotifications((current) => !current)}
              className="relative h-9 w-9 rounded-lg bg-navy-800 hover:bg-navy-700 text-white border border-slate-700 inline-flex items-center justify-center cursor-pointer"
              aria-label="Workout notifications"
            >
              <Bell className="w-4 h-4" />
              {notifications.some(
                (notification) => !notification.readBy.includes(swimmer.id)
              ) && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-red-500 text-[10px] font-bold inline-flex items-center justify-center">
                  {
                    notifications.filter(
                      (notification) =>
                        !notification.readBy.includes(swimmer.id)
                    ).length
                  }
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-20 top-12 w-[min(340px,calc(100vw-2rem))] bg-white text-slate-900 border border-slate-200 rounded-2xl shadow-2xl p-3 z-50">
                <div className="flex items-center justify-between px-1 pb-2">
                  <p className="text-sm font-bold text-navy-900">
                    Workout Notifications
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      notifications.forEach((notification) =>
                        markSwimmerNotificationRead(notification.id, swimmer.id)
                      );
                      setNotifications(getNotificationsForSwimmer(swimmer.id));
                    }}
                    className="text-[11px] font-semibold text-sky-700"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 px-2 py-5 text-center">
                      No workout messages yet.
                    </p>
                  ) : (
                    notifications.slice(0, 20).map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => {
                          markSwimmerNotificationRead(notification.id, swimmer.id);
                          setNotifications(getNotificationsForSwimmer(swimmer.id));
                        }}
                        className={`w-full text-left rounded-xl border px-3 py-2.5 ${
                          notification.readBy.includes(swimmer.id)
                            ? 'border-slate-100 bg-slate-50'
                            : 'border-aqua-200 bg-aqua-50'
                        }`}
                      >
                        <p className="text-xs font-bold text-navy-900">
                          {notification.title}
                        </p>
                        <p className="text-xs text-slate-600 mt-1 whitespace-pre-wrap">
                          {notification.message}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onExitToCoach}
              className="h-9 px-3.5 rounded-lg bg-navy-800 hover:bg-red-700 text-white border border-slate-700 hover:border-red-600 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <SwimmerChatBox
          swimmerId={swimmer.id}
          swimmerName={swimmer.name}
          sender="swimmer"
          compact
          username={chatUsername}
          password={chatPassword}
        />
        {/* Hero Profile Card with Aquatic Background */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div
            className={`relative h-52 sm:h-60 overflow-hidden bg-gradient-to-br ${activeTheme.fallbackGradient}`}
          >
            {!coverImgFailed && (
              <img
                src={activeTheme.imageUrl}
                alt={`${activeTheme.label} background`}
                referrerPolicy="no-referrer"
                onError={() => setCoverImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div
              className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/35 to-navy-950/20"
              aria-hidden="true"
            />

            <div className="relative z-10 px-6 pt-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-white/90">
                {swimmer.code} · {swimmer.ageGroup} · {swimmer.squad}
              </span>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="h-9 px-3.5 rounded-lg bg-aqua-500 hover:bg-aqua-400 text-navy-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit My Profile
                </button>
              )}
            </div>

            <div className="absolute bottom-5 inset-x-6 z-10 flex items-end justify-between gap-4">
              <div className="flex items-end gap-4 min-w-0">
                <div className="relative shrink-0">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-3 border-white shadow-xl overflow-hidden bg-navy-900 flex items-center justify-center">
                    {swimmer.photoUrl ? (
                      <img
                        src={swimmer.photoUrl}
                        alt={swimmer.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-3xl font-bold text-aqua-400">
                        {getSwimmerInitials(swimmer.name)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload profile photo"
                    aria-label="Upload profile photo"
                    className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-lg bg-navy-900 hover:bg-aqua-500 text-white hover:text-navy-950 border-2 border-white shadow-md flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </div>

                <div className="min-w-0 pb-1">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                    {swimmer.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-200 mt-1 flex flex-wrap items-center gap-x-2">
                    <span className="font-semibold text-aqua-300">
                      {swimmer.ageGroup}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{swimmer.primaryStroke}</span>
                    {ageYears !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {ageYears} yrs
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-bold text-white">
                      Blood {swimmer.bloodGroup}
                    </span>
                  </p>
                </div>
              </div>

              {swimmer.photoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOwnProfile(swimmer.id, { photoUrl: undefined })
                  }
                  className="text-xs text-slate-200 hover:text-white underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Remove photo
                </button>
              )}
            </div>
          </div>

          {/* Aquatic Cover Background Chooser */}
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 overflow-x-auto">
            <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5 whitespace-nowrap">
              <ImageIcon
                className="w-3.5 h-3.5 text-aqua-600"
                aria-hidden="true"
              />
              Choose Profile Background
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {PROFILE_THEMES.map((theme) => {
                const selected = theme.id === swimmer.profileTheme;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleThemeSelect(theme.id)}
                    title={theme.label}
                    className={`w-14 h-8 rounded-md overflow-hidden border-2 transition-all cursor-pointer bg-gradient-to-br ${theme.fallbackGradient} ${
                      selected
                        ? 'border-aqua-500 ring-2 ring-aqua-500/30 scale-105'
                        : 'border-slate-300 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={theme.imageUrl}
                      alt={theme.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {photoError && (
            <div className="px-6 py-2 bg-red-50 border-b border-red-200 text-xs font-medium text-red-700">
              {photoError}
            </div>
          )}

          {/* Profile Details View OR Edit Form */}
          <div className="p-6">
            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Date of Birth *
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      required
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Blood Group *
                    </label>
                    <select
                      value={bloodGroup}
                      onChange={(e) =>
                        setBloodGroup(e.target.value as BloodGroup)
                      }
                      className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Gender
                    </label>
                    <select
                      value={gender}
                      onChange={(e) =>
                        setGender(
                          e.target.value as 'Male' | 'Female' | 'Other'
                        )
                      }
                      className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Father&apos;s Name *
                    </label>
                    <input
                      type="text"
                      value={fatherName}
                      onChange={(e) => setFatherName(e.target.value)}
                      required
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mother&apos;s Name *
                    </label>
                    <input
                      type="text"
                      value={motherName}
                      onChange={(e) => setMotherName(e.target.value)}
                      required
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Emergency Contact
                    </label>
                    <input
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      School / Academy
                    </label>
                    <input
                      type="text"
                      value={schoolOrClub}
                      onChange={(e) => setSchoolOrClub(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Residential Address
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Medical Notes / Allergies
                    </label>
                    <input
                      type="text"
                      value={medicalNotes}
                      onChange={(e) => setMedicalNotes(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check
                      className="w-3.5 h-3.5 text-aqua-400"
                      aria-hidden="true"
                    />
                    Save My Profile
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 text-sm">
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Date of Birth
                  </dt>
                  <dd className="font-semibold text-navy-900 mt-0.5 tabular-nums">
                    {formatLongDate(swimmer.dateOfBirth)}
                    {ageYears !== null && (
                      <span className="text-xs font-normal text-slate-500 ml-1.5">
                        ({ageYears} yrs)
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Age Group (Coach Assigned)
                  </dt>
                  <dd className="font-semibold text-navy-900 mt-0.5">
                    {swimmer.ageGroup} · {swimmer.squad}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Blood Group
                  </dt>
                  <dd className="font-mono font-bold text-red-700 mt-0.5">
                    {swimmer.bloodGroup}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Father&apos;s Name
                  </dt>
                  <dd className="font-semibold text-navy-900 mt-0.5">
                    {swimmer.fatherName || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Mother&apos;s Name
                  </dt>
                  <dd className="font-semibold text-navy-900 mt-0.5">
                    {swimmer.motherName || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Phone</dt>
                  <dd className="font-mono text-xs font-semibold text-navy-900 mt-0.5 tabular-nums">
                    {swimmer.phone || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Emergency Contact
                  </dt>
                  <dd className="font-mono text-xs font-semibold text-navy-900 mt-0.5 tabular-nums">
                    {swimmer.emergencyPhone || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    School / Academy
                  </dt>
                  <dd className="font-semibold text-navy-900 mt-0.5">
                    {swimmer.schoolOrClub || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Residential Address
                  </dt>
                  <dd className="font-medium text-slate-800 mt-0.5">
                    {swimmer.address || '—'}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5 text-aqua-600" />
            <div>
              <h2 className="text-base font-bold text-navy-900">
                Log My Daily Swimming Timing
              </h2>
              <p className="text-xs text-slate-500">
                Saved to my daily performance record and visible in reports.
              </p>
            </div>
          </div>
          <form
            onSubmit={handleSaveOwnTiming}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <label className="text-xs font-semibold text-slate-700">
              Date
              <input
                type="date"
                value={ownTimingDate}
                onChange={(event) => setOwnTimingDate(event.target.value)}
                required
                className="mt-1 w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Stroke
              <input
                type="text"
                value={ownStroke}
                onChange={(event) => setOwnStroke(event.target.value)}
                required
                className="mt-1 w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Distance
              <input
                type="text"
                value={ownDistance}
                onChange={(event) => setOwnDistance(event.target.value)}
                required
                placeholder="50m"
                className="mt-1 w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Timing
              <input
                type="text"
                value={ownTiming}
                onChange={(event) => setOwnTiming(event.target.value)}
                required
                placeholder="28.450 or 1:02.305"
                className="mt-1 w-full h-10 rounded-lg border border-slate-300 px-3 font-mono text-sm"
              />
            </label>
            <button
              type="submit"
              className="h-10 lg:mt-[18px] rounded-lg bg-aqua-500 hover:bg-aqua-400 text-navy-950 font-bold text-sm"
            >
              Save Timing
            </button>
            <label className="text-xs font-semibold text-slate-700 sm:col-span-2 lg:col-span-5">
              Notes
              <input
                type="text"
                value={ownTimingNotes}
                onChange={(event) => setOwnTimingNotes(event.target.value)}
                placeholder="Optional practice or event notes"
                className="mt-1 w-full h-10 rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
          </form>
        </section>

        {/* Read-Only Personal Coaching Summary: Target Timings, Weekly Sec/ms Progress, Fee & Attendance */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* My Target Timings */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-base font-bold text-navy-900 inline-flex items-center gap-1.5">
              <Target className="w-4 h-4 text-aqua-600" aria-hidden="true" />
              My Target Timings (Coach Goals)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Measured in seconds and milliseconds against your Personal Best
            </p>

            {(swimmer.targetTimings ?? []).length === 0 ? (
              <p className="text-xs text-slate-500 mt-4">
                Your coach has not set target timings for your events yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {(swimmer.targetTimings ?? []).map((tgt) => {
                  const key = `${tgt.stroke.toLowerCase()}__${tgt.distance.toLowerCase()}`;
                  const pb = ownPbByEvent.get(key);
                  const gap =
                    pb !== undefined
                      ? Math.round((pb - tgt.targetSeconds) * 1000) / 1000
                      : null;
                  const achieved = gap !== null && gap <= 0;

                  return (
                    <div
                      key={tgt.id}
                      className="p-3.5 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-bold text-navy-900">
                          {tgt.distance} {tgt.stroke}
                          {tgt.label && (
                            <span className="text-xs font-normal text-slate-500 ml-1.5">
                              · {tgt.label}
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-600 mt-0.5">
                          Target:{' '}
                          <span className="font-bold text-aqua-600">
                            {formatSwimTime(tgt.targetSeconds)}
                          </span>
                          {pb !== undefined && (
                            <span className="ml-2.5">
                              My PB:{' '}
                              <span className="font-bold text-navy-900">
                                {formatSwimTime(pb)}
                              </span>
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="text-xs font-mono font-bold tabular-nums">
                        {gap !== null ? (
                          <span
                            className={
                              achieved ? 'text-emerald-700' : 'text-amber-700'
                            }
                          >
                            {achieved
                              ? `Target Hit (${formatDeltaSeconds(gap)})`
                              : `${gap.toFixed(3)}s to go`}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-sans font-normal">
                            No swims yet
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* My Weekly Performance (Sec/ms) + Fee & Attendance Status */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-navy-900">
                  My Seconds &amp; ms Progress
                </h2>
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
                  {(['daily', 'weekly', 'monthly'] as ComparisonPeriod[]).map(
                    (p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setProgressPeriod(p)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                          progressPeriod === p
                            ? 'bg-white text-navy-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        {p === 'daily' ? 'Day' : p === 'weekly' ? 'Week' : 'Month'}
                      </button>
                    )
                  )}
                </div>
              </div>
              {ownComparisonRows.length === 0 ? (
                <p className="text-xs text-slate-500 mt-3">
                  No recent {progressPeriod} swims logged yet.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {ownComparisonRows.map((row) => (
                    <div
                      key={row.key}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-navy-900">
                          {row.distance} {row.stroke}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {row.currentBest !== null
                            ? formatSwimTime(row.currentBest)
                            : '—'}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        {row.deltaSeconds !== null ? (
                          row.status === 'improved' ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                              {formatDeltaSeconds(row.deltaSeconds)} (
                              {formatDeltaMsBreakdown(row.deltaSeconds)})
                            </span>
                          ) : row.status === 'declined' ? (
                            <span className="inline-flex items-center gap-1 font-bold text-red-700">
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                              {formatDeltaSeconds(row.deltaSeconds)} (
                              {formatDeltaMsBreakdown(row.deltaSeconds)})
                            </span>
                          ) : (
                            <span className="text-slate-500">0.000s</span>
                          )
                        ) : (
                          <span className="text-slate-400 font-sans">
                            Baseline
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">
                  {formatMonthLabel(currentMonthKey)} Coaching Fee
                </p>
                <p
                  className={`text-sm font-bold mt-1 ${
                    ownPayment ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {ownPayment
                    ? `Paid · ${formatINR(ownPayment.amount)}`
                    : `Due 1st–5th · ${formatINR(MONTHLY_COACHING_FEE)}`}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Monthly Attendance
                </p>
                <p className="text-sm font-bold font-mono tabular-nums text-navy-900 mt-1">
                  {ownAttendance.pct}% ({ownAttendance.attended}/
                  {ownAttendance.total})
                </p>
              </div>
              <div className="sm:col-span-2 bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 inline-flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-aqua-600" aria-hidden="true" />
                    3-Month Membership Validity
                  </p>
                  <p className="text-sm font-bold text-navy-900 mt-1">
                    Valid until{' '}
                    <span className="font-mono tabular-nums">
                      {formatLongDate(ownMembership.validUntilDate)}
                    </span>
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap ${
                    ownMembership.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : ownMembership.status === 'due-soon'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {ownMembership.status === 'active'
                    ? `Active (${ownMembership.daysRemaining}d left)`
                    : ownMembership.status === 'due-soon'
                      ? `Renew Soon (${ownMembership.daysRemaining}d)`
                      : `Expired (${Math.abs(ownMembership.daysRemaining)}d ago)`}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Today's Swimming Schedule & 3:00 PM Dispatched Workout */}
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 bg-navy-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold inline-flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-aqua-400" aria-hidden="true" />
                Today&apos;s Schedule · {todayScheduleSlot.dayName} ({todayScheduleSlot.shortCategory})
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {todayScheduleSlot.description}
              </p>
            </div>
            <span className="text-xs font-mono text-aqua-300 inline-flex items-center gap-1.5 shrink-0">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Auto-dispatched after 3:00 PM
            </span>
          </div>

          <div className="p-5">
            {todayScheduleSlot.isHoliday ? (
              <div className="flex items-center gap-3 text-sm text-slate-700">
                <Coffee className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-bold text-navy-900">Monday Pool Holiday &amp; Recovery Day</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rest, stretch, and hydrate for Tuesday&apos;s Short Distance workout.
                  </p>
                </div>
              </div>
            ) : todayDispatchedWorkout ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-navy-900">
                      {todayDispatchedWorkout.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {todayDispatchedWorkout.focusTag}
                      {todayDispatchedWorkout.strokePlan
                        ? ` · ${todayDispatchedWorkout.strokePlan}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="font-bold text-navy-900">
                      {todayDispatchedWorkout.totalMeters.toLocaleString()}m
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">
                      {todayDispatchedWorkout.durationMinutes} min
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {todayDispatchedWorkout.blocks.map((blk) => (
                    <div
                      key={blk.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-navy-900">
                          {blk.phase}
                        </span>
                        <span className="font-mono text-xs font-bold text-aqua-600 tabular-nums shrink-0">
                          {blk.meters}m
                        </span>
                      </div>
                      <ul className="space-y-1">
                        {blk.sets.map((s, idx) => (
                          <li
                            key={`${blk.id}-set-${idx}`}
                            className="text-[11px] text-slate-700 leading-snug"
                          >
                            <span className="font-semibold text-navy-900">
                              {s.description}
                            </span>{' '}
                            <span className="text-slate-500 font-mono">
                              ({s.interval} · {s.intensity})
                            </span>
                          </li>
                        ))}
                      </ul>
                      {blk.trickTip && (
                        <p className="text-[11px] text-aqua-700 font-medium pt-0.5">
                          Tip: {blk.trickTip}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-sm text-slate-600">
                <Waves className="w-5 h-5 text-aqua-600 shrink-0" aria-hidden="true" />
                <p className="text-xs leading-relaxed">
                  Today&apos;s unique AI workout ({todayScheduleSlot.category}) will automatically appear here once dispatched after{' '}
                  <span className="font-mono font-semibold text-navy-900">3:00 PM</span> from the Coach Workout Planner.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
