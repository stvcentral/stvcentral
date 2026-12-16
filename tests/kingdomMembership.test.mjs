import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const folder=mkdtempSync(join(tmpdir(),'kingdom-membership-'));
process.env.CUSTOMER_DB_PATH=join(folder,'test.sqlite');
const customers=await import('../lib/customerStore.mjs');
const kingdom=await import('../lib/kingdomStore.mjs');

test('Kingdom membership requires an eligible purchase and explicit approval',async()=>{
  const applicant=(await customers.register('kingdom_applicant','membership-password-123')).user;
  const owner=(await customers.register('kingdom_owner','membership-owner-password-123')).user;
  assert.equal(kingdom.membershipOverview(applicant).eligible,false);
  assert.throws(()=>kingdom.submitMembershipRequest(applicant,'I would like to participate in the Kingdom.'),/verified Royal Chaos album purchase/);

  const ordinary=customers.createClaims({kind:'deck',label:'Promotional deck',count:1})[0];
  customers.redeem(applicant,ordinary.code);
  assert.equal(kingdom.membershipOverview(applicant).eligible,false);

  const eligible=customers.createClaims({kind:'deck',label:'Purchased album batch',count:1,kingdomEligible:true})[0];
  customers.redeem(applicant,eligible.code);
  assert.equal(kingdom.membershipOverview(applicant).eligible,true);

  const request=kingdom.submitMembershipRequest(applicant,'I want to contribute ideas, skills and time to the Kingdom community.');
  assert.equal(request.status,'pending');
  assert.equal(kingdom.listMembershipRequests().length,1);
  assert.equal(kingdom.submitMembershipRequest(applicant,'I would like to participate in the Kingdom.').id,request.id);
  assert.throws(()=>kingdom.reviewMembershipRequest({requestId:request.id,decision:'approve'}),/already reviewed|site-owner/);

  const decision=kingdom.reviewMembershipRequest({requestId:request.id,decision:'approve',note:'Approved for the pilot.'});
  assert.equal(decision.status,'approved');
  assert.match(decision.membershipCode,/^KOSV-\d{4}-[A-F0-9]{8}$/);
  assert.equal(kingdom.membershipOverview(applicant).membership.status,'active');
  assert.throws(()=>kingdom.submitMembershipRequest(applicant,'I want to submit another application to the Kingdom.'),/already an active/);
  assert.throws(()=>kingdom.reviewMembershipRequest({requestId:request.id,decision:'reject'}),/already been reviewed/);

  const other=(await customers.register('kingdom_other','membership-other-password-123')).user;
  const pending=kingdom.submitMembershipRequest(other,'I want to contribute to the Kingdom community and help its projects.');
  const rejected=kingdom.reviewMembershipRequest({requestId:pending.id,decision:'reject',note:'Not approved at this time.'});
  assert.equal(rejected.status,'rejected');
  assert.equal(kingdom.membershipOverview(other).membership,null);

  customers.db().close();
  rmSync(folder,{recursive:true,force:true});
});
