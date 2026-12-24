import { useCallback, useEffect, useState } from 'react';
import type { WorkspaceMode } from '@finance/engine';
import {
  BarChart3,
  CalendarDays,
  Eye,
  EyeOff,
  LayoutDashboard,
  WalletCards,
  Lock,
  Plus,
  Settings,
} from 'lucide-react';
import { apiFetch, type SnapshotResponse } from './api';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { ActivityView } from './components/ActivityView';
import { PlanView } from './components/PlanView';
import { InsightsView } from './components/InsightsView';
import { SettingsView } from './components/SettingsView';
import { QuickEntryModal } from './components/QuickEntryModal';
import { OnboardingModal } from './components/OnboardingModal';

type NavTab = 'dashboard' | 'activity' | 'plan' | 'insights' | 'settings';

function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="loading-skeleton" aria-hidden="true">
        <div className="skeleton-header"><span className="skeleton-brand" /><span className="skeleton-avatar" /></div>
        <div className="skeleton-hero"><span className="skeleton-line skeleton-short" /><span className="skeleton-value" /><span className="skeleton-line skeleton-medium" /></div>
        <div className="skeleton-cards"><span /><span /><span /></div>
        <div className="skeleton-list"><span className="skeleton-line skeleton-medium" /><span /><span /><span /></div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  const [user, setUser] = useState<{ id: string; username: string; email: string } | null>(null);
  const [mode, setMode] = useState<WorkspaceMode>('real');
  const [tab, setTab] = useState<NavTab>('dashboard');
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [masked, setMasked] = useState(false);
  const [pinLocked, setPinLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [quickModal, setQuickModal] = useState<'trip' | 'expense' | 'transfer' | null>(null);

  const loadSnapshot = useCallback(async (targetMode: WorkspaceMode) => {
    const data = await apiFetch<SnapshotResponse>('/api/snapshot', { mode: targetMode });
    setSnapshot(data);
    setMasked(data.settings.maskBalances);
  }, []);

  useEffect(() => {
    apiFetch<{ hasUser: boolean; user: any }>('/api/auth/status')
      .then((res) => {
        setHasUser(res.hasUser);
        setUser(res.user);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  // Refresh the dashboard snapshot whenever the user returns to Home so its
  // generated insights and reminders reflect the latest saved records.
  useEffect(() => {
    if (user && tab === 'dashboard') {
      loadSnapshot(mode).catch(() => {});
    }
  }, [user, mode, tab, loadSnapshot]);

  // Open a prefilled Trip Income entry when arriving from Trip Calculator.
  useEffect(() => {
    if (user && snapshot && new URLSearchParams(window.location.search).get('tripImport') === '1') {
      setQuickModal('trip');
    }
  }, [user, snapshot]);

  // Theme application (Light / Dark / System)
  useEffect(() => {
    const theme = snapshot?.settings.theme ?? 'system';
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
      root.classList.toggle('dark', isDark);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [snapshot?.settings.theme]);

  // Inactivity auto-lock when PIN is enabled
  useEffect(() => {
    if (!snapshot?.settings.hasPin || pinLocked) return;
    const ms = (snapshot.settings.inactivityLockMinutes ?? 10) * 60 * 1000;
    let timer = window.setTimeout(() => setPinLocked(true), ms);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setPinLocked(true), ms);
    };
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [snapshot?.settings.hasPin, snapshot?.settings.inactivityLockMinutes, pinLocked]);

  const toggleMask = async () => {
    const next = !masked;
    setMasked(next);
    await apiFetch('/api/settings', {
      method: 'PATCH',
      mode,
      body: JSON.stringify({ maskBalances: next }),
    }).catch(() => {});
  };

  const handleUnlockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    const res = await apiFetch<{ valid: boolean }>('/api/settings/verify-pin', {
      method: 'POST',
      mode,
      body: JSON.stringify({ pin: pinInput }),
    });
    if (res.valid) {
      setPinLocked(false);
      setPinInput('');
    } else {
      setPinError('Incorrect PIN');
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setSnapshot(null);
  };

  if (!authChecked) {
    return (
      <LoadingScreen label="Loading workspace" />
    );
  }

  if (!user) {
    return (
      <AuthScreen
        hasUser={hasUser}
        onAuthenticated={(u) => {
          setHasUser(true);
          setUser(u);
        }}
      />
    );
  }

  if (!snapshot) {
    return (
      <LoadingScreen label="Loading your finances" />
    );
  }

  if (pinLocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-zinc-950 px-4">
        <form
          onSubmit={handleUnlockPin}
          className="w-full max-w-xs rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 text-center"
        >
          <Lock className="h-6 w-6 mx-auto text-emerald-600" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Workspace Locked</h2>
          <input
            type="password"
            autoFocus
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter PIN"
            className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-center text-sm"
          />
          {pinError && <p className="text-xs text-rose-500">{pinError}</p>}
          <button type="submit" className="w-full rounded-xl bg-slate-900 dark:bg-emerald-600 text-white py-2 text-xs font-medium">
            Unlock
          </button>
        </form>
      </div>
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: any }> = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'plan', label: 'Plan', icon: CalendarDays },
    { id: 'activity', label: 'Accounts', icon: WalletCards },
    { id: 'insights', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'More', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 pb-20 md:pb-0 md:pl-60">
      {/* Unmistakable Demo Mode Banner */}
      {mode === 'demo' && (
        <div className="sticky top-0 z-40 bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-between">
          <span>DEMO MODE — Sample Maldivian data. Real balances are completely untouched.</span>
          <button
            onClick={() => setMode('real')}
            className="rounded-lg bg-slate-950 text-white px-2.5 py-0.5 text-[11px]"
          >
            Exit Demo
          </button>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:w-60 border-r border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-6 justify-between">
        <div>
          <div className="px-2 mb-6">
            <div className="text-sm font-semibold tracking-tight">Rufiyaa Ledger</div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400">
              {mode === 'demo' ? 'Demo Workspace' : 'Personal Finance (MVR)'}
            </div>
          </div>

          <button
            onClick={() => setQuickModal('trip')}
            className="w-full mb-5 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white py-2.5 text-xs font-medium transition"
          >
            <Plus className="h-4 w-4" /> Quick Entry
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                    active
                      ? 'bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-50'
                      : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-slate-100 dark:border-zinc-800 pt-4">
          <button
            onClick={toggleMask}
            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800/50"
          >
            {masked ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            {masked ? 'Show Balances' : 'Hide Balances'}
          </button>
          <button
            onClick={() => setMode(mode === 'real' ? 'demo' : 'real')}
            className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:text-zinc-300"
          >
            {mode === 'real' ? 'Try Demo Mode' : 'Return to Real Data'}
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div>
          <div className="text-sm font-semibold">Rufiyaa Ledger</div>
          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
            Cycle {snapshot.cycle.startDate} – {snapshot.cycle.endDate}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={toggleMask} className="p-2 rounded-xl border border-slate-200 dark:border-zinc-800">
            {masked ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main key={tab} className="app-screen max-w-5xl mx-auto px-4 sm:px-6 py-6">
        {tab === 'dashboard' && (
          <DashboardView
            snapshot={snapshot}
            masked={masked}
            onQuickAction={(t) => setQuickModal(t)}
            onNavigate={(t) => setTab(t)}
          />
        )}
        {tab === 'activity' && (
          <ActivityView snapshot={snapshot} mode={mode} masked={masked} onRefresh={() => loadSnapshot(mode)} />
        )}
        {tab === 'plan' && (
          <PlanView snapshot={snapshot} mode={mode} masked={masked} onRefresh={() => loadSnapshot(mode)} />
        )}
        {tab === 'insights' && (
          <InsightsView snapshot={snapshot} mode={mode} masked={masked} onRefresh={() => loadSnapshot(mode)} />
        )}
        {tab === 'settings' && (
          <SettingsView
            snapshot={snapshot}
            mode={mode}
            onModeChange={(m) => setMode(m)}
            onRefresh={() => loadSnapshot(mode)}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="mobile-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-16 py-2 text-[10px] font-medium transition-colors ${
                active ? 'is-active' : ''
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.35 : 1.8} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        aria-label="Add transaction"
        className="mobile-add-button md:hidden fixed z-40"
        onClick={() => {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(8);
          setQuickModal('trip');
        }}
      >
        <Plus className="h-6 w-6" />
        <span>Add</span>
      </button>

      {quickModal && (
        <QuickEntryModal
          initialTab={quickModal}
          snapshot={snapshot}
          mode={mode}
          onClose={() => setQuickModal(null)}
          onSaved={() => loadSnapshot(mode)}
        />
      )}

      {mode === 'real' && !snapshot.settings.onboardingCompleted && (
        <OnboardingModal snapshot={snapshot} onComplete={() => loadSnapshot('real')} />
      )}
    </div>
  );
}

export default App;
