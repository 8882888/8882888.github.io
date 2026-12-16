'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const net=require('node:net'),root=path.resolve(__dirname,'..'),owners=require('../data/sitemap-url-owners.json');
let child;
(async()=>{
 const port=await new Promise((resolve,reject)=>{const server=net.createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const n=server.address().port;server.close(()=>resolve(n))})});
 const base='http://127.0.0.1:'+port;
 child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','inherit']});
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready);
 const get=async p=>{const r=await fetch(base+p,{redirect:'manual'});assert.equal(r.status,200,p);return r.text()};
 const h=await get('/special/24-hour-service/');
 assert.ok(!/href="\/(?:special\/nationwide-daeri|service\/daeri)\/"/.test(h));
 assert.ok((h.match(/href="\/daeri\/"/g)||[]).length>=5);
 assert.ok(h.includes('href="tel:18114294"'));assert.ok(h.includes('href="/fare/?service=taksong"'));
 const d=await get('/daeri/');const section=d.match(/<section aria-label="전국대리운전 빠른 안내"[\s\S]*?<\/section>/)?.[0];
 assert.ok(section);assert.ok(section.includes('href="/service/long-distance-daeri/"'));assert.ok(!section.includes('href="/service/daeri/"'));
 for(const p of ['/daeri/','/service/long-distance-daeri/']){
  assert.equal(owners[p],'/sitemap-priority.xml');
  const html=await get(p);assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr'+p+'"'));assert.ok(html.includes('href="tel:18114294"'));
  assert.ok(!/<meta name="robots" content="[^"]*noindex/.test(html));
 }
 console.log('PASS direct canonical links from 24h transfer and national daeri; both target pages 200 and index eligible');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child?.kill());
