'use client';
import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {emailAccountRequest,hasEmailSession,requestEmailRecovery,signInEmail} from '@/lib/demo-email-auth';

export default function EmailPasswordLogin(){
 const router=useRouter();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const [recoveryBusy,setRecoveryBusy]=useState(false),[recoveryMessage,setRecoveryMessage]=useState('');
 useEffect(()=>{setReady(hasEmailSession())},[]);
 async function login(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError('');
  try{await signInEmail(email,password);await emailAccountRequest('auth_account');router.push('/dashboard');router.refresh();}
  catch(err){setError(err instanceof Error?err.message:'Email sign-in failed.');}
  finally{setBusy(false);}
 }
  async function recoverPassword(){
   setRecoveryMessage('');setError('');
   if(!email.trim()){setError('Enter your email address, then choose Forgot password.');return;}
   setRecoveryBusy(true);
   try{await requestEmailRecovery(email);setRecoveryMessage('If this email is registered, a password recovery link has been sent.');}
   catch(err){setError(err instanceof Error?err.message:'Could not send password recovery email.');}
   finally{setRecoveryBusy(false);}
  }
 return <div className="tftc-auth-shell">
  <div className="panel tftc-email-login">
   <div className="eyebrow">CONTESTANT ACCOUNT</div><h2>Welcome back.</h2><p className="muted">Sign in to review your application, public profile status, and contest activity.</p>
   <form className="contestant-access-form" onSubmit={login}>
    <label htmlFor="tftc-email-login">Email address</label><input id="tftc-email-login" type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} required/>
    <label htmlFor="tftc-password-login">Password</label><input id="tftc-password-login" type={visible?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={12}/>
    <div className="actions"><button type="button" className="login-reveal" aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?'Hide password':'Show password'}</button><button type="button" className="login-reveal" disabled={recoveryBusy||!email.trim()} onClick={()=>void recoverPassword()}>{recoveryBusy?'Sending…':'Forgot password?'}</button><button className="btn" type="submit" disabled={busy||!email.trim()||!password}>{busy?'Signing in…':'Sign in to my account'}</button></div>
   </form>
   {error&&<p className="vote-alert vote-error" role="alert">{error}</p>}
   {recoveryMessage&&<p className="vote-alert vote-success" role="status">{recoveryMessage}</p>}
   {ready&&<Link className="outline" href="/dashboard">Continue with saved session</Link>}
   <div className="auth-register-link"><span>New to TFTC?</span><Link href="/register">Apply to join the contest</Link></div>
  </div>
  <aside className="panel tftc-auth-aside">
   <div className="eyebrow">YOUR CONTEST JOURNEY</div>
   <h3>Everything in one place.</h3>
   <ul><li>Check application review status</li><li>Open your approved public profile</li><li>Track credited votes and ranking</li><li>Submit approved performance links</li></ul>
   <p>Keep your login details private. Never share your password or sign-in session.</p>
  </aside>
 </div>;
}
