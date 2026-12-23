# Financial Rules & Formulas

All amounts are stored and computed in **laari** (`100 laari = 1 MVR`).

## 1. Actual Liquid Balance
`ActualLiquid = sum(account.balance_laari for account in [BML, MIB1, MIB2, Cash])`
- Excludes: `earned_pending` trips, money owed by others, virtual reserves, asset valuations, future earnings.

## 2. Virtual Reserves
- Reserves are accounting buckets (`allocated_laari >= 0`).
- Moving between reserves changes `allocated_laari` only; `ActualLiquid` never changes.
- Unspent reserves carry forward across monthly budget cycles.

## 3. Safe-to-Spend
`SafeToSpend = ActualLiquid - RemainingEssentialReserves - RemainingPlannedDebt - RemainingPlannedSavings`
- Already-paid bills in the current cycle are deducted from `RemainingEssentialReserves` so they are never double-counted.
- If `SafeToSpend < 0`: surface exact shortfall, list at-risk upcoming obligations, and suggest discretionary/debt/savings adjustments (requiring explicit user approval).

## 4. Pending vs. Received Income
- `earned_pending` trips appear in Earned Income reports and forecasts, with **0 impact** on `ActualLiquid` or `SafeToSpend`.
- Receipt links via `trip_payments` (`sum(linked) <= trip.fare_laari`), transitioning trip to `received` and crediting the chosen account.

## 5. Debt & Savings
- `DebtOutstanding = original_laari - sum(debt_payments.amount_laari)`
- Estimated debt-free date uses rolling average monthly debt repayment.
- Both debt and savings progress together via configurable allocation weights (default 60% debt / 40% savings after essentials).

## 6. Net Worth
`NetWorth = ActualLiquid + NonLiquidAssets - TotalOutstandingDebt`
- Virtual savings goals are **not** added on top of `ActualLiquid` (the cash already resides in the bank/cash accounts).

## 7. Double-Counting Prevention
- Transfers (`transfer_out` + `transfer_in` with shared `transfer_group_id`) are excluded from income/expense totals.
- Cash withdrawals are transfers from Bank -> Cash; only subsequent cash purchases are expenses.
- Duplicate transaction check warns on same-day, same-amount, same-account/category entries.
