import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {regionsFromLegal} from '../scripts/dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
test('Every owned regional service page describes its real administrative area, not a fabricated branch',{timeout:360000},async()=>{
 const regions=regionsFromLegal(),owners=read('data/sitemap-url-owners.json'),byFull=new Map(regions.map(r=>[r.full_name,r]));
 const candidates=regions.flatMap(r=>['daeri','taksong'].map(k=>({r,k,p:'/'+k+'/'+r.path+'/'}))).filter(x=>owners[x.p]&&!['직할','(직할)'].includes(x.r.name));
 const port=39875,host='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','pipe','pipe']});
 let output='';
 for(const stream of [child.stdout,child.stderr])stream.on('data',x=>{output=(output+String(x)).slice(-5000)});
 try{
  let ready=false;
  for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error('Server exit: '+output);try{if((await fetch(host+'/health',{signal:AbortSignal.timeout(1500)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}
  assert.ok(ready,output);
  let checked=0;const provinces=new Set();
  for(const {r,k,p} of candidates){
   const response=await fetch(host+p,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200,p);const html=await response.text();
   assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr'+p+'"'),p);
   const words=r.full_name.split(' '),expected=[];
   for(let i=1;i<=words.length;i++){const a=byFull.get(words.slice(0,i).join(' '));if(a&&!['직할','(직할)'].includes(a.name))expected.push(a);}
   const names=expected.map((a,i)=>expected.slice(0,i+1).map(x=>x.name).join(' '));
   const section=html.match(/<section id="regional-service-area-20261129"[^>]*>([\s\S]*?)<\/section>/)?.[1];
   assert.ok(section,p+' area section');
   const formId='id="regional-direct-route-quote-20261107"';
   const direct=html.match(/<section id="regional-direct-answer"[^>]*>([\s\S]*?)<\/section>/)?.[1]||'';
   assert.equal(html.split(formId).length-1,1,p+' one direct fare form');
   assert.ok(direct.includes(formId),p+' fare input in initial answer');
   const form=direct.match(/<form id="regional-direct-route-quote-20261107"[^>]*>([\s\S]*?)<\/form>/)?.[0]||'';
   assert.ok(form.includes('action="/fare/"')&&form.includes('method="get"'),p+' existing calculator endpoint');
   assert.ok(form.includes('name="service" value="'+k+'"'),p+' service selection');
   assert.ok(form.includes('name="from" value="'+r.full_name.replace(/(?:^|\s)(?:\(직할\)|직할)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim()+'"'),p+' correct local input');
   assert.ok(form.includes('name="to"')&&form.includes('type="submit"'),p+' customer input');
   assert.ok(direct.includes('smart24_explicit_quote_submit'),p+' explicit submit guard');
   assert.ok(section.includes('서비스 대상 지역: '+names.at(-1)),p);
   assert.ok(section.includes('사업장 소재지 또는 기사 상주 주소가 아닙니다.'),p);
   for(const a of expected.slice(0,-1)){const parent='/'+k+'/'+a.path+'/';if(owners[parent])assert.ok(section.includes('href="'+parent+'"'),p+' parent '+parent);}
   const services=[];
   const visit=x=>{if(Array.isArray(x)){x.forEach(visit);return}if(!x||typeof x!=='object')return;if(x['@type']==='Service'&&x.areaServed?.['@type']==='AdministrativeArea')services.push(x);Object.values(x).forEach(visit);};
   for(const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{visit(JSON.parse(m[1]))}catch{}}
   const service=services.find(s=>s.areaServed.name===names.at(-1)&&s.serviceType===(k==='taksong'?'자동차탁송':'대리운전'));
   assert.ok(service,p+' structured area');
   let node=service.areaServed;for(const name of [...names].reverse()){assert.equal(node?.name,name,p);assert.equal(node?.['@type'],'AdministrativeArea',p);assert.ok(!node.address,p);node=node.containedInPlace;}
   assert.ok(!node,p);
   assert.ok(!service.provider?.address,p+' no invented provider address');
   assert.equal(service.provider.identifier.value,'246-25-01480',p+' common business identifier');
   const footer=html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1]||'';
   assert.ok(footer.includes('사업자등록번호: 246-25-01480'),p+' visible business identity');
   assert.ok(footer.includes('서비스 대상 주소(행정구역): '+names.at(-1)),p+' local footer address');
   provinces.add(expected[0].name);checked++;
  }
  // Owner Naver snapshot 2026-11-28: prioritize high-impression, low-CTR canonicals.
  // Confirm the final served HTML, not only the source metadata.
  for(const [p,phrase] of [
   ['/daeri/gangwon/gangreung-si/','강릉대리운전 요금조회·전화예약 | 경포·안목·주문진·심야·장거리'],
   ['/taksong/gangwon/gangreung-si/','강릉탁송 비용조회 | 자동차탁송·강릉역·장거리 차량회수'],
   ['/service/taksong/','서비스센터탁송 비용조회'],
   ['/service/corporate/','전국 법인대리운전']
  ]){
   assert.ok(owners[p],p+' existing sitemap owner');
   const response=await fetch(host+p,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200,p);
   const html=await response.text();
   assert.ok(html.match(/<title>([^<]+)<\/title>/i)?.[1].includes(phrase),p+' final search title');
   assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr'+p+'"'),p+' unchanged canonical');
   assert.ok(!/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html),p+' eligible for indexing');
   assert.ok(/<meta\s+name="description"\s+content="[^"]{20,}"/i.test(html),p+' useful search description');
  }
  assert.equal(provinces.size,17);assert.ok(checked>=2000);
  console.log('NATIONWIDE_SERVICE_AREA_AND_QUOTE_FIRST_HTTP '+JSON.stringify({checked,provinces:provinces.size,invalid:0}));
 }finally{child.kill()}
});
