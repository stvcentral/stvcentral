import { requireUser, body, json, failure } from '../../../../lib/customerHttp.js';
import { listMemberAssembly, submitAssemblyProposal, withdrawAssemblyProposal } from '../../../../lib/kingdomAssemblyStore.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    return json(listMemberAssembly(user));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request) {
  try {
    const data = await body(request);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid proposal payload.');
    const user = await requireUser();
    return json({ proposal: submitAssemblyProposal({ user, data, submitterType: 'member' }) }, 201);
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request) {
  try {
    const data = await body(request);
    const user = await requireUser();
    return json(withdrawAssemblyProposal(user, data.proposalId));
  } catch (error) {
    return failure(error);
  }
}
