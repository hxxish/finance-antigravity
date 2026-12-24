import { useState } from 'react';
import { formatMvr, mvrToLaari, type WorkspaceMode } from '@finance/engine';
import { Check, CheckCircle2, Clock, Edit2, Plus, Trash2 } from 'lucide-react';
import { apiFetch, type SnapshotResponse } from '../api';

interface ActivityViewProps {
  snapshot: SnapshotResponse;
  mode: WorkspaceMode;
  masked: boolean;
  onRefresh: () => void;
}

const PRESET_PURPOSES = [
  'Trips & Daily Spending',
  'Rent & Essential Bills',
  'Savings & Emergency',
  'Petty Cash',
  'Debt Repayment',
];

export function ActivityView({ snapshot, mode, masked, onRefresh }: ActivityViewProps) {
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);
  const [reconcileVal, setReconcileVal] = useState('');
  const [reconcileConfirmed, setReconcileConfirmed] = useState(true);

  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccPurpose, setEditAccPurpose] = useState('');

  const [showAddAcc, setShowAddAcc] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<'bank_bml' | 'bank_mib' | 'cash' | 'other'>('bank_mib');
  const [newAccPurpose, setNewAccPurpose] = useState('');

  const [receivingTripIds, setReceivingTripIds] = useState<string[]>([]);
  const [receiveAccountId, setReceiveAccountId] = useState(snapshot.accounts[0]?.id ?? '');
  const [receiveAmount, setReceiveAmount] = useState('');

  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const pendingTrips = snapshot.trips.filter((t) => t.status === 'earned_pending' || t.status === 'partial');
  const catMap = new Map(snapshot.categories.map((c) => [c.id, c.name]));
  const accMap = new Map(snapshot.accounts.map((a) => [a.id, a.name]));

  const handleReconcile = async (id: string) => {
    await apiFetch(`/api/accounts/${id}/reconcile`, {
      method: 'POST',
      mode,
      body: JSON.stringify({
        balanceLaari: mvrToLaari(Number(reconcileVal)),
        isConfirmed: reconcileConfirmed,
      }),
    });
    setReconcilingId(null);
    onRefresh();
  };

  const handleSaveAccount = async (id: string) => {
    await apiFetch(`/api/accounts/${id}`, {
      method: 'PATCH',
      mode,
      body: JSON.stringify({
        name: editAccName,
        purpose: editAccPurpose,
      }),
    });
    setEditingAccId(null);
    onRefresh();
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/accounts', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        name: newAccName,
        accountType: newAccType,
        purpose: newAccPurpose,
      }),
    });
    setNewAccName('');
    setNewAccPurpose('');
    setShowAddAcc(false);
    onRefresh();
  };

  const handleReceivePending = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/trips/receive-payment', {
      method: 'POST',
      mode,
      body: JSON.stringify({
        accountId: receiveAccountId,
        amountLaari: mvrToLaari(Number(receiveAmount)),
        tripIds: receivingTripIds.length > 0 ? receivingTripIds : undefined,
      }),
    });
    setReceivingTripIds([]);
    setReceiveAmount('');
    onRefresh();
  };

  const handleDeletePendingTrip = async (id: string) => {
    const trip = pendingTrips.find((item) => item.id === id);
    if (!trip || trip.status !== 'earned_pending' || trip.paidLaari !== 0) return;
    if (!window.confirm('Remove this unpaid trip? This cannot be undone from the trip list.')) return;
    await apiFetch(`/api/trips/${id}`, { method: 'DELETE', mode });
    setReceivingTripIds((current) => current.filter((tripId) => tripId !== id));
    onRefresh();
  };

  const handleSaveEdit = async (id: string) => {
    await apiFetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      mode,
      body: JSON.stringify({
        amountLaari: mvrToLaari(Number(editAmount)),
        notes: editNotes,
      }),
    });
    setEditingTxId(null);
    onRefresh();
  };

  const handleDeleteTx = async (id: string) => {
    await apiFetch(`/api/transactions/${id}`, { method: 'DELETE', mode });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Accounts & Roles */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Bank Accounts &amp; Cash</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Assign a clear purpose to each account so rent, daily spending, and savings stay separated.
            </p>
          </div>
          <button
            onClick={() => setShowAddAcc((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add Account
          </button>
        </div>

        {showAddAcc && (
          <form
            onSubmit={handleAddAccount}
            className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-wrap gap-2.5 items-center"
          >
            <input
              type="text"
              required
              value={newAccName}
              onChange={(e) => setNewAccName(e.target.value)}
              placeholder="Account name (e.g. MIB Savings)"
              className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <select
              value={newAccType}
              onChange={(e) => setNewAccType(e.target.value as any)}
              className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            >
              <option value="bank_bml">BML</option>
              <option value="bank_mib">MIB</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
            <input
              type="text"
              value={newAccPurpose}
              onChange={(e) => setNewAccPurpose(e.target.value)}
              placeholder="Purpose (e.g. Emergency Fund)"
              className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-slate-900 dark:bg-emerald-600 text-white px-4 py-2 text-xs font-medium">
              Create
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {snapshot.accounts.map((acc) => {
            const isStale = snapshot.summary.liquid.staleAccountIds.includes(acc.id);
            const linkedReserves = snapshot.reserves.filter((r) => r.linkedAccountId === acc.id);
            const linkedSavings = snapshot.savingsGoals.filter((g) => g.linkedAccountId === acc.id);
            const earmarked =
              linkedReserves.reduce((s, r) => s + r.allocatedLaari, 0) +
              linkedSavings.reduce((s, g) => s + g.currentLaari, 0);

            return (
              <div
                key={acc.id}
                className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{acc.name}</div>
                      <div className="mt-1 inline-flex items-center rounded-lg bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                        {acc.purpose || 'General Account'}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                        acc.isConfirmed && !isStale
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {acc.isConfirmed ? (isStale ? 'Needs Check' : 'Confirmed') : 'Estimated'}
                    </span>
                  </div>

                  <div className="mt-3 text-2xl font-semibold text-slate-900 dark:text-zinc-50 tabular-nums">
                    {formatMvr(acc.balanceLaari, { masked })}
                  </div>

                  {earmarked > 0 && (
                    <div className="mt-1.5 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                      Earmarked here: {formatMvr(earmarked, { masked })} ({linkedReserves.length + linkedSavings.length} linked)
                    </div>
                  )}
                </div>

                {editingAccId === acc.id ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                    <input
                      type="text"
                      value={editAccName}
                      onChange={(e) => setEditAccName(e.target.value)}
                      placeholder="Account name"
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      list={`purpose-opts-${acc.id}`}
                      value={editAccPurpose}
                      onChange={(e) => setEditAccPurpose(e.target.value)}
                      placeholder="Purpose (e.g. Rent & Bills)"
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                    />
                    <datalist id={`purpose-opts-${acc.id}`}>
                      {PRESET_PURPOSES.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleSaveAccount(acc.id)}
                        className="flex-1 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white py-1.5 text-xs font-medium"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingAccId(null)}
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : reconcilingId === acc.id ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                    <input
                      type="number"
                      step="0.01"
                      value={reconcileVal}
                      onChange={(e) => setReconcileVal(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs tabular-nums"
                      placeholder="Actual MVR"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-zinc-400">
                      <input
                        type="checkbox"
                        checked={reconcileConfirmed}
                        onChange={(e) => setReconcileConfirmed(e.target.checked)}
                      />
                      Confirmed bank/cash count
                    </label>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleReconcile(acc.id)}
                        className="flex-1 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white py-1.5 text-xs font-medium"
                      >
                        Save Balance
                      </button>
                      <button
                        onClick={() => setReconcilingId(null)}
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800 text-[11px]">
                    <button
                      onClick={() => {
                        setReconcilingId(acc.id);
                        setReconcileVal((acc.balanceLaari / 100).toString());
                        setReconcileConfirmed(acc.isConfirmed);
                      }}
                      className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      Verify Balance
                    </button>
                    <button
                      onClick={() => {
                        setEditingAccId(acc.id);
                        setEditAccName(acc.name);
                        setEditAccPurpose(acc.purpose ?? '');
                      }}
                      className="text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
                    >
                      Edit Purpose
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Pending Trip Payments */}
      {pendingTrips.length > 0 && (
        <section className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Pending Trip Payments ({pendingTrips.length})
            </h2>
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
              {formatMvr(snapshot.summary.pending.totalPendingLaari, { masked })} awaiting
            </span>
          </div>
          <div className="space-y-2 mb-4">
            {pendingTrips.map((t) => {
              const due = t.fareLaari - t.paidLaari;
              const selected = receivingTripIds.includes(t.id);
              const canRemove = t.status === 'earned_pending' && t.paidLaari === 0;
              return (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-3 text-xs"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...receivingTripIds, t.id]
                          : receivingTripIds.filter((id) => id !== t.id);
                        setReceivingTripIds(next);
                        const sum = pendingTrips
                          .filter((pt) => next.includes(pt.id))
                          .reduce((s, pt) => s + (pt.fareLaari - pt.paidLaari), 0);
                        setReceiveAmount(sum > 0 ? (sum / 100).toString() : '');
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900 dark:text-zinc-100">
                        {t.destination || t.sourceName}
                      </div>
                      <div className="text-slate-500 dark:text-zinc-400">Earned {t.earnedAt}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                      {formatMvr(due, { masked })}
                    </span>
                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => handleDeletePendingTrip(t.id)}
                        aria-label={`Remove unpaid trip ${t.destination || t.sourceName}`}
                        title="Remove unpaid trip"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-rose-900 dark:hover:bg-rose-950/30 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleReceivePending} className="flex flex-wrap items-center gap-2">
            <select
              value={receiveAccountId}
              onChange={(e) => setReceiveAccountId(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            >
              {snapshot.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  Into {a.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              required
              value={receiveAmount}
              onChange={(e) => setReceiveAmount(e.target.value)}
              placeholder="Amount received (MVR)"
              className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs w-44 tabular-nums"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 text-xs font-medium"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Record Receipt
            </button>
          </form>
        </section>
      )}

      {/* Transaction Ledger */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Recent Transactions</h2>
          <span className="text-xs text-slate-500 dark:text-zinc-400">{snapshot.transactions.length} entries</span>
        </div>
        {snapshot.transactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-zinc-400">
            No transactions recorded yet. Use Quick Entry to log a trip or expense.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {snapshot.transactions.slice(0, 60).map((tx) => {
              const isEditing = editingTxId === tx.id;
              const isPositive = tx.type === 'income' || tx.type === 'transfer_in';
              const isTransfer = tx.type === 'transfer_in' || tx.type === 'transfer_out';
              return (
                <div
                  key={tx.id}
                  className="transaction-row px-5 py-3 flex items-center justify-between gap-4 text-xs"
                  role={isEditing ? undefined : 'button'}
                  tabIndex={isEditing ? undefined : 0}
                  aria-label={isEditing ? undefined : `Edit transaction: ${tx.notes || (tx.categoryId ? catMap.get(tx.categoryId) : tx.type.replace('_', ' '))}`}
                  onClick={() => {
                    if (isEditing) return;
                    setEditingTxId(tx.id);
                    setEditAmount((tx.amountLaari / 100).toString());
                    setEditNotes(tx.notes ?? '');
                  }}
                  onKeyDown={(event) => {
                    if (!isEditing && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      setEditingTxId(tx.id);
                      setEditAmount((tx.amountLaari / 100).toString());
                      setEditNotes(tx.notes ?? '');
                    }
                  }}
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="w-28 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 tabular-nums"
                      />
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1"
                      />
                      <button
                        onClick={() => handleSaveEdit(tx.id)}
                        className="rounded-lg bg-emerald-600 text-white px-2.5 py-1 font-medium inline-flex items-center gap-1"
                      >
                        <Check className="h-3 w-3" /> Save
                      </button>
                      <button onClick={(event) => { event.stopPropagation(); setEditingTxId(null); }} className="text-slate-500 px-2 py-1">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-zinc-100 truncate">
                          {tx.notes || (tx.categoryId ? catMap.get(tx.categoryId) : tx.type.replace('_', ' '))}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {tx.occurredAt} · {accMap.get(tx.accountId) ?? 'Account'}
                          {tx.categoryId && catMap.get(tx.categoryId) ? ` · ${catMap.get(tx.categoryId)}` : ''}
                          {isTransfer ? ' · Transfer' : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`font-semibold tabular-nums ${
                            isTransfer
                              ? 'text-slate-500 dark:text-zinc-400'
                              : isPositive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-zinc-100'
                          }`}
                        >
                          {isTransfer ? '' : isPositive ? '+' : '−'}
                          {formatMvr(tx.amountLaari, { masked })}
                        </span>
                        {!isTransfer && tx.type !== 'adjustment' && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                setEditingTxId(tx.id);
                                setEditAmount((tx.amountLaari / 100).toString());
                                setEditNotes(tx.notes ?? '');
                              }}
                              title="Edit"
                              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={(event) => { event.stopPropagation(); handleDeleteTx(tx.id); }}
                              title="Delete (can be undone in Audit Trail)"
                              className="p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
