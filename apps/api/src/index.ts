import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import {
  detectDuplicateTransaction,
  generatePeriodReport,
  getMonthlyBudgetCycle,
  getSundayToSaturdayWeek,
  recommendIncomeAllocation,
  reconcileTripPayments,
  toMaldivesDateString,
  type WorkspaceMode,
} from '@finance/engine';
import type { AppVariables, Env } from './types';
import { generateId, generateToken, hashPassword, sha256Hex, verifyPassword } from './auth';
import { buildAuditStatement } from './audit';
import { getWorkspaceSnapshot } from './data';
import { resetAndSeedDemoWorkspace, seedRealWorkspaceSkeleton } from './seed';

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

app.use(
  '/api/*',
  cors({
    // Never reflect arbitrary origins when credentialed cookies are enabled.
    origin: (origin, c) => {
      if (!origin) return '';
      if (c.env.APP_ORIGIN && origin === c.env.APP_ORIGIN) return origin;
      if (c.env.APP_ENV !== 'production' && origin === 'http://localhost:5173') return origin;
      return '';
    },
    credentials: true,
    allowHeaders: ['Content-Type', 'X-Workspace-Mode'],
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

function isPositiveLaari(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

async function hasOwnedAccount(db: D1Database, userId: string, mode: WorkspaceMode, accountId: string | undefined): Promise<boolean> {
  if (!accountId) return false;
  const row = await db.prepare(
    'SELECT id FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?'
  ).bind(accountId, userId, mode).first<{ id: string }>();
  return Boolean(row);
}

app.get('/api/health', (c) => c.json({ ok: true, service: 'maldives-finance-api' }));

// ---------- AUTH ROUTES ----------
app.post('/api/auth/register', async (c) => {
  const body = await c.req.json<{ username?: string; email?: string; password?: string }>();
  const username = body.username?.trim();
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? '';

  if (!username || !email || password.length < 8) {
    return c.json({ error: 'Username, valid email, and password (8+ chars) are required.' }, 400);
  }

  // Single-user check: if a user already exists, disallow open registration
  const existingCount = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM users`).first<{ cnt: number }>();
  if ((existingCount?.cnt ?? 0) > 0) {
    return c.json({ error: 'An account already exists on this instance. Please sign in.' }, 403);
  }

  const userId = generateId();
  const { hash, salt } = await hashPassword(password);
  const rawToken = generateToken();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();

  await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO users (id, username, email, password_hash, password_salt) VALUES (?, ?, ?, ?, ?)`)
      .bind(userId, username, email, hash, salt),
    c.env.DB.prepare(`INSERT INTO user_settings (user_id) VALUES (?)`).bind(userId),
    c.env.DB.prepare(`INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`)
      .bind(generateId(), userId, tokenHash, expiresAt),
  ]);

  await seedRealWorkspaceSkeleton(c.env.DB, userId);
  await resetAndSeedDemoWorkspace(c.env.DB, userId);

  setCookie(c, 'mf_session', rawToken, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: 30 * 86400,
    secure: c.env.APP_ENV === 'production',
  });

  return c.json({ user: { id: userId, username, email } }, 201);
});

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json<{ identifier?: string; password?: string }>();
  const identifier = body.identifier?.trim().toLowerCase() ?? '';
  const password = body.password ?? '';

  if (!identifier || !password) {
    return c.json({ error: 'Username/email and password are required.' }, 400);
  }

  const user = await c.env.DB.prepare(
    `SELECT id, username, email, password_hash, password_salt FROM users WHERE lower(email) = ? OR lower(username) = ?`
  )
    .bind(identifier, identifier)
    .first<{ id: string; username: string; email: string; password_hash: string; password_salt: string }>();

  if (!user || !(await verifyPassword(password, user.password_hash, user.password_salt))) {
    return c.json({ error: 'Invalid credentials.' }, 401);
  }

  const rawToken = generateToken();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();

  await c.env.DB.prepare(`INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`)
    .bind(generateId(), user.id, tokenHash, expiresAt)
    .run();

  setCookie(c, 'mf_session', rawToken, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: 30 * 86400,
    secure: c.env.APP_ENV === 'production',
  });

  return c.json({ user: { id: user.id, username: user.username, email: user.email } });
});

app.post('/api/auth/logout', async (c) => {
  const token = getCookie(c, 'mf_session');
  if (token) {
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
  }
  deleteCookie(c, 'mf_session', { path: '/' });
  return c.json({ ok: true });
});

app.get('/api/auth/status', async (c) => {
  const countRow = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM users`).first<{ cnt: number }>();
  const token = getCookie(c, 'mf_session');
  let user = null;
  if (token) {
    const tokenHash = await sha256Hex(token);
    user = await c.env.DB.prepare(
      `SELECT u.id, u.username, u.email FROM sessions s JOIN users u ON s.user_id = u.id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
    )
      .bind(tokenHash)
      .first<{ id: string; username: string; email: string }>();
  }
  return c.json({ hasUser: (countRow?.cnt ?? 0) > 0, user });
});

// ---------- AUTH & WORKSPACE MIDDLEWARE ----------
app.use('/api/*', async (c, next) => {
  if (c.req.path.startsWith('/api/auth/') || c.req.path === '/api/health') {
    return next();
  }
  const token = getCookie(c, 'mf_session');
  if (!token) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const tokenHash = await sha256Hex(token);
  const user = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.email FROM sessions s JOIN users u ON s.user_id = u.id
     WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
  )
    .bind(tokenHash)
    .first<{ id: string; username: string; email: string }>();

  if (!user) {
    return c.json({ error: 'Session expired' }, 401);
  }

  const modeHeader = c.req.header('X-Workspace-Mode');
  const workspaceMode: WorkspaceMode = modeHeader === 'demo' ? 'demo' : 'real';
  c.set('user', user);
  c.set('workspaceMode', workspaceMode);
  return next();
});

// ---------- SNAPSHOT & SETTINGS ----------
app.get('/api/snapshot', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const snapshot = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  return c.json({ workspaceMode: mode, ...snapshot });
});

app.patch('/api/settings', async (c) => {
  const user = c.get('user');
  const body = await c.req.json<{
    budgetAnchorDay?: number;
    theme?: 'light' | 'dark' | 'system';
    maskBalances?: boolean;
    inactivityLockMinutes?: number;
    debtAllocationPct?: number;
    savingsAllocationPct?: number;
    onboardingCompleted?: boolean;
    pin?: string | null;
  }>();

  const updates: string[] = [];
  const binds: unknown[] = [];
  if (body.budgetAnchorDay !== undefined) {
    updates.push('budget_anchor_day = ?');
    binds.push(Math.max(1, Math.min(28, Math.floor(body.budgetAnchorDay))));
  }
  if (body.theme) {
    updates.push('theme = ?');
    binds.push(body.theme);
  }
  if (body.maskBalances !== undefined) {
    updates.push('mask_balances = ?');
    binds.push(body.maskBalances ? 1 : 0);
  }
  if (body.inactivityLockMinutes !== undefined) {
    updates.push('inactivity_lock_minutes = ?');
    binds.push(Math.max(1, Math.min(120, Math.floor(body.inactivityLockMinutes))));
  }
  if (body.debtAllocationPct !== undefined && body.savingsAllocationPct !== undefined) {
    updates.push('debt_allocation_pct = ?', 'savings_allocation_pct = ?');
    binds.push(body.debtAllocationPct, body.savingsAllocationPct);
  }
  if (body.onboardingCompleted !== undefined) {
    updates.push('onboarding_completed = ?');
    binds.push(body.onboardingCompleted ? 1 : 0);
  }
  if (body.pin !== undefined) {
    updates.push('pin_hash = ?');
    binds.push(body.pin ? await sha256Hex(body.pin) : null);
  }

  if (updates.length > 0) {
    updates.push(`updated_at = datetime('now')`);
    binds.push(user.id);
    await c.env.DB.prepare(`UPDATE user_settings SET ${updates.join(', ')} WHERE user_id = ?`)
      .bind(...binds)
      .run();
  }
  return c.json({ ok: true });
});

app.post('/api/settings/verify-pin', async (c) => {
  const user = c.get('user');
  const { pin } = await c.req.json<{ pin: string }>();
  const row = await c.env.DB.prepare(`SELECT pin_hash FROM user_settings WHERE user_id = ?`)
    .bind(user.id)
    .first<{ pin_hash: string | null }>();
  if (!row?.pin_hash) return c.json({ valid: true });
  return c.json({ valid: (await sha256Hex(pin ?? '')) === row.pin_hash });
});

// ---------- ACCOUNTS & TRANSFERS ----------
app.post('/api/accounts', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    name: string;
    accountType: 'bank_bml' | 'bank_mib' | 'cash' | 'other';
    purpose?: string;
    balanceLaari?: number;
  }>();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 99)`
  )
    .bind(id, user.id, mode, body.name.trim(), body.accountType, body.purpose?.trim() ?? null, body.balanceLaari ?? 0)
    .run();
  return c.json({ ok: true, id }, 201);
});

app.patch('/api/accounts/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const accountId = c.req.param('id');
  const body = await c.req.json<{ name?: string; purpose?: string | null }>();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  )
    .bind(accountId, user.id, mode)
    .first<any>();
  if (!existing) return c.json({ error: 'Account not found' }, 404);

  await c.env.DB.prepare(
    `UPDATE accounts SET name = ?, purpose = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  )
    .bind(
      body.name !== undefined ? body.name.trim() : existing.name,
      body.purpose !== undefined ? (body.purpose?.trim() || null) : existing.purpose,
      accountId,
      user.id,
      mode
    )
    .run();
  return c.json({ ok: true });
});

app.post('/api/accounts/:id/reconcile', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const accountId = c.req.param('id');
  const body = await c.req.json<{ balanceLaari: number; isConfirmed: boolean; notes?: string }>();

  const existing = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  )
    .bind(accountId, user.id, mode)
    .first<any>();
  if (!existing) return c.json({ error: 'Account not found' }, 404);

  const today = toMaldivesDateString();
  const delta = body.balanceLaari - existing.balance_laari;
  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE accounts SET balance_laari = ?, is_confirmed = ?, last_verified_at = ?, notes = COALESCE(?, notes), updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(body.balanceLaari, body.isConfirmed ? 1 : 0, today, body.notes ?? null, accountId, user.id, mode),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'account',
      entityId: accountId,
      action: 'reconcile',
      previous: { balance_laari: existing.balance_laari, is_confirmed: existing.is_confirmed },
      next: { balance_laari: body.balanceLaari, is_confirmed: body.isConfirmed ? 1 : 0 },
      reason: body.notes ?? 'Manual balance reconciliation',
    }),
  ];

  if (delta !== 0) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, occurred_at, is_confirmed, notes)
         VALUES (?, ?, ?, ?, 'adjustment', ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, accountId, Math.abs(delta), today, body.isConfirmed ? 1 : 0, `Reconciliation (${delta > 0 ? '+' : ''}${(delta / 100).toFixed(2)} MVR)`)
    );
  }

  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

app.post('/api/transfers', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    fromAccountId: string;
    toAccountId: string;
    amountLaari: number;
    occurredAt?: string;
    notes?: string;
  }>();

  if (body.fromAccountId === body.toAccountId || !isPositiveLaari(body.amountLaari)) {
    return c.json({ error: 'Select two different accounts and a positive amount.' }, 400);
  }

  const fromAcc = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(body.fromAccountId, user.id, mode).first<any>();
  const toAcc = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(body.toAccountId, user.id, mode).first<any>();

  if (!fromAcc || !toAcc) return c.json({ error: 'Account not found' }, 404);
  if (fromAcc.balance_laari < body.amountLaari) return c.json({ error: 'Insufficient balance in the source account.' }, 400);

  const occurredAt = body.occurredAt ?? toMaldivesDateString();
  const groupId = generateId();
  const outId = generateId();
  const inId = generateId();

  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari - ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(body.amountLaari, fromAcc.id),
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(body.amountLaari, toAcc.id),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'transfer_out', ?, ?, ?, ?)`
    ).bind(outId, user.id, mode, fromAcc.id, body.amountLaari, groupId, occurredAt, body.notes ?? `Transfer to ${toAcc.name}`),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'transfer_in', ?, ?, ?, ?)`
    ).bind(inId, user.id, mode, toAcc.id, body.amountLaari, groupId, occurredAt, body.notes ?? `Transfer from ${fromAcc.name}`),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'transfer',
      entityId: groupId,
      action: 'create',
      next: { from: fromAcc.name, to: toAcc.name, amountLaari: body.amountLaari, occurredAt },
    }),
  ]);

  return c.json({ ok: true, transferGroupId: groupId }, 201);
});

// ---------- TRIPS (EARNED, PENDING, RECEIVED) ----------
app.post('/api/trips', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    fareLaari: number;
    receivedNow: boolean;
    accountId?: string;
    sourceName?: string;
    destination?: string;
    distanceKm?: number;
    durationMins?: number;
    earnedAt?: string;
    notes?: string;
    externalTripId?: string;
  }>();

  if (body.externalTripId) {
    const existing = await c.env.DB.prepare(
      `SELECT id FROM trips WHERE user_id = ? AND workspace_mode = ? AND source_external_id = ? AND is_deleted = 0 LIMIT 1`
    ).bind(user.id, mode, body.externalTripId).first<{ id: string }>();
    if (existing) return c.json({ error: 'This Trip Calculator trip has already been imported.', duplicate: true, tripId: existing.id }, 409);
  }

  if (!isPositiveLaari(body.fareLaari)) return c.json({ error: 'Fare must be a positive amount in laari.' }, 400);
  if (body.receivedNow && !(await hasOwnedAccount(c.env.DB, user.id, mode, body.accountId))) {
    return c.json({ error: 'Receiving account not found in this workspace.' }, 404);
  }
  const earnedAt = body.earnedAt ?? toMaldivesDateString();
  const tripId = generateId();

  const stmts: D1PreparedStatement[] = [];
  let recommendation = null;

  if (body.receivedNow) {
    if (!body.accountId) return c.json({ error: 'Select receiving account.' }, 400);
    const txId = generateId();
    const cat = await c.env.DB.prepare(
      `SELECT id FROM categories WHERE user_id = ? AND workspace_mode = ? AND kind = 'income' LIMIT 1`
    ).bind(user.id, mode).first<{ id: string }>();

    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, paid_at, notes, source_external_id)
         VALUES (?, ?, ?, ?, ?, 'received', ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(tripId, user.id, mode, body.fareLaari, body.fareLaari, body.sourceName ?? 'Pickup Trip', body.destination ?? null, body.distanceKm ?? null, body.durationMins ?? null, earnedAt, earnedAt, body.notes ?? null, body.externalTripId ?? null),
      c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`)
        .bind(body.fareLaari, body.accountId, user.id, mode),
      c.env.DB.prepare(
        `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes)
         VALUES (?, ?, ?, ?, 'income', ?, ?, ?, ?)`
      ).bind(txId, user.id, mode, body.accountId, body.fareLaari, cat?.id ?? null, earnedAt, body.destination ? `Trip: ${body.destination}` : 'Trip fare'),
      c.env.DB.prepare(
        `INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, tripId, txId, body.fareLaari),
      buildAuditStatement(c.env.DB, {
        userId: user.id,
        workspaceMode: mode,
        entityType: 'trip',
        entityId: tripId,
        action: 'create',
        next: { fareLaari: body.fareLaari, status: 'received', destination: body.destination },
      })
    );
    await c.env.DB.batch(stmts);

    const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
    recommendation = recommendIncomeAllocation({
      incomeLaari: body.fareLaari,
      safeToSpendResult: snap.summary.safeToSpend,
      reserves: snap.reserves,
      debts: snap.debts,
      savingsGoals: snap.savingsGoals,
      debtWeightPct: snap.settings.debtAllocationPct,
      savingsWeightPct: snap.settings.savingsAllocationPct,
    });
  } else {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, notes, source_external_id)
         VALUES (?, ?, ?, ?, 0, 'earned_pending', ?, ?, ?, ?, ?, ?, ?)`
      ).bind(tripId, user.id, mode, body.fareLaari, body.sourceName ?? 'Pickup Trip', body.destination ?? null, body.distanceKm ?? null, body.durationMins ?? null, earnedAt, body.notes ?? null, body.externalTripId ?? null),
      buildAuditStatement(c.env.DB, {
        userId: user.id,
        workspaceMode: mode,
        entityType: 'trip',
        entityId: tripId,
        action: 'create',
        next: { fareLaari: body.fareLaari, status: 'earned_pending', destination: body.destination },
      })
    );
    await c.env.DB.batch(stmts);
  }

  return c.json({ ok: true, tripId, recommendation }, 201);
});

app.delete('/api/trips/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const tripId = c.req.param('id');

  const trip = await c.env.DB.prepare(
    `SELECT * FROM trips
     WHERE id = ? AND user_id = ? AND workspace_mode = ? AND is_deleted = 0`
  ).bind(tripId, user.id, mode).first<any>();

  if (!trip) return c.json({ error: 'Trip not found.' }, 404);
  if (trip.status !== 'earned_pending' || Number(trip.paid_laari) !== 0) {
    return c.json({ error: 'Only completely unpaid trips can be removed here. Trips with recorded payments must be corrected through their receipt.' }, 409);
  }

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE trips SET is_deleted = 1, updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ? AND is_deleted = 0
         AND status = 'earned_pending' AND paid_laari = 0`
    ).bind(tripId, user.id, mode),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'trip',
      entityId: tripId,
      action: 'delete',
      previous: trip,
      reason: 'Unpaid trip removed by user',
    }),
  ]);

  return c.json({ ok: true });
});

app.post('/api/trips/receive-payment', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    accountId: string;
    amountLaari: number;
    tripIds?: string[];
    paidAt?: string;
    notes?: string;
  }>();

  if (!isPositiveLaari(body.amountLaari)) return c.json({ error: 'Amount must be a positive amount in laari.' }, 400);
  if (!(await hasOwnedAccount(c.env.DB, user.id, mode, body.accountId))) {
    return c.json({ error: 'Receiving account not found in this workspace.' }, 404);
  }
  const paidAt = body.paidAt ?? toMaldivesDateString();

  const tripsRes = await c.env.DB.prepare(
    `SELECT * FROM trips WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 AND status IN ('earned_pending', 'partial')`
  ).bind(user.id, mode).all<any>();

  let candidates = tripsRes.results.map((r) => ({
    id: r.id,
    fareLaari: r.fare_laari,
    paidLaari: r.paid_laari,
    status: r.status,
    sourceName: r.source_name,
    earnedAt: r.earned_at,
  }));
  if (body.tripIds?.length) {
    const idSet = new Set(body.tripIds);
    candidates = candidates.filter((t) => idSet.has(t.id));
  }

  const { allocations, unallocatedRemainderLaari } = reconcileTripPayments({
    trips: candidates,
    paymentAmountLaari: body.amountLaari,
    paidAt,
  });

  // Never credit a payment larger than the outstanding trips being reconciled.
  // Record any unrelated remainder as a separate income entry instead.
  if (unallocatedRemainderLaari > 0) {
    return c.json({
      error: 'Payment exceeds the outstanding balance of the selected trips.',
      unallocatedRemainderLaari,
    }, 400);
  }
  if (allocations.length === 0) {
    return c.json({ error: 'No unpaid trips were found to reconcile.' }, 400);
  }

  const txId = generateId();
  const cat = await c.env.DB.prepare(
    `SELECT id FROM categories WHERE user_id = ? AND workspace_mode = ? AND kind = 'income' LIMIT 1`
  ).bind(user.id, mode).first<{ id: string }>();

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`)
      .bind(body.amountLaari, body.accountId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'income', ?, ?, ?, ?)`
    ).bind(txId, user.id, mode, body.accountId, body.amountLaari, cat?.id ?? null, paidAt, body.notes ?? `Payment for ${allocations.length} trip(s)`),
  ];

  for (const alloc of allocations) {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE trips SET paid_laari = paid_laari + ?, status = ?, paid_at = ?, updated_at = datetime('now') WHERE id = ?`
      ).bind(alloc.appliedLaari, alloc.newStatus, paidAt, alloc.tripId),
      c.env.DB.prepare(
        `INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, alloc.tripId, txId, alloc.appliedLaari)
    );
  }

  stmts.push(
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'trip_payment',
      entityId: txId,
      action: 'create',
      next: { amountLaari: body.amountLaari, allocations },
    })
  );

  await c.env.DB.batch(stmts);
  const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  const recommendation = recommendIncomeAllocation({
    incomeLaari: body.amountLaari,
    safeToSpendResult: snap.summary.safeToSpend,
    reserves: snap.reserves,
    debts: snap.debts,
    savingsGoals: snap.savingsGoals,
    debtWeightPct: snap.settings.debtAllocationPct,
    savingsWeightPct: snap.settings.savingsAllocationPct,
  });

  return c.json({ ok: true, allocations, recommendation }, 201);
});

// ---------- TRANSACTIONS (EXPENSES / UNEXPECTED INCOME / EDIT / DELETE) ----------
app.post('/api/transactions', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    accountId: string;
    type: 'income' | 'expense';
    amountLaari: number;
    categoryId?: string | null;
    occurredAt?: string;
    notes?: string;
    isUnexpected?: boolean;
    forceDuplicate?: boolean;
  }>();

  if (!isPositiveLaari(body.amountLaari)) return c.json({ error: 'Amount must be a positive amount in laari.' }, 400);
  if (body.type !== 'income' && body.type !== 'expense') return c.json({ error: 'Unsupported transaction type.' }, 400);
  if (!(await hasOwnedAccount(c.env.DB, user.id, mode, body.accountId))) {
    return c.json({ error: 'Account not found in this workspace.' }, 404);
  }
  const occurredAt = body.occurredAt ?? toMaldivesDateString();

  if (!body.forceDuplicate) {
    const recent = await c.env.DB.prepare(
      `SELECT id, account_id, type, amount_laari, category_id, occurred_at, is_confirmed FROM transactions
       WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 AND occurred_at = ?`
    ).bind(user.id, mode, occurredAt).all<any>();
    const dup = detectDuplicateTransaction(
      { accountId: body.accountId, type: body.type, amountLaari: body.amountLaari, occurredAt },
      recent.results.map((r) => ({
        id: r.id,
        accountId: r.account_id,
        type: r.type,
        amountLaari: r.amount_laari,
        categoryId: r.category_id,
        occurredAt: r.occurred_at,
        isConfirmed: Boolean(r.is_confirmed),
      }))
    );
    if (dup) {
      return c.json({ duplicateWarning: true, existingTransactionId: dup.id, message: 'A matching transaction on this date and account already exists.' }, 409);
    }
  }

  const txId = generateId();
  const delta = body.type === 'income' ? body.amountLaari : -body.amountLaari;

  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`)
      .bind(delta, body.accountId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(txId, user.id, mode, body.accountId, body.type, body.amountLaari, body.categoryId ?? null, occurredAt, body.notes ?? null),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'transaction',
      entityId: txId,
      action: 'create',
      next: { type: body.type, amountLaari: body.amountLaari, accountId: body.accountId, occurredAt, notes: body.notes },
    }),
  ]);

  let recommendation = null;
  if (body.type === 'income') {
    const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
    recommendation = recommendIncomeAllocation({
      incomeLaari: body.amountLaari,
      isUnexpected: body.isUnexpected,
      safeToSpendResult: snap.summary.safeToSpend,
      reserves: snap.reserves,
      debts: snap.debts,
      savingsGoals: snap.savingsGoals,
      debtWeightPct: snap.settings.debtAllocationPct,
      savingsWeightPct: snap.settings.savingsAllocationPct,
    });
  }

  return c.json({ ok: true, id: txId, recommendation }, 201);
});

app.patch('/api/transactions/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const txId = c.req.param('id');
  const body = await c.req.json<{ amountLaari?: number; categoryId?: string | null; occurredAt?: string; notes?: string }>();

  const existing = await c.env.DB.prepare(
    `SELECT * FROM transactions WHERE id = ? AND user_id = ? AND workspace_mode = ? AND is_deleted = 0`
  ).bind(txId, user.id, mode).first<any>();
  if (!existing) return c.json({ error: 'Transaction not found' }, 404);
  if (existing.type !== 'income' && existing.type !== 'expense') {
    return c.json({ error: 'Transfers, debt repayments, and balance adjustments must be corrected through their original workflow.' }, 400);
  }
  const linkedTripPayment = await c.env.DB.prepare(
    'SELECT id FROM trip_payments WHERE transaction_id = ? AND user_id = ? AND workspace_mode = ? LIMIT 1'
  ).bind(txId, user.id, mode).first();
  if (linkedTripPayment) {
    return c.json({ error: 'This income is linked to a trip payment. Correct it from the trip record to preserve reconciliation.' }, 400);
  }

  const newAmount = body.amountLaari ?? existing.amount_laari;
  if (!isPositiveLaari(newAmount)) return c.json({ error: 'Amount must be a positive amount in laari.' }, 400);
  const oldSigned = existing.type === 'income' ? existing.amount_laari : existing.type === 'expense' ? -existing.amount_laari : 0;
  const newSigned = existing.type === 'income' ? newAmount : existing.type === 'expense' ? -newAmount : 0;
  const balanceDelta = newSigned - oldSigned;

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE transactions SET amount_laari = ?, category_id = ?, occurred_at = ?, notes = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(
      newAmount,
      body.categoryId !== undefined ? body.categoryId : existing.category_id,
      body.occurredAt ?? existing.occurred_at,
      body.notes !== undefined ? body.notes : existing.notes,
      txId,
      user.id,
      mode
    ),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'transaction',
      entityId: txId,
      action: 'update',
      previous: existing,
      next: { ...existing, ...body, amount_laari: newAmount },
    }),
  ];

  if (balanceDelta !== 0) {
    stmts.push(
      c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ?`)
        .bind(balanceDelta, existing.account_id)
    );
  }

  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

app.delete('/api/transactions/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const txId = c.req.param('id');

  const existing = await c.env.DB.prepare(
    `SELECT * FROM transactions WHERE id = ? AND user_id = ? AND workspace_mode = ? AND is_deleted = 0`
  ).bind(txId, user.id, mode).first<any>();
  if (!existing) return c.json({ error: 'Transaction not found' }, 404);
  if (existing.type === 'transfer_in' || existing.type === 'transfer_out' || existing.type === 'adjustment') {
    return c.json({ error: 'Transfers and balance adjustments must be corrected through their original workflow.' }, 400);
  }

  const tripPayments = await c.env.DB.prepare(
    `SELECT tp.id, tp.trip_id, tp.amount_laari FROM trip_payments tp
     WHERE tp.transaction_id = ? AND tp.user_id = ? AND tp.workspace_mode = ?`
  ).bind(txId, user.id, mode).all<any>();
  const debtPayment = existing.type === 'debt_repayment'
    ? await c.env.DB.prepare(
        `SELECT id, debt_id, amount_laari FROM debt_payments
         WHERE transaction_id = ? AND user_id = ? AND workspace_mode = ? LIMIT 1`
      ).bind(txId, user.id, mode).first<any>()
    : null;

  if (existing.type === 'debt_repayment' && !debtPayment) {
    return c.json({ error: 'The linked debt repayment could not be found; no changes were made.' }, 409);
  }

  const reverseDelta = existing.type === 'income' ? -existing.amount_laari : existing.amount_laari;
  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE transactions SET is_deleted = 1, updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ? AND is_deleted = 0`
    ).bind(txId, user.id, mode),
    c.env.DB.prepare(
      `UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(reverseDelta, existing.account_id, user.id, mode),
  ];

  if (debtPayment) {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE debts SET outstanding_laari = outstanding_laari + ?,
         is_settled = 0, updated_at = datetime('now')
         WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(debtPayment.amount_laari, debtPayment.debt_id, user.id, mode),
      c.env.DB.prepare(
        `DELETE FROM debt_payments WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(debtPayment.id, user.id, mode)
    );
  }

  for (const payment of tripPayments.results) {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE trips SET paid_laari = MAX(0, paid_laari - ?),
         status = CASE
           WHEN MAX(0, paid_laari - ?) = 0 THEN 'earned_pending'
           WHEN MAX(0, paid_laari - ?) < fare_laari THEN 'partial'
           ELSE 'received'
         END,
         paid_at = (SELECT MAX(t.occurred_at) FROM trip_payments p
           JOIN transactions t ON t.id = p.transaction_id
           WHERE p.trip_id = trips.id AND p.transaction_id != ? AND t.is_deleted = 0),
         updated_at = datetime('now')
         WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(payment.amount_laari, payment.amount_laari, payment.amount_laari, txId, payment.trip_id, user.id, mode),
      c.env.DB.prepare(
        `DELETE FROM trip_payments WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(payment.id, user.id, mode)
    );
  }

  stmts.push(buildAuditStatement(c.env.DB, {
    userId: user.id,
    workspaceMode: mode,
    entityType: 'transaction',
    entityId: txId,
    action: 'delete',
    previous: {
      ...existing,
      linkedTripPayments: tripPayments.results,
      linkedDebtPayment: debtPayment,
    },
    reason: debtPayment ? 'Debt repayment reversed' : tripPayments.results.length ? 'Trip payment receipt reversed' : undefined,
  }));

  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

// ---------- RESERVES & APPROVAL ----------
app.post('/api/reserves', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    name: string;
    kind: string;
    targetLaari: number;
    isEssential?: boolean;
    dueDay?: number | null;
    linkedAccountId?: string | null;
    isRecurring?: boolean;
    recurrenceFrequency?: 'weekly' | 'monthly' | 'yearly' | null;
    nextDueAt?: string | null;
    showOnCalendar?: boolean;
  }>();
  if (body.isRecurring && (!body.recurrenceFrequency || !['weekly', 'monthly', 'yearly'].includes(body.recurrenceFrequency) || !body.nextDueAt || !/^\d{4}-\d{2}-\d{2}$/.test(body.nextDueAt))) return c.json({ error: 'Choose a valid recurrence frequency and next due date.' }, 400);
  const id = generateId();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, is_recurring, recurrence_frequency, next_due_at, show_on_calendar)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, user.id, mode, body.name, body.kind, body.targetLaari, body.isEssential !== false ? 1 : 0, body.dueDay ?? null, body.linkedAccountId ?? null, body.isRecurring ? 1 : 0, body.isRecurring ? body.recurrenceFrequency : null, body.isRecurring ? body.nextDueAt : null, body.showOnCalendar && body.isRecurring ? 1 : 0),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'reserve',
      entityId: id,
      action: 'create',
      next: body,
    }),
  ]);
  return c.json({ ok: true, id }, 201);
});

app.patch('/api/reserves/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const reserveId = c.req.param('id');
  const body = await c.req.json<{
    name?: string;
    targetLaari?: number;
    dueDay?: number | null;
    linkedAccountId?: string | null;
    isRecurring?: boolean;
    recurrenceFrequency?: 'weekly' | 'monthly' | 'yearly' | null;
    nextDueAt?: string | null;
    showOnCalendar?: boolean;
  }>();
  if (body.isRecurring && (!body.recurrenceFrequency || !['weekly', 'monthly', 'yearly'].includes(body.recurrenceFrequency) || !body.nextDueAt || !/^\d{4}-\d{2}-\d{2}$/.test(body.nextDueAt))) return c.json({ error: 'Choose a valid recurrence frequency and next due date.' }, 400);
  const existing = await c.env.DB.prepare(
    `SELECT * FROM reserves WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(reserveId, user.id, mode).first<any>();
  if (!existing) return c.json({ error: 'Reserve not found' }, 404);

  await c.env.DB.prepare(
    `UPDATE reserves SET name = ?, target_laari = ?, due_day = ?, linked_account_id = ?, is_recurring = ?, recurrence_frequency = ?, next_due_at = ?, show_on_calendar = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  )
    .bind(
      body.name ?? existing.name,
      body.targetLaari ?? existing.target_laari,
      body.dueDay !== undefined ? body.dueDay : existing.due_day,
      body.linkedAccountId !== undefined ? body.linkedAccountId : existing.linked_account_id,
      body.isRecurring !== undefined ? (body.isRecurring ? 1 : 0) : existing.is_recurring,
      body.isRecurring === false ? null : (body.recurrenceFrequency ?? existing.recurrence_frequency),
      body.isRecurring === false ? null : (body.nextDueAt ?? existing.next_due_at),
      body.isRecurring !== undefined ? (body.isRecurring && body.showOnCalendar ? 1 : 0) : existing.show_on_calendar,
      reserveId,
      user.id,
      mode
    )
    .run();
  return c.json({ ok: true });
});

app.post('/api/reserves/allocate', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    allocations: Array<{ reserveId: string; deltaLaari: number; reason?: string }>;
  }>();

  if (!Array.isArray(body.allocations) || body.allocations.length > 100) {
    return c.json({ error: 'Provide between 1 and 100 reserve allocations.' }, 400);
  }
  const stmts: D1PreparedStatement[] = [];
  for (const item of body.allocations) {
    if (!Number.isSafeInteger(item.deltaLaari)) {
      return c.json({ error: 'Reserve allocations must use whole-laari amounts.' }, 400);
    }
    if (item.deltaLaari === 0) continue;
    const reserve = await c.env.DB.prepare(
      'SELECT id, allocated_laari FROM reserves WHERE id = ? AND user_id = ? AND workspace_mode = ?'
    ).bind(item.reserveId, user.id, mode).first<{ id: string; allocated_laari: number }>();
    if (!reserve) return c.json({ error: 'A reserve was not found in this workspace.' }, 404);
    if (item.deltaLaari < -reserve.allocated_laari) {
      return c.json({ error: 'Cannot withdraw more than the reserve currently holds.' }, 400);
    }
    stmts.push(
      c.env.DB.prepare(
        `UPDATE reserves SET allocated_laari = MAX(0, allocated_laari + ?), updated_at = datetime('now')
         WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(item.deltaLaari, item.reserveId, user.id, mode),
      c.env.DB.prepare(
        `INSERT INTO reserve_movements (id, user_id, workspace_mode, reserve_id, delta_laari, reason) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, item.reserveId, item.deltaLaari, item.reason ?? 'User-approved allocation')
    );
  }
  if (stmts.length > 0) {
    await c.env.DB.batch(stmts);
  }
  return c.json({ ok: true });
});

// ---------- DEBTS ----------
app.post('/api/debts', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    creditorName: string;
    creditorNickname?: string;
    originalLaari: number;
    outstandingLaari?: number;
    urgency?: 'flexible' | 'moderate' | 'urgent';
    plannedMonthlyLaari?: number;
    notes?: string;
  }>();
  const id = generateId();
  const outstanding = body.outstandingLaari ?? body.originalLaari;
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO debts (id, user_id, workspace_mode, creditor_name, creditor_nickname, original_laari, outstanding_laari, urgency, planned_monthly_laari, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, user.id, mode, body.creditorName, body.creditorNickname ?? null, body.originalLaari, outstanding, body.urgency ?? 'flexible', body.plannedMonthlyLaari ?? 0, body.notes ?? null),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'debt',
      entityId: id,
      action: 'create',
      next: body,
    }),
  ]);
  return c.json({ ok: true, id }, 201);
});

app.post('/api/debts/:id/repay', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const debtId = c.req.param('id');
  const body = await c.req.json<{ accountId: string; amountLaari: number; paidAt?: string; notes?: string }>();

  const debt = await c.env.DB.prepare(
    `SELECT * FROM debts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(debtId, user.id, mode).first<any>();
  if (!debt) return c.json({ error: 'Debt not found' }, 404);

  if (!isPositiveLaari(body.amountLaari)) return c.json({ error: 'Repayment must be a positive amount in laari.' }, 400);
  if (!(await hasOwnedAccount(c.env.DB, user.id, mode, body.accountId))) {
    return c.json({ error: 'Payment account not found in this workspace.' }, 404);
  }
  const paidAt = body.paidAt ?? toMaldivesDateString();
  const applied = Math.min(body.amountLaari, debt.outstanding_laari);
  if (applied <= 0) return c.json({ error: 'Debt is already settled.' }, 400);

  const newOutstanding = debt.outstanding_laari - applied;
  const txId = generateId();

  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari - ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`)
      .bind(applied, body.accountId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'debt_repayment', ?, ?, ?)`
    ).bind(txId, user.id, mode, body.accountId, applied, paidAt, body.notes ?? `Debt repayment: ${debt.creditor_nickname || debt.creditor_name}`),
    c.env.DB.prepare(
      `UPDATE debts SET outstanding_laari = ?, is_settled = ?, updated_at = datetime('now') WHERE id = ?`
    ).bind(newOutstanding, newOutstanding === 0 ? 1 : 0, debtId),
    c.env.DB.prepare(
      `INSERT INTO debt_payments (id, user_id, workspace_mode, debt_id, transaction_id, amount_laari, paid_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(generateId(), user.id, mode, debtId, txId, applied, paidAt, body.notes ?? null),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'debt',
      entityId: debtId,
      action: 'update',
      previous: { outstanding_laari: debt.outstanding_laari },
      next: { outstanding_laari: newOutstanding, repaidLaari: applied },
    }),
  ]);

  return c.json({ ok: true, newOutstandingLaari: newOutstanding });
});

// ---------- SAVINGS GOALS ----------
app.post('/api/savings', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    name: string;
    targetLaari: number;
    plannedMonthlyLaari?: number;
    isEmergencyFund?: boolean;
    linkedAccountId?: string | null;
  }>();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO savings_goals (id, user_id, workspace_mode, name, target_laari, current_laari, planned_monthly_laari, linked_account_id, is_emergency_fund)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
  ).bind(id, user.id, mode, body.name, body.targetLaari, body.plannedMonthlyLaari ?? 0, body.linkedAccountId ?? null, body.isEmergencyFund ? 1 : 0).run();
  return c.json({ ok: true, id }, 201);
});

app.patch('/api/savings/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const goalId = c.req.param('id');
  const body = await c.req.json<{
    name?: string;
    targetLaari?: number;
    linkedAccountId?: string | null;
  }>();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM savings_goals WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(goalId, user.id, mode).first<any>();
  if (!existing) return c.json({ error: 'Savings goal not found' }, 404);

  await c.env.DB.prepare(
    `UPDATE savings_goals SET name = ?, target_laari = ?, linked_account_id = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  )
    .bind(
      body.name ?? existing.name,
      body.targetLaari ?? existing.target_laari,
      body.linkedAccountId !== undefined ? body.linkedAccountId : existing.linked_account_id,
      goalId,
      user.id,
      mode
    )
    .run();
  return c.json({ ok: true });
});

app.post('/api/savings/:id/contribute', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const goalId = c.req.param('id');
  const body = await c.req.json<{ deltaLaari: number; notes?: string }>();
  if (!Number.isSafeInteger(body.deltaLaari) || body.deltaLaari === 0) {
    return c.json({ error: 'Contribution must be a non-zero whole-laari amount.' }, 400);
  }
  const goal = await c.env.DB.prepare(
    'SELECT id FROM savings_goals WHERE id = ? AND user_id = ? AND workspace_mode = ?'
  ).bind(goalId, user.id, mode).first();
  if (!goal) return c.json({ error: 'Savings goal not found in this workspace.' }, 404);
  const today = toMaldivesDateString();

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE savings_goals SET current_laari = MAX(0, current_laari + ?), updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(body.deltaLaari, goalId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO savings_contributions (id, user_id, workspace_mode, goal_id, delta_laari, contributed_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(generateId(), user.id, mode, goalId, body.deltaLaari, today, body.notes ?? null),
  ]);
  return c.json({ ok: true });
});

// ---------- RECURRING & SUBSCRIPTIONS ----------
app.post('/api/recurring', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    name: string;
    amountLaari: number;
    frequency: 'weekly' | 'monthly' | 'yearly';
    dueDay: number;
    nextDueAt: string;
    isEssential?: boolean;
  }>();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO recurring_rules (id, user_id, workspace_mode, name, amount_laari, frequency, due_day, is_essential, next_due_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, user.id, mode, body.name, body.amountLaari, body.frequency, body.dueDay, body.isEssential !== false ? 1 : 0, body.nextDueAt).run();
  return c.json({ ok: true, id }, 201);
});

app.post('/api/subscriptions', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    name: string;
    amountLaari: number;
    frequency: 'weekly' | 'monthly' | 'yearly';
    nextRenewalAt: string;
    notes?: string;
  }>();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO subscriptions (id, user_id, workspace_mode, name, amount_laari, frequency, next_renewal_at, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, user.id, mode, body.name, body.amountLaari, body.frequency, body.nextRenewalAt, body.notes ?? null).run();
  return c.json({ ok: true, id }, 201);
});

app.patch('/api/subscriptions/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const subId = c.req.param('id');
  const body = await c.req.json<{
    name?: string;
    amountLaari?: number;
    frequency?: 'weekly' | 'monthly' | 'yearly';
    isActive?: boolean;
    nextRenewalAt?: string;
    notes?: string | null;
  }>();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM subscriptions WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(subId, user.id, mode).first<any>();
  if (!existing) return c.json({ error: 'Subscription not found' }, 404);

  if (body.name !== undefined && !body.name.trim()) {
    return c.json({ error: 'Subscription name is required.' }, 400);
  }
  if (body.amountLaari !== undefined && !isPositiveLaari(body.amountLaari)) {
    return c.json({ error: 'Subscription amount must be a positive whole-laari amount.' }, 400);
  }
  if (body.frequency !== undefined && !['weekly', 'monthly', 'yearly'].includes(body.frequency)) {
    return c.json({ error: 'Invalid billing frequency.' }, 400);
  }
  if (body.nextRenewalAt !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(body.nextRenewalAt)) {
    return c.json({ error: 'Renewal date must be a valid date.' }, 400);
  }

  const amountLaari = body.amountLaari ?? existing.amount_laari;
  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE subscriptions SET name = ?, amount_laari = ?, frequency = ?, is_active = ?, next_renewal_at = ?, notes = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(
      body.name?.trim() ?? existing.name,
      amountLaari,
      body.frequency ?? existing.frequency,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active,
      body.nextRenewalAt ?? existing.next_renewal_at,
      body.notes !== undefined ? body.notes : existing.notes,
      subId,
      user.id,
      mode
    ),
  ];

  if (body.amountLaari !== undefined && body.amountLaari !== existing.amount_laari) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO subscription_price_history (id, user_id, workspace_mode, subscription_id, old_laari, new_laari)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, subId, existing.amount_laari, body.amountLaari)
    );
  }

  stmts.push(buildAuditStatement(c.env.DB, {
    userId: user.id,
    workspaceMode: mode,
    entityType: 'subscription',
    entityId: subId,
    action: 'update',
    previous: existing,
    next: { ...existing, name: body.name?.trim() ?? existing.name, amount_laari: amountLaari,
      frequency: body.frequency ?? existing.frequency, next_renewal_at: body.nextRenewalAt ?? existing.next_renewal_at,
      is_active: body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active },
  }));

  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

app.delete('/api/subscriptions/:id', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const subId = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT * FROM subscriptions WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(subId, user.id, mode).first<any>();
  if (!existing) return c.json({ error: 'Subscription not found' }, 404);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `DELETE FROM subscriptions WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(subId, user.id, mode),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'subscription',
      entityId: subId,
      action: 'delete',
      previous: existing,
      reason: 'User deleted subscription',
    }),
  ]);
  return c.json({ ok: true });
});

// ---------- REPORTS ----------
app.get('/api/reports', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const period = c.req.query('period') ?? 'monthly';
  const ref = c.req.query('date') ?? toMaldivesDateString();

  const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  let range = { startDate: ref, endDate: ref };
  if (period === 'weekly') {
    range = getSundayToSaturdayWeek(ref);
  } else if (period === 'monthly') {
    range = getMonthlyBudgetCycle(ref, snap.settings.budgetAnchorDay);
  } else if (period === 'yearly') {
    const yr = ref.slice(0, 4);
    range = { startDate: `${yr}-01-01`, endDate: `${yr}-12-31` };
  }

  const report = generatePeriodReport({
    transactions: snap.transactions,
    trips: snap.trips,
    categories: snap.categories,
    startDate: range.startDate,
    endDate: range.endDate,
  });

  return c.json({ period, ...report });
});

// ---------- AUDIT LOG & UNDO ----------
app.get('/api/audit', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const res = await c.env.DB.prepare(
    `SELECT * FROM audit_logs WHERE user_id = ? AND workspace_mode = ? ORDER BY created_at DESC LIMIT 100`
  ).bind(user.id, mode).all<any>();
  return c.json({ logs: res.results });
});

app.post('/api/audit/:id/undo', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const logId = c.req.param('id');

  const log = await c.env.DB.prepare(
    `SELECT * FROM audit_logs WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(logId, user.id, mode).first<any>();

  if (!log || log.entity_type !== 'transaction' || log.action !== 'delete' || !log.previous_json) {
    return c.json({ error: 'Only deleted transactions can be safely restored via one-click undo.' }, 400);
  }

  const prev = JSON.parse(log.previous_json);
  const restoreDelta = prev.type === 'income' ? prev.amount_laari
    : prev.type === 'expense' ? -prev.amount_laari
    : prev.type === 'debt_repayment' ? -prev.amount_laari : 0;

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE transactions SET is_deleted = 0, updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(prev.id, user.id, mode),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'transaction',
      entityId: prev.id,
      action: 'restore',
      next: prev,
      reason: `Restored from audit log ${logId}`,
    }),
  ];
  if (restoreDelta !== 0) {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE accounts SET balance_laari = balance_laari + ?
         WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(restoreDelta, prev.account_id, user.id, mode)
    );
  }

  if (prev.linkedDebtPayment) {
    const payment = prev.linkedDebtPayment;
    stmts.push(
      c.env.DB.prepare(
        `UPDATE debts SET outstanding_laari = MAX(0, outstanding_laari - ?),
         is_settled = CASE WHEN MAX(0, outstanding_laari - ?) = 0 THEN 1 ELSE 0 END,
         updated_at = datetime('now')
         WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(payment.amount_laari, payment.amount_laari, payment.debt_id, user.id, mode),
      c.env.DB.prepare(
        `INSERT INTO debt_payments (id, user_id, workspace_mode, debt_id, transaction_id, amount_laari, paid_at, notes)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM debt_payments WHERE id = ?)`
      ).bind(payment.id, user.id, mode, payment.debt_id, prev.id, payment.amount_laari,
        payment.paid_at ?? prev.occurred_at, payment.notes ?? null, payment.id)
    );
  }

  for (const payment of prev.linkedTripPayments ?? []) {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE trips SET paid_laari = MIN(fare_laari, paid_laari + ?),
         status = CASE
           WHEN MIN(fare_laari, paid_laari + ?) >= fare_laari THEN 'received'
           WHEN MIN(fare_laari, paid_laari + ?) > 0 THEN 'partial'
           ELSE 'earned_pending'
         END,
         paid_at = ?, updated_at = datetime('now')
         WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(payment.amount_laari, payment.amount_laari, payment.amount_laari,
        prev.occurred_at, payment.trip_id, user.id, mode),
      c.env.DB.prepare(
        `INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari)
         SELECT ?, ?, ?, ?, ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM trip_payments WHERE id = ?)`
      ).bind(payment.id, user.id, mode, payment.trip_id, prev.id, payment.amount_laari, payment.id)
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

// ---------- DEMO RESET & BACKUP EXPORT/RESTORE ----------
app.post('/api/demo/reset', async (c) => {
  const user = c.get('user');
  await resetAndSeedDemoWorkspace(c.env.DB, user.id);
  return c.json({ ok: true });
});

app.get('/api/backup/export', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  return c.json({
    exportedAt: new Date().toISOString(),
    version: '1.0.0',
    workspaceMode: mode,
    data: snap,
  });
});

app.post('/api/backup/restore', async (c) => {
  const user = c.get('user');
  const mode = c.get('workspaceMode');
  const body = await c.req.json<{
    data?: { accounts?: Array<{ id: string; balanceLaari: number; isConfirmed: boolean; lastVerifiedAt: string | null }> };
    confirmOverwrite?: boolean;
  }>();

  if (!body.confirmOverwrite) {
    return c.json({
      requiresConfirmation: true,
      message: 'Restore will not silently overwrite newer data. Confirm to apply non-destructive account sync.',
    }, 409);
  }

  // Non-destructive: only inserts missing accounts or updates if confirmed
  const accounts = body.data?.accounts ?? [];
  for (const acc of accounts) {
    const exists = await c.env.DB.prepare(
      `SELECT id FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(acc.id, user.id, mode).first();
    if (exists) {
      await c.env.DB.prepare(
        `UPDATE accounts SET balance_laari = ?, is_confirmed = ?, last_verified_at = ? WHERE id = ?`
      ).bind(acc.balanceLaari, acc.isConfirmed ? 1 : 0, acc.lastVerifiedAt, acc.id).run();
    }
  }
  await c.env.DB.batch([
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: 'backup',
      entityId: user.id,
      action: 'restore',
      reason: 'User-confirmed backup restore',
    }),
  ]);
  return c.json({ ok: true });
});

export default app;
