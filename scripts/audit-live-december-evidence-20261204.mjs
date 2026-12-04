// Read-only production audit. No changes to site data or search engine submissions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {regionsFromLegal} from './dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const origin='https://jeongukdaeri.kr';
const {paths}=read('data/owner-december-sitemap-20261204.json');
const batch=read('data/owner-completed-rides-20261204.json');
const byFull=new Map(regionsFromLegal().map(r=>[r.full_name,r]));
const exact=new Map();
for(const ride of batch.records)for(const endpoint of [ride.departure,ride.destination]){
 const region=byFull.get(endpoint);assert.ok(region,endpoint);
 const p='/'+ride.service+'/'+region.path+'/';
 if(!exact.has(p))exact.set(p,[]);
 exact.get(p).push(ride);
}
const negative=['이 지역에 연결된 공개 운행기록을 찾지 못했습니다.','현재 공개 가능한 기록에서 이 행정구역의 출발 또는 도착이 확인된 운행은 없습니다.','현재 공개 가능한 완료 운행기록에서 이 지역의 출발 또는 도착이 명확하게 확인된 사례는 찾지 못했습니다.','현재 공개 가능한 운행기록에서 이 지역의 출발·도착이 명확하게 확인된 사례는 찾지 못했습니다.'];
const modes=[['ordinary','Mozilla/5.0 (compatible; Smart24-readonly-audit/1.0)'],['yeti-simulation','Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)']];
assert.equal(paths.length,18);assert.equal(new Set(paths).size,18);
const get=(p,ua)=>fetch(origin+p,{redirect:'manual',headers:{'user-agent':ua,'cache-control':'no-cache','pragma':'no-cache'},signal:AbortSignal.timeout(30000)});
const sm=await get('/sitemap-locality-evidence.xml',modes[0][1]);assert.equal(sm.status,200);
const locs=[...(await sm.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(locs.length,new Set(locs).size,'duplicate sitemap entry');
const result=[];
for(const p of paths){
 const checks=[];
 for(const [mode,ua] of modes){
  try{
   assert.equal(locs.filter(x=>x===origin+p).length,1,'sitemap membership');
   const response=await get(p,ua);assert.equal(response.status,200,'HTTP status');
   assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''),'robots header');
   const html=await response.text(),head=html.split('</head>')[0];
   assert.ok(head.includes('rel="canonical" href="'+origin+p+'"'),'canonical');
   assert.ok(!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(head),'robots meta');
   const section=html.match(/<section id="owner-completed-reviews-20261129">[\s\S]*?<\/section>/)?.[0];
   assert.ok(section,'completed records section');
   assert.ok(exact.get(p)?.some(x=>section.includes(x.date)&&section.includes(x.departure)&&section.includes(x.destination)&&section.includes(x.fare)),'exact source facts');
   assert.ok(section.includes('href="/fare/?'),'quote link');
   assert.ok(html.includes('href="tel:18114294"'),'phone link');
   for(const phrase of negative)assert.ok(!html.includes(phrase),'contradictory absence message');
   checks.push({mode,ok:true});
  }catch(e){checks.push({mode,ok:false,error:String(e.message).slice(0,300)});}
  await new Promise(r=>setTimeout(r,300));
 }
 const row={path:p,checks,ok:checks.every(c=>c.ok)};
 result.push(row);console.log(JSON.stringify(row));
}
const report={checked:result.length,passed:result.filter(r=>r.ok).length,failed:result.filter(r=>!r.ok).length,requests:result.reduce((n,r)=>n+r.checks.length,0),sitemapEntries:locs.length,scope:'Live HTTP and simulated Yeti user-agent only; not Naver actual crawl/index, native dialing, or traffic.',naverIndexed:null};
console.log('DECEMBER_LIVE_EVIDENCE_AUDIT '+JSON.stringify(report));
if(report.failed)process.exitCode=1;
