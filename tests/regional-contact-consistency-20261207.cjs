'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const port=39876,base='http://127.0.0.1:'+port,root=path.resolve(__dirname,'..');
const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','inherit']});
(async()=>{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready);
 for(const [p,digits] of [['/taksong/jeju/jeju-si/','18775245'],['/taksong/jeju/seogwipo-si/','18775245'],['/daeri/jeju/jeju-si/','18114294'],['/taksong/gangwon/gangreung-si/','18114294']]){
  const res=await fetch(base+p);assert.equal(res.status,200,p);const html=await res.text();
  for(const [name,part] of [['header',html.match(/<div id="regional-header-consult-20261203"[\s\S]*?<\/div>/)?.[0]],['fixed mobile',html.match(/<nav class="regional-mobile-consult"[\s\S]*?<\/nav>/)?.[0]],['footer',html.match(/<footer>[\s\S]*?<\/footer>/)?.[0]],['dual fare',html.match(/<section id="regional-dual-fare-20261128"[\s\S]*?<\/section>/)?.[0]]]){
   assert.ok(part,p+' '+name);assert.ok(part.includes('href="tel:'+digits+'"'),p+' '+name);
  }
  console.log('REGIONAL_CONTACT_PASS',p,'header, fixed mobile, footer, dual fare');
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
