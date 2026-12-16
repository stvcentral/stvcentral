'use client';
import {useState} from 'react';
import Link from 'next/link';

const date=value=>new Date(value).toLocaleString();
const labels={'PROPOSÉ':'Proposed','EN REVUE':'Under review','ADOPTÉ':'Adopted into candidate','REJETÉ':'Rejected','RETIRÉ':'Withdrawn','REMPLACÉ':'Superseded'};

export default function OwnerKingdomAssembly(){
 const [key,setKey]=useState(''),[data,setData]=useState(null),[notes,setNotes]=useState({}),[replacement,setReplacement]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function call(method,payload){
  const r=await fetch('/api/owner/kingdom-assembly',{method,headers:{'Content-Type':'application/json','x-owner-key':key},...(payload?{body:JSON.stringify(payload)}:{})});
  const d=await r.json();if(!r.ok)throw Error(d.error);return d;
 }
 async function refresh(){setBusy(true);setError('');try{setData(await call('GET'));}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function review(proposalId,status){
  setBusy(true);setError('');setNotice('');
  try{await call('POST',{action:'review_proposal',proposalId,status,note:notes[proposalId]||'',replacedBy:replacement[proposalId]||null});setNotice('Decision recorded in the Assembly audit trail.');setData(await call('GET'));}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function registerVersion(e){
  e.preventDefault();const form=e.currentTarget,values=new FormData(form);
  setBusy(true);setError('');setNotice('');
  try{await call('POST',{action:'register_version',version:values.get('version'),documentRef:values.get('documentRef'),title:values.get('title'),notes:values.get('notes')});form.reset();setNotice('Candidate version registered as NON_RATIFIEE. No ratification was performed.');setData(await call('GET'));}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <main className="customer-shell kingdom-assembly">
  <p className="eyebrow">STV CENTRAL / KINGDOM STEWARDSHIP</p><h1>Constitutional Assembly review.</h1>
  <p className="lead">Review proposals, preserve the reasoning and register candidate versions. This console does not provide a public ballot or automatic ratification.</p>
  <section className="customer-panel customer-form assembly-owner-login"><label>Owner key<input type="password" value={key} onChange={e=>setKey(e.target.value)} autoComplete="off"/></label><button className="button primary" disabled={busy||key.length<1} onClick={refresh}>Load Assembly register</button></section>
  {error&&<p className="status-message error-message" role="alert">{error}</p>}{notice&&<p className="status-message">{notice}</p>}
  {data&&<>
   <section className="assembly-notice"><strong>Current version: {data.currentVersion?.version}</strong><span>{data.currentVersion?.ratification_status==='NON_RATIFIEE'?'Candidate · NOT RATIFIED':'Ratification status: '+data.currentVersion?.ratification_status}</span><p>{data.currentVersion?.document_ref}</p><p>Do not register a new version until its complete document has been created and checked. The reference is recorded here; this screen does not create or verify the document itself.</p></section>
   <section className="customer-panel assembly-version-panel"><p className="eyebrow">VERSION REGISTER</p><h2>Register a new candidate version</h2><p className="muted">After the full revised Constitution has been committed to the repository or archive, register its version and exact document reference here. Every version registered through this workflow remains non-ratified.</p><form className="customer-form" onSubmit={registerVersion}>
    <label>Version number<input name="version" required pattern="[0-9]+\.[0-9]+" placeholder="0.3"/></label>
    <label>Document reference<input name="documentRef" required maxLength={500} placeholder="/kingdom/constitution-v0.3.md or HTTPS URL"/></label>
    <label>Version title<input name="title" required minLength={5} maxLength={160} placeholder="Kingdom Constitution — candidate v0.3"/></label>
    <label>Change summary<textarea name="notes" maxLength={2000} rows={3} placeholder="What changed from the previous candidate?"/></label>
    <button className="button primary" disabled={busy}>Register non-ratified candidate</button>
   </form>
   <h3>Registered versions</h3>{data.versions.map(v=><div className="assembly-version-row" key={v.version}><strong>v{v.version}</strong><span>{v.ratification_status}</span>{v.is_current===1&&<span>Current</span>}<p>{v.title} · {v.document_ref}</p></div>)}</section>
   <div className="assembly-register-heading"><div><p className="eyebrow">REVIEW QUEUE</p><h2>Proposals</h2></div><span>{data.proposals.length} recorded</span></div>
   {data.proposals.length===0?<section className="customer-panel"><p>No proposals yet.</p></section>:data.proposals.map(p=><article className="customer-panel assembly-proposal" key={p.id}>
    <div className="assembly-proposal-top"><span className="eyebrow">{p.code}</span><span className="assembly-status">{labels[p.status]||p.status}</span></div><h3>{p.title}</h3><p className="muted">{p.type} · base v{p.baseVersion} · submitted by {p.submitterType}: {p.submitterLabel}{p.submitterType==='ai'?' · mandate: '+p.mandateReference:''} · {date(p.createdAt)}</p><p>{p.summary}</p>
    <details open><summary>Proposal and provenance</summary><h4>Problem</h4><p>{p.problem}</p>{p.currentText&&<><h4>Current text</h4><p className="assembly-pre">{p.currentText}</p></>}<h4>Proposed text</h4><p className="assembly-pre">{p.proposedText}</p><h4>Justification</h4><p>{p.justification}</p>{[['Sources',p.sources],['Impacts',p.impacts],['Risks',p.risks],['Permissions',p.permissions]].map(([title,items])=>items.length>0?<div key={title}><h4>{title}</h4><ul>{items.map((v,i)=><li key={i}>{v}</li>)}</ul></div>:null)}<h4>Verification plan</h4><p>{p.verificationPlan}</p><p>Independent review: {p.independentReview}</p></details>
    {p.reviewerNote&&<p className="muted">Previous review note: {p.reviewerNote}</p>}{p.adoptedVersion&&<p className="assembly-adoption">Adopted into candidate v{p.adoptedVersion}; the Constitution remains non-ratified.</p>}
    <div className="assembly-timeline">{data.events.filter(e=>e.proposal_id===p.id).map((e,i)=><span key={i}>{e.action} · {e.from_status||'—'} → {e.to_status||'—'} · {e.actor_label} · {date(e.created_at)}{e.note?' · '+e.note:''}</span>)}</div>
    {['PROPOSÉ','EN REVUE'].includes(p.status)&&<div className="customer-form assembly-review-actions"><label>Decision note<textarea rows={2} maxLength={2000} value={notes[p.id]||''} onChange={e=>setNotes({...notes,[p.id]:e.target.value})} placeholder="Explain the decision, unresolved risks or required revisions."/></label><div className="actions">{p.status==='PROPOSÉ'&&<button className="button secondary" disabled={busy} onClick={()=>review(p.id,'EN REVUE')}>Move to review</button>}<button className="button secondary" disabled={busy} onClick={()=>review(p.id,'REJETÉ')}>Reject</button>{p.status==='EN REVUE'&&<button className="button primary" disabled={busy} onClick={()=>review(p.id,'ADOPTÉ')}>Adopt into newer candidate</button>}</div>
     <label>Replacement proposal<select value={replacement[p.id]||''} onChange={e=>setReplacement({...replacement,[p.id]:e.target.value})}><option value="">Choose a replacement…</option>{data.proposals.filter(other=>other.id!==p.id&&!['REJETÉ','RETIRÉ','REMPLACÉ'].includes(other.status)).map(other=><option key={other.id} value={other.id}>{other.code} — {other.title}</option>)}</select></label><button className="button secondary" disabled={busy||!replacement[p.id]} onClick={()=>review(p.id,'REMPLACÉ')}>Mark as superseded</button>
    </div>}
   </article>)}
  </>}
  <p className="muted assembly-footnote">Human review only. A proposal marked ADOPTÉ must already be included in a newer registered candidate document. ADOPTÉ does not mean RATIFIÉ. This interface has no voting controls.</p>
  <p><Link href="/kingdom/assembly" className="text-link">Open member Assembly</Link></p>
 </main>;
}
