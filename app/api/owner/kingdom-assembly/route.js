import { body, json, failure, requireOwner } from '../../../../lib/customerHttp.js';
import { listOwnerAssembly, registerCandidateConstitutionVersion, reviewAssemblyProposal } from '../../../../lib/kingdomAssemblyStore.mjs';
import { CustomerError } from '../../../../lib/customerStore.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    requireOwner(request);
    return json(listOwnerAssembly());
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request) {
  try {
    const data = await body(request);
    requireOwner(request);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new CustomerError('Invalid request body.');
    if (data.action === 'register_version') {
      return json({ version: registerCandidateConstitutionVersion(data) }, 201);
    }
    if (data.action === 'review_proposal') {
      return json(reviewAssemblyProposal(data));
    }
    throw new CustomerError('Choose register_version or review_proposal.');
  } catch (error) {
    return failure(error);
  }
}
