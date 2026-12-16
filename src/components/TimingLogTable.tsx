import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Check, X } from 'lucide-react';
import { SwimRecord, Swimmer } from '../types/swim';
import { formatSwimTime, parseSwimTime } from '../utils/timeUtils';

interface TimingLogTableProps {
  records: SwimRecord[];
  swimmers: Swimmer[];
  onDeleteRecord: (id: string) => void;
  onUpdateRecord: (id: string, patch: Partial<SwimRecord>) => void;
  onOpenLogModal: () => void;
}

export function TimingLogTable({
  records,
  swimmers,
  onDeleteRecord,
  onUpdateRecord,
  onOpenLogModal,
}: TimingLogTableProps) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTimeStr, setEditTimeStr] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const swimmerMap = useMemo(
    () => new Map(swimmers.map((s) => [s.id, s])),
    [swimmers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...records]
      .filter((r) => {
        if (!q) return true;
        const sw = swimmerMap.get(r.swimmerId);
        return (
          (sw?.code ?? '').toLowerCase().includes(q) ||
          (sw?.name ?? r.swimmerName).toLowerCase().includes(q) ||
          (sw?.ageGroup ?? '').toLowerCase().includes(q) ||
          r.stroke.toLowerCase().includes(q) ||
          r.distance.toLowerCase().includes(q) ||
          r.date.includes(q) ||
          (r.notes ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [records, search, swimmerMap]);

  const startEdit = (rec: SwimRecord) => {
    setEditingId(rec.id);
    setEditTimeStr(formatSwimTime(rec.timeSeconds).replace(/s$/, ''));
    setEditDate(rec.date);
    setEditNotes(rec.notes ?? '');
    setEditError(null);
  };

  const commitEdit = (id: string) => {
    const parsed = parseSwimTime(editTimeStr);
    if (parsed === null) {
      setEditError('Invalid timing format');
      return;
    }
    onUpdateRecord(id, {
      timeSeconds: parsed,
      date: editDate,
      notes: editNotes.trim() || undefined,
    });
    setEditingId(null);
    setEditError(null);
  };

  return (
    <section
      aria-labelledby="timing-log-heading"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            id="timing-log-heading"
            className="text-lg font-bold text-navy-900 tracking-tight"
          >
            Complete Timing History
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Showing {filtered.length} of {records.length} recorded swims across all distances
          </p>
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
            placeholder="Filter by swimmer, stroke, date, notes..."
            aria-label="Search timing history"
            className="w-full sm:w-72 h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-aqua-500"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-14 px-6 text-center">
          <p className="text-sm font-semibold text-navy-900">No timing records found</p>
          <p className="text-xs text-slate-500 mt-1">
            Add individual swims or use Bulk Lane Entry to record a full training set.
          </p>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="mt-4 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold px-4 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Log Timing
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Date</th>
                <th className="py-3 px-4 whitespace-nowrap">Swimmer</th>
                <th className="py-3 px-4 whitespace-nowrap">Event</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Timing</th>
                <th className="py-3 px-4 whitespace-nowrap">Notes</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((rec) => {
                const sw = swimmerMap.get(rec.swimmerId);
                const isEditing = editingId === rec.id;

                return (
                  <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs tabular-nums text-slate-600">
                      {isEditing ? (
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="h-8 rounded-md border border-slate-300 px-2 text-xs font-mono"
                        />
                      ) : (
                        rec.date
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div>
                        <span className="font-mono text-xs font-semibold text-aqua-600 mr-2 tabular-nums">
                          {sw?.code ?? '—'}
                        </span>
                        <span className="font-semibold text-navy-900">
                          {sw?.name ?? rec.swimmerName}
                        </span>
                      </div>
                      {sw && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {sw.ageGroup} · {sw.squad}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-medium text-slate-800">{rec.distance}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600">{rec.stroke}</span>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-navy-900">
                      {isEditing ? (
                        <div className="inline-flex flex-col items-end">
                          <input
                            type="text"
                            value={editTimeStr}
                            onChange={(e) => {
                              setEditTimeStr(e.target.value);
                              setEditError(null);
                            }}
                            className="w-24 h-8 rounded-md border border-slate-300 px-2 text-xs font-mono text-right"
                          />
                          {editError && (
                            <span className="text-[10px] text-red-600 font-sans mt-0.5">
                              {editError}
                            </span>
                          )}
                        </div>
                      ) : (
                        formatSwimTime(rec.timeSeconds)
                      )}
                    </td>

                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Add coach note..."
                          className="w-full h-8 rounded-md border border-slate-300 px-2 text-xs"
                        />
                      ) : (
                        <span className="line-clamp-1">{rec.notes || '—'}</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => commitEdit(rec.id)}
                            aria-label="Save record changes"
                            className="p-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel edit"
                            className="p-1.5 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(rec)}
                            aria-label={`Edit timing for ${sw?.name ?? rec.swimmerName}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            aria-label={`Delete timing for ${sw?.name ?? rec.swimmerName}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
      )}
    </section>
  );
}
