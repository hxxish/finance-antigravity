import { daysBetween, toMaldivesDateString } from './dates';
import type {
  Account,
  AllocationRecommendation,
  AllocationRecommendationItem,
  Category,
  ConfidenceLevel,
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
} from './types';

const STALE_ACCOUNT_DAYS = 7;

export function calculateActualLiquidBalance(
  accounts: Account[],
  referenceDate: string = toMaldivesDateString()
): LiquidBalanceSummary {
  let totalLaari = 0;
  let confirmedLaari = 0;
  let estimatedLaari = 0;
  const staleAccountIds: string[] = [];

  for (const acc of accounts) {
    totalLaari += acc.balanceLaari;
    if (acc.isConfirmed) {
      confirmedLaari += acc.balanceLaari;
    } else {
      estimatedLaari += acc.balanceLaari;
    }
    if (!acc.lastVerifiedAt || daysBetween(acc.lastVerifiedAt, referenceDate) > STALE_ACCOUNT_DAYS) {
      staleAccountIds.push(acc.id);
    }
  }

  let confidence: ConfidenceLevel = 'confirmed';
  if (accounts.length === 0) {
    confidence = 'unknown';
  } else if (staleAccountIds.length > 0 && estimatedLaari > 0) {
    confidence = 'outdated';
  } else if (estimatedLaari > 0) {
    confidence = 'estimated';
  } else if (staleAccountIds.length > 0) {
    confidence = 'outdated';
  }

  return {
    totalLaari,
    confirmedLaari,
    estimatedLaari,
    confidence,
    staleAccountIds,
  };
}

export function calculatePendingIncome(trips: Trip[]): {
  totalPendingLaari: number;
  pendingCount: number;
} {
  let totalPendingLaari = 0;
  let pendingCount = 0;
  for (const trip of trips) {
    if (trip.status === 'earned_pending' || trip.status === 'partial') {
      const remaining = Math.max(0, trip.fareLaari - trip.paidLaari);
      if (remaining > 0) {
        totalPendingLaari += remaining;
        pendingCount += 1;
      }
    }
  }
  return { totalPendingLaari, pendingCount };
}

export function calculateSafeToSpend(params: {
  accounts: Account[];
  reserves: Reserve[];
  debts: Debt[];
  debtPaymentsInCycle: DebtPayment[];
  savingsGoals: SavingsGoal[];
  savingsContributedInCycleLaari: number;
  recurringRules: RecurringRule[];
  referenceDate?: string;
}): SafeToSpendResult {
  const referenceDate = params.referenceDate ?? toMaldivesDateString();
  const liquid = calculateActualLiquidBalance(params.accounts, referenceDate);

  // Essential reserves already allocated hold committed money.
  // We also check underfunded reserves so the user sees shortfalls.
  let totalReservedEssentialLaari = 0;
  const underfundedReserves: SafeToSpendResult['underfundedReserves'] = [];

  for (const res of params.reserves) {
    if (res.isEssential) {
      totalReservedEssentialLaari += res.allocatedLaari;
      if (res.targetLaari > res.allocatedLaari) {
        underfundedReserves.push({
          reserveId: res.id,
          name: res.name,
          shortfallLaari: res.targetLaari - res.allocatedLaari,
          dueDay: res.dueDay ?? null,
        });
      }
    }
  }

  const totalPlannedDebt = params.debts
    .filter((d) => !d.isSettled)
    .reduce((sum, d) => sum + Math.min(d.plannedMonthlyLaari, d.outstandingLaari), 0);
  const alreadyPaidDebtInCycle = params.debtPaymentsInCycle.reduce((sum, p) => sum + p.amountLaari, 0);
  const remainingPlannedDebtLaari = Math.max(0, totalPlannedDebt - alreadyPaidDebtInCycle);

  const totalPlannedSavings = params.savingsGoals.reduce(
    (sum, g) => sum + Math.max(0, Math.min(g.plannedMonthlyLaari, g.targetLaari - g.currentLaari)),
    0
  );
  const remainingPlannedSavingsLaari = Math.max(
    0,
    totalPlannedSavings - Math.max(0, params.savingsContributedInCycleLaari)
  );

  const safeToSpendLaari =
    liquid.totalLaari -
    totalReservedEssentialLaari -
    remainingPlannedDebtLaari -
    remainingPlannedSavingsLaari;

  const isNegative = safeToSpendLaari < 0;
  const shortfallLaari = isNegative ? Math.abs(safeToSpendLaari) : 0;

  // At-risk obligations: active essential recurring bills due within 14 days when safe-to-spend is negative or reserves are underfunded
  const atRiskObligations: SafeToSpendResult['atRiskObligations'] = [];
  for (const rule of params.recurringRules) {
    if (!rule.isActive || !rule.isEssential) continue;
    const daysUntil = daysBetween(referenceDate, rule.nextDueAt);
    if (daysUntil >= -7 && daysUntil <= 14) {
      if (isNegative || liquid.totalLaari < rule.amountLaari) {
        atRiskObligations.push({
          id: rule.id,
          name: rule.name,
          amountLaari: rule.amountLaari,
          nextDueAt: rule.nextDueAt,
        });
      }
    }
  }

  const recoverySuggestions: string[] = [];
  if (isNegative) {
    recoverySuggestions.push('Pause discretionary spending until Safe-to-Spend returns above MVR 0.');
    if (remainingPlannedDebtLaari > 0 || remainingPlannedSavingsLaari > 0) {
      recoverySuggestions.push(
        'Temporarily reduce this cycle’s planned debt/savings contributions (requires your approval).'
      );
    }
    if (atRiskObligations.length > 0) {
      recoverySuggestions.push(
        `Prioritise upcoming essential bills: ${atRiskObligations.map((o) => o.name).join(', ')}.`
      );
    }
  }

  return {
    actualLiquidLaari: liquid.totalLaari,
    totalReservedEssentialLaari,
    remainingPlannedDebtLaari,
    remainingPlannedSavingsLaari,
    safeToSpendLaari,
    isNegative,
    shortfallLaari,
    underfundedReserves,
    atRiskObligations,
    recoverySuggestions,
  };
}

export function recommendIncomeAllocation(params: {
  incomeLaari: number;
  isUnexpected?: boolean;
  safeToSpendResult: SafeToSpendResult;
  reserves: Reserve[];
  debts: Debt[];
  savingsGoals: SavingsGoal[];
  debtWeightPct?: number;
  savingsWeightPct?: number;
}): AllocationRecommendation {
  let remaining = Math.max(0, Math.round(params.incomeLaari));
  const items: AllocationRecommendationItem[] = [];

  // 1. Cover negative Safe-to-Spend shortfall first
  if (params.safeToSpendResult.isNegative && remaining > 0) {
    const cover = Math.min(remaining, params.safeToSpendResult.shortfallLaari);
    items.push({
      targetType: 'safe_to_spend',
      targetId: null,
      label: 'Cover Current Shortfall',
      recommendedLaari: cover,
      reason: 'Restores Safe-to-Spend back toward MVR 0.00 before new allocations.',
    });
    remaining -= cover;
  }

  // 2. Fund underfunded essential reserves ordered by priority / dueDay
  const essentialUnderfunded = params.reserves
    .filter((r) => r.isEssential && r.targetLaari > r.allocatedLaari)
    .sort((a, b) => (a.dueDay ?? 31) - (b.dueDay ?? 31) || a.priority - b.priority);

  for (const res of essentialUnderfunded) {
    if (remaining <= 0) break;
    const needed = res.targetLaari - res.allocatedLaari;
    const alloc = Math.min(remaining, needed);
    if (alloc > 0) {
      items.push({
        targetType: 'reserve',
        targetId: res.id,
        label: res.name,
        recommendedLaari: alloc,
        reason: res.dueDay ? `Essential reserve (due day ${res.dueDay})` : 'Essential monthly reserve',
      });
      remaining -= alloc;
    }
  }

  // 3. Debt & Savings together using configurable weights (default 60/40)
  const activeDebts = params.debts.filter((d) => !d.isSettled && d.outstandingLaari > 0);
  const activeGoals = params.savingsGoals.filter((g) => g.currentLaari < g.targetLaari);

  if (remaining > 0 && (activeDebts.length > 0 || activeGoals.length > 0)) {
    const debtWeight = params.debtWeightPct ?? 60;
    const savingsWeight = params.savingsWeightPct ?? 40;
    const totalWeight = Math.max(1, debtWeight + savingsWeight);

    // Reserve at least 30% of remaining for discretionary/safe-to-spend unless unexpected income
    const investable = params.isUnexpected ? Math.round(remaining * 0.85) : Math.round(remaining * 0.5);

    if (investable > 0) {
      let debtShare = activeDebts.length > 0 ? Math.round((investable * debtWeight) / totalWeight) : 0;
      let savingsShare = activeGoals.length > 0 ? investable - debtShare : 0;

      if (activeDebts.length > 0 && debtShare > 0) {
        const topDebt = [...activeDebts].sort((a, b) => {
          const rank = { urgent: 0, moderate: 1, flexible: 2 };
          return rank[a.urgency] - rank[b.urgency];
        })[0];
        const actualDebtAlloc = Math.min(debtShare, topDebt.outstandingLaari);
        if (actualDebtAlloc > 0) {
          items.push({
            targetType: 'debt',
            targetId: topDebt.id,
            label: `Debt: ${topDebt.creditorNickname || topDebt.creditorName}`,
            recommendedLaari: actualDebtAlloc,
            reason: `Progressing ${topDebt.urgency} debt repayment`,
          });
          remaining -= actualDebtAlloc;
        }
      }

      if (activeGoals.length > 0 && savingsShare > 0) {
        const topGoal = [...activeGoals].sort(
          (a, b) => Number(b.isEmergencyFund) - Number(a.isEmergencyFund) || a.priority - b.priority
        )[0];
        const gap = topGoal.targetLaari - topGoal.currentLaari;
        const actualSavingsAlloc = Math.min(savingsShare, gap, remaining);
        if (actualSavingsAlloc > 0) {
          items.push({
            targetType: 'savings',
            targetId: topGoal.id,
            label: `Savings: ${topGoal.name}`,
            recommendedLaari: actualSavingsAlloc,
            reason: topGoal.isEmergencyFund ? 'Building emergency buffer' : 'Savings goal contribution',
          });
          remaining -= actualSavingsAlloc;
        }
      }
    }
  }

  // 4. Remainder stays in Safe-to-Spend
  if (remaining > 0) {
    items.push({
      targetType: 'safe_to_spend',
      targetId: null,
      label: 'Safe-to-Spend',
      recommendedLaari: remaining,
      reason: 'Uncommitted liquid cash available for flexible spending',
    });
  }

  return {
    totalIncomeLaari: params.incomeLaari,
    isUnexpected: Boolean(params.isUnexpected),
    items,
  };
}

/**
 * Links one received payment across one or more pending trips (FIFO by earnedAt),
 * preventing over-allocation or double-counting.
 */
export function reconcileTripPayments(params: {
  trips: Trip[];
  paymentAmountLaari: number;
  paidAt: string;
}): {
  allocations: Array<{ tripId: string; appliedLaari: number; newStatus: Trip['status'] }>;
  unallocatedRemainderLaari: number;
} {
  let remaining = Math.max(0, Math.round(params.paymentAmountLaari));
  const pending = [...params.trips]
    .filter((t) => t.status === 'earned_pending' || t.status === 'partial')
    .sort((a, b) => a.earnedAt.localeCompare(b.earnedAt));

  const allocations: Array<{ tripId: string; appliedLaari: number; newStatus: Trip['status'] }> = [];

  for (const trip of pending) {
    if (remaining <= 0) break;
    const due = Math.max(0, trip.fareLaari - trip.paidLaari);
    if (due === 0) continue;

    const applied = Math.min(remaining, due);
    const totalPaid = trip.paidLaari + applied;
    const newStatus: Trip['status'] = totalPaid >= trip.fareLaari ? 'received' : 'partial';

    allocations.push({
      tripId: trip.id,
      appliedLaari: applied,
      newStatus,
    });
    remaining -= applied;
  }

  return {
    allocations,
    unallocatedRemainderLaari: remaining,
  };
}

export function detectDuplicateTransaction(
  candidate: Pick<Transaction, 'accountId' | 'type' | 'amountLaari' | 'occurredAt'>,
  existing: Transaction[]
): Transaction | null {
  const candidateDate = toMaldivesDateString(candidate.occurredAt);
  for (const tx of existing) {
    if (tx.isDeleted) continue;
    if (
      tx.accountId === candidate.accountId &&
      tx.type === candidate.type &&
      tx.amountLaari === candidate.amountLaari &&
      toMaldivesDateString(tx.occurredAt) === candidateDate
    ) {
      return tx;
    }
  }
  return null;
}

export function calculateDebtMetrics(
  debts: Debt[],
  payments: DebtPayment[],
  referenceDate: string = toMaldivesDateString()
): {
  totalOriginalLaari: number;
  totalOutstandingLaari: number;
  totalRepaidLaari: number;
  progressPct: number;
  estimatedDebtFreeMonths: number | null;
} {
  const totalOriginalLaari = debts.reduce((s, d) => s + d.originalLaari, 0);
  const totalOutstandingLaari = debts.reduce((s, d) => s + (d.isSettled ? 0 : d.outstandingLaari), 0);
  const totalRepaidLaari = Math.max(0, totalOriginalLaari - totalOutstandingLaari);
  const progressPct =
    totalOriginalLaari > 0 ? Math.min(100, Math.round((totalRepaidLaari / totalOriginalLaari) * 1000) / 10) : 100;

  // Calculate rolling 90-day monthly average repayment
  const recentPayments = payments.filter((p) => {
    const age = daysBetween(p.paidAt, referenceDate);
    return age >= 0 && age <= 90;
  });
  const recentSum = recentPayments.reduce((s, p) => s + p.amountLaari, 0);
  const monthlyRate = recentSum > 0 ? recentSum / 3 : debts.reduce((s, d) => s + d.plannedMonthlyLaari, 0);

  const estimatedDebtFreeMonths =
    totalOutstandingLaari === 0
      ? 0
      : monthlyRate > 0
        ? Math.ceil(totalOutstandingLaari / monthlyRate)
        : null;

  return {
    totalOriginalLaari,
    totalOutstandingLaari,
    totalRepaidLaari,
    progressPct,
    estimatedDebtFreeMonths,
  };
}

export function calculateNetWorth(params: {
  accounts: Account[];
  debts: Debt[];
  nonLiquidAssetsLaari?: number;
}): {
  actualLiquidLaari: number;
  nonLiquidAssetsLaari: number;
  totalDebtLaari: number;
  netWorthLaari: number;
} {
  const actualLiquidLaari = params.accounts.reduce((s, a) => s + a.balanceLaari, 0);
  const nonLiquidAssetsLaari = params.nonLiquidAssetsLaari ?? 0;
  const totalDebtLaari = params.debts.reduce((s, d) => s + (d.isSettled ? 0 : d.outstandingLaari), 0);
  // Savings goals are virtual allocations of money already inside `accounts`, so never added again.
  const netWorthLaari = actualLiquidLaari + nonLiquidAssetsLaari - totalDebtLaari;
  return {
    actualLiquidLaari,
    nonLiquidAssetsLaari,
    totalDebtLaari,
    netWorthLaari,
  };
}

export function generatePeriodReport(params: {
  transactions: Transaction[];
  trips: Trip[];
  categories: Category[];
  startDate: string;
  endDate: string;
}): PeriodReport {
  const catMap = new Map(params.categories.map((c) => [c.id, c]));

  let receivedIncomeLaari = 0;
  let workExpensesLaari = 0;
  let personalExpensesLaari = 0;
  let debtRepaymentsLaari = 0;
  let charityLaari = 0;
  const dailyEarnings = new Map<string, number>();

  for (const tx of params.transactions) {
    if (tx.isDeleted) continue;
    const d = toMaldivesDateString(tx.occurredAt);
    if (d < params.startDate || d > params.endDate) continue;

    // Transfers NEVER count as income or expense
    if (tx.type === 'transfer_in' || tx.type === 'transfer_out' || tx.type === 'adjustment') {
      continue;
    }

    if (tx.type === 'income') {
      receivedIncomeLaari += tx.amountLaari;
      dailyEarnings.set(d, (dailyEarnings.get(d) ?? 0) + tx.amountLaari);
    } else if (tx.type === 'debt_repayment') {
      debtRepaymentsLaari += tx.amountLaari;
    } else if (tx.type === 'expense') {
      const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
      if (cat?.kind === 'work_expense') {
        workExpensesLaari += tx.amountLaari;
      } else if (cat?.kind === 'charity') {
        charityLaari += tx.amountLaari;
      } else {
        personalExpensesLaari += tx.amountLaari;
      }
    }
  }

  let earnedIncomeLaari = 0;
  let pendingIncomeLaari = 0;
  for (const trip of params.trips) {
    if (trip.status === 'cancelled') continue;
    const d = toMaldivesDateString(trip.earnedAt);
    if (d < params.startDate || d > params.endDate) continue;
    earnedIncomeLaari += trip.fareLaari;
    if (trip.status === 'earned_pending' || trip.status === 'partial') {
      pendingIncomeLaari += Math.max(0, trip.fareLaari - trip.paidLaari);
    }
  }

  let bestEarningDay: PeriodReport['bestEarningDay'] = null;
  let worstEarningDay: PeriodReport['worstEarningDay'] = null;
  for (const [date, amountLaari] of dailyEarnings.entries()) {
    if (!bestEarningDay || amountLaari > bestEarningDay.amountLaari) {
      bestEarningDay = { date, amountLaari };
    }
    if (!worstEarningDay || amountLaari < worstEarningDay.amountLaari) {
      worstEarningDay = { date, amountLaari };
    }
  }

  const totalOutflow = workExpensesLaari + personalExpensesLaari + debtRepaymentsLaari + charityLaari;
  return {
    startDate: params.startDate,
    endDate: params.endDate,
    receivedIncomeLaari,
    earnedIncomeLaari,
    pendingIncomeLaari,
    workExpensesLaari,
    personalExpensesLaari,
    debtRepaymentsLaari,
    charityLaari,
    netCashFlowLaari: receivedIncomeLaari - totalOutflow,
    netWorkProfitLaari: receivedIncomeLaari - workExpensesLaari,
    bestEarningDay,
    worstEarningDay,
  };
}

export function generateInsights(params: {
  liquid: LiquidBalanceSummary;
  safeToSpend: SafeToSpendResult;
  pendingIncomeLaari: number;
  debtProgressPct: number;
  report: PeriodReport;
  estimatedMonthlyWorkExpenseLaari: number;
}): FinancialInsight[] {
  const insights: FinancialInsight[] = [];

  if (params.safeToSpend.isNegative) {
    insights.push({
      id: 'negative-safe-to-spend',
      severity: 'critical',
      title: 'Safe-to-Spend is negative',
      summary: `Shortfall of MVR ${(params.safeToSpend.shortfallLaari / 100).toLocaleString()} against committed reserves and plans.`,
      detail: params.safeToSpend.recoverySuggestions.join(' '),
    });
  }

  if (params.safeToSpend.underfundedReserves.length > 0) {
    insights.push({
      id: 'underfunded-reserves',
      severity: 'warning',
      title: `${params.safeToSpend.underfundedReserves.length} essential reserve(s) underfunded`,
      summary: `Upcoming commitments like ${params.safeToSpend.underfundedReserves[0].name} need allocation.`,
      detail: 'Allocating part of your next trip payment will protect essential bills before discretionary spending.',
    });
  }

  if (params.liquid.staleAccountIds.length > 0) {
    insights.push({
      id: 'stale-balances',
      severity: 'warning',
      title: 'Account balances need verification',
      summary: `${params.liquid.staleAccountIds.length} account(s) have not been verified in over 7 days.`,
      detail: 'Verify your BML, MIB, and Cash balances so Safe-to-Spend remains reliable.',
    });
  }

  if (params.pendingIncomeLaari > 0) {
    insights.push({
      id: 'pending-income',
      severity: 'info',
      title: 'Pending trip payments awaiting receipt',
      summary: `MVR ${(params.pendingIncomeLaari / 100).toLocaleString()} earned but not yet received.`,
      detail: 'Pending fares are excluded from Safe-to-Spend until payment actually arrives.',
    });
  }

  if (
    params.estimatedMonthlyWorkExpenseLaari > 0 &&
    params.report.workExpensesLaari > params.estimatedMonthlyWorkExpenseLaari
  ) {
    insights.push({
      id: 'work-expense-overrun',
      severity: 'warning',
      title: 'Work expenses above monthly estimate',
      summary: 'Actual pickup & work costs have exceeded your baseline estimate this period.',
      detail: 'Review fuel, maintenance, and trip-day food costs to keep net trip profit healthy.',
    });
  }

  if (params.debtProgressPct > 0) {
    insights.push({
      id: 'debt-progress',
      severity: 'positive',
      title: `Debt repayment at ${params.debtProgressPct}%`,
      summary: 'Your informal loan balance is trending down.',
      detail: 'Consistent repayments alongside small emergency savings keep you resilient.',
    });
  }

  return insights;
}
