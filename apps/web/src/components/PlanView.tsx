import { useState } from 'react';
import { formatMvr, mvrToLaari, type WorkspaceMode } from '@finance/engine';
import { Edit2, Plus } from 'lucide-react';
import { apiFetch, type SnapshotResponse } from '../api';

interface PlanViewProps {
  snapshot: SnapshotResponse;
  mode: WorkspaceMode;
  masked: boolean;
  onRefresh: () => void;
}

function formatDueDay(dueDay?: number | null): string {
  if (!dueDay) return 'Flexible';
  if (dueDay >= 31) return 'Last day of month';
  const mod10 = dueDay % 10;
  const mod100 = dueDay % 100;
  const suffix =
    mod10 === 1 && mod100 !== 11
      ? 'st'
      : mod10 === 2 && mod100 !== 12
        ? 'nd'
        : mod10 === 3 && mod100 !== 13
          ? 'rd'
          : 'th';
  return `Due ${dueDay}${suffix}`;
}

export function PlanView({ snapshot, mode, masked, onRefresh }: PlanViewProps) {
  const accMap = new Map(snapshot.accounts.map((a) => [a.id, a]));

  // Custom reserve amounts keyed by reserveId
  const [reserveInputs, setReserveInputs] = useState<Record<string, string>>({});
  const [editingReserveId, setEditingReserveId] = useState<string | null>(null);
  const [editResTarget, setEditResTarget] = useState('');
  const [editResDue, setEditResDue] = useState('');
  const [editResAcc, setEditResAcc] = useState('');
  const [editResRecurring, setEditResRecurring] = useState(false);
  const [editResFrequency, setEditResFrequency] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [editResNextDue, setEditResNextDue] = useState(snapshot.today);
  const [editResCalendar, setEditResCalendar] = useState(false);

  // New reserve form
  const [newReserveName, setNewReserveName] = useState('');
  const [newReserveTarget, setNewReserveTarget] = useState('');
  const [newReserveDue, setNewReserveDue] = useState('10');
  const [newReserveLastDay, setNewReserveLastDay] = useState(false);
  const [newReserveAccount, setNewReserveAccount] = useState(snapshot.accounts[1]?.id ?? snapshot.accounts[0]?.id ?? '');
  const [newReserveRecurring, setNewReserveRecurring] = useState(false);
  const [newReserveFrequency, setNewReserveFrequency] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [newReserveNextDue, setNewReserveNextDue] = useState(snapshot.today);
  const [newReserveCalendar, setNewReserveCalendar] = useState(false);

  // Debt state
  const [newDebtName, setNewDebtName] = useState('');
  const [newDebtAmount, setNewDebtAmount] = useState('');
  const [repayDebtId, setRepayDebtId] = useState<string | null>(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayAccountId, setRepayAccountId] = useState(snapshot.accounts[0]?.id ?? '');

  // Savings state
  const [goalInputs, setGoalInputs] = useState<Record<string, string>>({});
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalName, setEditGoalName] = useState('');
  const [editGoalTarget, setEditGoalTarget] = useState('');
  const [editGoalAcc, setEditGoalAcc] = useState('');

  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newGoalIsEmergency, setNewGoalIsEmergency] = useState(false);
  const [newGoalAccount, setNewGoalAccount] = useState(snapshot.accounts[2]?.id ?? snapshot.accounts[0]?.id ?? '');

  const addReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/reserves', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        name: newReserveName,
        kind: 'essential_bill',
        targetLaari: mvrToLaari(Number(newReserveTarget)),
        dueDay: newReserveLastDay ? 31 : newReserveDue ? Number(newReserveDue) : null,
        linkedAccountId: newReserveAccount || null,
        isRecurring: newReserveRecurring,
        recurrenceFrequency: newReserveRecurring ? newReserveFrequency : null,
        nextDueAt: newReserveRecurring ? newReserveNextDue : null,
        showOnCalendar: newReserveRecurring && newReserveCalendar,
      }),
    });
    setNewReserveName('');
    setNewReserveTarget('');
    setNewReserveLastDay(false);
    setNewReserveRecurring(false);
    setNewReserveCalendar(false);
    onRefresh();
  };

  const adjustReserve = async (reserveId: string, sign: 1 | -1) => {
    const raw = Number(reserveInputs[reserveId] || 0);
    if (!raw || raw <= 0) return;
    await apiFetch('/api/reserves/allocate', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        allocations: [
          {
            reserveId,
            deltaLaari: sign * mvrToLaari(raw),
            reason: sign > 0 ? 'Custom reserve top-up' : 'Custom reserve withdrawal',
          },
        ],
      }),
    });
    setReserveInputs((p) => ({ ...p, [reserveId]: '' }));
    onRefresh();
  };

  const saveReserveEdit = async (reserveId: string) => {
    await apiFetch(`/api/reserves/${reserveId}`, {
      method: 'PATCH',
      mode,
      body: JSON.stringify({
        targetLaari: mvrToLaari(Number(editResTarget)),
        dueDay: editResDue ? Number(editResDue) : null,
        linkedAccountId: editResAcc || null,
        isRecurring: editResRecurring,
        recurrenceFrequency: editResRecurring ? editResFrequency : null,
        nextDueAt: editResRecurring ? editResNextDue : null,
        showOnCalendar: editResRecurring && editResCalendar,
      }),
    });
    setEditingReserveId(null);
    onRefresh();
  };

  const addDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/debts', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        creditorName: newDebtName,
        originalLaari: mvrToLaari(Number(newDebtAmount)),
      }),
    });
    setNewDebtName('');
    setNewDebtAmount('');
    onRefresh();
  };

  const repayDebt = async (debtId: string) => {
    await apiFetch(`/api/debts/${debtId}/repay`, {
      method: 'POST',
      mode,
      body: JSON.stringify({
        accountId: repayAccountId,
        amountLaari: mvrToLaari(Number(repayAmount)),
      }),
    });
    setRepayDebtId(null);
    setRepayAmount('');
    onRefresh();
  };

  const addGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/savings', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        name: newGoalName,
        targetLaari: mvrToLaari(Number(newGoalTarget)),
        isEmergencyFund: newGoalIsEmergency,
        linkedAccountId: newGoalAccount || null,
      }),
    });
    setNewGoalName('');
    setNewGoalTarget('');
    setNewGoalIsEmergency(false);
    onRefresh();
  };

  const adjustGoal = async (goalId: string, sign: 1 | -1) => {
    const raw = Number(goalInputs[goalId] || 0);
    if (!raw || raw <= 0) return;
    await apiFetch(`/api/savings/${goalId}/contribute`, {
      method: 'POST',
      mode,
      body: JSON.stringify({ deltaLaari: sign * mvrToLaari(raw) }),
    });
    setGoalInputs((p) => ({ ...p, [goalId]: '' }));
    onRefresh();
  };

  const saveGoalEdit = async (goalId: string) => {
    await apiFetch(`/api/savings/${goalId}`, {
      method: 'PATCH',
      mode,
      body: JSON.stringify({
        name: editGoalName,
        targetLaari: mvrToLaari(Number(editGoalTarget)),
        linkedAccountId: editGoalAcc || null,
      }),
    });
    setEditingGoalId(null);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Virtual Reserves (Rent, Pickup, Essentials) */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Rent &amp; Essential Reserves</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Set aside custom MVR amounts for Apartment Rent (10th), Pickup Rental (last day of month), and bills.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {snapshot.reserves.map((res) => {
            const pct = res.targetLaari > 0 ? Math.min(100, Math.round((res.allocatedLaari / res.targetLaari) * 100)) : 100;
            const linkedAcc = res.linkedAccountId ? accMap.get(res.linkedAccountId) : null;
            const isEditing = editingReserveId === res.id;

            return (
              <div key={res.id} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-4 text-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
                      {res.name}
                      <button
                        onClick={() => {
                          setEditingReserveId(res.id);
                          setEditResTarget((res.targetLaari / 100).toString());
                          setEditResDue(res.dueDay ? String(res.dueDay) : '');
                          setEditResAcc(res.linkedAccountId ?? '');
                          setEditResRecurring(Boolean(res.isRecurring));
                          setEditResFrequency(res.recurrenceFrequency ?? 'monthly');
                          setEditResNextDue(res.nextDueAt ?? snapshot.today);
                          setEditResCalendar(Boolean(res.showOnCalendar));
                        }}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
                        title="Edit target, due day, or linked account"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                      {formatDueDay(res.dueDay)}
                      {linkedAcc ? ` · Held in ${linkedAcc.name}` : ''}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-semibold text-slate-900 dark:text-zinc-100">
                      {formatMvr(res.allocatedLaari, { masked })}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                      of {formatMvr(res.targetLaari, { masked })}
                    </div>
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>

                {isEditing ? (
                  <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        value={editResTarget}
                        onChange={(e) => setEditResTarget(e.target.value)}
                        placeholder="Target MVR"
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={editResDue}
                        onChange={(e) => setEditResDue(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-xs"
                      >
                        <option value="">Flexible</option>
                        <option value="10">10th of month</option>
                        <option value="31">Last day of month</option>
                        {Array.from({ length: 30 }, (_, i) => i + 1)
                          .filter((d) => d !== 10)
                          .map((d) => (
                            <option key={d} value={d}>
                              Day {d}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="space-y-2 rounded-lg bg-slate-50 dark:bg-zinc-950/60 p-2.5">
                      <label className="flex items-center gap-2"><input type="checkbox" checked={editResRecurring} onChange={(e) => setEditResRecurring(e.target.checked)} /> Repeat this reserve</label>
                      {editResRecurring && <>
                        <div className="grid grid-cols-2 gap-2">
                          <select value={editResFrequency} onChange={(e) => setEditResFrequency(e.target.value as 'weekly' | 'monthly' | 'yearly')} className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5">
                            <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
                          </select>
                          <input type="date" value={editResNextDue} onChange={(e) => setEditResNextDue(e.target.value)} className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5" />
                        </div>
                        <label className="flex items-center gap-2"><input type="checkbox" checked={editResCalendar} onChange={(e) => setEditResCalendar(e.target.checked)} /> Show on calendar</label>
                      </>}
                    </div>
                    <select
                      value={editResAcc}
                      onChange={(e) => setEditResAcc(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                    >
                      <option value="">No linked account</option>
                      {snapshot.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.purpose || 'General'})
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveReserveEdit(res.id)}
                        className="flex-1 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white py-1.5 font-medium"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingReserveId(null)}
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 px-3 py-1.5"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={reserveInputs[res.id] ?? ''}
                      onChange={(e) => setReserveInputs((p) => ({ ...p, [res.id]: e.target.value }))}
                      placeholder="Custom MVR"
                      className="flex-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <button
                      onClick={() => adjustReserve(res.id, 1)}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 font-medium"
                    >
                      + Add
                    </button>
                    <button
                      onClick={() => adjustReserve(res.id, -1)}
                      className="rounded-lg border border-slate-200 dark:border-zinc-700 px-2.5 py-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      − Use
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={addReserve} className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
          <input
            type="text"
            required
            value={newReserveName}
            onChange={(e) => setNewReserveName(e.target.value)}
            placeholder="New reserve (e.g. Apartment Rent)"
            className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
          />
          <input
            type="number"
            required
            value={newReserveTarget}
            onChange={(e) => setNewReserveTarget(e.target.value)}
            placeholder="Target MVR"
            className="w-28 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
          />
          <select
            value={newReserveAccount}
            onChange={(e) => setNewReserveAccount(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
          >
            <option value="">Any account</option>
            {snapshot.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-400 px-1">
            <input
              type="checkbox"
              checked={newReserveLastDay}
              onChange={(e) => setNewReserveLastDay(e.target.checked)}
            />
            Last day
          </label>
          {!newReserveLastDay && (
            <input
              type="number"
              min="1"
              max="30"
              value={newReserveDue}
              onChange={(e) => setNewReserveDue(e.target.value)}
              placeholder="Day"
              className="w-16 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs"
            />
          )}
          <div className="flex flex-wrap items-center gap-3 w-full text-xs text-slate-600 dark:text-zinc-400">
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={newReserveRecurring} onChange={(e) => setNewReserveRecurring(e.target.checked)} /> Repeat reserve</label>
            {newReserveRecurring && <>
              <select value={newReserveFrequency} onChange={(e) => setNewReserveFrequency(e.target.value as 'weekly' | 'monthly' | 'yearly')} className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2">
                <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
              </select>
              <input type="date" value={newReserveNextDue} onChange={(e) => setNewReserveNextDue(e.target.value)} className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2" />
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={newReserveCalendar} onChange={(e) => setNewReserveCalendar(e.target.checked)} /> Show on calendar</label>
            </>}
          </div>
          <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white px-3.5 py-2 text-xs font-medium">
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      </section>

      {/* Savings Goals & Informal Debts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Savings &amp; Custom Goals</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Add custom amounts to emergency funds or any personal savings goal.
            </p>
          </div>

          <div className="space-y-3">
            {snapshot.savingsGoals.map((g) => {
              const pct = Math.min(100, Math.round((g.currentLaari / g.targetLaari) * 100));
              const linkedAcc = g.linkedAccountId ? accMap.get(g.linkedAccountId) : null;
              const isEditing = editingGoalId === g.id;

              return (
                <div key={g.id} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 text-xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
                        {g.name}
                        <button
                          onClick={() => {
                            setEditingGoalId(g.id);
                            setEditGoalName(g.name);
                            setEditGoalTarget((g.targetLaari / 100).toString());
                            setEditGoalAcc(g.linkedAccountId ?? '');
                          }}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
                        >
                          <Edit2 className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                        {g.isEmergencyFund ? 'Emergency Fund' : 'Custom Savings'}
                        {linkedAcc ? ` · Held in ${linkedAcc.name}` : ''}
                      </div>
                    </div>
                    <span className="tabular-nums font-medium">
                      {formatMvr(g.currentLaari, { masked })} / {formatMvr(g.targetLaari, { masked })}
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-sky-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editGoalName}
                          onChange={(e) => setEditGoalName(e.target.value)}
                          className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          value={editGoalTarget}
                          onChange={(e) => setEditGoalTarget(e.target.value)}
                          className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <select
                        value={editGoalAcc}
                        onChange={(e) => setEditGoalAcc(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                      >
                        <option value="">No linked account</option>
                        {snapshot.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.purpose || 'General'})
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-2">
                        <button onClick={() => saveGoalEdit(g.id)} className="flex-1 rounded-lg bg-sky-600 text-white py-1.5 font-medium">
                          Save
                        </button>
                        <button onClick={() => setEditingGoalId(null)} className="rounded-lg border border-slate-200 dark:border-zinc-700 px-3 py-1.5">
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={goalInputs[g.id] ?? ''}
                        onChange={(e) => setGoalInputs((p) => ({ ...p, [g.id]: e.target.value }))}
                        placeholder="Custom MVR"
                        className="flex-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                      <button
                        onClick={() => adjustGoal(g.id, 1)}
                        className="rounded-lg bg-sky-600 hover:bg-sky-500 text-white px-3 py-1.5 font-medium"
                      >
                        + Add
                      </button>
                      <button
                        onClick={() => adjustGoal(g.id, -1)}
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 px-2.5 py-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                      >
                        − Use
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={addGoal} className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={newGoalName}
                onChange={(e) => setNewGoalName(e.target.value)}
                placeholder="New savings (e.g. Pickup Maintenance, Travel)"
                className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
              />
              <input
                type="number"
                required
                value={newGoalTarget}
                onChange={(e) => setNewGoalTarget(e.target.value)}
                placeholder="Target MVR"
                className="w-28 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <select
                  value={newGoalAccount}
                  onChange={(e) => setNewGoalAccount(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                >
                  <option value="">Any account</option>
                  {snapshot.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={newGoalIsEmergency}
                    onChange={(e) => setNewGoalIsEmergency(e.target.checked)}
                  />
                  Emergency fund
                </label>
              </div>
              <button type="submit" className="rounded-xl bg-slate-900 dark:bg-emerald-600 text-white px-4 py-1.5 text-xs font-medium">
                + Add Goal
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Informal Debts</h2>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              {snapshot.summary.debtMetrics.estimatedDebtFreeMonths !== null
                ? `Est. ${snapshot.summary.debtMetrics.estimatedDebtFreeMonths} mo to debt-free`
                : 'Flexible schedule'}
            </span>
          </div>

          <div className="space-y-3">
            {snapshot.debts.map((d) => {
              const repaid = d.originalLaari - d.outstandingLaari;
              const pct = Math.min(100, Math.round((repaid / d.originalLaari) * 100));
              return (
                <div key={d.id} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {d.creditorNickname || d.creditorName}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatMvr(d.outstandingLaari, { masked })} left
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  {repayDebtId === d.id ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <select
                        value={repayAccountId}
                        onChange={(e) => setRepayAccountId(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 text-xs"
                      >
                        {snapshot.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={repayAmount}
                        onChange={(e) => setRepayAmount(e.target.value)}
                        placeholder="MVR"
                        className="w-24 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 text-xs"
                      />
                      <button
                        onClick={() => repayDebt(d.id)}
                        className="rounded-lg bg-emerald-600 text-white px-2.5 py-1 font-medium"
                      >
                        Pay
                      </button>
                      <button onClick={() => setRepayDebtId(null)} className="text-slate-500 px-1.5">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    !d.isSettled && (
                      <button
                        onClick={() => setRepayDebtId(d.id)}
                        className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        Record repayment
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={addDebt} className="flex gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <input
              type="text"
              required
              value={newDebtName}
              onChange={(e) => setNewDebtName(e.target.value)}
              placeholder="Creditor name"
              className="flex-1 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <input
              type="number"
              required
              value={newDebtAmount}
              onChange={(e) => setNewDebtAmount(e.target.value)}
              placeholder="MVR"
              className="w-28 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-slate-900 dark:bg-emerald-600 text-white px-3 py-2 text-xs font-medium">
              Add
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
