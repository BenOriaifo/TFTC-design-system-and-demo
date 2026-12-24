'use client';
import {useState} from 'react';
import type {ApprovedMedia} from '@/lib/data';
export default function MediaGallery({items,name}:{items:ApprovedMedia[];name:string}){
 const [playing,setPlaying]=useState<string|null>(null);
 const official=items.find(item=>item.mediaRole==='official_audition');
 const additional=items.filter(item=>item.mediaRole!== 'official_audition');
 return <section id="contestant-performance" className="profile-media-section" aria-labelledby="performance-heading">
  <div className="eyebrow">AUDITION PERFORMANCE</div>
  <h2 id="performance-heading">Official performance by {name}.</h2>
  <p className="muted">Only approved YouTube performances appear here. Videos are streamed through YouTube’s privacy-enhanced player.</p>
  {official?<article className="media-tile official-audition">
   <div className="official-audition-heading"><span className="media-status media-status-approved">Official audition</span>{official.reviewedAt&&<small>Published {new Date(official.reviewedAt).toLocaleDateString('en-NG')}</small>}</div>
   <h3>{official.title}</h3>
   {official.kind==='youtube'&&official.youtubeId?(playing===official.id?<div className="video-frame"><iframe title={official.title} src={'https://www.youtube-nocookie.com/embed/'+official.youtubeId} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/></div>:<button type="button" className="btn" onClick={()=>setPlaying(official.id)}>Watch official audition</button>):<a className="btn" href={official.url} target="_blank" rel="noopener noreferrer">Watch on YouTube</a>}
   <a className="media-source-link" href={official.url} target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>
  </article>:<div className="media-empty"><strong>Official audition pending.</strong><p>An approved YouTube audition for {name} has not been published yet.</p></div>}
  {additional.length>0&&<><div className="eyebrow additional-media-heading">ADDITIONAL APPROVED MEDIA</div><div className="media-grid">{additional.map(item=><article className="media-tile" key={item.id}>
   <div className="media-tile-art"><span aria-hidden="true">{item.kind==='youtube'?'▶':'♫'}</span><small>{item.kind==='youtube'?'YouTube performance':'SoundCloud recording'}</small></div>
   <h3>{item.title}</h3>
   {item.kind==='youtube'&&item.youtubeId?
    (playing===item.id?<div className="video-frame"><iframe title={item.title} src={'https://www.youtube-nocookie.com/embed/'+item.youtubeId} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/></div>:
      <button type="button" className="btn" onClick={()=>setPlaying(item.id)}>Watch performance here</button>)
    :<a className="btn" target="_blank" rel="noopener noreferrer" href={item.url}>Listen on SoundCloud</a>}
   <a className="media-source-link" href={item.url} target="_blank" rel="noopener noreferrer">Open original source ↗</a>
  </article>)}</div></>}
 </section>;
}
