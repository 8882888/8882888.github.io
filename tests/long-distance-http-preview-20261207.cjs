'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const port=39873,base='http://127.0.0.1:'+port,root=path.resolve(__dirname,'..');
const cards=require('../lib/keyword-card-expansion');
const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','inherit']});
(async()=>{
 let ready=false;
 for(let i=0;i<60;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready,'local server must start');
 let passed=0;
 for(const kind of ['daeri','taksong']){
  const topic=cards.topics.find(t=>t.slug==='long-'+kind),target='/service/long-distance-'+kind+'/';
  for(const query of topic.terms){
   const res=await fetch(base+'/api/region-card-preview?'+new URLSearchParams({q:query,service:kind}),{signal:AbortSignal.timeout(10000)});
   assert.equal(res.status,200,query);assert.match(res.headers.get('x-robots-tag')||'',/noindex/i);
   const data=await res.json();assert.equal(data.status,'matched',query);
   assert.equal(data.cards.length,1,query);
   const card=data.cards[0];assert.equal(card.kind,kind,query);assert.equal(card.url,target,query);
   assert.equal(card.displayKeyword,query+' · 요금조회·예약 안내',query);
   assert.equal(card.phone,'1811-4294',query);
   passed++;console.log('LONG_DISTANCE_API_PASS',query,target);
  }
 }
 const allTerms=cards.topics.filter(t=>t.slug==='long-daeri'||t.slug==='long-taksong').flatMap(t=>t.terms);
 assert.equal(new Set(allTerms).size,allTerms.length,'Long-distance search terms must be unique');
 assert.equal(passed,allTerms.length,'Every registered long-distance term must be verified over HTTP');
 assert.ok(passed>=40,'Preserve the original 32 intents and the 8 added cost/quote intents');
 console.log('PASS '+passed+' long distance HTTP preview intents; local server only');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
