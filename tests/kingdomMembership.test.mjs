import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const folder=mkdtempSync(join(tmpdir(),'kingdom-membership-'));
process.env.CUSTOMER_DB_PATH=join(folder,'test.sqlite');
const customers=await import('../lib/customerStore.mjs');
const kingdom=await import('../lib/kingdomStore.mjs');

test('Kingdom membership is requested by account and requires explicit human approval',async()=>{
  const applicant=(await customers.register('kingdom_applicant','membership-password-123')).user;
  assert.equal(kingdom.membershipOverview(applicant).canApply,true);
  const request=kingdom.submitMembershipRequest(applicant,'I want to contribute ideas, skills and time to the Kingdom community.');
  assert.equal(request.status,'pending');
  assert.equal(kingdom.listMembershipRequests().length,1);
  assert.equal(kingdom.submitMembershipRequest(applicant,'I would like to participate in the Kingdom.').id,request.id);
  assert.equal(kingdom.membershipOverview(applicant).canApply,false);

  const decision=kingdom.reviewMembershipRequest({requestId:request.id,decision:'approve',note:'Approved for the pilot.'});
  assert.equal(decision.status,'approved');
  assert.match(decision.membershipCode,/^KOSV-\d{4}-[A-F0-9]{8}$/);
  assert.equal(kingdom.membershipOverview(applicant).membership.status,'active');
  assert.equal(kingdom.membershipOverview(applicant).canApply,false);
  assert.throws(()=>kingdom.submitMembershipRequest(applicant,'I want to submit another application to the Kingdom.'),/already an active/);
  assert.throws(()=>kingdom.reviewMembershipRequest({requestId:request.id,decision:'reject'}),/already been reviewed/);

  const other=(await customers.register('kingdom_other','membership-other-password-123')).user;
  const pending=kingdom.submitMembershipRequest(other,'I want to contribute to the Kingdom community and help its projects.');
  const rejected=kingdom.reviewMembershipRequest({requestId:pending.id,decision:'reject',note:'Not approved at this time.'});
  assert.equal(rejected.status,'rejected');
  assert.equal(kingdom.membershipOverview(other).membership,null);
  assert.equal(kingdom.membershipOverview(other).canApply,true);
  const renewed=kingdom.submitMembershipRequest(other,'I would like to provide more detail about my contribution to Kingdom.');
  assert.notEqual(renewed.id,pending.id);

  customers.db().close();
  rmSync(folder,{recursive:true,force:true});
});
