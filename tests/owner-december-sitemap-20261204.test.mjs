import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {regionsFromLegal} from '../scripts/dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const batch=read('data/owner-completed-rides-20261204.json');
const {paths}=read('data/owner-december-sitemap-20261204.json');
const owners=read('data/sitemap-url-owners.json');
const regions=regionsFromLegal(), byFull=new Map(regions.map(r=>[r.full_name,r]));
const exact=new Map();
for(const ride of batch.records){
 assert.equal(ride.status,'completed');assert.equal(ride.verified,true);
 for(const name of [ride.departure,ride.destination]){
  const region=byFull.get(name);assert.ok(region,name);
  const p='/'+ride.service+'/'+region.path+'/';
  if(!exact.has(p))exact.set(p,[]);
  exact.get(p).push(ride);
 }
}
test('Exactly 18 new sitemap candidates are supported by exact completed December endpoints',()=>{
 assert.equal(batch.records.length,30);assert.equal(exact.size,54);
 assert.equal(paths.length,18);assert.equal(new Set(paths).size,18);
 for(const p of paths){assert.ok(exact.has(p),p);assert.equal(owners[p],'/sitemap-locality-evidence.xml');}
 for(const p of exact.keys())assert.ok(owners[p],p+' missing owner');
 assert.ok(!paths.some(p=>p.includes('/jikhal/')));
});
test('All 18 actual rendered URLs have unique sitemap ownership, canonical, indexability, completed facts, and quote link',{timeout:360000},async()=>{
 const probe=net.createServer();
 const port=await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(0,'127.0.0.1',()=>{const p=probe.address().port;probe.close(e=>e?reject(e):resolve(p));});});
 const host='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','pipe','pipe']});
 let output='';
 for(const stream of [child.stdout,child.stderr])stream.on('data',x=>{output=(output+String(x)).slice(-5000)});
 try{
  let ready=false;
  for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error(output);if(output.includes('Dynamic website listening on '+port)){try{if((await fetch(host+'/health',{signal:AbortSignal.timeout(1500)})).ok){ready=true;break}}catch{}}await new Promise(r=>setTimeout(r,250))}
  assert.ok(ready,output);
  const sitemap=await fetch(host+'/sitemap-locality-evidence.xml');assert.equal(sitemap.status,200);
  const locations=[...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
  assert.equal(locations.length,new Set(locations).size);
  for(const p of paths){
   const url='https://jeongukdaeri.kr'+p;
   assert.equal(locations.filter(x=>x===url).length,1,p);
   const response=await fetch(host+p,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200,p);assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''),p);
   const html=await response.text(),head=html.split('</head>')[0];
   assert.ok(head.includes('rel="canonical" href="'+url+'"'),p);
   assert.ok(!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(head),p);
   const section=html.match(/<section id="owner-completed-reviews-20261129">[\s\S]*?<\/section>/)?.[0];
   assert.ok(section,p+' missing actual completed record section');
   assert.ok(exact.get(p).some(x=>section.includes(x.date)&&section.includes(x.fare)&&section.includes(x.departure)&&section.includes(x.destination)),p+' missing record facts');
   assert.ok(section.includes('href="/fare/?'),p+' missing quote');
   for(const falseNegative of ['이 지역에 연결된 공개 운행기록을 찾지 못했습니다.','현재 공개 가능한 기록에서 이 행정구역의 출발 또는 도착이 확인된 운행은 없습니다.','현재 공개 가능한 완료 운행기록에서 이 지역의 출발 또는 도착이 명확하게 확인된 사례는 찾지 못했습니다.','현재 공개 가능한 운행기록에서 이 지역의 출발·도착이 명확하게 확인된 사례는 찾지 못했습니다.'])assert.ok(!html.includes(falseNegative),p+' contradictory evidence statement');
   if(p==='/daeri/incheon/seohae-gu/geomam-dong/')assert.ok(html.includes('href="#owner-completed-reviews-20261129"'),p+' missing completed-record reference');
  }
  console.log('DECEMBER_EVIDENCE_SITEMAP_HTTP '+JSON.stringify({checked:paths.length,exactEndpoints:exact.size,naverIndexed:null}));
 }finally{child.kill()}
});
