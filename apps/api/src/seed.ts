import { mvrToLaari, toMaldivesDateString, type WorkspaceMode } from '@finance/engine';
import { generateId } from './auth';

export async function seedDefaultCategories(
  db: D1Database,
  userId: string,
  workspaceMode: WorkspaceMode
): Promise<void> {
  const cats = [
    { name: 'Trip Income', kind: 'income', isEssential: 0, est: 0 },
    { name: 'Other Income / Gift', kind: 'income', isEssential: 0, est: 0 },
    { name: 'Bonus / Reward', kind: 'income', isEssential: 0, est: 0 },
    { name: 'Interest / Profit', kind: 'income', isEssential: 0, est: 0 },
    { name: 'Sale of Personal Item', kind: 'income', isEssential: 0, est: 0 },
    { name: 'Other', kind: 'income', isEssential: 0, est: 0 },
    { name: 'Pickup Rental', kind: 'work_expense', isEssential: 1, est: mvrToLaari(10000) },
    { name: 'Pickup Fuel', kind: 'work_expense', isEssential: 1, est: mvrToLaari(1800) },
    { name: 'Maintenance & Repairs', kind: 'work_expense', isEssential: 1, est: 0 },
    { name: 'Parking & Trip Fees', kind: 'work_expense', isEssential: 0, est: 0 },
    { name: 'Food & Drinks (Work)', kind: 'work_expense', isEssential: 0, est: 0 },
    { name: 'Vehicle Washing', kind: 'work_expense', isEssential: 0, est: 0 },
    { name: 'Apartment Rent', kind: 'personal_expense', isEssential: 1, est: mvrToLaari(10000) },
    { name: 'Food & Groceries', kind: 'personal_expense', isEssential: 1, est: mvrToLaari(4000) },
    { name: 'Phone & Internet', kind: 'personal_expense', isEssential: 1, est: mvrToLaari(1400) },
    { name: 'Motorcycle Fuel', kind: 'personal_expense', isEssential: 1, est: mvrToLaari(520) },
    { name: 'Shopping', kind: 'personal_expense', isEssential: 0, est: 0 },
    { name: 'Charity / Sadaqah', kind: 'charity', isEssential: 0, est: 0 },
    { name: 'Debt Repayment', kind: 'debt', isEssential: 0, est: 0 },
  ];

  const stmts = cats.map((c) =>
    db
      .prepare(
        `INSERT INTO categories (id, user_id, workspace_mode, name, kind, is_essential, estimated_monthly_laari, is_system)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .bind(generateId(), userId, workspaceMode, c.name, c.kind, c.isEssential, c.est)
  );
  await db.batch(stmts);
}

export async function seedRealWorkspaceSkeleton(db: D1Database, userId: string): Promise<void> {
  await seedDefaultCategories(db, userId, 'real');
  // Create the 4 accounts with 0 balance & unconfirmed status — never invent real balances.
  const accounts = [
    { name: 'BML Main', type: 'bank_bml', purpose: 'Trips & Daily Spending', order: 1 },
    { name: 'MIB Account 1', type: 'bank_mib', purpose: 'Rent & Essential Bills', order: 2 },
    { name: 'MIB Account 2', type: 'bank_mib', purpose: 'Savings & Emergency', order: 3 },
    { name: 'Cash in Hand', type: 'cash', purpose: 'Petty Cash', order: 4 },
  ];
  const stmts = accounts.map((a) =>
    db
      .prepare(
        `INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, sort_order)
         VALUES (?, ?, 'real', ?, ?, ?, 0, 0, ?)`
      )
      .bind(generateId(), userId, a.name, a.type, a.purpose, a.order)
  );
  await db.batch(stmts);
}

export async function resetAndSeedDemoWorkspace(db: D1Database, userId: string): Promise<void> {
  const tables = [
    'audit_logs',
    'subscription_price_history',
    'subscriptions',
    'recurring_rules',
    'savings_contributions',
    'savings_goals',
    'debt_payments',
    'debts',
    'reserve_movements',
    'reserves',
    'trip_payments',
    'trips',
    'transactions',
    'categories',
    'accounts',
  ];
  await db.batch(
    tables.map((t) =>
      db.prepare(`DELETE FROM ${t} WHERE user_id = ? AND workspace_mode = 'demo'`).bind(userId)
    )
  );

  await seedDefaultCategories(db, userId, 'demo');
  const catsRes = await db
    .prepare(`SELECT id, name FROM categories WHERE user_id = ? AND workspace_mode = 'demo'`)
    .bind(userId)
    .all<{ id: string; name: string }>();
  const catByName = new Map(catsRes.results.map((c) => [c.name, c.id]));

  const today = toMaldivesDateString();
  const dMinus1 = toMaldivesDateString(new Date(Date.now() - 1 * 86400000));
  const dMinus2 = toMaldivesDateString(new Date(Date.now() - 2 * 86400000));
  const dMinus5 = toMaldivesDateString(new Date(Date.now() - 5 * 86400000));

  const bmlId = generateId();
  const mib1Id = generateId();
  const mib2Id = generateId();
  const cashId = generateId();

  const stmts: D1PreparedStatement[] = [
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'BML Main', 'bank_bml', 'Trips & Daily Spending', ?, 1, ?, 1)`)
      .bind(bmlId, userId, mvrToLaari(14850), today),
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'MIB Account 1', 'bank_mib', 'Rent & Essential Bills', ?, 1, ?, 2)`)
      .bind(mib1Id, userId, mvrToLaari(6200), today),
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'MIB Account 2', 'bank_mib', 'Savings & Emergency', ?, 1, ?, 3)`)
      .bind(mib2Id, userId, mvrToLaari(1500), dMinus2),
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'Cash in Hand', 'cash', 'Petty Cash', ?, 0, ?, 4)`)
      .bind(cashId, userId, mvrToLaari(680), dMinus1),
  ];

  // Trips: 2 received today/yesterday, 1 earned_pending awaiting payment
  const trip1Id = generateId();
  const trip2Id = generateId();
  const trip3Id = generateId();
  const txTrip1Id = generateId();
  const txTrip2Id = generateId();

  stmts.push(
    db.prepare(`INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, paid_at) VALUES (?, ?, 'demo', ?, ?, 'received', 'Pickup Trip', 'Hulhumalé Phase 2', 14.5, 45, ?, ?)`)
      .bind(trip1Id, userId, mvrToLaari(950), mvrToLaari(950), today, today),
    db.prepare(`INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, paid_at) VALUES (?, ?, 'demo', ?, ?, 'received', 'Pickup Trip', 'Malé Port → Vilimalé Ferry', 6.2, 30, ?, ?)`)
      .bind(trip2Id, userId, mvrToLaari(800), mvrToLaari(800), dMinus1, dMinus1),
    db.prepare(`INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at) VALUES (?, ?, 'demo', ?, 0, 'earned_pending', 'Corporate Delivery', 'Airport Cargo', 11.0, 50, ?)`)
      .bind(trip3Id, userId, mvrToLaari(1400), today),

    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'income', ?, ?, ?, 'Hulhumalé Phase 2 cargo')`)
      .bind(txTrip1Id, userId, bmlId, mvrToLaari(950), catByName.get('Trip Income') ?? null, today),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'income', ?, ?, ?, 'Malé Port delivery')`)
      .bind(txTrip2Id, userId, mib1Id, mvrToLaari(800), catByName.get('Trip Income') ?? null, dMinus1),
    db.prepare(`INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, 'demo', ?, ?, ?)`)
      .bind(generateId(), userId, trip1Id, txTrip1Id, mvrToLaari(950)),
    db.prepare(`INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, 'demo', ?, ?, ?)`)
      .bind(generateId(), userId, trip2Id, txTrip2Id, mvrToLaari(800)),
  );

  // Sample expenses & a bank transfer
  const tgId = generateId();
  stmts.push(
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'expense', ?, ?, ?, 'Diesel refill')`)
      .bind(generateId(), userId, bmlId, mvrToLaari(450), catByName.get('Pickup Fuel') ?? null, today),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'expense', ?, ?, ?, 'Groceries at STO')`)
      .bind(generateId(), userId, mib1Id, mvrToLaari(1250), catByName.get('Food & Groceries') ?? null, dMinus2),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'expense', ?, ?, ?, 'Lunch & coffee during shift')`)
      .bind(generateId(), userId, cashId, mvrToLaari(95), catByName.get('Food & Drinks (Work)') ?? null, today),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'transfer_out', ?, ?, ?, 'ATM cash withdrawal')`)
      .bind(generateId(), userId, bmlId, mvrToLaari(500), tgId, dMinus5),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'transfer_in', ?, ?, ?, 'ATM cash withdrawal')`)
      .bind(generateId(), userId, cashId, mvrToLaari(500), tgId, dMinus5),
  );

  // Virtual Reserves (Apartment Rent due 10th, Pickup Rental due last day of month)
  const resRentId = generateId();
  const resPickupId = generateId();
  stmts.push(
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Apartment Rent', 'essential_bill', ?, ?, 1, 10, ?, 1)`)
      .bind(resRentId, userId, mvrToLaari(10000), mvrToLaari(7500), mib1Id),
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Pickup Rental', 'essential_bill', ?, ?, 1, 31, ?, 2)`)
      .bind(resPickupId, userId, mvrToLaari(10000), mvrToLaari(8000), mib1Id),
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Pickup Fuel & Maintenance', 'work_cost', ?, ?, 1, 15, ?, 3)`)
      .bind(generateId(), userId, mvrToLaari(1800), mvrToLaari(1200), bmlId),
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Groceries & Phone', 'groceries', ?, ?, 1, 10, ?, 4)`)
      .bind(generateId(), userId, mvrToLaari(5400), mvrToLaari(2500), bmlId),
  );

  // Informal Debts (MVR 19,800 total original, 1,800 repaid -> 18,000 remaining)
  const debt1Id = generateId();
  stmts.push(
    db.prepare(`INSERT INTO debts (id, user_id, workspace_mode, creditor_name, creditor_nickname, original_laari, outstanding_laari, urgency, planned_monthly_laari, notes) VALUES (?, ?, 'demo', 'Hassan', 'Brother Hassan', ?, ?, 'moderate', ?, 'Pickup deposit help')`)
      .bind(debt1Id, userId, mvrToLaari(12000), mvrToLaari(10200), mvrToLaari(1500)),
    db.prepare(`INSERT INTO debts (id, user_id, workspace_mode, creditor_name, creditor_nickname, original_laari, outstanding_laari, urgency, planned_monthly_laari, notes) VALUES (?, ?, 'demo', 'Ibrahim', 'Friend Ibbe', ?, ?, 'flexible', ?, 'Personal bridge loan')`)
      .bind(generateId(), userId, mvrToLaari(7800), mvrToLaari(7800), mvrToLaari(1000)),
    db.prepare(`INSERT INTO debt_payments (id, user_id, workspace_mode, debt_id, amount_laari, paid_at, notes) VALUES (?, ?, 'demo', ?, ?, ?, 'First partial repayment')`)
      .bind(generateId(), userId, debt1Id, mvrToLaari(1800), dMinus5),
  );

  // Savings Goals (linked to MIB Account 2)
  stmts.push(
    db.prepare(`INSERT INTO savings_goals (id, user_id, workspace_mode, name, target_laari, current_laari, planned_monthly_laari, linked_account_id, priority, is_emergency_fund) VALUES (?, ?, 'demo', 'Initial Emergency Buffer', ?, ?, ?, ?, 1, 1)`)
      .bind(generateId(), userId, mvrToLaari(5000), mvrToLaari(1500), mvrToLaari(800), mib2Id),
    db.prepare(`INSERT INTO savings_goals (id, user_id, workspace_mode, name, target_laari, current_laari, planned_monthly_laari, linked_account_id, priority, is_emergency_fund) VALUES (?, ?, 'demo', 'Full Emergency Fund', ?, 0, ?, ?, 2, 1)`)
      .bind(generateId(), userId, mvrToLaari(15000), mvrToLaari(400), mib2Id),
  );

  // Recurring & Subscriptions
  stmts.push(
    db.prepare(`INSERT INTO recurring_rules (id, user_id, workspace_mode, name, amount_laari, frequency, due_day, reserve_id, is_essential, next_due_at) VALUES (?, ?, 'demo', 'Apartment Rent', ?, 'monthly', 10, ?, 1, '2027-01-10')`)
      .bind(generateId(), userId, mvrToLaari(10000), resRentId),
    db.prepare(`INSERT INTO recurring_rules (id, user_id, workspace_mode, name, amount_laari, frequency, due_day, reserve_id, is_essential, next_due_at) VALUES (?, ?, 'demo', 'Pickup Rental', ?, 'monthly', 31, ?, 1, '2026-12-31')`)
      .bind(generateId(), userId, mvrToLaari(10000), resPickupId),
    db.prepare(`INSERT INTO subscriptions (id, user_id, workspace_mode, name, amount_laari, frequency, next_renewal_at, notes) VALUES (?, ?, 'demo', 'Dhiraagu Fibre & Mobile', ?, 'monthly', '2027-01-03', 'Home + Work mobile data')`)
      .bind(generateId(), userId, mvrToLaari(1400)),
  );

  await db.batch(stmts);
}
