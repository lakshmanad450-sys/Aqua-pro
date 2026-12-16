import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Printer,
  Receipt,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  MEMBERSHIP_BANNER_IMAGE,
  MEMBERSHIP_CYCLE_MONTHS,
  MembershipRenewal,
  PaymentMethod,
  QUARTERLY_MEMBERSHIP_FEE,
  Swimmer,
} from '../types/swim';
import {
  addExactMonthsISO,
  formatINR,
  formatLongDate,
  generateMembershipsCSV,
  getSwimmerMembershipStatus,
  toLocalDateISO,
} from '../utils/timeUtils';

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Bank Transfer',
  'Card',
];

interface MembershipRenewalPanelProps {
  swimmers: Swimmer[];
  allSwimmers: Swimmer[];
  membershipRenewals: MembershipRenewal[];
  onRenewMembership: (
    renewal: Omit<MembershipRenewal, 'id' | 'receiptNo'>
  ) => void;
  onNotify: (
    type: 'success' | 'info' | 'error',
    title: string,
    detail?: string
  ) => void;
}

export function MembershipRenewalPanel({
  swimmers,
  allSwimmers,
  membershipRenewals,
  onRenewMembership,
  onNotify,
}: MembershipRenewalPanelProps) {
  const todayISO = toLocalDateISO(new Date());
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'expired' | 'due-soon' | 'active'
  >('all');
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

  // Renewal modal state
  const [renewingSwimmer, setRenewingSwimmer] = useState<Swimmer | null>(null);
  const [renewDate, setRenewDate] = useState(todayISO);
  const [renewAmount, setRenewAmount] = useState(
    String(QUARTERLY_MEMBERSHIP_FEE)
  );
  const [renewMethod, setRenewMethod] = useState<PaymentMethod>('UPI');
  const [renewRefId, setRenewRefId] = useState('');
  const [renewNotes, setRenewNotes] = useState('');

  // Receipt modal state
  const [activeReceipt, setActiveReceipt] = useState<{
    swimmer: Swimmer;
    renewal: MembershipRenewal;
  } | null>(null);

  const rows = useMemo(() => {
    return swimmers
      .map((sw) => ({
        swimmer: sw,
        info: getSwimmerMembershipStatus(sw, membershipRenewals, todayISO),
      }))
      .sort((a, b) => a.info.daysRemaining - b.info.daysRemaining);
  }, [swimmers, membershipRenewals, todayISO]);

  const summary = useMemo(() => {
    let activeCount = 0;
    let dueSoonCount = 0;
    let expiredCount = 0;
    for (const r of rows) {
      if (r.info.status === 'active') activeCount += 1;
      else if (r.info.status === 'due-soon') dueSoonCount += 1;
      else expiredCount += 1;
    }
    const totalCollected = membershipRenewals.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    return { activeCount, dueSoonCount, expiredCount, totalCollected };
  }, [rows, membershipRenewals]);

  const displayedRows = useMemo(() => {
    if (statusFilter === 'all') return rows;
    return rows.filter((r) => r.info.status === statusFilter);
  }, [rows, statusFilter]);

  const openRenewModal = (sw: Swimmer) => {
    setRenewingSwimmer(sw);
    setRenewDate(todayISO);
    setRenewAmount(String(QUARTERLY_MEMBERSHIP_FEE));
    setRenewMethod('UPI');
    setRenewRefId('');
    setRenewNotes('3-Month Swimming Membership Renewal');
  };

  const previewValidUntil = addExactMonthsISO(
    renewDate || todayISO,
    MEMBERSHIP_CYCLE_MONTHS
  );

  const handleConfirmRenewal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewingSwimmer) return;
    const numericAmount = Number(renewAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

    onRenewMembership({
      swimmerId: renewingSwimmer.id,
      renewedDate: renewDate,
      validUntilDate: addExactMonthsISO(renewDate, MEMBERSHIP_CYCLE_MONTHS),
      amount: numericAmount,
      method: renewMethod,
      referenceId: renewRefId.trim() || undefined,
      notes: renewNotes.trim() || undefined,
    });
    setRenewingSwimmer(null);
  };

  const handleCopyReminder = async (
    sw: Swimmer,
    validUntilDate: string,
    daysRemaining: number
  ) => {
    const statusText =
      daysRemaining < 0
        ? `expired ${Math.abs(daysRemaining)} days ago on ${formatLongDate(validUntilDate)}`
        : `expires in ${daysRemaining} days on ${formatLongDate(validUntilDate)}`;
    const msg = `AquaPulse Pro — 3-Month Membership Renewal Reminder: Dear Parent of ${sw.name} (${sw.code}, ${sw.ageGroup}), the quarterly 3-month swimming membership (separate from the ₹1,000 monthly coaching fee) ${statusText}. Kindly renew for the next 3 months (${formatINR(QUARTERLY_MEMBERSHIP_FEE)}). Thank you!`;

    try {
      await navigator.clipboard.writeText(msg);
      onNotify(
        'success',
        '3-Month Membership reminder copied',
        `Ready to paste for ${sw.code} ${sw.name}`
      );
    } catch {
      onNotify('info', 'Reminder ready');
    }
  };

  const handleExportCSV = () => {
    const csv = generateMembershipsCSV(allSwimmers, membershipRenewals);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aquapulse-3month-memberships-${todayISO}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(
      'success',
      '3-Month Membership ledger exported',
      `${allSwimmers.length} swimmers included`
    );
  };

  return (
    <div className="space-y-5">
      {/* Crystal Underwater Lanes Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-cyan-800 via-sky-800 to-navy-950 text-white">
        {!bannerImgFailed && (
          <img
            src={MEMBERSHIP_BANNER_IMAGE}
            alt="Crystal underwater swimming pool lane lines"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-navy-950/92 via-navy-900/80 to-navy-950/60"
          aria-hidden="true"
        />
        <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-aqua-400 inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              Separate Quarterly Club Membership · Renewed Every Exactly 3 Months
            </p>
            <h2 className="font-display text-xl font-bold text-white mt-1">
              3-Month Membership Renewal Tracker
            </h2>
            <p className="text-xs text-slate-200 mt-1 max-w-xl">
              Tracked independently from the ₹1,000 Monthly Coaching Fee. Every renewal extends validity by exactly 3 calendar months with its own receipt series.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-9 px-3.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
          >
            <Download className="w-3.5 h-3.5 text-aqua-300" aria-hidden="true" />
            Export Membership CSV
          </button>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Active 3-Month Members</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {summary.activeCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">More than 10 days valid</p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-amber-200">
          <p className="text-xs font-medium text-amber-800">Due Soon (≤ 10 Days)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {summary.dueSoonCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Send renewal reminder</p>
        </div>

        <div className="bg-white rounded-xl p-4 border border-red-200">
          <p className="text-xs font-medium text-red-700">Expired / Renewal Due</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {summary.expiredCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Past exact 3-month cycle</p>
        </div>

        <div className="bg-navy-900 rounded-xl p-4 border border-navy-800 text-white">
          <p className="text-xs font-medium text-aqua-400">
            Membership Fees Collected
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
            {formatINR(summary.totalCollected)}
          </p>
          <p className="text-xs text-slate-300 mt-1">
            Separate from monthly ₹1,000 fee
          </p>
        </div>
      </section>

      {/* Membership Ledger Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: `All (${rows.length})` },
              { id: 'expired', label: `Expired (${summary.expiredCount})` },
              { id: 'due-soon', label: `Due Soon (${summary.dueSoonCount})` },
              { id: 'active', label: `Active (${summary.activeCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setStatusFilter(
                    tab.id as 'all' | 'expired' | 'due-soon' | 'active'
                  )
                }
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500">
            Default 3-Month Fee: <strong className="font-mono text-navy-900">{formatINR(QUARTERLY_MEMBERSHIP_FEE)}</strong> (editable per renewal)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Swimmer</th>
                <th className="py-3 px-4">Age Group</th>
                <th className="py-3 px-4">Last Renewed</th>
                <th className="py-3 px-4">Valid Until (+3 Months)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {displayedRows.map(({ swimmer, info }) => (
                <tr key={swimmer.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-mono text-xs font-bold text-aqua-600 mr-2">
                      {swimmer.code}
                    </span>
                    <span className="font-semibold text-navy-900">
                      {swimmer.name}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600">
                    {swimmer.ageGroup}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-slate-700 tabular-nums">
                    {formatLongDate(info.renewedDate)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-xs font-semibold text-navy-900 tabular-nums">
                    {formatLongDate(info.validUntilDate)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold">
                    {info.status === 'active' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Active ({info.daysRemaining}d left)
                      </span>
                    ) : info.status === 'due-soon' ? (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Due in {info.daysRemaining}d
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-700">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Expired ({Math.abs(info.daysRemaining)}d ago)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {info.status !== 'active' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyReminder(
                              swimmer,
                              info.validUntilDate,
                              info.daysRemaining
                            )
                          }
                          className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          Remind
                        </button>
                      )}
                      {info.latestRenewal && (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveReceipt({
                              swimmer,
                              renewal: info.latestRenewal!,
                            })
                          }
                          className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Receipt className="w-3 h-3 text-aqua-600" aria-hidden="true" />
                          Receipt
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openRenewModal(swimmer)}
                        className="h-8 px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw
                          className="w-3 h-3 text-aqua-400"
                          aria-hidden="true"
                        />
                        Renew 3 Mo
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Renew 3-Month Membership Modal */}
      {renewingSwimmer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="renew-membership-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-[2px]"
          onClick={() => setRenewingSwimmer(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div>
                <h3 id="renew-membership-title" className="text-base font-bold">
                  Renew 3-Month Membership
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {renewingSwimmer.code} {renewingSwimmer.name} ·{' '}
                  {renewingSwimmer.ageGroup}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRenewingSwimmer(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleConfirmRenewal} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Renewal Date
                  </label>
                  <input
                    type="date"
                    value={renewDate}
                    onChange={(e) => setRenewDate(e.target.value)}
                    required
                    className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Valid Until (+3 Months)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formatLongDate(previewValidUntil)}
                    className="w-full h-9 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-mono font-bold text-emerald-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    3-Month Membership Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={renewAmount}
                    onChange={(e) => setRenewAmount(e.target.value)}
                    required
                    className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono font-bold bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={renewMethod}
                    onChange={(e) =>
                      setRenewMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reference / Transaction ID (Optional)
                </label>
                <input
                  type="text"
                  value={renewRefId}
                  onChange={(e) => setRenewRefId(e.target.value)}
                  placeholder="e.g. UPI / Ref No"
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={renewNotes}
                  onChange={(e) => setRenewNotes(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-aqua-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRenewingSwimmer(null)}
                  className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-aqua-400" aria-hidden="true" />
                  Confirm 3-Month Renewal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Membership Receipt Modal */}
      {activeReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-[2px]"
          onClick={() => setActiveReceipt(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  3-Month Membership Receipt
                </h3>
                <p className="text-xs font-mono text-aqua-400 mt-0.5">
                  {activeReceipt.renewal.receiptNo}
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
            <div className="p-6 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Swimmer</span>
                <span className="font-bold text-navy-900">
                  {activeReceipt.swimmer.code} {activeReceipt.swimmer.name}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Age Group</span>
                <span className="font-semibold text-navy-900">
                  {activeReceipt.swimmer.ageGroup}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Membership Cycle</span>
                <span className="font-semibold text-navy-900">
                  Exactly 3 Months (Separate from Monthly Fee)
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Renewed On</span>
                <span className="font-mono font-semibold text-navy-900">
                  {formatLongDate(activeReceipt.renewal.renewedDate)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Valid Until</span>
                <span className="font-mono font-bold text-emerald-700">
                  {formatLongDate(activeReceipt.renewal.validUntilDate)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-mono text-sm font-bold text-navy-900">
                  {formatINR(activeReceipt.renewal.amount)} ({activeReceipt.renewal.method})
                </span>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-9 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Print Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
