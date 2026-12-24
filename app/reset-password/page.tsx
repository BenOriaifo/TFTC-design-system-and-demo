'use client';

import Link from 'next/link';
import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {getEmailAccessToken,signOutEmail,updatePasswordWithRecovery} from '@/lib/demo-email-auth';

export default function ResetPasswordPage(){
 const [password,setPassword]=useState('');
 const [confirm,setConfirm]=useState('');
 const [visible,setVisible]=useState(false);
 const [checking,setChecking]=useState(true);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 useEffect(()=>{
  void (async()=>{
   const hash=new URLSearchParams(window.location.hash.replace(/^#/,''));
   if(hash.get('access_token')&&hash.get('refresh_token')){
    localStorage.setItem('tftc-demo-email-session-v1',JSON.stringify({
     access_token:hash.get('access_token'),
     refresh_token:hash.get('refresh_token'),
     expires_at:Date.now()+3600*1000,
     user_id:''
    }));
   }
   setReady(!!await getEmailAccessToken());
   setChecking(false);
  })();
 },[]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError('');setMessage('');
  if(password!==confirm){setError('Passwords do not match.');return;}
  setBusy(true);
  try{
   await updatePasswordWithRecovery(password);
   setPassword('');setConfirm('');
   setMessage('Your password was updated. You can now sign in.');
   await signOutEmail();
  }catch(err){setError(err instanceof Error?err.message:'Could not update your password.');}
  finally{setBusy(false);}
 }
 return <main className="wrap section"><div className="panel tftc-email-login reset-password-panel">
  <div className="eyebrow">CONTESTANT ACCOUNT</div><h1>Reset your password.</h1>
  {checking?<p className="muted">Checking your recovery link…</p>:!ready?<><p className="vote-alert vote-error" role="alert">This recovery link is invalid or has expired.</p><Link className="outline" href="/login">Request a new recovery email</Link></>:<form className="contestant-access-form" onSubmit={submit}>
   <label htmlFor="reset-password">New password</label><input id="reset-password" type={visible?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} minLength={12} maxLength={72} autoComplete="new-password" required/>
   <label htmlFor="reset-confirm">Confirm new password</label><input id="reset-confirm" type={visible?'text':'password'} value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={12} maxLength={72} autoComplete="new-password" required/>
   <div className="actions"><button type="button" className="login-reveal" onClick={()=>setVisible(v=>!v)}>{visible?'Hide passwords':'Show passwords'}</button><button className="btn" type="submit" disabled={busy||password.length<12||password!==confirm}>{busy?'Updating…':'Update password'}</button></div>
  </form>}
  {error&&<p className="vote-alert vote-error" role="alert">{error}</p>}
  {message&&<><p className="vote-alert vote-success" role="status">{message}</p><Link className="btn" href="/login">Go to contestant login</Link></>}
 </div></main>;
}
