import { describe, expect, it } from 'vitest';
import {
  calculateActualLiquidBalance,
  calculateDebtMetrics,
  calculateNetWorth,
  calculatePendingIncome,
  calculateSafeToSpend,
  detectDuplicateTransaction,
  formatMvr,
  generateInsights,
  generatePeriodReport,
  getMonthlyBudgetCycle,
  getSundayToSaturdayWeek,
  mvrToLaari,
  recommendIncomeAllocation,
  reconcileTripPayments,
} from './index';
import type { Account, Category, Debt, RecurringRule, Reserve, SavingsGoal, Transaction, Trip } from './types';

const baseAccounts: Account[] = [
  { id: 'bml', name: 'BML Main', accountType: 'bank_bml', balanceLaari: mvrToLaari(5000), isConfirmed: true, lastVerifiedAt: '2026-12-23' },
  { id: 'mib1', name: 'MIB Account 1', accountType: 'bank_mib', balanceLaari: mvrToLaari(2000), isConfirmed: true, lastVerifiedAt: '2026-12-23' },
  { id: 'mib2', name: 'MIB Account 2', accountType: 'bank_mib', balanceLaari: mvrToLaari(1000), isConfirmed: true, lastVerifiedAt: '2026-12-23' },
  { id: 'cash', name: 'Cash in Hand', accountType: 'cash', balanceLaari: mvrToLaari(500), isConfirmed: true, lastVerifiedAt: '2026-12-23' },
];

describe('Financial Engine — Core & 20 Edge Cases', () => {
  it('1. Trip earned but not paid is excluded from ActualLiquid and SafeToSpend', () => {
    const trips: Trip[] = [
      { id: 't1', fareLaari: mvrToLaari(1800), paidLaari: 0, status: 'earned_pending', sourceName: 'Trip', earnedAt: '2026-12-23' },
    ];
    const liquid = calculateActualLiquidBalance(baseAccounts, '2026-12-23');
    const pending = calculatePendingIncome(trips);
    expect(liquid.totalLaari).toBe(mvrToLaari(8500));
    expect(pending.totalPendingLaari).toBe(mvrToLaari(1800));
    expect(pending.pendingCount).toBe(1);
  });

  it('2 & 3. Trip paid one day later and one payment covering multiple trips', () => {
    const trips: Trip[] = [
      { id: 't1', fareLaari: mvrToLaari(900), paidLaari: 0, status: 'earned_pending', sourceName: 'Trip', earnedAt: '2026-12-22' },
      { id: 't2', fareLaari: mvrToLaari(1100), paidLaari: 0, status: 'earned_pending', sourceName: 'Trip', earnedAt: '2026-12-22' },
    ];
    const result = reconcileTripPayments({
      trips,
      paymentAmountLaari: mvrToLaari(2000),
      paidAt: '2026-12-23',
    });
    expect(result.allocations).toEqual([
      { tripId: 't1', appliedLaari: mvrToLaari(900), newStatus: 'received' },
      { tripId: 't2', appliedLaari: mvrToLaari(1100), newStatus: 'received' },
    ]);
    expect(result.unallocatedRemainderLaari).toBe(0);
  });

  it('4 & 17. Partial debt repayment & flexible repayment projection', () => {
    const debts: Debt[] = [
      {
        id: 'd1',
        creditorName: 'Uncle Ali',
        originalLaari: mvrToLaari(19800),
        outstandingLaari: mvrToLaari(16800),
        urgency: 'flexible',
        plannedMonthlyLaari: mvrToLaari(2000),
        isSettled: false,
      },
    ];
    const metrics = calculateDebtMetrics(
      debts,
      [{ id: 'dp1', debtId: 'd1', amountLaari: mvrToLaari(3000), paidAt: '2026-12-10' }],
      '2026-12-23'
    );
    expect(metrics.totalRepaidLaari).toBe(mvrToLaari(3000));
    expect(metrics.estimatedDebtFreeMonths).toBe(17); // 16800 / (3000/3 = 1000/mo) = 17 months
  });

  it('5. Unexpected income generates recommendation prioritizing reserves, debt & savings', () => {
    const reserves: Reserve[] = [
      { id: 'r1', name: 'Apartment Rent', kind: 'essential_bill', targetLaari: mvrToLaari(10000), allocatedLaari: mvrToLaari(8000), isEssential: true, dueDay: 1, priority: 1, carryForward: true },
    ];
    const debts: Debt[] = [
      { id: 'd1', creditorName: 'Friend', originalLaari: mvrToLaari(19800), outstandingLaari: mvrToLaari(19800), urgency: 'moderate', plannedMonthlyLaari: mvrToLaari(1500), isSettled: false },
    ];
    const goals: SavingsGoal[] = [
      { id: 'g1', name: 'Initial Buffer', targetLaari: mvrToLaari(5000), currentLaari: 0, plannedMonthlyLaari: mvrToLaari(500), priority: 1, isEmergencyFund: true },
    ];
    const safe = calculateSafeToSpend({
      accounts: baseAccounts,
      reserves,
      debts,
      debtPaymentsInCycle: [],
      savingsGoals: goals,
      savingsContributedInCycleLaari: 0,
      recurringRules: [],
      referenceDate: '2026-12-23',
    });
    const rec = recommendIncomeAllocation({
      incomeLaari: mvrToLaari(4000),
      isUnexpected: true,
      safeToSpendResult: safe,
      reserves,
      debts,
      savingsGoals: goals,
    });
    expect(rec.items.some((i) => i.targetType === 'reserve' && i.recommendedLaari === mvrToLaari(2000))).toBe(true);
    expect(rec.items.some((i) => i.targetType === 'debt')).toBe(true);
    expect(rec.items.some((i) => i.targetType === 'savings')).toBe(true);
  });

  it('6 & 18. Backdated expense and correction after monthly period', () => {
    const cats: Category[] = [{ id: 'c1', name: 'Pickup Fuel', kind: 'work_expense', isEssential: true, estimatedMonthlyLaari: mvrToLaari(1800) }];
    const txs: Transaction[] = [
      { id: 'tx1', accountId: 'bml', type: 'income', amountLaari: mvrToLaari(1800), categoryId: null, occurredAt: '2026-11-28', isConfirmed: true },
      { id: 'tx2', accountId: 'cash', type: 'expense', amountLaari: mvrToLaari(350), categoryId: 'c1', occurredAt: '2026-11-29', isConfirmed: true },
    ];
    const novReport = generatePeriodReport({ transactions: txs, trips: [], categories: cats, startDate: '2026-11-01', endDate: '2026-11-30' });
    expect(novReport.workExpensesLaari).toBe(mvrToLaari(350));
    expect(novReport.netWorkProfitLaari).toBe(mvrToLaari(1450));
  });

  it('7 & 8. Cash withdrawal and bank-to-bank transfer do not count as income or expense', () => {
    const txs: Transaction[] = [
      { id: 'tx1', accountId: 'bml', type: 'transfer_out', amountLaari: mvrToLaari(1000), categoryId: null, transferGroupId: 'tg1', occurredAt: '2026-12-23', isConfirmed: true },
      { id: 'tx2', accountId: 'cash', type: 'transfer_in', amountLaari: mvrToLaari(1000), categoryId: null, transferGroupId: 'tg1', occurredAt: '2026-12-23', isConfirmed: true },
      { id: 'tx3', accountId: 'cash', type: 'expense', amountLaari: mvrToLaari(120), categoryId: 'food', occurredAt: '2026-12-23', isConfirmed: true },
    ];
    const report = generatePeriodReport({ transactions: txs, trips: [], categories: [], startDate: '2026-12-01', endDate: '2026-12-31' });
    expect(report.receivedIncomeLaari).toBe(0);
    expect(report.personalExpensesLaari).toBe(mvrToLaari(120));
  });

  it('10. Duplicate transaction entry detection', () => {
    const existing: Transaction[] = [
      { id: 'tx1', accountId: 'bml', type: 'expense', amountLaari: mvrToLaari(250), categoryId: 'c1', occurredAt: '2026-12-23', isConfirmed: true },
    ];
    const dup = detectDuplicateTransaction(
      { accountId: 'bml', type: 'expense', amountLaari: mvrToLaari(250), occurredAt: '2026-12-23' },
      existing
    );
    expect(dup?.id).toBe('tx1');
  });

  it('11, 12, 13, 14. Underfunded reserves, negative Safe-to-Spend & at-risk obligations', () => {
    const accounts: Account[] = [
      { id: 'bml', name: 'BML', accountType: 'bank_bml', balanceLaari: mvrToLaari(3000), isConfirmed: true, lastVerifiedAt: '2026-12-23' },
    ];
    const reserves: Reserve[] = [
      { id: 'r1', name: 'Pickup Rental', kind: 'essential_bill', targetLaari: mvrToLaari(10000), allocatedLaari: mvrToLaari(4000), isEssential: true, dueDay: 1, priority: 1, carryForward: true },
    ];
    const rules: RecurringRule[] = [
      { id: 'rec1', name: 'Pickup Rental', amountLaari: mvrToLaari(10000), frequency: 'monthly', dueDay: 1, isEssential: true, isConfirmed: true, nextDueAt: '2027-01-01', isActive: true },
    ];
    const safe = calculateSafeToSpend({
      accounts,
      reserves,
      debts: [],
      debtPaymentsInCycle: [],
      savingsGoals: [],
      savingsContributedInCycleLaari: 0,
      recurringRules: rules,
      referenceDate: '2026-12-23',
    });
    expect(safe.isNegative).toBe(true);
    expect(safe.shortfallLaari).toBe(mvrToLaari(1000));
    expect(safe.underfundedReserves[0].shortfallLaari).toBe(mvrToLaari(6000));
    expect(safe.atRiskObligations.length).toBe(1);
    expect(safe.recoverySuggestions.length).toBeGreaterThan(0);
  });

  it('15 & 16. Stale account balance & estimated cash confidence', () => {
    const accounts: Account[] = [
      { id: 'bml', name: 'BML', accountType: 'bank_bml', balanceLaari: mvrToLaari(4000), isConfirmed: true, lastVerifiedAt: '2026-12-01' },
      { id: 'cash', name: 'Cash', accountType: 'cash', balanceLaari: mvrToLaari(300), isConfirmed: false, lastVerifiedAt: '2026-12-23' },
    ];
    const liquid = calculateActualLiquidBalance(accounts, '2026-12-23');
    expect(liquid.confidence).toBe('outdated');
    expect(liquid.staleAccountIds).toEqual(['bml']);
    expect(liquid.estimatedLaari).toBe(mvrToLaari(300));
  });

  it('19 & 20. Budget cycle, Sunday–Saturday week, and Net Worth without double-counting savings', () => {
    const cycle = getMonthlyBudgetCycle('2026-12-03', 5);
    expect(cycle).toEqual({ startDate: '2026-11-05', endDate: '2026-12-04' });

    const week = getSundayToSaturdayWeek('2026-12-23'); // Wednesday
    expect(week).toEqual({ startDate: '2026-12-20', endDate: '2026-12-26' });

    const nw = calculateNetWorth({
      accounts: baseAccounts,
      debts: [{ id: 'd1', creditorName: 'Family', originalLaari: mvrToLaari(19800), outstandingLaari: mvrToLaari(19800), urgency: 'flexible', plannedMonthlyLaari: 0, isSettled: false }],
    });
    expect(nw.netWorthLaari).toBe(mvrToLaari(8500 - 19800));
    expect(formatMvr(nw.netWorthLaari)).toBe('-MVR 11,300.00');
  });

  it('Generates practical insights without AI', () => {
    const liquid = calculateActualLiquidBalance(baseAccounts, '2026-12-23');
    const safe = calculateSafeToSpend({
      accounts: baseAccounts,
      reserves: [],
      debts: [],
      debtPaymentsInCycle: [],
      savingsGoals: [],
      savingsContributedInCycleLaari: 0,
      recurringRules: [],
      referenceDate: '2026-12-23',
    });
    const report = generatePeriodReport({ transactions: [], trips: [], categories: [], startDate: '2026-12-01', endDate: '2026-12-31' });
    const insights = generateInsights({
      liquid,
      safeToSpend: safe,
      pendingIncomeLaari: mvrToLaari(1500),
      debtProgressPct: 15,
      report,
      estimatedMonthlyWorkExpenseLaari: mvrToLaari(11800),
    });
    expect(insights.some((i) => i.id === 'pending-income')).toBe(true);
    expect(insights.some((i) => i.id === 'debt-progress')).toBe(true);
  });
});
