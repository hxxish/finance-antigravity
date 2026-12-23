import { useState } from 'react';
import { mvrToLaari } from '@finance/engine';
import { apiFetch, type SnapshotResponse } from '../api';

interface OnboardingModalProps {
  snapshot: SnapshotResponse;
  onComplete: () => void;
}

export function OnboardingModal({ snapshot, onComplete }: OnboardingModalProps) {
  const [balances, setBalances] = useState<Record<string, string>>(
    Object.fromEntries(snapshot.accounts.map((a) => [a.id, '']))
  );
  const [anchorDay, setAnchorDay] = useState(snapshot.settings.budgetAnchorDay);
  const [seedBaselineReserves, setSeedBaselineReserves] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleFinish = async (skip: boolean) => {
    setSaving(true);
    try {
      if (!skip) {
        for (const acc of snapshot.accounts) {
          const val = balances[acc.id];
          if (val !== '' && !Number.isNaN(Number(val))) {
            await apiFetch(`/api/accounts/${acc.id}/reconcile`, {
              method: 'POST',
              mode: 'real',
              body: JSON.stringify({
                balanceLaari: mvrToLaari(Number(val)),
                isConfirmed: acc.accountType !== 'cash',
                notes: 'Initial onboarding balance',
              }),
            });
          }
        }
        if (seedBaselineReserves && snapshot.reserves.length === 0) {
          const mib1 = snapshot.accounts.find((a) => a.name.includes('MIB Account 1'))?.id ?? null;
          const bml = snapshot.accounts.find((a) => a.accountType === 'bank_bml')?.id ?? null;
          const defaults = [
            { name: 'Apartment Rent', kind: 'essential_bill', targetLaari: mvrToLaari(10000), dueDay: 10, linkedAccountId: mib1 },
            { name: 'Pickup Rental', kind: 'essential_bill', targetLaari: mvrToLaari(10000), dueDay: 31, linkedAccountId: mib1 },
            { name: 'Pickup Fuel', kind: 'work_cost', targetLaari: mvrToLaari(1800), dueDay: 15, linkedAccountId: bml },
            { name: 'Groceries & Phone', kind: 'groceries', targetLaari: mvrToLaari(5400), dueDay: 10, linkedAccountId: bml },
          ];
          for (const d of defaults) {
            await apiFetch('/api/reserves', { method: 'POST', mode: 'real', body: JSON.stringify(d) });
          }
        }
      }
      await apiFetch('/api/settings', {
        method: 'PATCH',
        mode: 'real',
        body: JSON.stringify({ budgetAnchorDay: anchorDay, onboardingCompleted: true }),
      });
      onComplete();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">Welcome to Rufiyaa Ledger</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Enter your actual current balances below (or leave blank to verify later). We never invent balances or transaction history.
          </p>
        </div>

        <div className="space-y-3">
          {snapshot.accounts.map((acc) => (
            <div key={acc.id} className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-800 dark:text-zinc-200">{acc.name}</span>
              <input
                type="number"
                step="0.01"
                value={balances[acc.id] ?? ''}
                onChange={(e) => setBalances((p) => ({ ...p, [acc.id]: e.target.value }))}
                placeholder="Actual MVR (optional)"
                className="w-44 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-right tabular-nums"
              />
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/50 p-3.5 text-xs space-y-2">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={seedBaselineReserves}
              onChange={(e) => setSeedBaselineReserves(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Pre-create suggested monthly reserves from your brief (<strong>Estimated</strong>: Pickup MVR 10,000, Rent MVR 10,000, Fuel MVR 1,800, Groceries &amp; Phone MVR 5,400 — editable anytime).
            </span>
          </label>
          <div className="flex items-center justify-between pt-1">
            <span className="text-slate-600 dark:text-zinc-400">Monthly budget anchor day</span>
            <input
              type="number"
              min="1"
              max="28"
              value={anchorDay}
              onChange={(e) => setAnchorDay(Number(e.target.value))}
              className="w-20 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 text-right"
            />
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            onClick={() => handleFinish(false)}
            disabled={saving}
            className="flex-1 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white py-2.5 text-xs font-medium"
          >
            {saving ? 'Saving...' : 'Save & Enter Workspace'}
          </button>
          <button
            onClick={() => handleFinish(true)}
            disabled={saving}
            className="rounded-xl border border-slate-200 dark:border-zinc-700 px-4 py-2.5 text-xs font-medium"
          >
            Skip for Now
          </button>
        </div>
      </div>
    </div>
  );
}
