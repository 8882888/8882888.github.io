import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
import {regionsFromLegal} from '../scripts/dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
test('All 394 exact completed dong region-service pairs have one existing sitemap owner; 246 additions are evidence-backed',()=>{
 const regions=regionsFromLegal(),byFull=new Map(regions.map(r=>[r.full_name,r]));
 const queue=read('data/verified-ride-publication-queue.json');
 const owners=read('data/sitemap-url-owners.json');
 const {paths}=read('data/owner-dong-sitemap-20261129.json');
 const exact=new Set();
 for(const x of queue.filter(x=>x.ownerExport20261129&&x.verified===true&&x.status==='completed'&&['daeri','taksong'].includes(x.service))){
  for(const endpoint of [x.departure,x.destination]){
   const r=byFull.get(endpoint);
   assert.ok(r);
   if(r.level==='동'&&r.name.endsWith('동'))exact.add('/'+x.service+'/'+r.path+'/');
  }
 }
 assert.equal(exact.size,394);
 assert.equal(paths.length,246);assert.equal(new Set(paths).size,246);
 for(const p of paths){assert.ok(exact.has(p),p);assert.equal(owners[p],'/sitemap-locality-evidence.xml');}
 for(const p of exact)assert.ok(owners[p],p);
 assert.equal(paths.filter(p=>p.startsWith('/daeri/')).length,141);
 assert.equal(paths.filter(p=>p.startsWith('/taksong/')).length,105);
 console.log('OWNER_DONG_SITEMAP '+JSON.stringify({exact:exact.size,added:paths.length,daeri:141,taksong:105}));
});

test('All 246 additions are discoverable in the actual evidence sitemap and serve indexable canonical HTML with completed records',{timeout:360000},async()=>{
 const {paths}=read('data/owner-dong-sitemap-20261129.json');
 // Allocate an OS-selected free port instead of competing with another test's fixed port.
 const probe=net.createServer();
 const port=await new Promise((resolve,reject)=>{
  probe.once('error',reject);
  probe.listen(0,'0.0.0.0',()=>{const p=probe.address().port;probe.close(err=>err?reject(err):resolve(p));});
 });
 const host='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','pipe','pipe']});
 let output='';
 for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{output=(output+String(data)).slice(-5000);});
 try{
  let ready=false;
  for(let i=0;i<120;i++){
   if(child.exitCode!==null)throw Error('Local audit server exited: '+child.exitCode+'\n'+output);
   // Do not accidentally accept another server's health response.
   if(output.includes('Dynamic website listening on '+port)){
    try{if((await fetch(host+'/health',{signal:AbortSignal.timeout(1500)})).ok){ready=true;break;}}catch{}
   }
   await new Promise(r=>setTimeout(r,250));
  }
  assert.ok(ready,'source server readiness: '+output);
  const xmlResponse=await fetch(host+'/sitemap-locality-evidence.xml',{signal:AbortSignal.timeout(20000)});
  assert.equal(xmlResponse.status,200);
  const xml=await xmlResponse.text();
  const locations=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
  assert.equal(locations.length,new Set(locations).size,'duplicate sitemap locations');
  let checked=0;
  for(const p of paths){
   const url='https://jeongukdaeri.kr'+p;
   assert.ok(locations.includes(url),p+' absent from rendered sitemap');
   const response=await fetch(host+p,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200,p+' status');
   assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''),p+' robots header');
   const html=await response.text();
   const head=html.split('</head>')[0];
   assert.ok(head.includes('rel="canonical" href="'+url+'"'),p+' canonical');
   assert.ok(!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(head),p+' noindex meta');
   assert.ok(html.includes('id="owner-completed-reviews-20261129"'),p+' exact completed ride section');
   assert.ok(html.includes('href="/fare/?'),p+' fare link');
   checked++;
  }
  console.log('OWNER_DONG_HTTP_AUDIT '+JSON.stringify({checked,expected:paths.length,missing:0,invalid:0}));
 }finally{child.kill();}
});
