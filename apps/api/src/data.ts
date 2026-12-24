import {
  calculateActualLiquidBalance,
  calculateDebtMetrics,
  calculateNetWorth,
  calculatePendingIncome,
  calculateSafeToSpend,
  generateInsights,
  generatePeriodReport,
  getMonthlyBudgetCycle,
  toMaldivesDateString,
  type Account,
  type Category,
  type Debt,
  type DebtPayment,
  type RecurringRule,
  type Reserve,
  type SavingsGoal,
  type Transaction,
  type Trip,
  type WorkspaceMode,
} from '@finance/engine';

export async function getWorkspaceSnapshot(
  db: D1Database,
  userId: string,
  workspaceMode: WorkspaceMode
) {
  const today = toMaldivesDateString();

  const [
    settingsRow,
    accountsRes,
    categoriesRes,
    txRes,
    tripsRes,
    reservesRes,
    debtsRes,
    debtPaymentsRes,
    savingsRes,
    recurringRes,
    subsRes,
  ] = await Promise.all([
    db.prepare(`SELECT * FROM user_settings WHERE user_id = ?`).bind(userId).first<{
      budget_anchor_day: number;
      theme: string;
      mask_balances: number;
      inactivity_lock_minutes: number;
      debt_allocation_pct: number;
      savings_allocation_pct: number;
      onboarding_completed: number;
      pin_hash: string | null;
    }>(),
    db
      .prepare(`SELECT * FROM accounts WHERE user_id = ? AND workspace_mode = ? ORDER BY sort_order, created_at`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM categories WHERE user_id = ? AND workspace_mode = ? ORDER BY kind, name`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM transactions WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 ORDER BY occurred_at DESC, created_at DESC LIMIT 500`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM trips WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 ORDER BY earned_at DESC, created_at DESC LIMIT 300`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM reserves WHERE user_id = ? AND workspace_mode = ? ORDER BY priority, created_at`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM debts WHERE user_id = ? AND workspace_mode = ? ORDER BY is_settled, created_at`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM debt_payments WHERE user_id = ? AND workspace_mode = ? ORDER BY paid_at DESC`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM savings_goals WHERE user_id = ? AND workspace_mode = ? ORDER BY priority, created_at`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM recurring_rules WHERE user_id = ? AND workspace_mode = ? ORDER BY next_due_at`)
      .bind(userId, workspaceMode)
      .all<any>(),
    db
      .prepare(`SELECT * FROM subscriptions WHERE user_id = ? AND workspace_mode = ? ORDER BY next_renewal_at`)
      .bind(userId, workspaceMode)
      .all<any>(),
  ]);

  const anchorDay = settingsRow?.budget_anchor_day ?? 1;
  const cycle = getMonthlyBudgetCycle(today, anchorDay);

  const savingsContribRow = await db
    .prepare(
      `SELECT COALESCE(SUM(delta_laari), 0) AS total FROM savings_contributions
       WHERE user_id = ? AND workspace_mode = ? AND contributed_at >= ? AND contributed_at <= ?`
    )
    .bind(userId, workspaceMode, cycle.startDate, cycle.endDate)
    .first<{ total: number }>();

  const accounts: Account[] = accountsRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    accountType: r.account_type,
    purpose: r.purpose ?? null,
    balanceLaari: r.balance_laari,
    isConfirmed: Boolean(r.is_confirmed),
    lastVerifiedAt: r.last_verified_at,
  }));

  const categories: Category[] = categoriesRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    isEssential: Boolean(r.is_essential),
    estimatedMonthlyLaari: r.estimated_monthly_laari,
  }));

  const transactions: Transaction[] = txRes.results.map((r) => ({
    id: r.id,
    accountId: r.account_id,
    type: r.type,
    amountLaari: r.amount_laari,
    categoryId: r.category_id,
    transferGroupId: r.transfer_group_id,
    occurredAt: r.occurred_at,
    isConfirmed: Boolean(r.is_confirmed),
    notes: r.notes,
    isDeleted: Boolean(r.is_deleted),
  }));

  const trips: Trip[] = tripsRes.results.map((r) => ({
    id: r.id,
    fareLaari: r.fare_laari,
    paidLaari: r.paid_laari,
    status: r.status,
    sourceName: r.source_name,
    destination: r.destination,
    distanceKm: r.distance_km,
    durationMins: r.duration_mins,
    earnedAt: r.earned_at,
    paidAt: r.paid_at,
  }));

  const reserves: Reserve[] = reservesRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    targetLaari: r.target_laari,
    allocatedLaari: r.allocated_laari,
    isEssential: Boolean(r.is_essential),
    dueDay: r.due_day,
    linkedAccountId: r.linked_account_id ?? null,
    priority: r.priority,
    carryForward: Boolean(r.carry_forward),
    isRecurring: Boolean(r.is_recurring),
    recurrenceFrequency: r.recurrence_frequency ?? null,
    nextDueAt: r.next_due_at ?? null,
    showOnCalendar: Boolean(r.show_on_calendar),
  }));

  const debts: Debt[] = debtsRes.results.map((r) => ({
    id: r.id,
    creditorName: r.creditor_name,
    creditorNickname: r.creditor_nickname,
    originalLaari: r.original_laari,
    outstandingLaari: r.outstanding_laari,
    urgency: r.urgency,
    plannedMonthlyLaari: r.planned_monthly_laari,
    isSettled: Boolean(r.is_settled),
  }));

  const debtPayments: DebtPayment[] = debtPaymentsRes.results.map((r) => ({
    id: r.id,
    debtId: r.debt_id,
    amountLaari: r.amount_laari,
    paidAt: r.paid_at,
  }));

  const savingsGoals: SavingsGoal[] = savingsRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    targetLaari: r.target_laari,
    currentLaari: r.current_laari,
    plannedMonthlyLaari: r.planned_monthly_laari,
    linkedAccountId: r.linked_account_id ?? null,
    priority: r.priority,
    isEmergencyFund: Boolean(r.is_emergency_fund),
  }));

  const recurringRules: RecurringRule[] = recurringRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    amountLaari: r.amount_laari,
    frequency: r.frequency,
    dueDay: r.due_day,
    isEssential: Boolean(r.is_essential),
    isConfirmed: Boolean(r.is_confirmed),
    lastPaidAt: r.last_paid_at,
    nextDueAt: r.next_due_at,
    isActive: Boolean(r.is_active),
  }));

  const debtPaymentsInCycle = debtPayments.filter(
    (p) => p.paidAt >= cycle.startDate && p.paidAt <= cycle.endDate
  );

  const liquid = calculateActualLiquidBalance(accounts, today);
  const pending = calculatePendingIncome(trips);
  const safeToSpend = calculateSafeToSpend({
    accounts,
    reserves,
    debts,
    debtPaymentsInCycle,
    savingsGoals,
    savingsContributedInCycleLaari: savingsContribRow?.total ?? 0,
    recurringRules,
    referenceDate: today,
  });
  const debtMetrics = calculateDebtMetrics(debts, debtPayments, today);
  const netWorth = calculateNetWorth({ accounts, debts });
  const monthlyReport = generatePeriodReport({
    transactions,
    trips,
    categories,
    startDate: cycle.startDate,
    endDate: cycle.endDate,
  });
  const todayReport = generatePeriodReport({
    transactions,
    trips,
    categories,
    startDate: today,
    endDate: today,
  });
  const estimatedWorkMonthly = categories
    .filter((c) => c.kind === 'work_expense')
    .reduce((s, c) => s + c.estimatedMonthlyLaari, 0);

  const insights = generateInsights({
    liquid,
    safeToSpend,
    pendingIncomeLaari: pending.totalPendingLaari,
    debtProgressPct: debtMetrics.progressPct,
    report: monthlyReport,
    estimatedMonthlyWorkExpenseLaari: estimatedWorkMonthly,
  });

  return {
    today,
    cycle,
    settings: {
      budgetAnchorDay: anchorDay,
      theme: settingsRow?.theme ?? 'system',
      maskBalances: Boolean(settingsRow?.mask_balances),
      hasPin: Boolean(settingsRow?.pin_hash),
      inactivityLockMinutes: settingsRow?.inactivity_lock_minutes ?? 10,
      debtAllocationPct: settingsRow?.debt_allocation_pct ?? 60,
      savingsAllocationPct: settingsRow?.savings_allocation_pct ?? 40,
      onboardingCompleted: Boolean(settingsRow?.onboarding_completed),
    },
    accounts,
    categories,
    transactions,
    trips,
    reserves,
    debts,
    debtPayments,
    savingsGoals,
    recurringRules,
    subscriptions: subsRes.results,
    summary: {
      liquid,
      pending,
      safeToSpend,
      debtMetrics,
      netWorth,
      monthlyReport,
      todayReport,
      insights,
    },
  };
}
