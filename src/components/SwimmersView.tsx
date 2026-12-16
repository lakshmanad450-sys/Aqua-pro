import { useMemo, useState } from 'react';
import {
  Download,
  LayoutGrid,
  List,
  Pencil,
  Phone,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  AGE_GROUPS,
  AgeGroup,
  AttendanceStore,
  FeePayment,
  SwimRecord,
  Swimmer,
  getProfileTheme,
} from '../types/swim';
import {
  calculateAge,
  formatLongDate,
  formatSwimTime,
  generateSwimmersCSV,
  getMonthKey,
  getSwimmerInitials,
  toLocalDateISO,
} from '../utils/timeUtils';
import { SwimmerProfileModal } from './SwimmerProfileModal';

const SQUADS: Swimmer['squad'][] = [
  'Senior A',
  'Senior B',
  'Junior Performance',
  'Distance Group',
];

interface SwimmersViewProps {
  swimmers: Swimmer[];
  records: SwimRecord[];
  feePayments: FeePayment[];
  attendance: AttendanceStore;
  onAddSwimmer: (swimmer: Omit<Swimmer, 'id'>) => void;
  onUpdateSwimmer: (id: string, patch: Partial<Swimmer>) => void;
  onDeleteSwimmer: (id: string) => void;
  onInspectSwimmerTrend: (
    swimmerId: string,
    stroke: string,
    distance: string
  ) => void;
  onOpenIndividualMode: (swimmerId: string) => void;
  onNotify: (
    type: 'success' | 'info' | 'error',
    title: string,
    detail?: string
  ) => void;
}

export function SwimmersView({
  swimmers,
  records,
  feePayments,
  attendance,
  onAddSwimmer,
  onUpdateSwimmer,
  onDeleteSwimmer,
  onInspectSwimmerTrend,
  onOpenIndividualMode,
  onNotify,
}: SwimmersViewProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [ageGroupFilter, setAgeGroupFilter] = useState<'All' | AgeGroup>('All');
  const [squadFilter, setSquadFilter] = useState<string>('All');

  const [modalState, setModalState] = useState<{
    mode: 'view' | 'edit' | 'create';
    swimmerId?: string;
  } | null>(null);

  const currentMonthKey = getMonthKey(new Date());

  const paidIdsThisMonth = useMemo(
    () =>
      new Set(
        feePayments
          .filter((p) => p.monthKey === currentMonthKey)
          .map((p) => p.swimmerId)
      ),
    [feePayments, currentMonthKey]
  );

  const statsBySwimmer = useMemo(() => {
    const map = new Map<
      string,
      {
        totalSwims: number;
        topPb?: { event: string; best: number };
      }
    >();

    for (const r of records) {
      let entry = map.get(r.swimmerId);
      if (!entry) {
        entry = { totalSwims: 0 };
        map.set(r.swimmerId, entry);
      }
      entry.totalSwims += 1;
      if (!entry.topPb || r.timeSeconds < entry.topPb.best) {
        entry.topPb = {
          event: `${r.distance} ${r.stroke}`,
          best: r.timeSeconds,
        };
      }
    }
    return map;
  }, [records]);

  const filteredSwimmers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return swimmers.filter((sw) => {
      if (ageGroupFilter !== 'All' && sw.ageGroup !== ageGroupFilter) return false;
      if (squadFilter !== 'All' && sw.squad !== squadFilter) return false;
      if (!q) return true;
      return (
        sw.code.toLowerCase().includes(q) ||
        sw.name.toLowerCase().includes(q) ||
        sw.ageGroup.toLowerCase().includes(q) ||
        sw.bloodGroup.toLowerCase().includes(q) ||
        sw.fatherName.toLowerCase().includes(q) ||
        sw.motherName.toLowerCase().includes(q) ||
        sw.phone.toLowerCase().includes(q) ||
        sw.primaryStroke.toLowerCase().includes(q)
      );
    });
  }, [swimmers, search, ageGroupFilter, squadFilter]);

  const activeSwimmer = useMemo(
    () =>
      modalState?.swimmerId
        ? swimmers.find((s) => s.id === modalState.swimmerId)
        : undefined,
    [modalState, swimmers]
  );

  const nextCode = `#${String(swimmers.length + 1).padStart(2, '0')}`;

  const handleExportProfiles = () => {
    const csv = generateSwimmersCSV(filteredSwimmers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aquapulse-swimmer-profiles-${toLocalDateISO(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(
      'success',
      'Swimmer profiles exported',
      `${filteredSwimmers.length} profiles downloaded as CSV`
    );
  };

  return (
    <div className="space-y-5">
      {/* Controls & Filters Header */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-navy-900 tracking-tight">
              Swimmer Profiles ({filteredSwimmers.length} of {swimmers.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any swimmer card to view full athlete profile, upload photo, or customize cover background.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Cards vs Table Switcher */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                Profile Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                Table
              </button>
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
                placeholder="Search name, blood, parent, phone..."
                aria-label="Search swimmer profiles"
                className="w-56 h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
              />
            </div>

            <button
              type="button"
              onClick={handleExportProfiles}
              className="h-9 px-3 rounded-lg bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download
                className="w-3.5 h-3.5 text-emerald-600"
                aria-hidden="true"
              />
              Export Profiles
            </button>

            <button
              type="button"
              onClick={() => setModalState({ mode: 'create' })}
              className="h-9 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold px-3.5 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <UserPlus
                className="w-3.5 h-3.5 text-aqua-400"
                aria-hidden="true"
              />
              Add Swimmer
            </button>
          </div>
        </div>

        {/* Age Group I–VI & Squad Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => setAgeGroupFilter('All')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                ageGroupFilter === 'All'
                  ? 'bg-navy-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              All Age Groups
            </button>
            {AGE_GROUPS.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setAgeGroupFilter(grp)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  ageGroupFilter === grp
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {grp}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-2 bg-slate-100 px-3 h-8 rounded-lg">
            <label
              htmlFor="roster-squad-filter"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Squad
            </label>
            <select
              id="roster-squad-filter"
              value={squadFilter}
              onChange={(e) => setSquadFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-navy-900 focus:outline-none cursor-pointer"
            >
              <option value="All">All Squads</option>
              {SQUADS.map((sq) => (
                <option key={sq} value={sq}>
                  {sq}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* ==================== PROFILE CARDS GALLERY ==================== */}
      {viewMode === 'cards' ? (
        filteredSwimmers.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-14 px-6 text-center">
            <p className="text-sm font-semibold text-navy-900">
              No swimmer profiles match your filter
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Clear your search or switch to All Age Groups to view the full 25-swimmer roster.
            </p>
          </div>
        ) : (
          <section
            aria-label="Swimmer profile cards"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
          >
            {filteredSwimmers.map((sw) => {
              const theme = getProfileTheme(sw.profileTheme);
              const age = calculateAge(sw.dateOfBirth);
              const isPaid = paidIdsThisMonth.has(sw.id);
              const stats = statsBySwimmer.get(sw.id);

              return (
                <article
                  key={sw.id}
                  onClick={() =>
                    setModalState({ mode: 'view', swimmerId: sw.id })
                  }
                  className="group bg-white rounded-xl border border-slate-200 hover:border-aqua-500 overflow-hidden transition-all cursor-pointer flex flex-col"
                >
                  {/* Nice Aquatic Cover Background */}
                  <div
                    className={`relative h-28 overflow-hidden bg-gradient-to-br ${theme.fallbackGradient}`}
                  >
                    <img
                      src={theme.imageUrl}
                      alt={`${theme.label} background`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/30 to-transparent"
                      aria-hidden="true"
                    />

                    {/* Top-right code & group label */}
                    <div className="absolute top-2.5 inset-x-3.5 flex items-center justify-between text-[11px] font-semibold text-white/95">
                      <span className="font-mono tabular-nums">{sw.code}</span>
                      <span>
                        {sw.ageGroup} · {sw.bloodGroup}
                      </span>
                    </div>

                    {/* Overlapping Avatar & Name */}
                    <div className="absolute bottom-3 inset-x-3.5 flex items-end gap-3">
                      <div className="w-14 h-14 rounded-xl border-2 border-white shadow-md overflow-hidden bg-navy-900 flex items-center justify-center shrink-0">
                        {sw.photoUrl ? (
                          <img
                            src={sw.photoUrl}
                            alt={sw.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-display text-base font-bold text-aqua-400">
                            {getSwimmerInitials(sw.name)}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 pb-0.5">
                        <h3 className="font-display text-base font-bold text-white truncate">
                          {sw.name}
                        </h3>
                        <p className="text-[11px] text-slate-200 truncate">
                          {sw.primaryStroke} · {sw.squad}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Clean Key Details Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
                      <div>
                        <dt className="text-slate-400 font-medium">
                          Date of Birth
                        </dt>
                        <dd className="font-semibold text-navy-900 mt-0.5 tabular-nums">
                          {formatLongDate(sw.dateOfBirth)}
                          {age !== null && (
                            <span className="text-slate-500 font-normal ml-1">
                              ({age}y)
                            </span>
                          )}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-slate-400 font-medium">
                          Blood Group
                        </dt>
                        <dd className="font-mono font-bold text-red-700 mt-0.5">
                          {sw.bloodGroup}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-slate-400 font-medium">
                          Father&apos;s Name
                        </dt>
                        <dd className="font-medium text-slate-800 mt-0.5 truncate">
                          {sw.fatherName || '—'}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-slate-400 font-medium">
                          Mother&apos;s Name
                        </dt>
                        <dd className="font-medium text-slate-800 mt-0.5 truncate">
                          {sw.motherName || '—'}
                        </dd>
                      </div>

                      <div className="col-span-2 flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700 tabular-nums">
                          <Phone
                            className="w-3.5 h-3.5 text-aqua-600"
                            aria-hidden="true"
                          />
                          {sw.phone || '—'}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            isPaid ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {isPaid ? 'Fee Paid' : 'Fee Pending'}
                        </span>
                      </div>
                    </dl>

                    {/* Footer Actions */}
                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 truncate">
                        {stats?.topPb ? (
                          <>
                            Best:{' '}
                            <span className="font-mono font-semibold text-navy-900 tabular-nums">
                              {formatSwimTime(stats.topPb.best)}
                            </span>
                          </>
                        ) : (
                          'No swims logged'
                        )}
                      </span>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({ mode: 'edit', swimmerId: sw.id })
                          }
                          className="h-7 px-2.5 rounded-md border border-slate-200 hover:border-slate-400 bg-white text-slate-700 hover:text-navy-900 font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSwimmer(sw.id)}
                          aria-label={`Remove ${sw.name}`}
                          className="h-7 w-7 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )
      ) : (
        /* ==================== TABLE VIEW ==================== */
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Swimmer</th>
                  <th className="py-3 px-4 whitespace-nowrap">Age Group</th>
                  <th className="py-3 px-4 whitespace-nowrap">DOB / Age</th>
                  <th className="py-3 px-4 whitespace-nowrap">Blood</th>
                  <th className="py-3 px-4 whitespace-nowrap">Parents</th>
                  <th className="py-3 px-4 whitespace-nowrap">Phone</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSwimmers.map((sw) => {
                  const age = calculateAge(sw.dateOfBirth);
                  return (
                    <tr
                      key={sw.id}
                      onClick={() =>
                        setModalState({ mode: 'view', swimmerId: sw.id })
                      }
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg overflow-hidden bg-navy-900 flex items-center justify-center shrink-0">
                            {sw.photoUrl ? (
                              <img
                                src={sw.photoUrl}
                                alt={sw.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-bold text-aqua-400">
                                {getSwimmerInitials(sw.name)}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-mono text-xs font-semibold text-aqua-600 tabular-nums">
                                {sw.code}
                              </span>
                              <span className="font-semibold text-navy-900">
                                {sw.name}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {sw.primaryStroke} · {sw.squad}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-navy-800">
                        {sw.ageGroup}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700 tabular-nums">
                        <div>{formatLongDate(sw.dateOfBirth)}</div>
                        {age !== null && (
                          <div className="text-[11px] text-slate-400">
                            {age} yrs
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap font-mono text-xs font-bold text-red-700">
                        {sw.bloodGroup}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700">
                        <div>F: {sw.fatherName || '—'}</div>
                        <div className="text-[11px] text-slate-500">
                          M: {sw.motherName || '—'}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-slate-700 tabular-nums">
                        {sw.phone || '—'}
                      </td>

                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setModalState({ mode: 'view', swimmerId: sw.id })
                            }
                            className="h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-navy-900 cursor-pointer"
                          >
                            Profile
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setModalState({ mode: 'edit', swimmerId: sw.id })
                            }
                            aria-label={`Edit ${sw.name}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-navy-900 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSwimmer(sw.id)}
                            aria-label={`Remove ${sw.name}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Swimmer Profile View / Edit / Create Modal */}
      {modalState && (
        <SwimmerProfileModal
          key={`${modalState.mode}-${modalState.swimmerId ?? 'new'}`}
          mode={modalState.mode}
          swimmer={activeSwimmer}
          nextCode={nextCode}
          records={records}
          feePayments={feePayments}
          attendance={attendance}
          onClose={() => setModalState(null)}
          onSaveNew={onAddSwimmer}
          onSaveUpdate={onUpdateSwimmer}
          onInspectTrend={onInspectSwimmerTrend}
          onOpenIndividualMode={onOpenIndividualMode}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
