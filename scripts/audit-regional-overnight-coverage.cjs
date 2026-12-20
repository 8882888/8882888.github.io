'use strict';
const owners=require('../data/sitemap-url-owners.json');
const provinces=new Set('seoul busan daegu incheon gwangju daejeon ulsan sejong gyeonggi gangwon chungbuk chungnam jeonbuk jeonnam gyeongbuk gyeongnam jeju'.split(' '));
const paths=Object.keys(owners).filter(p=>{const a=p.split('/');return ['daeri','taksong'].includes(a[1])&&provinces.has(a[2]);}).sort();
const base=process.env.AUDIT_BASE||'https://jeongukdaeri.kr';
const offset=Number(process.env.AUDIT_OFFSET||0),limit=Number(process.env.AUDIT_LIMIT||100);
if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>300)throw Error('Invalid batch');
(async()=>{
 const results=[];
 for(const path of paths.slice(offset,offset+limit)){
  try{
   const res=await fetch(new URL(path,base),{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'RegionalCoverageAudit/1.0'}});
   const html=await res.text();
   const marker=html.match(/<p id="regional-overnight-booking-link">[\s\S]*?<\/p>/g)||[];
   results.push({path,status:res.status,markerCount:marker.length,booking:marker.some(x=>x.includes('href="/special/24-hour-service/"')),phone:html.includes('href="tel:18114294"'),noindex:/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)||/noindex/i.test(res.headers.get('x-robots-tag')||'')});
  }catch(e){results.push({path,error:String(e.message)});}
  await new Promise(r=>setTimeout(r,500));
 }
 const issues=results.filter(x=>x.status!==200||x.markerCount!==1||!x.booking||!x.phone||x.noindex);
 console.log(JSON.stringify({totalCandidates:paths.length,offset,checked:results.length,passed:results.length-issues.length,issues},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
