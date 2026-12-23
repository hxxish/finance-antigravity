-- Maldives Personal Finance Manager — D1/SQLite Initial Schema
-- All monetary amounts are stored as INTEGER in laari (1 MVR = 100 laari).
-- All domain tables enforce user_id and workspace_mode ('real' | 'demo').

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  budget_anchor_day INTEGER NOT NULL DEFAULT 1 CHECK (budget_anchor_day BETWEEN 1 AND 28),
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  mask_balances INTEGER NOT NULL DEFAULT 0,
  pin_hash TEXT,
  inactivity_lock_minutes INTEGER NOT NULL DEFAULT 10,
  debt_allocation_pct INTEGER NOT NULL DEFAULT 60 CHECK (debt_allocation_pct BETWEEN 0 AND 100),
  savings_allocation_pct INTEGER NOT NULL DEFAULT 40 CHECK (savings_allocation_pct BETWEEN 0 AND 100),
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('bank_bml', 'bank_mib', 'cash', 'other')),
  balance_laari INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'MVR',
  is_confirmed INTEGER NOT NULL DEFAULT 0,
  last_verified_at TEXT,
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('income', 'work_expense', 'personal_expense', 'debt', 'charity')),
  is_essential INTEGER NOT NULL DEFAULT 0,
  estimated_monthly_laari INTEGER NOT NULL DEFAULT 0,
  is_system INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer_out', 'transfer_in', 'debt_repayment', 'adjustment')),
  amount_laari INTEGER NOT NULL CHECK (amount_laari >= 0),
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  transfer_group_id TEXT,
  occurred_at TEXT NOT NULL,
  posted_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_confirmed INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  fare_laari INTEGER NOT NULL CHECK (fare_laari > 0),
  paid_laari INTEGER NOT NULL DEFAULT 0 CHECK (paid_laari >= 0),
  status TEXT NOT NULL DEFAULT 'earned_pending' CHECK (status IN ('earned_pending', 'partial', 'received', 'cancelled')),
  source_name TEXT NOT NULL DEFAULT 'Trip',
  destination TEXT,
  distance_km REAL,
  duration_mins INTEGER,
  earned_at TEXT NOT NULL,
  paid_at TEXT,
  notes TEXT,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS trip_payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  amount_laari INTEGER NOT NULL CHECK (amount_laari > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reserves (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('essential_bill', 'work_cost', 'groceries', 'debt_bucket', 'savings_bucket', 'discretionary')),
  target_laari INTEGER NOT NULL DEFAULT 0,
  allocated_laari INTEGER NOT NULL DEFAULT 0 CHECK (allocated_laari >= 0),
  is_essential INTEGER NOT NULL DEFAULT 1,
  due_day INTEGER CHECK (due_day BETWEEN 1 AND 31),
  priority INTEGER NOT NULL DEFAULT 50,
  carry_forward INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reserve_movements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  reserve_id TEXT NOT NULL REFERENCES reserves(id) ON DELETE CASCADE,
  delta_laari INTEGER NOT NULL,
  reason TEXT NOT NULL,
  related_transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  creditor_name TEXT NOT NULL,
  creditor_nickname TEXT,
  original_laari INTEGER NOT NULL CHECK (original_laari > 0),
  outstanding_laari INTEGER NOT NULL CHECK (outstanding_laari >= 0),
  urgency TEXT NOT NULL DEFAULT 'flexible' CHECK (urgency IN ('flexible', 'moderate', 'urgent')),
  planned_monthly_laari INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  is_settled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS debt_payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  debt_id TEXT NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL,
  amount_laari INTEGER NOT NULL CHECK (amount_laari > 0),
  paid_at TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  name TEXT NOT NULL,
  target_laari INTEGER NOT NULL CHECK (target_laari > 0),
  current_laari INTEGER NOT NULL DEFAULT 0 CHECK (current_laari >= 0),
  planned_monthly_laari INTEGER NOT NULL DEFAULT 0,
  priority INTEGER NOT NULL DEFAULT 50,
  is_emergency_fund INTEGER NOT NULL DEFAULT 0,
  target_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS savings_contributions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  goal_id TEXT NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
  delta_laari INTEGER NOT NULL,
  contributed_at TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recurring_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  name TEXT NOT NULL,
  amount_laari INTEGER NOT NULL CHECK (amount_laari > 0),
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
  due_day INTEGER NOT NULL DEFAULT 1,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  reserve_id TEXT REFERENCES reserves(id) ON DELETE SET NULL,
  is_essential INTEGER NOT NULL DEFAULT 1,
  is_confirmed INTEGER NOT NULL DEFAULT 1,
  last_paid_at TEXT,
  next_due_at TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  name TEXT NOT NULL,
  amount_laari INTEGER NOT NULL CHECK (amount_laari > 0),
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
  next_renewal_at TEXT NOT NULL,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscription_price_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  old_laari INTEGER NOT NULL,
  new_laari INTEGER NOT NULL,
  changed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_mode TEXT NOT NULL DEFAULT 'real' CHECK (workspace_mode IN ('real', 'demo')),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'restore', 'reconcile')),
  previous_json TEXT,
  next_json TEXT,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_accounts_user_mode ON accounts(user_id, workspace_mode);
CREATE INDEX IF NOT EXISTS idx_tx_user_mode_date ON transactions(user_id, workspace_mode, occurred_at);
CREATE INDEX IF NOT EXISTS idx_trips_user_mode_status ON trips(user_id, workspace_mode, status);
CREATE INDEX IF NOT EXISTS idx_reserves_user_mode ON reserves(user_id, workspace_mode);
CREATE INDEX IF NOT EXISTS idx_debts_user_mode ON debts(user_id, workspace_mode);
CREATE INDEX IF NOT EXISTS idx_audit_user_mode_date ON audit_logs(user_id, workspace_mode, created_at);
