import { requireUser, body, json, failure } from '../../../../lib/customerHttp.js';
import { CustomerError } from '../../../../lib/customerStore.mjs';
import { membershipOverview, submitMembershipRequest } from '../../../../lib/kingdomStore.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    return json(membershipOverview(user));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request) {
  try {
    const data = await body(request);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new CustomerError('Invalid request body.');
    const user = await requireUser();
    const application = submitMembershipRequest(user, data.motivation);
    return json({ application }, 201);
  } catch (error) {
    return failure(error);
  }
}
