import { useEffect, useState } from 'react';
import { formatMvr, mvrToLaari, type PeriodReport, type WorkspaceMode } from '@finance/engine';
import { Calendar as CalendarIcon, Check, Edit2, Repeat, Trash2, X } from 'lucide-react';
import { apiFetch, type SnapshotResponse } from '../api';

function nextRecurringDate(value: string, frequency: 'weekly' | 'monthly' | 'yearly'): string {
  const [year, month, day] = value.split('-').map(Number);
  if (frequency === 'weekly') {
    const date = new Date(Date.UTC(year, month - 1, day + 7));
    return date.toISOString().slice(0, 10);
  }
  const targetMonth = month - 1 + (frequency === 'yearly' ? 12 : 1);
  const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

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
  const [subFrequency, setSubFrequency] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [subDate, setSubDate] = useState(snapshot.today);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editSubName, setEditSubName] = useState('');
  const [editSubAmount, setEditSubAmount] = useState('');
  const [editSubFrequency, setEditSubFrequency] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [editSubDate, setEditSubDate] = useState(snapshot.today);

  useEffect(() => {
    let current = true;
    apiFetch<PeriodReport & { period: string }>(`/api/reports?period=${period}&date=${snapshot.today}`, { mode })
      .then((data) => { if (current) setReport(data); })
      .catch(() => {});
    return () => { current = false; };
  }, [period, mode, snapshot]);

  const addSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/subscriptions', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        name: subName,
        amountLaari: mvrToLaari(Number(subAmount)),
        frequency: subFrequency,
        nextRenewalAt: subDate,
      }),
    });
    setSubName('');
    setSubAmount('');
    setSubFrequency('monthly');
    onRefresh();
  };

  const startEditSubscription = (s: SnapshotResponse['subscriptions'][number]) => {
    setEditingSubId(s.id);
    setEditSubName(s.name);
    setEditSubAmount((s.amount_laari / 100).toString());
    setEditSubFrequency(s.frequency);
    setEditSubDate(s.next_renewal_at);
  };

  const saveSubscription = async (id: string) => {
    await apiFetch(`/api/subscriptions/${id}`, {
      method: 'PATCH',
      mode,
      body: JSON.stringify({
        name: editSubName.trim(),
        amountLaari: mvrToLaari(Number(editSubAmount)),
        frequency: editSubFrequency,
        nextRenewalAt: editSubDate,
      }),
    });
    setEditingSubId(null);
    onRefresh();
  };

  const deleteSubscription = async (id: string, name: string) => {
    if (!window.confirm(`Delete subscription "${name}"?`)) return;
    await apiFetch(`/api/subscriptions/${id}`, { method: 'DELETE', mode });
    onRefresh();
  };

  // Build simple current-month calendar events
  const ym = snapshot.today.slice(0, 7);
  const daysInMonth = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const firstDayOffset = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1)).getUTCDay();
  const eventsByDay = new Map<string, Array<{ label: string; kind: 'confirmed' | 'estimated' | 'pending' }>>();

  for (const r of snapshot.recurringRules) {
    if (r.nextDueAt.startsWith(ym)) {
      const list = eventsByDay.get(r.nextDueAt) ?? [];
      list.push({ label: `${r.name} (${formatMvr(r.amountLaari, { masked })})`, kind: r.isConfirmed ? 'confirmed' : 'estimated' });
      eventsByDay.set(r.nextDueAt, list);
    }
  }
  for (const r of snapshot.reserves) {
    if (!r.isRecurring || !r.showOnCalendar || !r.nextDueAt || !r.recurrenceFrequency) continue;
    let due = r.nextDueAt;
    let guard = 0;
    while (due < `${ym}-01` && guard++ < 500) due = nextRecurringDate(due, r.recurrenceFrequency);
    while (due.startsWith(ym) && guard++ < 500) {
      const list = eventsByDay.get(due) ?? [];
      list.push({ label: `${r.name} reserve (${formatMvr(r.targetLaari, { masked })})`, kind: 'estimated' });
      eventsByDay.set(due, list);
      due = nextRecurringDate(due, r.recurrenceFrequency);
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
          <div className="calendar-weekdays grid grid-cols-7 gap-1.5 mb-1 text-center text-[10px] font-medium text-slate-500 dark:text-zinc-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-[11px]">
            {Array.from({ length: firstDayOffset }, (_, i) => <div key={`empty-${i}`} className="calendar-empty" aria-hidden="true" />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = String(i + 1).padStart(2, '0');
              const dateKey = `${ym}-${day}`;
              const evs = eventsByDay.get(dateKey) ?? [];
              const isToday = dateKey === snapshot.today;
              return (
                <div
                  key={dateKey}
                  title={evs.map((e) => e.label).join('\n')}
                  className={`calendar-day min-h-[54px] rounded-xl border p-1.5 ${
                    isToday ? 'calendar-day--today' : evs.length ? 'calendar-day--has-events' : ''
                  }`}
                >
                  <div className="calendar-day-number font-semibold text-slate-700 dark:text-zinc-300">{i + 1}</div>
                  {evs.length > 0 && (
                    <div className="mt-1 flex flex-wrap justify-center items-center gap-1">
                      {evs.map((ev, idx) => (
                        <span
                          key={idx}
                          className={`calendar-mark calendar-mark--${ev.kind}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-4 text-[11px] text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5"><span className="calendar-legend-mark calendar-mark--confirmed" /> Confirmed</span>
            <span className="inline-flex items-center gap-1.5"><span className="calendar-legend-mark calendar-mark--pending" /> Pending</span>
            <span className="inline-flex items-center gap-1.5"><span className="calendar-legend-mark calendar-mark--estimated" /> Estimated</span>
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
                const isEditing = editingSubId === s.id;
                return (
                  <div key={s.id} className="py-3 space-y-2">
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editSubName}
                          onChange={(e) => setEditSubName(e.target.value)}
                          placeholder="Subscription name"
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={editSubAmount}
                            onChange={(e) => setEditSubAmount(e.target.value)}
                            placeholder="Amount MVR"
                            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs"
                          />
                          <select
                            value={editSubFrequency}
                            onChange={(e) => setEditSubFrequency(e.target.value as 'weekly' | 'monthly' | 'yearly')}
                            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs"
                          >
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="yearly">Yearly</option>
                          </select>
                          <input
                            type="date"
                            value={editSubDate}
                            onChange={(e) => setEditSubDate(e.target.value)}
                            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveSubscription(s.id)}
                            disabled={!editSubName.trim() || !editSubAmount || Number(editSubAmount) <= 0 || !editSubDate}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" /> Save
                          </button>
                          <button
                            onClick={() => setEditingSubId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 px-3 py-1.5 text-xs"
                          >
                            <X className="h-3 w-3" /> Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-zinc-100 truncate">{s.name}</div>
                          <div className="text-slate-500 dark:text-zinc-400">
                            Renews {s.next_renewal_at} · {s.frequency} · Yearly {formatMvr(yearly, { masked })}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="font-semibold tabular-nums">{formatMvr(s.amount_laari, { masked })}</div>
                            <div className="text-[10px] text-slate-500 dark:text-zinc-400">{s.frequency}</div>
                          </div>
                          <button
                            onClick={() => startEditSubscription(s)}
                            title="Edit subscription"
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => deleteSubscription(s.id, s.name)}
                            title="Delete subscription"
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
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
            <select
              value={subFrequency}
              onChange={(e) => setSubFrequency(e.target.value as 'weekly' | 'monthly' | 'yearly')}
              className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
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
