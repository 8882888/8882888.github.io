import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {regionsFromLegal} from '../scripts/dynamic-url-inventory.mjs';
import owner from '../lib/owner-completed-reviews-20261129.cjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const paths=['owner-rural-sitemap-20261129','owner-dong-sitemap-20261129','owner-numbered-dong-sitemap-20261129'].flatMap(n=>read('data/'+n+'.json').paths);
const regions=regionsFromLegal(),byFull=new Map(regions.map(r=>[r.full_name,r]));
const owners=read('data/sitemap-url-owners.json'),queue=read('data/verified-ride-publication-queue.json');
const routeFor=(r,k)=>'/'+k+'/'+r.path+'/';
const byPath=new Map(regions.flatMap(r=>['daeri','taksong'].map(k=>[routeFor(r,k),{r,k}])));
const latestBatch=read('data/owner-completed-rides-20261204.json');
const additionalBatch=read('data/owner-completed-rides-20261205.json');
const currentBatch=read('data/owner-completed-rides-20261206.json');
const dec08Batch=read('data/owner-completed-rides-20261208.json');
const dec09Batch=read('data/owner-completed-rides-20261209.json');
const dec10Batch=read('data/owner-completed-rides-20261210.json');
const dec12Batch=read('data/owner-completed-rides-20261212.json');
const dec13Batch=read('data/owner-completed-rides-20261213.json');
const dec30Batch=read('data/owner-completed-rides-20261230.json');
const evidence=[...queue.filter(x=>x.ownerExport20261129===true),...latestBatch.records,...additionalBatch.records,...currentBatch.records,...dec08Batch.records,...dec09Batch.records,...dec10Batch.records,...dec12Batch.records,...dec13Batch.records,...dec30Batch.records];
const guide=owner.create({queue,summary:read('data/owner-completed-rides-20261129.json'),latestBatch,additionalBatch,currentBatch,dec08Batch,dec09Batch,dec10Batch,dec12Batch,dec13Batch,dec30Batch,regions:byFull,routeFor,owners,published:[],esc:String});
test('All 335 exact endpoint candidates generate distinct concise source-backed snippets',()=>{
 assert.equal(paths.length,335);assert.equal(new Set(paths).size,335);
 const titles=new Set(),descs=new Set();
 for(const p of paths){
  const {r,k}=byPath.get(p),meta=guide.searchMeta(r,k);
  assert.ok(meta,p);assert.ok([...meta.description].length<=80,p);
  assert.ok(meta.title.startsWith(r.full_name+' '),p);
  assert.ok(!titles.has(meta.title),p);titles.add(meta.title);
  assert.ok(!descs.has(meta.description),p);descs.add(meta.description);
  const exact=evidence.filter(x=>x.service===k&&x.verified===true&&x.status==='completed'&&(x.departure===r.full_name||x.destination===r.full_name));
  const newest=exact.map(x=>x.date).sort().at(-1);
  assert.ok(newest&&meta.description.includes(newest),p+' latest exact endpoint date');
  assert.ok(exact.some(x=>meta.description.includes(x.date)&&meta.description.includes('당시 '+x.fare)),p);
  const isJejuTransport=k==='taksong'&&p.startsWith('/taksong/jeju/');
  const snippetPhone=meta.description.match(/\b(?:1811-4294|1877-5245)\b/)?.[0];
  if(snippetPhone)assert.equal(snippetPhone,isJejuTransport?'1877-5245':'1811-4294',p+' region-specific consultation number');
  if(p==='/taksong/jeju/jeju-si/hwabuki-dong/')assert.equal(snippetPhone,'1877-5245',p+' exact Jeju transport number');
 }
 const paltan=byFull.get('경기도 화성시 만세구 팔탄면');
 const newMeta=guide.searchMeta(paltan,'taksong');
 assert.ok(newMeta.description.includes('2026-12-07')&&newMeta.description.includes('당시 70,000원'),'latest confirmed five-ton completed fare');
 assert.equal(dec08Batch.records.length,11);
 assert.equal(dec08Batch.nonCompleted.records.length,12);
 assert.ok(dec08Batch.nonCompleted.records.every(x=>Object.keys(x).length===1&&['reserved','inquiry'].includes(x.status)));
 const hwado=byFull.get('인천광역시 강화군 화도면');
 const refreshed=guide.searchMeta(hwado,'daeri');
 assert.ok(refreshed.description.includes('2026-12-26')&&refreshed.description.includes('당시 50,000원'));
 assert.equal(guide.searchMeta({full_name:'없는 지역',path:'unknown'},'daeri'),null);
});
test('Source markers classify independently and retain only explicit leading truck weight',()=>{
 const classify=owner.classifySourceMarkers;
 assert.deepEqual(classify('탁/5톤 출발지','도착지'),{service:'taksong',vehicleType:'5톤 화물차'});
 assert.deepEqual(classify('11톤 출발지','톨포 도착지'),{service:'taksong',conditions:['통행료 포함'],vehicleType:'11톤 화물차'});
 assert.deepEqual(classify('탁/25톤 출발지','톨포 도착지'),{service:'taksong',conditions:['통행료 포함'],vehicleType:'25톤 화물차'});
 assert.deepEqual(classify('탁/출발지','도착지'),{service:'taksong'});
 assert.deepEqual(classify('출발지','톨포 도착지'),{service:'taksong',conditions:['통행료 포함']});
 assert.deepEqual(classify('출발지','도착지'),{service:'daeri'});
 const truck=dec09Batch.records.find(x=>x.vehicleType==='1톤 화물차');
 assert.ok(truck);
 assert.ok(guide.list(new URLSearchParams({kind:'taksong',region:truck.departure})).body.includes('1톤 화물차 탁송'));
});
test('Dec 9 source contains only nine unique privacy-clean completed rides',()=>{
 assert.equal(dec09Batch.input,26);assert.equal(dec09Batch.completed,10);assert.equal(dec09Batch.eligible,9);assert.equal(dec09Batch.duplicatePublicSummary,1);
 assert.equal(dec09Batch.excludedNonCompleted,16);assert.equal(dec09Batch.records.filter(x=>x.service==='daeri').length,6);
 assert.equal(dec09Batch.records.filter(x=>x.service==='taksong').length,3);
 assert.deepEqual(Object.keys(dec09Batch.nonCompleted).sort(),['inquiry','publication','reserved']);
 for(const x of dec09Batch.records){
  assert.ok(byFull.has(x.departure)&&byFull.has(x.destination));
  assert.equal(x.status,'completed');assert.equal(x.verified,true);
  assert.ok(Object.keys(x).every(k=>['date','service','departure','destination','fare','status','verified','recordedDistanceKm','conditions','vehicleType'].includes(k)));
  assert.equal(evidence.filter(y=>['date','service','departure','destination','fare'].every(k=>x[k]===y[k])).length,1);
  assert.ok(guide.list(new URLSearchParams({kind:x.service,region:x.departure})).body.includes(x.destination));
 }
});
const dec10Ids=new Set([...dec10Batch.records,...dec12Batch.records,...dec13Batch.records,...dec30Batch.records].map(x=>['date','service','departure','destination','fare'].map(k=>String(x[k]??'')).join('|')));
const truckTitle=x=>dec10Ids.has(['date','service','departure','destination','fare'].map(k=>String(x[k]??'')).join('|'))?x.vehicleType.replace(' 화물차','')+'탁송 후기 | '+x.departure:x.vehicleType+' 탁송';
const examplesRoutes=[['/service/long-distance-daeri/','daeri',false],['/service/long-distance-taksong/','taksong',false],['/taksong/types/','taksong',true]];
const caseId=x=>createHash('sha256').update(['date','service','departure','destination','fare'].map(k=>String(x[k]??'')).join('|')).digest('hex').slice(0,16);
function checkExampleBlock(html,kind,freight){
 const blocks=html.match(/<section id="service-completed-examples">[\s\S]*?<\/section>/g)||[];
 assert.equal(blocks.length,1,'one completed examples block');
 const block=blocks[0];
 const expected=evidence.filter(x=>x.service===kind&&x.status==='completed'&&x.verified===true&&Number.isFinite(x.recordedDistanceKm)&&(freight?Boolean(x.vehicleType):(x.recordedDistanceKm>=100&&x.departure!==x.destination)))
  .sort((a,b)=>b.date.localeCompare(a.date)||caseId(a).localeCompare(caseId(b))).slice(0,freight?4:3);
 assert.equal(expected.length,freight?4:3);
 const list=block.match(/<li>[\s\S]*?<\/li>/g)||[];
 assert.equal(list.length,expected.length);
 expected.forEach((x,i)=>{
  const item=list[i];
  for(const fact of [x.departure,x.destination,x.date,x.fare,x.recordedDistanceKm+'km'])assert.ok(item.includes(fact),fact);
  if(x.vehicleType)assert.ok(item.includes(truckTitle(x)),truckTitle(x));
  assert.equal(item.includes('통행료 포함 표기'),Boolean(x.conditions?.includes('통행료 포함')));
  assert.ok(item.includes('/fare/?'));
  if(!freight){assert.ok(item.includes('반대 방향 현재 예상요금 조회'));const reverse=new URLSearchParams({service:kind,from:x.destination,to:x.departure}).toString();assert.ok(item.includes(reverse)||item.includes(reverse.replaceAll('&','&amp;')));}
 });
 assert.ok(block.includes('당시 요금은 현재 견적이 아닙니다'));
 return expected;
}
test('Completed service examples show the three latest long-distance or four latest explicit freight records and do not duplicate on render',()=>{
 for(const [route,kind,freight] of examplesRoutes){
  const html=guide.serviceExamples('<main></main>',route);
  const expected=checkExampleBlock(html,kind,freight);
  assert.equal(guide.serviceExamples(html,route),html);
  for(const x of expected){
   const detail=guide.detail(caseId(x));
   assert.ok(detail?.body);
   assert.ok(detail.body.includes(x.fare));
   if(x.vehicleType)assert.ok(detail.title.includes(truckTitle(x)),truckTitle(x));
  }
 }
 assert.equal(guide.serviceExamples('<main></main>','/daeri/'),'<main></main>');
 for(const x of dec09Batch.records){
  for(const region of [x.departure,x.destination]){
   const body=guide.list(new URLSearchParams({kind:x.service,region})).body;
   assert.ok(body.includes('/reviews/'+caseId(x)+'/'));
  }
 }
});
test('Inspect every candidate HTML: applied evidence snippets match actual record and preserve indexability',{timeout:360000},async()=>{
 const port=41000+(process.pid%20000),host='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','pipe','pipe']});
 let output='';
 for(const stream of [child.stdout,child.stderr])stream.on('data',x=>{output=(output+String(x)).slice(-5000)});
 try{
  let ready=false;
  for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error('Server exit: '+output);try{if((await fetch(host+'/health',{signal:AbortSignal.timeout(1500)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}
  assert.ok(ready,output);
  for(const [route,kind,freight] of examplesRoutes){
   const response=await fetch(host+route,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200,route);
   const html=await response.text();
   checkExampleBlock(html,kind,freight);
   assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''),route);
  }
  let applied=0;const serviceCounts={daeri:0,taksong:0};
  for(const p of paths){
   const {r,k}=byPath.get(p),expected=guide.searchMeta(r,k),response=await fetch(host+p,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   assert.equal(response.status,200,p);const html=await response.text(),head=html.split('</head>')[0];
   assert.ok(head.includes('rel="canonical" href="https://jeongukdaeri.kr'+p+'"'),p);
   assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''),p);
   assert.ok(!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(head),p);
   const title=head.match(/<title>([^<]*)<\/title>/)?.[1]||'';
   if(title.includes(expected.title)){
    assert.ok(head.includes(expected.description),p+' exact snippet');
    assert.ok(html.includes('id="owner-completed-reviews-20261129"'),p);
    applied++;serviceCounts[k]++;
   }
  }
  assert.ok(applied>0,'at least one generic title improves');
  console.log('OWNER_EVIDENCE_SNIPPET_HTTP '+JSON.stringify({checked:paths.length,applied,preserved:paths.length-applied,...serviceCounts}));
 }finally{child.kill()}
});

test('Dec 13 completed export reconciles and all public endpoints link to exact unique records',()=>{
 assert.equal(dec13Batch.input,46);assert.equal(dec13Batch.completed,17);assert.equal(dec13Batch.excludedNonCompleted,29);assert.equal(dec13Batch.records.length,17);
 assert.equal(dec13Batch.records.filter(x=>x.service==='daeri').length,13);assert.equal(dec13Batch.records.filter(x=>x.service==='taksong').length,4);
 for(const x of dec13Batch.records){assert.ok(byFull.has(x.departure)&&byFull.has(x.destination));assert.equal(x.status,'completed');assert.equal(x.verified,true);assert.equal(evidence.filter(y=>caseId(y)===caseId(x)).length,1);for(const region of [x.departure,x.destination])assert.ok(guide.list(new URLSearchParams({kind:x.service,region})).body.includes('/reviews/'+caseId(x)+'/'));}
});

test('Verified fare intent links use only four exact completed records and are idempotent',()=>{
 const input='<main><h1>요금 조회</h1></main>';
 return import('../lib/verified-fare-intents-20261231.cjs').then(({default:module})=>{
  const html=module.enhance(input,'/fare/');
  assert.equal((html.match(/<li>/g)||[]).length,4);
  for(const x of dec30Batch.records.filter(x=>['068690fd09ae1212','502620d31f5e2f4c','e9d84a0fd81919d1','438fe6f52405bca7'].includes(caseId(x))))assert.ok(html.includes(x.fare)&&html.includes('/reviews/'+caseId(x)+'/')&&html.includes(x.departure)&&html.includes(x.destination));
  assert.ok(html.includes('현재 확정요금')&&html.includes('tel:18114294'));
  assert.equal(module.enhance(html,'/fare/'),html);
  assert.equal(module.enhance(input,'/daeri/'),input);
 });
});

test('Long-distance display excludes ambiguous same-area records but preserves completed record detail',()=>{
 const x=dec30Batch.records.find(x=>x.service==='daeri'&&x.departure===x.destination&&x.recordedDistanceKm>=100);
 assert.ok(x);assert.ok(guide.detail(caseId(x)));
 const html=guide.serviceExamples('<main></main>','/service/long-distance-daeri/');
 assert.ok(!html.includes(caseId(x)));
 assert.ok(html.includes('반대 방향 실제 운행을 뜻하지 않습니다')&&html.includes('tel:18114294'));
});

test('Combined completed review hub exposes all 17 province and service record groups',()=>{
 const html=guide.national(),block=html.match(/<section id="owner-province-completed-directory-20261231">[\s\S]*?<\/section>/)?.[0];
 assert.ok(block);const provinces=regions.filter(r=>!r.full_name.includes(' '));
 assert.equal(provinces.length,17);assert.equal((block.match(/<th scope="row">/g)||[]).length,17);
 for(const r of provinces)for(const kind of ['daeri','taksong']){
  const n=evidence.filter(x=>x.service===kind&&[x.departure,x.destination].some(name=>name===r.full_name||name.startsWith(r.full_name+' '))).length;
  assert(n>0,r.full_name+' '+kind);
  const url='/reviews/?'+new URLSearchParams({owner:'20261129',kind,region:r.full_name}).toString();
  assert.ok(block.includes(url)||block.includes(url.replaceAll('&','&amp;')));
 }
 assert.ok(!guide.national('daeri').includes('owner-province-completed-directory-20261231'));
});

test('Municipal long-distance evidence is source-backed, external to the locality and does not duplicate the five latest records',()=>{
 let count=0;
 for(const r of regions.filter(r=>['시','군','구'].includes(r.level)))for(const kind of ['daeri','taksong']){
  const h=guide.regional(r,kind),match=h.match(/<p class="owner-long-distance-evidence-20261231">[\s\S]*?<\/p>/);
  if(!match)continue;count++;
  const within=name=>name===r.full_name||name.startsWith(r.full_name+' ');
  const found=evidence.find(x=>x.service===kind&&Number.isFinite(x.recordedDistanceKm)&&x.recordedDistanceKm>=100&&Number(x.fare.replace(/[^0-9]/g,''))>=100000&&within(x.departure)!==within(x.destination)&&match[0].includes(caseId(x))&&match[0].includes(x.fare));
  assert.ok(found,r.full_name+' '+kind);assert.ok(match[0].includes('/fare/?')&&match[0].includes('과거 기록은 현재 확정요금이 아닙니다'));
  const body=h.split(match[0])[0];assert.ok(!body.includes(caseId(found)),r.full_name+' duplicate');
 }
 assert.ok(count>0,'at least one relevant municipal record');
});
