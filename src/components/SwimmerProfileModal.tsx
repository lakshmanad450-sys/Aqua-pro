import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Pencil,
  Phone,
  Plus,
  Printer,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  AGE_GROUPS,
  AgeGroup,
  AttendanceStore,
  BLOOD_GROUPS,
  BloodGroup,
  FeePayment,
  MONTHLY_COACHING_FEE,
  PROFILE_THEMES,
  ProfileThemeId,
  STANDARD_DISTANCES,
  STANDARD_STROKES,
  SwimRecord,
  Swimmer,
  TargetTiming,
  getProfileTheme,
} from '../types/swim';
import {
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
  normalizeDistance,
  parseSwimTime,
  toLocalDateISO,
} from '../utils/timeUtils';
import { SwimmerChatBox } from './SwimmerChatBox';

const SQUADS: Swimmer['squad'][] = [
  'Senior A',
  'Senior B',
  'Junior Performance',
  'Distance Group',
];

interface SwimmerProfileModalProps {
  mode: 'view' | 'edit' | 'create';
  swimmer?: Swimmer;
  nextCode?: string;
  records: SwimRecord[];
  feePayments: FeePayment[];
  attendance: AttendanceStore;
  onClose: () => void;
  onSaveNew: (swimmer: Omit<Swimmer, 'id'>) => void;
  onSaveUpdate: (id: string, patch: Partial<Swimmer>) => void;
  onInspectTrend?: (swimmerId: string, stroke: string, distance: string) => void;
  onOpenIndividualMode?: (swimmerId: string) => void;
  onNotify?: (
    type: 'success' | 'info' | 'error',
    title: string,
    detail?: string
  ) => void;
  chatUsername?: string;
  chatPassword?: string;
}

export function SwimmerProfileModal({
  mode: initialMode,
  swimmer,
  nextCode = '#26',
  records,
  feePayments,
  attendance,
  onClose,
  onSaveNew,
  onSaveUpdate,
  onInspectTrend,
  onOpenIndividualMode,
  onNotify,
  chatUsername,
  chatPassword,
}: SwimmerProfileModalProps) {
  const [mode, setMode] = useState<'view' | 'edit' | 'create'>(initialMode);
  const [coverImgFailed, setCoverImgFailed] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultPin = String(
    1000 + (Number(nextCode.replace(/\D/g, '')) || 26)
  );

  const [code, setCode] = useState(swimmer?.code ?? nextCode);
  const [name, setName] = useState(swimmer?.name ?? '');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(
    swimmer?.ageGroup ?? 'Group I'
  );
  const [squad, setSquad] = useState<Swimmer['squad']>(
    swimmer?.squad ?? 'Senior A'
  );
  const [primaryStroke, setPrimaryStroke] = useState(
    swimmer?.primaryStroke ?? 'Freestyle'
  );
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(
    swimmer?.photoUrl
  );
  const [profileTheme, setProfileTheme] = useState<ProfileThemeId>(
    swimmer?.profileTheme ?? 'olympic'
  );
  const [dateOfBirth, setDateOfBirth] = useState(
    swimmer?.dateOfBirth ?? '2014-01-15'
  );
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>(
    swimmer?.gender ?? 'Male'
  );
  const [fatherName, setFatherName] = useState(swimmer?.fatherName ?? '');
  const [motherName, setMotherName] = useState(swimmer?.motherName ?? '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(
    swimmer?.bloodGroup ?? 'O+'
  );
  const [phone, setPhone] = useState(swimmer?.phone ?? '');
  const [emergencyPhone, setEmergencyPhone] = useState(
    swimmer?.emergencyPhone ?? ''
  );
  const [schoolOrClub, setSchoolOrClub] = useState(
    swimmer?.schoolOrClub ?? ''
  );
  const [joiningDate, setJoiningDate] = useState(
    swimmer?.joiningDate ?? toLocalDateISO(new Date())
  );
  const [address, setAddress] = useState(swimmer?.address ?? '');
  const [medicalNotes, setMedicalNotes] = useState(
    swimmer?.medicalNotes ?? ''
  );
  const [accessPin, setAccessPin] = useState(swimmer?.accessPin ?? defaultPin);

  // Target Timing quick-add form state
  const [showAddTarget, setShowAddTarget] = useState(false);
  const [targetStroke, setTargetStroke] = useState(
    swimmer?.primaryStroke ?? 'Freestyle'
  );
  const [targetDistance, setTargetDistance] = useState('50m');
  const [targetTimeInput, setTargetTimeInput] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [targetError, setTargetError] = useState<string | null>(null);

  const activeTheme = getProfileTheme(profileTheme);
  const displayName = name.trim() || swimmer?.name || 'New Swimmer';
  const ageYears = calculateAge(dateOfBirth);
  const currentMonthKey = getMonthKey(new Date());

  const swimmerTargets = swimmer?.targetTimings ?? [];

  const pbByEvent = useMemo(() => {
    const map = new Map<
      string,
      { event: string; stroke: string; distance: string; best: number }
    >();
    if (!swimmer) return map;
    for (const r of records) {
      if (r.swimmerId !== swimmer.id) continue;
      const key = `${r.stroke.toLowerCase()}__${r.distance.toLowerCase()}`;
      const existing = map.get(key);
      if (!existing || r.timeSeconds < existing.best) {
        map.set(key, {
          event: `${r.distance} ${r.stroke}`,
          stroke: r.stroke,
          distance: r.distance,
          best: r.timeSeconds,
        });
      }
    }
    return map;
  }, [records, swimmer]);

  const swimmerPbs = useMemo(() => Array.from(pbByEvent.values()), [pbByEvent]);

  const currentMonthPayment = useMemo(() => {
    if (!swimmer) return undefined;
    return feePayments.find(
      (p) => p.swimmerId === swimmer.id && p.monthKey === currentMonthKey
    );
  }, [feePayments, swimmer, currentMonthKey]);

  const monthAttendanceStats = useMemo(() => {
    if (!swimmer) return null;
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
  }, [attendance, swimmer, currentMonthKey]);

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
      setPhotoUrl(compressed);
      if (mode === 'view' && swimmer) {
        onSaveUpdate(swimmer.id, { photoUrl: compressed });
      }
    } catch {
      setPhotoError('Could not process that photo. Try another image.');
    }
    e.target.value = '';
  };

  const handleQuickThemeChange = (themeId: ProfileThemeId) => {
    setProfileTheme(themeId);
    setCoverImgFailed(false);
    if (mode === 'view' && swimmer) {
      onSaveUpdate(swimmer.id, { profileTheme: themeId });
    }
  };

  const handleAddTargetTiming = (e: React.FormEvent) => {
    e.preventDefault();
    if (!swimmer) return;
    setTargetError(null);

    const parsed = parseSwimTime(targetTimeInput);
    if (parsed === null) {
      setTargetError('Enter valid timing (e.g. 24.000 or 1:00.500).');
      return;
    }

    const cleanDist = normalizeDistance(targetDistance);
    const cleanStroke = targetStroke.trim() || 'Freestyle';
    const nextTarget: TargetTiming = {
      id: `tgt-${swimmer.id}-${Date.now()}`,
      stroke: cleanStroke,
      distance: cleanDist,
      targetSeconds: parsed,
      label: targetLabel.trim() || undefined,
    };

    // Replace existing target for same stroke + distance if present
    const filtered = swimmerTargets.filter(
      (t) =>
        !(
          t.stroke.toLowerCase() === cleanStroke.toLowerCase() &&
          t.distance.toLowerCase() === cleanDist.toLowerCase()
        )
    );
    onSaveUpdate(swimmer.id, { targetTimings: [...filtered, nextTarget] });
    setTargetTimeInput('');
    setTargetLabel('');
    setShowAddTarget(false);
  };

  const handleRemoveTarget = (targetId: string) => {
    if (!swimmer) return;
    onSaveUpdate(swimmer.id, {
      targetTimings: swimmerTargets.filter((t) => t.id !== targetId),
    });
  };

  const handleCopyIndividualLink = async () => {
    if (!swimmer) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?swimmer=${encodeURIComponent(swimmer.id)}&mode=profile`;
    const msg = `AquaPulse Pro — Individual Profile Access for ${swimmer.name} (${swimmer.code})\nLink: ${shareUrl}\nProfile Access PIN: ${swimmer.accessPin}\n(Allows editing only your own profile details and viewing your target timings)`;
    try {
      await navigator.clipboard.writeText(msg);
      onNotify?.(
        'success',
        'Individual profile link copied',
        `PIN ${swimmer.accessPin} included for ${swimmer.name}`
      );
    } catch {
      onNotify?.('info', 'Profile access details ready', `PIN: ${swimmer.accessPin}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanPin =
      accessPin.replace(/\D/g, '').slice(0, 6) || defaultPin;

    const payload: Omit<Swimmer, 'id'> = {
      code: code.trim() || nextCode,
      name: name.trim(),
      ageGroup,
      squad,
      primaryStroke,
      photoUrl,
      profileTheme,
      dateOfBirth,
      gender,
      fatherName: fatherName.trim() || '—',
      motherName: motherName.trim() || '—',
      bloodGroup,
      phone: phone.trim() || '—',
      emergencyPhone: emergencyPhone.trim() || undefined,
      schoolOrClub: schoolOrClub.trim() || undefined,
      joiningDate: joiningDate || undefined,
      address: address.trim() || undefined,
      medicalNotes: medicalNotes.trim() || undefined,
      accessPin: cleanPin,
      targetTimings: swimmer?.targetTimings ?? [],
    };

    if (mode === 'create') {
      onSaveNew(payload);
      onClose();
    } else if (swimmer) {
      onSaveUpdate(swimmer.id, payload);
      setMode('view');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="swimmer-profile-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-navy-950/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ==================== HERO AQUATIC COVER BANNER ==================== */}
        <div
          className={`relative h-44 sm:h-52 shrink-0 overflow-hidden bg-gradient-to-br ${activeTheme.fallbackGradient}`}
        >
          {!coverImgFailed && (
            <img
              src={activeTheme.imageUrl}
              alt={`${activeTheme.label} swimming pool background`}
              referrerPolicy="no-referrer"
              onError={() => setCoverImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/35 to-navy-950/25"
            aria-hidden="true"
          />

          {/* Top Bar inside Cover */}
          <div className="relative z-10 px-5 pt-4 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-white/90 tracking-wide">
              {mode === 'create'
                ? 'New Swimmer Profile'
                : `${code} · ${ageGroup} · ${squad}`}
            </span>

            <div className="flex items-center gap-2">
              {mode === 'view' && swimmer && (
                <>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-8 px-3 rounded-lg bg-navy-950/60 hover:bg-navy-950/85 text-white border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className="h-8 px-3 rounded-lg bg-aqua-500 hover:bg-aqua-400 text-navy-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit Profile
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="h-8 w-8 rounded-lg bg-navy-950/60 hover:bg-navy-950/85 text-white border border-white/20 flex items-center justify-center backdrop-blur-xs cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Bottom Identity Overlay + Avatar */}
          <div className="absolute bottom-4 inset-x-5 z-10 flex items-end justify-between gap-4">
            <div className="flex items-end gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-3 border-white shadow-lg overflow-hidden bg-navy-900 flex items-center justify-center">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-2xl font-bold text-aqua-400">
                      {getSwimmerInitials(displayName)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload swimmer photo"
                  aria-label="Upload swimmer photo"
                  className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-lg bg-navy-900 hover:bg-aqua-500 text-white hover:text-navy-950 border-2 border-white shadow-md flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>

              <div className="min-w-0 pb-0.5">
                <h2
                  id="swimmer-profile-title"
                  className="font-display text-xl sm:text-2xl font-bold text-white truncate"
                >
                  {displayName}
                </h2>
                <p className="text-xs text-slate-200 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-aqua-300">{ageGroup}</span>
                  <span aria-hidden="true">·</span>
                  <span>{primaryStroke}</span>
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
                    Blood {bloodGroup}
                  </span>
                </p>
              </div>
            </div>

            {photoUrl && mode !== 'view' && (
              <button
                type="button"
                onClick={() => setPhotoUrl(undefined)}
                className="text-xs text-slate-200 hover:text-white underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                Remove photo
              </button>
            )}
          </div>
        </div>

        {/* Background Theme Quick Picker Strip */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0">
            <ImageIcon
              className="w-3.5 h-3.5 text-aqua-600"
              aria-hidden="true"
            />
            Profile Background
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {PROFILE_THEMES.map((theme) => {
              const selected = theme.id === profileTheme;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleQuickThemeChange(theme.id)}
                  title={theme.label}
                  className={`relative w-12 h-7 rounded-md overflow-hidden border-2 transition-all cursor-pointer shrink-0 bg-gradient-to-br ${theme.fallbackGradient} ${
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

        {/* ==================== BODY CONTENT ==================== */}
        <div className="flex-1 overflow-y-auto p-6">
          {mode === 'view' && swimmer ? (
            <div className="space-y-6">
              {/* Individual Profile-Only Access Control Bar */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-navy-900 text-aqua-400 flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-navy-900">
                      Individual Access (Profile Only) · PIN{' '}
                      <span className="font-mono text-aqua-600 tabular-nums">
                        {swimmer.accessPin}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Lets this swimmer edit only their own profile &amp; view their targets
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyIndividualLink}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-navy-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Link
                  </button>
                  {onOpenIndividualMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenIndividualMode(swimmer.id);
                        onClose();
                      }}
                      className="h-8 px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
                      Open Individual Mode
                    </button>
                  )}
                </div>
              </div>

              {/* Coaching Status Summary Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                  <p className="text-xs font-medium text-slate-500">
                    {formatMonthLabel(currentMonthKey)} Fee
                  </p>
                  <p
                    className={`text-sm font-bold mt-1 ${
                      currentMonthPayment
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {currentMonthPayment
                      ? `Paid · ${formatINR(currentMonthPayment.amount)} (${currentMonthPayment.method})`
                      : `Pending · ${formatINR(MONTHLY_COACHING_FEE)} (Due 1st–5th)`}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                  <p className="text-xs font-medium text-slate-500">
                    Monthly Attendance
                  </p>
                  <p className="text-sm font-bold font-mono tabular-nums text-navy-900 mt-1">
                    {monthAttendanceStats
                      ? `${monthAttendanceStats.pct}% (${monthAttendanceStats.attended}/${monthAttendanceStats.total} days)`
                      : 'No attendance yet'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                  <p className="text-xs font-medium text-slate-500">
                    Primary Contact
                  </p>
                  <p className="text-sm font-bold font-mono tabular-nums text-navy-900 mt-1 flex items-center gap-1.5">
                    <Phone
                      className="w-3.5 h-3.5 text-aqua-600"
                      aria-hidden="true"
                    />
                    {swimmer.phone || '—'}
                  </p>
                </div>
              </div>

              {/* TARGET TIMINGS SECTION */}
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-navy-900 inline-flex items-center gap-1.5">
                    <Target
                      className="w-4 h-4 text-aqua-600"
                      aria-hidden="true"
                    />
                    Target Timings ({swimmerTargets.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddTarget((prev) => !prev)}
                    className="h-7 px-2.5 rounded-md bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
                    Add Target
                  </button>
                </div>

                {showAddTarget && (
                  <form
                    onSubmit={handleAddTargetTiming}
                    className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Stroke
                      </label>
                      <select
                        value={targetStroke}
                        onChange={(e) => setTargetStroke(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                      >
                        {STANDARD_STROKES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Distance
                      </label>
                      <select
                        value={targetDistance}
                        onChange={(e) => setTargetDistance(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                      >
                        {STANDARD_DISTANCES.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Target (sec.ms)
                      </label>
                      <input
                        type="text"
                        value={targetTimeInput}
                        onChange={(e) => {
                          setTargetTimeInput(e.target.value);
                          setTargetError(null);
                        }}
                        required
                        placeholder="24.000 or 1:00.500"
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Goal Label
                      </label>
                      <input
                        type="text"
                        value={targetLabel}
                        onChange={(e) => setTargetLabel(e.target.value)}
                        placeholder="State Cut"
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="w-full h-9 rounded-lg bg-aqua-600 hover:bg-aqua-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Save Target
                      </button>
                    </div>
                    {targetError && (
                      <p className="sm:col-span-12 text-xs text-red-700 font-medium">
                        {targetError}
                      </p>
                    )}
                  </form>
                )}

                {swimmerTargets.length === 0 ? (
                  <p className="text-xs text-slate-500 mt-3">
                    No target timings set yet. Click &ldquo;Add Target&rdquo; to set a seconds/ms goal for any event.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {swimmerTargets.map((tgt) => {
                      const pbKey = `${tgt.stroke.toLowerCase()}__${tgt.distance.toLowerCase()}`;
                      const pbEntry = pbByEvent.get(pbKey);
                      const gap = pbEntry
                        ? Math.round(
                            (pbEntry.best - tgt.targetSeconds) * 1000
                          ) / 1000
                        : null;
                      const achieved = gap !== null && gap <= 0;

                      return (
                        <div
                          key={tgt.id}
                          className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-navy-900">
                              {tgt.distance} {tgt.stroke}
                              {tgt.label && (
                                <span className="font-normal text-slate-500 ml-1.5">
                                  · {tgt.label}
                                </span>
                              )}
                            </p>
                            <div className="flex items-baseline gap-2.5 mt-1">
                              <span className="font-mono text-sm font-bold text-aqua-600 tabular-nums">
                                Target {formatSwimTime(tgt.targetSeconds)}
                              </span>
                              {pbEntry && (
                                <span className="font-mono text-xs text-slate-500 tabular-nums">
                                  PB {formatSwimTime(pbEntry.best)}
                                </span>
                              )}
                            </div>
                            {gap !== null ? (
                              <p
                                className={`text-[11px] font-mono font-semibold mt-1 tabular-nums ${
                                  achieved
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {achieved
                                  ? `Target Achieved (${formatDeltaSeconds(gap)} · ${formatDeltaMsBreakdown(gap)})`
                                  : `Need ${formatDeltaSeconds(-gap)} (${formatDeltaMsBreakdown(-gap)}) to reach target`}
                              </p>
                            ) : (
                              <p className="text-[11px] text-slate-400 mt-1">
                                No swim logged for this event yet
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveTarget(tgt.id)}
                            aria-label={`Delete target for ${tgt.distance} ${tgt.stroke}`}
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Personal & Family Profile Details */}
              <div>
                <h3 className="text-sm font-bold text-navy-900 pb-2 border-b border-slate-200">
                  Personal &amp; Family Profile
                </h3>
                <dl className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 text-sm">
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
                      Age Group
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
                    <dt className="text-xs font-medium text-slate-500">
                      Gender
                    </dt>
                    <dd className="font-semibold text-navy-900 mt-0.5">
                      {swimmer.gender || '—'}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      Phone Number
                    </dt>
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
                      Joining Date
                    </dt>
                    <dd className="font-semibold text-navy-900 mt-0.5 tabular-nums">
                      {formatLongDate(swimmer.joiningDate)}
                    </dd>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-1">
                    <dt className="text-xs font-medium text-slate-500">
                      School / Academy
                    </dt>
                    <dd className="font-semibold text-navy-900 mt-0.5">
                      {swimmer.schoolOrClub || '—'}
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium text-slate-500">
                      Residential Address
                    </dt>
                    <dd className="font-medium text-slate-800 mt-0.5">
                      {swimmer.address || '—'}
                    </dd>
                  </div>

                  {swimmer.medicalNotes && (
                    <div className="sm:col-span-2 lg:col-span-3">
                      <dt className="text-xs font-medium text-slate-500">
                        Medical Notes / Allergies
                      </dt>
                      <dd className="font-medium text-slate-800 mt-0.5">
                        {swimmer.medicalNotes}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <SwimmerChatBox
                swimmerId={swimmer.id}
                swimmerName={swimmer.name}
                sender="coach"
                username={chatUsername}
                password={chatPassword}
              />

              {/* Personal Bests Section */}
              <div>
                <h3 className="text-sm font-bold text-navy-900 pb-2 border-b border-slate-200">
                  Personal Bests ({swimmerPbs.length} Events)
                </h3>
                {swimmerPbs.length === 0 ? (
                  <p className="text-xs text-slate-500 mt-3">
                    No timed swims logged for this athlete yet.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {swimmerPbs.map((pb) => (
                      <button
                        key={pb.event}
                        type="button"
                        onClick={() => {
                          onInspectTrend?.(swimmer.id, pb.stroke, pb.distance);
                          onClose();
                        }}
                        className="text-left p-3 rounded-lg border border-slate-200 hover:border-aqua-500 bg-white transition-colors cursor-pointer"
                      >
                        <p className="text-xs text-slate-500">{pb.event}</p>
                        <p className="text-base font-bold font-mono tabular-nums text-navy-900 mt-0.5">
                          {formatSwimTime(pb.best)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ==================== EDIT / CREATE FORM ==================== */
            <form
              id="swimmer-profile-form"
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              <div>
                <h3 className="text-xs font-bold text-slate-500 pb-2 border-b border-slate-200">
                  Athlete Identity, Age Group &amp; Individual Access PIN
                </h3>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prof-code"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Lane Code
                    </label>
                    <input
                      id="prof-code"
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      required
                      className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label
                      htmlFor="prof-name"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Swimmer Full Name *
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="e.g. Aarav Sharma"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="prof-age-group"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Age Group *
                    </label>
                    <select
                      id="prof-age-group"
                      value={ageGroup}
                      onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                      className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    >
                      {AGE_GROUPS.map((grp) => (
                        <option key={grp} value={grp}>
                          {grp}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prof-pin"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Access PIN
                    </label>
                    <input
                      id="prof-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={accessPin}
                      onChange={(e) =>
                        setAccessPin(e.target.value.replace(/\D/g, ''))
                      }
                      required
                      placeholder="1001"
                      className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="prof-dob"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Date of Birth *
                    </label>
                    <input
                      id="prof-dob"
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      required
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="prof-gender"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Gender
                    </label>
                    <select
                      id="prof-gender"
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

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="prof-blood"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Blood Group *
                    </label>
                    <select
                      id="prof-blood"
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

                  <div className="sm:col-span-6">
                    <label
                      htmlFor="prof-squad"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Training Squad
                    </label>
                    <select
                      id="prof-squad"
                      value={squad}
                      onChange={(e) =>
                        setSquad(e.target.value as Swimmer['squad'])
                      }
                      className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    >
                      {SQUADS.map((sq) => (
                        <option key={sq} value={sq}>
                          {sq}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor="prof-stroke"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Primary Stroke
                    </label>
                    <select
                      id="prof-stroke"
                      value={primaryStroke}
                      onChange={(e) => setPrimaryStroke(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    >
                      {STANDARD_STROKES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Family & Contact Details */}
              <div>
                <h3 className="text-xs font-bold text-slate-500 pb-2 border-b border-slate-200">
                  Parents &amp; Contact Information
                </h3>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="prof-father"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Father&apos;s Name *
                    </label>
                    <input
                      id="prof-father"
                      type="text"
                      value={fatherName}
                      onChange={(e) => setFatherName(e.target.value)}
                      required
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-mother"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Mother&apos;s Name *
                    </label>
                    <input
                      id="prof-mother"
                      type="text"
                      value={motherName}
                      onChange={(e) => setMotherName(e.target.value)}
                      required
                      placeholder="e.g. Meera Sharma"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="prof-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      placeholder="+91 98450 11201"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-emergency"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Emergency Contact Phone
                    </label>
                    <input
                      id="prof-emergency"
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="+91 98450 11202"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                </div>
              </div>

              {/* Additional Details */}
              <div>
                <h3 className="text-xs font-bold text-slate-500 pb-2 border-b border-slate-200">
                  Academy, Address &amp; Medical Details
                </h3>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="prof-school"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      School / Academy
                    </label>
                    <input
                      id="prof-school"
                      type="text"
                      value={schoolOrClub}
                      onChange={(e) => setSchoolOrClub(e.target.value)}
                      placeholder="School or club name"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-join-date"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Joining Date
                    </label>
                    <input
                      id="prof-join-date"
                      type="date"
                      value={joiningDate}
                      onChange={(e) => setJoiningDate(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prof-address"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Residential Address
                    </label>
                    <input
                      id="prof-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street, area, city"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prof-medical"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Medical Notes / Allergies
                    </label>
                    <input
                      id="prof-medical"
                      type="text"
                      value={medicalNotes}
                      onChange={(e) => setMedicalNotes(e.target.value)}
                      placeholder="e.g. No allergies, wears prescription goggles"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                    />
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* ==================== FOOTER ==================== */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
          {mode === 'view' ? (
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  if (mode === 'edit' && swimmer) setMode('view');
                  else onClose();
                }}
                className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="swimmer-profile-form"
                className="h-9 px-5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check
                  className="w-3.5 h-3.5 text-aqua-400"
                  aria-hidden="true"
                />
                {mode === 'create' ? 'Create Swimmer Profile' : 'Save Profile'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
