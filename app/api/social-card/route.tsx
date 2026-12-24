import {ImageResponse} from 'next/og';
import {normaliseContestantCode} from '@/lib/share-utils.mjs';
import {getContestants} from '@/lib/data';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const code=normaliseContestantCode(new URL(request.url).searchParams.get('code'));
 if(!code)return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 const {rows}=await getContestants();
 const c=rows.find(r=>r.code===code);
 if(!c)return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 const category=c.category.length>46?c.category.slice(0,46)+'…':c.category;
 const title=c.name.length>46?c.name.slice(0,46)+'…':c.name;
 return new ImageResponse(
  <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',justifyContent:'space-between',background:'#0B0B0F',color:'#F6F4EF',padding:'54px',fontFamily:'sans-serif'}}>
   <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
    <div style={{display:'flex',alignItems:'center',gap:'13px'}}>
     <div style={{display:'flex',width:52,height:52,alignItems:'center',justifyContent:'center',borderRadius:14,background:'#D8AD27',color:'#0B0B0F',fontSize:30,fontWeight:900}}>T</div>
     <div style={{display:'flex',flexDirection:'column'}}><span style={{fontSize:25,fontWeight:800}}>THE FACE &amp; THE CROWN</span><span style={{fontSize:17,color:'#A5A3AD'}}>TFTC LIVE SHOW · 2027</span></div>
    </div>
    <div style={{fontSize:18,fontWeight:700,background:'#17171D',color:'#D8AD27',borderRadius:99,padding:'11px 17px'}}>CONTESTANT</div>
   </div>
   <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
    <div style={{fontSize:22,fontWeight:800,color:'#D8AD27',letterSpacing:3}}>{code}</div>
    <div style={{fontSize:title.length>27?56:72,fontWeight:800,letterSpacing:-3,lineHeight:1.02,maxWidth:1030}}>{title}</div>
    <div style={{display:'flex',fontSize:25,color:'#A5A3AD'}}>{category} · {c.city}, Nigeria</div>
   </div>
   <div style={{borderTop:'2px solid #25252E',paddingTop:22,display:'flex',justifyContent:'space-between',fontSize:23,fontWeight:700}}>
    <span>Support {title}. Vote for the crown.</span><span style={{color:'#D8AD27'}}>TFTC Live Show</span>
   </div>
  </div>,{width:1200,height:630,headers:{'Cache-Control':'public, max-age=60, s-maxage=60'}}
 );
}
