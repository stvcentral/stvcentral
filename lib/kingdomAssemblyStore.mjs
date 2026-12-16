import { db, CustomerError, token, limit } from './customerStore.mjs';
import { membershipOverview } from './kingdomStore.mjs';

let schemaReady = false;
const STATUSES = ['PROPOSÉ', 'EN REVUE', 'ADOPTÉ', 'REJETÉ', 'RETIRÉ', 'REMPLACÉ'];
const TYPES = ['amendement', 'addendum', 'manifeste', 'protocole'];

function ensureSchema() {
  const database = db();
  if (schemaReady) return database;
  // Ensure the membership tables exist before the Assembly checks active membership.
  membershipOverview({ id: '__assembly_schema__', username: 'system' });
  database.exec(\`
    CREATE TABLE IF NOT EXISTS kingdom_constitution_versions (
      version TEXT PRIMARY KEY,
      ratification_status TEXT NOT NULL CHECK(ratification_status IN ('NON_RATIFIEE','RATIFIEE')),
      document_ref TEXT NOT NULL,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      created_by TEXT NOT NULL,
      ratified_at INTEGER,
      ratified_by TEXT,
      is_current INTEGER NOT NULL DEFAULT 0 CHECK(is_current IN (0,1))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS kingdom_one_current_constitution
      ON kingdom_constitution_versions(is_current) WHERE is_current=1;

    CREATE TABLE IF NOT EXISTS kingdom_assembly_proposals (
      id TEXT PRIMARY KEY,
      proposal_code TEXT NOT NULL UNIQUE,
      proposal_type TEXT NOT NULL CHECK(proposal_type IN ('amendement','addendum','manifeste','protocole')),
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      problem TEXT NOT NULL,
      current_text TEXT NOT NULL DEFAULT '',
      proposed_text TEXT NOT NULL,
      justification TEXT NOT NULL,
      sources_json TEXT NOT NULL DEFAULT '[]',
      impacts_json TEXT NOT NULL DEFAULT '[]',
      risks_json TEXT NOT NULL DEFAULT '[]',
      permissions_json TEXT NOT NULL DEFAULT '[]',
      verification_plan TEXT NOT NULL,
      independent_review TEXT NOT NULL CHECK(independent_review IN ('non_effectuee','requise','effectuee')),
      base_version TEXT NOT NULL REFERENCES kingdom_constitution_versions(version),
      submitter_type TEXT NOT NULL CHECK(submitter_type IN ('member','ai','owner')),
      submitter_label TEXT NOT NULL,
      mandate_reference TEXT NOT NULL DEFAULT '',
      submitter_customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
      status TEXT NOT NULL CHECK(status IN ('PROPOSÉ','EN REVUE','ADOPTÉ','REJETÉ','RETIRÉ','REMPLACÉ')),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      reviewed_at INTEGER,
      reviewed_by TEXT,
      reviewer_note TEXT NOT NULL DEFAULT '',
      adopted_version TEXT REFERENCES kingdom_constitution_versions(version),
      replaced_by TEXT REFERENCES kingdom_assembly_proposals(id)
    );
    CREATE INDEX IF NOT EXISTS kingdom_assembly_status
      ON kingdom_assembly_proposals(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS kingdom_assembly_submitter
      ON kingdom_assembly_proposals(submitter_customer_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS kingdom_assembly_events (
      id TEXT PRIMARY KEY,
      proposal_id TEXT NOT NULL REFERENCES kingdom_assembly_proposals(id) ON DELETE CASCADE,
      actor_type TEXT NOT NULL CHECK(actor_type IN ('member','ai','owner','system')),
      actor_label TEXT NOT NULL,
      action TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT,
      note TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS kingdom_assembly_events_proposal
      ON kingdom_assembly_events(proposal_id, created_at);

  `);
  // The timestamp is supplied separately to keep the seed deterministic in shape.
  const seeded = database.prepare("SELECT version FROM kingdom_constitution_versions WHERE version='0.2'").get();
  if (!seeded) {
    database.prepare(\`
      INSERT INTO kingdom_constitution_versions
      (version, ratification_status, document_ref, title, notes, created_at, created_by, is_current)
      VALUES ('0.2','NON_RATIFIEE','Kingdom Infrastructure Library / Kingdom_Constitution_v0.2.md',
        'Constitution du Kingdom of Saint Vincent',
        'Version candidate de référence. Non ratifiée.', ?, 'system', 1)
    \`).run(Date.now());
  }
  const proposalColumns = database.prepare('PRAGMA table_info(kingdom_assembly_proposals)').all().map(column => column.name);
  if (!proposalColumns.includes('mandate_reference')) {
    database.exec("ALTER TABLE kingdom_assembly_proposals ADD COLUMN mandate_reference TEXT NOT NULL DEFAULT ''");
  }
  schemaReady = true;
  return database;
}

function requireActiveMember(user) {
  if (!user?.id) throw new CustomerError('Please sign in to access the Constitutional Assembly.', 401);
  const membership = membershipOverview(user).membership;
  if (membership?.status !== 'active') {
    throw new CustomerError('Active Kingdom membership is required to access the Assembly.', 403);
  }
}

function currentVersion(database = ensureSchema()) {
  return database.prepare(\`
    SELECT version, ratification_status, document_ref, title, notes, created_at, is_current
    FROM kingdom_constitution_versions WHERE is_current=1 LIMIT 1
  \`).get() || null;
}

function cleanText(value, label, min, max, optional = false) {
  if (optional && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new CustomerError(\`\${label}: enter between \${min} and \${max} characters.\`);
  }
  return value.trim();
}

function cleanList(value, label) {
  if (value === undefined || value === null || value === '') return [];
  const items = Array.isArray(value) ? value : String(value).split('\\n');
  if (items.length > 20) throw new CustomerError(\`\${label}: no more than 20 entries.\`);
  return items.map(item => {
    if (typeof item !== 'string' || !item.trim() || item.trim().length > 500) {
      throw new CustomerError(\`\${label}: each entry must contain 1–500 characters.\`);
    }
    return item.trim();
  });
}

function decodeProposal(row, { owner = false, userId = null } = {}) {
  if (!row) return null;
  const proposal = {
    id: row.id,
    code: row.proposal_code,
    type: row.proposal_type,
    title: row.title,
    summary: row.summary,
    problem: row.problem,
    currentText: row.current_text,
    proposedText: row.proposed_text,
    justification: row.justification,
    sources: JSON.parse(row.sources_json),
    impacts: JSON.parse(row.impacts_json),
    risks: JSON.parse(row.risks_json),
    permissions: JSON.parse(row.permissions_json),
    verificationPlan: row.verification_plan,
    independentReview: row.independent_review,
    baseVersion: row.base_version,
    submitterType: row.submitter_type,
    submitterLabel: row.submitter_label,
    mandateReference: row.mandate_reference || '',
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isMine: Boolean(userId && row.submitter_customer_id === userId),
    adoptedVersion: row.adopted_version,
    replacedBy: row.replaced_by
  };
  if (owner) {
    proposal.submitterCustomerId = row.submitter_customer_id;
    proposal.reviewedAt = row.reviewed_at;
    proposal.reviewedBy = row.reviewed_by;
    proposal.reviewerNote = row.reviewer_note;
  }
  return proposal;
}

function addEvent(database, { proposalId, actorType, actorLabel, action, fromStatus = null, toStatus = null, note = '' }) {
  database.prepare(\`
    INSERT INTO kingdom_assembly_events
    (id, proposal_id, actor_type, actor_label, action, from_status, to_status, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  \`).run(token(), proposalId, actorType, actorLabel, action, fromStatus, toStatus, note, Date.now());
}

export function listConstitutionVersions() {
  const database = ensureSchema();
  return database.prepare(\`
    SELECT version, ratification_status, document_ref, title, notes, created_at, created_by, is_current
    FROM kingdom_constitution_versions ORDER BY created_at DESC, version DESC
  \`).all();
}

export function submitAssemblyProposal({ user = null, data, submitterType = 'member', submitterLabel = '' }) {
  const database = ensureSchema();
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new CustomerError('Invalid proposal payload.');
  if (submitterType === 'member') requireActiveMember(user);
  if (!['member', 'ai', 'owner'].includes(submitterType)) throw new CustomerError('Invalid proposal source.');
  const label = submitterType === 'member'
    ? user.username
    : cleanText(submitterLabel, 'Submitter identity', 2, 120);
  if (submitterType === 'member') limit('assembly-member:' + user.id, 10, 24 * 60 * 60 * 1000);
  if (submitterType === 'ai') limit('assembly-ai:' + label, 30, 24 * 60 * 60 * 1000);
  const mandateReference = submitterType === 'ai'
    ? cleanText(data?.mandateReference, 'AI mandate reference', 5, 300)
    : cleanText(data?.mandateReference, 'Mandate reference', 0, 300, true);
  const type = data?.type;
  if (!TYPES.includes(type)) throw new CustomerError('Choose amendment, addendum, manifesto, or protocol.');
  const title = cleanText(data.title, 'Title', 6, 160);
  const summary = cleanText(data.summary, 'Summary', 20, 1200);
  const problem = cleanText(data.problem, 'Problem', 20, 2000);
  const currentText = cleanText(data.currentText, 'Current text', 0, 4000, true);
  const proposedText = cleanText(data.proposedText, 'Proposed text', 20, 4000);
  const justification = cleanText(data.justification, 'Justification', 20, 2000);
  const verificationPlan = cleanText(data.verificationPlan, 'Verification plan', 10, 2000);
  const independentReview = data.independentReview || 'non_effectuee';
  if (!['non_effectuee', 'requise', 'effectuee'].includes(independentReview)) {
    throw new CustomerError('Choose a valid independent-review status.');
  }
  const version = currentVersion(database);
  if (!version) throw new CustomerError('No candidate Constitution version is registered.', 503);

  const id = token();
  const year = new Date().getUTCFullYear();
  const code = \`KOSV-\${type.slice(0,3).toUpperCase()}-\${year}-\${token().slice(0,8).toUpperCase()}\`;
  const now = Date.now();
  database.prepare(\`
    INSERT INTO kingdom_assembly_proposals
    (id, proposal_code, proposal_type, title, summary, problem, current_text, proposed_text,
     justification, sources_json, impacts_json, risks_json, permissions_json, verification_plan,
     independent_review, base_version, submitter_type, submitter_label, mandate_reference,
     submitter_customer_id, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PROPOSÉ', ?, ?)
  \`).run(
    id, code, type, title, summary, problem, currentText, proposedText, justification,
    JSON.stringify(cleanList(data.sources, 'Sources')),
    JSON.stringify(cleanList(data.impacts, 'Impacts')),
    JSON.stringify(cleanList(data.risks, 'Risks and unknowns')),
    JSON.stringify(cleanList(data.permissions, 'Required permissions')),
    verificationPlan, independentReview, version.version, submitterType, label, mandateReference,
    user?.id || null, now, now
  );
  addEvent(database, {
    proposalId: id, actorType: submitterType, actorLabel: label,
    action: 'SUBMITTED', toStatus: 'PROPOSÉ',
    note: \`Submitted against candidate Constitution v\${version.version} (not ratified).\`
  });
  return decodeProposal(database.prepare('SELECT * FROM kingdom_assembly_proposals WHERE id=?').get(id), { userId: user?.id || null });
}

export function listMemberAssembly(user) {
  requireActiveMember(user);
  const database = ensureSchema();
  const proposals = database.prepare(\`
    SELECT * FROM kingdom_assembly_proposals
    ORDER BY CASE status WHEN 'PROPOSÉ' THEN 0 WHEN 'EN REVUE' THEN 1 WHEN 'ADOPTÉ' THEN 2 ELSE 3 END,
             created_at DESC
  \`).all().map(row => decodeProposal(row, { userId: user.id }));
  const versions = listConstitutionVersions();
  const events = database.prepare(\`
    SELECT e.proposal_id, e.actor_type, e.actor_label, e.action, e.from_status, e.to_status, e.created_at
    FROM kingdom_assembly_events e
    ORDER BY e.created_at
  \`).all();
  return { currentVersion: currentVersion(database), versions, proposals, events };
}

export function withdrawAssemblyProposal(user, proposalId) {
  requireActiveMember(user);
  if (typeof proposalId !== 'string' || proposalId.length > 100) throw new CustomerError('Choose a valid proposal.');
  const database = ensureSchema();
  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare('SELECT * FROM kingdom_assembly_proposals WHERE id=?').get(proposalId);
    if (!row) throw new CustomerError('Proposal not found.', 404);
    if (row.submitter_customer_id !== user.id) throw new CustomerError('You can only withdraw your own proposals.', 403);
    if (!['PROPOSÉ', 'EN REVUE'].includes(row.status)) throw new CustomerError('This proposal can no longer be withdrawn.', 409);
    const now = Date.now();
    database.prepare("UPDATE kingdom_assembly_proposals SET status='RETIRÉ', updated_at=? WHERE id=?").run(now, proposalId);
    addEvent(database, { proposalId, actorType: 'member', actorLabel: user.username, action: 'WITHDRAWN', fromStatus: row.status, toStatus: 'RETIRÉ' });
    database.exec('COMMIT');
    return { id: proposalId, status: 'RETIRÉ' };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function listOwnerAssembly() {
  const database = ensureSchema();
  const proposals = database.prepare(\`
    SELECT * FROM kingdom_assembly_proposals
    ORDER BY CASE status WHEN 'PROPOSÉ' THEN 0 WHEN 'EN REVUE' THEN 1 WHEN 'ADOPTÉ' THEN 2 ELSE 3 END,
             created_at DESC
  \`).all().map(row => decodeProposal(row, { owner: true }));
  const events = database.prepare(\`
    SELECT proposal_id, actor_type, actor_label, action, from_status, to_status, note, created_at
    FROM kingdom_assembly_events ORDER BY created_at
  \`).all();
  return { currentVersion: currentVersion(database), versions: listConstitutionVersions(), proposals, events };
}

function compareVersion(a, b) {
  const aa = a.split('.').map(Number), bb = b.split('.').map(Number);
  return (aa[0] - bb[0]) || (aa[1] - bb[1]);
}

export function registerCandidateConstitutionVersion({ version, documentRef, title, notes = '' }) {
  const database = ensureSchema();
  if (typeof version !== 'string' || !/^\\d+\\.\\d+$/.test(version)) {
    throw new CustomerError('Use a version number in major.minor format, such as 0.3.');
  }
  const current = currentVersion(database);
  if (current && compareVersion(version, current.version) <= 0) {
    throw new CustomerError(\`The new candidate version must be later than v\${current.version}.\`);
  }
  const ref = cleanText(documentRef, 'Document reference', 5, 500);
  if (!ref.startsWith('/kingdom/') && !/^https:\\/\\//.test(ref) && !ref.startsWith('Kingdom Infrastructure Library /')) {
    throw new CustomerError('Use a /kingdom/ document path, an HTTPS URL, or a Kingdom Library reference.');
  }
  const name = cleanText(title, 'Version title', 5, 160);
  const note = cleanText(notes, 'Version notes', 0, 2000, true);
  const now = Date.now();
  database.exec('BEGIN IMMEDIATE');
  try {
    database.prepare('UPDATE kingdom_constitution_versions SET is_current=0 WHERE is_current=1').run();
    database.prepare(\`
      INSERT INTO kingdom_constitution_versions
      (version, ratification_status, document_ref, title, notes, created_at, created_by, is_current)
      VALUES (?, 'NON_RATIFIEE', ?, ?, ?, ?, 'site-owner', 1)
    \`).run(version, ref, name, note, now);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
  return currentVersion(database);
}

export function reviewAssemblyProposal({ proposalId, status, note = '', replacedBy = null }) {
  const database = ensureSchema();
  if (typeof proposalId !== 'string' || proposalId.length > 100) throw new CustomerError('Choose a valid proposal.');
  if (!STATUSES.includes(status) || status === 'PROPOSÉ' || status === 'RETIRÉ') {
    throw new CustomerError('Choose a valid review decision.');
  }
  if (typeof note !== 'string' || note.length > 2000) throw new CustomerError('Review note must be 2,000 characters or fewer.');
  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare('SELECT * FROM kingdom_assembly_proposals WHERE id=?').get(proposalId);
    if (!row) throw new CustomerError('Proposal not found.', 404);
    const allowed = {
      'EN REVUE': ['PROPOSÉ'],
      'REJETÉ': ['PROPOSÉ', 'EN REVUE'],
      'ADOPTÉ': ['EN REVUE'],
      'REMPLACÉ': ['PROPOSÉ', 'EN REVUE', 'ADOPTÉ']
    };
    if (!allowed[status]?.includes(row.status)) throw new CustomerError(\`Cannot change a proposal from \${row.status} to \${status}.\`, 409);
    let adoptedVersion = null;
    if (status === 'ADOPTÉ') {
      if (note.trim().length < 5) throw new CustomerError('Explain the human decision in the review note.');
      const version = currentVersion(database);
      if (!version || version.ratification_status !== 'NON_RATIFIEE' || compareVersion(version.version, row.base_version) <= 0) {
        throw new CustomerError('Register a newer, non-ratified Constitution candidate containing this proposal before marking it ADOPTÉ.', 409);
      }
      adoptedVersion = version.version;
    }
    if (status === 'REJETÉ' && note.trim().length < 5) {
      throw new CustomerError('Add a short reason for rejecting this proposal.');
    }
    if (status === 'REMPLACÉ') {
      if (typeof replacedBy !== 'string' || replacedBy === proposalId) throw new CustomerError('Select the proposal that replaces this one.');
      const replacement = database.prepare('SELECT id,status FROM kingdom_assembly_proposals WHERE id=?').get(replacedBy);
      if (!replacement || ['REJETÉ','RETIRÉ','REMPLACÉ'].includes(replacement.status)) {
        throw new CustomerError('The replacement proposal must exist and remain active.');
      }
    }
    const now = Date.now();
    database.prepare(\`
      UPDATE kingdom_assembly_proposals
      SET status=?, updated_at=?, reviewed_at=?, reviewed_by='site-owner', reviewer_note=?,
          adopted_version=?, replaced_by=?
      WHERE id=?
    \`).run(status, now, now, note.trim(), adoptedVersion, status === 'REMPLACÉ' ? replacedBy : null, proposalId);
    addEvent(database, {
      proposalId, actorType: 'owner', actorLabel: 'Kingdom steward',
      action: 'REVIEWED', fromStatus: row.status, toStatus: status, note: note.trim()
    });
    database.exec('COMMIT');
    return { id: proposalId, status, adoptedVersion };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}
