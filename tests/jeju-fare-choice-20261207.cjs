'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const port=39878,base='http://127.0.0.1:'+port,root=path.resolve(__dirname,'..');
const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','inherit']});
(async()=>{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready);
 for(const [p,expected] of [['/taksong/jeju/',true],['/taksong/jeju/jeju-si/',true],['/taksong/jeju/seogwipo-si/',true],['/daeri/jeju/jeju-si/',false],['/taksong/gangwon/gangreung-si/',false]]){
  const res=await fetch(base+p);assert.equal(res.status,200,p);const h=await res.text();
  const matches=[...h.matchAll(/<aside id="jeju-fare-choice-20261207"[\s\S]*?<\/aside>/g)];
  assert.equal(matches.length,expected?1:0,p);
  if(expected){assert.ok(matches[0][0].includes('href="/fare/jeju/"'));assert.ok(matches[0][0].includes('href="tel:18775245"'));assert.ok(matches[0].index<h.indexOf('id="regional-direct-route-quote-20261107"'))}
  assert.ok(h.includes('id="regional-direct-route-quote-20261107" action="/fare/"'),p);
  console.log('JEJU_FARE_CHOICE_PASS',p,expected);
 }
 const fare=await fetch(base+'/fare/jeju/');assert.equal(fare.status,200);const html=await fare.text();assert.ok(html.includes('id="jeju-form"'));assert.ok(html.includes('href="tel:18775245"'));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
