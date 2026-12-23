import { useEffect, useState } from 'react';
import type { WorkspaceMode } from '@finance/engine';
import { Download, RotateCcw, Shield, Upload } from 'lucide-react';
import { apiFetch, type SnapshotResponse } from '../api';

interface SettingsViewProps {
  snapshot: SnapshotResponse;
  mode: WorkspaceMode;
  onModeChange: (m: WorkspaceMode) => void;
  onRefresh: () => void;
  onLogout: () => void;
}

export function SettingsView({ snapshot, mode, onModeChange, onRefresh, onLogout }: SettingsViewProps) {
  const [anchorDay, setAnchorDay] = useState(snapshot.settings.budgetAnchorDay);
  const [theme, setTheme] = useState(snapshot.settings.theme);
  const [pin, setPin] = useState('');
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    apiFetch<{ logs: any[] }>('/api/audit', { mode })
      .then((res) => setAuditLogs(res.logs))
      .catch(() => {});
  }, [mode, snapshot.transactions.length]);

  const saveSettings = async () => {
    await apiFetch('/api/settings', {
      method: 'PATCH',
      mode,
      body: JSON.stringify({
        budgetAnchorDay: anchorDay,
        theme,
        ...(pin ? { pin } : {}),
      }),
    });
    setPin('');
    setStatusMsg('Settings saved.');
    onRefresh();
  };

  const resetDemo = async () => {
    await apiFetch('/api/demo/reset', { method: 'POST', mode: 'demo' });
    setStatusMsg('Demo workspace reset with fresh Maldivian sample data.');
    onRefresh();
  };

  const exportBackup = async () => {
    const data = await apiFetch('/api/backup/export', { mode });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rufiyaa-backup-${mode}-${snapshot.today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = JSON.parse(text);
    await apiFetch('/api/backup/restore', {
      method: 'POST',
      mode,
      body: JSON.stringify({ data: parsed.data, confirmOverwrite: true }),
    });
    setStatusMsg('Backup restored safely.');
    onRefresh();
  };

  const undoLog = async (logId: string) => {
    await apiFetch(`/api/audit/${logId}/undo`, { method: 'POST', mode });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Workspace, Theme & Privacy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <Shield className="h-4 w-4 text-slate-400" />
            Preferences & Security
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-zinc-400 mb-1">Theme</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as any)}
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2"
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-zinc-400 mb-1">Budget Anchor Day (1–28)</label>
              <input
                type="number"
                min="1"
                max="28"
                value={anchorDay}
                onChange={(e) => setAnchorDay(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2"
              />
            </div>
          </div>
          <div className="text-xs">
            <label className="block text-slate-500 dark:text-zinc-400 mb-1">
              Optional App PIN Lock {snapshot.settings.hasPin ? '(Configured)' : '(Not set)'}
            </label>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter new 4–6 digit PIN"
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2"
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={saveSettings} className="rounded-xl bg-slate-900 dark:bg-emerald-600 text-white px-4 py-2 text-xs font-medium">
              Save Preferences
            </button>
            <button onClick={onLogout} className="rounded-xl border border-slate-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium">
              Sign Out
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Demo Mode & Portable Backups</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Demo records are completely isolated from your real balances. Export JSON backups anytime.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onModeChange(mode === 'real' ? 'demo' : 'real')}
              className="rounded-xl border border-slate-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-medium"
            >
              Switch to {mode === 'real' ? 'Demo Mode' : 'Real Workspace'}
            </button>
            <button
              onClick={resetDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 px-3.5 py-2 text-xs font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <button
              onClick={exportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-zinc-800 text-white px-3.5 py-2 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON Backup
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-medium cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Restore Backup
              <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
            </label>
          </div>
        </section>
      </div>

      {/* Immutable Audit Trail */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Audit Trail</h2>
        </div>
        {auditLogs.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 dark:text-zinc-400">No audit records yet.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800 max-h-80 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="px-5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium capitalize text-slate-900 dark:text-zinc-100">
                    {log.action} {log.entity_type}
                  </span>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {log.created_at} {log.reason ? `· ${log.reason}` : ''}
                  </div>
                </div>
                {log.entity_type === 'transaction' && log.action === 'delete' && (
                  <button
                    onClick={() => undoLog(log.id)}
                    className="rounded-lg border border-slate-200 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-zinc-800"
                  >
                    Restore
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
