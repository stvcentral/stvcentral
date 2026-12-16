import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const folder=mkdtempSync(join(tmpdir(),'kingdom-assembly-'));
process.env.CUSTOMER_DB_PATH=join(folder,'test.sqlite');
const customers=await import('../lib/customerStore.mjs');
const membership=await import('../lib/kingdomStore.mjs');
const assembly=await import('../lib/kingdomAssemblyStore.mjs');

test('Assembly records member and AI proposals without ratifying the Constitution',async()=>{
  const applicant=(await customers.register('assembly_member','assembly-member-password-123')).user;
  assert.throws(()=>assembly.listMemberAssembly(applicant),/Active Kingdom membership/);

  const pack=customers.createClaims({
    kind:'deck',label:'Verified album',count:1,kingdomEligible:true
  })[0];
  customers.redeem(applicant,pack.code);
  const application=membership.submitMembershipRequest(applicant,'I want to help build and contribute to the Kingdom community.');
  membership.reviewMembershipRequest({requestId:application.id,decision:'approve',note:'Approved for Assembly pilot.'});

  const initial=assembly.listMemberAssembly(applicant);
  assert.equal(initial.currentVersion.version,'0.2');
  assert.equal(initial.currentVersion.ratification_status,'NON_RATIFIEE');
  assert.equal(initial.proposals.length,0);

  const proposal=assembly.submitAssemblyProposal({
    user:applicant,
    submitterType:'member',
    data:{
      type:'addendum',
      title:'Clarify shared knowledge provenance',
      summary:'Record the source and decision history when Kingdom knowledge is moved between departments.',
      problem:'A transferred idea can lose its original context, author and decision history when copied into another department.',
      currentText:'No single cross-department transfer record is defined.',
      proposedText:'Every cross-department knowledge transfer must preserve its source reference, original decision status, responsible department and transfer date.',
      justification:'This preserves traceability and reduces the risk of a draft being mistaken for an adopted Kingdom decision.',
      sources:['Kingdom Constitution v0.2, Articles 5, 15 and 35'],
      impacts:['Memory and knowledge','Department manifests'],
      risks:['The record must not expose private source material to unauthorized members.'],
      permissions:['Access permission for the source document'],
      verificationPlan:'Review a sample transfer and confirm its source, status and permissions remain visible.',
      independentReview:'requise'
    }
  });
  assert.equal(proposal.status,'PROPOSÉ');
  assert.equal(proposal.baseVersion,'0.2');
  assert.equal(proposal.isMine,true);

  assert.throws(()=>assembly.reviewAssemblyProposal({
    proposalId:proposal.id,status:'ADOPTÉ',note:'Approved'
  }),/Register a newer/);

  assembly.reviewAssemblyProposal({proposalId:proposal.id,status:'EN REVUE',note:'Check privacy implications.'});
  assert.throws(()=>assembly.reviewAssemblyProposal({
    proposalId:proposal.id,status:'ADOPTÉ',note:'Approved after review.'
  }),/Register a newer/);

  const version=assembly.registerCandidateConstitutionVersion({
    version:'0.3',
    documentRef:'/kingdom/constitution-v0.3.md',
    title:'Kingdom Constitution — candidate v0.3',
    notes:'Includes the reviewed knowledge provenance addendum.'
  });
  assert.equal(version.version,'0.3');
  assert.equal(version.ratification_status,'NON_RATIFIEE');
  assert.equal(version.is_current,1);

  const adopted=assembly.reviewAssemblyProposal({
    proposalId:proposal.id,status:'ADOPTÉ',note:'Included in candidate v0.3 after review.'
  });
  assert.equal(adopted.status,'ADOPTÉ');
  assert.equal(adopted.adoptedVersion,'0.3');

  const aiProposal=assembly.submitAssemblyProposal({
    submitterType:'ai',
    submitterLabel:'Kingdom AI — Governance Reviewer',
    data:{
      type:'protocole',
      title:'AI source citation protocol',
      summary:'Require every AI-generated recommendation to distinguish source facts from interpretation.',
      problem:'An AI report can blend sourced facts with inference unless its output separates those categories.',
      proposedText:'AI reports must label sourced facts, interpretations, assumptions and unverified claims separately.',
      justification:'This makes review more reliable and supports the Constitution integrity principle.',
      verificationPlan:'Audit a sample of AI reports for the four required evidence labels.',
      independentReview:'non_effectuee'
    }
  });
  assert.equal(aiProposal.submitterType,'ai');
  assert.equal(aiProposal.submitterLabel,'Kingdom AI — Governance Reviewer');
  assert.equal(aiProposal.baseVersion,'0.3');

  const memberView=assembly.listMemberAssembly(applicant);
  assert.equal(memberView.proposals.length,2);
  assert.equal(memberView.proposals.find(p=>p.id===proposal.id).adoptedVersion,'0.3');
  assert.equal(memberView.currentVersion.ratification_status,'NON_RATIFIEE');

  const ownerView=assembly.listOwnerAssembly();
  assert.equal(ownerView.events.some(e=>e.action==='SUBMITTED'&&e.actor_type==='ai'),true);
  assert.equal(ownerView.events.some(e=>e.to_status==='ADOPTÉ'),true);

  const withdrawable=assembly.submitAssemblyProposal({
    user:applicant,submitterType:'member',
    data:{
      type:'amendement',title:'Improve voluntary contribution records',
      summary:'Make voluntary contribution records easier to understand and maintain.',
      problem:'Contributors need a clearer record of what they offered and what was accepted.',
      proposedText:'Record each accepted contribution with scope, consent and completion status.',
      justification:'Clear records protect both contributors and recipients.',
      verificationPlan:'Review completed work orders for the required fields.'
    }
  });
  assert.equal(assembly.withdrawAssemblyProposal(applicant,withdrawable.id).status,'RETIRÉ');
  assert.equal(assembly.listOwnerAssembly().proposals.find(p=>p.id===withdrawable.id).status,'RETIRÉ');

  customers.db().close();
  rmSync(folder,{recursive:true,force:true});
});
