'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const {loadPublishedCases}=require('../lib/published-case-feed');
const entries=loadPublishedCases(root),server='http://127.0.0.1:39869';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('historical publication manifest keeps exactly the saved, canonical and verified cases',()=>{
 const published=JSON.parse(fs.readFileSync(path.join(root,'data/published-ride-case-ids.json'),'utf8'));
 assert(entries.length>=26);
 assert.equal(entries.length,published.length,'do not claim unpublished or missing cases');
 assert.equal(new Set(entries.map(x=>x.path)).size,entries.length);
 assert(entries.every(x=>x.path.match(/^\/reviews\/verified\/[0-9a-f]{16}\/$/)));
 assert(entries.every(x=>x.publishedAt&&Date.parse(x.publishedAt)>0));
});
test('archive publication dispatches Cloudtype; full sitemap audit is manual and daily',()=>{
 const archive=fs.readFileSync(path.join(root,'.github/workflows/update-naver-blog.yml'),'utf8');
 const deploy=fs.readFileSync(path.join(root,'.github/workflows/deploy-main.yml'),'utf8');
 const verify=fs.readFileSync(path.join(root,'.github/workflows/verify-live-seo.yml'),'utf8');
 assert.match(archive,/actions: write/);
 assert.match(archive,/if: steps\.publication\.outputs\.changed == 'true'/);
 assert.match(archive,/actions\/workflows\/deploy-main\.yml\/dispatches/);
 assert.match(deploy,/workflow_dispatch:/);
 assert.doesNotMatch(verify,/workflow_run:/,'The full sitemap audit must not fan out after every deploy');
 assert.match(verify,/workflow_dispatch:/);
 assert.match(verify,/schedule:/);
 assert(verify.includes("if: \${{ success() && (github.event_name == 'schedule' || github.event_name == 'workflow_dispatch') }}"));
 assert.match(verify,/run: node scripts\/verify-live-seo-release\.cjs/);
});
test('Node health, published sitemap, RSS and latest actual case agree on the same boot snapshot',async()=>{
 const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:'39869',PUBLIC_HOST:'jeongukdaeri.kr'},stdio:'ignore'});
 try{
  let ready=false;
  for(let i=0;i<70;i++){
   if(child.exitCode!==null)throw Error('Node app stopped unexpectedly');
   try{if((await fetch(server+'/health',{signal:AbortSignal.timeout(900)})).ok){ready=true;break}}catch{}
   await sleep(250);
  }
  assert(ready,'Node startup');
  const health=await(await fetch(server+'/health')).json();
  assert.equal(health.publishedCases.count,entries.length);
  assert.equal(health.publishedCases.latestId,entries[0].id);
  assert.equal(health.publishedCases.latestPublishedAt,entries[0].publishedAt);
  const sitemap=await(await fetch(server+'/sitemap-published.xml')).text();
  const rss=await(await fetch(server+'/rss.xml')).text();
  const index=await(await fetch(server+'/sitemap-all.xml')).text();
  assert(index.includes('https://jeongukdaeri.kr/sitemap-published.xml'));
  for(const x of entries){
   assert(sitemap.includes('<loc>https://jeongukdaeri.kr'+x.path+'</loc>'),x.path+' sitemap');
  }
  for(const x of entries.slice(0,20)){
   assert(rss.includes('<link>https://jeongukdaeri.kr'+x.path+'</link>'),x.path+' rss');
  }
  const latest=entries[0],page=await fetch(server+latest.path);
  assert.equal(page.status,200);
  const html=await page.text();
  assert(html.includes('<link rel="canonical" href="https://jeongukdaeri.kr'+latest.path+'">'));
  assert(!/<meta[^>]*name="robots"[^>]*noindex/i.test(html));
  // Real rendered HTML, including both sides of a recorded route and isolated consultation status.
  const activity=await fetch(server+'/reviews/');
  assert.equal(activity.status,200);
  const reviews=await activity.text();
  assert.match(reviews,/id="owner-activity-20261218"/);
  assert.match(reviews,/완료 14건, 문의 8건, 예약 4건/);
  assert.match(reviews,/김포시 장기동 출발 지역 상담/);
  assert.match(reviews,/서울 관악구 봉천동 출발 지역 상담/);
  assert.match(reviews,/지리산탁송\/#owner-activity-20261218-mountain/);
  for(const [route,needle] of [
   ['/daeri/gyeonggi/gimpo-si/janggi-dong/','15,000원'],
   ['/daeri/incheon/ganghwa-gun/gilsang-myeon/','상담 문의'],
   ['/daeri/seoul/gwanak-gu/bongcheon-dong/','요금 미확정']
  ]){
   const response=await fetch(server+route);assert.equal(response.status,200,route);
   const page=await response.text();assert.ok(page.includes('id="owner-activity-20261218-region"'),route);
   assert.ok(page.slice(page.indexOf('id="owner-activity-20261218-region"')).includes(needle),route);
  }
  for(const [route,fragment,keyword] of [
   ['/taksong/types/','owner-activity-20261218-service','1톤 수동 화물차'],
   ['/business/auction/','owner-activity-20261218-service','동일 조건 2건'],
   ['/service/taksong/','owner-activity-20261218-service','테슬라 서비스센터'],
   ['/지리산탁송/','owner-activity-20261218-mountain','상담 문의 3건']
  ]){
   const response=await fetch(server+route);assert.equal(response.status,200,route);
   const page=await response.text();assert.ok(page.includes('id="'+fragment+'"'),route);
   assert.ok(page.slice(page.indexOf('id="'+fragment+'"')).includes(keyword),route);
  }
 }finally{child.kill()}
});

test('owner review direction counts reconcile and national links use only owned regional routes',()=>{
 // Synthetic test fixtures only: never imported by the production review data.
 const {create}=require('../lib/owner-completed-reviews-20261129.cjs');
 const names=['서울특별시','서울특별시 강남구','서울특별시 강남구 역삼동','서울특별시 강남구 논현동','경기도','경기도 수원시'];
 const regions=new Map(names.map((full_name,i)=>[full_name,{full_name,slug:'fixture-'+i}]));
 const routeFor=(r,kind)=>'/'+kind+'/'+r.slug+'/';
 const owners=Object.fromEntries([0,1,4].map(i=>['/daeri/fixture-'+i+'/',true]));
 const queue=[
  ['2026-11-20',names[2],names[5],'50,000원',25],
  ['2026-11-19',names[5],names[3],'60,000원',30],
  ['2026-11-18',names[2],names[3],'15,000원',0]
 ].map(([date,departure,destination,fare,recordedDistanceKm])=>({date,departure,destination,fare,recordedDistanceKm,service:'daeri',status:'completed',verified:true,ownerExport20261129:true}));
 const view=create({queue,summary:{eligible:3,eligibleDaeri:3,eligibleTaksong:0},regions,routeFor,owners,published:[],esc:String});
 const regional=view.regional(regions.get(names[1]),'daeri');
 assert.match(regional,/지역 외부로 출발 1건 · 외부에서 도착 1건 · 지역 내부 이동 1건/);
 assert.match(regional,/15,000원~60,000원/);
 assert.match(regional,/거리 확인 2건: 25km~30km/);
 const national=view.national('daeri');
 const nav=national.match(/<nav aria-label="최근 완료 기록 출발·도착 지역별 서비스">[\s\S]*?<\/nav>/)?.[0];
 assert(nav,'national discovery must include eligible parent routes');
 assert(nav.includes('href="/daeri/fixture-1/"'));
 assert(nav.includes('href="/daeri/fixture-4/"'));
 assert(!nav.includes('fixture-2/')&&!nav.includes('fixture-3/')&&!nav.includes('fixture-5/'));
 assert.equal((nav.match(/href="\/daeri\/fixture-1\/"/g)||[]).length,1);
 assert.equal(view.regional(regions.get(names[2]),'daeri'),'','unowned pages must not render review evidence');
});

test('specialist pages summarize only their matching completed evidence',()=>{
 // Synthetic fixtures, isolated from all published data.
 const {create}=require('../lib/owner-completed-reviews-20261129.cjs');
 const names=['서울특별시','경기도','부산광역시'];
 const regions=new Map(names.map((full_name,i)=>[full_name,{full_name,slug:'fixture-'+i}]));
 const queue=[];
 const records=[
  ['2026-12-13','daeri',0,1,'200,000원',120,{paymentType:'법인카드'}],
  ['2026-12-13','daeri',1,2,'300,000원',250,{paymentType:'법인카드'}],
  ['2026-12-12','daeri',2,0,'99,000원',50,{}],
  ['2026-12-13','taksong',0,2,'400,000원',310,{vehicleType:'5톤 화물차'}],
  ['2026-12-12','taksong',1,0,'150,000원',80,{vehicleType:'1톤 사다리차'}],
  ['2026-12-12','taksong',2,1,'240,000원',220,{}]
 ].map(([date,service,from,to,fare,recordedDistanceKm,extra])=>({date,service,departure:names[from],destination:names[to],fare,recordedDistanceKm,status:'completed',verified:true,...extra}));
 const dec13Batch={records,eligible:6,eligibleDaeri:3,eligibleTaksong:3,completed:6,duplicatePublicSummary:0,excludedUnresolvedRegion:0,input:6,excludedNonCompleted:0};
 const view=create({queue,summary:{eligible:0,eligibleDaeri:0,eligibleTaksong:0},dec13Batch,regions,routeFor:(r,k)=>'/'+k+'/'+r.slug+'/',owners:{},published:[],esc:String});
 const page='<main></main>';
 for(const route of ['/service/corporate/','/service/long-distance-daeri/']){
  const html=view.serviceExamples(page,route);
  assert.match(html,/해당 조건의 완료 기록 2건/);
  assert.match(html,/200,000원~300,000원/);
  assert.match(html,/120km~250km/);
  assert(!html.includes('99,000원'));
  assert.equal(view.serviceExamples(html,route),html);
 }
 const freight=view.serviceExamples(page,'/taksong/types/');
 assert.match(freight,/150,000원~400,000원/);
 assert.match(freight,/80km~310km/);
 assert(!freight.includes('240,000원'));
 const long=view.serviceExamples(page,'/service/long-distance-taksong/');
 assert.match(long,/240,000원~400,000원/);
 assert(!long.includes('150,000원'));
 assert.equal(view.serviceExamples(page,'/설악산탁송/'),page);
 assert.equal(view.serviceExamples(page,'/지리산탁송/'),page);
 assert.equal(view.serviceExamples(page,'/route-taksong/'),page);
});

require('./owner-activity-20261218.test.cjs');
