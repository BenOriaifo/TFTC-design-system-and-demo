import Link from 'next/link';

const bundles=[['1 vote','₦50'],['11 votes','₦500'],['25 votes','₦1,000'],['70 votes','₦2,500'],['155 votes','₦5,000'],['325 votes','₦10,000']];
const stages=[
 {name:'Registration',date:'1 to 31 January 2027',detail:'₦2,000 entry, minimum age 18 and up to 2,000 paid registrations.'},
 {name:'Public voting',date:'3 February to 2 March 2027',detail:'Votes are purchased in six bundles in the real event. All payments in this preview are simulated.'},
 {name:'Verification',date:'After voting closes',detail:'The leading 20 eligible contestants are reviewed before official qualification.'},
 {name:'Grand finale',date:'14 March 2027',detail:'The Face & The Crown Live Show grand finale.'}
];
const clauses=[
 {title:'Media and content usage',body:'The organizer proposes permission to use contestants’ names, biographies, photographs, videos and submitted performances in promotional and commercial media. The precise rights, duration and compensation language require legal review before real acceptance.'},
 {title:'Declaration and originality',body:'Contestants declare that they are at least 18 years old and that their details and performances are accurate and do not infringe third-party rights.'},
 {title:'Registration fee',body:'The proposed registration charge is ₦2,000. The brief describes a non-refundable fee even if a contestant withdraws or is disqualified, subject to client and legal review.'},
 {title:'Voting rules',body:'Voting is paid and uses the six stated packages. The brief proposes that completed votes are final and non-transferable, and manipulation or fake payments may lead to disqualification.'},
 {title:'Conduct and disqualification',body:'The organizer proposes the ability to disqualify contestants for misconduct, fraud, hate speech or other breaches of published competition rules.'},
 {title:'Show format and judging',body:'The highest 20 verified vote totals qualify for the grand finale. Ties are resolved by the first contestant to reach the tied score. Judges may influence the final live-show outcome under confirmed rules.'},
 {title:'Changes to the event',body:'The draft reserves a process for changes to dates, prizes or format due to unforeseen circumstances, with notice to participants. This provision requires confirmation.'},
 {title:'Acknowledgment',body:'In the finished platform, contestants should have the opportunity to review the final legal text before giving affirmative consent, and the system must record the version and timestamp.'}
];

export default function InformationPage({section}:{section:'about'|'rules'|'agreement'|'privacy'|'contact'}){
 if(section==='about')return <main className="wrap section info-page">
  <div className="eyebrow">ABOUT US</div>
  <h1>Gospel Battle Wits Presents... <em>The Face and the Crown.</em></h1>
  <p className="intro">A Christian platform raising a generation that knows the Word, loves God boldly, and uses its talents for His glory. We believe faith is not boring. Faith is a battle. And in this battle, wisdom wins.</p>
  <div className="info-feature about-feature">
   <div className="eyebrow">WHAT IS THE FACE AND THE CROWN?</div>
   <h2>More than a contest. <em>A battle of faith, wisdom, talent and speed.</em></h2>
   <p><strong>The Face</strong> represents your identity in Christ—who you stand for and who you show to the world. <strong>The Crown</strong> represents your reward—the honour that comes to those who stand firm, fight well, and finish strong.</p>
   <div className="actions"><Link className="btn" href="/register">Join the battle</Link><Link className="outline" href="/contestants">Meet the contestants</Link></div>
  </div>
  <div className="about-purpose-grid">
   <article><span>OUR MISSION</span><h2>Discover, train, and crown believers.</h2><p>Represent Christ with excellence in your church, school, community, and beyond.</p></article>
   <article><span>OUR VISION</span><h2>Fall in love with the Word again.</h2><p>Discover God-given talents and become bold ambassadors for the Kingdom.</p></article>
  </div>
  <h2>What we do</h2>
  <div className="info-stage-grid about-battles">
   <article><span>01 / WITS</span><h3>Battle of Wits</h3><p>Bible quizzes, scripture challenges, and faith debates that sharpen the mind.</p></article>
   <article><span>02 / TALENT</span><h3>Battle of Talent</h3><p>Gospel music, gospel trivia, gospel games, and creative arts that glorify God.</p></article>
   <article><span>03 / CHARACTER</span><h3>Battle of Character</h3><p>Leadership, discipline, and godly living that prove true royalty.</p></article>
   <article><span>04 / CROWN</span><h3>Battle for the Crown</h3><p>Grow on the stage, belong to a family, and contend for the honour set before you.</p></article>
  </div>
  <div className="about-join">
   <div><div className="eyebrow">WHY JOIN US?</div><h2>Your voice matters. Your talent matters. Your faith matters.</h2></div>
   <p>The Face and the Crown gives you a stage to grow, a family to belong to, and a crown to contend for.</p>
  </div>
  <div className="info-feature about-final">
   <div className="eyebrow">THE CALL</div>
   <h2>We are not looking for perfect people.</h2>
   <p>We are looking for willing hearts. Are you ready to show your face and claim your crown?</p>
   <div className="actions"><Link className="btn" href="/register">Enter the contest</Link><Link className="outline" href="/rules">Read the rules</Link></div>
  </div>
 </main>;
 if(section==='rules')return <main className="wrap section info-page">
  <div className="eyebrow">HOW THE CONTEST WORKS</div><h1>Competition rules.</h1>
  <p className="intro">A practical summary of the TFTC website brief, version 3. The final legally binding rules have not been approved for this prototype.</p>
  <div className="info-rule-grid">
   <article><h3>Who can enter?</h3><p>Contestants must be at least 18 years old. The proposed registration fee is ₦2,000, with a maximum of 2,000 paid registrations.</p></article>
   <article><h3>When are entries open?</h3><p>Registration: 1 to 31 January 2027 (WAT), subject to reaching capacity earlier.</p></article>
   <article><h3>When is voting?</h3><p>Voting: 3 February to 2 March 2027 (WAT). The full platform must verify payments before granting votes.</p></article>
   <article><h3>Who reaches the finale?</h3><p>After vote verification, the Top 20 qualify. Equal totals are ordered by the time each contestant first reached the tied score.</p></article>
   <article><h3>What happens if someone breaks the rules?</h3><p>Contestants may be suspended, rejected, withdrawn or disqualified under the organizer's confirmed procedures. Disqualified contestants cannot receive new votes.</p></article>
   <article><h3>How is the winner chosen?</h3><p>The final live show is scheduled for 14 March 2027. The brief allows judging at the finale, with details still to be confirmed.</p></article>
  </div>
  <h2>Proposed voting packages</h2>
  <div className="info-bundles">{bundles.map(([name,price])=><div key={name}><strong>{name}</strong><span>{price}</span></div>)}</div>
  <div className="info-feature"><h3>Important demo distinction</h3><p>This preview uses Paystack test mode only: no registration fee is collected, there are no real refunds or live prize eligibility, and supporter votes are simulated. The actual competition must verify payment references and enforce dates and approved consent before launch.</p><Link href="/agreement" className="outline">Read draft Content &amp; Media Agreement</Link></div>
 </main>;
 if(section==='agreement')return <main className="wrap section info-page">
  <div className="eyebrow">DRAFT FOR LEGAL AND CLIENT REVIEW · VERSION 3</div><h1>Content &amp; Media Agreement.</h1>
  <p className="intro">This is a demonstration summary of the proposed TFTC contestant agreement. It is not a legally approved contract and fictional checkbox tests do not create enforceable media rights.</p>
  <div className="info-legal-list">{clauses.map((c,i)=><article key={c.title}><span>{String(i+1).padStart(2,'0')}</span><div><h3>{c.title}</h3><p>{c.body}</p></div></article>)}</div>
  <div className="info-feature"><strong>Client and lawyer review needed</strong><p>The original brief proposes broad, irrevocable media rights, non-refundable fees and organizer discretion. A qualified Nigerian lawyer should review the final contract and applicable data-protection requirements before any real contestant accepts it.</p><Link href="/register" className="outline">Return to demo registration</Link></div>
 </main>;
 if(section==='privacy')return <main className="wrap section info-page">
  <div className="eyebrow">REGISTRATION DATA</div><h1>Privacy and data.</h1>
  <p className="intro">Registration collects applicant details to process and review an application. The current checkout is in Paystack test mode and does not collect the registration fee.</p>
  <div className="info-rule-grid">
   <article><h3>Information collected</h3><p>The application stores legal name, date of birth, phone number, email, stage name, location, category, biography, consent version and timestamp, and the Paystack transaction reference. Passwords are handled by Supabase Authentication and are not stored by TFTC.</p></article>
   <article><h3>Private application details</h3><p>Legal name, date of birth, phone number and consent record are stored in a private table with row-level security and no browser-role access. They are not included in public profile or contestant-account responses.</p></article>
   <article><h3>Public profile</h3><p>Stage name, city, state, category and biography remain private while an application is pending. Staff approval is required before those details appear in the public directory.</p></article>
   <article><h3>Payment status</h3><p>Paystack test mode is configured for this build. Test transactions do not collect money. The registration fee is not considered paid by a test transaction.</p></article>
   <article><h3>Account and communications</h3><p>Email confirmation, password recovery, SMS and registration emails are not currently configured. Do not rely on this build for account recovery or official notices.</p></article>
   <article><h3>Retention and support</h3><p>This application does not automatically delete registration records. Deletion requests and retention periods must be handled under the organizer’s approved policy.</p></article>
  </div>
  <p className="fine-print">Do not treat a Paystack test transaction as payment or a test registration as an accepted competition entry.</p>
 </main>;
 return <main className="wrap section info-page">
  <div className="eyebrow">ORGANIZER SUPPORT</div><h1>Contact the TFTC team.</h1>
  <p className="intro">The official support email, phone number and social accounts have not yet been confirmed by Gospel Battle Wits. They will be added after client approval.</p>
  <div className="info-feature"><h2>Need information about the show?</h2><p>For now, review the competition rules, explore fictional contestant profiles or use the sample registration experience to understand the planned platform.</p><div className="actions"><Link href="/rules" className="outline">Read the competition rules</Link><Link href="/register" className="btn">Explore registration</Link></div></div>
  <p className="fine-print">This demonstration does not collect contact form submissions or send messages. Please do not enter real contact details.</p>
 </main>;
}
