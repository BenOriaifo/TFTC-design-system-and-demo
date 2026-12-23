'use client';

import {useEffect,useRef} from 'react';
import Link from 'next/link';

export default function MobileNavigation(){
 const menuRef=useRef<HTMLDetailsElement>(null);

 useEffect(()=>{
  const closeOnOutsideClick=(event:PointerEvent)=>{
   const menu=menuRef.current;
   if(menu?.open&&event.target instanceof Node&&!menu.contains(event.target))menu.open=false;
  };
  const closeOnEscape=(event:KeyboardEvent)=>{
   const menu=menuRef.current;
   if(event.key==='Escape'&&menu?.open){
    menu.open=false;
    menu.querySelector('summary')?.focus();
   }
  };

  document.addEventListener('pointerdown',closeOnOutsideClick);
  document.addEventListener('keydown',closeOnEscape);
  return ()=>{
   document.removeEventListener('pointerdown',closeOnOutsideClick);
   document.removeEventListener('keydown',closeOnEscape);
  };
 },[]);

 return <details className="mobile-nav" ref={menuRef}>
  <summary>Menu</summary>
  <nav aria-label="Mobile navigation" onClick={()=>{if(menuRef.current)menuRef.current.open=false}}>
   <Link href="/">Home</Link>
   <Link href="/contestants">Contestants</Link>
   <Link href="/leaderboard">Leaderboard</Link>
   <Link href="/finalists">Top 20</Link>
   <Link href="/about">About</Link>
   <Link href="/login">Contestant Login</Link>
  </nav>
 </details>;
}
