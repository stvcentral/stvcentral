'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';

const typeLabels={amendement:'Amendment',addendum:'Addendum',manifeste:'Department manifesto',protocole:'Protocol'};
const statusLabels={'PROPOSÉ':'Proposed','EN REVUE':'Under review','ADOPTÉ':'Adopted into a candidate version','REJETÉ':'Rejected','RETIRÉ':'Withdrawn','REMPLACÉ':'Superseded'};
const date=value=>new Date(value).toLocaleString();

function lines(value){return value.split('\n').map(item=>item.trim()).filter(Boolean);}

export default function KingdomAssembly(){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){const r=await fetch('/api/kingdom/assembly');const d=await r.json();if(!r.ok)throw Error(d.error);setData(d);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function submit(e){
  e.preventDefault();const form=e.currentTarget,values=new FormData(form);
  const payload={
   type:values.get('type'),title:values.get('title'),summary:values.get('summary'),
   problem:values.get('problem'),currentText:values.get('currentText'),
   proposedText:values.get('proposedText'),justification:values.get('justification'),
   sources:lines(values.get('sources')),impacts:lines(values.get('impacts')),
   risks:lines(values.get('risks')),permissions:lines(values.get('permissions')),
   verificationPlan:values.get('verificationPlan'),independentReview:values.get('independentReview')
  };
  setBusy(true);setError('');setNotice('');
  try{const r=await fetch('/api/kingdom/assembly',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw Error(d.error);form.reset();setNotice('Your proposal has been recorded with its source and candidate Constitution version.');await load();}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function withdraw(proposalId){
  if(!confirm('Withdraw this proposal? Its history will remain in the Assembly register.'))return;
  setBusy(true);setError('');setNotice('');
  try{const r=await fetch('/api/kingdom/assembly',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({proposalId})});const d=await r.json();if(!r.ok)throw Error(d.error);setNotice('Proposal withdrawn. Its history has been preserved.');await load();}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <main className="customer-shell kingdom-assembly">
  <p className="eyebrow">KINGDOM OF SAINT VINCENT / DELIBERATION</p>
  <h1>The Constitutional Assembly.</h1>
  <p className="lead">A shared register for proposals, reasons, evidence and decisions. The Assembly helps the Kingdom evolve without silently rewriting its foundations.</p>
  <div className="assembly-notice"><strong>Current constitutional reference</strong><span>Version {data?.currentVersion?.version||'0.2'} · Candidate · Not ratified</span><p>Submitting or reviewing a proposal does not amend the Constitution. There is no public ballot or automatic ratification in this first version.</p><Link href="/kingdom/constitution" className="text-link">Read the constitutional framework</Link></div>
  {error&&<p className="status-message error-message" role="alert">{error} {/sign in/i.test(error)&&<Link href="/account" className="text-link">Sign in</Link>}</p>}
  {notice&&<p className="status-message">{notice}</p>}
  {!data?<section className="customer-panel"><p>Assembly access requires an active Kingdom membership and a signed-in account.</p><Link href={/Active Kingdom membership/i.test(error)?'/kingdom':'/account'} className="button secondary">{/Active Kingdom membership/i.test(error)?'Request Kingdom membership':'Open account'}</Link></section>:<>
   <div className="assembly-layout">
    <section className="customer-panel assembly-form-panel">
     <p className="eyebrow">CONTRIBUTE</p><h2>Submit a proposal</h2>
     <p className="muted">The form follows the Constitution's amendment/addendum record. Keep facts, assumptions and suggestions distinct.</p>
     <form className="customer-form" onSubmit={submit}>
      <label>Proposal category<select name="type" defaultValue="amendement"><option value="amendement">Constitutional amendment</option><option value="addendum">Addendum or clarification</option><option value="manifeste">Institution or department manifesto</option><option value="protocole">Operational protocol</option></select></label>
      <label>Title<input name="title" minLength={6} maxLength={160} required placeholder="A short, precise title"/></label>
      <label>Summary<textarea name="summary" minLength={20} maxLength={1200} rows={3} required placeholder="What is being proposed?"/></label>
      <label>Problem to solve<textarea name="problem" minLength={20} maxLength={2000} rows={3} required placeholder="What gap, conflict or need does this address?"/></label>
      <label>Current text, if applicable<textarea name="currentText" maxLength={4000} rows={3} placeholder="Quote the article or current rule being changed."/></label>
      <label>Proposed text<textarea name="proposedText" minLength={20} maxLength={4000} rows={5} required placeholder="Write the exact proposed wording."/></label>
      <label>Justification<textarea name="justification" minLength={20} maxLength={2000} rows={3} required placeholder="Explain why this change is useful and compatible with Kingdom's principles."/></label>
      <label>Sources and provenance<textarea name="sources" rows={3} placeholder="One source per line: file, conversation, decision, URL or evidence."/></label>
      <label>Impacted departments or functions<textarea name="impacts" rows={2} placeholder="One department or interface per line."/></label>
      <label>Risks and unknowns<textarea name="risks" rows={2} placeholder="One risk or unresolved question per line."/></label>
      <label>Permissions required<textarea name="permissions" rows={2} placeholder="Any human approval, access or external permission needed."/></label>
      <label>Proposed verification<textarea name="verificationPlan" minLength={10} maxLength={2000} rows={3} required placeholder="How could the proposal be checked before adoption?"/></label>
      <label>Independent review<select name="independentReview" defaultValue="non_effectuee"><option value="non_effectuee">Not yet performed</option><option value="requise">Independent review requested</option><option value="effectuee">Independent review completed</option></select></label>
      <button className="button primary" disabled={busy}>{busy?'Submitting…':'Submit proposal'}</button>
     </form>
    </section>
    <section className="assembly-register">
     <div className="assembly-register-heading"><div><p className="eyebrow">REGISTER</p><h2>Proposals and decisions</h2></div><span>{data.proposals.length} recorded</span></div>
     {data.proposals.length===0?<div className="customer-panel"><p>No proposals have been submitted yet. The register is ready for its first contribution.</p></div>:data.proposals.map(p=><article className="customer-panel assembly-proposal" key={p.id}>
      <div className="assembly-proposal-top"><span className="eyebrow">{p.code}</span><span className="assembly-status">{statusLabels[p.status]||p.status}</span></div>
      <h3>{p.title}</h3><p className="muted">{typeLabels[p.type]} · based on candidate v{p.baseVersion} · {p.submitterType==='ai'?'AI proposal — mandate: '+p.mandateReference:p.submitterLabel} · {date(p.createdAt)}</p>
      <p>{p.summary}</p>
      <details><summary>Read proposal details</summary><h4>Problem</h4><p>{p.problem}</p>{p.currentText&&<><h4>Current text</h4><p className="assembly-pre">{p.currentText}</p></>}<h4>Proposed wording</h4><p className="assembly-pre">{p.proposedText}</p><h4>Justification</h4><p>{p.justification}</p>{p.sources.length>0&&<><h4>Sources</h4><ul>{p.sources.map((v,i)=><li key={i}>{v}</li>)}</ul></>}{p.impacts.length>0&&<><h4>Impacted functions</h4><ul>{p.impacts.map((v,i)=><li key={i}>{v}</li>)}</ul></>}{p.risks.length>0&&<><h4>Risks and unknowns</h4><ul>{p.risks.map((v,i)=><li key={i}>{v}</li>)}</ul></>}{p.permissions.length>0&&<><h4>Permissions</h4><ul>{p.permissions.map((v,i)=><li key={i}>{v}</li>)}</ul></>}<h4>Verification plan</h4><p>{p.verificationPlan}</p><p className="muted">Independent review: {p.independentReview.replaceAll('_',' ')}</p></details>
      {p.status==='ADOPTÉ'&&<p className="assembly-adoption">Included in candidate Constitution v{p.adoptedVersion}. This version remains non-ratified.</p>}
      <div className="assembly-timeline">{data.events.filter(event=>event.proposal_id===p.id).map((event,i)=><span key={i}>{event.action.replaceAll('_',' ')} · {event.to_status||''} · {date(event.created_at)}</span>)}</div>
      {p.isMine&&['PROPOSÉ','EN REVUE'].includes(p.status)&&<button className="button secondary" disabled={busy} onClick={()=>withdraw(p.id)}>Withdraw my proposal</button>}
     </article>)}
    </section>
   </div>
  </>}
  <p className="muted assembly-footnote">A proposal may be submitted by a member or, through the separate authenticated agent endpoint, by an AI. Review decisions are logged. Only an explicitly registered human decision can move a proposal forward; a candidate version is never treated as ratified.</p>
 </main>;
}
