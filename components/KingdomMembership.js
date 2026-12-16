'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';

export default function KingdomMembership(){
 const [data,setData]=useState(null),[motivation,setMotivation]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){const r=await fetch('/api/kingdom/membership');const d=await r.json();if(!r.ok)throw Error(d.error);setData(d);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function submit(e){e.preventDefault();setBusy(true);setError('');setNotice('');try{const r=await fetch('/api/kingdom/membership',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({motivation})});const d=await r.json();if(!r.ok)throw Error(d.error);setNotice('Your membership request has been submitted.');setMotivation('');await load();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <main className="customer-shell narrow">
  <p className="eyebrow">KINGDOM OF SAINT VINCENT</p><h1>Find your place in the Kingdom.</h1>
  <p className="lead">Kingdom is a shared ecosystem for creation, knowledge, collaboration and services. Membership begins with a request and a human admission decision.</p>
  {!data?(error?<section className="customer-panel"><p>{error}</p><Link href="/account" className="button primary">Sign in or create an account</Link></section>:<p role="status">Loading membership status…</p>):<section className="customer-panel">
   <h2>Your membership pathway</h2><p>Account: <strong>{data.username}</strong></p>
   {data.membership?.status==='active'?<><h2>Welcome to the Kingdom.</h2><p>Membership code: <strong>{data.membership.membership_code}</strong></p><p>Your membership is active. This does not activate constitutional voting rights; any future Assembly voting rules require a separate explicit decision.</p><Link href="/kingdom/assembly" className="button primary">Open the Constitutional Assembly</Link></>:
    data.request?.status==='pending'?<><h2>Application received</h2><p>Your request is awaiting a human admission decision. You can return here to check its status.</p><p className="muted">Submitted {new Date(data.request.created_at).toLocaleDateString()}</p></>:
    <><h2>{data.request?.status==='rejected'?'Submit a new request':'Request membership'}</h2>{data.request?.status==='rejected'&&<p>Your previous application was not approved. You may submit a new request.</p>}<form className="customer-form" onSubmit={submit}><label>Why would you like to join the Kingdom?<textarea value={motivation} onChange={e=>setMotivation(e.target.value)} minLength={20} maxLength={2000} rows={6} required placeholder="Tell us what interests you about the Kingdom and how you might like to participate."/></label><button className="button primary" disabled={busy}>{busy?'Submitting…':'Submit membership request'}</button></form></>
   }
  </section>}
  {notice&&<p className="status-message">{notice}</p>}{error&&<p className="status-message error-message" role="alert">{error}</p>}
  <p className="muted">This pilot does not enforce an album-purchase prerequisite. Membership criteria beyond an account, a written request and human review remain to be defined. Applying does not automatically grant membership or voting rights.</p>
 </main>;
}
