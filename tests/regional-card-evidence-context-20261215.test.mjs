import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {regionsFromLegal} from '../scripts/dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const paths=["/daeri/gyeonggi/uijeongbu-si/geumo-dong/","/daeri/gyeongbuk/gyeongsan-si/okgok-dong/","/daeri/gyeonggi/yeoju-si/jeombong-dong/","/taksong/jeonnam/muan-gun/ilro-eup/","/taksong/gyeonggi/gimpo-si/haseong-myeon/","/taksong/gyeonggi/yangju-si/jangheung-myeon/","/taksong/gyeonggi/uijeongbu-si/yonghyeon-dong/","/taksong/gyeongnam/gimhae-si/hwamok-dong/","/taksong/gangwon/jeongseon-gun/nam-myeon/","/taksong/jeonnam/haenam-gun/hwawon-myeon/","/taksong/chungnam/dangjin-si/sucheong-dong/","/taksong/gyeongnam/changnyeong-gun/changnyeong-eup/","/daeri/gyeonggi/bucheon-si/sosa-gu/simgokbon-dong/","/daeri/gyeonggi/paju-si/adong-dong/","/daeri/gyeongbuk/gumi-si/hwangsang-dong/","/daeri/gyeonggi/goyang-si/ilsanseo-gu/deoki-dong/","/daeri/gyeonggi/yeoncheon-gun/baekhak-myeon/","/daeri/gwangju/seo-gu/mareuk-dong/","/daeri/gwangju/nam-gu/bangrim-dong/","/daeri/gyeonggi/pyeongtaek-si/ichung-dong/","/daeri/chungnam/gongju-si/useong-myeon/","/taksong/gyeonggi/bucheon-si/ojeong-gu/gogang-dong/","/daeri/gyeonggi/hwaseong-si/byeongjeom-gu/jinan-dong/","/taksong/gyeonggi/pyeongtaek-si/seojeong-dong/","/taksong/incheon/ganghwa-gun/hajeom-myeon/","/taksong/seoul/jongro-gu/sinmunro1ga/","/taksong/gyeonggi/yangju-si/gwangjeok-myeon/","/taksong/seoul/yongsan-gu/galwol-dong/","/daeri/gyeonggi/osan-si/segyo-dong/","/daeri/gyeonggi/bucheon-si/ojeong-gu/gogang-dong/","/daeri/chungnam/seosan-si/unsan-myeon/","/taksong/gyeonggi/uijeongbu-si/sangok-dong/","/daeri/gyeonggi/hwaseong-si/dongtan-gu/cheonggye-dong/","/daeri/gyeonggi/seongnam-si/sujeong-gu/sujin-dong/","/daeri/gyeonggi/siheung-si/baegot-dong/","/daeri/gyeonggi/suwon-si/gwonseon-gu/gwonseon-dong/","/daeri/incheon/seohae-gu/geomam-dong/","/daeri/jeonnam/naju-si/daeho-dong/","/taksong/gangwon/chuncheon-si/onui-dong/","/taksong/gangwon/wonju-si/hakseong-dong/","/taksong/gyeongbuk/uljin-gun/uljin-eup/","/taksong/gyeongbuk/yeongdeok-gun/yeonghae-myeon/","/taksong/gyeonggi/ansan-si/sangrok-gu/sa-dong/","/taksong/gyeonggi/anyang-si/dongan-gu/bisan-dong/","/taksong/gyeonggi/paju-si/geumchon-dong/","/taksong/gyeonggi/paju-si/sangjiseok-dong/","/taksong/gyeonggi/siheung-si/mokgam-dong/","/taksong/gyeongnam/jinju-si/sinan-dong/","/taksong/jeonbuk/wanju-gun/bongdong-eup/","/taksong/jeonnam/hwasun-gun/hwasun-eup/","/daeri/chungbuk/chungju-si/hoam-dong/","/daeri/gyeonggi/yongin-si/suji-gu/jukjeon-dong/","/daeri/incheon/seohae-gu/sinhyeon-dong/","/taksong/busan/gijang-gun/gijang-eup/","/taksong/gyeonggi/ansan-si/sangrok-gu/i-dong/","/taksong/gyeonggi/bucheon-si/ojeong-gu/samjeong-dong/","/taksong/gyeonggi/gimpo-si/gochon-eup/","/taksong/gyeonggi/namyangju-si/pyeongnae-dong/","/taksong/gyeonggi/siheung-si/baegot-dong/","/taksong/gyeongnam/milyang-si/sangnam-myeon/","/taksong/seoul/mapo-gu/sangsu-dong/","/taksong/seoul/songpa-gu/samjeon-dong/"];
const owners=read('data/sitemap-url-owners.json');
const regions=regionsFromLegal(), byPath=new Map(regions.map(r=>[r.path,r]));
const source=[...read('data/owner-completed-rides-20261213.json').records,...read('data/owner-completed-rides-20261210.json').records,...read('data/owner-completed-rides-20261212.json').records,...read('data/owner-completed-rides-20261209.json').records,...read('data/owner-completed-rides-20261204.json').records,...read('data/owner-completed-rides-20261205.json').records];
test('Existing owned exact locality pages retain image identity and show factual card context',{timeout:540000},async()=>{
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
   assert.equal((head.match(/<meta property="og:site_name" content="전국대리운전">/g)||[]).length,1,p);
   assert.equal((head.match(/<meta name="application-name" content="전국대리운전">/g)||[]).length,1,p);
   const schema=[];
   for(const m of html.matchAll(/<script\b(?=[^>]*\btype=["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi)){
    const walk=x=>{if(Array.isArray(x)){x.forEach(walk);return}if(!x||typeof x!=='object')return;schema.push(x);if(x['@graph'])walk(x['@graph']);};
    walk(JSON.parse(m[1]));
   }
   const canonical='https://jeongukdaeri.kr'+p;
   assert.ok(schema.some(x=>[x['@type']].flat().includes('WebPage')&&(x.url===canonical||x['@id']===canonical)&&x.isPartOf?.['@id']==='https://jeongukdaeri.kr/#website'),p+' Korean site association missing');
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
