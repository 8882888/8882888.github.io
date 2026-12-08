'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const owners=require('../data/sitemap-url-owners.json');
const port=39876,base='http://127.0.0.1:'+port;
test('Only standalone Sejong internal grouping redirects; 42 registered localities retain canonical indexability',async()=>{
 const child=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',c=>{stderr=(stderr+c.toString()).slice(-12000)});
 try{
  let ready=false;
  for(let i=0;i<100;i++){if(child.exitCode!==null)throw Error('server exited '+child.exitCode+'\n'+stderr);try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250));}
  assert(ready,stderr);
  const routes=Object.keys(owners).filter(p=>/^\/(?:daeri|taksong)\/sejong\/jikhal\/[^/]+\/$/.test(p));
  assert.equal(routes.length,42);
  for(const kind of ['daeri','taksong']){
   const hub='/'+kind+'/sejong/',group=hub+'jikhal/';
   assert(!owners[group]);assert(owners[hub]);
   for(const suffix of ['', '?ref=regression']){
    for(const variant of [group,group.slice(0,-1)]){
     const r=await fetch(base+variant+suffix,{redirect:'manual',signal:AbortSignal.timeout(30000)});
     assert.equal(r.status,301,variant);assert.equal(r.headers.get('location'),hub+suffix);
    }
   }
   const h=await fetch(base+hub,{redirect:'manual',signal:AbortSignal.timeout(30000)});
   assert.equal(h.status,200);await h.text();
   const sm=await fetch(base+'/sitemap-'+kind+'.xml',{signal:AbortSignal.timeout(30000)});
   assert.equal(sm.status,200);const xml=await sm.text();assert(!xml.includes('<loc>https://jeongukdaeri.kr'+group+'</loc>'));
   for(const route of routes.filter(p=>p.startsWith('/'+kind+'/'))){
    assert(xml.includes('<loc>https://jeongukdaeri.kr'+route+'</loc>'),route);
    const r=await fetch(base+route,{redirect:'manual',signal:AbortSignal.timeout(30000)});
    assert.equal(r.status,200,route);assert(!/noindex/i.test(r.headers.get('x-robots-tag')||''),route);
    const html=await r.text();assert(html.includes('<link rel="canonical" href="https://jeongukdaeri.kr'+route+'">'),route);
    assert(!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html),route);
   }
  }
 }finally{child.kill();}
});
