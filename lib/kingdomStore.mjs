import { db, CustomerError, token } from './customerStore.mjs';

let schemaReady = false;

function ensureSchema() {
  const database = db();
  if (schemaReady) return database;
  database.exec(\`
    CREATE TABLE IF NOT EXISTS kingdom_membership_requests (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      motivation TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','withdrawn')),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      reviewed_at INTEGER,
      reviewed_by TEXT,
      reviewer_note TEXT
    );
    CREATE INDEX IF NOT EXISTS kingdom_requests_customer
      ON kingdom_membership_requests(customer_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS kingdom_requests_status
      ON kingdom_membership_requests(status, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS kingdom_one_pending_request
      ON kingdom_membership_requests(customer_id) WHERE status='pending';

    CREATE TABLE IF NOT EXISTS kingdom_memberships (
      customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
      membership_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK(status IN ('active','suspended','ended')),
      joined_at INTEGER NOT NULL,
      approved_by TEXT NOT NULL,
      request_id TEXT NOT NULL UNIQUE REFERENCES kingdom_membership_requests(id)
    );
  \`);
  schemaReady = true;
  return database;
}

function eligiblePurchase(database, customerId) {
  return database.prepare(\`
    SELECT label, kind, claimed_at
    FROM claim_codes
    WHERE claimed_by=? AND kingdom_eligible=1 AND revoked=0
    ORDER BY claimed_at DESC
    LIMIT 1
  \`).get(customerId) || null;
}

export function membershipOverview(user) {
  const database = ensureSchema();
  const purchase = eligiblePurchase(database, user.id);
  const membership = database.prepare(\`
    SELECT membership_code, status, joined_at
    FROM kingdom_memberships WHERE customer_id=?
  \`).get(user.id) || null;
  const request = database.prepare(\`
    SELECT id, motivation, status, created_at, updated_at, reviewed_at, reviewer_note
    FROM kingdom_membership_requests
    WHERE customer_id=? ORDER BY created_at DESC LIMIT 1
  \`).get(user.id) || null;

  return {
    username: user.username,
    eligible: Boolean(purchase),
    purchase: purchase ? {
      productLabel: purchase.label,
      productType: purchase.kind,
      redeemedAt: purchase.claimed_at
    } : null,
    membership,
    request
  };
}

export function submitMembershipRequest(user, motivation) {
  const database = ensureSchema();
  if (typeof motivation !== 'string' || motivation.trim().length < 20 || motivation.trim().length > 2000) {
    throw new CustomerError('Please write between 20 and 2,000 characters about why you would like to join.');
  }
  if (!eligiblePurchase(database, user.id)) {
    throw new CustomerError('A verified Royal Chaos album purchase is required before requesting Kingdom membership.', 403);
  }
  const membership = database.prepare(
    "SELECT status FROM kingdom_memberships WHERE customer_id=?"
  ).get(user.id);
  if (membership?.status === 'active') {
    throw new CustomerError('This account is already an active Kingdom member.', 409);
  }
  const pending = database.prepare(\`
    SELECT id, motivation, status, created_at, updated_at
    FROM kingdom_membership_requests
    WHERE customer_id=? AND status='pending'
    ORDER BY created_at DESC LIMIT 1
  \`).get(user.id);
  if (pending) return pending;

  const now = Date.now();
  const request = {
    id: token(),
    customer_id: user.id,
    motivation: motivation.trim(),
    status: 'pending',
    created_at: now,
    updated_at: now
  };
  try {
    database.prepare(\`
      INSERT INTO kingdom_membership_requests
      (id, customer_id, motivation, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    \`).run(request.id, request.customer_id, request.motivation, request.status, now, now);
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) {
      const existing = database.prepare(\`
        SELECT id, motivation, status, created_at, updated_at
        FROM kingdom_membership_requests WHERE customer_id=? AND status='pending'
        ORDER BY created_at DESC LIMIT 1
      \`).get(user.id);
      if (existing) return existing;
    }
    throw error;
  }
  return {
    id: request.id,
    motivation: request.motivation,
    status: request.status,
    created_at: now,
    updated_at: now
  };
}

export function listMembershipRequests() {
  const database = ensureSchema();
  return database.prepare(\`
    SELECT r.id, r.motivation, r.status, r.created_at, r.updated_at,
           r.reviewed_at, r.reviewed_by, r.reviewer_note,
           c.username
    FROM kingdom_membership_requests r
    JOIN customers c ON c.id=r.customer_id
    ORDER BY CASE r.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
             r.created_at DESC
    LIMIT 200
  \`).all();
}

export function reviewMembershipRequest({ requestId, decision, note = '' }) {
  const database = ensureSchema();
  if (typeof requestId !== 'string' || requestId.length > 100) {
    throw new CustomerError('Choose a valid membership request.');
  }
  if (!['approve', 'reject'].includes(decision)) {
    throw new CustomerError('Choose approve or reject.');
  }
  if (typeof note !== 'string' || note.length > 2000) {
    throw new CustomerError('The review note must be 2,000 characters or fewer.');
  }

  database.exec('BEGIN IMMEDIATE');
  try {
    const request = database.prepare(
      'SELECT * FROM kingdom_membership_requests WHERE id=?'
    ).get(requestId);
    if (!request) throw new CustomerError('Membership request not found.', 404);
    if (request.status !== 'pending') throw new CustomerError('This request has already been reviewed.', 409);

    const now = Date.now();
    let membershipCode = null;
    if (decision === 'approve') {
      const existing = database.prepare(
        "SELECT status FROM kingdom_memberships WHERE customer_id=?"
      ).get(request.customer_id);
      if (existing?.status === 'active') {
        throw new CustomerError('This account already has active Kingdom membership.', 409);
      }
      membershipCode = \`KOSV-\${new Date(now).getUTCFullYear()}-\${token().slice(0, 8).toUpperCase()}\`;
      database.prepare(\`
        INSERT INTO kingdom_memberships
        (customer_id, membership_code, status, joined_at, approved_by, request_id)
        VALUES (?, ?, 'active', ?, 'site-owner', ?)
      \`).run(request.customer_id, membershipCode, now, request.id);
    }

    const status = decision === 'approve' ? 'approved' : 'rejected';
    database.prepare(\`
      UPDATE kingdom_membership_requests
      SET status=?, updated_at=?, reviewed_at=?, reviewed_by='site-owner', reviewer_note=?
      WHERE id=? AND status='pending'
    \`).run(status, now, now, note.trim(), request.id);
    database.exec('COMMIT');
    return { id: request.id, status, membershipCode };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}
