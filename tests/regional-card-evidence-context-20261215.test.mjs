import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {regionsFromLegal} from '../scripts/dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const paths=["/daeri/gyeonggi/uijeongbu-si/geumo-dong/","/daeri/gyeongbuk/gyeongsan-si/okgok-dong/","/daeri/gyeonggi/yeoju-si/jeombong-dong/","/taksong/jeonnam/muan-gun/ilro-eup/","/taksong/gyeonggi/gimpo-si/haseong-myeon/","/taksong/gyeonggi/yangju-si/jangheung-myeon/","/taksong/gyeonggi/uijeongbu-si/yonghyeon-dong/","/taksong/gyeongnam/gimhae-si/hwamok-dong/","/taksong/gangwon/jeongseon-gun/nam-myeon/","/taksong/jeonnam/haenam-gun/hwawon-myeon/","/taksong/chungnam/dangjin-si/sucheong-dong/","/taksong/gyeongnam/changnyeong-gun/changnyeong-eup/","/daeri/gyeonggi/bucheon-si/sosa-gu/simgokbon-dong/","/daeri/gyeonggi/paju-si/adong-dong/","/daeri/gyeongbuk/gumi-si/hwangsang-dong/","/daeri/gyeonggi/goyang-si/ilsanseo-gu/deoki-dong/"];
const owners=read('data/sitemap-url-owners.json');
const regions=regionsFromLegal(), byPath=new Map(regions.map(r=>[r.path,r]));
const source=[...read('data/owner-completed-rides-20261213.json').records,...read('data/owner-completed-rides-20261210.json').records];
test('Existing owned exact locality pages retain image identity and show factual card context',{timeout:360000},async()=>{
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
  for(const p of paths){
   assert.ok(owners[p],p);
   const kind=p.split('/')[1],region=byPath.get(p.split('/').slice(2,-1).join('/'));
   assert.ok(region,p);
   assert.ok(source.some(x=>x.service===kind&&x.status==='completed'&&x.verified===true&&[x.departure,x.destination].includes(region.full_name)),p);
   const response=await fetch(host+p,{signal:AbortSignal.timeout(20000)});assert.equal(response.status,200,p);
   const html=await response.text(),head=html.split('</head>')[0];
   assert.ok(head.includes('rel="canonical" href="https://jeongukdaeri.kr'+p+'"'),p);
   assert.ok(!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(head),p);
   const fig=html.match(/<figure class="regional-responsive-card"[\s\S]*?<\/figure>/)?.[0];assert.ok(fig,p);
   assert.ok(/loading="(?:eager|lazy)"/.test(fig),p); // Preserve existing mobile image scheduling; do not prioritize nonpriority artwork over calls.
   assert.ok(fig.includes('regional-card-evidence-context')&&fig.includes('실제 운행사진 아님')&&fig.includes(region.full_name)&&fig.includes('접수 기록일')&&fig.includes('당시 '),p);
   assert.ok(fig.includes('href="#owner-completed-reviews-20261129"')&&html.includes('id="owner-completed-reviews-20261129"'),p);
   const img=fig.match(/<img src="([^"]+)"/)?.[1];assert.ok(img,p);
   assert.ok(head.includes('content="https://jeongukdaeri.kr'+img+'"'),p);
   const image=await fetch(host+img,{method:'HEAD',signal:AbortSignal.timeout(20000)});assert.equal(image.status,200,p);assert.match(image.headers.get('content-type'),/image\/png/);
  }
  const control=await fetch(host+'/daeri/gangwon/jeongseon-gun/sabuk-eup/');assert.equal(control.status,200);
  const c=await control.text();assert.ok(!c.includes('class="regional-card-evidence-context"'));assert.ok(c.includes('강원랜드 주변'));
  console.log('REGIONAL_CARD_EVIDENCE_PILOT '+JSON.stringify({pages:paths.length,naverExposure:null}));
 }finally{child.kill()}
});
