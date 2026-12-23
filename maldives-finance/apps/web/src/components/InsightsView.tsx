import { useEffect, useState } from 'react';
import { formatMvr, mvrToLaari, type PeriodReport, type WorkspaceMode } from '@finance/engine';
import { Calendar as CalendarIcon, Repeat } from 'lucide-react';
import { apiFetch, type SnapshotResponse } from '../api';

interface InsightsViewProps {
  snapshot: SnapshotResponse;
  mode: WorkspaceMode;
  masked: boolean;
  onRefresh: () => void;
}

export function InsightsView({ snapshot, mode, masked, onRefresh }: InsightsViewProps) {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('weekly');
  const [report, setReport] = useState<PeriodReport>(snapshot.summary.monthlyReport);

  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subDate, setSubDate] = useState(snapshot.today);

  useEffect(() => {
    apiFetch<PeriodReport & { period: string }>(`/api/reports?period=${period}&date=${snapshot.today}`, { mode })
      .then(setReport)
      .catch(() => {});
  }, [period, mode, snapshot.today, snapshot.transactions.length]);

  const addSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/subscriptions', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        name: subName,
        amountLaari: mvrToLaari(Number(subAmount)),
        frequency: 'monthly',
        nextRenewalAt: subDate,
      }),
    });
    setSubName('');
    setSubAmount('');
    onRefresh();
  };

  // Build simple current-month calendar events
  const ym = snapshot.today.slice(0, 7);
  const daysInMonth = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
  const eventsByDay = new Map<string, Array<{ label: string; kind: 'confirmed' | 'estimated' | 'pending' }>>();

  for (const r of snapshot.recurringRules) {
    if (r.nextDueAt.startsWith(ym)) {
      const list = eventsByDay.get(r.nextDueAt) ?? [];
      list.push({ label: `${r.name} (${formatMvr(r.amountLaari, { masked })})`, kind: r.isConfirmed ? 'confirmed' : 'estimated' });
      eventsByDay.set(r.nextDueAt, list);
    }
  }
  for (const s of snapshot.subscriptions) {
    if (s.next_renewal_at.startsWith(ym)) {
      const list = eventsByDay.get(s.next_renewal_at) ?? [];
      list.push({ label: `${s.name} (${formatMvr(s.amount_laari, { masked })})`, kind: 'confirmed' });
      eventsByDay.set(s.next_renewal_at, list);
    }
  }
  for (const t of snapshot.trips) {
    if ((t.status === 'earned_pending' || t.status === 'partial') && t.earnedAt.startsWith(ym)) {
      const list = eventsByDay.get(t.earnedAt) ?? [];
      list.push({ label: `Pending trip (${formatMvr(t.fareLaari - t.paidLaari, { masked })})`, kind: 'pending' });
      eventsByDay.set(t.earnedAt, list);
    }
  }

  return (
    <div className="space-y-6">
      {/* Reports */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Financial Reports</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {report.startDate} to {report.endDate} {period === 'weekly' ? '(Sun–Sat)' : ''}
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-zinc-800 p-1">
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition ${
                  period === p
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3.5">
            <div className="text-slate-500 dark:text-zinc-400">Received Income</div>
            <div className="mt-1 text-base font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatMvr(report.receivedIncomeLaari, { masked })}
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3.5">
            <div className="text-slate-500 dark:text-zinc-400">Work Expenses</div>
            <div className="mt-1 text-base font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
              {formatMvr(report.workExpensesLaari, { masked })}
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3.5">
            <div className="text-slate-500 dark:text-zinc-400">Personal Expenses</div>
            <div className="mt-1 text-base font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
              {formatMvr(report.personalExpensesLaari, { masked })}
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3.5">
            <div className="text-slate-500 dark:text-zinc-400">Net Work Profit</div>
            <div className="mt-1 text-base font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
              {formatMvr(report.netWorkProfitLaari, { masked })}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-zinc-400">
          <span>
            Net Worth:{' '}
            <strong className="text-slate-900 dark:text-zinc-100 tabular-nums">
              {formatMvr(snapshot.summary.netWorth.netWorthLaari, { masked })}
            </strong>
          </span>
          {report.bestEarningDay && (
            <span>
              Best day: <strong className="text-slate-900 dark:text-zinc-100">{report.bestEarningDay.date}</strong> (
              {formatMvr(report.bestEarningDay.amountLaari, { masked })})
            </span>
          )}
          {report.worstEarningDay && (
            <span>
              Lowest day: <strong className="text-slate-900 dark:text-zinc-100">{report.worstEarningDay.date}</strong> (
              {formatMvr(report.worstEarningDay.amountLaari, { masked })})
            </span>
          )}
        </div>
      </section>

      {/* Financial Calendar & Subscriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-slate-400" />
              Financial Calendar ({ym})
            </h2>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-[11px]">
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = String(i + 1).padStart(2, '0');
              const dateKey = `${ym}-${day}`;
              const evs = eventsByDay.get(dateKey) ?? [];
              const isToday = dateKey === snapshot.today;
              return (
                <div
                  key={dateKey}
                  title={evs.map((e) => e.label).join('\n')}
                  className={`min-h-[48px] rounded-lg border p-1.5 ${
                    isToday
                      ? 'border-emerald-500 bg-emerald-500/5'
                      : 'border-slate-100 dark:border-zinc-800'
                  }`}
                >
                  <div className="font-medium text-slate-700 dark:text-zinc-300">{i + 1}</div>
                  {evs.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-0.5">
                      {evs.map((ev, idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 w-1.5 rounded-full ${
                            ev.kind === 'confirmed'
                              ? 'bg-emerald-500'
                              : ev.kind === 'pending'
                                ? 'bg-amber-500'
                                : 'bg-sky-500'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-4 text-[11px] text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Confirmed Bill</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> Pending Trip</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-500" /> Estimated</span>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <Repeat className="h-4 w-4 text-slate-400" />
            Subscription Tracker
          </h2>
          {snapshot.subscriptions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-zinc-400">No subscriptions tracked yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800 text-xs">
              {snapshot.subscriptions.map((s) => {
                const yearly = s.frequency === 'monthly' ? s.amount_laari * 12 : s.frequency === 'weekly' ? s.amount_laari * 52 : s.amount_laari;
                return (
                  <div key={s.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-zinc-100">{s.name}</div>
                      <div className="text-slate-500 dark:text-zinc-400">
                        Renews {s.next_renewal_at} · Yearly {formatMvr(yearly, { masked })}
                      </div>
                    </div>
                    <div className="font-semibold tabular-nums">{formatMvr(s.amount_laari, { masked })}/mo</div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={addSubscription} className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <input
              type="text"
              required
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Subscription (e.g. Dhiraagu)"
              className="flex-1 min-w-[140px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <input
              type="number"
              required
              value={subAmount}
              onChange={(e) => setSubAmount(e.target.value)}
              placeholder="MVR/mo"
              className="w-24 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={subDate}
              onChange={(e) => setSubDate(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-slate-900 dark:bg-emerald-600 text-white px-3.5 py-2 text-xs font-medium">
              Add
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
