import { useEffect, useState } from 'react';
import { formatMvr, mvrToLaari, type WorkspaceMode } from '@finance/engine';
import { Check, X } from 'lucide-react';
import { apiFetch, type AllocationRecommendation, type SnapshotResponse } from '../api';

interface QuickEntryModalProps {
  initialTab: 'trip' | 'expense' | 'transfer';
  snapshot: SnapshotResponse;
  mode: WorkspaceMode;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function QuickEntryModal({ initialTab, snapshot, mode, onClose, onSaved }: QuickEntryModalProps) {
  const importParams = new URLSearchParams(window.location.search);
  const imported = importParams.get('tripImport') === '1';
  const externalTripId = importParams.get('tripId') ?? '';
  const [tab, setTab] = useState<'trip' | 'other_income' | 'expense' | 'transfer'>(initialTab);
  const [amount, setAmount] = useState(imported ? (importParams.get('fare') ?? '') : '');
  const [accountId, setAccountId] = useState(snapshot.accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(snapshot.accounts[3]?.id ?? snapshot.accounts[1]?.id ?? '');
  const [receivedNow, setReceivedNow] = useState(imported ? importParams.get('paid') !== '0' : true);
  const [showDetailed, setShowDetailed] = useState(imported);
  const [destination, setDestination] = useState(importParams.get('destination') ?? '');
  const [distanceKm, setDistanceKm] = useState(importParams.get('distanceKm') ?? '');
  const [durationMins, setDurationMins] = useState(importParams.get('duration') ?? '');
  const [sourceName] = useState(importParams.get('sourceName') || 'Trip Calculator');
  const [categoryId, setCategoryId] = useState(
    snapshot.categories.find((c) => c.kind === 'work_expense' || c.kind === 'personal_expense')?.id ?? ''
  );
  const [incomeCategoryId, setIncomeCategoryId] = useState(snapshot.categories.find((c) => c.kind === 'income' && c.name === 'Other Income / Gift')?.id ?? snapshot.categories.find((c) => c.kind === 'income')?.id ?? '');
  const [debtId, setDebtId] = useState(snapshot.debts.find((d) => !d.isSettled && d.outstandingLaari > 0)?.id ?? '');
  const [date, setDate] = useState(imported ? (importParams.get('date') || snapshot.today) : snapshot.today);
  const [notes, setNotes] = useState(importParams.get('notes') ?? '');

  useEffect(() => {
    if (!imported) return;
    const url = new URL(window.location.href);
    ['tripImport', 'tripId', 'fare', 'date', 'destination', 'distanceKm', 'duration', 'paid', 'sourceName', 'notes']
      .forEach((key) => url.searchParams.delete(key));
    window.history.replaceState({}, '', url.toString());
  }, []);
  const [error, setError] = useState('');
  const [duplicatePrompt, setDuplicatePrompt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recommendation, setRecommendation] = useState<AllocationRecommendation | null>(null);
  const [allocDraft, setAllocDraft] = useState<Record<string, number>>({});

  const expenseCategories = snapshot.categories.filter((c) => c.kind !== 'income');
  const otherIncomeCategories = snapshot.categories.filter((c) => c.kind === 'income' && c.name !== 'Trip Income');
  const selectedCategory = snapshot.categories.find((c) => c.id === categoryId);
  const isDebtPayment = selectedCategory?.kind === 'debt';
  const openDebts = snapshot.debts.filter((d) => !d.isSettled && d.outstandingLaari > 0);

  const submitTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiFetch<{ recommendation: AllocationRecommendation | null }>('/api/trips', {
        method: 'POST',
        mode,
        body: JSON.stringify({
          fareLaari: mvrToLaari(Number(amount)),
          receivedNow,
          accountId: receivedNow ? accountId : undefined,
          destination: destination || undefined,
          distanceKm: distanceKm ? Number(distanceKm) : undefined,
          durationMins: durationMins ? Number(durationMins) : undefined,
          earnedAt: date,
          sourceName: sourceName || 'Trip Calculator',
          externalTripId: externalTripId || undefined,
          notes: notes || undefined,
        }),
      });
      if (res.recommendation && res.recommendation.items.some((i) => i.targetType === 'reserve' && i.targetId)) {
        const draft: Record<string, number> = {};
        for (const item of res.recommendation.items) {
          if (item.targetType === 'reserve' && item.targetId) {
            draft[item.targetId] = item.recommendedLaari;
          }
        }
        setAllocDraft(draft);
        setRecommendation(res.recommendation);
      } else {
        await onSaved();
        onClose();
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitOtherIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiFetch('/api/transactions', {
        method: 'POST',
        mode,
        body: JSON.stringify({
          accountId,
          type: 'income',
          amountLaari: mvrToLaari(Number(amount)),
          categoryId: incomeCategoryId || null,
          occurredAt: date,
          notes: notes || undefined,
          isUnexpected: true,
        }),
      });
      await onSaved();
      onClose();
    } catch (err: any) {
      if (err.status === 409 && err.data?.duplicateWarning) setDuplicatePrompt(true);
      else setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitExpense = async (forceDuplicate = false) => {
    setError('');
    setSaving(true);
    try {
      if (isDebtPayment) {
        if (!debtId || !openDebts.some((debt) => debt.id === debtId)) {
          throw new Error('Select an outstanding debt to repay.');
        }
        await apiFetch(`/api/debts/${debtId}/repay`, {
          method: 'POST',
          mode,
          body: JSON.stringify({
            accountId,
            amountLaari: mvrToLaari(Number(amount)),
            paidAt: date,
            notes: notes || undefined,
          }),
        });
        await onSaved();
        onClose();
        return;
      }
      await apiFetch('/api/transactions', {
        method: 'POST',
        mode,
        body: JSON.stringify({
          accountId,
          type: 'expense',
          amountLaari: mvrToLaari(Number(amount)),
          categoryId: categoryId || null,
          occurredAt: date,
          notes: notes || undefined,
          forceDuplicate,
        }),
      });
      await onSaved();
      onClose();
    } catch (err: any) {
      if (err.status === 409 && err.data?.duplicateWarning) {
        setDuplicatePrompt(true);
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiFetch('/api/transfers', {
        method: 'POST',
        mode,
        body: JSON.stringify({
          fromAccountId: accountId,
          toAccountId,
          amountLaari: mvrToLaari(Number(amount)),
          occurredAt: date,
          notes: notes || undefined,
        }),
      });
      await onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const approveAllocations = async () => {
    setSaving(true);
    try {
      const allocations = Object.entries(allocDraft)
        .filter(([, delta]) => delta > 0)
        .map(([reserveId, deltaLaari]) => ({ reserveId, deltaLaari, reason: 'Approved from trip income' }));
      if (allocations.length > 0) {
        await apiFetch('/api/reserves/allocate', {
          method: 'POST',
          mode,
          body: JSON.stringify({ allocations }),
        });
      }
      await onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="quick-entry-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
      <div className="quick-entry-panel w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-xl"
        onPointerDownCapture={(event) => {
          const target = event.target;
          const active = document.activeElement;
          if (target instanceof HTMLButtonElement && target.type === "button" &&
              (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) {
            event.preventDefault();
          }
        }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            {recommendation ? 'Suggested Income Allocation' : 'Quick Entry'}
          </h2>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        {recommendation ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Trip payment of <span className="font-semibold text-slate-900 dark:text-zinc-100">{formatMvr(recommendation.totalIncomeLaari)}</span> recorded. Review and approve suggested reserve allocations (virtual buckets only—never moves bank money):
            </p>
            <div className="space-y-2.5">
              {recommendation.items.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3 text-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-zinc-100">{item.label}</div>
                    <div className="text-slate-500 dark:text-zinc-400">{item.reason}</div>
                  </div>
                  {item.targetType === 'reserve' && item.targetId ? (
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={Math.round((allocDraft[item.targetId] ?? 0) / 100)}
                      onChange={(e) =>
                        setAllocDraft((prev) => ({
                          ...prev,
                          [item.targetId!]: mvrToLaari(Number(e.target.value || 0)),
                        }))
                      }
                      className="w-24 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 text-right tabular-nums"
                    />
                  ) : (
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                      {formatMvr(item.recommendedLaari)}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                onClick={approveAllocations}
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5e6ad2] hover:bg-[#4f5bc4] text-white py-2.5 text-xs font-medium"
              >
                <Check className="h-4 w-4" />
                Approve Allocations
              </button>
              <button
                onClick={async () => {
                  await onSaved();
                  onClose();
                }}
                className="rounded-xl border border-slate-200 dark:border-zinc-700 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                Skip
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="quick-entry-tabs grid grid-cols-4 gap-1 rounded-xl bg-slate-100 dark:bg-zinc-800 p-1 mb-5">
              {(['trip', 'other_income', 'expense', 'transfer'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setError('');
                    setDuplicatePrompt(false);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                    tab === t
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  {t === 'trip' ? 'Trip Income' : t === 'other_income' ? 'Other Income' : t === 'expense' ? 'Expense' : 'Transfer'}
                </button>
              ))}
            </div>

            {tab === 'trip' && (
              <form onSubmit={submitTrip} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Fare (MVR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 950"
                    className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-lg font-semibold tabular-nums text-slate-900 dark:text-zinc-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setReceivedNow(true)}
                    className={`quick-entry-status-button rounded-xl border py-2 px-3 text-xs font-medium transition ${
                      receivedNow
                        ? 'is-selected'
                        : ''
                    }`}
                  >
                    Received Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceivedNow(false)}
                    className={`quick-entry-status-button rounded-xl border py-2 px-3 text-xs font-medium transition ${
                      !receivedNow
                        ? 'is-selected'
                        : ''
                    }`}
                  >
                    Earned, Awaiting Payment
                  </button>
                </div>

                {receivedNow && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Received Into</label>
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100"
                    >
                      {snapshot.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowDetailed((v) => !v)}
                  className="text-xs text-slate-500 dark:text-zinc-400 hover:underline"
                >
                  {showDetailed ? '− Hide optional trip details' : '+ Add destination, distance, hours, or date'}
                </button>

                {showDetailed && (
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="Destination"
                      className="col-span-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(e.target.value)}
                      placeholder="Distance (km)"
                      className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      value={durationMins}
                      onChange={(e) => setDurationMins(e.target.value)}
                      placeholder="Duration (mins)"
                      className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    />
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="col-span-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    />
                  </div>
                )}

                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="quick-entry-primary w-full rounded-xl bg-slate-900 dark:bg-[#5e6ad2] text-white py-2.5 text-xs font-medium"
                >
                  {saving ? 'Saving...' : 'Save Trip'}
                </button>
              </form>
            )}

            {tab === 'other_income' && (
              <form onSubmit={submitOtherIncome} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Amount (MVR)</label>
                  <input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 500" className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-lg font-semibold tabular-nums" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Received Into</label>
                    <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs">
                      {snapshot.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Source</label>
                    <select value={incomeCategoryId} onChange={(e) => setIncomeCategoryId(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs">
                      {otherIncomeCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs" />
                  <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs" />
                </div>
                {duplicatePrompt && <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-2"><p>A matching income entry already exists.</p><button type="button" onClick={async () => { setDuplicatePrompt(false); setSaving(true); try { await apiFetch('/api/transactions', { method: 'POST', mode, body: JSON.stringify({ accountId, type: 'income', amountLaari: mvrToLaari(Number(amount)), categoryId: incomeCategoryId || null, occurredAt: date, notes: notes || undefined, isUnexpected: true, forceDuplicate: true }) }); await onSaved(); onClose(); } catch (err: any) { setError(err.message); } finally { setSaving(false); } }} className="rounded-lg bg-amber-600 text-white px-3 py-1.5 font-medium">Save Anyway</button></div>}
                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
                <button type="submit" disabled={saving || otherIncomeCategories.length === 0} className="quick-entry-primary w-full rounded-xl bg-slate-900 dark:bg-[#5e6ad2] text-white py-2.5 text-xs font-medium">{saving ? 'Saving...' : 'Record Other Income'}</button>
              </form>
            )}

            {tab === 'expense' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitExpense(false);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Amount (MVR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 250"
                    className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-lg font-semibold tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Paid From</label>
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    >
                      {snapshot.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Category</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    >
                      {expenseCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {isDebtPayment && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Debt being repaid</label>
                    <select
                      required
                      value={debtId}
                      onChange={(e) => setDebtId(e.target.value)}
                      disabled={openDebts.length === 0}
                      className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    >
                      {openDebts.length === 0 ? (
                        <option value="">No outstanding debts</option>
                      ) : (
                        openDebts.map((debt) => (
                          <option key={debt.id} value={debt.id}>
                            {debt.creditorNickname || debt.creditorName} — {formatMvr(debt.outstandingLaari)} outstanding
                          </option>
                        ))
                      )}
                    </select>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      This records a debt repayment and updates the debt balance directly. It won't be counted as an ordinary expense.
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notes (optional)"
                    className="rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>

                {duplicatePrompt && (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-2">
                    <p>A matching expense for this account, amount, and date already exists.</p>
                    <button
                      type="button"
                      onClick={() => submitExpense(true)}
                      className="rounded-lg bg-amber-600 text-white px-3 py-1.5 font-medium"
                    >
                      Save Anyway
                    </button>
                  </div>
                )}

                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
                <button
                  type="submit"
                  disabled={saving || (isDebtPayment && openDebts.length === 0)}
                  className="quick-entry-primary w-full rounded-xl bg-slate-900 dark:bg-[#5e6ad2] text-white py-2.5 text-xs font-medium"
                >
                  {saving ? 'Saving...' : isDebtPayment ? 'Record Debt Payment' : 'Record Expense'}
                </button>
              </form>
            )}

            {tab === 'transfer' && (
              <form onSubmit={submitTransfer} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">Amount (MVR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-lg font-semibold tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">From</label>
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    >
                      {snapshot.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">To</label>
                    <select
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    >
                      {snapshot.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Transfers (including bank-to-cash withdrawals) do not count as income or spending.
                </p>
                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-slate-900 dark:bg-[#5e6ad2] dark:hover:bg-[#737fe0] text-white py-2.5 text-xs font-medium"
                >
                  {saving ? 'Transferring...' : 'Record Transfer'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
