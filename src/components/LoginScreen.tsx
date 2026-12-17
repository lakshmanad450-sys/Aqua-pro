import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { PROFILE_THEMES, Swimmer } from '../types/swim';
import { parseExcelData, ExcelLoginCredential } from '../utils/excelData';

interface LoginScreenProps {
  swimmers: Swimmer[];
  coachPin: string;
  preselectedMode?: 'coach' | 'individual';
  preselectedSwimmerId?: string | null;
  onLoginCoach: () => void;
  onLoginIndividual: (swimmerId: string) => void;
  onSwimmersLoaded?: (swimmers: Swimmer[]) => void;
}

export function LoginScreen({
  swimmers,
  coachPin,
  preselectedMode = 'coach',
  preselectedSwimmerId = null,
  onLoginCoach,
  onLoginIndividual,
  onSwimmersLoaded,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'coach' | 'individual'>(preselectedMode);
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [selectedSwimmerId, setSelectedSwimmerId] = useState(
    preselectedSwimmerId && swimmers.some((s) => s.id === preselectedSwimmerId)
      ? preselectedSwimmerId
      : swimmers[0]?.id ?? ''
  );
  const [error, setError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [credentials, setCredentials] = useState<ExcelLoginCredential[]>([]);
  const [excelStatus, setExcelStatus] = useState('Loading credentials...');
  const [excelLoading, setExcelLoading] = useState(true);

  const selectedSwimmer = swimmers.find((s) => s.id === selectedSwimmerId);
  const heroTheme = PROFILE_THEMES[0];

  useEffect(() => {
    const loadDefaultWorkbook = async () => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}AquaPulse.xlsx`);
        if (!response.ok) {
          throw new Error('Workbook not found');
        }
        const buffer = await response.arrayBuffer();
        const data = parseExcelData(buffer, swimmers);
        setCredentials(data.credentials);
        onSwimmersLoaded?.(data.swimmers);
        setExcelStatus('Credentials loaded from AquaPulse.xlsx');
      } catch {
        setCredentials([]);
        setExcelStatus('Could upload AquaPulse.xlsx to sign in');
      } finally {
        setExcelLoading(false);
      }
    };
    void loadDefaultWorkbook();
  }, []);

  const handleWorkbookUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setExcelLoading(true);
    setError(null);
    try {
      const data = parseExcelData(await file.arrayBuffer(), swimmers);
      setCredentials(data.credentials);
      onSwimmersLoaded?.(data.swimmers);
      setExcelStatus(
        `Loaded ${data.swimmers.length} swimmers and ${data.credentials.length} login records`
      );
    } catch (uploadError) {
      setCredentials([]);
      setExcelStatus(
        uploadError instanceof Error ? uploadError.message : 'Could not read the Excel file'
      );
    } finally {
      setExcelLoading(false);
      event.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'coach') {
      const credential = credentials.find(
        (item) =>
          item.role === 'coach' &&
          item.username.toLowerCase() === username.trim().toLowerCase() &&
          item.password === pin.trim()
      );
      if (!credential) {
        setError('Incorrect coach credentials. Please try again.');
        return;
      }
      onLoginCoach();
      return;
    }

    if (!selectedSwimmer) {
      setError('Please select a swimmer.');
      return;
    }
    const credential = credentials.find(
      (item) =>
        item.role === 'individual' &&
        item.swimmerId === selectedSwimmer.id &&
        item.username.toLowerCase() === username.trim().toLowerCase() &&
        item.password === pin.trim()
    );
    if (!credential) {
      setError('Incorrect swimmer credentials. Please try again.');
      return;
    }
    onLoginIndividual(selectedSwimmer.id);
  };

  return (
    <div className="min-h-screen bg-aquatic-canvas flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Visual Brand Panel */}
        <div
          className={`md:col-span-5 relative min-h-[220px] md:min-h-[480px] bg-gradient-to-br ${heroTheme.fallbackGradient} text-white flex flex-col justify-between p-7 overflow-hidden`}
        >
          {!heroImgFailed && (
            <img
              src={heroTheme.imageUrl}
              alt="Olympic swimming lanes"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/65 to-navy-950/45"
            aria-hidden="true"
          />

          <div className="relative z-10">
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              AquaPulse <span className="text-aqua-400">Pro</span>
            </span>
            <p className="text-xs text-slate-200 mt-1">
              25-Swimmer Performance &amp; Coaching Suite
            </p>
          </div>

          <div className="relative z-10 space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold leading-snug text-white">
              Day, Weekly &amp; Monthly Millisecond Tracking
            </h1>
            <p className="text-xs text-slate-200 leading-relaxed">
              Sign in as Coach Admin to manage timings, automatic low-performance feedback, daily workouts, fees &amp; attendance—or sign in as an Individual Swimmer to edit your own profile.
            </p>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <div>
            <h2 className="text-xl font-bold text-navy-900 tracking-tight">
              Sign in to AquaPulse Pro
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Choose Coach Admin or Individual Swimmer Profile access
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="mt-5 grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('coach');
                setUsername('');
                setPin('');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === 'coach'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Coach Admin
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('individual');
                setUsername('');
                setPin('');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mode === 'individual'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              Individual Swimmer
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'individual' && (
              <div>
                <label
                  htmlFor="login-swimmer-select"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Select Swimmer
                </label>
                <select
                  id="login-swimmer-select"
                  value={selectedSwimmerId}
                  onChange={(e) => {
                    setSelectedSwimmerId(e.target.value);
                    setError(null);
                  }}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                >
                  {swimmers.map((sw) => (
                    <option key={sw.id} value={sw.id}>
                      {sw.code} {sw.name} ({sw.ageGroup})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Username
              </label>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(null);
                }}
                required
                autoComplete="username"
                placeholder="Enter Excel username"
                className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>

            <div>
              <label
                htmlFor="login-pin-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-pin-input"
                  type="password"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setError(null);
                  }}
                  required
                  autoComplete="current-password"
                  placeholder="Enter Excel password"
                  className="w-full h-11 pl-10 pr-3 rounded-lg border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-lg bg-aqua-500 hover:bg-aqua-400 text-navy-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              {mode === 'coach'
                ? 'Sign In to Coach Dashboard'
                : 'Open My Profile Only'}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-slate-200">
            <p className="text-[11px] text-slate-500 mb-2">{excelStatus}</p>
            <label className="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              Upload AquaPulse Excel
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleWorkbookUpload}
                className="hidden"
                disabled={excelLoading}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
