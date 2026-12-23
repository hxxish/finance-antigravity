export type WorkspaceMode = 'real' | 'demo';

export type ConfidenceLevel = 'confirmed' | 'estimated' | 'unknown' | 'outdated';

export type AccountType = 'bank_bml' | 'bank_mib' | 'cash' | 'other';

export interface Account {
  id: string;
  name: string;
  accountType: AccountType;
  purpose?: string | null;
  balanceLaari: number;
  isConfirmed: boolean;
  lastVerifiedAt: string | null;
}

export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer_out'
  | 'transfer_in'
  | 'debt_repayment'
  | 'adjustment';

export type CategoryKind = 'income' | 'work_expense' | 'personal_expense' | 'debt' | 'charity';

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  isEssential: boolean;
  estimatedMonthlyLaari: number;
}

export interface Transaction {
  id: string;
  accountId: string;
  type: TransactionType;
  amountLaari: number;
  categoryId: string | null;
  transferGroupId?: string | null;
  occurredAt: string; // YYYY-MM-DD or ISO
  isConfirmed: boolean;
  notes?: string | null;
  isDeleted?: boolean;
}

export type TripStatus = 'earned_pending' | 'partial' | 'received' | 'cancelled';

export interface Trip {
  id: string;
  fareLaari: number;
  paidLaari: number;
  status: TripStatus;
  sourceName: string;
  destination?: string | null;
  distanceKm?: number | null;
  durationMins?: number | null;
  earnedAt: string;
  paidAt?: string | null;
}

export type ReserveKind =
  | 'essential_bill'
  | 'work_cost'
  | 'groceries'
  | 'debt_bucket'
  | 'savings_bucket'
  | 'discretionary';

export interface Reserve {
  id: string;
  name: string;
  kind: ReserveKind;
  targetLaari: number;
  allocatedLaari: number;
  isEssential: boolean;
  dueDay?: number | null;
  linkedAccountId?: string | null;
  priority: number;
  carryForward: boolean;
}

export type DebtUrgency = 'flexible' | 'moderate' | 'urgent';

export interface Debt {
  id: string;
  creditorName: string;
  creditorNickname?: string | null;
  originalLaari: number;
  outstandingLaari: number;
  urgency: DebtUrgency;
  plannedMonthlyLaari: number;
  isSettled: boolean;
}

export interface DebtPayment {
  id: string;
  debtId: string;
  amountLaari: number;
  paidAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetLaari: number;
  currentLaari: number;
  plannedMonthlyLaari: number;
  linkedAccountId?: string | null;
  priority: number;
  isEmergencyFund: boolean;
}

export interface RecurringRule {
  id: string;
  name: string;
  amountLaari: number;
  frequency: 'weekly' | 'monthly' | 'yearly';
  dueDay: number;
  isEssential: boolean;
  isConfirmed: boolean;
  lastPaidAt?: string | null;
  nextDueAt: string;
  isActive: boolean;
}

export interface Subscription {
  id: string;
  name: string;
  amountLaari: number;
  frequency: 'weekly' | 'monthly' | 'yearly';
  nextRenewalAt: string;
  isActive: boolean;
}

export interface LiquidBalanceSummary {
  totalLaari: number;
  confirmedLaari: number;
  estimatedLaari: number;
  confidence: ConfidenceLevel;
  staleAccountIds: string[];
}

export interface SafeToSpendResult {
  actualLiquidLaari: number;
  totalReservedEssentialLaari: number;
  remainingPlannedDebtLaari: number;
  remainingPlannedSavingsLaari: number;
  safeToSpendLaari: number;
  isNegative: boolean;
  shortfallLaari: number;
  underfundedReserves: Array<{
    reserveId: string;
    name: string;
    shortfallLaari: number;
    dueDay?: number | null;
  }>;
  atRiskObligations: Array<{
    id: string;
    name: string;
    amountLaari: number;
    nextDueAt: string;
  }>;
  recoverySuggestions: string[];
}

export interface AllocationRecommendationItem {
  targetType: 'reserve' | 'debt' | 'savings' | 'safe_to_spend';
  targetId: string | null;
  label: string;
  recommendedLaari: number;
  reason: string;
}

export interface AllocationRecommendation {
  totalIncomeLaari: number;
  isUnexpected: boolean;
  items: AllocationRecommendationItem[];
}

export interface PeriodReport {
  startDate: string;
  endDate: string;
  receivedIncomeLaari: number;
  earnedIncomeLaari: number;
  pendingIncomeLaari: number;
  workExpensesLaari: number;
  personalExpensesLaari: number;
  debtRepaymentsLaari: number;
  charityLaari: number;
  netCashFlowLaari: number;
  netWorkProfitLaari: number;
  bestEarningDay: { date: string; amountLaari: number } | null;
  worstEarningDay: { date: string; amountLaari: number } | null;
}

export interface FinancialInsight {
  id: string;
  severity: 'info' | 'warning' | 'critical' | 'positive';
  title: string;
  summary: string;
  detail: string;
}
