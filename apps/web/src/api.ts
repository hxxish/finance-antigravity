import type {
  Account,
  AllocationRecommendation,
  Category,
  Debt,
  DebtPayment,
  FinancialInsight,
  LiquidBalanceSummary,
  PeriodReport,
  RecurringRule,
  Reserve,
  SafeToSpendResult,
  SavingsGoal,
  Transaction,
  Trip,
  WorkspaceMode,
} from '@finance/engine';

export interface SnapshotResponse {
  workspaceMode: WorkspaceMode;
  today: string;
  cycle: { startDate: string; endDate: string };
  settings: {
    budgetAnchorDay: number;
    theme: 'light' | 'dark' | 'system';
    maskBalances: boolean;
    hasPin: boolean;
    inactivityLockMinutes: number;
    debtAllocationPct: number;
    savingsAllocationPct: number;
    onboardingCompleted: boolean;
  };
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  trips: Trip[];
  reserves: Array<Reserve & { isRecurring: boolean; recurrenceFrequency: 'weekly' | 'monthly' | 'yearly' | null; nextDueAt: string | null; showOnCalendar: boolean }>;
  debts: Debt[];
  debtPayments: DebtPayment[];
  savingsGoals: SavingsGoal[];
  recurringRules: RecurringRule[];
  subscriptions: Array<{
    id: string;
    name: string;
    amount_laari: number;
    frequency: 'weekly' | 'monthly' | 'yearly';
    next_renewal_at: string;
    is_active: number;
    notes?: string;
  }>;
  summary: {
    liquid: LiquidBalanceSummary;
    pending: { totalPendingLaari: number; pendingCount: number };
    safeToSpend: SafeToSpendResult;
    debtMetrics: {
      totalOriginalLaari: number;
      totalOutstandingLaari: number;
      totalRepaidLaari: number;
      progressPct: number;
      estimatedDebtFreeMonths: number | null;
    };
    netWorth: {
      actualLiquidLaari: number;
      nonLiquidAssetsLaari: number;
      totalDebtLaari: number;
      netWorthLaari: number;
    };
    monthlyReport: PeriodReport;
    todayReport: PeriodReport;
    insights: FinancialInsight[];
  };
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export async function apiFetch<T = any>(
  path: string,
  opts: Omit<RequestInit, 'mode'> & { mode?: WorkspaceMode } = {}
): Promise<T> {
  const { mode = 'real', headers, ...rest } = opts;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Workspace-Mode': mode,
      ...(headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || `Request failed (${res.status})`) as Error & {
      status?: number;
      data?: any;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export type { AllocationRecommendation };
