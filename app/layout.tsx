import Image from 'next/image';
import Link from 'next/link';
import './globals.css';
import type {Metadata} from 'next';
import {SITE_ORIGIN} from '@/lib/share-utils.mjs';
import brandArtwork from '../design-references/photo_2026-12-19_22-32-25.jpg';
import MobileNavigation from '@/components/MobileNavigation';
import {Sora} from 'next/font/google';

const sora=Sora({subsets:['latin'],weight:['700','800'],variable:'--font-sora'});

export const metadata:Metadata={
 title:'The Face & The Crown | TFTC Demo 2027',
 description:'Official contestant applications, public profiles and competition updates.',
 metadataBase:new URL(SITE_ORIGIN),
 robots:{index:false,follow:false},
 openGraph:{
  title:'The Face & The Crown Live Show 2027',
  description:'Explore approved TFTC contestants and supporter voting.',
  siteName:'The Face & The Crown Live Show',
  type:'website',
  url:SITE_ORIGIN
 }
};

export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en" className={sora.variable}><body>
  <header className="head">
   <div className="wrap bar">
    <Link className="brand" href="/" aria-label="The Face & The Crown home">
     <Image className="brand-image" src={brandArtwork} alt="The Face & The Crown Live Show 2027"/>
    </Link>
    <nav className="nav">
     <Link href="/">Home</Link>
     <Link href="/contestants">Contestants</Link>
     <Link href="/leaderboard">Leaderboard</Link>
     <Link href="/finalists">Top 20</Link>
     <Link href="/about">About</Link>
    </nav>
    <MobileNavigation/>
    <div className="actions">
     <Link className="admin-demo-nav" href="/admin/login" title="Temporary access for client demo reviewers">Admin demo</Link>
     <Link className="outline" href="/login">Contestant Login</Link>
     <Link className="btn" href="/register">Register</Link>
    </div>
   </div>
  </header>
  {children}
  <footer className="foot">
   <div className="wrap">
    <span>© 2027 The Face &amp; The Crown Live Show. Concept demo only.</span>
    <nav>
     <Link href="/rules">Rules</Link>
     <Link href="/agreement">Content Agreement</Link>
     <Link href="/privacy">Privacy</Link>
     <Link href="/contact">Contact</Link>
     <Link href="/admin/login">Staff Login</Link>
    </nav>
   </div>
  </footer>
 </body></html>;
}
