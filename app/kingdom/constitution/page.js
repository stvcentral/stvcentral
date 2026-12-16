import Link from 'next/link';

export const metadata={title:'Constitutional framework'};

const titles=[
 {title:'Title I — Fundamental principles',range:'Articles 1–6',items:['Purpose and transformation of ideas into useful outcomes','Freedom to offer, request, contribute, refuse or leave','Shared infrastructure and reuse across the Kingdom','Recognition without regulation; recommendation without coercion','Integrity, evidence and traceability','Consent, privacy, safety and respect']},
 {title:'Title II — Organization of the Kingdom',range:'Articles 7–15',items:['Functional categories and the five historical filing pillars','STVcentral as the digital gateway and crossroads','The Lighthouse as reach and acquisition infrastructure','Keeper of the Lighthouse as the function that extends the light and points the way','La Fabrique as a service-oriented creative and practical district','Royal Chaos as an artistic chapter and possible gateway','Community, members, organizations and voluntary services','Kingdom AI as technology infrastructure under mandate','Memory, archives and shared knowledge']},
 {title:'Title III — Cross-functional functions',range:'Articles 16–21',items:['Babillard for needs, offers and collaboration','Oyez, oyez! for good news and contributions','Capacity and resource register','Work Orders and the separation of acceptance, authorization and completion','Independent and evidence-based verification','Shared visibility without imposing a commercial mission']},
 {title:'Title IV — Economy and contributions',range:'Articles 22–25',items:['Separate records for CAD, KW₭ and Kingdom contribution','The KingdomWatt definition and preservation of its canonical parameters','Voluntary pricing and evidence-based reference points','No implicit authorization of fees, commissions or financial obligations']},
 {title:'Title V — Rules for artificial intelligences',range:'Articles 26–31',items:['Load the ratified Constitution and report the version consulted','Respect the proposed documentary hierarchy','Work only within an authorized mandate','Preserve continuity, sources and existing work','Separate strategy, production and verification','Report sources, work completed, limits and next steps']},
 {title:'Title VI — Institutional manifests and evolution',range:'Articles 32–35',items:['Versioned manifests for recognized institutions and departments','Any participant or AI may propose an amendment or addendum','Human review and explicit decision procedure','Versioning, provenance and traceable statuses']}
];

export default function ConstitutionPage(){
 return <main className="customer-shell constitution-guide">
  <p className="eyebrow">KINGDOM OF SAINT VINCENT / GOVERNANCE</p>
  <h1>The constitutional framework.</h1>
  <section className="assembly-notice"><strong>Version 0.2 · Candidate document</strong><span>NON-RATIFIED · NOT IN FORCE</span><p>This is a reading guide to the candidate Constitution. The complete source document remains in the Kingdom Infrastructure Library. This summary does not replace it and does not create legal or operational authority.</p></section>
  <blockquote className="constitution-preamble">“Kingdom ne commande pas le mouvement. Il lui donne les moyens d’exister.”</blockquote>
  <h2>What the Constitution establishes</h2>
  <p>The Kingdom is a shared ecosystem for creation, mutual assistance, knowledge, projects and services. It provides infrastructure and conditions that make participation possible, directs needs toward appropriate resources and coordinates interaction without dictating what people must build.</p>
  <p>The framework distinguishes institutions, projects, community, services and cross-functional infrastructure. It also separates confirmed decisions from proposed structures and unverified capabilities.</p>
  <h2>Article map</h2>
  <div className="constitution-title-list">{titles.map((section,i)=><section className="customer-panel" key={section.title}><p className="eyebrow">{section.range}</p><h3>{section.title}</h3><ol>{section.items.map(item=><li key={item}>{item}</li>)}</ol></section>)}</div>
  <h2>How the Assembly works</h2>
  <ol>
   <li>A member or authorized AI submits a proposal with its problem, exact wording, justification, sources, impacts, risks and verification plan.</li>
   <li>The proposal is recorded as <strong>PROPOSÉ</strong> and may move to <strong>EN REVUE</strong>.</li>
   <li>A human steward records the review decision and its reasoning.</li>
   <li>A proposal may be marked <strong>ADOPTÉ</strong> only after it is included in a newer registered candidate document.</li>
   <li>Every candidate version remains explicitly <strong>NON RATIFIÉE</strong> until a separate human ratification decision is made.</li>
  </ol>
  <p>No public ballot, automatic adoption or self-authorized AI change is enabled in this first implementation.</p>
  <Link href="/kingdom/assembly" className="button primary">Open the Constitutional Assembly</Link>
 </main>;
}
