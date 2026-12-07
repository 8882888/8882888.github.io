'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'..'),port=39877,base='http://127.0.0.1:'+port,owners=require('../data/sitemap-url-owners.json');
const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','inherit']});
(async()=>{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready);
 for(const kind of ['daeri','taksong']){
  const canonical='/'+kind+'/gangwon/gangreung-si/';
  assert.equal(owners[canonical],'/sitemap-priority.xml');
  for(const suffix of ['', '/', '/index.html']){
   const legacy='/'+kind+'/gangwon/gangneung-si'+suffix;
   assert.equal(owners[legacy],undefined);
   for(const query of ['', '?utm_source=naver']){
    const res=await fetch(base+legacy+query,{redirect:'manual'});
    assert.equal(res.status,301,legacy);assert.equal(res.headers.get('location'),canonical+query,legacy);
   }
  }
  const res=await fetch(base+canonical,{redirect:'manual'});assert.equal(res.status,200);
  const html=await res.text();assert.ok(html.includes('rel="canonical" href="https://jeongukdaeri.kr'+canonical+'"'));
  const robots=html.match(/<meta name="robots" content="([^"]+)"/)?.[1]||'';
  assert.ok(robots.includes('index')&&!robots.includes('noindex'));
  assert.ok(html.includes('href="tel:18114294"'));
  console.log('GANGNEUNG_CANONICAL_PASS',kind,'6 legacy variants, one canonical 200');
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
