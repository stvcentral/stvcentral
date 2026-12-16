import { json, failure } from '../../../../../lib/customerHttp.js';
import { CustomerError, digest } from '../../../../../lib/customerStore.mjs';
import { timingSafeEqual } from 'node:crypto';
import { submitAssemblyProposal } from '../../../../../lib/kingdomAssemblyStore.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function requireAgent(request) {
  const expected = process.env.KINGDOM_AI_INGEST_KEY || '';
  const provided = request.headers.get('x-kingdom-agent-key') || '';
  if (expected.length < 32) {
    throw new CustomerError('The Kingdom AI submission key has not been configured.', 503);
  }
  if (!timingSafeEqual(Buffer.from(digest(provided), 'hex'), Buffer.from(digest(expected), 'hex'))) {
    throw new CustomerError('The Kingdom AI submission key is incorrect.', 403);
  }
}

async function readAgentBody(request) {
  const raw = await request.text();
  if (raw.length > 20000) throw new CustomerError('Request is too large.', 413);
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new CustomerError('Invalid JSON proposal payload.');
  }
}

export async function POST(request) {
  try {
    requireAgent(request);
    const data = await readAgentBody(request);
    const proposal = submitAssemblyProposal({
      data,
      submitterType: 'ai',
      submitterLabel: data.agentName
    });
    return json({ proposal }, 201);
  } catch (error) {
    return failure(error);
  }
}
