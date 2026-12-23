# Database Schema Summary (Cloudflare D1 / SQLite)

See `apps/api/migrations/0001_init.sql` for the authoritative DDL.

## Key Tables
- `users`, `sessions`, `user_settings`: Single-user auth (username/email + PBKDF2 password hash) and preferences (anchor day, theme, privacy, PIN hash, allocation split).
- `accounts`: BML, MIB 1, MIB 2, Cash with `balance_laari`, `is_confirmed`, `last_verified_at`.
- `transactions`: Income, expense, transfer_out, transfer_in, debt_repayment, adjustment; soft-delete via `is_deleted`.
- `trips` & `trip_payments`: Trip fare, destination, distance, duration, `earned_pending`/`received`/`cancelled`, many-to-many link to receipt transactions.
- `reserves` & `reserve_movements`: Virtual buckets with `allocated_laari`, `target_laari`, `is_essential`, `carry_forward`.
- `debts` & `debt_payments`: Informal loans, flexible/urgent status, repayment history.
- `savings_goals` & `savings_contributions`: Milestones & custom goals.
- `recurring_rules`, `subscriptions`, `subscription_price_history`: Bills & subscriptions.
- `audit_logs`: Immutable before/after JSON snapshots for every financial mutation.
