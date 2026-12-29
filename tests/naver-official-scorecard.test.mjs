import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compareOfficial,searchComparison,delta,fromDatedOwnerReport,prioritizeOwnerDocuments,selectDatedOwnerReports,buildSearchEffectQueues,summarizePhoneDashboard} from '../scripts/report-naver-official-scorecard.mjs';
const baseline={officialIndexBaseline:{indexed:14,collectionLimited:1,excluded:0,observedAt:'2026-11-05'}};
const searchBase={source:'owner',period:'최근 30일',last_updated:'2026-11-05',totals:{clicks:69,impressions_approx:1800,ctr_percent:3.8}};
test('no current owner data means no invented Naver index gains',()=>{
 const result=compareOfficial(baseline,null);
 assert.equal(result.baseline.indexed,14);
 assert.equal(result.current,null);
 assert.equal(result.indexDelta,null);
 assert.equal(result.status,'UNVERIFIED_NO_CURRENT_OFFICIAL_DATA');
 assert.equal(searchComparison(searchBase,null).clickDelta,null);
 assert.equal(delta(undefined,14),null);
});
test('compare owner-reported index, limited and excluded counts independently',()=>{
 const r=compareOfficial(baseline,{sourceType:'owner_reported_naver_searchadvisor',observedAt:'2026-11-16',indexed:18,collectionLimited:0,excluded:1});
 assert.equal(r.indexDelta,4);
 assert.equal(r.collectionLimitedDelta,-1);
 assert.equal(r.excludedDelta,1);
 assert.equal(r.status,'OFFICIAL_INCREASE');
});
test('same report windows and dated provenance are mandatory',()=>{
 assert.throws(()=>compareOfficial(baseline,{indexed:2000,collectionLimited:0,excluded:0,observedAt:'2026-11-16'}));
 assert.equal(searchComparison(searchBase,{search:{period:'최근 7일',updatedAt:'2026-11-16',clicks:83,impressions:2000}}).status,'UNVERIFIED_OR_INCOMPARABLE_WINDOW');
 assert.equal(searchComparison(searchBase,{search:{period:'최근 30일',updatedAt:'2026-11-16',clicks:83,impressions:2000}}).clickDelta,14);
});

test('undated official historical index cannot prove an increase even with new owner figures',()=>{
 const unknownDate={officialIndexBaseline:{indexed:14,collectionLimited:1,excluded:0,observedAt:null}};
 const result=compareOfficial(unknownDate,{sourceType:'owner_reported_naver_searchadvisor',observedAt:'2026-11-17',indexed:22,collectionLimited:0,excluded:0});
 assert.equal(result.current.indexed,22);
 assert.equal(result.indexDelta,null);
 assert.equal(result.collectionLimitedDelta,null);
 assert.equal(result.status,'UNVERIFIED_HISTORICAL_BASELINE_DATE');
});
test('CTR is computed only from authenticated later period totals, not presumed Naver growth',()=>{
 const missing=searchComparison(searchBase,null);
 assert.equal(missing.current,null);
 assert.equal(missing.ctrDeltaPercentagePoints,undefined);
 const compared=searchComparison(searchBase,{search:{period:'최근 30일',updatedAt:'2026-11-17',clicks:83,impressions:2000}});
 assert.equal(compared.current.ctrPercent,4.15);
 assert.equal(compared.ctrDeltaPercentagePoints,0.35);
 assert.match(compared.dataWindowCaution,/rolling recent-30-day windows can overlap/);
});

test('full sitemap audit separates the 10k first milestone from technical URL counts',()=>{
 const source=readFileSync(new URL('../scripts/audit-all-meta-jsonld.mjs',import.meta.url),'utf8');
 assert.match(source,/firstNaverIndexMilestoneTarget:10000/);
 assert.match(source,/longTermNaverIndexTargetRange:\[50000,100000\]/);
 assert.match(source,/naverIndexed:null/);
 assert.match(source,/First Naver confirmed-index milestone target: 10,000/);
 assert.doesNotMatch(source,/targetNaverIndexed|technicalGapTo50000|Technical pool gap/);
 assert.match(source,/duplicate_meta_description_across_urls/);
 assert.match(source,/descriptionDuplicateGroups/);
 assert.match(source,/descriptionMultipleTags/);
});

test('dated Nov 25 owner diagnosis feeds actual scorecard, preserves displayed CTR and approximate totals',()=>{
 const s=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261125.json',import.meta.url),'utf8'));
 const x=fromDatedOwnerReport(s);
 assert.deepEqual([x.indexed,x.collectionLimited,x.excluded,x.seoIssues],[14,0,0,0]);
 assert.equal(x.observedAt,'2026-11-25');
 assert.equal(x.crawl.completed,null);
 assert.equal(searchComparison(searchBase,x).current.ctrPercent,2.2);
 assert.equal(searchComparison(searchBase,x).current.approximate,true);
 assert.equal(compareOfficial({officialIndexBaseline:{indexed:null,observedAt:null}},x).indexDelta,null);
});

test('Nov 27 search and Nov 26 diagnosis retain independent dates and unchanged 14 indexed',()=>{
 const prior=fromDatedOwnerReport(JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261125.json',import.meta.url),'utf8')));
 const raw=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261127.json',import.meta.url),'utf8'));
 const current=fromDatedOwnerReport(raw);
 assert.equal(current.observedAt,'2026-11-26');
 assert.equal(current.search.updatedAt,'2026-11-27');
 assert.equal(current.crawl.updatedAt,'2026-11-28');
 assert.equal(current.crawl.completed,null);
 const result=compareOfficial({officialIndexBaseline:prior},current);
 assert.equal(result.status,'OFFICIAL_UNCHANGED');
 assert.equal(result.indexDelta,0);
 const comparison=searchComparison({period:prior.search.period,last_updated:prior.search.updatedAt,totals:{clicks:150,impressions_approx:6700,ctr_percent:2.2}},current);
 assert.equal(comparison.impressionsDeltaApprox,800);
 assert.equal(comparison.clickDelta,0);
 assert.equal(comparison.ctrDeltaPercentagePoints,-0.2);
 assert.equal(raw.topDocuments.find(x=>x.path==='/daeri/gangwon/gangreung-si/').impressions,2184);
 assert.throws(()=>fromDatedOwnerReport({...raw,diagnosis:{...raw.diagnosis,updatedAt:'2026-11-29'}}));
});

test('Nov 28 owner report preserves exact reported dates, independent index count and CTR review priority',()=>{
 const prior=fromDatedOwnerReport(JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261127.json',import.meta.url),'utf8')));
 const raw=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261128.json',import.meta.url),'utf8'));
 const current=fromDatedOwnerReport(raw);
 assert.equal(current.observedAt,'2026-11-27');
 assert.equal(current.search.updatedAt,'2026-11-28');
 assert.equal(current.crawl.updatedAt,'2026-11-29');
 assert.equal(current.crawl.completed,null);
 assert.equal(raw.diagnosis.indexedUrls,null);
 assert.equal(compareOfficial({officialIndexBaseline:prior},current).indexDelta,0);
 const comparison=searchComparison({period:prior.search.period,last_updated:prior.search.updatedAt,totals:{clicks:150,impressions_approx:7500,ctr_percent:2}},current);
 assert.equal(comparison.clickDelta,10);
 assert.equal(comparison.impressionsDeltaApprox,300);
 assert.equal(comparison.ctrDeltaPercentagePoints,0);
 assert.equal(raw.topDocuments.length,10);
 assert.equal(raw.topQueries.length,10);
 const queue=prioritizeOwnerDocuments(raw);
 assert.deepEqual(queue.map(x=>x.path),['/daeri/gangwon/gangreung-si/','/daeri/','/service/taksong/','/taksong/gangwon/gangreung-si/','/service/corporate/']);
 assert.deepEqual([queue[0].clicks,queue[0].impressions,queue[0].ctrPercent],[4,2228,0.2]);
 assert.deepEqual(prioritizeOwnerDocuments(null),[]);
});

test('Legacy Nov 23 search-only baseline cannot be treated as an official index diagnosis',()=>{
 const legacy=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261123.json',import.meta.url),'utf8'));
 assert.equal(legacy.diagnosis,undefined);
 assert.throws(()=>fromDatedOwnerReport(legacy),/Unrecognized dated owner report/);
});

test('Nov 30 owner report updates diagnosis and crawl independently without inventing newer search totals',()=>{
 const raw=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261130.json',import.meta.url),'utf8'));
 const older=fromDatedOwnerReport(JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261128.json',import.meta.url),'utf8')));
 const current=fromDatedOwnerReport(raw);
 assert.equal(current.observedAt,'2026-11-28');
 assert.equal(current.crawl.updatedAt,'2026-11-30');
 assert.equal(current.crawl.completed,null);
 assert.equal(current.search.updatedAt,older.search.updatedAt);
 assert.deepEqual(current.search,older.search);
 assert.equal(compareOfficial({officialIndexBaseline:older},current).indexDelta,0);
 assert.deepEqual([current.indexed,current.collectionLimited,current.excluded,current.seoIssues],[14,0,0,0]);
});

test('independent owner report dates select latest diagnosis even when latest search carries older index data',()=>{
 const raw=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261206.json',import.meta.url),'utf8'));
 const newerSearch={...raw,reportedAt:'2026-12-09',updatedAt:'2026-12-08',diagnosis:{...raw.diagnosis,updatedAt:'2026-12-04'}};
 const newerDiagnosis={...raw,reportedAt:'2026-12-08',updatedAt:'2026-12-06',diagnosis:{...raw.diagnosis,updatedAt:'2026-12-07',indexed:19}};
 const result=selectDatedOwnerReports([newerSearch,raw,newerDiagnosis]);
 assert.equal(result.latestSearch,newerSearch);
 assert.equal(result.latestDiagnosis,newerDiagnosis);
 assert.equal(result.previousDiagnosis,raw);
 assert.equal(result.previousSearch.updatedAt,'2026-12-06');
 assert.deepEqual(selectDatedOwnerReports([]),{latestSearch:null,latestDiagnosis:null,previousSearch:null,previousDiagnosis:null});
});
test('reject impossible calendar dates and undated owner provenance',()=>{
 const raw=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261206.json',import.meta.url),'utf8'));
 assert.throws(()=>fromDatedOwnerReport({...raw,reportedAt:undefined}));
 assert.throws(()=>fromDatedOwnerReport({...raw,diagnosis:{...raw.diagnosis,updatedAt:'2026-11-31'}}));
 assert.throws(()=>compareOfficial(baseline,{sourceType:'owner_reported_naver_searchadvisor',observedAt:'2026-02-30',indexed:18,collectionLimited:0,excluded:0}));
});

test('December 9 search data and December 8 official diagnosis remain separate and preserve original display precision',()=>{
 const raw=JSON.parse(readFileSync(new URL('../data/naver-search-advisor-baseline-20261209.json',import.meta.url),'utf8'));
 const current=fromDatedOwnerReport(raw);
 assert.equal(current.observedAt,'2026-12-08');
 assert.equal(current.search.updatedAt,'2026-12-09');
 assert.deepEqual([current.indexed,current.collectionLimited,current.excluded,current.seoIssues],[14,0,0,0]);
 assert.deepEqual([current.search.clicks,current.search.impressions,current.search.displayedAverageCtrPercent],[170,13000,1.3]);
 assert.equal(current.crawl.completed,null);
 assert.equal(raw.diagnosis.indexedUrls,null);
 assert.equal(compareOfficial({officialIndexBaseline:{indexed:14,collectionLimited:0,excluded:0,observedAt:'2026-12-05'}},current).status,'OFFICIAL_UNCHANGED');
 assert.equal(prioritizeOwnerDocuments(raw)[0].path,'/daeri/gangwon/gangreung-si/');
});

test('search effect queues separate zero-click pages, low CTR, unknown keyword exposure, rank and phone taps',()=>{
 const report={sourceType:'owner_reported_naver_searchadvisor',scope:'WEB_SEARCH_ONLY',updatedAt:'2026-12-29',window:'최근 30일',devices:'PC + Mobile',topDocuments:[
 {path:'/daeri/',impressions:600,clicks:3,ctrPercent:0.5},{path:'/service/golf/',impressions:120,clicks:0,ctrPercent:0},{path:'/taksong/',impressions:0,clicks:0,ctrPercent:0}],topQueries:[{query:'24시탁송',impressions:0,clicks:0,ctrPercent:0},{query:'자동차탁송 비용조회',impressions:150,clicks:0,ctrPercent:0}]};
 const result=buildSearchEffectQueues(report);
 assert.deepEqual(result.documentCtrQueue.map(x=>x.path),['/service/golf/','/daeri/']);
 const hub=q=>result.nationalHubQueue.find(x=>x.query===q);
 assert.equal(hub('24시탁송').priority,'REPORTED_ZERO_IMPRESSIONS');
 assert.equal(hub('전국대리운전').priority,'UNOBSERVED_NOT_ZERO');
 assert.equal(hub('전국대리운전').impressions,null);
 assert.equal(hub('자동차 탁송 비용 조회').priority,'IMPRESSIONS_WITHOUT_CLICKS');
 assert.equal(hub('자동차 탁송 비용 조회').actualLandingPath,null);
 assert.equal(hub('자동차 탁송 비용 조회').averagePosition,null);
 assert.equal(hub('자동차 탁송 비용 조회').organicKeywordPhoneClicks,null);
 assert.equal(result.phoneMeasurement.completedCalls,null);
 assert.equal(buildSearchEffectQueues(null).nationalHubQueue.every(x=>x.impressions===null),true);
});

test('phone dashboard sample never infers organic keyword or page total and keeps today/lifetime separate',()=>{
 const phone=summarizePhoneDashboard({total_phone_clicks:10,today_phone_clicks:2,phone_sources:[{day:'2026-12-29',page:'/fare/',source:'네이버 경유(검색 여부 미확인)',clicks:2},{day:'2026-12-29',page:'/fare/kw/test',source:'직접 방문',clicks:1},{day:'',page:'',source:'기존 클릭',clicks:7}]},'2026-12-29');
 assert.equal(phone.totalPhoneClicks,10);assert.equal(phone.todayPhoneClicks,2);
 assert.equal(phone.recentAggregateRows.length,2);
 assert.equal(phone.recentAggregateRows[1].attribution,'EXPLICIT_CAMPAIGN_TAG_NOT_ORGANIC_QUERY');
 const report=buildSearchEffectQueues(null,phone);
 assert.equal(report.phoneMeasurement.dashboard.todayPhoneClicks,2);
 assert.equal(report.phoneMeasurement.organicKeywordPhoneClicks,null);
 assert.equal(report.phoneMeasurement.pagePhoneClicks,null);
 assert.equal(summarizePhoneDashboard({total_phone_clicks:1,today_phone_clicks:2},'2026-12-29'),null);
});
