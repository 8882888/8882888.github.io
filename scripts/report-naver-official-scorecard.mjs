// Read-only owner-reported Naver Search Advisor scorecard. Never infers index totals
// from sitemaps, Naver site: searches, IndexNow, GitHub CI, or synthetic Yeti.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=(p)=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const optional=(p)=>{try{return read(p)}catch(error){if(error.code==='ENOENT')return null;throw error}};
const count=(v)=>Number.isSafeInteger(v)&&v>=0;
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function delta(current,base){
 return count(current)&&count(base)?current-base:null;
}
export function compareOfficial(baseline,snapshot){
 const base=baseline.officialIndexBaseline;
 if(!snapshot)return {baseline:base,current:null,indexDelta:null,collectionLimitedDelta:null,excludedDelta:null,status:'UNVERIFIED_NO_CURRENT_OFFICIAL_DATA'};
 // This file must be transcribed from the site owner's authenticated diagnosis.
 // A date and provenance are mandatory to prevent an anonymous API scrape or a
 // sitemap/keyword count from being mislabeled as an official observation.
 if(snapshot.sourceType!=='owner_reported_naver_searchadvisor'
    ||!validDate(snapshot.observedAt))
  throw Error('Official snapshot must identify owner-reported Naver Search Advisor source and observation date');
 for(const key of ['indexed','collectionLimited','excluded']){
  if(!count(snapshot[key]))throw Error('Invalid official count: '+key);
 }
 // An undated historical index count cannot establish a temporal increase.
 // Still report the authenticated current count if one is supplied.
 const baselineDated=validDate(base.observedAt)
  &&base.observedAt<snapshot.observedAt;
 const indexDelta=baselineDated?delta(snapshot.indexed,base.indexed):null;
 return {baseline:base,current:snapshot,indexDelta,
  collectionLimitedDelta:baselineDated?delta(snapshot.collectionLimited,base.collectionLimited):null,
  excludedDelta:baselineDated?delta(snapshot.excluded,base.excluded):null,
  baselineDateVerified:baselineDated,
  status:!baselineDated?'UNVERIFIED_HISTORICAL_BASELINE_DATE':
   indexDelta>0?'OFFICIAL_INCREASE':indexDelta===0?'OFFICIAL_UNCHANGED':'OFFICIAL_DECREASE'};
}
export function searchComparison(baseline,snapshot){
 const prior={date:baseline.last_updated,period:baseline.period,
  clicks:baseline.totals.clicks,impressionsApprox:baseline.totals.impressions_approx,
  ctrPercent:baseline.totals.ctr_percent,source:baseline.source};
 if(!snapshot||!snapshot.search||snapshot.search.period!==prior.period
   ||!validDate(snapshot.search.updatedAt)
   ||snapshot.search.updatedAt<=prior.date)
  return {baseline:prior,current:null,clickDelta:null,impressionsDeltaApprox:null,
    status:'UNVERIFIED_OR_INCOMPARABLE_WINDOW'};
 const now=snapshot.search;
 if(!count(now.clicks)||!count(now.impressions))throw Error('Invalid current Naver search counts');
 const currentCtrPercent=Number.isFinite(now.displayedAverageCtrPercent)
  ?now.displayedAverageCtrPercent:now.impressions>0
  ?Math.round(10000*now.clicks/now.impressions)/100:null;
 const ctrDeltaPercentagePoints=currentCtrPercent!==null
  ?Math.round((currentCtrPercent-(prior.ctrPercent||0))*100)/100:null;
 return {baseline:prior,current:{...now,ctrPercent:currentCtrPercent},
  clickDelta:delta(now.clicks,prior.clicks),
  impressionsDeltaApprox:delta(now.impressions,prior.impressionsApprox),
  ctrDeltaPercentagePoints,
  dataWindowCaution:'Owner-reported rolling recent-30-day windows can overlap; click change does not prove extra customers, calls or causal SEO growth',
  status:'OWNER_REPORTED_COMPARISON__NOT_LIVE_API'};
}
const baseline=read('data/naver-searchadvisor-official-baseline.json');
const searchBase=baseline.searchClicksBaselineOwnerReported??read(baseline.searchClicksBaselineFile);
export function fromDatedOwnerReport(s){
 if(!s)return null;
 if(s.sourceType!=='owner_reported_naver_searchadvisor'||s.site!=='https://jeongukdaeri.kr'||s.scope!=='WEB_SEARCH_ONLY'||s.devices!=='PC + Mobile'||s.diagnosis?.source!=='사이트 진단 > 진단 현황 > 색인된 페이지'||!validDate(s.diagnosis.updatedAt)||!validDate(s.updatedAt)||!validDate(s.reportedAt)||s.diagnosis.updatedAt>s.reportedAt||s.updatedAt>s.reportedAt)throw Error('Unrecognized dated owner report');
 return {sourceType:s.sourceType,observedAt:s.diagnosis.updatedAt,indexed:s.diagnosis.indexed,collectionLimited:s.diagnosis.collectionLimited,excluded:s.diagnosis.excluded,seoIssues:s.diagnosis.seoIssues,search:{period:s.window,updatedAt:s.updatedAt,clicks:s.siteMetrics.clicksApprox,impressions:s.siteMetrics.impressionsApprox,displayedAverageCtrPercent:s.siteMetrics.displayedAverageCtrPercent,approximate:true},crawl:s.crawl};
}
// Choose the latest two distinct dated owner snapshots, never generated audit data.
const datedOwnerReports=fs.readdirSync(path.join(root,'data'))
 .filter(file=>/^naver-search-advisor-baseline-\d{8}\.json$/.test(file))
 // The Nov 23 legacy search-only snapshot has no independent diagnosis or provenance.
 // Keep it in the repository for historical search analysis, not the official index series.
 .filter(file=>file!=='naver-search-advisor-baseline-20261123.json')
 .map(file=>read('data/'+file))
 .filter(report=>{fromDatedOwnerReport(report);return true;});
// Search performance and Site Diagnosis update independently.
export function selectDatedOwnerReports(reports){
 for(const r of reports)fromDatedOwnerReport(r);
 const search=[...reports].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||b.reportedAt.localeCompare(a.reportedAt)||b.diagnosis.updatedAt.localeCompare(a.diagnosis.updatedAt));
 const diagnosis=[...reports].sort((a,b)=>b.diagnosis.updatedAt.localeCompare(a.diagnosis.updatedAt)||b.reportedAt.localeCompare(a.reportedAt)||b.updatedAt.localeCompare(a.updatedAt));
 const latestSearch=search[0]??null,latestDiagnosis=diagnosis[0]??null;
 return {latestSearch,latestDiagnosis,previousSearch:search.find(r=>r.updatedAt<latestSearch.updatedAt)??null,previousDiagnosis:diagnosis.find(r=>r.diagnosis.updatedAt<latestDiagnosis.diagnosis.updatedAt)??null};
}
const selected=selectDatedOwnerReports(datedOwnerReports);
const datedOwnerReport=selected.latestSearch;
const previousDatedOwnerReport=selected.previousSearch;
const latestDiagnosis=fromDatedOwnerReport(selected.latestDiagnosis);
const latestSearch=fromDatedOwnerReport(selected.latestSearch);
const latestStoredSnapshot=latestDiagnosis?{...latestDiagnosis,search:latestSearch?.search??null}:null;
export function prioritizeOwnerDocuments(report){
 if(!report)return [];
 const protectedPaths=new Set(['/','/route-taksong/','/설악산탁송/','/지리산탁송/']);
 return (report.topDocuments||[]).filter(row=>!protectedPaths.has(row.path)&&row.impressions>=100&&row.ctrPercent<2)
  .map(row=>({...row,review:'Inspect current search query, rank and actual Naver recrawl before another title edit'}))
  .sort((a,b)=>b.impressions-a.impressions||a.ctrPercent-b.ctrPercent);
}
// Separate owner-reported query metrics from page metrics and editorial targets.
// A missing Top-table row is not zero impressions, nor is a hub target a
// measured query-to-URL match. Naver rank and organic keyword-to-phone taps
// are not supplied by this report format.
export const NATIONAL_HUB_TARGETS=Object.freeze([
 ['전국대리운전','/daeri/'],['전국자동차탁송','/taksong/'],['24시대리운전','/daeri/'],
 ['24시탁송','/special/24-hour-service/'],['카드대리운전','/service/card-daeri/'],
 ['법인대리운전','/service/corporate/'],['골프장대리운전','/service/golf/'],
 ['장거리대리운전','/service/long-distance-daeri/'],['장거리탁송','/service/long-distance-taksong/'],
 ['자동차 탁송 비용 조회','/fare/'],['차량 탁송 비용 조회','/fare/'],
 ['대리운전 비용 조회','/fare/'],['전국화물차탁송','/service/heavy-truck-taksong/'],
 ['서비스센터탁송','/service/taksong/'],['전국자전거길종주탁송','/route-taksong/']
]);
const queryKey=value=>String(value??'').normalize('NFKC').replace(/\s+/g,'');
const validPerformanceRow=row=>row&&count(row.impressions)&&count(row.clicks)&&row.clicks<=row.impressions;
function observedMetrics(row){
 if(!validPerformanceRow(row))return {impressions:null,clicks:null,ctrPercent:null,averagePosition:null,organicKeywordPhoneClicks:null};
 return {impressions:row.impressions,clicks:row.clicks,
  ctrPercent:Number.isFinite(row.ctrPercent)&&row.ctrPercent>=0&&row.ctrPercent<=100?row.ctrPercent:row.impressions?Math.round(10000*row.clicks/row.impressions)/100:null,
  averagePosition:null,organicKeywordPhoneClicks:null};
}
function performancePriority(m){
 if(m.impressions===null)return 'UNOBSERVED_NOT_ZERO';
 if(m.impressions===0)return 'REPORTED_ZERO_IMPRESSIONS';
 if(m.clicks===0)return 'IMPRESSIONS_WITHOUT_CLICKS';
 if(m.impressions>=100&&m.ctrPercent!==null&&m.ctrPercent<2)return 'LOW_CTR_REVIEW';
 return 'MONITOR';
}
export function summarizePhoneDashboard(payload,observedAt){
 if(!validDate(observedAt)||!count(payload?.total_phone_clicks)||!count(payload?.today_phone_clicks)||payload.today_phone_clicks>payload.total_phone_clicks)return null;
 // The public dashboard returns at most 12 recent aggregate rows plus a
 // historical unattributed row. Never infer that missing pages had no taps.
 const sample=(Array.isArray(payload.phone_sources)?payload.phone_sources:[])
  .filter(row=>validDate(row.day)&&typeof row.page==='string'&&row.page.startsWith('/')&&
   !row.page.includes('?')&&!row.page.includes('#')&&row.page.length<=160&&count(row.clicks))
  .map(row=>({day:row.day,page:row.page,source:String(row.source??'').slice(0,80),clicks:row.clicks,
    attribution:row.page.includes('/kw/')?'EXPLICIT_CAMPAIGN_TAG_NOT_ORGANIC_QUERY':'EVENT_PAGE_AND_REFERRER_ONLY'}));
 return {observedAt,totalPhoneClicks:payload.total_phone_clicks,todayPhoneClicks:payload.today_phone_clicks,
  recentAggregateRows:sample,coverage:'Dashboard recent aggregate sample only, not full URL or keyword attribution'};
}
async function readLivePhoneDashboard(){
 try{
  const client=fs.readFileSync(path.join(root,'assets/traffic-analytics.js'),'utf8');
  const endpoint=client.match(/const root='(https:\/\/[a-z0-9]+\.supabase\.co\/rest\/v1\/rpc\/)';/)?.[1];
  const publicKey=client.match(/const key='(sb_publishable_[A-Za-z0-9_-]+)';/)?.[1];
  if(!endpoint||!publicKey)return null;
  // Only the existing stable aggregate dashboard RPC; never call event-writing RPCs.
  const response=await fetch(endpoint+'site_traffic_dashboard',{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});
  if(!response.ok)return null;
  const data=await response.json(),observedAt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  return summarizePhoneDashboard(Array.isArray(data)?data[0]:data,observedAt);
 }catch{return null}
}
export function buildSearchEffectQueues(report,phoneSnapshot=null){
 const verified=report?.sourceType==='owner_reported_naver_searchadvisor'&&report.scope==='WEB_SEARCH_ONLY'&&validDate(report.updatedAt);
 const rawPages=verified&&Array.isArray(report.topDocuments)?report.topDocuments:[];
 const rawQueries=verified&&Array.isArray(report.topQueries)?report.topQueries:[];
 const pages=rawPages.filter(validPerformanceRow).map(row=>{
  const metrics=observedMetrics(row),priority=performancePriority(metrics);
  return {path:row.path,...metrics,priority,smallSample:metrics.impressions<100,
   rankKnown:false,pagePhoneClicks:null,action:'Review current title, snippet, rank and recrawl before editing'};
 }).filter(row=>['IMPRESSIONS_WITHOUT_CLICKS','LOW_CTR_REVIEW'].includes(row.priority))
 .sort((a,b)=>(a.priority==='IMPRESSIONS_WITHOUT_CLICKS'?0:1)-(b.priority==='IMPRESSIONS_WITHOUT_CLICKS'?0:1)||b.impressions-a.impressions);
 const queries=rawQueries.filter(validPerformanceRow).map(row=>({query:row.query,...observedMetrics(row),actualLandingPath:null,priority:performancePriority(observedMetrics(row))}));
 const byQuery=new Map();
 for(const row of rawQueries.filter(validPerformanceRow)){
  const key=queryKey(row.query);
  // Avoid conflating separate reported variants when normalized spellings collide.
  if(byQuery.has(key))byQuery.set(key,null);else byQuery.set(key,row);
 }
 const hubs=NATIONAL_HUB_TARGETS.map(([query,intendedHubPath])=>{
  const row=byQuery.get(queryKey(query)),metrics=observedMetrics(row),priority=performancePriority(metrics);
  return {query,intendedHubPath,actualLandingPath:null,...metrics,priority,
   action:priority==='REPORTED_ZERO_IMPRESSIONS'?'Strengthen existing canonical hub; verify discovery and index status':
    priority==='UNOBSERVED_NOT_ZERO'?'Verify query exposure first; review existing hub without assuming zero':
    ['IMPRESSIONS_WITHOUT_CLICKS','LOW_CTR_REVIEW'].includes(priority)?'Review snippet and intent using verified query-to-page evidence':'Monitor'};
 });
 return {dataUpdatedAt:verified?report.updatedAt:null,window:verified?report.window:null,device:verified?report.devices:null,
  source:'Owner-reported Naver Web Search, separate Top query and document tables',
  documentCtrQueue:pages,observedQueryMetrics:queries,nationalHubQueue:hubs,
  phoneMeasurement:{organicKeywordPhoneClicks:null,pagePhoneClicks:null,completedCalls:null,
   source:'Separate site phone-button event aggregates; page/referrer or explicit campaign tag only. A tap is not a completed call.',
   status:phoneSnapshot?'READ_ONLY_DASHBOARD_SAMPLE':'NO_MATCHED_PHONE_EVENT_REPORT_SUPPLIED',dashboard:phoneSnapshot},
  limitations:'Omitted Top-table queries are unobserved, not zero. Intended hub is editorial, not measured landing URL. Rank, phone event data and causal SEO effects remain unknown without separate evidence.'};
}
const supplied=process.env.NAVER_SEARCHADVISOR_SNAPSHOT_FILE
 ?JSON.parse(fs.readFileSync(process.env.NAVER_SEARCHADVISOR_SNAPSHOT_FILE,'utf8'))
 :baseline.latestOfficialSnapshot??latestStoredSnapshot;
const previous=fromDatedOwnerReport(previousDatedOwnerReport);
const previousIndex=datedOwnerReports.map(fromDatedOwnerReport).filter(s=>s.observedAt<supplied?.observedAt).sort((a,b)=>b.observedAt.localeCompare(a.observedAt))[0]??null;
const comparisonBaseline=previousIndex?{...baseline,officialIndexBaseline:{indexed:previousIndex.indexed,collectionLimited:previousIndex.collectionLimited,excluded:previousIndex.excluded,observedAt:previousIndex.observedAt}}:baseline;
const official=compareOfficial(comparisonBaseline,supplied);
const recentSearchBase=previous&&supplied?.search?.updatedAt>previous.search.updatedAt?{source:'Previous dated owner report',period:previous.search.period,last_updated:previous.search.updatedAt,totals:{clicks:previous.search.clicks,impressions_approx:previous.search.impressions,ctr_percent:previous.search.displayedAverageCtrPercent}}:searchBase;
const search=searchComparison(recentSearchBase,supplied);
const technical=optional('seo-priority-live-report.json')?.summary??null;
const quality=optional('ai-index-quality-review.json')?.totals??null;
const phoneSnapshot=process.env.SEO_PHONE_METRICS_READONLY==='1'?await readLivePhoneDashboard():null;
const report={generatedAt:new Date().toISOString(),site:baseline.site,
 scope:'OFFICIAL owner-reported data vs independent crawl and content tests',
 official,search,technical,quality,
 ownerEvidence:{source:'dated owner reports, not live Search Advisor API',storedDiagnosisDate:selected.latestDiagnosis?.diagnosis.updatedAt??null,storedDiagnosisReportedAt:selected.latestDiagnosis?.reportedAt??null,storedSearchDate:selected.latestSearch?.updatedAt??null,storedSearchReportedAt:selected.latestSearch?.reportedAt??null,actualCrawlerTotalsAvailable:count(supplied?.crawl?.completed)},
 ownerDocumentReviewQueue:prioritizeOwnerDocuments(datedOwnerReport),
 searchEffectQueues:buildSearchEffectQueues(datedOwnerReport,phoneSnapshot),
 interpretation:'Official indexed count is only from the authenticated Search Advisor Site Diagnosis; unavailable current value means NO index-growth claim. Synthetic Yeti, sitemap and quality counts are NOT the official index count.',
 dataLag:'Naver Search Advisor exposure/click reports can lag by approximately one week; compare aligned windows and do not equate clicks with calls.',
 actionPriority:technical&&(
  technical.collectionLimitations>0||technical.excludedOrCanonical>0||
  technical.siteMapProblems>0||technical.sourceOrCrawlerProblems>0
 )?'REPAIR_TECHNICAL_CRAWL_ERRORS':official.status==='OFFICIAL_UNCHANGED'?'TRACE_ACTUAL_YETI_DISCOVERY_AND_OWNER_URL_INSPECTION__INDEX_GROWTH_UNPROVEN':'REVIEW_DUPLICATE_AND_THIN_PRIORITY_REGION_CONTENT__VERIFY_OFFICIAL_DIAGNOSIS'
};
const safe=x=>x===null||x===undefined?'미확인':String(x);
const md=[
 '# 네이버 공식 색인·검색 성과표 (실제 측정과 자동 테스트 분리)',
 '',
 '- 생성: '+report.generatedAt,
 '- 웹사이트: '+baseline.site,
 '- 확보된 최신 공식 진단: '+(official.current?'사이트 소유자 보고 '+official.current.observedAt+' (실시간 API 조회 아님)':'미제공 — 증감 산정 금지'),
 '- 검색 노출/클릭 업데이트: '+safe(search.current?.updatedAt),
 '- 실제 수집 완료 수치: '+safe(supplied?.crawl?.completed)+' (소유자 제공 자료; 그래프 미확인 수치는 추정 금지)',
 '',
 '| 지표 | 기존 공식 또는 사용자 제공 기준 | 최신 확인값 | 변화 |',
 '|---|---:|---:|---:|',
 '| 정상 색인 | '+safe(official.baseline.indexed)+' | '+safe(official.current?.indexed)+' | '+safe(official.indexDelta)+' |',
 '| 수집제한 | '+safe(official.baseline.collectionLimited)+' | '+safe(official.current?.collectionLimited)+' | '+safe(official.collectionLimitedDelta)+' |',
 '| 색인제외 | '+safe(official.baseline.excluded)+' | '+safe(official.current?.excluded)+' | '+safe(official.excludedDelta)+' |',
 '| 검색 클릭 (30일) | '+safe(search.baseline.clicks)+' | '+(search.current?.approximate?'약 ':'')+safe(search.current?.clicks)+' | '+safe(search.clickDelta)+' |',
 '| 노출 (30일·기준 근사치) | 약 '+safe(search.baseline.impressionsApprox)+' | '+(search.current?.approximate?'약 ':'')+safe(search.current?.impressions)+' | '+safe(search.impressionsDeltaApprox)+' |',
 '| CTR (30일) | '+safe(search.baseline.ctrPercent)+'% | '+safe(search.current?.ctrPercent)+'% | '+(search.ctrDeltaPercentagePoints===undefined?'미확인':safe(search.ctrDeltaPercentagePoints))+'%p |',
 '',
 '**출처 제한:** URL TOP 표의 14개 표시 행은 공식 색인 14개라는 뜻이 아닙니다. 날짜가 확인되지 않은 과거 색인 주장도 공식 비교값에서 제외합니다. 클릭·노출 기준은 '+search.baseline.date+'의 사용자 제공 자료. 검색 클릭은 전화 상담 수가 아닙니다.',
 '',
 '## 검색 성과 개선 대기열 (별도 집계)',
 '',
 '- 자료 날짜: '+safe(report.searchEffectQueues.dataUpdatedAt)+' / '+safe(report.searchEffectQueues.window),
 '- 노출 무클릭 우선, 낮은 CTR 다음. TOP 목록 미포함은 노출 0이 아닙니다.',
 '',
 '| URL | 노출 | 클릭 | CTR | 우선순위 |',
 '|---|---:|---:|---:|---|',
 ...report.searchEffectQueues.documentCtrQueue.map(x=>'| '+x.path+' | '+safe(x.impressions)+' | '+safe(x.clicks)+' | '+safe(x.ctrPercent)+'% | '+x.priority+' |'),
 '',
 '| 핵심 검색어 | 개선 대상 허브 (실제 유입 URL 아님) | 노출 | 클릭 | CTR | 순위 | 전화클릭 |',
 '|---|---|---:|---:|---:|---:|---:|',
 ...report.searchEffectQueues.nationalHubQueue.map(x=>'| '+x.query+' | '+x.intendedHubPath+' | '+safe(x.impressions)+' | '+safe(x.clicks)+' | '+safe(x.ctrPercent)+(x.ctrPercent===null?'':'%')+' | '+safe(x.averagePosition)+' | '+safe(x.organicKeywordPhoneClicks)+' |'),
 '',
 '- 전화 클릭: '+(phoneSnapshot?'조회 '+phoneSnapshot.observedAt+' · 누적 '+phoneSnapshot.totalPhoneClicks+'회 · 오늘 '+phoneSnapshot.todayPhoneClicks+'회':'별도 운영 버튼 이벤트 자료 미확보')+'. 자연검색어별 전화 클릭은 확인되지 않습니다. 통화 연결·예약과 구분합니다.',
 '',
 '## 실제 서버 자동 검사 (공식 색인 통계 아님)',
 '',
 technical?'검사 URL '+safe(technical.checkedPages)+', 정상 '+safe(technical.cleanPages)+', 8개 사이트맵 중 운영 '+safe(technical.liveSitemaps)+', 수집제한 '+safe(technical.collectionLimitations)+', canonical/색인 차단 '+safe(technical.excludedOrCanonical)+'.':'운영 서버 검사 자료 없음 — 공식 색인 증가로 간주 금지.',
 quality?'지역 서비스 항목 '+safe(quality.reviewed)+', 추가 검토 '+safe(quality.needsReview)+', 이 기준 통과 '+safe(quality.fullyPassing)+'.':'지역 고유 콘텐츠 품질 자료 없음.',
 '',
 '## 판정',
 '',
 '- 공식 색인: **'+official.status+'**',
 '- 검색 클릭·노출: **'+search.status+'**',
 '- 개선 우선순위: **'+report.actionPriority+'**',
 '- 새 페이지 양산·허위 후기·반복 수집 요청으로 지표를 부풀리지 않습니다.',
 '- 네이버 서치어드바이저 > 사이트 진단의 실제 색인·수집제한·색인제외와 노출/클릭 리포트가 추가돼야 수치를 갱신할 수 있습니다.',
 ''
].join('\n');
fs.writeFileSync(path.join(root,'naver-official-scorecard.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(root,'naver-official-scorecard.md'),md);
console.log(JSON.stringify({officialStatus:official.status,baselineIndexed:official.baseline.indexed,currentIndexed:official.current?.indexed??null,indexDelta:official.indexDelta,searchStatus:search.status,technicalSample:technical?.checkedPages??null,qualityPending:quality?.needsReview??null}));
