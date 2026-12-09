'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
test('all 17 provinces and all 2900 original region-service guides are included in a national source audit',()=>{
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const national=read('ai-index-nationwide-coverage.json');
 const base=read('ai-index-quality-review.json');
 assert.equal(national.officialProvinceCount,17);
 assert.equal(national.provinceBreakdown.length,17);
 assert.equal(new Set(national.provinceBreakdown.map(x=>x.province)).size,17);
 assert.equal(national.sourceFiles,33);
 assert.equal(national.totals.reviewed,2900);
 assert.deepEqual(national.totals,base.totals);
 assert.equal(national.records.length,2900,'Never silently lose source records');
 assert.equal(national.nationalReviewQueueCount,national.totals.needsReview);
 assert.equal(national.balancedQueue.length,national.totals.needsReview,
  'Do not truncate the nationwide backlog to 100 keyword targets');
 assert.equal(national.records.filter(x=>x.issues.length).length,national.totals.needsReview);
 assert.equal(national.records.filter(x=>!x.issues.length).length,national.totals.fullyPassing);
 assert.equal(national.provinceBreakdown.reduce((sum,x)=>sum+x.total,0)
  +national.missingProvinceCount,2900,'Account for all regions, even invalid province names');
 const pairs=new Set(national.records.map(x=>x.kind+'|'+x.region));
 assert.equal(pairs.size,2900,'Service and locality identity must stay unique');
 const fullKey=x=>x.source+'|'+x.position+'|'+x.kind+'|'+x.keyword;
 const reviewKeys=new Set(national.records.filter(x=>x.issues.length).map(fullKey));
 assert.equal(new Set(national.balancedQueue.map(fullKey)).size,national.totals.needsReview);
 assert(national.balancedQueue.every(x=>reviewKeys.has(fullKey(x))),
  'No invented review candidate may enter a source-derived queue');
 for(const item of national.records){
  assert(['daeri','taksong'].includes(item.kind));
  assert(item.source.startsWith('data/naver-regional-focus-'));
  assert.equal(item.naverIndexed,null);
  assert(!Object.hasOwn(item,'privateAddress'));
  assert(!Object.hasOwn(item,'customer'));
  assert(!Object.hasOwn(item,'rideDate'));
 }
 for(const province of national.provinceBreakdown){
  assert.deepEqual(Object.keys(province.services).sort(),['daeri','taksong']);
  assert.equal(province.total,province.services.daeri.total+province.services.taksong.total);
  assert.equal(province.passing+province.review,province.total);
 }
 // In the first round, each available province/service can appear at most once.
 const occupied=national.provinceBreakdown.flatMap(x=>['daeri','taksong'].filter(k=>x.services[k].review)
  .map(kind=>x.province+'|'+kind));
 const first=national.balancedQueue.slice(0,occupied.length)
  .map(x=>x.province+'|'+x.kind);
 assert.equal(new Set(first).size,occupied.length);
 assert.deepEqual([...first].sort(),[...occupied].sort());
 for(const field of ['naverRealIndexed','naverRealImpressions','naverRealClicks','naverRealCtr'])
  assert.equal(national[field],null,'Do not substitute editorial counts for official Naver measurements');
 // Sitemap ownership is a source-only crosswalk, not an index measurement.
 const owners=read('data/sitemap-url-owners.json');
 const q=national.sitemapOwnedQueue,summary=national.sitemapOwnedReview;
 assert.equal(summary.pending,national.totals.needsReview);
 assert.equal(summary.withSitemapOwner,q.length);
 assert.equal(summary.withSitemapOwner+summary.withoutSitemapOwner,summary.pending);
 assert.equal(summary.naverIndexed,null);
 assert.equal(summary.byService.daeri+summary.byService.taksong,q.length);
 assert.equal(new Set(q.map(x=>x.route)).size,q.length);
 assert.ok(q.length>0,'Existing sitemap pages must be represented in review backlog');
 const pendingByKey=new Map(national.records.filter(x=>x.issues.length).map(x=>[x.kind+'|'+x.region,x]));
 for(const item of q){
  assert.equal(item.sitemapOwner,owners[item.route]);
  assert.ok(item.route.startsWith('/'+item.kind+'/'));
  assert.ok(pendingByKey.has(item.kind+'|'+item.region));
  assert.equal(item.naverIndexed,null);
  assert(!Object.hasOwn(item,'customer'));
 }
 assert.equal(summary.prioritySitemap,q.filter(x=>x.sitemapOwner==='/sitemap-priority.xml').length);
 assert.equal(summary.withPublicLocationReference,q.filter(x=>x.publicLocationCandidates.length).length);
 assert(q.slice(0,summary.prioritySitemap).every(x=>x.sitemapOwner==='/sitemap-priority.xml'));
 const csv=fs.readFileSync(path.join(root,'ai-index-nationwide-queue.csv'),'utf8');
 assert(csv.startsWith('province,kind,region,keyword,'));
 assert.equal(csv.trimEnd().split('\n').length,national.totals.needsReview+1);
 const markdown=fs.readFileSync(path.join(root,'ai-index-nationwide-coverage.md'),'utf8');
 assert(markdown.includes('17개 시·도'));
 assert(national.provinceBreakdown.every(x=>markdown.includes(x.province)));
});

test('five Gwangju source updates retain ownership and pass the national editorial rubric',()=>{
 const oldRows=read('data/locality-remediation-baseline-dec09-gwangju-five.json');
 const locations=read('data/locality-source-evidence-20261127.json');
 const owners=read('data/sitemap-url-owners.json');
 const routes={2632:'/daeri/gwangju/buk-gu/ochi-dong/',2633:'/daeri/gwangju/gwangsan-gu/sansu-dong/',2634:'/daeri/gwangju/nam-gu/seo-dong/',1835:'/daeri/gwangju/nam-gu/sa-dong/',1836:'/daeri/gwangju/dong-gu/jang-dong/'};
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(oldRows.length,5);
 for(const old of oldRows){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 대리운전 | '+current.topic);
  const ref=locations[current.region];
  for(const place of [...(ref.parking||[]),...(ref.bus?[ref.bus]:[])])assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[routes[old.id]]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});

test('six Gwangju and Gyeongbuk owned service guides retain source identity and pass editorial review',()=>{
 const oldRows=read('data/locality-remediation-baseline-dec09-gwangju-gyeongbuk-six.json');
 const locations=read('data/locality-source-evidence-20261127.json');
 const owners=read('data/sitemap-url-owners.json');
 const routes={2431:'/daeri/gwangju/gwangsan-gu/jangdeok-dong/',2432:'/daeri/gwangju/nam-gu/juwol-dong/',2433:'/daeri/gwangju/dong-gu/geum-dong/',2036:'/daeri/gwangju/nam-gu/gu-dong/',2486:'/daeri/gyeongbuk/chilgok-gun/seokjeok-eup/',2488:'/daeri/gyeongbuk/gyeongju-si/geoncheon-eup/'};
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(oldRows.length,6);
 for(const old of oldRows){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 대리운전 | '+current.topic);
  const ref=locations[current.region];
  for(const place of [...(ref.parking||[]),...(ref.bus?[ref.bus]:[])])assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[routes[old.id]]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});

test('six existing vehicle transport guides retain identity and pass nationwide editorial audit',()=>{
 const originals=read('data/locality-remediation-baseline-dec09-six-taksong.json');
 const loc=read('data/locality-source-evidence-20261127.json'),owners=read('data/sitemap-url-owners.json');
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(originals.length,6);
 for(const old of originals){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 차량탁송 | '+current.topic);
  const ref=loc[current.region];
  for(const place of [...(ref.parking||[]),...(ref.bus?[ref.bus]:[])])assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[old.route]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});

test('seven existing Gyeonggi and Gyeongbuk evening guides retain identity and pass nationwide editorial audit',()=>{
 const originals=read('data/locality-remediation-baseline-dec09-seven-evening-guides.json'),loc=read('data/locality-source-evidence-20261127.json'),owners=read('data/sitemap-url-owners.json');
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(originals.length,7);
 for(const old of originals){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 대리운전 | '+current.topic);
  const ref=loc[current.region];
  for(const place of [...(ref.parking||[]),...(ref.bus?[ref.bus]:[])])assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[old.route]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});

test('seven Gyeonggi corporate and golf guides retain identity and pass editorial review',()=>{
 const originals=read('data/locality-remediation-baseline-dec09-gyeonggi-corporate-golf.json'),loc=read('data/locality-source-evidence-20261127.json'),refs=read('data/sitemap-owned-location-references.json'),owners=read('data/sitemap-url-owners.json');
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(originals.length,7);
 for(const old of originals){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 대리운전 | '+current.topic);
  const ref=loc[current.region],places=ref?[...(ref.parking||[]),...(ref.bus?[ref.bus]:[])]:[refs[current.kind+'|'+current.region]];
  for(const place of places)assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[old.route]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});

test('eight Hwaseong evening and business booking guides retain identity and pass editorial review',()=>{
 const originals=read('data/locality-remediation-baseline-dec09-eight-hwaseong-guides.json'),loc=read('data/locality-source-evidence-20261127.json'),owners=read('data/sitemap-url-owners.json');
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(originals.length,8);
 for(const old of originals){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 대리운전 | '+current.topic);
  const ref=loc[current.region];
  for(const place of [...(ref.parking||[]),...(ref.bus?[ref.bus]:[])])assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[old.route]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});

test('eight Namyangju Osan Paju Seongnam booking guides retain identity and pass editorial review',()=>{
 const originals=read('data/locality-remediation-baseline-dec09-eight-namyangju-osan-paju-seongnam.json'),loc=read('data/locality-source-evidence-20261127.json'),owners=read('data/sitemap-url-owners.json');
 execFileSync(process.execPath,['scripts/ai-index-quality-triage.mjs'],{cwd:root,timeout:45000,stdio:'pipe'});
 const report=read('ai-index-nationwide-coverage.json');
 assert.equal(originals.length,8);
 for(const old of originals){
  const current=read(old.source).priority.find(x=>x.id===old.id);
  assert(current);
  for(const f of ['id','region','kind','keyword','related'])assert.equal(current[f],old[f]);
  for(const f of ['topic','pickup','handover'])assert.notEqual(current[f],old[f]);
  assert.equal(current.bookingBody.pickup,current.pickup);
  assert.equal(current.bookingBody.handover,current.handover);
  assert.equal(current.bookingBody.topic,current.region+' 대리운전 | '+current.topic);
  const ref=loc[current.region];
  for(const place of [...(ref.parking||[]),...(ref.bus?[ref.bus]:[])])assert.ok(current.pickup.includes(place.name),place.name);
  assert.ok(owners[old.route]);
  const evaluated=report.records.find(x=>x.id===old.id&&x.kind===old.kind&&x.region===old.region);
  assert(evaluated);
  assert.deepEqual(evaluated.issues,[],current.region);
  assert.equal(evaluated.naverIndexed,null);
 }
});
