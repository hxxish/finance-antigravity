import { formatMvr } from '@finance/engine';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  PiggyBank,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { SnapshotResponse } from '../api';

function nextReserveDueDate(value: string, frequency: 'weekly' | 'monthly' | 'yearly' | null, today: string): string {
  if (!frequency) return value;
  let due = value;
  let guard = 0;
  while (due < today && guard++ < 500) {
    const [year, month, day] = due.split('-').map(Number);
    if (frequency === 'weekly') due = new Date(Date.UTC(year, month - 1, day + 7)).toISOString().slice(0, 10);
    else {
      const targetMonth = month - 1 + (frequency === 'yearly' ? 12 : 1);
      const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
      due = new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay))).toISOString().slice(0, 10);
    }
  }
  return due;
}

interface DashboardViewProps {
  snapshot: SnapshotResponse;
  masked: boolean;
  onQuickAction: (tab: 'trip' | 'expense' | 'transfer') => void;
  onNavigate: (tab: 'activity' | 'plan' | 'insights' | 'settings') => void;
}

export function DashboardView({ snapshot, masked, onQuickAction, onNavigate }: DashboardViewProps) {
  const { summary, reserves, savingsGoals, recurringRules, trips, accounts } = snapshot;
  const { liquid, pending, safeToSpend, debtMetrics, monthlyReport, todayReport, insights } = summary;

  const totalReserved = reserves.reduce((s, r) => s + r.allocatedLaari, 0);
  const totalSavingsCurrent = savingsGoals.reduce((s, g) => s + g.currentLaari, 0);
  const totalSavingsTarget = savingsGoals.reduce((s, g) => s + g.targetLaari, 0);
  const savingsPct = totalSavingsTarget > 0 ? Math.min(100, Math.round((totalSavingsCurrent / totalSavingsTarget) * 100)) : 0;

  const pendingTrips = trips.filter((t) => t.status === 'earned_pending' || t.status === 'partial');
  const upcomingBills = [
    ...recurringRules
      .filter((r) => r.isActive)
      .map((r) => ({
        id: `rule-${r.id}`,
        name: r.name,
        amountLaari: r.amountLaari,
        dueDate: r.nextDueAt,
        detail: r.isConfirmed ? 'Confirmed recurring bill' : 'Estimated recurring bill',
      })),
    ...reserves
      .filter((r) => r.isRecurring && r.nextDueAt)
      .map((r) => ({ id: `reserve-${r.id}`, name: r.name, amountLaari: r.targetLaari, dueDate: nextReserveDueDate(r.nextDueAt!, r.recurrenceFrequency, snapshot.today), detail: `Recurring reserve · ${r.recurrenceFrequency}` })),
    ...snapshot.subscriptions
      .filter((s) => s.is_active === 1)
      .map((s) => ({
        id: `subscription-${s.id}`,
        name: s.name,
        amountLaari: s.amount_laari,
        dueDate: s.next_renewal_at,
        detail: `${s.frequency.charAt(0).toUpperCase() + s.frequency.slice(1)} subscription`,
      })),
  ]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);

  const confidenceBadge = {
    confirmed: { label: 'Confirmed', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' },
    estimated: { label: 'Estimated', cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20' },
    outdated: { label: 'Needs Verification', cls: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20' },
    unknown: { label: 'Unverified', cls: 'bg-slate-500/10 text-slate-600 dark:text-zinc-400 border-slate-500/20' },
  }[liquid.confidence];

  return (
    <div className="dashboard-screen space-y-6">
      {/* Hero Safe-to-Spend & Liquid Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div
          className={`dashboard-hero lg:col-span-2 rounded-2xl border p-6 ${
            safeToSpend.isNegative
              ? 'border-rose-300 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20'
              : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Safe-to-Spend
            </span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${confidenceBadge.cls}`}>
              {confidenceBadge.label}
            </span>
          </div>

          <div
            className={`mt-2 text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums ${
              safeToSpend.isNegative ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-zinc-50'
            }`}
          >
            {formatMvr(safeToSpend.safeToSpendLaari, { masked })}
          </div>

          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
            After {formatMvr(safeToSpend.totalReservedEssentialLaari, { masked })} reserved for rent &amp; bills
          </p>

          {safeToSpend.isNegative && (
            <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white/80 dark:bg-zinc-950/60 p-3.5 text-xs text-rose-800 dark:text-rose-200 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                Shortfall of {formatMvr(safeToSpend.shortfallLaari, { masked })}
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-rose-700 dark:text-rose-300">
                {safeToSpend.recoverySuggestions.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="dashboard-actions mt-5 flex flex-wrap gap-2.5">
            <button
              onClick={() => onQuickAction('trip')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white px-4 py-2 text-xs font-medium transition"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Log Trip
            </button>
            <button
              onClick={() => onQuickAction('expense')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-100 px-4 py-2 text-xs font-medium transition"
            >
              <ArrowDownRight className="h-3.5 w-3.5" />
              Add Expense
            </button>
            <button
              onClick={() => onQuickAction('transfer')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-100 px-4 py-2 text-xs font-medium transition"
            >
              Transfer / Cash
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
              <span className="uppercase tracking-wider">Total Liquid</span>
              <Wallet className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-zinc-50 tabular-nums">
              {formatMvr(liquid.totalLaari, { masked })}
            </div>
            <div className="mt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                <span>Reserved Money</span>
                <span className="font-medium text-slate-900 dark:text-zinc-200 tabular-nums">
                  {formatMvr(totalReserved, { masked })}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                <span>Pending Trips ({pending.pendingCount})</span>
                <span className="font-medium text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatMvr(pending.totalPendingLaari, { masked })}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('activity')}
            className="mt-4 w-full rounded-xl border border-slate-200 dark:border-zinc-800 py-2 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition"
          >
            {pendingTrips.length > 0 ? `Reconcile ${pendingTrips.length} Pending Trip(s)` : 'Manage Accounts'}
          </button>
        </div>
      </div>

      {/* Accounts by Purpose Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {accounts.map((acc) => (
          <button
            key={acc.id}
            onClick={() => onNavigate('activity')}
            className="text-left rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 hover:border-slate-300 dark:hover:border-zinc-700 transition"
          >
            <div className="text-xs font-medium text-slate-900 dark:text-zinc-100 truncate">{acc.name}</div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
              {acc.purpose || 'General'}
            </div>
            <div className="mt-2 text-base font-semibold text-slate-900 dark:text-zinc-50 tabular-nums">
              {formatMvr(acc.balanceLaari, { masked })}
            </div>
          </button>
        ))}
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Today&apos;s Trips</span>
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-xl font-semibold text-slate-900 dark:text-zinc-50 tabular-nums">
            {formatMvr(todayReport.earnedIncomeLaari, { masked })}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
            Received: {formatMvr(todayReport.receivedIncomeLaari, { masked })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Cycle Cash Flow</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-2 text-xl font-semibold text-slate-900 dark:text-zinc-50 tabular-nums">
            {formatMvr(monthlyReport.receivedIncomeLaari, { masked })}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
            Spent: {formatMvr(monthlyReport.workExpensesLaari + monthlyReport.personalExpensesLaari, { masked })}
          </div>
        </div>

        <button
          onClick={() => onNavigate('plan')}
          className="text-left rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 hover:border-slate-300 dark:hover:border-zinc-700 transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Debt Left</span>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{debtMetrics.progressPct}%</span>
          </div>
          <div className="mt-2 text-xl font-semibold text-slate-900 dark:text-zinc-50 tabular-nums">
            {formatMvr(debtMetrics.totalOutstandingLaari, { masked })}
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${debtMetrics.progressPct}%` }} />
          </div>
        </button>

        <button
          onClick={() => onNavigate('plan')}
          className="text-left rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 hover:border-slate-300 dark:hover:border-zinc-700 transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Savings</span>
            <PiggyBank className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="mt-2 text-xl font-semibold text-slate-900 dark:text-zinc-50 tabular-nums">
            {formatMvr(totalSavingsCurrent, { masked })}
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div className="h-full bg-sky-500 rounded-full" style={{ width: `${savingsPct}%` }} />
          </div>
        </button>
      </div>

      {/* Upcoming Payments & Financial Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-slate-400" />
              Upcoming Payments
            </h2>
            <button onClick={() => onNavigate('insights')} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
              Calendar
            </button>
          </div>
          {upcomingBills.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-zinc-400 py-4">No upcoming payments configured yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {upcomingBills.map((b) => (
                <button key={b.id} type="button" onClick={() => onNavigate('insights')} className="upcoming-payment-row w-full py-2.5 flex items-center justify-between text-left text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-zinc-100">{b.name}</div>
                    <div className="text-slate-500 dark:text-zinc-400">
                      Due {b.dueDate} · {b.detail}
                    </div>
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-zinc-100 tabular-nums shrink-0 ml-3">
                    {formatMvr(b.amountLaari, { masked })}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Insights</h2>
            <button onClick={() => onNavigate('plan')} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
              Manage Plan
            </button>
          </div>
          {insights.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 py-4">
              <CheckCircle2 className="h-4 w-4" />
              You're up to date.
            </div>
          ) : (
            <div className="space-y-2.5">
              {insights.slice(0, 4).map((ins) => (
                <div
                  key={ins.id}
                  className="rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 p-3 text-xs"
                >
                  <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-zinc-100">
                    {ins.severity === 'critical' || ins.severity === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    ) : (
                      <Info className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                    )}
                    {ins.title}
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-zinc-400">{ins.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
