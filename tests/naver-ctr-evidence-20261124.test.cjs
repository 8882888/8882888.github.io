'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=x=>fs.readFileSync(path.join(root,x),'utf8');
const docs={
 corporate:read('service/corporate/index.html'),
 taksong:read('service/taksong/index.html')
};
const priority=JSON.parse(read('data/naver-priority-meta-80-20261116.json')).pages;
const baseline=JSON.parse(read('data/naver-search-advisor-baseline-20261123.json'));
const server=read('server.js');
const coreRules=JSON.parse(read('data/seo-pages.json')).pages;
function title(doc){return doc.match(/<title>([^<]+)<\/title>/)?.[1]}
function meta(doc,name){
 return doc.match(new RegExp('<meta\\s+(?:name|property)="'+name+'"\\s+content="([^"]+)"'))?.[1];
}
test('Naver source snapshot has matching dates, precision, 10 top queries and 10 docs',()=>{
 assert.equal(baseline.updatedAt,'2026-11-23');
 assert.equal(baseline.window,'최근 30일');
 assert.equal(baseline.siteMetrics.clicksRawLabel,'1.4백');
 assert.equal(baseline.siteMetrics.impressionsRawLabel,'5.9천');
 assert.equal(baseline.siteMetrics.displayedAverageCtrPercent,2.3);
 assert.equal(baseline.topDocuments.length,10);
 assert.equal(baseline.topQueries.length,10);
 const byPath=new Map(baseline.topDocuments.map(x=>[x.path,x]));
 assert.deepEqual(['/taksong/gangwon/gangreung-si/','/service/taksong/','/service/corporate/'].map(p=>byPath.get(p).ctrPercent),[0.7,1.6,0.5]);
 assert.equal(byPath.get('/').clicks,78);
 assert.equal(baseline.ctrExperiment.modifiedPaths.length,3);
});
test('Corporate national keyword intent: 80-char runtime override matches static head and OG',()=>{
 const short=priority.find(x=>x.path==='/service/corporate/');
 assert.ok(short);
 assert.ok([...short.description].length<=80);
 assert.match(short.description,/^전국 법인대리운전·법인카드대리운전/);
 assert.match(short.description,/후불 정산 가능 조건/);
 assert.equal(meta(docs.corporate,'description'),short.description);
 assert.equal(meta(docs.corporate,'og:description'),short.description);
 assert.match(title(docs.corporate),/^전국 법인대리운전 \| 법인카드·후불·영수증·단체예약$/);
 assert.equal(meta(docs.corporate,'og:title'),title(docs.corporate));
 assert.match(docs.corporate,/<h1>전국 법인대리운전/);
 assert.match(docs.corporate,/href="tel:18114294"/);
 assert.match(docs.corporate,/후불 이용은 계약 및 심사·협의 후 가능 여부가 결정됩니다/);
 assert.match(docs.corporate,/<link rel="canonical" href="https:\/\/jeongukdaeri.kr\/service\/corporate\/"/);
});
test('Service-center content CTR: title, OG and H1 consistently identify auto delivery',()=>{
 const doc=docs.taksong;
 assert.match(title(doc),/^서비스센터탁송 비용조회 \| 자동차탁송·정비 입고·출고$/);
 assert.equal(meta(doc,'og:title'),title(doc));
 assert.match(meta(doc,'description'),/^서비스센터탁송·정비센터탁송/);
 assert.equal(meta(doc,'description'),meta(doc,'og:description'));
 assert.match(doc,/<h1>서비스센터탁송 · 자동차탁송 예약과 차량 인수·인계<\/h1>/);
 assert.match(doc,/업체 공식 서비스센터와 제휴하거나 해당 브랜드가 탁송을 직접 제공한다는 의미가 아닙니다/);
 assert.match(doc,/href="tel:18114294"/);
 assert.match(doc,/<link rel="canonical" href="https:\/\/jeongukdaeri.kr\/service\/taksong\/"/);
});
test('Gangneung new search title preserves the priority region detail and verified ride separation',()=>{
 const part=server.slice(server.indexOf('const gangneungSearchTitle='),server.indexOf('const gangwonProvinceDaeri='));
 assert.ok(part.includes('강릉 자동차탁송 비용조회 | 장거리 차량이동·회수 예약'));
 assert.ok(!part.includes('강릉탁송 실제 후기·요금 | 용인→강릉'));
 const p=JSON.parse(read('data/priority-regions.json')).pages.find(x=>x.region==='강원특별자치도 강릉시'&&x.kind==='taksong');
 const newDescription='강릉탁송 비용조회. 강릉항·주문진·동해안 종주 차량회수 자동차탁송·입출고 상담. 강릉 경포대와 주문진·강릉항 차량 인수 상담 1811-4294.';
 assert.ok(server.includes(newDescription));
 assert.ok(newDescription.includes(p.topic));
 assert.ok(newDescription.includes(p.detail.split(/[.!?。]/)[0].trim().slice(0,16)));
 assert.ok(newDescription.length<170);
 assert.ok(server.includes("const gangneungSearchDesc=r.full_name==='강원특별자치도 강릉시'"));
});
test('National hub CTR experiment preserves historical control and booking discovery',()=>{
 const byPath=new Map(coreRules.map(p=>[p.path,p]));
 assert.equal(byPath.get('/daeri/').title,'전국대리운전 비용 조회·전화예약 | 심야·장거리·24시');
 assert.match(byPath.get('/daeri/').description,/^전국대리운전 요금조회·예약/);
 assert.ok([...byPath.get('/daeri/').description].length<=80);
 const current=JSON.parse(read('data/naver-search-advisor-baseline-20261130.json'));
 const driver=current.topDocuments.find(x=>x.path==='/daeri/');
 assert.deepEqual([driver.clicks,driver.impressions,driver.ctrPercent],[15,992,1.5]);
 const direct=server.match(/<section id="national-daeri-direct-answer"[\s\S]*?<\/section>/)?.[0];
 assert.ok(direct);
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 for(const target of ['/daeri/busan/','/daeri/daegu/','/daeri/gangwon/gangreung-si/','/daeri/gyeongnam/changwon-si/']){
  assert.ok(owners[target],target+' existing sitemap owner');
  assert.ok(direct.includes('href="'+target+'"'),target+' first-screen discovery');
 }
 for(const target of ['/fare/?service=daeri','/reviews/history/?kind=daeri','/service/long-distance-daeri/','/service/golf/','/service/daily-driver/','/service/corporate/','tel:18114294'])assert.ok(direct.includes('href="'+target+'"'),target);
 assert.match(direct,/최종 요금과 기사 배차 가능 여부는 상담/);
 assert.equal(byPath.get('/taksong/').title,'전국 자동차탁송 비용 조회 | 출발·도착 예상요금·예약');
 assert.equal(priority.length,16);
 assert.equal(new Set(priority.map(p=>p.path)).size,16);
 assert.equal(baseline.ctrExperiment.controlPaths.includes('/'),true);
});

test('Nov 25 owner supplied diagnosis is separate from TOP table and crawl graphs',()=>{
 const s=JSON.parse(read('data/naver-search-advisor-baseline-20261125.json'));
 assert.equal(s.sourceType,'owner_reported_naver_searchadvisor');
 assert.equal(s.updatedAt,'2026-11-25');
 assert.equal(s.diagnosis.updatedAt,'2026-11-25');
 assert.deepEqual([s.diagnosis.indexed,s.diagnosis.collectionLimited,s.diagnosis.excluded,s.diagnosis.seoIssues],[14,0,0,0]);
 assert.equal(s.diagnosis.indexedUrls,null);
 assert.equal(s.crawl.updatedAt,'2026-11-26');
 assert.equal(s.crawl.completed,null);assert.equal(s.crawl.limited,null);
 assert.deepEqual([s.siteMetrics.clicksRawLabel,s.siteMetrics.impressionsRawLabel,s.siteMetrics.displayedAverageCtrPercent],['1.5백','6.7천',2.2]);
 assert.equal(s.topQueries.length,10);assert.equal(s.topDocuments.length,10);
 const g=s.topDocuments.find(p=>p.path==='/daeri/gangwon/gangreung-si/');
 assert.deepEqual([g.clicks,g.impressions,g.ctrPercent],[2,2054,0.1]);
 assert.equal(s.priorityReview.paths[0],g.path);
 assert.equal(s.priorityReview.technicalCrawlabilityIsNotOfficialIndexing,true);
});


test('December 2 Search Advisor owner report retains independent reporting dates and does not invent crawl/index URLs',()=>{
 const s=JSON.parse(read('data/naver-search-advisor-baseline-20261202.json'));
 assert.equal(s.updatedAt,'2026-12-02');assert.equal(s.diagnosis.updatedAt,'2026-12-01');assert.equal(s.crawl.updatedAt,'2026-12-03');
 assert.deepEqual([s.siteMetrics.clicksRawLabel,s.siteMetrics.impressionsRawLabel,s.siteMetrics.displayedAverageCtrPercent],['1.4백','9.1천',1.5]);
 assert.deepEqual([s.diagnosis.indexed,s.diagnosis.collectionLimited,s.diagnosis.excluded,s.diagnosis.seoIssues],[14,0,0,0]);
 assert.equal(s.diagnosis.indexedUrls,null);for(const k of ['completed','limited','downloadSize','downloadTime'])assert.equal(s.crawl[k],null);
 assert.equal(s.topDocuments.length,10);assert.equal(s.topQueries.length,10);
 const g=s.topDocuments.find(p=>p.path==='/daeri/gangwon/gangreung-si/');assert.deepEqual([g.clicks,g.impressions,g.ctrPercent],[6,2265,0.3]);
 assert.deepEqual(s.topQueries.find(q=>q.query==='설악산탁송'),{query:'설악산탁송',clicks:22,impressions:53,ctrPercent:41.5});
 assert.equal(s.priorityReview.technicalCrawlabilityIsNotOfficialIndexing,true);assert.equal(s.priorityReview.preserveHighPerformingMountainRoutes,true);
});

test('Corporate native primary call is before the booking explanation and remains a full-size touch target',()=>{
 const nav=docs.corporate.match(/<nav id="corporate-first-action-20261105"[\s\S]*?<\/nav>/)?.[0];
 assert.ok(nav,'first booking navigation exists');
 const links=nav.match(/<a\b[^>]*href="tel:18114294"[^>]*>/g)||[];
 assert.equal(links.length,1,'only one primary telephone link in first navigation');
 const c=nav.match(/<a\b[^>]*id="corporate-primary-call-20261206"[^>]*>[\s\S]*?<\/a>/)?.[0];
 assert.ok(c);
 assert.ok(nav.indexOf(c)<nav.indexOf('<p'),'call precedes long explanation');
 assert.match(c,/href="tel:18114294"/);
 assert.match(c,/min-height:64px/);
 assert.match(c,/width:100%/);
 assert.match(c,/누르면 전화 연결/);
 assert.match(c,/1811-4294/);
 assert.match(nav,/후불 이용은 계약 및 심사·협의 후 가능 여부가 결정됩니다/);
});

 test('December 9 Naver snapshot retains national driver evidence without inventing indexed URLs or calls',()=>{
 const s=JSON.parse(read('data/naver-search-advisor-baseline-20261209.json'));
 assert.equal(s.updatedAt,'2026-12-09');assert.equal(s.diagnosis.updatedAt,'2026-12-08');assert.equal(s.crawl.updatedAt,'2026-12-10');
 assert.deepEqual([s.siteMetrics.clicksRawLabel,s.siteMetrics.impressionsRawLabel,s.siteMetrics.displayedAverageCtrPercent],['1.7백','1.3만',1.3]);
 assert.deepEqual([s.diagnosis.indexed,s.diagnosis.collectionLimited,s.diagnosis.excluded,s.diagnosis.seoIssues],[14,0,0,0]);
 assert.equal(s.diagnosis.indexedUrls,null);for(const k of ['completed','limited','downloadSize','downloadTime'])assert.equal(s.crawl[k],null);
 assert.equal(s.topDocuments.length,10);assert.equal(s.topQueries.length,10);
 const driver=s.topDocuments.find(x=>x.path==='/daeri/');assert.deepEqual([driver.clicks,driver.impressions,driver.ctrPercent],[40,2132,1.9]);
 assert.equal(s.priorityReview.technicalCrawlabilityIsNotOfficialIndexing,true);
 });

test('December 28 report distinguishes official screen metrics from current live deployment',()=>{
 const s=JSON.parse(read('data/naver-search-advisor-baseline-20261228.json'));
 const prior=JSON.parse(read('data/naver-search-advisor-baseline-20261209.json'));
 assert.equal(s.sourceType,'owner_reported_naver_searchadvisor');
 assert.equal(s.updatedAt,'2026-12-28');assert.equal(s.diagnosis.updatedAt,'2026-12-27');assert.equal(s.crawl.updatedAt,'2026-12-30');
 assert.deepEqual([s.siteMetrics.clicksRawLabel,s.siteMetrics.impressionsRawLabel,s.siteMetrics.displayedAverageCtrPercent],['2.5백','2.1만',1.2]);
 assert.deepEqual([s.diagnosis.indexed,s.diagnosis.collectionLimited,s.diagnosis.excluded,s.diagnosis.seoIssues],[85,1,0,0]);
 assert.equal(s.diagnosis.indexed-prior.diagnosis.indexed,71);
 assert.equal(s.diagnosis.indexedUrls,null);assert.equal(s.crawl.completed,null);
 assert.equal(s.topDocuments.length,10);assert.equal(s.topQueries.length,10);
 for(const group of [s.topDocuments,s.topQueries])for(const row of group){
  assert.ok(Number.isSafeInteger(row.clicks)&&Number.isSafeInteger(row.impressions)&&row.clicks<=row.impressions);
  assert.ok(Math.abs(row.ctrPercent-row.clicks/row.impressions*100)<=0.051);
 }
 const g=s.topDocuments.filter(x=>x.path.endsWith('/gangreung-si/'));
 assert.deepEqual([g.reduce((a,b)=>a+b.clicks,0),g.reduce((a,b)=>a+b.impressions,0)],[18,4392]);
 assert.ok(s.topQueries.every(x=>!Object.hasOwn(x,'path')));
 assert.ok(s.topDocuments.every(x=>!Object.hasOwn(x,'query')));
 assert.ok(s.technicalSample.pages.every(x=>x.status===200&&x.canonical==='https://jeongukdaeri.kr'+x.path&&x.phoneLink18114294));
 assert.equal(s.priorityReview.technicalCrawlabilityIsNotOfficialIndexing,true);
});
