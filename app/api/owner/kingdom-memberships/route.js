import { body, json, failure, requireOwner } from '../../../../lib/customerHttp.js';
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
    return json(reviewMembershipRequest({
      requestId: data.requestId,
      decision: data.decision,
      note: data.note || ''
    }));
  } catch (error) {
    return failure(error);
  }
}
