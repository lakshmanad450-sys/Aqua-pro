import { useMemo, useState } from 'react';
import { Award, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { SwimRecord, Swimmer } from '../types/swim';
import { formatSwimTime, toLocalDateISO } from '../utils/timeUtils';

type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface RankingsReportsViewProps {
  swimmers: Swimmer[];
  records: SwimRecord[];
}

interface RankingRow {
  swimmer: Swimmer;
  rank: number;
  recordCount: number;
  averageSeconds: number;
  bestSeconds: number;
  improvementPct: number;
}

const medalSymbols = ['🥇', '🥈', '🥉', '🏅', '🏅'];

function startOfPeriod(period: ReportPeriod, now: Date): string {
  const date = new Date(now);
  if (period === 'daily') {
    return toLocalDateISO(date);
  }
  if (period === 'weekly') {
    const day = date.getDay();
    const diff = day === 0 ? 6 : day - 1;
    date.setDate(date.getDate() - diff);
    return toLocalDateISO(date);
  }
  if (period === 'monthly') {
    date.setDate(1);
    return toLocalDateISO(date);
  }
  date.setMonth(0, 1);
  return toLocalDateISO(date);
}

export function RankingsReportsView({
  swimmers,
  records,
}: RankingsReportsViewProps) {
  const [period, setPeriod] = useState<ReportPeriod>('monthly');

  const rankings = useMemo(() => {
    const today = new Date();
    const start = startOfPeriod(period, today);
    const periodRecords = records.filter((record) => record.date >= start);

    const rows: Omit<RankingRow, 'rank'>[] = swimmers.map((swimmer) => {
      const swimmerRecords = periodRecords
        .filter((record) => record.swimmerId === swimmer.id)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (swimmerRecords.length === 0) {
        return {
          swimmer,
          recordCount: 0,
          averageSeconds: 0,
          bestSeconds: 0,
          improvementPct: 0,
        };
      }

      const averageSeconds =
        swimmerRecords.reduce((sum, record) => sum + record.timeSeconds, 0) /
        swimmerRecords.length;
      const bestSeconds = Math.min(...swimmerRecords.map((record) => record.timeSeconds));
      const firstTime = swimmerRecords[0].timeSeconds;
      const latestTime = swimmerRecords[swimmerRecords.length - 1].timeSeconds;
      const improvementPct =
        firstTime > 0 ? ((firstTime - latestTime) / firstTime) * 100 : 0;

      return {
        swimmer,
        recordCount: swimmerRecords.length,
        averageSeconds,
        bestSeconds,
        improvementPct,
      };
    });

    return rows
      .filter((row) => row.recordCount > 0)
      .sort((a, b) => {
        if (b.improvementPct !== a.improvementPct) {
          return b.improvementPct - a.improvementPct;
        }
        return a.averageSeconds - b.averageSeconds;
      })
      .map((row, index) => ({ ...row, rank: index + 1 }));
  }, [period, records, swimmers]);

  const topFive = rankings.slice(0, 5);

  return (
    <section className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-aqua-700">
              Performance Reports
            </p>
            <h2 className="text-xl font-display font-bold text-navy-900 mt-1">
              Rankings and Progress
            </h2>
          </div>
          <div className="grid grid-cols-4 rounded-xl bg-slate-100 p-1">
            {(['daily', 'weekly', 'monthly', 'yearly'] as ReportPeriod[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setPeriod(value)}
                className={`px-3 py-2 rounded-lg text-xs font-bold capitalize ${
                  period === value
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {value === 'yearly' ? 'Yearly' : value}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {topFive.map((row) => (
          <article
            key={row.swimmer.id}
            className="bg-white border border-slate-200 rounded-2xl p-4 text-center"
          >
            <div className="text-4xl">{medalSymbols[row.rank - 1]}</div>
            <p className="mt-2 text-sm font-bold text-navy-900 truncate">
              {row.swimmer.name}
            </p>
            <p className="text-xs text-slate-500">{row.swimmer.code}</p>
            <p className="mt-2 text-xs font-semibold text-slate-700">
              {row.recordCount} records
            </p>
            <p className="mt-1 text-sm font-bold text-aqua-700">
              {row.improvementPct >= 0 ? '+' : ''}
              {row.improvementPct.toFixed(2)}%
            </p>
          </article>
        ))}
        {topFive.length === 0 && (
          <p className="col-span-full text-sm text-slate-500 text-center py-8">
            No performance records found for this period.
          </p>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500" />
          <h3 className="font-bold text-navy-900">Individual Rankings</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-3 text-left">Rank</th>
                <th className="px-5 py-3 text-left">Swimmer</th>
                <th className="px-5 py-3 text-right">Records</th>
                <th className="px-5 py-3 text-right">Average</th>
                <th className="px-5 py-3 text-right">Best</th>
                <th className="px-5 py-3 text-right">Improvement</th>
              </tr>
            </thead>
            <tbody>
              {rankings.map((row) => (
                <tr key={row.swimmer.id} className="border-t border-slate-100">
                  <td className="px-5 py-3 font-bold text-navy-900">
                    {row.rank <= 5 ? medalSymbols[row.rank - 1] : ''} #{row.rank}
                  </td>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-navy-900">{row.swimmer.name}</p>
                    <p className="text-xs text-slate-500">
                      {row.swimmer.code} · {row.swimmer.ageGroup}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-right font-mono">{row.recordCount}</td>
                  <td className="px-5 py-3 text-right font-mono">
                    {formatSwimTime(row.averageSeconds)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono">
                    {formatSwimTime(row.bestSeconds)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        row.improvementPct >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.improvementPct >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      {row.improvementPct >= 0 ? '+' : ''}
                      {row.improvementPct.toFixed(2)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex items-start gap-3">
        <Award className="w-5 h-5 text-sky-700 shrink-0" />
        <p className="text-sm text-sky-900">
          Rankings are calculated from first-to-latest timing improvement in the selected period.
          Medals: 🥇 first, 🥈 second, 🥉 third, 🏅 fourth and fifth.
        </p>
      </div>
    </section>
  );
}
