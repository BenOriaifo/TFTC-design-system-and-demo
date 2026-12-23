'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {contestantUrl} from '@/lib/share-utils.mjs';
import {signInEmail,getEmailAccessToken,signOutEmail,hasEmailSession,emailAccountRequest} from '@/lib/demo-email-auth';
import {useEffect,useRef,useState} from 'react';import DemoMediaManager from './DemoMediaManager';import WithdrawAccount from './WithdrawAccount';

const TOKEN_KEY='tftc-demo-contestant-access-token';
const CODE_KEY='tftc-demo-contestant-code';
const categories=['Worship vocalist','Gospel songwriter','Praise vocalist','Contemporary worship','Inspirational vocalist'];
type DemoTransaction={reference:string;votes:number;amount_naira:number;status:'simulated_success'|'simulated_failure';created_at:string};
type Account={code:string;name:string;city:string;state:string;category:string;bio:string;status:string;votes:number;rank:number|null;supporter_transactions:number;simulated:boolean;transactions?:DemoTransaction[];created_at?:string};
type Receipt={code:string|null;status:'paystack_test_success';reference:string;replayed:boolean};
const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL+'/functions/v1/tftc-demo-account';
const paymentEndpoint=process.env.NEXT_PUBLIC_SUPABASE_URL+'/functions/v1/tftc-paystack-register';
const publicKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
async function demoRequest(payload:Record<string,unknown>){
  if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!publicKey)throw new Error('Shared demo accounts are not configured yet.');
  const target=payload.action==='register_password'?endpoint.replace('tftc-demo-account','tftc-demo-auth'):endpoint;
  const response=await fetch(target,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey},body:JSON.stringify(payload),cache:'no-store'});
  let data:Record<string,unknown>;
  try{data=await response.json();}catch{throw new Error('Demo account service returned an unexpected response.');}
  if(!response.ok)throw new Error(typeof data.error==='string'?data.error:'Demo account request failed.');
  return data;
}
function validAge(date:string){
 if(!date)return false;
 const dob=new Date(date+'T12:00:00');
 if(Number.isNaN(dob.getTime()))return false;
 const now=new Date();
 let age=now.getFullYear()-dob.getFullYear();
 if(now.getMonth()<dob.getMonth()||(now.getMonth()===dob.getMonth()&&now.getDate()<dob.getDate()))age--;
 return age>=18&&age<=110;
}

export function RegistrationDemo(){
 const router=useRouter();
 const paymentPopup=useRef<Window|null>(null);
 const checkoutCleanup=useRef<()=>void>(()=>{});
 const [fullName,setFullName]=useState('');
 const [stageName,setStageName]=useState('');
 const [birthDate,setBirthDate]=useState('');
 const [city,setCity]=useState('Lagos');
 const [state,setState]=useState('Lagos');
 const [category,setCategory]=useState(categories[0]);
 const [email,setEmail]=useState('');
 const [phone,setPhone]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [bio,setBio]=useState('');
 const [agreed,setAgreed]=useState(false);
 const [busy,setBusy]=useState(false);
 const [receipt,setReceipt]=useState<Receipt|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>()=>{checkoutCleanup.current();paymentPopup.current?.close();paymentPopup.current=null},[]);
 const progress=[fullName.trim(),stageName.trim(),birthDate,city.trim(),state.trim(),email.trim(),phone.trim(),password.length>=12,confirmPassword===password&&confirmPassword.length>=12,agreed].filter(Boolean).length;
 function registrationError(){
  if(!validAge(birthDate))return 'Applicants must be between 18 and 110 years old.';
  if(!fullName.trim()||!stageName.trim()||!email.trim()||!phone.trim()||!agreed||!city.trim()||!state.trim())
   return 'Complete all required fields and accept the registration terms.';
  if(email.trim().length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email.trim()))
   return 'Enter a valid email address.';
  if(fullName.trim().length<2||fullName.trim().length>120||/[\u0000-\u001f<>]/.test(fullName))
   return 'Enter a valid full legal name.';
  if(!/^\+?[0-9][0-9 ()-]{6,23}$/.test(phone.trim()))
   return 'Enter a valid phone number, including country code if applicable.';
  if(password.length<12||password.length>72||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password))
   return 'Use a password of 12 to 72 characters containing letters and numbers.';
  if(password!==confirmPassword)return 'Passwords do not match.';
  if(!crypto?.randomUUID)return 'A recent browser is needed for this demo.';
  return '';
 }
 async function startPaystackTestCheckout(){
  setReceipt(null);setError('');
  const validation=registrationError();
  if(validation){setError(validation);return;}
  const paystackPublicKey=process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY||'';
  if(!paystackPublicKey.startsWith('pk_test_')){
   setError('Paystack checkout is disabled until a Paystack test public key is configured.');
   return;
  }
  if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!publicKey){
   setError('The shared registration service is not configured.');
   return;
  }
  const popup=window.open('about:blank','tftc-paystack-test','popup,width=520,height=760');
  if(!popup){setError('Allow the checkout popup, then try again.');return;}
  paymentPopup.current=popup;
  setBusy(true);
  let removeListener=()=>{};
  let closeCheck:number|undefined;
  try{
   const initialized=await fetch(paymentEndpoint,{
    method:'POST',
    headers:{'Content-Type':'application/json',apikey:publicKey},
    body:JSON.stringify({action:'initialize',email:email.trim().toLowerCase()}),
    cache:'no-store'
   });
   const start=await initialized.json();
   if(!initialized.ok||typeof start.authorization_url!=='string'||typeof start.reference!=='string')
    throw new Error(typeof start.error==='string'?start.error:'Unable to start Paystack test checkout.');
   const onReturn=(event:MessageEvent)=>{
    if(event.origin!==window.location.origin||event.source!==popup||
       event.data?.type!=='tftc-paystack-return')return;
    checkoutCleanup.current();
    paymentPopup.current=null;popup.close();
    if(event.data.reference!==start.reference){
     setBusy(false);setError('The returned payment reference did not match this checkout.');return;
    }
    void finishPaystackTestRegistration(start.reference);
   };
   window.addEventListener('message',onReturn);
   removeListener=()=>window.removeEventListener('message',onReturn);
   checkoutCleanup.current=()=>{
    removeListener();
    if(closeCheck)window.clearInterval(closeCheck);
    checkoutCleanup.current=()=>{};
   };
   closeCheck=window.setInterval(()=>{
    if(!popup.closed)return;
    checkoutCleanup.current();
    paymentPopup.current=null;setBusy(false);
    setError('Checkout was closed. No registration was completed.');
   },500);
   popup.location.assign(start.authorization_url);
  }catch(e){
   checkoutCleanup.current();
   paymentPopup.current=null;popup.close();
   setError(e instanceof Error?e.message:'Paystack test checkout could not be started.');
   setBusy(false);
  }
 }
 async function finishPaystackTestRegistration(reference:string){
  setReceipt(null);setError('');
  try{
   const response=await fetch(paymentEndpoint,{
    method:'POST',
    headers:{'Content-Type':'application/json',apikey:publicKey||''},
    body:JSON.stringify({
     action:'complete',reference,email:email.trim().toLowerCase(),password,
     legal_name:fullName.trim(),date_of_birth:birthDate,phone:phone.trim(),
     stage_name:stageName.trim(),city:city.trim(),state:state.trim(),category,bio:bio.trim(),
     consent_agreed:agreed,consent_version:'TFTC-2027-v3'
    }),
    cache:'no-store'
   });
   const result=await response.json();
   if(!response.ok)throw new Error(typeof result.error==='string'?result.error:'Payment verification failed.');
   setReceipt(result as Receipt);
   if(result.status==='paystack_test_success'&&result.code){
    localStorage.removeItem(TOKEN_KEY);localStorage.removeItem(CODE_KEY);
    try{await signInEmail(email,password);setPassword('');setConfirmPassword('');}
    catch{setError('The test transaction was verified, but sign-in failed. Open Contestant Login and try your credentials.');}
    router.refresh();
   }
  }catch(e){setError(e instanceof Error?e.message:'The test payment could not be verified.');}
  finally{setBusy(false);}
 }
 return <div className="panel demo-registration tftc-registration">
 <div className="eyebrow">CONTESTANT REGISTRATION</div>
 <h2>Apply for <em>The Face &amp; The Crown.</em></h2>
 <p className="registration-welcome">Thank you for your interest in The Face And The Crown by Gospel Battle Wits.</p>
 <p className="registration-welcome">This is not just a registration — it is your declaration that you are ready to represent Christ, battle with wisdom, and contend for the crown.</p>
 <p className="registration-welcome">Enter your details carefully. Your application will remain private until reviewed by the organizer.</p>
 <p className="muted">Your legal name, date of birth, phone number and consent record are stored in a private registration record. Your email and password are handled by Supabase Authentication; your password is never stored by TFTC. Only your public stage profile may appear after staff approval.</p>
 <div className="form-progress" role="status"><span>Registration details</span><strong>{progress} of 10 completed</strong><div className="progress-track"><i style={{width:(progress/10*100)+'%'}}/></div></div>
 <div className="registration-fields">
  <label>Full legal name<input disabled={busy} required value={fullName} onChange={e=>setFullName(e.target.value)} autoComplete="name" maxLength={120}/></label>
  <label>Stage name <input disabled={busy} required value={stageName} onChange={e=>setStageName(e.target.value)} placeholder="Name shown to the public" maxLength={64}/></label>
  <label>Date of birth<input disabled={busy} required type="date" value={birthDate} onChange={e=>setBirthDate(e.target.value)} autoComplete="bday"/></label>
  <label>State <input disabled={busy} value={state} onChange={e=>setState(e.target.value)} placeholder="Lagos" maxLength={60}/></label>
  <label>City <input disabled={busy} value={city} onChange={e=>setCity(e.target.value)} placeholder="Lagos" maxLength={60}/></label>
  <label>Category <select disabled={busy} value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
  <label>Email address<input disabled={busy} type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" maxLength={254}/></label>
  <label>Phone number<input disabled={busy} type="tel" required value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" maxLength={25}/></label>
  <label>Choose password<input disabled={busy} type="password" required minLength={12} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 12 characters" autoComplete="new-password"/></label>
  <label>Confirm password<input disabled={busy} type="password" required minLength={12} maxLength={72} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Repeat your password" autoComplete="new-password"/></label>
  <label className="field-wide">Biography<textarea disabled={busy} maxLength={280} rows={3} value={bio} onChange={e=>setBio(e.target.value)} placeholder="Tell us about your musical journey."/></label>
 </div>
 <label className="consent"><input disabled={busy} type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/> I have read and agree to the <Link href="/agreement" target="_blank" rel="noopener noreferrer">TFTC Content &amp; Media Agreement</Link> and privacy notice.</label>
 <div className="vote-summary"><span>Registration charge</span><strong>₦2,000</strong></div>
 <div className="registration-fields">
  <div className="field-wide"><h3>Payment</h3><p className="muted">Paystack test transactions do not collect the ₦2,000 fee. Any test application remains pending staff review.</p></div>
  {process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY?.startsWith('pk_test_')
   ?<button type="button" className="btn field-wide" disabled={busy} onClick={()=>void startPaystackTestCheckout()}>{busy?'Waiting for Paystack…':'Continue to Paystack'}</button>
   :<p className="muted field-wide">Registration is unavailable until Paystack test mode is configured.</p>}
 </div>
 {error&&<p role="alert" className="vote-alert vote-error">{error}</p>}
 {receipt&&<div className="vote-alert vote-success" role="status">
  <strong>Your application was received.</strong>
  <p>Transaction reference: <code>{receipt.reference}</code></p>
  <p>Your application is pending staff review. Checkout is in test mode and has not collected the registration fee.</p>
  <p><Link href="/login" className="text-link">Sign in to your account</Link></p>
 </div>}
 <p className="fine-print">Paystack is in test mode; no registration fee is collected. Your personal details are stored privately for application review and are not published in the public directory unless staff approves your application.</p>
 </div>;
}

export function DemoAccessLogin(){
 const router=useRouter();
 const [token,setToken]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [ready,setReady]=useState(false);
 const [show,setShow]=useState(false);
 useEffect(()=>setReady(!!localStorage.getItem(TOKEN_KEY)),[]);
 async function login(){
  setBusy(true);setError('');
  try{
    await demoRequest({action:'login',access_token:token.trim()});
    localStorage.setItem(TOKEN_KEY,token.trim());
    router.push('/dashboard');
    router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Cannot open demo account.');}
  finally{setBusy(false);}
 }
 return <div className="panel demo-login">
  <h2>My registered demo contestant</h2>
  <p className="muted">Use the unique access code shown after a simulated registration. These are prototype access codes, not production passwords.</p>
  <form className="contestant-access-form" onSubmit={e=>{e.preventDefault();void login();}}>
   <label htmlFor="tftc-contestant-code">Demo access code</label><input id="tftc-contestant-code" type={show?'text':'password'} value={token} onChange={e=>setToken(e.target.value)} placeholder="xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!error} required/>
   <div className="actions"><button className="login-reveal" type="button" onClick={()=>setShow(s=>!s)} aria-pressed={show}>{show?'Hide access code':'Show access code'}</button><button type="submit" className="btn" disabled={busy||!token.trim()}>{busy?'Checking…':'Open contestant dashboard'}</button></div>
  </form>
  {ready&&<div className="actions"><Link className="outline" href="/dashboard">Use saved browser access</Link></div>}
  {error&&<p role="alert" className="vote-alert vote-error">{error}</p>}
 </div>;
}
export function MyDemoDashboard(){
 const router=useRouter();
 const [account,setAccount]=useState<Account|null>(null);
 const [pending,setPending]=useState(true);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [activeTab,setActiveTab]=useState<'overview'|'activity'|'profile'|'media'>('overview');
 const [editing,setEditing]=useState(false);
 const [saving,setSaving]=useState(false);
 const [draft,setDraft]=useState({name:'',city:'',state:'',category:categories[0],bio:''});
 useEffect(()=>{
  let cancelled=false;
  const refresh=async()=>{
   try{
    const jwt=await getEmailAccessToken();
    const legacy=jwt?null:localStorage.getItem(TOKEN_KEY);
    if(!jwt&&!legacy)throw Error('No email session found. Please sign in using your email and password.');
    const result=(jwt?await emailAccountRequest('auth_account'):await demoRequest({action:'login',access_token:legacy})) as unknown as Account;
    if(!cancelled){setAccount(result);setError('');}
   }catch(e){if(!cancelled)setError(e instanceof Error?e.message:'Could not read the account.');}
   finally{if(!cancelled)setPending(false);}
  };
  void refresh();
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh()},15000);
  return ()=>{cancelled=true;window.clearInterval(timer)};
 },[]);
 const logout=async()=>{await signOutEmail();localStorage.removeItem(TOKEN_KEY);localStorage.removeItem(CODE_KEY);router.push('/login');router.refresh();};
 const startEdit=()=>{
  if(!account||account.status!=='approved')return;
  setDraft({name:account.name,city:account.city,state:account.state,category:account.category,bio:account.bio});
  setEditing(true);setActiveTab('profile');setError('');setMessage('');
 };
 async function saveProfile(){
  if(account?.status!=='approved'){setError('Withdrawn or inactive accounts cannot edit their public profile.');return;}
  const jwt=await getEmailAccessToken();
  const token=jwt?null:localStorage.getItem(TOKEN_KEY);
  if(!jwt&&!token){setError('Sign in to edit your profile.');return;}
  if(!draft.name.trim()||!draft.city.trim()||!draft.state.trim()||!draft.category){
   setError('Complete the public profile fields.');return;
  }
  setSaving(true);setError('');setMessage('');
  try{
   const payload={stage_name:draft.name.trim(),city:draft.city.trim(),state:draft.state.trim(),category:draft.category,bio:draft.bio.trim()};
   if(jwt)await emailAccountRequest('auth_update_profile',payload);
   else await demoRequest({action:'update_profile',access_token:token,...payload});
   const updated=(jwt?await emailAccountRequest('auth_account'):await demoRequest({action:'login',access_token:token})) as unknown as Account;
   setAccount(updated);setEditing(false);setMessage('Your public profile has been saved.');
   router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Could not save the profile.');}
  finally{setSaving(false);}
 }
 async function copyVotingLink(){
  if(!account||account.status!=='approved')return;
  const link=contestantUrl(account.code);
  try{await navigator.clipboard.writeText(link);setMessage('Shareable voting profile link copied.');}
  catch{setMessage('You can copy your voting profile URL: '+link);}
 }
 async function refreshAfterWithdrawal(){
  const jwt=await getEmailAccessToken();
  const legacy=jwt?null:localStorage.getItem(TOKEN_KEY);
  if(!jwt&&!legacy)throw Error('The withdrawal was saved, but your login session expired. Please sign in again.');
  const updated=(jwt?await emailAccountRequest('auth_account'):await demoRequest({action:'login',access_token:legacy})) as unknown as Account;
  if(updated.status!=='withdrawn')throw Error('Unable to confirm archived status. Refresh your dashboard.');
  setAccount(updated);setEditing(false);setActiveTab('profile');
  setMessage('Your profile is archived. Previous demo votes and transactions are retained.');
  router.refresh();
 }
 const fmt=(n:number)=>n.toLocaleString('en-NG');
 if(pending)return <div className="panel"><p>Loading your contestant account…</p></div>;
 if(error&&!account)return <div className="panel"><p role="alert">{error}</p><Link className="btn" href="/login">Sign in with email and password</Link></div>;
 if(!account)return <div className="panel">No contestant account loaded.</div>;
 const history=account.transactions||[];
 const regDate=account.created_at?new Date(account.created_at).toLocaleDateString('en-NG',{day:'numeric',month:'long',year:'numeric'}):'Not available';
 return <div className="contestant-dashboard">
  <div className="row-buttons">
   <div>
    <div className="eyebrow">{account.simulated?'PERSONAL CONTESTANT PREVIEW':'CONTESTANT ACCOUNT'}</div>
    <h2>Welcome, {account.name}.</h2>
    <p className="muted">{account.code} · {account.city}, {account.state} · <strong>{account.status}</strong></p>
   </div>
   <div className="actions">{account.status==='approved'&&<button className="outline" type="button" onClick={copyVotingLink}>Copy voting link</button>}<button className="outline" type="button" onClick={logout}>Sign out</button></div>
  </div>
  <div className="stats dashboard-stats">
   <div><small>My credited votes</small><strong>{fmt(account.votes)}</strong></div>
   <div><small>Current rank</small><strong>{account.rank===null?'Not ranked':'#'+account.rank}</strong></div>
   <div><small>Successful vote transactions</small><strong>{fmt(account.supporter_transactions)}</strong></div>
   <div><small>Contestant ID</small><strong>{account.code}</strong></div>
  </div>
  {error&&<div className="vote-alert vote-error" role="alert">{error}</div>}
  {message&&<div className="vote-alert vote-success" role="status">{message}</div>}
  <div className="dashboard-tabs" aria-label="Contestant dashboard sections">
   <button type="button" aria-pressed={activeTab==='overview'} className={activeTab==='overview'?'current':''} onClick={()=>setActiveTab('overview')}>Overview</button>
   <button type="button" aria-pressed={activeTab==='activity'} className={activeTab==='activity'?'current':''} onClick={()=>setActiveTab('activity')}>Voting activity</button>
   <button type="button" aria-pressed={activeTab==='profile'} className={activeTab==='profile'?'current':''} onClick={()=>setActiveTab('profile')}>My profile</button><button type="button" aria-pressed={activeTab==='media'} className={activeTab==='media'?'current':''} onClick={()=>setActiveTab('media')}>My media</button>
  </div>
  {activeTab==='overview'&&<>
   <div className="dashboard-columns">
    <section className="panel account-detail">
     <div className="eyebrow">COMPETITION STATUS</div><h3>My journey toward the crown.</h3>
     <div className="dashboard-info-row"><span>Application status</span><strong>{account.status==='approved'?(account.simulated?'Eligible demo contestant':'Approved contestant'):account.status==='pending'?'Pending staff review':account.status}</strong></div>
     <div className="dashboard-info-row"><span>Leaderboard</span><strong>{account.rank&&account.rank<=20?'Within provisional Top 20':account.rank?'Below Top 20 cutoff':'Not eligible'}</strong></div>
     <div className="dashboard-info-row"><span>Registration date</span><strong>{regDate}</strong></div>
     <div className="dashboard-info-row"><span>Successful simulated vote purchases</span><strong>{fmt(account.supporter_transactions)}</strong></div>
    </section>
    <section className="panel account-detail">
     <div className="eyebrow">SHARE YOUR PROFILE</div><h3>Invite support for your journey.</h3>
     {account.status==='approved'?<>
     <p className="muted">Share your public contestant page. Supporters can simulate the six voting packages, and your dashboard reflects credited test votes.</p>
     <div className="actions"><button className="btn" type="button" onClick={copyVotingLink}>Copy my voting link</button><Link className="outline" href={'/contestant/'+account.code}>View public page</Link></div>
     </>:<p className="muted">{account.status==='pending'?'Your application is being reviewed. Your profile will not be public until it is approved.':'This account is not publicly listed and cannot receive votes.'}</p>}
     <p className="fine-print">Shared test votes are not proof of real payments or verified competition eligibility.</p>
    </section>
   </div>
   <div className="dashboard-overview-actions"><button type="button" className="outline" onClick={()=>setActiveTab('activity')}>View voting activity</button>{account.status==='approved'&&<><button type="button" className="outline" onClick={startEdit}>Edit profile</button><button type="button" className="outline" onClick={()=>setActiveTab('media')}>Manage performance links</button></>}<Link className="outline" href="/leaderboard">Open leaderboard</Link></div>
  </>}
  {activeTab==='media'&&(account.status==='approved'?<DemoMediaManager/>:<section className="panel dashboard-panel"><h3>Media submissions archived</h3><p className="muted">No new performance links while withdrawn or inactive. Previous submissions remain available to staff.</p></section>)}
  {activeTab==='activity'&&<section className="panel dashboard-panel">
   <div className="eyebrow">MY SUPPORTER VOTE HISTORY</div><h3>Recent simulated transactions.</h3>
   <p className="muted">This history shows test purchases credited or declined for your fictional contestant, not individual supporters or their personal information. Up to 30 recent attempts are shown.</p>
   {history.length?
    <div className="table-scroll"><table className="dashboard-transactions"><thead><tr><th>Demo date</th><th>Vote bundle</th><th>Mock amount</th><th>Status</th><th>Reference</th></tr></thead><tbody>{history.map(tx=><tr key={tx.reference}>
     <td>{new Date(tx.created_at).toLocaleString('en-NG')}</td>
     <td>{tx.votes} {tx.votes===1?'vote':'votes'}</td>
     <td>₦{fmt(tx.amount_naira)}</td>
     <td><span className={tx.status==='simulated_success'?'tx-success':'tx-failed'}>{tx.status==='simulated_success'?'Credited':'Declined'}</span></td>
     <td><code>{tx.reference.slice(0,8)}…</code></td>
    </tr>)}</tbody></table></div>
   :<div className="dashboard-empty"><strong>No simulated voting transactions yet.</strong><p>Share your public profile and try a fictional vote to see activity here.</p></div>}
   <p className="fine-print">One purchase can contain multiple votes. The transaction count is not necessarily the number of unique supporters.</p>
  </section>}
  {activeTab==='profile'&&<section className="panel dashboard-panel">
   <div className="dashboard-profile-heading"><div><div className="eyebrow">MY PUBLIC DETAILS</div><h3>Profile information.</h3></div>{!editing&&account.status==='approved'&&<button type="button" className="btn" onClick={startEdit}>Edit profile</button>}</div>
   {editing?
    <div className="dashboard-edit-form">
     <label>Stage name<input maxLength={64} value={draft.name} onChange={e=>setDraft(v=>({...v,name:e.target.value}))}/></label>
     <label>City<input maxLength={60} value={draft.city} onChange={e=>setDraft(v=>({...v,city:e.target.value}))}/></label>
     <label>State<input maxLength={60} value={draft.state} onChange={e=>setDraft(v=>({...v,state:e.target.value}))}/></label>
     <label>Category<select value={draft.category} onChange={e=>setDraft(v=>({...v,category:e.target.value}))}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
     <label className="field-wide">Biography<textarea rows={4} maxLength={280} value={draft.bio} onChange={e=>setDraft(v=>({...v,bio:e.target.value}))}/></label>
     <div className="actions field-wide"><button className="btn" disabled={saving} type="button" onClick={saveProfile}>{saving?'Saving…':'Save changes'}</button><button className="outline" disabled={saving} type="button" onClick={()=>{setEditing(false);setError('');}}>Cancel</button></div>
    </div>
   :<div className="dashboard-profile-preview">
     <div className="dashboard-info-row"><span>Stage name</span><strong>{account.name}</strong></div>
     <div className="dashboard-info-row"><span>City / state</span><strong>{account.city}, {account.state}</strong></div>
     <div className="dashboard-info-row"><span>Category</span><strong>{account.category}</strong></div>
     <div className="dashboard-info-row"><span>Registration ID</span><strong>{account.code}</strong></div>
     <div className="dashboard-info-row"><span>Biography</span><strong>{account.bio||'No biography added'}</strong></div>
     {account.status==='approved'&&<div className="actions"><Link href={'/contestant/'+account.code} className="outline">Open public profile</Link></div>}
    </div>}
   <p className="fine-print">{account.simulated?'The name, city, state, category and biography are public demonstration details.':'Only approved public profile details appear in the directory.'} Vote counts, rankings and status cannot be edited by contestants.</p>
  </section>}
  {activeTab==='profile'&&<WithdrawAccount code={account.code} name={account.name} status={account.status} onWithdraw={refreshAfterWithdrawal}/>}
  <p className="fine-print">Access-code login is for an interactive prototype. A real competition must use stronger individual authentication and permission controls.</p>
 </div>;
}
