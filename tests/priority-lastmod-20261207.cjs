'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'..'),entries=require('../data/verified-priority-lastmod.json').entries,owners=require('../data/sitemap-url-owners.json');
const port=39875,base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','inherit']});
(async()=>{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready);
 const res=await fetch(base+'/sitemap-priority.xml');assert.equal(res.status,200);
 const xml=await res.text(),rows=[...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)];
 assert.equal(Object.keys(entries).length,20);
 const seen=new Set();for(const [,loc,tail] of rows){const p=decodeURIComponent(new URL(loc).pathname);assert.ok(!seen.has(p),p);seen.add(p);assert.equal(owners[p],'/sitemap-priority.xml',p);
 const stamp=[...tail.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)];if(entries[p]){assert.equal(stamp.length,1,p);assert.equal(stamp[0][1],entries[p].date,p)}else assert.equal(stamp.length,0,p);
 }
 for(const p of Object.keys(entries))assert.ok(seen.has(p),p);
 const again=await fetch(base+'/sitemap-priority.xml');assert.equal(await again.text(),xml);
 console.log('PASS verified lastmod on 20 existing priority URLs; unknown dates omitted, unique ownership preserved');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
