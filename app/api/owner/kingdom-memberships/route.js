import { body, json, failure, requireOwner } from '../../../../lib/customerHttp.js';
import { CustomerError } from '../../../../lib/customerStore.mjs';
import { listMembershipRequests, reviewMembershipRequest } from '../../../../lib/kingdomStore.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    requireOwner(request);
    return json({ requests: listMembershipRequests() });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request) {
  try {
    const data = await body(request);
    requireOwner(request);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new CustomerError('Invalid request body.');
    return json(reviewMembershipRequest({
      requestId: data.requestId,
      decision: data.decision,
      note: data.note || ''
    }));
  } catch (error) {
    return failure(error);
  }
}
