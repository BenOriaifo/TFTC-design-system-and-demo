import Image from 'next/image';
import Link from 'next/link';
import {IllustratedAvatar} from '@/components/IllustratedAvatar';
import heroArtwork from '../design-references/photo_2026-12-19_22-33-31.jpg';
import {getContestants,sorted,getDemoSettings} from '@/lib/data';

export const dynamic='force-dynamic';

export default async function Home(){
 const [{rows,connected},demo]=await Promise.all([getContestants(),getDemoSettings()]);
 const ranked=sorted(rows);
 const top=ranked.slice(0,4);
 const leaders=ranked.slice(0,5);
 const now=Date.now();
 const upcoming=[
  {label:'registration opens',at:'2027-01-01T00:00:00+01:00'},
  {label:'public voting opens',at:'2027-02-03T00:00:00+01:00'},
  {label:'public voting closes',at:'2027-03-02T23:59:00+01:00'},
  {label:'the live finale',at:'2027-03-14T19:00:00+01:00'}
 ].find(x=>Date.parse(x.at)>now);
 const days=upcoming?Math.max(1,Math.ceil((Date.parse(upcoming.at)-now)/86400000)):0;
 const phaseLabel=demo.phase==='voting'?'Voting test mode':demo.phase==='finale'?'Finale test mode':'Registration test mode';
 const demoStatus=demo.connected?(demo.votingFrozen?'Demo voting frozen':phaseLabel):'Demo settings temporarily unavailable';

 return <main className="home-page">
  <section className="wrap hero">
   <div>
    <div className="eyebrow">Gospel Battle Wits... presents</div>
    <h1>THE FACE AND THE CROWN <em>(TFTC)</em></h1>
    <p className="intro"><strong>More Than A Competition. A Calling To The Crown.</strong><br/>Where Faith Meets Talent. Where Voices Rise. Where A King / Queen Is Crowned For The Kingdom.</p>
    <div className="actions"><Link className="btn" href="/register">Explore registration</Link><Link className="outline" href="/contestants">Discover contestants</Link></div>
    <p className="muted">Welcome to the battle of wits, talent, character, and grace. Explore approved contestant profiles and support eligible entrants through the official platform.</p>
   </div>
   <figure className="hero-artwork">
    <Image
     src={heroArtwork}
     alt="The Face & The Crown Live Show poster featuring the crowned stage, live show, and contestant lineup"
     sizes="(max-width: 850px) 100vw, 40vw"
     preload
    />
   </figure>
  </section>
  <section className="wrap home-status"><div><span className="eyebrow">COMPETITION TIMELINE · WAT</span>
   <strong>{upcoming?days+' days until '+upcoming.label:'The 2027 competition calendar'}</strong>
   <small>Official dates are separate from the demonstration controls.</small>
   <p className="demo-phase-notice">Current shared preview: <b>{demoStatus}</b>{demo.registrationFrozen?' · Registration test paused':''}</p>
  </div><Link className="outline" href="/register">Explore registration →</Link></section>
  <section className="wrap section"><div className="eyebrow">01 / THE JOURNEY</div><div className="steps">{['Register','Build a profile','Receive votes','Reach the Top 20'].map((a,i)=><div key={a}><b>{i+1}</b><h3>{a}</h3></div>)}</div></section>
  <section className="wrap section home-audience"><div className="eyebrow">HOW TO EXPLORE</div><div className="audience-panels"><article><span>FOR SUPPORTERS</span><h2>Find a voice worth supporting.</h2><p>Browse public profiles, open approved performance links, then select one of six simulated voting bundles.</p><Link className="outline" href="/contestants">Meet the contestants →</Link></article><article><span>FOR CONTESTANTS</span><h2>Your journey, your own link.</h2><p>Submit a test-mode application, review its pending status, and share your contestant profile after staff approval.</p><Link className="outline" href="/register">Explore the contestant journey →</Link></article></div></section>
  <section className="wrap section"><div className="eyebrow">02 / THE LINEUP</div><h2>Meet the contestants.</h2><p className="muted">{top.length?'Discover approved contestants, explore their public profiles and share their supporter-voting links.':'Approved contestants will appear here after staff review.'}</p>{top.length?<><div className="cards">{top.map(c=><Link className="card" href={'/contestant/'+c.code} key={c.code}><div className="portrait"><IllustratedAvatar code={c.code} name={c.name}/></div><div className="card-body"><small>{c.code}</small><h3>{c.name}</h3><p>{c.city}, Nigeria</p><strong>{c.votes.toLocaleString()} votes</strong></div></Link>)}</div><Link className="outline" href="/contestants">Browse all contestants</Link></>:<div className="directory-empty"><strong>No approved contestants yet.</strong><p>Approved and published applicants will appear in this lineup.</p></div>}</section>
  <section className="wrap section"><div className="eyebrow">03 / THE PRIZES</div><h2>The winning rewards.</h2><div className="prizes"><div className="dark"><span>FIRST PRIZE</span><strong>₦500,000</strong></div><div className="soft"><span>SECOND PRIZE</span><strong>₦300,000</strong></div><div><span>THIRD PRIZE</span><strong>₦100,000</strong></div></div></section>
  <section className="wrap section"><div className="eyebrow">04 / LEADERBOARD</div><h2>The race to the Top 20.</h2><p className="intro">{leaders.length?'Live rankings from approved contestants. Visit the full leaderboard to see everyone.':'Rankings will appear after approved contestants receive votes.'}</p>{leaders.length?<><div className="rank-list">{leaders.map((c,i)=><Link key={c.code} className="rank-row" href={'/contestant/'+c.code}><b>#{i+1}</b><span>{c.name}<small>{c.code} · {c.city}</small></span><strong>{c.votes.toLocaleString()} votes</strong></Link>)}</div><div className="actions"><Link className="btn" href="/leaderboard">Full leaderboard</Link><Link className="outline" href="/finalists">Top 20 qualification preview</Link></div></>:<div className="directory-empty"><strong>No public rankings yet.</strong></div>}</section>
  <section className="wrap section"><div className="eyebrow">05 / EVENT MILESTONES</div><h2>Save the dates.</h2><div className="home-dates"><div><small>01 / REGISTRATION</small><strong>1–31 January 2027</strong><span>Up to 2,000 paid entrants</span></div><div><small>02 / PUBLIC VOTING</small><strong>3 February–2 March 2027</strong><span>Six official voting bundles</span></div><div><small>03 / TOP 20</small><strong>After voting verification</strong><span>Highest verified vote totals qualify</span></div><div><small>04 / GRAND FINALE</small><strong>14 March 2027</strong><span>The Face &amp; The Crown Live Show</span></div></div></section>
  <section className="wrap section"><div className="eyebrow">06 / FAQs</div><h2>Your questions, answered.</h2><div className="faq-grid"><div><strong>Who can register?</strong><p>Contestants must be at least 18 and meet the organizer's final eligibility rules.</p></div><div><strong>How will voting work?</strong><p>Supporter vote purchases are processed and verified before credited votes update the public ranking.</p></div><div><strong>Can I see my votes?</strong><p>Yes. Approved contestant accounts display credited votes, ranking and recent voting activity.</p></div><div><strong>How are profiles published?</strong><p>Applicant details remain private until staff review and approval.</p></div></div><div className="actions"><Link className="outline" href="/rules">Competition rules</Link><Link className="outline" href="/contact">Contact details</Link></div></section>
 </main>;
}
