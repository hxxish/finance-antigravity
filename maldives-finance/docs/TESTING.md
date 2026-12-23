# Testing Checklist

## Financial Engine (Automated Vitest)
- [ ] 1. Trip earned but not paid (excluded from ActualLiquid & SafeToSpend)
- [ ] 2. Trip paid one day later
- [ ] 3. One payment covering multiple trips
- [ ] 4. Partial repayment of a debt
- [ ] 5. Unexpected income allocation recommendation
- [ ] 6. Expense entered after its actual date (backdated)
- [ ] 7. Cash withdrawal followed by multiple cash purchases
- [ ] 8. Transfer between two bank accounts (zero net wealth/income/expense impact)
- [ ] 9. Transfer mistakenly entered as income (correction & audit)
- [ ] 10. Duplicate transaction entry detection
- [ ] 11. Recurring bill that increases in price
- [ ] 12. Missed payment & recovery plan
- [ ] 13. Underfunded reserve
- [ ] 14. Negative safe-to-spend & recovery suggestions
- [ ] 15. Account balance not recently verified (outdated confidence)
- [ ] 16. Estimated cash balance
- [ ] 17. Debt with flexible repayment & debt-free projection
- [ ] 18. Expense correction after monthly report period
- [ ] 19. Income received in a different budget period from when earned
- [ ] 20. Unused reserves carried into the next month

## API & Integration
- [ ] Auth login/logout/session isolation
- [ ] Real vs Demo workspace isolation
- [ ] Audit log creation on mutations + undo
- [ ] Backup export & non-destructive restore

## UI & PWA
- [ ] Mobile & desktop responsive verification
- [ ] Quick trip/expense entry flow
- [ ] Light/Dark/System theme switching & balance masking
