'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const ROOT=__dirname,PORT=Number(process.env.PORT||3000),BRAND='전국대리운전',PHONE='1811-4294',SITE_NAME='전국대리운전';
const DEPLOY_SHA256=require('node:crypto').createHash('sha256').update(fs.readFileSync(__filename)).digest('hex');
// Keep /health available even if the optional analytics asset is absent from a deployment.
const TRAFFIC_ANALYTICS_SHA256=(()=>{try{return 'sha256-'+require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'assets/traffic-analytics.js'))).digest('hex').slice(0,16)}catch(_){return 'unavailable'}})();
const {matchingHistoryRegion,publicPlace,PROVINCE_ALIASES}=require('./lib/regional-history-evidence');
const {verifiedBroadRegionServiceKeys}=require('./lib/verified-broad-region-evidence');
const {buildVillagePrefixIndex,villageCandidatesForFields}=require('./lib/verified-village-candidates');
const {loadPublishedCases}=require('./lib/published-case-feed');
const {createBridge:createOriginalGuidanceBridge}=require('./lib/original-provincial-guidance-bridge.cjs');
const {canonicalForKeywordRecord,resolveRegionalKeywordVariant}=require('./lib/keyword-canonical-bridge');
const {createEngine:createLocalServiceEngine}=require('./data/smart24-region-automation/lib/engine');
const localServiceRegionHandler=createLocalServiceEngine(path.join(ROOT,'data/smart24-region-automation/data/regions.json'),path.join(ROOT,'data/smart24-region-automation/data/trips.json'));
const {createEnhancer:createLocalServiceEnhancer}=require('./data/smart24-region-automation/lib/enhance');
const localServiceEvidenceForPath=createLocalServiceEnhancer(path.join(ROOT,'data/smart24-region-automation/data/regions.json'),path.join(ROOT,'data/smart24-region-automation/data/trips.json'));
const {stripPersonVehicleImages,isSafeVisual}=require('./lib/visual-policy');
const regionalScenicPhotos=require('./lib/regional-scenic-photos.cjs');
const {removeRetiredHomepageCopy}=require('./lib/homepage-copy');
const {observeCrawlerRequest}=require('./lib/crawler-observability');
const {handlePublicImage}=require('./lib/public-image-assets.cjs');
const {canonicalHostDecision}=require('./lib/canonical-host.cjs');
const serviceKeywordEntry=require('./lib/service-keyword-entry');
const {normalizeSeoHead}=require('./lib/seo-head-guard.cjs');
const keywordExpansion=require('./lib/keyword-card-expansion');
const regionalBlogKeywords=require('./lib/regional-blog-keywords');
const exactKeywordCard=require('./lib/exact-keyword-card');
const {createNationwideLocalityExplorer}=require('./lib/nationwide-locality-explorer');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=p=>JSON.parse(fs.readFileSync(path.join(ROOT,p),'utf8'));
// Each canonical URL has exactly one discovery-feed owner. New sitemap URLs
// must be assigned in this registry before they can be advertised.
const sitemapOwnerByPath=load('data/sitemap-url-owners.json');
const verifiedPriorityLastmod=load('data/verified-priority-lastmod.json').entries;
const ownerEvidenceSnippetPaths=new Set(['owner-rural-sitemap-20261129','owner-dong-sitemap-20261129','owner-numbered-dong-sitemap-20261129','owner-december-sitemap-20261204','owner-december-sitemap-20261205'].flatMap(n=>load('data/'+n+'.json').paths));
const sitemapOwnershipFeeds=new Set([
 '/sitemap-priority.xml','/sitemap.xml','/sitemap-reviewed-routes.xml','/sitemap-focused-regions.xml',
 '/sitemap-verified-regions.xml','/sitemap-regional-guides.xml','/sitemap-gyeongnam-guides.xml',
 '/sitemap-chungnam-port-guides.xml','/sitemap-published.xml','/sitemap-taksong.xml','/sitemap-daeri.xml',
 '/sitemap-coast.xml','/sitemap-locality-evidence.xml','/sitemap-localities-province.xml','/sitemap-localities-city.xml',
 '/sitemap-localities-county.xml','/sitemap-localities-district.xml',
 ...Array.from({length:6},(_,i)=>'/sitemap-history-'+(i+1)+'.xml')
]);
// These XML feeds use startup-loaded source data. Cache only the final filtered XML for a bounded set of known paths, and invalidate if the raw XML changes.
const knownSitemapPaths=new Set([...sitemapOwnershipFeeds,'/sitemap-all.xml','/sitemap-history.xml']);
const finalSitemapXmlCache=new Map();
const {fingerprintCuratedRegionSources}=require('./lib/curated-region-sources-fingerprint');
const CURATED_REGION_FINGERPRINT=fingerprintCuratedRegionSources(ROOT);
const baseRegions=load('data/regions.json').regions||[];
function loadLegalRegions(){
 const folder=path.join(ROOT,'data/legal-regions');
 if(!fs.existsSync(folder))return baseRegions;
 const files=fs.readdirSync(folder).filter(n=>/^\d{2}\.json$/.test(n)).sort();
 if(files.length!==17)throw Error('Incomplete nationwide region files: '+files.length+'/17');
 const regions=[],byFull=new Map();
 for(const file of files){
  const doc=JSON.parse(fs.readFileSync(path.join(folder,file),'utf8'));
  for(const full of doc.full_names){
   if(byFull.has(full))continue;
   const parts=full.split(' '),name=parts.at(-1),parentFull=parts.slice(0,-1).join(' ');
   const parent=byFull.get(parentFull);
   if(parts.length>1&&!parent)throw Error('Missing parent for '+full);
   const level=parts.length===1?'시도':/리$/.test(name)?'리':/읍$/.test(name)?'읍':/면$/.test(name)?'면':/구$/.test(name)?'구':/군$/.test(name)?'군':/시$/.test(name)?'시':'동';
   const region={name,slug:'area-'+(regions.length+1),level,parent_name:parent?.name||'대한민국',parent_slug:parent?.slug||null,full_name:full,services:['daeri','taksong','daily']};
   regions.push(region);byFull.set(full,region);
  }
 }
 return regions;
}
const regions=loadLegalRegions();
const regionByFullName=new Map(regions.map(r=>[r.full_name,r]));
const priorityRegionalPages=load('data/priority-regions.json').pages;
const naverPriorityShortMeta=load('data/naver-priority-meta-80-20261116.json').pages;
const naverPriorityShortMetaByPath=new Map(naverPriorityShortMeta.map(x=>[x.path,x.description]));
if(naverPriorityShortMeta.length!==16||naverPriorityShortMetaByPath.size!==16||
 naverPriorityShortMeta.some(x=>!x.path.startsWith('/')||!x.path.endsWith('/')||Array.from(x.description).length>80))
 throw Error('Invalid 80-character Naver priority metadata registry');

const serviceTopicBenchmark=load('data/manus-service-url-benchmark-20261116.json');
const innovationCity100=load('data/innovation-city-100.json').entries;
const {getFocus:innovationSearchFocus,matchesFocus:matchesInnovationFocus,findFocus:findInnovationFocus,areas:innovationFocusAreas,entries:innovationFocusEntries}=require('./lib/innovation-search-focus');
const naverFocus50=load('data/naver-regional-focus-50.json').priority;
const naverFocusNext50=load('data/naver-regional-focus-next-50.json').priority;
const naverFocusThird50=load('data/naver-regional-focus-third-50.json').priority;
const naverFocusFourth50=load('data/naver-regional-focus-fourth-50.json').priority;
const naverFocusFifthTaksong50=load('data/naver-regional-focus-fifth-taksong-50.json').priority;
const naverFocusFifthDaeri50=load('data/naver-regional-focus-fifth-daeri-50.json').priority;
const naverFocusSixth100=load('data/naver-regional-focus-sixth-100.json').priority;
const naverFocusSeventh100=load('data/naver-regional-focus-seventh-100.json').priority;
const naverFocusEighth100=load('data/naver-regional-focus-eighth-100.json').priority;
const naverFocusNinth100=load('data/naver-regional-focus-ninth-100.json').priority;
const naverFocusTenth100=load('data/naver-regional-focus-tenth-100.json').priority;
const naverFocusEleventhTaksong50=load('data/naver-regional-focus-eleventh-taksong-50.json').priority;
const naverFocusEleventhDaeri50=load('data/naver-regional-focus-eleventh-daeri-50.json').priority;
const naverFocusTwelfthTaksong100=load('data/naver-regional-focus-twelfth-taksong-100.json').priority;
const naverFocusTwelfthDaeri100=load('data/naver-regional-focus-twelfth-daeri-100.json').priority;
const naverFocusThirteenthTaksong100=load('data/naver-regional-focus-thirteenth-taksong-100.json').priority;
const naverFocusThirteenthDaeri100=load('data/naver-regional-focus-thirteenth-daeri-100.json').priority;
const naverFocusFourteenthTaksong100=load('data/naver-regional-focus-fourteenth-taksong-100.json').priority;
const naverFocusFourteenthDaeri100=load('data/naver-regional-focus-fourteenth-daeri-100.json').priority;
const naverFocusFifteenthTaksong100=load('data/naver-regional-focus-fifteenth-taksong-100.json').priority;
const naverFocusFifteenthDaeri100=load('data/naver-regional-focus-fifteenth-daeri-100.json').priority;
const naverFocusSixteenthTaksong100=load('data/naver-regional-focus-sixteenth-taksong-100.json').priority;
const naverFocusSixteenthDaeri100=load('data/naver-regional-focus-sixteenth-daeri-100.json').priority;
const naverFocusSeventeenthTaksong100=load('data/naver-regional-focus-seventeenth-taksong-100.json').priority;
const naverFocusSeventeenthDaeri100=load('data/naver-regional-focus-seventeenth-daeri-100.json').priority;
const naverFocusEighteenthTaksong100=load('data/naver-regional-focus-eighteenth-taksong-100.json').priority;
const naverFocusEighteenthDaeri100=load('data/naver-regional-focus-eighteenth-daeri-100.json').priority;
const naverFocusNineteenthTaksong100=load('data/naver-regional-focus-nineteenth-taksong-100.json').priority;
const naverFocusNineteenthDaeri100=load('data/naver-regional-focus-nineteenth-daeri-100.json').priority;
const naverFocusTwentiethTaksong100=load('data/naver-regional-focus-twentieth-taksong-100.json').priority;
const naverFocusTwentiethDaeri100=load('data/naver-regional-focus-twentieth-daeri-100.json').priority;
const naverFocusTwentyFirstTaksong100=load('data/naver-regional-focus-twenty-first-taksong-100.json').priority;
const naverFocusTwentyFirstDaeri100=load('data/naver-regional-focus-twenty-first-daeri-100.json').priority;
const naverFocus2900=[...naverFocus50,...naverFocusNext50,...naverFocusThird50,...naverFocusFourth50,...naverFocusFifthTaksong50,...naverFocusFifthDaeri50,...naverFocusSixth100,...naverFocusSeventh100,...naverFocusEighth100,...naverFocusNinth100,...naverFocusTenth100,...naverFocusEleventhTaksong50,...naverFocusEleventhDaeri50,...naverFocusTwelfthTaksong100,...naverFocusTwelfthDaeri100,...naverFocusThirteenthTaksong100,...naverFocusThirteenthDaeri100,...naverFocusFourteenthTaksong100,...naverFocusFourteenthDaeri100,...naverFocusFifteenthTaksong100,...naverFocusFifteenthDaeri100,...naverFocusSixteenthTaksong100,...naverFocusSixteenthDaeri100,...naverFocusSeventeenthTaksong100,...naverFocusSeventeenthDaeri100,...naverFocusEighteenthTaksong100,...naverFocusEighteenthDaeri100,...naverFocusNineteenthTaksong100,...naverFocusNineteenthDaeri100,...naverFocusTwentiethTaksong100,...naverFocusTwentiethDaeri100,...naverFocusTwentyFirstTaksong100,...naverFocusTwentyFirstDaeri100];
const blogHashtagArticles=load('data/blog-hashtags-priority.json').articles;
if(blogHashtagArticles.length!==30||new Set(blogHashtagArticles.map(x=>x.slug)).size!==30||
 blogHashtagArticles.some(x=>!/^[-a-z0-9]+$/.test(x.slug)||x.tags.length!==30||new Set(x.tags).size!==30))
 throw Error('Invalid regional blog 30-hashtag collection');
const blogHashtagArticlePaths=blogHashtagArticles.map(x=>'/blog/daeri-regions/'+x.slug+'/');
const seoulEditorialGroups=load('data/seoul-taksong-editorial.json').groups;
const publishedBlogPosts=load('blog/posts.json').filter(p=>p&&typeof p.title==='string'&&/^https:\/\/blog\.naver\.com\/wjdtnr4757\/\d+$/.test(p.url));

const publishedBlogById=new Map(publishedBlogPosts.map(p=>[String(p.id),p]));

const priorityOriginals=load('data/seo-reviewed-local-originals-20261116.json').items;
const prioritySearchQuestions=load('data/priority-search-questions-20261116.json').items;
const prioritySearchQuestionsByKey=new Map(prioritySearchQuestions.map(entry=>[entry.kind+'|'+entry.region,entry]));
if(prioritySearchQuestions.length!==7||prioritySearchQuestionsByKey.size!==7||prioritySearchQuestions.some(x=>x.questions.length!==2||!x.relatedPath||!x.tableIntro||!x.scopeNote||!x.relatedLabel||x.scenarios?.length!==3||x.scenarios.some(s=>!s.scenario||!s.location||!s.prepare)))
 throw Error('Invalid seven priority search question guides');
function prioritySearchQuestionMarkup(region,kind){
 const record=prioritySearchQuestionsByKey.get(kind+'|'+region);
 if(!record)return '';
 const items=record.questions.map(({q,a})=>'<div><h3>'+esc(q)+'</h3><p>'+esc(a)+'</p></div>').join('');
 // Distinct local decision scenarios describe useful intake checks rather
 // than asserting completed rides, fixed fares or permanent local drivers.
 // Render server-side HTML so search visitors and crawlers see the same facts.
 const scenarioRows=record.scenarios.map(({scenario,location,prepare})=>
  '<tr><th scope="row">'+esc(scenario)+'</th><td>'+esc(location)+'</td><td>'+esc(prepare)+'</td></tr>').join('');
 const scenarioTable='<div id="priority-scenario-guide-20261117" class="priority-scenario-guide">'+
  '<h3>'+esc(region)+' 출발 상황별 차량 위치·예약 확인표</h3>'+
  '<p>'+esc(record.tableIntro)+'</p>'+
  '<div style="overflow-x:auto"><table><caption>'+esc(region)+' '+(kind==='taksong'?'자동차탁송':'대리운전')+
  ' 상담 전 구분할 사항</caption><thead><tr><th scope="col">출발 상황</th><th scope="col">현장 위치·권한 확인</th><th scope="col">상담 시 전달할 정보</th></tr></thead><tbody>'+
  scenarioRows+'</tbody></table></div></div>';
 return '<section id="priority-search-questions-20261116" aria-label="'+esc(region)+' 예약 전 질문과 답변"><h2>'+esc(region)+' '+(kind==='taksong'?'자동차탁송':'대리운전')+' 예약 전 자주 확인하는 사항</h2>'+items+scenarioTable+
  '<p><a href="'+esc(record.relatedPath)+'">'+esc(record.relatedLabel)+'</a> · <a href="/fare/?service='+kind+'">예상요금 조회</a> · <a href="tel:18114294">상담 1811-4294</a></p>'+
  '<p>'+esc(record.scopeNote)+'</p></section>';
}

const priorityOriginalsByKey=new Map();
for(const x of priorityOriginals){
 const post=publishedBlogById.get(String(x.post_id));
 if(!post)throw Error('Curated source article missing: '+x.post_id);
 const key=x.kind+'|'+x.region;
 const row=priorityOriginalsByKey.get(key)||[];
 row.push({post,note:x.note,scope:x.scope});
 priorityOriginalsByKey.set(key,row);
}
// Source articles and completed ride records have separate evidence standards.
// The reviewed city guide must never be presented as a verified district ride.
function priorityOriginalSourceMarkup(region,kind,inHub=false){
 const entries=priorityOriginalsByKey.get(kind+'|'+region)||[];
 if(!entries.length)return '';
 const items=entries.map(({post,note})=>'<li><a href="'+esc(post.url)+'" rel="noopener noreferrer" target="_blank">'+
  esc(post.title)+'</a><p>'+esc(note)+'</p></li>').join('');
 return inHub
  ?'<div class="innovation-originals"><h3>지역 관련 공개 원문</h3><ul>'+items+'</ul>'+
   '<p>도시 전체 안내는 혁신도시 특정 장소의 완료 운행 증빙과 구분합니다.</p></div>'
  :'<section id="priority-original-sources"><h2>'+esc(region)+' '+(kind==='daeri'?'대리운전':'자동차탁송')+
   ' 확인 가능한 블로그 원문</h2><p>공개 원문을 확인할 수 있도록 연결했습니다. 다른 서비스·인접 지역 자료는 이 지역의 완료 운행후기로 계산하지 않습니다. 실제 완료 운행기록은 별도 기록에서 확인합니다.</p><ul>'+
   items+'</ul><p><a href="/reviews/verified/">검증된 완료 운행기록 보기</a> · '+
   (region==='부산광역시 기장군'?'<a href="/taksong/busan/">부산탁송 전체 안내</a>':
    '<a href="/region/innovation-cities/">세종·혁신도시 지역 안내</a>')+'</p></section>';
}

const priorityBlogLinksByKey=new Map(load('data/priority-blog-links.json').pages.map(p=>[p.kind+'|'+p.region,p]));
const daeriBlogEditorial=require('./lib/daeri-blog-editorial');
const daeriTravelGuides=require('./lib/daeri-travel-guides');
const foodTravelMap=require('./lib/food-travel-map');
const priorityByKey=new Map(priorityRegionalPages.map(x=>[x.kind+'|'+x.region,x]));
const focus50ByKey=new Map(naverFocus2900.map(x=>[x.kind+'|'+x.region,x]));
if(naverFocus50.length!==50||naverFocusNext50.length!==50||naverFocusThird50.length!==50||naverFocusFourth50.length!==50||naverFocusFifthTaksong50.length!==50||naverFocusFifthDaeri50.length!==50||naverFocusSixth100.length!==100||naverFocusSeventh100.length!==100||naverFocusEighth100.length!==100||naverFocusNinth100.length!==100||naverFocusTenth100.length!==100||naverFocusEleventhTaksong50.length!==50||naverFocusEleventhDaeri50.length!==50||naverFocusTwelfthTaksong100.length!==100||naverFocusTwelfthDaeri100.length!==100||naverFocusThirteenthTaksong100.length!==100||naverFocusThirteenthDaeri100.length!==100||naverFocusFourteenthTaksong100.length!==100||naverFocusFourteenthDaeri100.length!==100||naverFocusFifteenthTaksong100.length!==100||naverFocusFifteenthDaeri100.length!==100||naverFocusSixteenthTaksong100.length!==100||naverFocusSixteenthDaeri100.length!==100||naverFocusSeventeenthTaksong100.length!==100||naverFocusSeventeenthDaeri100.length!==100||naverFocusEighteenthTaksong100.length!==100||naverFocusEighteenthDaeri100.length!==100||naverFocusNineteenthTaksong100.length!==100||naverFocusNineteenthDaeri100.length!==100||naverFocusTwentiethTaksong100.length!==100||naverFocusTwentiethDaeri100.length!==100||naverFocusTwentyFirstTaksong100.length!==100||naverFocusTwentyFirstDaeri100.length!==100||naverFocus2900.length!==2900||
 focus50ByKey.size!==2900||new Set(naverFocus2900.map(x=>x.keyword)).size!==2900||
 naverFocus2900.some(x=>!['taksong','daeri'].includes(x.kind)||!regionByFullName.has(x.region)||
  !x.keyword||!x.topic||!x.pickup||!x.handover||
  (x.related&&!/^\/(?:service|business|fare|route-taksong|special|daeri|taksong)\/[a-z0-9\-/]*$/.test(x.related))))
 throw Error('Invalid 2900 curated regional SEO entries (twenty-first batch: 100 new localities × 2 services)');
if(priorityRegionalPages.length<27||priorityByKey.size!==priorityRegionalPages.length)throw Error('Invalid or duplicate priority regional pages: '+priorityRegionalPages.length+' entries, '+priorityByKey.size+' unique');
for(const guide of priorityRegionalPages){
 if(!['daeri','taksong'].includes(guide.kind)||!regions.some(r=>r.full_name===guide.region)||!guide.topic||!guide.detail)
  throw Error('Invalid priority region entry: '+JSON.stringify([guide.kind,guide.region]));
}

const bySlug=new Map(regions.map(r=>[r.slug,r]));
const childrenByParent=new Map();
for(const r of regions){if(!r.parent_slug)continue;const a=childrenByParent.get(r.parent_slug)||[];a.push(r);childrenByParent.set(r.parent_slug,a)}

// Stable readable paths, derived from the existing legal-administrative hierarchy.
const romanInitial=['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h'];
const romanMedial=['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i'];
const romanFinal=['','k','k','k','n','n','n','t','l','k','m','p','l','l','p','l','m','p','p','t','t','ng','t','t','k','t','p','t'];
function romanizeKorean(value){return [...String(value)].map(ch=>{const n=ch.charCodeAt(0)-44032;if(n<0||n>=11172)return /[a-z0-9]/i.test(ch)?ch.toLowerCase():'-';const initial=Math.floor(n/588),medial=Math.floor(n%588/28),final=n%28;return romanInitial[initial]+romanMedial[medial]+romanFinal[final]}).join('').replace(/-+/g,'-').replace(/^-|-$/g,'')}
const romanOverrides={'서울특별시':'seoul','부산광역시':'busan','인천광역시':'incheon','대구광역시':'daegu','광주광역시':'gwangju','대전광역시':'daejeon','울산광역시':'ulsan','세종특별자치시':'sejong','경기도':'gyeonggi','강원특별자치도':'gangwon','충청북도':'chungbuk','충청남도':'chungnam','전북특별자치도':'jeonbuk','전라남도':'jeonnam','경상북도':'gyeongbuk','경상남도':'gyeongnam','제주특별자치도':'jeju','강화군':'ganghwa-gun','강화읍':'ganghwa-eup','불은면':'bureun-myeon'};
const byPath=new Map();
const pathBySlug=new Map();
for(const r of regions){const parentPath=r.parent_slug?pathBySlug.get(r.parent_slug):'';const suffixMatch=r.name.match(/^(.*?)(특별자치시|특별시|광역시|특별자치도|자치도|도|시|군|구|읍|면|동|리)$/);
 const suffixLabels={'특별자치시':'si','특별시':'si','광역시':'si','특별자치도':'do','자치도':'do','도':'do','시':'si','군':'gun','구':'gu','읍':'eup','면':'myeon','동':'dong','리':'ri'};
 const segment=romanOverrides[r.name]||(suffixMatch&&suffixMatch[1]?romanizeKorean(suffixMatch[1])+'-'+suffixLabels[suffixMatch[2]]:romanizeKorean(r.name));const proposed=(parentPath?parentPath+'/':'')+segment;const unique=byPath.has(proposed)?proposed+'-'+r.slug:proposed;pathBySlug.set(r.slug,unique);byPath.set(unique,r)}
function servicePath(r,kind){return '/'+kind+'/'+pathBySlug.get(r.slug)+'/'}
// Immutable source-backed metadata: preserve the first matching entry by path.
const priorityMetadataByPath=new Map();
for(const entry of priorityRegionalPages){
 const region=regionByFullName.get(entry.region);
 if(!region)continue;
 const route=servicePath(region,entry.kind);
 if(!priorityMetadataByPath.has(route))priorityMetadataByPath.set(route,entry);
}
const sourceGuidanceBridge=createOriginalGuidanceBridge({daeri:naverFocusTwentiethDaeri100,taksong:naverFocusTwentiethTaksong100,regionByFullName,servicePath,esc});
const nationwideExplorer=createNationwideLocalityExplorer({regions,bySlug,childrenByParent,servicePath,escapeHtml:esc});
const LOCALITY_EXPLORER_REVISION='sha256-'+require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'lib/nationwide-locality-explorer.js'))).digest('hex').slice(0,16);
const nationwideTruckTaksong=require('./lib/nationwide-truck-taksong.cjs').create({regions,servicePath,esc,nationwideExplorer});
const regionalCommercialVehicles=require('./lib/regional-commercial-truck-bus-taksong.cjs').create({regions,regionByFullName,servicePath,esc,nationwideExplorer});
const gangwonPrioritySearch=require('./lib/gangwon-priority-search-20261129.cjs');
const gangwonFoodPortDaeri=require('./lib/gangwon-food-port-daeri-20261129.cjs').create({regionByFullName,servicePath,esc});
const gangwonZoneSeo=require('./lib/gangwon-zone-seo-20261129.cjs').create({regionByFullName,servicePath,esc});
const ruralDiscovery=require('./lib/nationwide-rural-discovery-20261129.cjs').create({regionByFullName,servicePath,owners:sitemapOwnerByPath,esc});
function resolveRegionalCardKeyword(query){
 const gangwon=gangwonPrioritySearch.resolve(query,regionByFullName,servicePath)||gangwonPrioritySearch.paradise(query,regionByFullName,servicePath)||gangwonFoodPortDaeri.resolve(query)||gangwonZoneSeo.resolve(query);
 if(gangwon)return gangwon;
 const focus=findInnovationFocus(query);
 const region=focus&&regionByFullName.get(focus.region);
 if(region)return {region,kind:focus.kind,url:servicePath(region,focus.kind)};
 const normalized=keywordExpansion.normalizeCompanyKeyword(query);
 const combinedChoices=nationwideExplorer.combinedBookingChoices(query);
 if(combinedChoices){
  const specialist=ganghwaLocalIntent.resolve(query);
  const matched=specialist&&specialist.match(/^\/(daeri|taksong)\/(.+)\/$/);
  const locality=matched&&byPath.get(matched[2]);
  if(locality&&matched[1]===combinedChoices.kind)return {region:locality,kind:matched[1],canonical:specialist,url:specialist};
 }
 return nationwideExplorer.resolve(query)||nationwideExplorer.resolvePlaceCategory(normalized);
}


const {localitySearchDescription,localityBookingDescription,bookingPlace,pickupAnswer,pickupAnswerId}=require('./lib/locality-source-evidence.cjs');
const localityEvidenceGuide=require('./lib/locality-evidence-guide-20261127.cjs').create({rows:naverFocus2900,regions,servicePath,esc,historyFor:(r,kind)=>cachedRegionalRideLookups(r,kind).regionalBatchMatches,publicEvidenceFor:(r,kind)=>regionalPublicEvidence(r,kind,cachedRegionalRideLookups(r,kind).matches,regionalServiceEvidence(r,kind)),publishedPosts:publishedBlogPosts});
const sitemapBookingPlaces=load('data/sitemap-owned-location-references.json');
function naverFocus50Guide(r,kind){
 const info=focus50ByKey.get(kind+'|'+r.full_name);
 if(!info)return '';
 const related=kind==='taksong'
  ?[['장거리 차량탁송','/service/long-distance-taksong/'],['중고차·매매차량 인수','/business/used-car/'],['정비·서비스센터 차량 인계','/service/taksong-purpose/']]
  :[['골프장 대리운전','/service/golf/'],['법인카드·법인 대리운전','/service/corporate/'],['일일기사·왕복 대기','/service/daily-driver/']];
 const name=r.full_name,kindLabel=kind==='taksong'?'차량탁송':'대리운전';
 // Preserve original editorial data on disk; do not publish repeated source-copy paragraphs in the duplicate cohort.
 const body=info.bookingBody || info;
 const showBody=Boolean(info.bookingBody) || !localityEvidenceGuide.suppressed.has(kind+'|'+r.full_name);
 const place=sitemapBookingPlaces[kind+'|'+name];
 const locationLink=place?'<p class="booking-location-reference">위치 확인 자료 · <a href="'+esc(place.source)+'">'+esc(place.name)+'</a>'+
  (place.address?' · '+esc(place.address):'')+(place.date?' (자료 기준 '+esc(place.date)+')':'')+'</p>':'';
 const intro=showBody?'<p>'+esc(body.pickup)+'</p><p>'+esc(body.handover)+'</p>':'';
 // Offer the existing companion service only for the exact same official locality.
 // The opposite-service topic is a source guide, never a new trip or verified facility.
 const otherKind=kind==='taksong'?'daeri':'taksong';
 const otherLabel=otherKind==='taksong'?'차량탁송':'대리운전';
 const companion=focus50ByKey.get(otherKind+'|'+name);
 const companionLink=companion&&companion.region===name&&companion.kind===otherKind?
  '<p>'+esc(kindLabel)+'과 다른 이용 형태: <a href="'+esc(servicePath(r,otherKind))+'">'+esc(companion.keyword+' · '+companion.topic)+'</a></p>':'';
 const bookingChoice='<p>'+esc(name)+'에서 '+(kind==='taksong'?'차량만 보내는 경우에는 인수·인계 담당자와 키 전달 권한을 확인합니다. 고객도 함께 이동해야 한다면 대리운전 조건을 먼저 상담하세요.':'고객이 차량과 함께 이동할 경우 최종 하차지와 경유 순서를 정합니다. 차량만 다른 지역으로 보내려면 차량탁송 조건을 먼저 상담하세요.')+' 실제 주소와 이용 시간으로 견적과 기사 수급을 확인합니다.</p>'+companionLink;

 // The same regional response already renders exact, reviewed source mappings
 // and verified ride matches separately. A short locality substring in a blog
 // title cannot disambiguate homonymous dong/ri or establish a completed ride.
 // Keep this customer guide editorial and use the exact region-id search below.
 return '<section id="naver-focus50-local-guide" aria-label="'+esc(name+' '+kindLabel)+' 지역 상황별 실제 이용 안내">'+
  '<h2>'+(info.bookingBody?esc(body.topic):esc(info.keyword)+' · '+esc(info.topic))+'</h2>'+
  '<h3>이 지역에서 차량 위치를 확인할 때</h3>'+intro+locationLink+localityEvidenceGuide.render(r,kind,{includePickupAnswer:!['시도','시','군','구','읍','면','동','리'].includes(r.level)})+
  '<h3>예약 전에 필요한 정보</h3>'+bookingChoice+'<p>지역 지점 설치나 기사 상주, 예약 확정 또는 완료 운행을 뜻하지 않습니다.</p>'+
  '<p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">'+esc(name+' 출발 '+kindLabel)+' 예상요금</a> · '+
  '<a href="/fare/?service='+kind+'&amp;to='+encodeURIComponent(name)+'">'+esc(name+' 도착 '+kindLabel)+' 예상요금</a> · '+
  '<a href="/reviews/history/?kind='+kind+'&amp;region='+encodeURIComponent(r.slug)+'">이 행정구역의 실제 운행기록 검색</a> · '+
  '<a href="tel:18114294">상담 1811-4294</a></p>'+
  '<nav aria-label="'+esc(info.keyword)+' 관련 이용 방식"><p>'+
   related.map(([title,url])=>'<a href="'+url+'">'+esc(title)+'</a>').join(' · ')+
   (info.related?' · <a href="'+info.related+'">'+esc(kindLabel)+' 관련 서비스 상세 안내</a>':'')+
   ' · <a href="/recruit/'+kind+'/">'+(kind==='taksong'?'탁송기사모집':'대리기사모집')+' 지원 안내</a>'+
   '</p></nav></section>';
}
function naverFocus50Hub(kind){
 // Stop advertising all 2,900 machine-expanded keyword candidates directly
 // from high-authority national pages. Preserve search access to every region,
 // but link only the original 150 editorial guide candidates and the 59
 // separately reviewed regional guides until real Naver indexing improves.
 const selected=[...new Map([
  ...priorityRegionalPages,...naverFocus50,...naverFocusNext50,...naverFocusThird50
 ].filter(x=>x.kind===kind).map(x=>[x.kind+'|'+x.region,x])).values()];
 const grouped=new Map();
 for(const entry of selected){
  const p=entry.region.split(' ')[0];
  if(!grouped.has(p))grouped.set(p,[]);
  grouped.get(p).push(entry);
 }
 const label=kind==='taksong'?'자동차탁송':'대리운전';
 const directory=[...grouped].map(([province,entries])=>
  '<div><h3>'+esc(province)+' 지역</h3><p>'+entries.map(entry=>{
   const r=regionByFullName.get(entry.region);
   return '<a href="'+servicePath(r,kind)+'">'+esc(entry.keyword)+'</a>';
  }).join(' · ')+'</p></div>'
 ).join('');
 return renderEvidenceDirectory(kind,archiveEvidenceDirectory,{servicePath,esc})+
  sourceGuidanceBridge.national(kind)+
  '<section id="naver-focused-regional-discovery" aria-label="기존 검토 지역 '+selected.length+'개 '+label+' 안내 연결">'+
  '<h2>'+label+' 주요 지역 서비스 직접 찾기</h2>'+
  '<p>시·군·구별 차량 인수 장소와 예약 조건을 확인할 수 있는 기존 상세 페이지입니다. 지역별 별도 지점 설치나 기사 상주를 의미하지 않습니다.</p>'+
  directory+'</section>';
}


// Hand-curated next-region routes are selected for customer utility, not as keyword spam.
// Keep related links on only ten main taksong pages, with distinct factual guidance.
const regionalJourneyPlans=load('data/region-journey-links.json').pages;
const regionalJourneyByPath=new Map(regionalJourneyPlans.map(x=>[x.path,x]));
const realTaksongPaths=new Set(regions.map(r=>servicePath(r,'taksong')));
if(regionalJourneyPlans.length!==10||regionalJourneyByPath.size!==regionalJourneyPlans.length)
 throw Error('Invalid curated regional journey groups');
for(const entry of regionalJourneyPlans){
 const region=regionByFullName.get(entry.region);
 if(!region||servicePath(region,'taksong')!==entry.path||!entry.heading||!entry.summary||!Array.isArray(entry.related)||entry.related.length<2||!Array.isArray(entry.faq)||entry.faq.length!==2||entry.faq.some(q=>!q.question||!q.answer||q.answer.length<55))
  throw Error('Invalid journey region: '+entry.region);
 if(!Array.isArray(entry.handover)||entry.handover.length!==3||entry.handover.some(x=>typeof x!=='string'||x.length<25)||
    !Array.isArray(entry.originals)||entry.originals.length!==2||new Set(entry.originals.map(x=>x.id)).size!==2||
    entry.originals.some(x=>!/^\d{12}$/.test(String(x.id))||!publishedBlogById.has(String(x.id))||typeof x.note!=='string'||x.note.length<25))
  throw Error('Invalid source-backed regional article references: '+entry.path);
 const seen=new Set();
 for(const link of entry.related){
  if(!realTaksongPaths.has(link.path)||link.path===entry.path||seen.has(link.path)||!link.label||!link.reason)
   throw Error('Invalid related region link: '+entry.path+' -> '+link.path);
  seen.add(link.path);
 }
}
const gangwonInlandGuides = {
  "정선군": [
    [
      "정선",
      "사북",
      "강원랜드"
    ],
    "강원랜드 대리운전 예약은 정선 사북·고한에서 출발하는 고객의 실제 차량 위치와 도착지를 기준으로 상담합니다. 새벽 귀가 시 건물 출입구와 주차층, 횡성·원주 등 도착지, 경유지와 희망 출발 시각을 알려 주세요. 장거리 운행 예상요금과 카드결제 가능 여부는 출발 전에 1811-4294로 확인해 주세요.",
    "사북에서 차량만 보내는 경우 키를 넘길 분과 목적지에서 차를 받을 분의 인계 가능 시간을 맞춰 주세요."
  ],
  "태백시": [
    [
      "태백"
    ],
    "태백산 산행 뒤 식당으로 이동했다면 차량이 탐방 주차장에 있는지 식당에 있는지 먼저 알려 주세요.",
    "산행 중 차를 옮길 때는 등산을 시작한 주차장과 하산 후 차량을 찾을 주차장을 각각 지정해 주세요."
  ],
  "영월군": [
    [
      "영월"
    ],
    "청령포 관람 후 식사하셨다면 영월읍 식당 이름과 차를 주차한 곳을 함께 알려 주세요.",
    "영월읍에서 외곽 숙소로 차를 보낼 때는 숙소 진입로와 키를 받아 줄 분을 확인해 주세요."
  ],
  "원주시": [
    [
      "원주"
    ],
    "단계동 식당에서 귀가할 때 차량이 인근 유료주차장에 있다면 주차장 입구를 만남 장소로 정해 주세요.",
    "문막 출발 차량을 원주 시내 정비센터에 맡길 때는 센터 접수 시간과 인수 담당자를 확인해 주세요."
  ],
  "춘천시": [
    [
      "춘천"
    ],
    "명동 닭갈비거리에서 식사하셨다면 식당에서 기사와 만날지 차를 둔 주차장에서 만날지 정해 주세요.",
    "강촌 숙소에서 차를 보낼 때는 퇴실 뒤 키 인계가 가능한지, 춘천 시내 수령인이 언제 도착하는지 확인해 주세요."
  ],
  "홍천군": [
    [
      "홍천"
    ],
    "홍천읍 식당과 서면 숙소는 출발 위치가 다릅니다. 서울 방면 장거리 운행은 차가 있는 읍·면과 희망 출발 시각을 함께 알려 주세요.",
    "홍천 외곽 펜션에 차를 두고 이동했다면 관리자가 차량 키를 보관하고 있는지 인수 전에 확인해 주세요."
  ],
  "평창군": [
    [
      "평창",
      "대관령",
      "진부",
      "오대산"
    ],
    "대관령면 숙소, 진부면 식당, 오대산 탐방 주차장 중 차량이 있는 곳을 알려 주세요. 산행 뒤 식당으로 이동했더라도 기사와 만날 곳은 차를 둔 위치를 기준으로 정합니다.",
    "오대산 산행 전후 차량을 옮기거나 진부에서 대관령 숙소로 보낼 때는 실제 주차장 이름과 도착지 키 수령 방식을 정해 주세요."
  ]
};

function gangwonInlandNavigation(r, kind) {
 if (r.full_name !== '강원특별자치도 ' + r.name) return '';
 const guide = gangwonInlandGuides[r.name];
 if (!guide || !['daeri','taksong'].includes(kind)) return '';
 const isDaeri = kind === 'daeri';
 const label = isDaeri ? '대리운전' : '탁송';
 const other = isDaeri ? 'taksong' : 'daeri';
 const [places, driverNote, transferNote] = guide;
 const labels = places.map(place => esc(place + label));
 return '<section><h2>' + labels.join(' · ') + '</h2><p>' + esc(isDaeri ? driverNote : transferNote) + '</p><p><a href="' + esc(servicePath(r,other)) + '">' + esc(places[0]) + (isDaeri ? '탁송 차량 인계 안내' : '대리운전 귀가 안내') + '</a></p></section>';
}

const jeonnamPickup = new Map([
 [
  "목포시",
  [
   "목포항 여객터미널",
   "승선 전에 차량을 맡길 수 있는 시각",
   "항구 식당에서 차량을 세운 주차장 입구"
  ]
 ],
 [
  "여수시",
  [
   "돌산읍",
   "숙소 퇴실 전 열쇠를 넘길 장소",
   "돌산 숙소로 돌아갈 때 경유할 식당"
  ]
 ],
 [
  "순천시",
  [
   "순천역",
   "열차 출발 전 차량을 넘길 주차 구역",
   "역 주변 식당과 실제 주차 위치"
  ]
 ],
 [
  "나주시",
  [
   "빛가람동",
   "업무시설 방문 차량의 출입 등록 방법",
   "회식 장소와 차량이 있는 건물의 주차층"
  ]
 ],
 [
  "광양시",
  [
   "광양항",
   "사업장 출입 가능 시간과 인수 담당자",
   "항만 인근 식당에서 기사를 만날 위치"
  ]
 ],
 [
  "담양군",
  [
   "죽녹원",
   "관람 중 차량을 넘겨줄 주차장",
   "담양읍 식당과 목적지 숙소"
  ]
 ],
 [
  "곡성군",
  [
   "곡성역",
   "열차 시간에 맞춰 키를 인계할 곳",
   "역 주변 식당에서 출발할 시각"
  ]
 ],
 [
  "구례군",
  [
   "구례읍",
   "읍내 차량 인수자와 도착지 수령자",
   "읍내 식당에서 외곽 숙소까지의 목적지"
  ]
 ],
 [
  "고흥군",
  [
   "녹동항",
   "승선 일정과 차량만 남기는 주차 위치",
   "항구 횟집과 실제 차량 위치"
  ]
 ],
 [
  "보성군",
  [
   "벌교읍",
   "차량을 보관 중인 주소와 인계 가능 시간",
   "벌교 식당에서 보성읍 방면으로 출발할 시각"
  ]
 ],
 [
  "화순군",
  [
   "화순읍",
   "정비 입고 차량의 접수처와 운영 시간",
   "광주 방면 귀가 시 경유지"
  ]
 ],
 [
  "장흥군",
  [
   "정남진 장흥 토요시장",
   "시장 방문 중 차를 맡길 주차 구역",
   "시장 식당에서 기사와 만날 입구"
  ]
 ],
 [
  "강진군",
  [
   "강진읍",
   "차량을 받을 사업장의 출입구",
   "읍내 식당과 숙소의 정확한 위치"
  ]
 ],
 [
  "해남군",
  [
   "땅끝마을",
   "차량 수령자와 여객선 이용 일정",
   "송지면에서 출발할 식당이나 주차장"
  ]
 ],
 [
  "영암군",
  [
   "삼호읍",
   "사업장 차량 반출 승인과 키 인계 시간",
   "삼호읍 식당에서 목포 방면 경유지"
  ]
 ],
 [
  "무안군",
  [
   "삼향읍 남악리",
   "아파트 방문 차량의 주차장 접근 방법",
   "남악 식당가에서 기사와 만날 건물 입구"
  ]
 ],
 [
  "함평군",
  [
   "함평읍",
   "읍내에서 키를 전달할 담당자",
   "식사 후 외곽 목적지까지의 경유지"
  ]
 ],
 [
  "영광군",
  [
   "법성포",
   "항구 주변 차량을 인수할 주차 구역",
   "굴비거리 식당과 차를 세운 곳"
  ]
 ],
 [
  "장성군",
  [
   "백양사",
   "산행 전 차량을 인계할 주차장",
   "산행 뒤 식사 장소와 실제 차량 위치"
  ]
 ],
 [
  "완도군",
  [
   "완도항",
   "차량 선적 여부와 터미널 인계 마감 시각",
   "여객터미널 주변 식당에서 출발할 위치"
  ]
 ],
 [
  "진도군",
  [
   "진도읍",
   "읍내 차량 인계 시각과 최종 수령지",
   "읍내에서 숙소까지 귀가할 시각"
  ]
 ],
 [
  "신안군",
  [
   "압해읍",
   "목적지 섬의 연륙 여부와 차량 인계 방법",
   "출발 섬과 도착 섬 사이의 이동 경로"
  ]
 ]
]);

function jeonnamServiceNavigation(r, kind){
 if(!['daeri','taksong'].includes(kind) || r.full_name.split(' ')[0] !== '전라남도') return '';
 if(['읍','면','동'].includes(r.level)){
  const parent = bySlug.get(r.parent_slug);
  if(!parent) return '';
  const driver = kind === 'daeri';
  const label = driver ? '대리운전' : '탁송';
  const locality = esc(parent.name+' '+r.name);
  const villages = (childrenByParent.get(r.slug)||[]).filter(child=>child.level==='리');
  const locationHint = villages.length ? ' '+esc(villages.slice(0,3).map(child=>child.name).join('·'))+' 등 법정리 이름과 도로명이나 건물명을 함께 알려 주세요.' : ' 도로명과 건물명, 차량이 있는 주차 구역을 함께 알려 주세요.';
  const detail = driver ? '기사와 만날 위치, 출발 희망 시각과 귀가할 목적지를 확인해 주세요.' : '차량 열쇠를 넘길 분과 도착지에서 차를 받을 분의 인계 가능 시간을 확인해 주세요.';
  return '<section id="jeonnam-local-pickup"><h2>'+locality+esc(label)+' 출발 안내</h2><p>'+locality+'에서 출발하시나요?'+locationHint+' '+detail+'</p><p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">'+esc(r.name)+' 출발 예상요금</a> · <a href="'+esc(servicePath(parent,kind))+'">'+esc(parent.name)+' 전체 '+label+' 안내</a></p></section>';
 }
 const province = r.full_name === '전라남도';
 const note = jeonnamPickup.get(r.name);
 if(!province && (!note || !['시','군'].includes(r.level))) return '';
 const label = kind === 'daeri' ? '대리운전' : '탁송';
 const title = (province ? '전남' : r.name.slice(0,-1)) + label;
 const levels = province ? ['시','군'] : ['읍','면','동'];
 const children = (childrenByParent.get(r.slug) || []).filter(child => levels.includes(child.level));
 const links = children.map(child => {
  const name = province ? child.name.slice(0,-1) : child.name;
  return '<li><a href="'+esc(servicePath(child,kind))+'">'+esc(name+label)+'</a></li>';
 }).join('');
 const intro = province ? '출발하는 시·군을 선택하면 읍·면·동별 예약 안내를 확인할 수 있습니다.' : note[0]+' 주변에서 '+(kind === 'daeri' ? note[2] : note[1])+' 등을 알려 주세요.';
 return '<section id="jeonnam-service-localities"><h2>'+esc(title)+' '+(province?'시·군별':'읍·면·동별')+' 출발 안내</h2><p>'+esc(intro)+'</p><ul>'+links+'</ul></section>';
}

const gwangjuPickupNotes = {
 '동구': ['충장로 주변 식당에서 출발할 때는 식당 이름과 실제 주차장 입구를 함께 알려 주세요.', '구도심 건물에서 차량을 보낼 때는 진입 가능한 도로와 주차 구역을 지정해 주세요.'],
 '서구': ['상무지구 회식 후에는 건물명과 지하 주차층, 경유할 곳을 알려 주세요.', '정비센터 입고는 접수 지점과 차량을 맡길 수 있는 시각을 먼저 확인해 주세요.'],
 '남구': ['봉선동 식당에서 귀가할 때는 차량을 세운 건물과 만날 출구를 지정해 주세요.', '아파트에서 차량을 인계할 때는 방문 차량 등록과 열쇠 전달 방법을 확인해 주세요.'],
 '북구': ['전남대 주변에서 출발할 때는 대학 안쪽인지 인근 상가 주차장인지 알려 주세요.', '사업장 차량을 보낼 때는 출입구와 반출 담당자가 있는 시간을 확인해 주세요.'],
 '광산구': ['광주송정역 주변에서 식사하셨다면 역 광장과 차량을 둔 주차장을 구분해 주세요.', '광주공항이나 송정역에서 차량을 인계할 때는 항공편·열차 출발 전 만날 주차 구역을 지정해 주세요.']
};

function gwangjuServiceNavigation(r, kind){
 if(!['daeri','taksong'].includes(kind) || r.full_name.split(' ')[0] !== '광주광역시') return '';
 const city = r.full_name === '광주광역시';
 const district = r.level === '구';
 if(!city && !district && r.level !== '동') return '';
 const driver = kind === 'daeri';
 const service = driver ? '대리운전' : '탁송';
 const parent = bySlug.get(r.parent_slug);
 const locality = city ? '광주광역시' : r.full_name.slice('광주광역시 '.length);
 const title = city ? '광주광역시'+service : '광주 '+locality+service;
 const notes = district && gwangjuPickupNotes[r.name];
 const answer = notes ? notes[driver ? 0 : 1] : city
  ? '차량이 있는 구를 선택한 뒤 동별 출발 안내와 예상요금을 확인해 주세요.'
  : driver ? locality+'에서 기사와 만날 건물이나 주차장 입구, 출발 시각과 목적지를 알려 주세요.'
  : locality+'에서 차량 키를 인계할 분과 도착지에서 차를 받을 분의 가능 시간을 알려 주세요.';
 const children = (city || district) ? (childrenByParent.get(r.slug)||[]).filter(child=>child.level===(city?'구':'동')) : [];
 const links = children.map(child=>'<li><a href="'+esc(servicePath(child,kind))+'">'+esc(child.name+service)+'</a></li>').join('');
 return '<section id="gwangju-local-pickup"><h2>'+esc(title)+' 예약은 어떻게 하나요?</h2><p>'+esc(answer)+'</p>'+
  (links ? '<ul>'+links+'</ul>' : '')+'<p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">'+esc(locality)+' 출발 예상요금</a>'+
  (!city && parent ? ' · <a href="'+esc(servicePath(parent,kind))+'">'+esc(parent.full_name+' '+service)+' 안내</a>' : '')+'</p></section>';
}

const jeonnamBookingAnswers = {
 "여수시": [
  "돌산 숙소에서 여수엑스포역으로 차량만 보내려면 누가 역에서 차를 받나요?",
  "열차 도착 시각과 차량을 받을 분이 기다릴 주차 구역을 지정해 주세요. 숙소에 키를 맡기는 경우 인계 가능 시간도 확인해 주세요.",
  "돌산에서 식사 후 여수 시내 숙소로 돌아갈 때 어디서 만나나요?",
  "식당 앞과 차를 세운 주차장이 다르면 주차장 입구를 알려 주세요. 숙소가 여러 곳이면 경유 순서도 함께 말씀해 주세요."
 ],
 "광양시": [
  "광양항 사업장에서 출고할 차량은 어떻게 인계하나요?",
  "출입 가능한 정문, 반출 승인 시각, 키를 전달할 담당자를 확인해 주세요. 외부 차량 인계 장소가 따로 있다면 그 주소를 알려 주세요.",
  "광양에서 순천 방면으로 귀가할 때 무엇을 알려야 하나요?",
  "중마동에서 출발하는지 광양읍에서 출발하는지 먼저 알려 주세요. 일행을 내려주는 곳이 있다면 최종 목적지와 구분해 주세요."
 ],
 "순천시": [
  "순천역 열차를 타기 전 차량을 맡길 수 있나요?",
  "탑승 열차 시각과 운전자가 직접 키를 전달할 수 있는 마지막 시각을 기준으로 상담합니다. 역 주차장 이름과 차량 위치를 함께 남겨 주세요.",
  "순천만국가정원 방문 후 식당에서 기사를 부르면 어디로 오나요?",
  "차를 정원 주차장에 두었는지 식당까지 가져왔는지 알려 주세요. 정원 쪽에 있으면 이용한 출입구와 주차 구역을 기준으로 만납니다."
 ],
 "강진군": [
  "강진읍에서 정비 차량을 보내려면 무엇을 준비하나요?",
  "정비 접수처와 담당자, 입고 마감 시각을 확인해 주세요. 군내 다른 면에서 차량을 넘길 경우 출발지 면 이름까지 필요합니다.",
  "마량항에서 강진읍 숙소까지 대리운전을 신청하려면요?",
  "차량이 있는 항구 주차 구역과 숙소 이름을 알려 주세요. 식당에서 걸어 나온 곳과 주차장 진입로가 다르면 기사와 만날 입구를 지정해 주세요."
 ],
 "보성군 벌교읍": [
  "벌교역에서 차량만 다른 지역으로 보낼 때 어떻게 예약하나요?",
  "보성군 벌교읍 출발로 접수하고 역 주변 주차 위치와 키 인계 시각을 알려 주세요. 도착지에서 차를 받을 분의 가능 시간도 함께 확인합니다.",
  "벌교 꼬막 식당에서 식사 후 순천 방면으로 갈 때는요?",
  "식당 상호와 실제 차량이 있는 골목이나 주차장을 함께 알려 주세요. 벌교읍내에서 일행을 먼저 내려줄 경우 경유지로 말씀해 주세요."
 ],
 "해남군": [
  "땅끝마을에서 차량을 보내고 배를 탈 때 무엇을 확인하나요?",
  "차를 육지에서 인계할지 배에 실을지 먼저 알려 주세요. 송지면의 실제 주차장과 승선 전 키를 넘길 시간을 기준으로 상담합니다.",
  "해남읍과 땅끝마을 중 어디를 출발지로 적나요?",
  "차가 있는 쪽을 출발지로 적어 주세요. 송지면에서 식사하고 해남읍으로 귀가한다면 식당 주변 주차 위치와 읍내 도착지를 나눠 알려 주세요."
 ],
 "완도군": [
  "완도항에서 차량을 선적하려면 무엇이 필요한가요?",
  "예약한 선사와 차량 접수 마감 시각, 항구에서 인계받을 분을 확인해 주세요. 터미널 주차장에서 차량만 전달하는 일정도 구분해 접수합니다.",
  "완도항 주변에서 회를 먹고 숙소로 갈 때 어디서 만나나요?",
  "차를 세운 항구 주차장 입구와 숙소가 있는 읍·면을 알려 주세요. 섬 숙소라면 차량으로 이동할 수 있는 경로를 먼저 확인합니다."
 ],
 "진도군": [
  "진도읍에서 팽목항 방면으로 차를 보낼 때 어떻게 인계하나요?",
  "차량 수령 장소를 항구 주차장이나 지정한 주소로 정해 주세요. 배편과 연결된다면 승객 출발 시각과 차량 인계 시각을 따로 확인합니다.",
  "진도에서 목포 방면 장거리 귀가를 예약하려면요?",
  "진도읍에서 출발하는지 군내 다른 면에서 출발하는지와 차량을 세워 둔 곳을 알려 주세요. 목포 도착지와 중간 경유지를 함께 확인합니다."
 ]
};

function jeonnamBookingAnswer(r,kind){
 if(!r.full_name.startsWith('전라남도 ') || !['daeri','taksong'].includes(kind)) return '';
 const answers = jeonnamBookingAnswers[r.full_name.slice(5)];
 if(!answers) return '';
 const offset = kind==='taksong' ? 0 : 2;
 const service = offset===0 ? '탁송' : '대리운전';
 const name = r.name.slice(0,-1);
 return '<section id="jeonnam-booking-answer"><h2>'+esc(name+service)+' 예약 안내</h2><h3>'+esc(answers[offset])+'</h3><p>'+esc(answers[offset+1])+'</p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">'+esc(name+service)+' 예상요금 조회</a></section>';
}

const golfPermitNames = require('./data/golf-course-permit-names.json').regions;

function regionalGroupDriverNavigation(r, kind){
 if(kind !== 'daeri' || !['시도','시','군','구'].includes(r.level)) return '';
 const area = esc(r.full_name);
 const courseNames = golfPermitNames[r.full_name] || [];
 const courses = courseNames.length ? '<details><summary>'+area+' 골프장 등록명 확인</summary><p>'+courseNames.map(esc).join(' · ')+'</p><p>2026년 11월 10일 인허가 목록 기준. 클럽하우스 위치와 예약 시 사용하는 상호를 함께 확인해 주세요.</p></details>' : '';
 const children = (childrenByParent.get(r.slug) || []).filter(child => ['시','군','구'].includes(child.level));
 const links = children.map(child => '<li><a href="'+esc(servicePath(child,kind))+'#group-driver-booking">'+esc(child.name)+' 출발 안내</a></li>').join('');
 return '<section id="group-driver-booking"><h2>'+area+' 골프장대리운전·법인대리운전 예약</h2>'+courses+
  '<p>라운딩 뒤에는 클럽하우스와 식사 장소 중 차량이 있는 곳, 골프백을 실을 시간, 차량별 목적지를 알려 주세요. 다른 지역 골프장으로 출발해 왕복하는 일정은 출발지에서 만날 시각도 필요합니다. <a href="/service/golf/">전국 골프장대리운전·왕복 일일기사 안내</a></p>'+
  '<p>법인 회식이나 외부 행사에서는 예약 담당자가 차량별 출발 시각과 경유지를 정리하고 법인카드 결제 또는 후불 계약 조건을 확인할 수 있습니다. <a href="/service/corporate/">전국 법인대리운전 결제·정산 안내</a></p>'+
  (links ? '<details><summary>'+area+' 시·군·구별 예약 안내</summary><ul>'+links+'</ul></details>' : '')+
  '<p><a href="/fare/?service=daeri&amp;from='+encodeURIComponent(r.full_name)+'">'+area+' 출발 대리운전 예상요금</a></p></section>';
}

function regionalJourneyNavigation(r,kind){
 return regionalGroupDriverNavigation(r,kind)+jeonnamBookingAnswer(r,kind)+gwangjuServiceNavigation(r,kind)+jeonnamServiceNavigation(r,kind)+gangwonInlandNavigation(r,kind)+regionalJourneyRecords(r,kind);
}
function regionalJourneyRecords(r,kind){
 if(kind!=='taksong')return '';
 const record=regionalJourneyByPath.get(servicePath(r,kind));
 if(!record)return '';
 return '<section id="verified-region-journey-links"><h2>'+esc(record.heading)+'</h2><p>'+esc(record.summary)+'</p>'+
 '<nav aria-label="'+esc(seoRegionLabel(r))+' 관련 지역별 자동차탁송 안내"><ul>'+
 record.related.map(x=>'<li><a href="'+esc(x.path)+'">'+esc(x.label)+'</a> · '+esc(x.reason)+'</li>').join('')+
 '</ul></nav><p>위 링크는 출발지·도착지별 준비사항을 비교하기 위한 안내이며, 해당 구간의 운행완료·배차 확약 또는 고정요금을 의미하지 않습니다.</p></section>'+
 '<section id="regional-original-source-links-20261103"><h2>'+esc(seoRegionLabel(r))+' 기존 원문과 차량 인계 안내</h2>'+
 '<p>이미 네이버 블로그에 게시된 원문을 직접 연결했습니다. 원문에 등장하는 날짜와 금액은 당시 사례이며 현재 견적·즉시 배차를 뜻하지 않습니다. 네이버 원문은 수정하지 않았습니다.</p>'+
 '<ol>'+record.handover.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+
 '<ul>'+record.originals.map(x=>{const post=publishedBlogById.get(String(x.id));return '<li><a href="'+esc(post.url)+'" target="_blank" rel="noopener noreferrer">'+esc(post.title)+'</a><p>'+esc(x.note)+'</p></li>';}).join('')+
 '</ul></section>';
}

const rides=load('data/ride-history.json');
const regionalReviewBatch300=[
 ...load('data/regional-review-links-batch-001-300.json').items,
 ...load('data/regional-review-links-batch-002-300.json').items,
 ...load('data/regional-review-links-batch-003-300.json').items,
 ...load('data/regional-review-links-batch-004-300.json').items,
 ...load('data/regional-review-links-batch-005-300.json').items,
 ...load('data/regional-review-links-batch-006-300.json').items,
 ...load('data/regional-review-links-batch-007-300.json').items,
 ...load('data/regional-review-links-batch-008-300.json').items,
 ...load('data/regional-review-links-batch-009-191.json').items
];
if(regionalReviewBatch300.length!==2591||new Set(regionalReviewBatch300.map(x=>x.id)).size!==2591)throw Error('All 2,591 archived ride references must be complete and distinct');
const {archiveEvidenceIndex,renderEvidenceDirectory}=require('./lib/archived-ride-evidence-directory.cjs');
const archiveEvidenceDirectory=archiveEvidenceIndex(regionalReviewBatch300,regionByFullName);
const sourceBackedLocalContext=require('./lib/source-backed-local-context.cjs')
 .createSourceBackedContext(load('data/verified-archive-local-context-20261117.json').items,
  regionalReviewBatch300,rides,regionByFullName);
const sourceBackedLocalContextSecond=require('./lib/source-backed-local-context.cjs')
 .createSourceBackedContext(load('data/verified-archive-local-context-second-six-20261117.json').items,
  regionalReviewBatch300,rides,regionByFullName);
for(const key of sourceBackedLocalContextSecond.keys){
 if(sourceBackedLocalContext.keys.includes(key))throw Error('Duplicate original-backed regional section '+key);
}
if(archiveEvidenceDirectory.overview.total!==2591||
   archiveEvidenceDirectory.overview.regionUnresolved!==2183||
   archiveEvidenceDirectory.overview.classified+archiveEvidenceDirectory.overview.invalidReference+
   archiveEvidenceDirectory.overview.unmappedRegion+archiveEvidenceDirectory.overview.regionUnresolved!==2591)
 throw Error('Unexpected regional ride evidence coverage or unsafe classification');
const excelReviewFiles=['data/daeri-review-drafts-202610.json','data/taksong-review-drafts-202610.json'];
const excelCompleted=excelReviewFiles.flatMap(file=>{try{const doc=load(file);const service=({'대리운전':'daeri','탁송':'taksong','daeri':'daeri','taksong':'taksong'})[String(doc.service||'').trim()];if(!service)return [];return (doc.items||[]).filter(x=>x.publication_status==='사용자 확인 운행완료').map(x=>({...x,service,status:'completed',verified:true,verification_source:'user-confirmed Excel'}))}catch{return []}});
const reviewedRides=load('data/public-reviewed-rides-202610.json');
const localReviewHub=require('./lib/review-first-500').create(regions,reviewedRides,publishedBlogPosts,process.env.PUBLIC_HOST||'jeongukdaeri.kr');
const localReviewHubSlugs=new Set(localReviewHub?require('./lib/review-first-500').targets.regions.map(x=>x.slug):[]);
// Verified October dispatches remain separate from the immutable 2,591-record archive.
// Unknown departure times are not inferred or displayed.
const octoberCompletedRides=load('data/ride-history-upload-202610.json')
 .filter(x=>x&&x.status==='종료'&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||''))&&
  ['탁송','대리운전'].includes(x.service)&&String(x.departure||'').trim()&&String(x.destination||'').trim()&&
  /^\d[\d,]*원$/.test(String(x.fare||'')))
 .map(x=>({...x,service:x.service==='탁송'?'taksong':'daeri',status:'completed',verified:true,
  verification_source:'user-confirmed October completed dispatch',recordedTime:''}));
const verifiedRides=[...reviewedRides,...(Array.isArray(rides)?rides.filter(x=>x.verified===true&&['completed','종료','운행종료'].includes(String(x.status||'').trim())):[]),...excelCompleted,...octoberCompletedRides];
const publicRides=verifiedRides.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||''))&&String(x.departure||'').trim()&&String(x.destination||'').trim()&&['taksong','daeri'].includes(x.service)).map(x=>({...x,publicId:require('node:crypto').createHash('sha256').update([x.date,x.service,x.departure,x.destination].join('|')).digest('hex').slice(0,16)}));
const publicRideById=new Map(publicRides.map(x=>[x.publicId,x]));
// Excel-derived completed dispatch records: classified by departure 탁 or destination 톨포.
// Display a privacy-preserving summary; raw address and customer notes are never published.
// Publish only recognized place names; never print dispatch notes or detailed addresses.
function completedRidePublicPlace(raw){
 const general=publicPlace(raw);
 if(general!=='지역 비공개')return general;
 const v=String(raw||'');
 const landmarkRules=[
  [/백담사(?:입구|주차장|탐방지원센터)?/,'백담사'],
  [/한계령(?:휴게소|주차장)?/,'한계령'],
  [/(?:설악산|설악선)\s*소공원|소공원(?:주차장|입구)/,'설악산 소공원'],
  [/(?:양양\s*)?오색(?:그린야드|주차장|공영주차장|탐방지원센터|약수터)/,'오색'],
  [/경포대(?:주차장|해수욕장|인증센터)?/,'경포대'],
  [/통일전망대(?:인증센터|주차장)?/,'통일전망대'],
  [/은어다리(?:인증센터|주차장)?/,'은어다리'],
  [/영덕\s*해맞이공원/,'영덕해맞이공원'],
  [/담양댐(?:인증센터|주차장)?/,'담양댐'],
  [/영산강\s*하구둑/,'영산강하구둑'],
  [/섬진강댐(?:인증센터|주차장)?/,'섬진강댐'],
  [/배알도(?:인증센터|주차장)?/,'광양 배알도'],
  [/강원랜드(?:카지노|주차장)?/,'강원랜드'],
  [/육십령(?:고개|휴게소)?/,'육십령']
 ];
 for(const [pattern,label] of landmarkRules)if(pattern.test(v))return label;
 return general;
}
const historicalRides=(Array.isArray(rides)?rides:[]).map((x,i)=>{
 const dep=String(x.departure||''),dest=String(x.destination||'');
 const mixed=/탁송\s*\+\s*대리|대리\s*\+\s*탁송/.test(dep);
 const service=mixed?'mixed':/(?:^|\/)\s*탁(?:\/|송|$)/.test(dep)||/톨포/.test(dest)?'taksong':'daeri';
 const place=completedRidePublicPlace;
 return {id:'excel-'+String(i+1).padStart(4,'0'),date:x.date,service,departure:place(dep),destination:place(dest),fare:x.fare||'',rawDeparture:dep,rawDestination:dest,recordedTime:/^\d{2}:\d{2}:\d{2}$/.test(String(x.time||''))?x.time:''};
});
const historicalRideById=new Map(historicalRides.map(x=>[x.id,x]));
const historyCanonicalById=load('data/seo-history-duplicates.json').canonicalById;
// A record with neither public origin nor public destination remains available
// under its immutable history URL, but must not be treated as a distinct
// geographic search landing page. Do not infer either place from private notes.
const historySearchEligible=x=>x&&
 (x.departure!=='지역 비공개'||x.destination!=='지역 비공개');
// Only canonical completed-record URLs belong in sitemaps; retain all originals as accessible records.
const indexableHistoricalRides=historicalRides.filter(x=>!historyCanonicalById[x.id]||historyCanonicalById[x.id]===x.id);
const historyTitleCounts=new Map();
function historyBaseTitle(x){const kind=x.service==='taksong'?'자동차탁송':x.service==='mixed'?'탁송+대리운전':'대리운전';return (x.departure==='지역 비공개'&&x.destination==='지역 비공개'?'전국 '+kind+' 완료내역 기반 후기':x.departure==='지역 비공개'?x.destination+' 도착 '+kind+' 운행완료 후기':x.destination==='지역 비공개'?x.departure+' 출발 '+kind+' 운행완료 후기':x.departure+'에서 '+x.destination+'까지 '+kind+' 운행완료 후기')+'｜'+x.date+' · 당시 요금 '+x.fare;}
for(const x of historicalRides){const t=historyBaseTitle(x);historyTitleCounts.set(t,(historyTitleCounts.get(t)||0)+1);}
const historyCounts=Object.freeze({taksong:historicalRides.filter(x=>x.service==='taksong').length,daeri:historicalRides.filter(x=>x.service==='daeri').length,mixed:historicalRides.filter(x=>x.service==='mixed').length});
if(historicalRides.length!==2591||historyCounts.taksong!==804||historyCounts.daeri!==1786||historyCounts.mixed!==1)throw Error('Completed ride classification changed unexpectedly');
const buildHistoryMetaDescription=require('./lib/history-meta-description.cjs');
// recordedTime is the source record timestamp, not a claimed vehicle pickup time.
const historyMetaDescriptionKey=x=>[x.date,x.recordedTime,x.service,x.fare].join('|');
const historyMetaDescriptionCounts=new Map();
for(const x of historicalRides){const key=historyMetaDescriptionKey(x);historyMetaDescriptionCounts.set(key,(historyMetaDescriptionCounts.get(key)||0)+1);}
function historyMetaDescription(x){return buildHistoryMetaDescription(x,historyMetaDescriptionCounts.get(historyMetaDescriptionKey(x))||1);}
const historyMetaDescriptionValues=historicalRides.map(historyMetaDescription);
if(new Set(historyMetaDescriptionValues).size!==historicalRides.length||historyMetaDescriptionValues.some(value=>Array.from(value).length>80))throw Error('Historical review meta descriptions must be unique and at most 80 characters');
function vehicleGuideLink(kind){
 const label=kind==='taksong'?'자동차탁송':'대리운전';
 return '<p class="vehicle-guide-link"><a href="/'+kind+'/#vehicle-guide">국산차·수입차 '+label+' 이용 안내</a>에서 '+(kind==='taksong'?'차량 인수·인계 조건과 예약 준비사항':'출발지·목적지와 기사 호출 전 확인사항')+'을 확인하세요. 예약할 때 차종과 희망 일정, 특이사항을 알려주시면 이용 조건을 상담합니다.</p>';
}
function serviceVehicleGallery(kind){
 const label=kind==='taksong'?'자동차탁송':'대리운전';
 return '<section id="vehicle-guide"><h2>국산차·수입차 '+label+' 안내</h2><p>'+(kind==='taksong'?'차종·차량 크기와 출발지·도착지, 희망 인수 시각을 알려주시면 차량 이동 조건을 상담합니다.':'차종과 출발지·목적지, 희망 출발 시각을 알려주시면 기사 배차 가능 여부와 이용 조건을 상담합니다.')+' 차량 홍보 이미지는 저작권 확인을 위해 표시하지 않습니다.</p><h3>'+ (kind==='taksong'?'자동차탁송 인수·인계 전 확인':'대리운전 출발 전 확인') +'</h3>'+(kind==='taksong'?'<ol><li>차량의 정확한 주차 위치와 출입·주차 제한</li><li>차량 키 전달 방법과 인수·인계 담당자 연락처</li><li>시동·주행 가능 상태, 경고등과 특이사항</li><li>장거리·야간 이동 시 희망 시간과 통행료 등 추가 조건</li></ol><p>정비 입출고나 렌트카 반납은 담당자 및 영업시간도 함께 확인해 주세요.</p>':'<ol><li>출발지의 정확한 위치와 주차장 출입 방법</li><li>목적지 주소와 경유지, 희망 출발 시각</li><li>차종과 차량 상태, 동승 인원 및 특이사항</li><li>야간·장거리 운행 시 기사 배차와 요금 확인</li></ol><p>실제 기사 배차 가능 여부와 최종 요금은 상담 시 확인해 주세요.</p>')+'<p><a href="/fare/?service='+kind+'">예상요금 조회</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p></section>';
}
function serviceJourneyLinks(kind){
 const isT=kind==='taksong',label=isT?'자동차탁송':'대리운전';
 return vehicleGuideLink(kind)+'<section class="service-journey" aria-label="'+label+' 요금 예약 운행기록"><h2>'+label+' 요금·예약·실제 운행기록</h2><nav aria-label="'+label+' 이용 단계"><ol><li><a href="/'+kind+'/">'+label+' 서비스와 지역 안내</a></li><li><a href="/fare/?service='+kind+'">'+label+' 예상요금 조회</a></li><li><a href="/'+kind+'/#reservation-guide">'+(isT?'차량 인수·인계와 예약 준비':'출발지 확인과 기사 호출 준비')+' 안내</a></li><li><a href="/reviews/history/?kind='+kind+'">'+label+' 완료 운행기록과 당시 요금</a></li></ol></nav><p>운행기록의 요금은 당시 금액입니다. 현재 일정과 차량 조건에 따른 최종 요금은 <a href="tel:18114294">1811-4294</a>로 확인하세요.</p></section>';
}
function peakDispatchNotice(){
 return '<section><h2>피크타임·지방·오지의 당일 호출과 요금</h2><p>주말, 야간·새벽, 피크타임 또는 기사 접근·복귀가 어려운 지방·산간·오지에서는 예약 없이 급히 호출하면 기사 배차가 어렵거나 지연될 수 있습니다. 먼 곳에서 기사를 이동시키고 복귀 교통편을 확보해야 하는 경우도 있습니다.</p><p><strong>긴급 배차는 평소보다 훨씬 높은 요금, 상황에 따라 2배 이상의 금액이 제시될 수도 있습니다.</strong> 이는 모든 호출에 적용되는 고정 할증률이 아니며 기사 수급, 접근·복귀, 차량 조건에 따라 실제 금액이 달라집니다.</p><p>운영자가 확인해 준 바로는 지금까지 예약 확정한 운행은 안내 금액 그대로 100% 배차·운행완료했습니다. 이는 이미 예약 확정해 수행한 건에 관한 실적이며 앞으로 모든 요청에 동일한 배차를 보장한다는 뜻은 아닙니다.</p><p>해당 운행 기록에 표시된 요금이 긴급 할증금액이었다는 의미도 아닙니다. 기록된 사실과 일반적인 배차 안내는 구분해 설명합니다.</p></section>';
}
// Region backlinks only use the existing conservative locality matcher.
const completedReviewRegionCandidates=regions;
const completedReviewRegionCache=new Map();
function completedReviewRegionLinks(x){
 if(completedReviewRegionCache.has(x.id))return completedReviewRegionCache.get(x.id);
 const matched=completedReviewRegionCandidates.filter(r=>matchingHistoryRegion(x,r,regions));
 const selected=matched.filter(r=>!matched.some(other=>other!==r&&other.full_name.startsWith(r.full_name+' '))).slice(0,8);
 const kind=x.service==='daeri'?'daeri':'taksong';
 const links=selected.length?'<p>실제 출발·도착 지역 연결: '+selected.map(r=>'<a href="'+servicePath(r,kind)+'">'+esc(r.full_name)+' '+(kind==='daeri'?'대리운전':'탁송')+'</a>').join(' · ')+'</p>':'<p>지역이 특정되지 않은 기록은 다른 지역의 후기로 연결하지 않습니다.</p>';
 completedReviewRegionCache.set(x.id,links);
 return links;
}
function mobileReviewBookingBar(kind,from='',to=''){
 const service=kind==='daeri'?'daeri':'taksong';
 const params=(kind==='daeri'||kind==='taksong'?'service='+service:'')+(from?(kind==='daeri'||kind==='taksong'?'&amp;':'')+'from='+encodeURIComponent(from):'')+(to?'&amp;to='+encodeURIComponent(to):'');
 return '<style id="review-mobile-booking-style-20261105">@media(max-width:640px){body:has(.review-mobile-booking-bar){padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}.review-mobile-booking-bar{position:fixed;bottom:0;left:0;right:0;z-index:9999;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:9px max(10px,env(safe-area-inset-right)) calc(9px + env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:#102544;box-shadow:0 -4px 16px #10254435}.review-mobile-booking-bar a{min-height:48px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;padding:8px;text-align:center;border-radius:9px;font-size:15px;font-weight:800;background:#ffe16b;color:#102544;text-decoration:none}.review-mobile-booking-bar a:first-child{background:#fff;color:#124c80}}@media(min-width:641px){.review-mobile-booking-bar{display:none}}</style><nav class="review-mobile-booking-bar" aria-label="모바일 운행후기 바로 예약"><a href="/fare/?'+params+'">예상요금 조회</a><a href="tel:18114294">전화 예약상담</a></nav>';
}
function verifiedRideSituation(x){
 // Describe only features actually visible in the dispatch source. These are not
 // invented actions, customer conversations, handover pictures or completed steps.
 const source=String(x.rawDeparture||'')+' '+String(x.rawDestination||'');
 const contexts=[
  [/백담사|소공원|한계령|오색|성삼재|중산리|대원사|덕유산|육십령/,'산행 출발지·하산지 관련 지명이 운행기록에 포함돼 있습니다. 종주 전후 차량 위치와 하산지 복귀 계획을 함께 확인하는 것이 좋습니다.'],
  [/인천공항|김포공항|국제공항|공항T[12]|터미널주차장/,'공항이나 터미널 관련 장소가 기록돼 있습니다. 실제 예약에서는 터미널 번호, 주차층, 차량 인수 위치를 구분해야 합니다.'],
  [/서비스센터|블루핸즈|정비|공업사|바디샾|카센타|기아강서서비스/,'정비·서비스센터 관련 장소가 기록돼 있습니다. 입고·출고 구분과 열쇠 인계 담당자는 예약 시 확인해야 합니다.'],
  [/골프장|컨트리클럽|\bCC\b|클럽하우스/,'골프장 관련 지명이 기록돼 있습니다. 라운딩 전후 이동과 기사 대기 여부는 실제 접수 조건에 따라 다릅니다.'],
  [/주차장|지하[0-9일이삼사]|주차타워/,'차량 위치에 주차장 또는 지하층 관련 표기가 있습니다. 정확한 진입구와 주차 위치는 별도 확인이 필요합니다.'],
  [/아파트|아파트단지|힐스테이트|푸르지오|자이|더샵|아이파크/,'주거단지 관련 위치가 기록돼 있습니다. 단지 출입 가능 여부와 차량 인수·도착 지점을 예약할 때 확인하면 좋습니다.'],
  [/역\b|KTX|기차역|고속버스터미널/,'역 또는 대중교통 거점 관련 장소가 기록돼 있습니다. 기사와 만날 위치는 역 출구나 주차장 등으로 구체화해야 합니다.']
 ];
 const landmarkLabels=[
  [/백담사/,'백담사'],[/한계령/,'한계령'],[/소공원/,'설악산 소공원'],[/오색/,'오색'],
  [/성삼재/,'성삼재'],[/중산리/,'중산리'],[/인천공항|인천국제공항/,'인천국제공항'],
  [/김포공항/,'김포공항'],[/기아강서서비스/,'기아 강서서비스센터'],
  [/경포대/,'경포대'],[/통일전망대/,'통일전망대']
 ].filter(([pattern])=>pattern.test(source)).map(([,label])=>label);
 const recordedLandmarks=landmarkLabels.length?'<p><strong>기록에서 확인되는 주요 장소:</strong> '+esc([...new Set(landmarkLabels)].join(' · '))+'</p>':'';
 const identified=contexts.filter(([pattern])=>pattern.test(source)).slice(0,2);
 const specific=identified.length?identified.map(([,note])=>'<p>'+esc(note)+'</p>').join('')
  :'<p>기록에는 출발지·도착지와 당시 요금이 확인됩니다. 차량 인수 위치, 기사 접근과 복귀 경로 등은 자료만으로 특정할 수 없습니다.</p>';
 const sourceTime=x.recordedTime?'<p>운행자료의 <strong>기록 시각은 '+esc(x.recordedTime)+'</strong>입니다. 출발·도착 시각으로 단정하지 않습니다.</p>':'';
 return '<section id="verified-ride-specific-context"><h2>이 운행기록에서 읽히는 실제 현장 정보</h2>'+
  '<p><strong>확인된 이동:</strong> '+esc(x.departure)+' → '+esc(x.destination)+' · '+esc(x.date)+
  ' · 당시 기록요금 '+esc(x.fare)+'.</p>'+recordedLandmarks+sourceTime+specific+
  '<p>이 페이지는 운행 종료 후 남은 배차기록에 기반한 후기입니다. 기록에 없는 고객 발언, 실제 이동 경로, 현장 사진, 기사 대기시간과 인수·인계 방법은 만들어 넣지 않습니다.</p></section>';
}
function historyDetailPage(x){
 const kind=x.service==='taksong'?'자동차탁송':x.service==='mixed'?'탁송+대리운전':'대리운전';
 const baseTitle=historyBaseTitle(x);
 const title=baseTitle+(historyTitleCounts.get(baseTitle)>1?' · 기록 '+x.id:'');
 const relatedRoute=routeKeywordPages.reviewed.forRide(x);
 const movement=x.service==='taksong'||x.service==='mixed'
 ?'<p>자동차탁송은 고객 차량을 출발지에서 인수해 목적지로 이동시키는 방식입니다. 차키 전달, 차량 운행 가능 상태, 인수·인계 장소 및 기사 복귀 여건은 실제 접수 시 별도로 확인합니다.</p>'
 :'<p>대리운전은 고객의 차량을 기사에게 맡겨 이동하는 서비스입니다. 차량 주차 위치, 동승·경유 여부, 목적지 도착 후 기사 복귀 여건을 실제 접수 시 따로 확인합니다.</p>';
 const handoverGuide=x.service==='taksong'||x.service==='mixed'
 ?'<section aria-label="탁송 차량 인수 이동 인계 절차"><h2>차량 인수·이동·인계 확인 순서</h2><p>아래는 이 운행에서 확인된 세부 행동을 재현한 사진 후기가 아니라, 탁송 예약 시 참고할 표준 확인 항목입니다. 실제 인수·인계 사진이 제공된 경우에만 해당 운행의 사진을 게시합니다.</p><ol><li><strong>출발지 인수:</strong> 담당자와 차량 위치, 차량 번호 및 차종, 외관의 기존 손상, 키와 서류 전달 방법을 확인합니다. 5톤 집게차 등 특장차는 장비 고정 상태, 전장·전고, 공차·적재 상태와 운행 가능 여부도 사전 확인 대상입니다.</li><li><strong>이동:</strong> 기사 배정과 운전 가능 면허·보험 적용 조건을 확인하고 실제 운행 경로와 통행료·주차·대기 조건을 안내받습니다. 운행 중 위치 및 사진 기록은 실제 시스템에 남은 경우에만 표시합니다.</li><li><strong>도착지 인계:</strong> 담당자에게 차량 도착을 알리고 외관과 인계 물품, 주차 위치를 확인합니다. 실제 인수자 확인·사진·서명 기록이 존재할 때만 완료 증빙으로 게시합니다.</li></ol><p><strong>사진 게시 기준:</strong> 실제 차량 대표사진, 출발지 인수사진, 이동사진, 도착지 인계사진이 각각 확인된 경우에만 삽입하며, 미확보 사진을 합성하거나 실제 운행 장면으로 표현하지 않습니다. 차량번호·얼굴·연락처 등 개인정보는 공개 전 가립니다.</p></section>'
 :'';
 const firstContact='<nav id="ride-review-direct-booking-20261105" aria-label="이 운행후기에서 요금조회 또는 예약 상담" style="display:flex;gap:9px;flex-wrap:wrap;padding:14px 0"><a href="/fare/?service='+(x.service==='daeri'?'daeri':'taksong')+((x.departure==='지역 비공개'||x.destination==='지역 비공개')?'':'&amp;from='+encodeURIComponent(x.departure)+'&amp;to='+encodeURIComponent(x.destination))+'" style="display:inline-block;padding:12px 16px;background:#0755a3;color:white;border-radius:9px;font-weight:800">이 구간 예상요금 조회</a><a href="tel:18114294" style="display:inline-block;padding:12px 16px;background:#ffe16b;color:#13243f;border-radius:9px;font-weight:800">전화 예약상담 1811-4294</a><a href="/service/corporate/#corporate-postpaid-guide-20261105" style="padding:12px 4px">법인 후불 정산 조건 확인</a></nav>';
 const relatedRecords=Object.entries(historyCanonicalById).filter(([,id])=>id===x.id).map(([id])=>'<li><a href="/reviews/history/'+id+'/">원본 운행기록 '+esc(id)+'</a></li>').join('');
 const body='<article>'+ (relatedRecords?'<section><h2>공개 내용이 같은 별도 운행기록</h2><p>아래 원본 기록도 보존합니다. 공개 내용이 동일하여 검색 대표 URL을 이 문서로 모았습니다.</p><ul>'+relatedRecords+'</ul></section>':'')+'<h1>'+esc(title)+'</h1><p>원본 운행기록 번호: '+esc(x.id)+'</p>'+firstContact+'<p><strong>'+esc(x.date)+'</strong> 운행내역에 '+esc(x.departure)+' 출발, '+esc(x.destination)+' 도착, <strong>'+esc(x.fare)+'</strong> 요금의 '+kind+' 건이 기록되어 있습니다. 운행완료 내역을 바탕으로 내용을 정리한 후기이며 고객정보와 상세 주소는 공개하지 않습니다.</p><h2>실제 기록에서 확인되는 내용</h2><dl><dt>운행일</dt><dd>'+esc(x.date)+'</dd><dt>서비스</dt><dd>'+kind+'</dd><dt>출발 지역</dt><dd>'+esc(x.departure)+'</dd><dt>도착 지역</dt><dd>'+esc(x.destination)+'</dd><dt>당시 운행요금</dt><dd>'+esc(x.fare)+'</dd></dl>'+verifiedRideSituation(x)+'<p>실제 요금은 당시 배차 조건에서 기록된 금액입니다. 자료에 예약 여부, 차종, 기사 이동 수단이나 정확한 배차 시각이 없으면 임의로 추가하지 않습니다.</p><h2>출발에서 도착까지 배차 시 확인할 사항</h2>'+movement+'<p>기사 접근거리와 도착 후 복귀, 운행 시각, 통행료·주차·대기 여부 등에 따라 같은 구간도 배차 가능 여부와 현재 요금이 달라질 수 있습니다. 운행 당시 요금으로 지금도 배차된다는 뜻은 아닙니다.</p>'+handoverGuide+peakDispatchNotice()+(relatedRoute?'<p>이 운행은 출발지·도착지의 방향이 확인된 기록입니다. <a href="'+routeKeywordPages.reviewed.routePath(relatedRoute)+'">'+esc(relatedRoute.from.name+'에서 '+relatedRoute.to.name+'까지 '+kind+' 실제 구간 후기 모음')+'</a>에서도 해당 기록을 볼 수 있습니다.</p>':'')+completedReviewRegionLinks(x)+'<h2>당시 요금과 현재 예상요금은 왜 다를까요?</h2><p>이 후기의 '+esc(x.fare)+'은 '+esc(x.date)+' 당시 운행자료에 남은 금액입니다. 지금 예약할 때는 '+esc(x.departure)+'에서 '+esc(x.destination)+'까지의 실제 인수·인계 주소, 차량 종류, 희망 시각, 기사 접근거리와 복귀 여건을 함께 확인해야 합니다. 톨게이트비·주차비·대기비의 포함 여부도 확정 전 구분해 안내받으세요.</p><h2>자동차탁송·대리운전 예약 접수 방법</h2><ol><li>서비스 종류와 출발·도착 주소를 정확하게 알려주세요.</li><li>차종과 희망 출발 날짜·시간, 경유지 및 현장 담당자 연락 가능 여부를 알려주세요.</li><li>탁송은 차량 열쇠와 인수·인계 장소, 대리운전은 차량 주차 위치와 동승·경유 여부를 확인해 주세요.</li><li>기사 배정 가능 여부, 현재 요금, 포함 비용을 확인한 뒤 예약을 진행하세요.</li></ol><h2>빠른 배차에 도움이 되는 준비사항</h2><p>정확한 주차 위치와 건물 출입 방법, 차량 준비 상태, 열쇠 전달 방법을 미리 정리하면 기사와의 현장 확인이 수월해집니다. 새벽·심야·지방 외곽이나 산행·자전거 종주 구간은 기사 접근과 복귀 시간이 달라 사전 예약이 유리합니다. 빠른 배차는 보장되는 시간이 아니라 해당 시각의 기사 수급에 따라 달라집니다.</p><h2>같은 구간 예약·배차 상담</h2><p>정확한 출발지와 목적지, 희망 날짜·시간, 차량 종류를 알려주시면 기사 수급과 요금 조건을 확인합니다. 지방·오지 출발이나 피크타임에는 일정을 미리 전달하는 것이 중요합니다.</p><p><a href="tel:18114294">☎ 배차 상담 1811-4294</a> · <a href="https://open.kakao.com/o/sGV88r7h" rel="noopener noreferrer" target="_blank">카카오상담</a> · <a href="/fare/?service='+(x.service==='daeri'?'daeri':'taksong')+((x.departure==='지역 비공개'||x.destination==='지역 비공개')?'':'&amp;from='+encodeURIComponent(x.departure)+'&amp;to='+encodeURIComponent(x.destination))+'">이 구간 예상요금 조회</a> · <a href="/reviews/history/?kind='+x.service+'">같은 서비스 실제 후기</a> · <a href="/설악산탁송/">설악산탁송 후기</a> · <a href="/special/cycling-trail-transport/">자전거길 후기</a> · <a href="/service/long-distance-taksong/">장거리탁송 안내</a></p></article>';
 const page=layout(title,historyMetaDescription(x),mobileReviewBookingBar(x.service,x.departure==='지역 비공개'?'':x.departure,x.destination==='지역 비공개'?'':x.destination)+body+serviceJourneyLinks(x.service==='mixed'?'taksong':x.service),'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/reviews/history/'+(historyCanonicalById[x.id]||x.id)+'/');
 // Keep the full original ride document available for lookup, without
 // advertising two-private-location entries as independent indexed pages.
 return historySearchEligible(x)?page:page.replace('<meta name="robots" content="index,follow,max-image-preview:large">','<meta name="robots" content="noindex,follow">');
}
function matchingHistoricalRides(origin,destination){
 return ownerReview.routeEvidence(origin,destination);
}
function historyIndexPage(page=1,kind='all',query='',regionSlug='',filters={}){
 const origin=String(filters.from||'').trim().slice(0,40),destination=String(filters.to||'').trim().slice(0,40);
 const minFare=Math.max(0,Number(filters.minFare)||0),maxFare=Math.max(0,Number(filters.maxFare)||0);
 const matchedRegion=regionSlug?bySlug.get(regionSlug):null;
 const term=String(query||'').trim().slice(0,40);
 const locality=term.replace(/(?:자동차)?탁송|대리운전|운행완료|운행후기|후기|가격|요금/g,'').trim();
 const needle=locality||term;
 const locationTerms=['설악산','소공원','오색','백담사','한계령','남교리','대청봉','공룡능선','경포대','통일전망대','은어다리','해맞이공원','영덕','담양댐','영산강','배알도','섬진강','강원랜드','정선','강릉','속초','인제','삼척','양양','주문진'];
 const searchRawPlace=locationTerms.some(t=>needle===t||needle.includes(t));
 const list=historicalRides.filter(x=>(kind==='all'||x.service===kind)&&(!matchedRegion||matchingHistoryRegion(x,matchedRegion,regions))&&(!origin||x.departure.includes(origin))&&(!destination||x.destination.includes(destination))&&(!minFare||Number(String(x.fare).replace(/[^0-9]/g,''))>=minFare)&&(!maxFare||Number(String(x.fare).replace(/[^0-9]/g,''))<=maxFare)&&(!term||[x.departure,x.destination,x.date].some(v=>String(v||'').includes(needle))||(searchRawPlace&&[x.rawDeparture,x.rawDestination].some(v=>String(v||'').includes(needle)))));
 // Put useful, verified locality summaries first. Keep the original IDs and source data untouched.
 const ranked=list.slice().sort((a,b)=>{
  const score=x=>(x.departure!=='지역 비공개'?1:0)+(x.destination!=='지역 비공개'?1:0);
  return score(b)-score(a);
 });
 const size=40,pages=Math.max(1,Math.ceil(ranked.length/size)),p=Math.max(1,Math.min(pages,page)),part=ranked.slice((p-1)*size,p*size);
 const nav='<p><a href="/reviews/history/">전체 '+historicalRides.length+'건</a> · <a href="/reviews/history/?kind=daeri">대리운전 '+historyCounts.daeri+'건</a> · <a href="/reviews/history/?kind=taksong">자동차탁송 '+historyCounts.taksong+'건</a> · <a href="/reviews/history/?kind=mixed">혼합 '+historyCounts.mixed+'건</a></p>';
 const form='<form id="history-advanced-search" method="get" action="/reviews/history/" role="search" aria-label="실제 완료 운행후기 검색" style="display:flex;flex-wrap:wrap;align-items:center;gap:9px;padding:10px 0"><input type="hidden" name="kind" value="'+esc(kind)+'">'+(matchedRegion?'<input type="hidden" name="region" value="'+esc(regionSlug)+'">':'')+'<label for="history-query">실제 출발·도착 지역 검색</label> <input id="history-query" name="q" type="search" maxlength="40" autocomplete="off" placeholder="부산, 대구, 오색, 강릉" value="'+esc(term)+'" style="padding:12px;font:inherit;border:1px solid #9fbad8;border-radius:7px;min-height:48px;flex:1 1 180px;min-width:0"> <button type="submit" style="padding:12px;min-height:48px;font:inherit;border-radius:7px">운행후기 찾기</button></form><p>검색어 예시: 설악산탁송 · 오색탁송 · 강릉탁송 · 장거리대리운전</p><p><a href="/reviews/history/?kind=taksong&amp;q=설악산">설악산탁송 기록</a> · <a href="/reviews/history/?kind=taksong&amp;q=오색">오색탁송</a> · <a href="/reviews/history/?kind=taksong&amp;q=백담사">백담사탁송</a> · <a href="/reviews/history/?kind=taksong&amp;q=강릉">강릉탁송</a> · <a href="/reviews/history/?kind=taksong&amp;q=영덕">자전거길 영덕탁송</a></p>';
 const advanced='<fieldset id="history-advanced-filters-20261105" style="border:1px solid #b9cee2;border-radius:10px;padding:12px;margin:10px 0"><legend>실제 운행기록 조건별 찾기</legend><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px"><label>출발 지역<input form="history-advanced-search" name="from" value="'+esc(origin)+'" placeholder="부산" style="display:block;width:100%;padding:10px;min-height:44px"></label><label>도착 지역<input form="history-advanced-search" name="to" value="'+esc(destination)+'" placeholder="대구" style="display:block;width:100%;padding:10px;min-height:44px"></label><label>최소 당시요금(원)<input form="history-advanced-search" name="minFare" type="number" min="0" max="10000000" step="5000" value="'+(minFare||'')+'" style="display:block;width:100%;padding:10px;min-height:44px"></label><label>최대 당시요금(원)<input form="history-advanced-search" name="maxFare" type="number" min="0" max="10000000" step="5000" value="'+(maxFare||'')+'" style="display:block;width:100%;padding:10px;min-height:44px"></label></div><p style="font-size:14px">원본 자료에 차종이 구조화되어 있지 않아 차종 필터는 제공하지 않습니다. 차종을 임의로 분류하지 않습니다.</p><button form="history-advanced-search" type="submit" style="min-height:48px;padding:12px">조건별 후기 검색</button></fieldset>';
 const label=x=>x.service==='taksong'?'자동차탁송':x.service==='mixed'?'탁송+대리운전':'대리운전';
 const heading=x=>x.departure==='지역 비공개'&&x.destination==='지역 비공개'?x.date+' '+label(x)+' 운행완료 후기':x.departure==='지역 비공개'?x.destination+' 도착 '+label(x)+' 운행완료 후기':x.destination==='지역 비공개'?x.departure+' 출발 '+label(x)+' 운행완료 후기':x.departure+' → '+x.destination+' '+label(x)+' 운행완료 후기';
 const items=part.map(x=>'<li><a href="/reviews/history/'+x.id+'/">'+esc(heading(x))+'</a> · '+esc(x.date)+' · 당시 '+esc(x.fare)+' · <a href="/fare/?service='+(x.service==='daeri'?'daeri':'taksong')+((x.departure==='지역 비공개'||x.destination==='지역 비공개')?'':'&amp;from='+encodeURIComponent(x.departure)+'&amp;to='+encodeURIComponent(x.destination))+'">예상요금 조회</a> · <a href="tel:18114294">예약상담 1811-4294</a></li>').join('');
 const params='kind='+encodeURIComponent(kind)+(term?'&q='+encodeURIComponent(term):'')+(matchedRegion?'&region='+encodeURIComponent(regionSlug):'')+(origin?'&from='+encodeURIComponent(origin):'')+(destination?'&to='+encodeURIComponent(destination):'')+(minFare?'&minFare='+minFare:'')+(maxFare?'&maxFare='+maxFare:'');
 const pagination='<p>'+(p>1?'<a href="?'+params+'&page='+(p-1)+'">이전 40건</a> ':'')+' '+p+'/'+pages+'페이지 '+(p<pages?'<a href="?'+params+'&page='+(p+1)+'">다음 40건</a>':'')+'</p>';
 const specials='<p><a href="/설악산탁송/">설악산탁송 실제 후기·구간요금</a> · <a href="/special/cycling-trail-transport/">자전거길 종주탁송 후기</a> · <a href="/service/long-distance-taksong/">장거리탁송</a> · <a href="/fare/">전체 예상요금</a></p>';
 const sourceDistinction='<aside id="history-original-distinction" aria-label="운행완료 기록과 블로그 원문 구분"><h2>운행완료 기록과 네이버 블로그 글은 별도 자료입니다</h2><p>이 목록은 완료 운행기록의 날짜·출발지·도착지·당시 요금을 조회하는 자료입니다. <a href="/blog/">네이버 블로그 공개 원문 자료실</a>은 기존 공개 게시글로 연결되는 별도 모음입니다. 블로그 제목이나 지역 안내 글만으로 새로운 운행완료를 주장하지 않으며, 현재 예상요금은 별도 상담 후 확인합니다.</p></aside>';
 const note='<p>운영자가 완료로 확인한 과거 기록입니다. 원본의 탁 또는 톨포 구분으로 서비스 유형을 나눴으며, 기사 배차 메모·상세 주소·고객 개인정보는 공개하지 않습니다. 출발 또는 도착 지역이 비공개인 경우 참고요금 화면에는 해당 지역을 임의 입력하지 않습니다. 오색·백담사 같은 실제 장소만 확인되는 경우 장소명만 표시합니다. 기록요금은 현재 배차 확정요금이 아닙니다.</p>'+(list.length?'':'<p><strong>검색 결과가 없습니다.</strong> 다른 지역명으로 검색하거나 <a href="/reviews/history/?kind='+kind+'">전체 후기</a>로 돌아가세요. <a href="tel:18114294">상담 1811-4294</a></p>');
 const canonical='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/reviews/history/'+(kind==='all'&&!term&&p===1?'':'?'+params+(p>1?'&page='+p:''));
 const regionHeading=matchedRegion?matchedRegion.full_name+' '+(kind==='taksong'?'자동차탁송':kind==='daeri'?'대리운전':'대리운전·탁송')+' 실제 운행완료 후기':'전국 실제 운행완료 후기';
 return layout(regionHeading+' '+list.length+'건'+(kind==='taksong'?' | 자동차탁송':kind==='daeri'?' | 대리운전':kind==='mixed'?' | 혼합':''),'실제 완료 운행후기 '+list.length+'건. 운행 날짜, 출발지, 도착지, 당시 요금과 참고요금 연결.','<section id="history-filtered-completed-reviews-202611"><h1>'+esc(regionHeading)+' '+list.length+'건</h1><p><a href="/fare/?'+(kind==='daeri'||kind==='taksong'?'service='+kind+(matchedRegion?'&amp;':''):'')+(matchedRegion?'from='+encodeURIComponent(matchedRegion.full_name):'')+'" style="display:inline-block;min-height:48px;padding:12px;background:#0755a3;color:white;border-radius:9px;text-decoration:none;font-weight:800">예상요금 조회</a> <a href="tel:18114294" style="display:inline-block;min-height:48px;padding:12px;background:#ffe16b;color:#13243f;border-radius:9px;font-weight:800;text-decoration:none">전화 예약상담</a></p>'+mobileReviewBookingBar(kind,matchedRegion?matchedRegion.full_name:'')+(matchedRegion?'<p>이 목록은 해당 행정구역에 출발·도착이 확인된 완료 운행자료만 연결합니다. 같은 지명의 다른 지역은 구분합니다.</p><p><a href="'+servicePath(matchedRegion,kind==='daeri'?'daeri':'taksong')+'">'+esc(matchedRegion.full_name)+' 지역별 서비스 안내</a></p>':'')+nav+form+advanced+note+specials+sourceDistinction+'<h2>운행일·구간·당시 요금 확인</h2><ol>'+items+'</ol>'+pagination+'<p>전화상담 <a href="tel:18114294">1811-4294</a> · <a href="https://open.kakao.com/o/sGV88r7h" rel="noopener noreferrer" target="_blank">카카오상담</a></p></section>',canonical);
}
function rideFareUrl(ride){
 return '/fare/?'+new URLSearchParams({service:ride.service,from:ride.departure,to:ride.destination});
}
const rideUrl=x=>{const key=[x.date,x.service,x.departure,x.destination,x.fare||''].map(v=>String(v??'')).join('|');const match=publishedCaseByRideKey.get(key);return match?.path||'/reviews/'+x.publicId+'/';};
function ridePage(x){
 const service=x.service==='taksong'?'탁송':'대리운전',base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const safePlace=v=>String(v||'').replace(/\d{1,5}(?:-\d{1,5})?/g,'(상세주소 비공개)').slice(0,100);
 const title=[x.departure,x.destination].filter(Boolean).join(' → ')+' '+service+' 운행완료'+(x.fare?' | 요금 '+x.fare:'')+' | '+x.date;
 const desc=x.date+' '+service+' 완료 기록 · '+safePlace(x.departure)+'→'+safePlace(x.destination)+' · 당시 '+(x.fare||'요금 미기재')+'.';
 const body='<article><h1>'+esc(title)+'</h1><p>사용자 확인 완료 기록에 근거한 실제 운행 안내입니다. 개인정보 보호를 위해 상세 주소는 일부 생략합니다.</p><section><h2>운행 정보</h2><dl><dt>날짜</dt><dd>'+esc(x.date)+'</dd><dt>서비스</dt><dd>'+service+'</dd><dt>출발</dt><dd>'+esc(safePlace(x.departure))+'</dd><dt>도착</dt><dd>'+esc(safePlace(x.destination))+'</dd>'+(x.fare?'<dt>기록 요금</dt><dd>'+esc(x.fare)+'</dd>':'')+'</dl></section><section id="verified-ride-booking-shortcuts-20261105"><h2>이 운행 구간 예상요금 · 예약 바로가기</h2><p>위 금액은 해당 운행 당시의 기록입니다. 출발지·도착지·시간대 및 기사 이동 여건에 따라 달라집니다.</p><p><a href="/fare/?service='+x.service+'">출발·도착 예상요금 조회</a> · <a href="tel:18114294">전화 예약상담 1811-4294</a> · <a href="/service/corporate/#corporate-postpaid-guide-20261105">법인 후불 정산 안내</a></p></section>'+peakDispatchNotice()+'<p><a href="/reviews/">완료 운행 기록 목록</a> · <a href="/'+x.service+'/">'+service+' 서비스 안내</a></p></article>';
 return layout(title,desc,body+ridePriorityRegionLinks(x)+serviceJourneyLinks(x.service),base+rideUrl(x),base+'/assets/smart24-business-card-inline-v2.png');
}
function ridesIndex(){const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');return layout('실제 탁송·대리운전 운행 및 상담후기','전국 탁송·대리운전 완료 운행, 실제 예약 및 문의 기록과 당시 요금 안내', '<section><h1>실제 운행·예약·상담 기록</h1><p>완료 운행은 확인된 기록만 집계합니다. 예약·문의는 당시 상담 기록으로 구분하며 현재 확정요금이 아닙니다.</p><p><a href="/reviews/completed-calls-20261114/">467건 종료 기록 중 개인정보 제거 공개 구간 72건 보기</a> · <a href="/reviews/integrated-20261114/">통합 운영 소속 202건의 종료 운행기록·개인정보 제외 공개 구간 보기</a> · <a href="/fare/">출발·도착 예상요금</a> · <a href="tel:18114294">1811-4294 상담</a></p></section>'+ownerActivity.index()+'<section><h2>기존 완료 운행 기록</h2><ul>'+publicRides.slice().reverse().slice(0,100).map(x=>'<li><a href="'+rideUrl(x)+'">'+esc(x.date+' '+(x.service==='taksong'?'탁송':'대리운전')+' 완료 운행'+(x.fare?' · 당시 요금 '+x.fare:''))+'</a></li>').join('')+'</ul></section>'+ownerReview.national()+serviceJourneyLinks('daeri')+serviceJourneyLinks('taksong'),base+'/reviews/');}
const verifiedProvinceLocalityTokens={
 '강원특별자치도':['백담사 탐방지원센터','설악산 소공원','정선읍'],
 '부산광역시':['해운대중동']
};
function tripMatchesRegion(x,r){
 // Even a user-confirmed ride needs geographically valid attribution.
 // "방교동" is not 속초시 교동; "광주경안동" is not 광주광역시.
 const rawDeparture=String(x.departure||''),rawDestination=String(x.destination||'');
 if(r.level==='시도'&&(verifiedProvinceLocalityTokens[r.full_name]||[]).some(token=>
  [rawDeparture,rawDestination].some(place=>place.includes(token))))return true;
 return matchingHistoryRegion({rawDeparture,rawDestination},r,regions);
}

function ridePriorityRegionLinks(x){
 // Only independently confirmed public rides link back to matching regional service pages.
 if(!['daeri','taksong'].includes(x.service))return '';
 const original=priorityRegionalPages.filter(p=>p.kind===x.service).map(p=>regionByFullName.get(p.region)).filter(r=>r&&tripMatchesRegion(x,r)).slice(0,6);
 // Preserve the original reviewed hub links and add only source-matched focus
 // localities already owned by the sitemap, never homonyms or proposed routes.
 const focus=[...metroLongDistanceFocus.keys()].map(name=>regionByFullName.get(name))
  .filter(r=>r&&sitemapOwnerByPath[servicePath(r,x.service)]&&tripMatchesRegion(x,r))
  .sort((a,b)=>b.full_name.split(' ').length-a.full_name.split(' ').length).slice(0,6);
 const matches=[...new Map([...focus,...original].map(r=>[servicePath(r,x.service),r])).values()];
 if(!matches.length)return '';
 const label=x.service==='taksong'?'자동차탁송':'대리운전';
 return '<section><h2>이 운행기록과 관련된 지역별 '+label+' 안내</h2><ul>'+matches.map(r=>'<li><a href="'+servicePath(r,x.service)+'">'+esc(seoRegionLabel(r)+label)+' 지역 안내</a></li>').join('')+'</ul><p>지역 안내는 예약 조건과 기사 접근을 설명하며 실제 완료 기록은 이 운행 페이지의 확인된 내용에 한정됩니다.</p></section>';
}
// The saved public case HTML uses a different rendering path than legacy rides.
function publishedFocusRegionLinks(ride,existingHtml=''){
 if(!ride||!['daeri','taksong'].includes(ride.service)||!sitemapOwnerByPath[ride.path])return '';
 const kind=ride.service,label=kind==='daeri'?'대리운전':'자동차탁송';
 const existing=new Set([...existingHtml.matchAll(/href=["']([^"']+)["']/g)].map(m=>m[1]));
 const candidates=[...metroLongDistanceFocus.keys()].map(name=>regionByFullName.get(name))
  .filter(Boolean).sort((a,b)=>b.full_name.split(' ').length-a.full_name.split(' ').length);
 const selected=[];
 for(const r of candidates){
  const url=servicePath(r,kind);
  if(!sitemapOwnerByPath[url]||existing.has(url)||existing.has('https://jeongukdaeri.kr'+url))continue;
  const origin=tripMatchesRegion({departure:ride.departure,destination:''},r);
  const destination=tripMatchesRegion({departure:'',destination:ride.destination},r);
  if(!origin&&!destination)continue;
  existing.add(url);
  selected.push({r,url,role:origin&&destination?'출발·도착':origin?'출발':'도착'});
  if(selected.length===6)break;
 }
 if(!selected.length)return '';
 return '<section id="published-focus-region-links-20261128"><h2>공개 운행기록과 연결되는 중점지역 '+label+' 안내</h2><ul>'+selected.map(({r,url,role})=>'<li><a href="'+esc(url)+'">'+esc(r.full_name.replace(/\s*\(직할\)\s*/g,' ')+' '+label+' '+role+' 지역 안내')+'</a></li>').join('')+'</ul><p>공개된 출발·도착 지명과 일치하는 지역만 연결합니다. 당시 요금은 현재 견적이나 역방향 완료 운행을 뜻하지 않습니다.</p></section>';
}
function tripLine(x){return '<li>'+esc([x.date,x.departure+' → '+x.destination,x.fare].filter(Boolean).join(' · '))+' · '+esc(x.service||'운행')+' 완료</li>'}
const clean=s=>String(s||'').trim().slice(0,80);
const compact=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
const shortPlace=s=>String(s||'').replace(/(특별자치시|특별시|광역시|특별자치도|자치시|시|군|구|읍|면|동|리)$/,'');
const provinceSeoLabels={
 '서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천',
 '광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종',
 '경기도':'경기','강원특별자치도':'강원도','충청북도':'충북','충청남도':'충남',
 '전북특별자치도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주'
};
const seoRegionBase=r=>r.full_name==='부산광역시 기장군'?'기장군':r.level==='시도'?(provinceSeoLabels[r.name]||shortPlace(r.name)):['구','읍','면','동','리'].includes(r.level)?r.name:shortPlace(r.name);
const seoRegionCounts=new Map();
for(const region of regions){const name=seoRegionBase(region);seoRegionCounts.set(name,(seoRegionCounts.get(name)||0)+1)}
// A national keyword belongs on the national hub; duplicate locality names need their full legal hierarchy.
function seoRegionLabel(r){const short=seoRegionBase(r);return r.level==='시도'?short:(r.level==='리'||seoRegionCounts.get(short)>1?r.full_name:short)}

const regionAliases=r=>{
 const n=r.name,short=shortPlace(n),a=new Set([n]);if(['시도','시','군'].includes(r.level))a.add(short);
 if(r.level==='시도'){
  if(/광역시$/.test(n))a.add(short+'시');
  if(n==='서울특별시')a.add('서울시');
  if(n==='세종특별자치시')a.add('세종시');
  if(n==='강원특별자치도')a.add('강원도');
  if(n==='전북특별자치도'){a.add('전라북도');a.add('전북');}
  if(n==='제주특별자치도')a.add('제주도');
  const abbr={'경기도':'경기','충청북도':'충북','충청남도':'충남','전라남도':'전남','경상북도':'경북','경상남도':'경남'};
  if(abbr[n])a.add(abbr[n]);
 }
 return [...a].filter(Boolean);
};
const placeNames=r=>[r.full_name,r.name,shortPlace(r.name),regionAncestors(r).map(x=>shortPlace(x.name)).join(' ')].filter(Boolean);
const landmarks=[
 ['충북혁신도시',['진천군','음성군','덕산읍','맹동면']],
 ['강원혁신도시',['원주시']],['전북혁신도시',['전주시','완주군']],
 ['광주전남혁신도시',['나주시']],['경북혁신도시',['김천시']],
 ['경남혁신도시',['진주시']],['대구혁신도시',['동구']],
 ['부산혁신도시',['부산광역시']],['울산혁신도시',['중구']],['제주혁신도시',['서귀포시']],
 ['서울역',['서울특별시']],['광명역',['광명시']],['수서역',['강남구']],
 ['천안아산역',['아산시','천안시']],['강남역',['강남구','서초구']],
 ['역삼역',['역삼동']],['태백역',['태백시']],['정선역',['정선군']],
 ['부평역',['부평구']],['인천역',['중구','인천광역시']],
 ['경포대',['강릉시']],['경포해수욕장',['강릉시']],['주문진해수욕장',['강릉시']],['정동진해수욕장',['강릉시']],
 ['속초해수욕장',['속초시']],['낙산해수욕장',['양양군']],['하조대해수욕장',['양양군']],['서피비치',['양양군']],['망상해수욕장',['동해시']],['삼척해수욕장',['삼척시']],
 ['대천해수욕장',['보령시']],['무창포해수욕장',['보령시']],['만리포해수욕장',['태안군']],['꽃지해수욕장',['태안군']],['몽산포해수욕장',['태안군']],
 ['을왕리해수욕장',['중구','인천광역시']],['왕산해수욕장',['중구','인천광역시']],['동막해변',['강화군']],['제부도',['화성시']],
 ['해운대해수욕장',['해운대구']],['광안리해수욕장',['수영구']],['송정해수욕장',['해운대구']],['송도해수욕장',['서구','부산광역시']],['다대포해수욕장',['사하구']],
 ['일산해수욕장',['동구','울산광역시']],['진하해수욕장',['울주군']],['주전몽돌해변',['동구','울산광역시']],
 ['구룡포해수욕장',['포항시']],['영일대해수욕장',['포항시']],['월포해수욕장',['포항시']],['장사해수욕장',['영덕군']],['고래불해수욕장',['영덕군']],
 ['경주감포항',['경주시']],['구룡포항',['포항시']],['죽변항',['울진군']],['후포항',['울진군']],['대포항',['속초시']],['주문진항',['강릉시']],['묵호항',['동해시']],
 ['군산항',['군산시']],['격포항',['부안군']],['목포항',['목포시']],['여수항',['여수시']],['여수엑스포항',['여수시']],['녹동항',['고흥군']],['완도항',['완도군']],
 ['통영항',['통영시']],['삼천포항',['사천시']],['장승포항',['거제시']],['옥포항',['거제시']],['부산항',['부산광역시']],
 ['변산해수욕장',['부안군']],['격포해수욕장',['부안군']],['선유도해수욕장',['군산시']],['명사십리해수욕장',['완도군']],['율포해수욕장',['보성군']],['돌산해수욕장',['여수시']],
 ['상주은모래비치',['남해군']],['구조라해수욕장',['거제시']],['학동흑진주몽돌해변',['거제시']],['와현해수욕장',['거제시']],
 ['협재해수욕장',['제주시']],['금능해수욕장',['제주시']],['함덕해수욕장',['제주시']],['김녕해수욕장',['제주시']],['이호테우해수욕장',['제주시']],
 ['중문색달해수욕장',['서귀포시']],['표선해수욕장',['서귀포시']],['성산일출봉',['서귀포시']],['성산항',['서귀포시']],['모슬포항',['서귀포시']],
 ['용추계곡',['가평군']],['명지계곡',['가평군']],['어비계곡',['가평군']],['중원계곡',['양평군']],['벽계구곡',['양평군']],['백운계곡',['포천시']],['지장산계곡',['포천시']],['비둘기낭폭포',['포천시']],['송추계곡',['양주시']],['장흥유원지',['양주시']],['청평유원지',['가평군']],['산정호수',['포천시']],
 ['동막골계곡',['연천군']],['재인폭포',['연천군']],['남이섬',['춘천시']],['소양강댐',['춘천시']],['구곡폭포',['춘천시']],['흥정계곡',['평창군']],['장전계곡',['평창군']],['무릉계곡',['동해시']],['덕풍계곡',['삼척시']],['미인폭포',['삼척시']],['미천골계곡',['양양군']],['주전골계곡',['양양군']],['천불동계곡',['속초시']],['백담계곡',['인제군']],['내린천',['인제군']],['아침가리계곡',['인제군']],['수타사계곡',['홍천군']],['용소계곡',['홍천군']],
 ['화양구곡',['괴산군']],['쌍곡계곡',['괴산군']],['선유동계곡',['괴산군']],['송계계곡',['제천시']],['덕동계곡',['제천시']],['수옥폭포',['괴산군']],['월악산송계계곡',['제천시']],['만수계곡',['보은군']],['장령산자연휴양림',['옥천군']],['무창포유원지',['보령시']],['삽교호관광지',['당진시']],['예당호출렁다리',['예산군']],['계룡산동학사계곡',['공주시']],['갑사계곡',['공주시']],['칠갑산장곡사',['청양군']],
 ['내장산계곡',['정읍시']],['뱀사골계곡',['남원시']],['달궁계곡',['남원시']],['구천동계곡',['무주군']],['구천동관광특구',['무주군']],['운일암반일암',['진안군']],['대아저수지',['완주군']],['고산자연휴양림',['완주군']],['선운산도솔계곡',['고창군']],['채석강',['부안군']],
 ['담양관방제림',['담양군']],['죽녹원',['담양군']],['곡성섬진강기차마을',['곡성군']],['화순적벽',['화순군']],['백아산하늘다리',['화순군']],['피아골계곡',['구례군']],['화엄사계곡',['구례군']],['천은사계곡',['구례군']],['지리산중산리계곡',['산청군']],['대원사계곡',['산청군']],['백무동계곡',['함양군']],['칠선계곡',['함양군']],
 ['수승대유원지',['거창군']],['월성계곡',['거창군']],['용추계곡함양',['함양군']],['농월정계곡',['함양군']],['얼음골계곡',['밀양시']],['표충사계곡',['밀양시']],['호박소계곡',['밀양시']],['장유대청계곡',['김해시']],['내원사계곡',['양산시']],['홍류동계곡',['합천군']],['합천영상테마파크',['합천군']],
 ['팔공산동화사',['대구광역시']],['비슬산자연휴양림',['달성군']],['주왕산절골계곡',['청송군']],['주산지',['청송군']],['불영계곡',['울진군']],['왕피천계곡',['울진군']],['덕구계곡',['울진군']],['성류굴',['울진군']],['보경사계곡',['포항시']],['옥계계곡',['영덕군']],['용연폭포',['영덕군']],['문경새재',['문경시']],['선유동계곡문경',['문경시']],
 ['에버랜드',['용인시']],['한국민속촌',['용인시']],['서울대공원',['과천시']],['서울랜드',['과천시']],['롯데월드',['송파구']],['이월드',['달서구']],['경주월드',['경주시']],['통도환타지아',['양산시']],['제주신화월드',['서귀포시']],['천지연폭포',['서귀포시']],['정방폭포',['서귀포시']],['돈내코계곡',['서귀포시']],['쇠소깍',['서귀포시']],['안덕계곡',['서귀포시']]
];
const landmarkSlug=name=>'place-'+Buffer.from(name,'utf8').toString('hex');
const landmarkBySlug=new Map(landmarks.map(item=>[landmarkSlug(item[0]),item]));
const landmarkRegions=item=>regions.filter(r=>item[1].some(area=>regionAncestors(r).some(x=>x.name===area))).filter(r=>item[1].includes(r.name)).slice(0,8);
function landmarkPage(item){
 const linkedKeyword=keywordEngine.byTerm.get(keywordEngine.compact(item[0]));if(linkedKeyword)return keywordEngine.itemPage(linkedKeyword);
 const [name,areas]=item,slug=landmarkSlug(name),base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr'),url=base+'/place/'+slug+'/';
 const linked=landmarkRegions(item);
 const category=name.includes('혁신도시')?'혁신도시 생활권':name.endsWith('역')?'철도역 주변':/(해수욕장|해변|비치|경포대|제부도)/.test(name)?'해수욕장·해변 관광권':/(항|포항)$/.test(name)?'항구·항만·포구':/(계곡|구곡|폭포|천|골)$/.test(name)?'계곡·자연휴양지':/(유원지|월드|랜드|관광지|테마파크|호수|대공원|민속촌)/.test(name)?'유원지·관광시설':'주요 생활권';
 const desc=name+' 대리운전·탁송 예약, 예상요금 및 빠른배차 상담 안내. 인근 행정구역과 연결되는 이동은 정확한 출발지·도착지와 시간에 따라 배차 조건이 달라집니다.';
 const body='<section><h2>'+esc(name)+' 대리운전·탁송 예약 안내</h2><p>'+esc(category)+'에서 대리운전과 차량탁송을 이용하려면 정확한 출발 위치, 목적지, 날짜와 희망 시간을 알려주세요. 철도역은 승하차 위치를, 해수욕장·해변은 주차장과 성수기 통제를, 항구·포구는 부두 출입 제한을, 계곡·유원지는 진입로·주차장·통제 시간과 기사 복귀 동선을 확인해야 합니다. 실제 배차 가능 여부는 상담 후 안내합니다.</p><h3>예상요금 확인</h3><p>도로거리·시간대·차량 종류·기사 이동 및 복귀 조건·통행료에 따라 참고요금이 달라질 수 있습니다. 최종 요금은 상담으로 확인합니다.</p><p><a href="/fare/">참고요금 계산기 →</a></p><h3>빠른배차 상담</h3><p>정확한 주소와 차량 위치를 전달하면 기사 배정 가능 여부를 신속히 확인하는 데 도움이 됩니다. 즉시 배차를 보장하지 않습니다.</p><p><a class="cta" href="tel:18114294">예약·요금·빠른배차 '+PHONE+'</a></p></section><section><h2>인근 지역 대리운전·탁송</h2><ul>'+linked.map(r=>'<li><a href="'+canonical(r.slug)+'">'+esc(r.full_name)+' 대리운전·탁송</a></li>').join('')+'</ul><p>인근 지역 연결은 서비스 상담을 위한 정보이며 기사 상주를 의미하지 않습니다.</p></section>';
 return layout(name+' 대리운전·탁송 | 예약·예상요금·빠른배차',desc,body,url);
}
const landmarkMatches=(r,query)=>landmarks.some(([name,areas])=>compact(name).includes(compact(query))&&areas.some(a=>regionAncestors(r).some(x=>x.name===a)));
// Treat service suffixes as search intent, not part of a locality name.
const regionMatches=(r,q)=>{
 const term=compact(q).replace(/(?:전국)?(?:자동차|차량)?탁송$|대리운전$/,'')||compact(q);
 return placeNames(r).some(n=>compact(n).includes(term))||landmarkMatches(r,term);
};
const regionAncestors=r=>{const a=[];let cur=r;while(cur){a.unshift(cur);cur=cur.parent_slug?bySlug.get(cur.parent_slug):null}return a};
const regionContext=r=>({읍:'읍내·인접 마을',면:'면 소재지·인접 마을',리:'마을·인접 읍면',동:'주거지·상업시설',구:'구내 주요 생활권',군:'읍·면·리 지역',시:'시내·외곽 지역',시도:'시·군·구별 지역'})[r.level]||'해당 지역';
function serviceBrand(kind){return kind==='daeri'?'스마트전국대리운전':'스마트24시전국탁송'}
const cardSvg=(label,kind)=>{
 // The caller already supplies seoRegionLabel(); never strip suffixes again: '대구' would become '대'.
 const full=String(label||'전국').trim(),place=label?full:'';
 const prefix=place?place.replace(/\s+/g,''):'';

 if(kind){
  // Preserve distinct service artwork; cover only its fixed Gangneung banner.
  const labelText=prefix+(kind==='taksong'?'탁송':'대리운전');
  const size=Math.min(55,Math.max(23,Math.floor(970/Math.max(labelText.length,8))));
  const phone=kind==='taksong'&&/^(제주|제주도)$/.test(place)?'1877-5245':'1811-4294';
  const purpose=kind==='taksong'?'자동차탁송 · 차량 인수·이동·인계':'대리운전 · 고객 차량 대신 운전';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800" role="img" aria-labelledby="card-title card-desc">
<title id="card-title">${esc(labelText)} · ${esc(purpose)} · 상담 ${phone}</title>
<desc id="card-desc">${esc(place||'전국')} ${esc(purpose)} 지역명 맞춤 상담 명함 이미지. 다른 지역명이나 운행 완료 사실을 표시하지 않음. 대표 상담 ${phone}.</desc>
<rect x="0" y="0" width="1200" height="800" fill="#f4f8fc"/>
<defs><linearGradient id="identity-band" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#006179"/><stop offset=".5" stop-color="#0b4a79"/><stop offset="1" stop-color="#006179"/></linearGradient></defs>
<rect x="0" y="0" width="1200" height="82" fill="url(#identity-band)"/>
<text x="600" y="56" font-family="sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" stroke="#032d45" stroke-width="2" paint-order="stroke fill" fill="#fff04b">${esc(labelText)}</text>
${kind==='daeri'? `<rect x="0" y="604" width="1200" height="116" fill="#eef7ff"/>
<rect x="12" y="610" width="280" height="102" rx="12" fill="#0e518b"/><rect x="310" y="610" width="280" height="102" rx="12" fill="#087b8c"/><rect x="608" y="610" width="280" height="102" rx="12" fill="#16418b"/><rect x="906" y="610" width="280" height="102" rx="12" fill="#0d6288"/>
<g font-family="sans-serif" font-size="26" font-weight="800" fill="#fff" text-anchor="middle"><text x="152" y="650">일반·심야</text><text x="152" y="686">대리운전</text><text x="450" y="650">장거리·예약</text><text x="450" y="686">대리운전</text><text x="748" y="650">골프장·일일기사</text><text x="748" y="686">왕복·대기 상담</text><text x="1046" y="650">법인·단체</text><text x="1046" y="686">대리운전</text></g>` : ''}
<rect x="0" y="720" width="1200" height="80" fill="#092548"/>
<text x="600" y="764" font-family="sans-serif" font-size="28" font-weight="900" fill="#fff" text-anchor="middle">${esc((place||'전국')+' '+(kind==='taksong'?'자동차탁송':'대리운전')+' 예약 상담 · '+phone)}</text>
<text x="600" y="793" font-family="sans-serif" font-size="19" fill="#dbeafe" text-anchor="middle">지역별 기사 배정 및 확정 요금은 상담 후 확인 · 실제 운행 사진 아님</text>
</svg>`;
 }
 const first=prefix+'대리운전',second=prefix+'탁송';
 const daeriHeading=esc(first),taksongHeading=esc(second),size=Math.min(32,Math.floor(850/Math.max(first.length,second.length)));
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800" role="img" aria-labelledby="card-title"><title id="card-title">${esc(full)} 스마트전국대리운전 스마트24시탁송 1811-4294</title><rect x="0" y="0" width="1200" height="800" fill="#f4f8fc"/><defs><linearGradient id="banner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#007e91"/><stop offset="0.55" stop-color="#004252"/><stop offset="1" stop-color="#008d9d"/></linearGradient></defs><rect x="200" y="7" width="884" height="74" rx="8" fill="url(#banner)"/><g font-family="sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" stroke="#002b3a" stroke-width="1.8" paint-order="stroke fill"><text x="642" y="36" fill="#ffffff">${daeriHeading}</text><text x="642" y="70" fill="#fff04b">${taksongHeading}</text></g></svg>`;
};
function renderCardArtwork(label,kind){
 // Full region and service identity is generated in the SVG, with no baked-in
 // source-city text. The PNG size is 1200x800 for crawler preview support.
 if(kind){
  const overlay=cardSvg(label,kind).replace(/<image[^>]+\/>/,'');
  // Render text-only region and service identity; never composite a photograph.
  return require('sharp')({create:{width:1200,height:800,channels:4,background:'#f4f8fc'}}).composite([{input:Buffer.from(overlay),left:0,top:0}]).png({palette:false,compressionLevel:6}).toBuffer();
 }
 const overlay=cardSvg(label).replace(/<image[^>]+\/>/,'');
 return require('sharp')({create:{width:1200,height:800,channels:4,background:'#f4f8fc'}}).composite([{input:Buffer.from(overlay),left:0,top:0}]).png({palette:true,quality:95,effort:3}).toBuffer();
}
const regionalCardPngs=new Map();
const regionalCardWebps=new Map();
function regionalCardWebp(r,kind){
 const key=r.slug+'-'+kind;
 if(regionalCardWebps.has(key))return regionalCardWebps.get(key);
 // Render the on-screen WebP directly.  Previously each preview waited for a
 // full 1200px PNG encode and a second WebP encode, delaying mobile cards.
 // The original PNG route remains untouched for zoom and social previews.
 const overlay=cardSvg(seoRegionLabel(r),kind)
  .replace(/<image[^>]+\/>/,'')
  .replace('width="1200" height="800"','width="800" height="533"');
 const render=require('sharp')({create:{width:800,height:533,channels:4,background:'#f4f8fc'}})
  .composite([{input:Buffer.from(overlay),left:0,top:0}])
  .webp({quality:78,effort:2}).toBuffer()
  .catch(err=>{regionalCardWebps.delete(key);throw err});
 regionalCardWebps.set(key,render);
 if(regionalCardWebps.size>64)regionalCardWebps.delete(regionalCardWebps.keys().next().value);
 return render;
}
function regionalCardPng(r,kind,topic){
 const key=r.slug+(kind?'-'+kind:'');
 if(regionalCardPngs.has(key))return regionalCardPngs.get(key);
 const promise=renderCardArtwork(seoRegionLabel(r),kind).catch(err=>{regionalCardPngs.delete(key);throw err});
 regionalCardPngs.set(key,promise);
 if(regionalCardPngs.size>64)regionalCardPngs.delete(regionalCardPngs.keys().next().value);
 return promise;
}
const cardPath=(slug)=>'/card/'+encodeURIComponent(slug)+'.svg';
// Version the new locality-first taksong image to bypass 24-hour cached old cards.
const cardPngPath=(slug,kind)=>'/card/'+encodeURIComponent(slug)+(kind?'-'+kind+'-brand-v7.png':'-inline-v2.png');
const cardPreviewWebpPath=(slug,kind)=>'/card/'+encodeURIComponent(slug)+'-'+kind+'-brand-v7.webp';
const canonical=(slug)=>'/region/'+encodeURIComponent(slug)+'/';
const link=(slug)=>'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+canonical(slug);
const compactTrafficPanel="<aside class=\"traffic-stats\" id=\"traffic-stats-panel\" aria-label=\"스마트24 접속 기록 및 전화 버튼 통계\">\n <div class=\"traffic-stats-lines\" aria-live=\"polite\">\n  <span class=\"traffic-stat\" title=\"점검 포함 접속 기록\">오늘방문 <strong id=\"today-visit-number\">—</strong></span>\n  <span class=\"traffic-stat\" title=\"누적 접속 기록\">누적방문 <strong id=\"total-visit-number\">—</strong></span>\n  <span class=\"traffic-stat\" title=\"한국시간 오늘 전화 버튼 클릭\">오늘 전화클릭 <strong id=\"today-phone-click-number\">—</strong></span>\n  <button type=\"button\" class=\"traffic-call-trigger\" id=\"traffic-call-trigger\" aria-controls=\"traffic-sources-detail\" aria-expanded=\"false\" title=\"집계 기준 확인\">누적 전화클릭 <strong id=\"phone-click-number\">—</strong> ▾</button>\n </div>\n <div class=\"traffic-sources\" id=\"traffic-sources-detail\" hidden>\n  <strong class=\"traffic-source-heading\">오늘 전화클릭 (한국시간)</strong>\n  <p>1811-4294 버튼 클릭 횟수는 상단에 표시됩니다.</p>\n  <strong class=\"traffic-source-heading\">접속 집계 안내</strong>\n  <p>접속은 순방문자·검색 노출이 아니며 점검을 포함할 수 있습니다. 클릭은 실제 통화·예약 건수가 아닙니다.</p>\n  <label class=\"traffic-optout-label\"><input type=\"checkbox\" id=\"exclude-my-visits\"> 이 브라우저의 점검 방문·전화클릭 제외</label>\n  <small class=\"traffic-mode-note\" id=\"traffic-mode-note\">이미 기록된 수치는 자동 차감되지 않습니다.</small>\n  <strong class=\"traffic-source-heading\">전화 버튼 클릭 경로</strong>\n  <ol id=\"phone-source-list\" aria-live=\"polite\"><li>확인 중입니다.</li></ol>\n  <small class=\"traffic-source-note\">검색 노출·클릭은 네이버 서치어드바이저 확인</small>\n </div>\n</aside>";
// A short mobile fare-to-call route on existing canonical administrative service pages.
function mobileRegionConversion(canonicalUrl){
 let pathname='';try{pathname=new URL(canonicalUrl).pathname}catch{return ''}
 const match=pathname.match(/^\/(daeri|taksong)\/(.+)\/$/);
 if(!match)return '';
 const region=byPath.get(match[2]);if(!region)return '';
 // Preserve the dedicated Jeju transfer number in the always-visible mobile action.
 const jeju=match[1]==='taksong'&&region.full_name.includes('제주');
 const digits=jeju?'18775245':'18114294',phone=jeju?'1877-5245':'1811-4294';
 const target='/fare/?service='+match[1]+'&amp;from='+encodeURIComponent(region.full_name);
 const css='<style id="regional-mobile-consult-20261107">@media(max-width:650px){body{padding-bottom:calc(83px + env(safe-area-inset-bottom))}.regional-mobile-consult{display:grid!important;position:fixed;bottom:0;left:0;right:0;z-index:11000;grid-template-columns:minmax(0,1fr) minmax(0,1.65fr);gap:8px;padding:8px 11px calc(8px + env(safe-area-inset-bottom));background:#102544;box-shadow:0 -4px 15px #11284644}.regional-mobile-consult a{min-height:48px;display:flex;justify-content:center;align-items:center;padding:6px;border-radius:9px;text-align:center;text-decoration:none;font-size:14px;font-weight:900;color:#123c63;background:white}.regional-mobile-consult a:last-child{background:#ffe16b;color:#102544;font-size:clamp(15px,4vw,20px);font-weight:900;touch-action:manipulation}.regional-mobile-consult a:focus-visible{outline:3px solid #ff9800;outline-offset:2px}}@media(min-width:651px){.regional-mobile-consult{display:none}}</style>';
 return css+'<nav class="regional-mobile-consult" aria-label="현재 지역 요금조회와 전화상담" style="display:none"><a href="'+target+'">이 지역 출발 요금조회</a><a href="tel:'+digits+'" aria-label="전화 상담 '+phone+'">☎ '+phone+' 전화상담</a></nav>';
}
// Contact-first UI for existing administrative service pages. No new URLs or index-policy changes.
function regionalHeaderConsult(canonicalUrl){
 let pathname='';try{pathname=new URL(canonicalUrl).pathname}catch{return ''}
 const match=pathname.match(/^\/(daeri|taksong)\/(.+)\/$/);
 if(!match)return '';
 const region=byPath.get(match[2]);if(!region)return '';
 const isT=match[1]==='taksong',service=isT?'자동차탁송':'대리운전';
 const jeju=isT&&region.full_name.includes('제주');
 const phone=jeju?'1877-5245':'1811-4294',digits=jeju?'18775245':'18114294';
 const primaryLabel=isT?'자동차탁송 바로 전화상담':'지금 대리운전 호출';
 const seasonalNote=isT?'':require('./lib/year-end-long-distance-20261208.cjs').seasonalCallNote();
 const primaryHint=isT?'누르면 전화 연결':'누르면 전화 연결 · 현재 위치와 목적지를 말씀해 주세요';
 const primaryStyle=isT?'':'grid-column:1/-1;min-height:88px;';
 return '<div id="regional-header-consult-20261203" role="group" aria-label="'+esc(region.full_name)+' '+service+' 바로 예약 상담" style="flex-basis:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px;align-items:center"><strong style="grid-column:1/-1;font-size:clamp(17px,4.5vw,22px);line-height:1.3;color:white">'+esc(region.full_name)+' '+service+'</strong><a href="tel:'+digits+'" aria-label="'+service+' 전화 상담 '+phone+'" style="display:flex;align-items:center;justify-content:center;min-height:64px;padding:8px;border-radius:10px;background:#ffe16b;color:#102544;font-size:clamp(26px,7vw,36px);line-height:1.2;font-weight:900;text-decoration:none;text-align:center;flex-direction:column;touch-action:manipulation;'+primaryStyle+'"><span style="font-size:17px">☎ '+primaryLabel+'</span><strong>'+phone+'</strong><span style="font-size:13px">'+primaryHint+'</span></a><a href="https://open.kakao.com/o/sGV88r7h" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:8px;border-radius:10px;background:#fee500;color:#30251a;font-weight:900;text-decoration:none;text-align:center"><span aria-hidden="true" style="width:26px;height:26px;flex:none;background:url(/assets/kakao-consult-icon.svg) center/contain no-repeat"></span>카카오톡 상담 (08:00~20:00)</a><small style="grid-column:1/-1;color:#fff;font-weight:700">'+(isT?'요금조회 입력 없이 바로 상담 · 출발지·도착지와 희망 시간을 알려주세요.':'주소 입력 없이 전화로 접수 · 음주 후 직접 운전하지 마세요.')+(seasonalNote?' · '+esc(seasonalNote):'')+'</small></div>';
}
function regionalFooterPhone(canonicalUrl){
 try{
  const m=new URL(canonicalUrl).pathname.match(/^\/taksong\/(.+)\/$/);
  const r=m&&byPath.get(m[1]);
  if(r&&r.full_name.includes('제주'))return {digits:'18775245',label:'1877-5245'};
 }catch{}
 return {digits:'18114294',label:PHONE};
}
const BUSINESS_REGISTRATION_NUMBER='246-25-01480';
const layout=(title,desc,body,canonicalUrl,cardUrl,regionalFooter='')=>`<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="icon" href="/favicon.ico" type="image/x-icon" sizes="any"><meta name="naver-site-verification" content="84fa95fd88543581b31253642e024bcd7afde755"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | ${SITE_NAME}</title><meta name="description" content="${esc(desc)}"><link rel="alternate" type="application/rss+xml" title="전국대리운전 실제 완료 운행기록 RSS" href="https://${process.env.PUBLIC_HOST||'jeongukdaeri.kr'}/rss.xml"><link rel="canonical" href="${esc(canonicalUrl)}"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="${SITE_NAME}">${canonicalUrl==='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/'?`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebSite',name:SITE_NAME,alternateName:'스마트24',url:canonicalUrl}).split('<').join('\\u003c')}</script>`:''}<meta property="og:url" content="${esc(canonicalUrl)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${cardUrl?`<meta property="og:image" content="${esc(cardUrl)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(cardUrl)}">`:``}<link rel="stylesheet" href="/assets/traffic-summary.css?v=20261030"><style>*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:linear-gradient(180deg,#e9f3ff 0,#f5f9ff 340px,#f6f9fd 100%);color:#142b46;font:17px/1.75 system-ui,'Malgun Gothic',sans-serif}header,footer{background:linear-gradient(125deg,#07366e,#0866b6 65%,#1494d6);color:#fff;padding:24px max(5%,calc((100vw - 1100px)/2));}header{display:flex;flex-wrap:wrap;align-items:center;gap:12px;border-bottom:4px solid #5ac4ff}header .service-head-links{display:flex;flex-wrap:wrap;gap:9px;width:100%}header .service-head-links a{background:#ffffff20;border:1px solid #ffffff55;padding:6px 12px;border-radius:999px;color:#fff;text-decoration:none;font-size:15px;font-weight:700}header>.page-title,header>h1,header>p{flex-basis:100%;margin:3px 0}header h1,header .page-title{color:#fff;letter-spacing:-.035em}header a,footer a{color:#fff}main{max-width:1100px;margin:auto;padding:22px 16px 50px}section{background:#fff;padding:25px;border-radius:17px;margin:18px 0;border:1px solid #d5e7f7;box-shadow:0 6px 22px #0a4c8c0b}h1,.page-title{font-size:clamp(26px,4vw,40px);line-height:1.3}h2{font-size:clamp(21px,2.6vw,26px);line-height:1.4;color:#07539c;letter-spacing:-.025em}h3{color:#164a7a}a{color:#075da8;text-underline-offset:3px}a:hover{color:#003d7d}.cta{display:inline-block;background:#0868bc;color:#fff;padding:12px 20px;border-radius:11px;font-weight:800;text-decoration:none;box-shadow:0 4px 12px #0868bc30}.cta:hover{background:#034f95;color:#fff}li{margin:7px 0}section a:focus-visible,header a:focus-visible,.cta:focus-visible{outline:3px solid #ffbc42;outline-offset:3px}footer{font-size:15px}@media(max-width:600px){header,footer{padding:18px 16px}main{padding:12px 10px 32px}section{padding:17px;border-radius:13px}header .service-head-links a{padding:5px 9px;font-size:14px}.cta{display:block;text-align:center;margin:8px 0}}</style></head><body><header>${regionalHeaderConsult(canonicalUrl)}${compactTrafficPanel}<nav class="service-head-links" aria-label="바로가기"><a href="/">홈</a> · <a href="/daeri/">대리운전</a> · <a href="/taksong/">자동차탁송</a> · <a href="/region/">지역 검색</a></nav>${/<h1(?:\s|>)/i.test(body)?`<p class="page-title">${esc(title)}</p>`:`<h1>${esc(title)}</h1>`}<p>${SITE_NAME}</p></header><main>${body}</main><footer>${regionalFooter}<p>사업자등록번호: ${BUSINESS_REGISTRATION_NUMBER}</p>상담 <a href="tel:${regionalFooterPhone(canonicalUrl).digits}" aria-label="${regionalFooterPhone(canonicalUrl).label} 전화 상담">${regionalFooterPhone(canonicalUrl).label}</a> · <a href="https://open.kakao.com/o/sGV88r7h" target="_blank" rel="noopener noreferrer">카카오톡 상담</a> (08:00~20:00) · 실제 배차·요금은 상담 후 확인</footer>${mobileRegionConversion(canonicalUrl)}</body></html>`;
const localAreaGuides={
 '속초시':{nearby:['양양군','고성군','인제군'],places:['설악동','대포항','속초해수욕장','청호동','조양동'],description:'속초 시내와 관광·숙박 지역에서 출발하는 대리운전, 설악산 산행 후 차량 회수 탁송, 양양·고성·인제 방면 및 수도권 장거리 운행은 출발 장소와 기사 접근·복귀 동선을 함께 확인해야 합니다. 외곽이나 야간에는 예약 시간과 정확한 주차 위치를 미리 알려주세요.'}
};
function bookingGuide(kind,r){
 const isT=kind==='taksong',label=isT?'탁송':'대리운전';
 const location=r?(r.full_name||r.name):'전국';
 const fare='/fare/?service='+kind+(r?'&amp;from='+encodeURIComponent(location):'');
 const local=r?(/강원/.test(location)?'강원 출발은 영서·영동 사이 이동과 운행 후 복귀 교통편을 함께 확인하세요. 해변·숙박시설 출발이라면 주차장 이름과 차량 위치를 알려주세요.':/제주/.test(location)?'제주 내 차량 이동과 선박을 이용하는 육지 이동은 인수 절차가 다릅니다. 항만 인계나 선적이 필요한 경우 별도 가능 여부부터 상담하세요.':/[면리]$/.test(r.name)?'마을 진입로와 차량을 인수할 수 있는 지점을 확인하세요. 주소만으로 주차 위치를 찾기 어려우면 건물명이나 위치 설명을 함께 전달해주세요.':/[동구]$/.test(r.name)?'지하주차장 층·구역과 출차 방법을 알려주세요. 혼잡한 상가나 공동주택은 기사와 만날 위치를 정하면 인수 지연을 줄일 수 있습니다.':'시내와 외곽은 기사 접근·복귀 조건이 다를 수 있습니다. 정확한 주소와 희망 시간을 기준으로 배차 가능 여부를 확인하세요.'):'';
 const checks=isT?[
 ['차량을 직접 운전하는 탁송인가요?','차량을 기사가 운전해 이동하는 방식과 캐리어·견인 운송은 다릅니다. 차량 운행 가능 상태와 필요한 방식을 먼저 설명해주세요.'],
 ['보험은 어디까지 적용되나요?','배정 기사와 차량에 적용되는 보험, 보상 한도·면책금·제외 항목을 출발 전에 확인하세요. 고가차·화물차·특수차는 차종을 구체적으로 전달해주세요.'],
 ['견적 외 비용이 있나요?','통행료·주유비·주차비·대기비·경유 비용의 포함 여부와 부담 주체를 확인하고, 조건이 달라지면 출발 전에 다시 협의하세요.'],
 ['인수·인계는 어떻게 준비하나요?','차량 외관·계기판·주행거리·연료 상태를 사진으로 남기고 키 전달 방법, 인계 담당자, 도착 후 확인 방법을 정하세요.']
 ]:[
 ['어떤 운행을 예약하나요?','귀가·장거리·골프장 이동 등 이용 목적, 고객 동승 인원, 경유지와 차종을 알려주세요.'],
 ['기사는 어디서 만나나요?','상호명만 전달하기보다 주차장 층·구역, 출차 방법과 만날 위치를 알려주세요.'],
 ['요금 외 확인할 비용은 무엇인가요?','경유·대기·통행료·주차비의 포함 여부를 확인하세요. 목적지나 대기 시간이 바뀌면 운행 전에 요금을 다시 협의하세요.'],
 ['차량과 보험 확인은 어떻게 하나요?','수동변속기·대형차·수입차 등 차량 조건과 기사 운전 가능 여부, 적용 보험과 보상 조건을 배차 상담에서 확인하세요.']
 ];
 return '<section class="booking-guide"><h2>'+label+' 업체 선택 전 확인할 4가지</h2><p>가격과 함께 운행 방식·비용 범위·차량 인계 조건을 비교하세요. 아래는 상담에서 확인할 항목이며 특정 보험이나 보상 조건을 보장하는 안내는 아닙니다.</p>'+checks.map(([q,a])=>'<h3>'+q+'</h3><p>'+a+'</p>').join('')+'</section>'+(local?'<section><h2>'+esc(location)+' 출발 전 확인</h2><p>'+local+'</p><p>출발지: '+esc(location)+' 내 정확한 주소 · 도착지 · 희망 시간 · 차종을 준비해주세요.</p></section>':'')+'<section><h2>요금조회부터 차량 인계까지</h2><ol><li>출발지·도착지를 입력해 도로거리와 참고요금을 조회합니다.</li><li>전화로 시간·차종·경유·추가 비용과 배차 가능 여부를 확인합니다.</li><li>기사 배정과 최종 금액, 만날 장소를 확인한 뒤 운행을 진행합니다.</li><li>목적지 도착 후 차량 상태와 키 인계를 확인합니다.</li></ol><p><a class="cta" href="'+fare+'">'+label+' 예상요금 조회</a> <a class="cta" href="tel:18114294">전화 상담 '+PHONE+'</a></p></section>';
}
const neighborhoodStories=[
 {name:'경리단길',area:'서울특별시 용산구',title:'비 오는 경리단길, 파전과 막걸리 뒤의 귀갓길',text:'이태원과 해방촌 사이 골목에서 저녁 약속을 마쳤다면 주차 위치와 귀가 목적지를 미리 확인하세요. 비가 내리는 날에는 기사와 만날 출입구를 구체적으로 정하는 것이 좋습니다.'},
 {name:'가로수길',area:'서울특별시 강남구',title:'가로수길의 가을밤, 저녁 모임 뒤 편안한 귀가',text:'신사동 가로수길에서 식사와 모임을 마친 뒤에는 건물 앞 정차 가능 위치와 차량 주차장을 확인하세요. 강남에서 수도권 외곽으로 가는 장거리 대리운전도 사전 예약을 상담할 수 있습니다.'},
 {name:'해방촌',area:'서울특별시 용산구',title:'해방촌의 겨울밤, 골목길을 내려오는 귀갓길',text:'경사진 골목과 주차 위치가 서로 다를 수 있어 정확한 차량 위치를 전달하는 것이 중요합니다. 눈이 내리는 날에는 출발 가능 시각과 도로 상황을 함께 확인하세요.'},
 {name:'연남동',area:'서울특별시 마포구',title:'연남동의 비 오는 저녁, 골목 맛집에서 집으로',text:'연트럴파크 주변 저녁 모임을 마친 뒤 차량이 있는 주차장과 기사 만남 장소를 구분해 알려주세요.'},
 {name:'성수동',area:'서울특별시 성동구',title:'성수동의 늦은 저녁, 서울숲 근처에서 돌아가는 길',text:'성수동 카페거리와 서울숲 주변은 목적지에 따라 이동 동선이 달라집니다. 모임 전에 귀가 시간을 알려주면 예약 상담에 도움이 됩니다.'},
 {name:'해리단길',area:'부산광역시 해운대구',title:'비 오는 해리단길의 저녁, 해운대에서 안전한 귀가',text:'해운대역 인근 골목에서 식사 후 이동할 때는 정확한 차량 주차장과 목적지를 전달하세요. 부산 시내뿐 아니라 타 지역 장거리 예약도 상담할 수 있습니다.'},
 {name:'광안리',area:'부산광역시 수영구',title:'광안리 야경이 아름다운 밤, 모임 뒤 부산대리운전',text:'광안리 해변 주변은 주말 저녁 차량과 보행자가 많을 수 있습니다. 해변 인근 주차장 이름과 기사 만남 장소를 미리 정해주세요.'},
 {name:'전포카페거리',area:'부산광역시 부산진구',title:'전포카페거리의 가을 저녁, 서면에서 돌아가는 길',text:'전포동 골목과 서면 일대는 주차 위치를 정확히 공유하는 것이 중요합니다. 늦은 귀가나 장거리 이동은 출발 시간을 미리 상담하세요.'},
 {name:'양리단길',area:'강원특별자치도 양양군',title:'양리단길의 여름밤, 인구해변에서 돌아가는 길',text:'양양 인구해변과 죽도해변 일대의 저녁 모임 뒤에는 숙소와 차량 위치를 구분해 알려주세요. 관광 성수기에는 기사 수급을 고려한 사전 예약이 유리할 수 있습니다.'},
 {name:'동성로',area:'대구광역시 중구',title:'동성로의 반짝이는 밤, 저녁 모임 후 대구대리운전',text:'대구 도심의 모임을 마치고 귀가할 때는 차량이 있는 주차장과 출차 가능 시간을 먼저 확인하세요.'},
 {name:'교동',area:'대구광역시 중구',title:'대구 교동의 비 오는 밤, 골목 식당에서 귀가까지',text:'교동 골목에서 모임 후 출발할 때는 차량 위치와 기사 만남 장소를 미리 알려주세요.'},
 {name:'봉명동',area:'대전광역시 유성구',title:'봉명동의 주말 저녁, 유성에서 편안하게 돌아가는 길',text:'유성구 봉명동에서 식사나 모임을 마쳤다면 귀가 목적지와 출발 예정 시간을 전달해 대리운전 배차를 상담하세요.'},
 {name:'동명동',area:'광주광역시 동구',title:'동명동 골목의 가을밤, 광주대리운전 예약 안내',text:'광주 동명동의 저녁 모임 후에는 차량 주차 위치와 기사와 만날 곳을 구체적으로 안내해 주세요.'},
 {name:'객리단길',area:'전북특별자치도 전주시 완산구',title:'객리단길의 막걸리 한상, 전주에서 돌아가는 길',text:'전주 객사 주변에서 식사와 모임을 마친 뒤에는 주차 위치와 귀가 방향을 미리 확인해 주세요.'},
 {name:'황리단길',area:'경상북도 경주시',title:'황리단길의 밤 산책 뒤, 경주대리운전 귀갓길',text:'경주 황남동 일대는 관광객이 많은 시간에 차량 위치와 출발 장소를 명확히 정하는 것이 좋습니다.'},
 {name:'누웨마루거리',area:'제주특별자치도 제주시',title:'제주 누웨마루거리의 저녁, 여행 뒤 안전한 귀가',text:'제주시 연동 일대 저녁 모임 후 숙소로 이동한다면 출발지와 주차장 위치, 기사 배차 가능 여부를 미리 확인해 주세요.'}
];
function neighborhoodStorySection(r,kind){
 if(kind!=='daeri')return '';
 const full=r.full_name||r.name;
 const matches=neighborhoodStories.filter(x=>x.area.includes(full)||full.includes(x.area));
 if(!matches.length)return '';
 return '<section><h2>'+esc(shortPlace(r.name))+' 유명 거리·계절별 대리운전 이야기</h2><p>비 오는 날의 파전, 눈 내리는 골목, 여름 해변의 저녁처럼 지역의 분위기를 담은 이용 안내입니다. 아래 내용은 실제 배차 완료 후기가 아닌 지역별 예약 가이드입니다.</p>'+matches.map(x=>'<article><h3>'+esc(x.title)+'</h3><p><strong>'+esc(x.name)+'</strong> · '+esc(x.text)+'</p><p>대리운전 예약 시 출발지·도착지·희망 시각을 알려주세요. <a href="/fare/?service=daeri&amp;from='+encodeURIComponent(x.area+' '+x.name)+'">해당 거리 출발 예상요금 계산</a> · <a href="tel:18114294">배차 상담 '+PHONE+'</a></p></article>').join('')+'</section>';
}
const RoadFareServer=require('./assets/road-fare.js');
const roadRouteCache=new Map();
let roadRouteActive=0;
async function cachedRoadDistance(from,to){
 const key=from+'|'+to,now=Date.now(),old=roadRouteCache.get(key);
 if(old&&old.expires>now)return old.km;
 // Bound server-side routing lookups so a crawler cannot flood the external route provider.
 if(roadRouteActive>=4)return null;
 roadRouteActive++;
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  let km=null;
  try{
   const url='https://white-voice-6eab.k337711.workers.dev/route?'+new URLSearchParams({from,to});
   const response=await fetch(url,{signal:controller.signal,headers:{Origin:'https://jeongukdaeri.kr'}});
   if(response.ok){const data=await response.json();const n=Number(data.distanceKm);if(Number.isFinite(n)&&n>0&&n<2000)km=n}
  }finally{clearTimeout(timer)}
  roadRouteCache.set(key,{km,expires:now+(km?24*3600*1000:5*60*1000)});
  if(roadRouteCache.size>300)roadRouteCache.delete(roadRouteCache.keys().next().value);
  return km;
 }catch{return null}finally{roadRouteActive--}
}
function regionalRouteDestinations(r){
 const city=shortPlace(r.name);
 return ['서울역','인천시청','대구역','대전역','부산역','광주송정역','강릉역'].filter(x=>!x.startsWith(city)).slice(0,5);
}
async function regionalQuoteLinks(r,kind){
 const label=kind==='taksong'?'탁송':'대리운전',origin=r.full_name||r.name,city=origin;
 const routes=regionalRouteDestinations(r).map(to=>({from:origin,to,service:kind}));
 // Preserve indexable regional pages without external route requests;
 // users can request an exact road distance only after opening and submitting the calculator.
 const serverLookup=false; // Never call paid routing providers while rendering indexable regional pages. Exact quotes remain available from the interactive fare calculator. // Small locality pages must not wait for external routing services.
 const distances=[];
  if(serverLookup){
   for(let i=0;i<routes.length;i+=4){
    distances.push(...await Promise.all(routes.slice(i,i+4).map(x=>cachedRoadDistance(x.from,x.to))));
   }
  }else distances.push(...routes.map(()=>null));
 const rows=routes.map((x,i)=>{
  const km=distances[i],band=km?RoadFareServer.roadQuote(km,kind,x.from,x.to).band:null;
  const value=band?band.map(n=>n.toLocaleString('ko-KR')+'원').join(' ~ ')+' (예상)':'거리 확인 후 예상요금 조회';
  const distance=km?Math.round(km*10)/10+'km':'조회 필요';
  return '<tr><td>'+esc(x.from)+'</td><td>'+esc(x.to)+'</td><td>'+esc(distance)+'</td><td class="quote-amount">'+esc(value)+'</td><td><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(x.from)+'&amp;to='+encodeURIComponent(x.to)+'">상세 조회</a></td></tr>';
 }).join('');
 return '<section><h2>'+esc(city+' '+label)+' 출발·도착지별 도로거리·예상요금 및 배차 안내</h2><p>구간별 상세 조회에서 도로거리와 예상요금을 확인할 수 있습니다. 표에 표시된 금액은 참고용이며 확정 요금이 아닙니다. 요금은 출발지·도착지·시간과 배차 상황에 따라 달라집니다.</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th>출발</th><th>도착</th><th>도로거리</th><th>자동계산 예상요금</th><th>조회</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+(kind==='daeri'?'<h3>대리운전 사전 예약 시 탁송요금 수준의 견적 상담</h3><p>출발지·도착지와 출발 시간을 미리 알려주시면 기사 이동·복귀 동선을 고려해 장거리 대리운전 요금을 조정할 수 있습니다. 조건에 따라 탁송요금과 비슷한 수준의 예약 견적이 가능할 수 있으나 동일·할인 요금을 보장하지 않습니다. 최종요금은 배차 확인 후 안내합니다.</p><p><a href="/fare/?service=taksong&amp;from='+encodeURIComponent(origin)+'">같은 구간의 탁송 예상요금 비교하기</a></p>':'')+'<h3>산간·오지·항구·섬 지역 사전 예약 안내</h3><p>산간마을, 외진 읍·면·리, 항구·여객선터미널, 관광지·골프장·등산로 입구는 기사 접근·복귀 거리가 길거나 주변 기사 수가 적을 수 있습니다. 당일 호출이나 심야·새벽 긴급 배차는 기사 이동비·복귀비 등으로 사전 예약보다 요금이 높아질 수 있으며, 배차가 지연되거나 불가능할 수도 있습니다. 모든 지역에 추가요금이 발생하는 것은 아니며 최종요금은 상담 후 확인합니다.</p><p>항구·여객선 이용 시 선박 운항 및 차량 선적 가능 여부와 터미널 출입 조건을 확인하세요. 산행·자전거 종주 시 주차장 위치, 셔틀·통제, 통신 여건과 희망 시간을 미리 알려주세요.</p><h3>'+esc(city+' '+label)+' 예약·기사 배차 안내</h3><p>장거리·야간·새벽 운행은 사전 예약을 권합니다. 출발지·도착지·출발 시간·차종을 알려주세요. 기사 접근 및 복귀 동선, 통행료·주차비·경유·대기 비용 포함 여부는 상담 시 확인합니다.</p><p><a class="cta" href="tel:18114294">배차 상담 '+PHONE+'</a></p></section>';
}

function regionalUsage(r,kind){
 const name=esc(r.full_name||r.name),isT=kind==='taksong';
 const examples=isT?[
 ['중고차를 다른 지역으로 보낼 때','판매자와 구매자가 차량을 넘겨줄 장소·담당자·가능 시간을 정해주세요. 차량의 정상 운행 여부, 키 전달 방법과 도착 후 확인 절차를 상담합니다.'],
 ['정비 입고·출고 차량을 맡길 때','서비스센터의 입고 예약 또는 출고 가능 여부를 먼저 확인해주세요. 담당자 연락처와 접수 마감 시간을 전달하고, 이동 중 경고등이나 운행 제한이 있는지 알려주세요.'],
 ['산행·자전거 일정 후 차량을 회수할 때','차량이 있는 주차장과 회수할 목적지를 구분해 알려주세요. 일정 종료 예상 시간, 주차장 출입 방법, 통신이 어려운 경우의 연락 방법을 사전에 협의하세요.']
 ]:[
 ['식사·모임 후 귀가할 때','주차장 이름과 층·구역, 목적지, 동승 인원을 알려주세요. 기사와 만날 위치를 정하고 경유지나 출차 비용이 있으면 출발 전에 확인합니다.'],
 ['장거리 편도 운전이 필요할 때','출발 주소와 목적지, 원하는 출발 시간을 알려주세요. 운행 후 기사 복귀 교통편에 따라 배차 조건이 달라질 수 있으므로 일정이 정해지면 미리 상담하세요.'],
 ['골프장·출장 왕복 운전이 필요할 때','왕복 구간과 출발·복귀 예상 시각, 현장 대기 시간을 전달해주세요. 편도 대리운전과 대기를 포함하는 일일기사는 이용 조건이 다르므로 일정에 맞춰 상담합니다.']
 ];
 const example=(r.full_name==='강원특별자치도 강릉시')?'<h3>강릉시 → 서울역 예상요금 계산 예시</h3><p>도로거리 약 227km · 예상 주행시간 239분 · '+(isT?'탁송 80,000~110,000원':'대리운전 105,000~145,000원')+'</p><p>2026년 10월 24일 계산기 조회 기준 참고 예시입니다. 강릉시 대표 위치를 기준으로 계산했으며 실제 차량 주소·경로·시간대에 따라 요금이 달라집니다.</p>':'';
 const quoteForm='<h3>'+name+' 출발 예상요금은 얼마인가요?</h3>'+example+'<form action="/fare/" method="get"><input type="hidden" name="from" value="'+name+'"><input type="hidden" name="service" value="'+kind+'"><input type="hidden" name="auto" value="1"><label>도착지 주소 <input name="to" maxlength="150" required placeholder="예: 서울역 또는 도로명주소" style="max-width:100%;padding:12px;font:inherit"></label> <button type="submit" class="cta" style="border:0;cursor:pointer;font:inherit">예상요금 바로 계산</button></form><p>정확한 출발 주소는 계산기에서 수정할 수 있습니다. 도로거리·소요시간·5,000원 단위 참고요금을 조회하며 통행료·주차비·대기 등 비용 포함 여부는 상담으로 확인하세요.</p>';
 return '<p>'+name+'에서 '+(isT?'차량 이동':'대리운전')+'을 준비할 때 참고할 상황별 이용 안내입니다. 아래 설명은 실제 완료 운행후기가 아닙니다.</p>'+quoteForm+examples.map(([q,a])=>'<h3>'+q+'</h3><p>'+a+'</p>').join('')+'<p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name||r.name)+'">'+name+' 출발 참고요금 조회</a> · <a href="tel:18114294">상담 '+PHONE+'</a></p>';
}
function dispatchCopy(kind){return kind==='daeri'?'대리운전 빠른배차 상담':kind==='taksong'?'탁송 즉시배차 가능 여부 확인':'대리운전 빠른배차 상담 · 탁송 즉시배차 가능 여부 확인'}
function dispatchNotice(kind){return '<aside aria-label="빠른배차 상담" style="margin:12px 0;padding:16px;background:#eaf8ff;border:1px solid #8bcfe5;border-radius:12px;color:#123f60"><strong style="font-size:1.15em">'+dispatchCopy(kind)+'</strong><p style="margin:8px 0">출발지·도착지·차종·희망 시간을 알려주세요. 실제 배차 가능 여부와 소요시간은 출발 위치·시간대·기사 수급을 확인해 안내합니다.</p><a class="cta" href="tel:18114294">배차 상담 '+PHONE+'</a></aside>'}
// Regional guides have separate tasks, canonical URLs and related service links.
const regionalIntentTypes={daeri:['fare','long-distance'],taksong:['fare','handover']};
const regionalIntentAreas=regions.filter(r=>
 ['시도','시','군','구','읍','면','동'].includes(r.level)||
 (r.level==='리'&&['daeri','taksong'].some(kind=>priorityRegionalPages.some(entry=>entry.kind===kind&&entry.region===r.full_name))));
const regionalIntentSlugs=new Set(regionalIntentAreas.map(r=>r.slug));
function regionalIntentArea(r){return [...regionAncestors(r)].reverse().find(x=>regionalIntentSlugs.has(x.slug))||r}
function regionalIntentPath(r,kind,topic){return servicePath(regionalIntentArea(r),kind)+topic+'/'}
function regionalIntentTitle(r,kind,topic){
 const place=seoRegionLabel(r),service=kind==='daeri'?'대리운전':'탁송';
 if(topic==='fare')return place+service+'요금';
 return place+(kind==='daeri'?' 장거리대리운전':' 자동차탁송 예약·인계');
}
function regionalIntentImage(r,kind,topic){return cardPngPath(r.slug,kind)}
// A broad internal-link graph can negate a curated sitemap by still promoting
// 20k near-identical topic permutations. Link the reviewed guide cohort only;
// preserve the pre-existing page URLs and canonicals for direct visitors.
const reviewedIntentLinkKeys=new Set(priorityRegionalPages
 .filter(entry=>entry.kind&&entry.region&&entry.topic&&entry.detail)
 .map(entry=>entry.kind+'|'+entry.region));
function regionalIntentNav(r,current){
 const area=regionalIntentArea(r),entries=Object.entries(regionalIntentTypes)
  .flatMap(([kind,topics])=>topics.map(topic=>({kind,topic,title:regionalIntentTitle(area,kind,topic),url:regionalIntentPath(area,kind,topic)})))
  .filter(entry=>reviewedIntentLinkKeys.has(entry.kind+'|'+area.full_name));
 if(!entries.length)return '';
 return '<section aria-label="지역별 요금과 이용 안내"><h2>'+esc(area.full_name)+' 요금·예약 안내</h2><ul>'+entries.map(x=>'<li>'+(x.url===current?'<strong aria-current="page">'+esc(x.title)+'</strong>':'<a href="'+x.url+'">'+esc(x.title)+'</a>')+'</li>').join('')+'</ul><p><a href="'+servicePath(area,'daeri')+'">'+esc(area.name)+' 대리운전</a> · <a href="'+servicePath(area,'taksong')+'">'+esc(area.name)+' 탁송</a></p></section>';
}
function regionalQuoteForm(r,kind){return '<form action="/fare/" method="get"><input type="hidden" name="service" value="'+kind+'"><input type="hidden" name="auto" value="1"><label for="guide-from">출발지 주소</label><input id="guide-from" name="from" maxlength="150" required value="'+esc(r.full_name)+'" style="display:block;width:100%;padding:12px;font:inherit"><label for="guide-to">도착지 주소</label><input id="guide-to" name="to" maxlength="150" required placeholder="차량이 도착할 주소 또는 건물명" style="display:block;width:100%;padding:12px;font:inherit"><button type="submit" class="cta" style="border:0;font:inherit;cursor:pointer;margin-top:12px">도로거리·예상요금 조회</button></form>'}
const regionalEvidenceCache=new Map();
// Reviewed pickup guide, independent of archived trips. A missing guide keeps the default village policy.
function reviewedVillagePickup(r,kind){
 const key=kind+'|'+r.full_name;
 if(!focus50ByKey.get(key)?.bookingBody)return '';
 if(key==='daeri|강원특별자치도 양양군 서면 오색리'){
  return '<section id="osaek-return-driver"><h2>오색에서 운전대를 맡길 때와 차만 옮길 때</h2><p>한계령에서 출발해 오색으로 내려온 경우에는 차가 한계령에 남아 있을 수 있습니다. 오색에서 곧바로 동승하려면 출발 전에 차량을 어디로 옮겨 둘지 먼저 정해 주세요. 차와 일행이 모두 오색에 있다면 귀가할 목적지만 정해 대리운전을 문의하시면 됩니다.</p><a href="/taksong/gangwon/yangyang-gun/seo-myeon/osaek-ri/">오색에 주차하고 다른 곳으로 하산할 때 차량 이동 안내</a></section>';
 }
 if(key==='daeri|경기도 가평군 조종면 현리'){
  return '<section id="hyeon-ri-driver"><h2>현리에서 라운딩을 마친 뒤 포천이나 서울로 귀가할 때</h2><p>운악산 인근 골프장에서 현리 식당으로 옮겨 식사한다면 골프장이 아닌 식당 주차장 주소로 예약해 주세요. 차량을 골프장에 두고 왔다면 키를 가진 분이 차로 돌아가는 시간에 맞춰 만납니다.</p><p>포천 일동·이동 방면과 서울 방면으로 일행이 나뉜다면 각 차량의 마지막 하차지를 먼저 알려 주세요. 외부에서 기사가 이동해야 할 수 있어 식사가 끝나기 전에 예상 출발 시각을 잡는 편이 좋습니다.</p><a href="/service/golf/">골프장 편도와 왕복 일일기사 안내</a></section>';
 }
 if(key==='taksong|경기도 가평군 조종면 현리'){
  return '<section id="hyeon-ri-transfer"><h2>가평 현리에 남겨 둔 차량을 다음 날 회수할 때</h2><p>운악산 산행이나 골프 모임 후 일행 차로 먼저 귀가했다면 조종면 현리의 실제 보관 장소를 확인해 주세요. 주차장이 산행 입구인지 현리 숙소인지에 따라 기사가 찾아갈 주소가 달라집니다.</p><p>숙소에서 키를 맡아 주기로 했다면 다음 날 프런트 운영 시간과 본인 확인 방법을 정합니다. 인수할 때 외관 8컷과 계기판을 촬영하고 도착 후 주행거리와 연료량을 다시 확인해 수령인에게 전달합니다.</p><a href="/daeri/gyeonggi/gapyeong-gun/jojong-myeon/hyeon-ri/">현리에서 직접 동승해 귀가하는 경우</a></section>';
 }
 if(kind!=='taksong'||r.full_name!=='강원특별자치도 양양군 서면 오색리'||!focus50ByKey.get(kind+'|'+r.full_name)?.bookingBody)return '';
 return '<section id="osaek-hiking-pickup"><h2>오색에 차를 두고 소공원이나 백담사 쪽으로 하산할 때</h2>'+
  '<p>오색공영주차장에 주차했다면 입구 표지와 주차 구역을 사진으로 남겨 주세요. 그린야드 인근 숙소에 세운 차량은 숙소 이름과 외부 기사 출차 가능 여부를 먼저 확인해 주세요.</p>'+
  '<p>산행 차량 이동 안내 요금은 오색에서 소공원까지 7만원, 백담사 입구까지 8만원입니다. 출발 전 열쇠 전달 방법과 주차료 정산을 협의하고 하산 예정 시각을 알려 주세요. 산행 일정이 바뀌면 차량 이동 전에 도착 주차장을 다시 확인해 주세요.</p>'+
  '<p>차량 인수 시 외관 8컷과 계기판을 촬영하고 기존 손상을 확인합니다. 도착 후에도 외관과 계기판을 확인하고 주차 위치와 열쇠 인계 방법을 안내합니다.</p>'+
  '<a href="/설악산탁송/">한계령·오색 등 설악산 종주 구간별 안내</a></section>';
}
// A reviewed, service-specific booking guide is independent of completed ride evidence.
// Only an existing sitemap-owned, explicitly reviewed editorial row (or a manually
// authored pickup guide) can qualify. Never promote generic or suppressed duplicates.
function hasReviewedVillageServiceGuide(r,kind){
 if(!r||r.level!=='리'||!['daeri','taksong'].includes(kind))return false;
 if(reviewedVillagePickup(r,kind))return true;
 const key=kind+'|'+r.full_name,row=focus50ByKey.get(key);
 if(!row||row.localEvidenceReviewed!==true||!sitemapOwnerByPath[servicePath(r,kind)]
   ||localityEvidenceGuide.suppressed.has(key)||localityEvidenceGuide.duplicates.has(key))return false;
 const body=row.bookingBody||row;
 return ['topic','pickup','handover'].every(field=>typeof body[field]==='string'&&body[field].trim().length>0);
}
function regionalServiceEvidence(region,kind){
 const key=kind+'|'+region.full_name;
 if(!regionalEvidenceCache.has(key)){
  const matches=indexableHistoricalRides.filter(ride=>
   ride.service===kind&&ride.departure&&ride.destination&&
   ride.departure!=='지역 비공개'&&ride.destination!=='지역 비공개'&&
   matchingHistoryRegion(ride,region,regions)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).filter((ride,i,all)=>all.findIndex(x=>x.date===ride.date&&x.departure===ride.departure&&x.destination===ride.destination&&x.fare===ride.fare)===i).slice(0,6);
  regionalEvidenceCache.set(key,matches);
 }
 return regionalEvidenceCache.get(key);
}
function regionalGuideReviewLinks(region,kind){
 const matches=regionalPublicEvidence(region,kind,[],regionalServiceEvidence(region,kind)).slice(0,4);
 if(!matches.length)return '';
 return '<section><h2>'+esc(region.full_name)+' 실제 운행후기</h2><ul>'+
  matches.map(ride=>'<li><a href="'+esc(ride.url)+'">'+
   esc(ride.departure+' → '+ride.destination)+'</a> · '+esc(ride.date)+
   ' · 당시 운행요금 '+esc(ride.fare)+'</li>').join('')+'</ul></section>';
}
// Describe the actual service territory, not a fabricated local business address.
function regionalAreaHierarchy(r){
 return regionAncestors(r).filter(a=>!['(직할)','직할'].includes(a.name));
}
function regionalAreaSchema(r){
 let parent=null;
 for(const a of regionalAreaHierarchy(r)){
  const name=regionalAreaHierarchy(a).map(x=>x.name).join(' ');
  parent={'@type':'AdministrativeArea',name,...(parent?{containedInPlace:parent}:{})};
 }
 return parent||{'@type':'AdministrativeArea',name:r.full_name||r.name};
}
function regionalFooterIdentity(r,kind){
 const name=regionalAreaHierarchy(r).map(a=>a.name).join(' ');
 const label=kind==='taksong'?'자동차탁송':'대리운전';
 return '<div id="regional-footer-identity"><p><strong>'+esc(name+' '+label)+'</strong></p><p>서비스 대상 주소(행정구역): '+esc(name)+' · 사업장 소재지와 구분</p></div>';
}
function regionalAreaIdentity(r,kind){
 if(!sitemapOwnerByPath[servicePath(r,kind)])return '';
 const chain=regionalAreaHierarchy(r),name=chain.map(x=>x.name).join(' ');
 if(!name||chain.at(-1)!==r)return '';
 const parents=chain.slice(0,-1).filter(a=>sitemapOwnerByPath[servicePath(a,kind)]);
 const serviceLabel=kind==='taksong'?'탁송':'대리운전';
 const links=parents.map(a=>'<a href="'+esc(servicePath(a,kind))+'">'+esc(seoRegionLabel(a)+serviceLabel)+'</a>').join(' · ');
 const localLabel=seoRegionLabel(r),formalLabel=localLabel===r.name?localLabel:name;
 const localSearchLabel=esc(formalLabel+serviceLabel);
 const serviceAliases=[...new Set([formalLabel,localLabel].flatMap(place=>kind==='taksong'?[place+'자동차탁송',place+'탁송']:[place+'대리운전',place+'대리']))].filter(term=>term!==formalLabel+serviceLabel);
 const aliasGuide=serviceAliases.length?'<p>같은 지역 서비스 안내: '+serviceAliases.map(esc).join(' · ')+'. 이용 목적과 출발·도착 조건에 따라 상담합니다.</p>':'';
 const localServiceGuide=(kind==='taksong'?'<p>'+localSearchLabel+' 예약은 차량 인수 위치·목적지·차종을 확인한 뒤 상담합니다.</p>':'<p>'+localSearchLabel+' 예약은 출발 위치·목적지·희망 시각으로 상담합니다.</p>')+aliasGuide;
 const otherKind=kind==='taksong'?'daeri':'taksong';
 const companion=sitemapOwnerByPath[servicePath(r,otherKind)]?'<p>다른 이용 목적: <a href="'+esc(servicePath(r,otherKind))+'">'+esc(localLabel+(otherKind==='daeri'?'대리운전':'탁송'))+'</a></p>':'';
 const nationalGuide=kind==='daeri'&&r.level==='시도'?'<p><a href="/daeri/">전국대리운전 지역별 요금조회·심야 예약</a>에서 다른 시·도 출발 안내와 전국 장거리 이용 방법도 확인할 수 있습니다.</p>':'';
 return '<section id="regional-service-area-20261129" aria-label="서비스 대상 행정구역"><h2>서비스 대상 지역: '+esc(name)+'</h2><p>이 행정구역은 '+(kind==='taksong'?'차량 인수·인계':'대리운전 출발·도착')+' 상담 대상 지역입니다. 사업장 소재지 또는 기사 상주 주소가 아닙니다.</p>'+localServiceGuide+(links?'<p>상위 지역 안내: '+links+'</p>':'')+companion+nationalGuide+'</section>';
}
function regionalServiceSchema(r,kind,host,telephone){
 const siteUrl='https://'+host+'/';
 return {
  '@type':'Service',serviceType:kind==='taksong'?'자동차탁송':'대리운전',
  areaServed:regionalAreaSchema(r),
  provider:{'@type':'LocalBusiness','@id':siteUrl+'#organization',name:SITE_NAME,
   url:siteUrl,telephone,identifier:{'@type':'PropertyValue',propertyID:'사업자등록번호',value:BUSINESS_REGISTRATION_NUMBER}}
 };
}
function regionalIntentPage(r,kind,topic){
 const title=regionalIntentTitle(r,kind,topic),full=esc(r.full_name),service=kind==='daeri'?'대리운전':'탁송',host=process.env.PUBLIC_HOST||'jeongukdaeri.kr',base='https://'+host;
 const pathname=regionalIntentPath(r,kind,topic),image=regionalIntentImage(r,kind,topic);
 const isFare=topic==='fare',isLong=topic==='long-distance';
 const desc=title+' · '+dispatchCopy(kind)+'. '+r.full_name+' '+(isFare?service+'요금 계산 방법과 거리·차종·추가 비용 확인':isLong?'장거리 대리운전 편도·왕복·경유·대기 예약 준비':'자동차탁송 예약과 차량 상태 점검, 키 전달·인수·인계 준비')+'. 예상요금 조회와 상담 '+PHONE+'.';
 const breadcrumb='<nav aria-label="현재 위치"><a href="/">홈</a> / <a href="'+servicePath(r,kind)+'">'+full+' '+service+'</a> / '+esc(title)+'</nav>';
 const lead=isFare?'출발지와 도착지를 기준으로 참고요금을 조회하고, 실제 견적에 반영되는 조건을 확인하세요.':isLong?'장거리 운행은 이동 구간뿐 아니라 동승·경유·대기·왕복 일정을 함께 정해야 합니다.':'차량을 맡기는 사람과 받는 사람의 일정, 주차장 출입 방법과 차량 상태를 먼저 정리하세요.';
 const intro='<section>'+breadcrumb+'<h2>'+esc(title)+' 안내</h2><p>'+lead+'</p><p><a class="cta" href="tel:18114294">전화 상담 '+PHONE+'</a></p></section>';
 const card='<figure style="margin:15px 0"><a href="tel:18114294"><img src="'+image+'" alt="'+esc(title)+' '+serviceBrand(kind)+' 1811-4294" width="1200" height="800" style="width:100%;height:auto"></a><figcaption>'+esc(title)+' 상담 '+PHONE+dispatchNotice(kind)+'</figcaption></figure>';
 let content;
 if(isFare){
  const factors=kind==='taksong'?[
   ['도로거리와 기사 이동','차량이 실제로 이동할 도로거리와 인수 장소까지의 기사 접근, 운행 후 복귀 동선을 확인합니다. 직선거리만으로 최종 금액을 확정하지 않습니다.'],
   ['차종과 운행 가능 상태','승용차·SUV와 대형 화물차·특수차의 배차 조건은 다릅니다. 차종, 변속기, 차량 크기와 정상 운행 여부를 상담에서 알려주세요.'],
   ['인수 시간과 현장 조건','출고 마감, 야간 인수, 외곽 주차장, 경유나 현장 대기가 있으면 요청 단계에서 전달하세요.'],
   ['비용의 포함 범위','통행료·주유비·주차비·대기비·경유 비용이 견적에 포함되는지, 누가 부담하는지 출발 전에 확인하세요.']
  ]:[
   ['거리와 이용 시각','고객 차량의 출발지·도착지와 이용 시각을 기준으로 조회합니다. 기사 수급과 운행 후 복귀 여건에 따라 실제 안내 금액은 달라질 수 있습니다.'],
   ['경유지와 대기 시간','중간에 사람을 내려주거나 여러 곳을 들르는 경우 순서를 알려주세요. 현장 대기가 예상되면 시간과 비용 조건을 확인합니다.'],
   ['차종과 동승 인원','수동변속기·대형차·수입차 등 운전 조건과 동승 인원을 알려주시면 적합한 기사 배차 가능 여부를 확인하는 데 도움이 됩니다.'],
   ['편도와 왕복 일정','왕복·골프장 대기·출장처럼 운행이 이어지는 일정은 편도 대리운전과 조건이 다릅니다. 전체 일정과 대기 시간을 함께 상담하세요.']
  ];
  content='<section><h2>'+full+' 출발 예상요금 계산</h2><p>대표 지역명이 입력돼 있습니다. 정확한 차량 위치와 목적지로 수정하면 도로거리·예상시간·참고요금을 조회할 수 있습니다.</p>'+regionalQuoteForm(r,kind)+'<p>자동 조회는 예약이나 기사 배정이 아닙니다. 최종 금액과 배차 가능 여부는 상담으로 확인하세요.</p></section><section><h2>'+service+'요금에 영향을 주는 조건</h2>'+factors.map(([h,p])=>'<h3>'+h+'</h3><p>'+p+'</p>').join('')+'</section><section><h2>계산 금액을 어떻게 읽나요?</h2><p>홈페이지 계산기는 거리 구간별 참고요금을 5,000원 단위로 올림합니다. 대리운전은 탁송 참고 기준보다 약 30% 가산하는 현재 계산 규칙을 사용합니다. 일부 외곽 지역과 특정 구간에는 별도 지역 참고 기준이 적용될 수 있으며, 계산 결과에서 안내합니다.</p><p>화면의 금액은 실시간 배차 확정가격이 아닙니다. 출발 주소·목적지·차종·시간·추가 비용 조건이 같아야 견적을 비교할 수 있습니다.</p></section>';
 }else if(isLong){
  content='<section><h2>편도·왕복·일일기사, 어떤 일정을 알려야 하나요?</h2><h3>다른 지역으로 편도 이동</h3><p>출발 주소, 최종 목적지, 출발 희망 시각과 고객 동승 인원을 전달하세요. 장거리에서는 기사 복귀 교통편과 외곽 접근 조건을 함께 확인합니다.</p><h3>골프장 왕복과 현장 대기</h3><p>출발·라운딩 종료·복귀 예상 시각, 대기 장소와 식사 등 비용 조건을 상담하세요. 대기 시간을 포함하는 일일기사와 편도 두 번 이용은 견적 조건이 다를 수 있습니다.</p><h3>출장·관광·여러 곳 경유</h3><p>방문 순서와 각 장소에서 머무를 시간, 운행 종료 지점을 알려주세요. 목적지나 대기 시간이 바뀌면 변경된 비용과 배차 가능 여부를 운행 전에 협의합니다.</p></section><section><h2>예약 전에 전달할 일정표</h2><ol><li>차량 위치와 출발 희망 시각</li><li>방문 순서·경유지·대기 예정 시간</li><li>차종·동승 인원·편도 또는 왕복 여부</li><li>최종 종료 위치와 복귀 예상 시각</li></ol><p>외곽·야간 출발은 미리 상담하면 기사 이동과 복귀 여건을 확인하는 데 도움이 됩니다. 즉시 배차나 상주 기사를 보장하지 않습니다.</p></section><section><h2>장거리 편도 참고요금 조회</h2>'+regionalQuoteForm(r,kind)+'<p>계산기는 편도 도로거리 기준입니다. 왕복·다일 일정·골프장 대기가 포함된 최종 견적은 전체 일정으로 상담하세요.</p></section>';
 }else{
  content='<section><h2>탁송 예약에 필요한 정보</h2><ol><li>출발지·도착지의 정확한 주소와 차량 주차 위치</li><li>차종·변속기·차량 크기와 정상 운행 여부</li><li>인수·인계 담당자와 연락 가능한 시간</li><li>차량 키 전달 방법, 출입 등록·출차 승인 절차</li><li>정비소·매매단지 등의 입출고 마감 시각</li></ol></section><section><h2>차량을 맡기기 전</h2><p>차량 외관과 계기판·주행거리·연료 또는 충전량을 사진으로 남기세요. 경고등·배터리 이상·수리 중인 부분·적재물·별도 조작이 있으면 기사에게 설명합니다.</p><p>운행이 어려운 차량은 직접 운전하는 로드탁송과 필요한 운송 방식이 다를 수 있으므로, 차량 상태를 먼저 상담하세요.</p></section><section><h2>배정 확인부터 목적지 인계까지</h2><ol><li>상담 접수 후 실제 기사 배정과 도착 예상 연락을 확인합니다.</li><li>차량 위치·키 전달·보험 적용 및 보상 조건을 확인합니다.</li><li>통행료·주유비·주차비·경유·대기 비용과 최종 금액을 확인합니다.</li><li>목적지 담당자가 차량 상태와 키를 확인한 뒤 인계합니다.</li></ol><p>접수가 곧 기사 배정 완료를 뜻하지 않습니다. 일정이나 인수자가 바뀌면 출발 전에 알려주세요.</p></section><section><h2>이용 상황별 인수 준비</h2><h3>중고차 거래</h3><p>판매자·구매자의 차량 준비 여부와 인수 가능 시간을 맞추고 키·서류의 전달 범위를 미리 정하세요.</p><h3>정비소 입출고</h3><p>입고 예약과 출고 승인, 담당자, 마감 시각을 먼저 확인하세요. 정상 주행 가능 여부도 함께 전달합니다.</p><h3>산행·자전거 일정의 차량 회수</h3><p>차량 주차장과 회수 목적지를 구분하고, 일정 종료 예상 시간과 주차장 출입 조건을 협의하세요. 키 보관 방법은 상담을 통해 안전하게 정합니다.</p></section>';
 }
 const reviewedGuide=priorityRegionalPages.find(entry=>entry.kind===kind&&entry.region===r.full_name&&entry.topic&&entry.detail);
 const reviewedLocal=reviewedGuide?'<section id="regional-intent-reviewed-context"><h2>'+esc(reviewedGuide.topic)+'</h2><p>'+esc(reviewedGuide.detail)+'</p></section>':'';
 const children=(childrenByParent.get(r.slug)||[]).slice(0,12);
 const local='<section><h2>'+full+' 내 출발 지역 확인</h2><p>'+esc(regionContext(r))+'에서 차량을 인수할 정확한 도로명주소와 건물명·주차 위치를 알려주세요. 아래 지역 안내에서 실제 출발지를 더 구체적으로 찾을 수 있습니다.</p><ul>'+children.map(x=>'<li><a href="'+servicePath(x,kind)+'">'+esc(x.full_name)+' '+service+'</a></li>').join('')+'</ul></section>';
 const data=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',url:base+pathname,name:title,description:desc,about:regionalServiceSchema(r,kind,host,PHONE),primaryImageOfPage:{'@type':'ImageObject',contentUrl:base+image,width:1200,height:800}}).replace(/</g,'\\u003c');
 const rideEvidenceLinks=regionalGuideReviewLinks(r,kind);
 const page=layout(title+' | '+(isFare?'예상비용·추가 비용 확인':isLong?'편도·왕복·골프장 예약':'차량 준비·키 전달 안내'),desc,'<script type="application/ld+json">'+data+'</script>'+intro+card+reviewedLocal+content+remoteRegionGuidance(r)+local+rideEvidenceLinks+regionalIntentNav(r,pathname),base+pathname,base+image);
 // Naver's published indexing guidance warns against large sets of near-identical
 // template pages. These auxiliary 읍/면/동/리 topic permutations offer only
 // a general fare/checklist when neither original editorial nor a preserved
 // completed ride is attached. Keep them accessible to customers (HTTP 200,
 // canonical unchanged) but do not promote them as separate search candidates.
 // The main service pages, all cities/counties and any evidence-backed topic
 // page retain their previous indexability. This matches the curated sitemaps.
 const sparseTopic=['읍','면','동','리'].includes(r.level)&&!reviewedGuide&&
   regionalServiceEvidence(r,kind).length===0&&!rideEvidenceLinks;
 const indexAwarePage=sparseTopic
  ?page.replace('<meta name="robots" content="index,follow,max-image-preview:large">',
    '<meta name="robots" content="noindex,follow">')
  :page;
 // Move the actual keyword image to the first visible element, before fare lookup and navigation.
 return indexAwarePage.replace('<body><header>','<body>'+card+'<header>').replace(intro+card,intro);
}

const provinceServiceProfiles={"서울특별시":["도심 모임·업무 일정","업무시설·상가·공동주택은 건물명과 주차장 층·구역을 구분해 알려주세요. 도심에서 외곽으로 이동하는 일정은 경유지와 도착 후 차량 인계 방법을 함께 정합니다."],"부산광역시":["도심·공항·항만 차량 이동","공항 주차장이나 항만 시설에서 인수한다면 주차 구역·출입 가능 시간과 현장 담당자를 확인하세요. 시내 이동과 다른 시·도로 보내는 장거리 이동은 목적지 인계 시간을 나누어 상담합니다."],"인천광역시":["공항·항만·섬 지역 일정","공항은 터미널과 주차장 구역을, 항만은 시설 출입과 담당자 인계 조건을 확인하세요. 섬으로 이동하는 일정은 차량 진입과 선박 이용 여부를 먼저 설명해 주세요."],"경기도":["시·군별 출발지와 골프·업무 일정","같은 경기도 안에서도 출발 시·군과 외곽 위치에 따라 기사 이동 조건이 달라집니다. 골프장 왕복이나 지방 출장은 경유·대기·종료 예정 시간을 함께 알려주세요."],"강원특별자치도":["산행·해변·외곽 출발 일정","산행 차량 회수는 산행 시작 주차장과 종료 후 차량을 받을 곳을 구분하세요. 해변·숙소나 산간 출발은 정확한 진입 위치, 차량 키 전달 방법과 기사 복귀 교통편을 함께 확인합니다."],"대구광역시":["도심 귀가·정비소 입출고","상가·숙박시설 출발은 차량 주차 위치와 출차 가능 시각을 알려주세요. 서비스센터 이동은 접수·출고 담당자와 마감 시간을 확인한 뒤 다른 지역으로 이동할 일정까지 상담합니다."],"대전광역시":["업무 출장·도시 간 이동","업무시설 차량 인계는 담당자와 출입 가능한 시각을 확인하세요. 세종·충청권 또는 수도권으로 이동하는 일정은 출발지·목적지와 경유·대기 여부를 함께 알려주세요."],"광주광역시":["시내·전남 방향 이동","시내 출발과 전남의 다른 시·군으로 이동하는 일정을 구분해 상담하세요. 외곽 목적지는 차량을 받을 담당자, 인계 가능한 시간과 기사 복귀 조건을 확인합니다."],"울산광역시":["업무시설·도심 차량 이동","업무시설이나 공장 구역에서 차량을 넘길 때는 출입 허가와 담당자 만남 장소를 확인하세요. 부산·경남 등 다른 지역으로 이동하는 일정은 최종 인계 시간까지 함께 알려주세요."],"세종특별자치시":["업무 일정·인근 도시 이동","업무시설 주차장과 실제 기사 만남 장소를 구분해 알려주세요. 대전·충청권이나 수도권 이동은 출발 예정 시각, 경유 업무와 대기 여부를 확인합니다."],"충청북도":["시·군 간 이동·출장 일정","차량 위치가 있는 시·군과 읍·면을 정확히 알려주세요. 여러 업무 장소를 방문하는 일정은 경유 순서와 대기·종료 예정 시간을 미리 정하면 견적 상담에 도움이 됩니다."],"충청남도":["도시·해안·외곽 차량 인계","해안 시설·숙소·외곽 주차장에서 차량을 인수한다면 진입 위치와 출차 조건을 확인하세요. 타 시·도로 보내는 차량은 목적지 담당자와 인계 마감 시간을 함께 전달해 주세요."],"전북특별자치도":["도시권·산행 차량 회수","도시권 차량 이동과 산행 후 차량 회수는 준비할 정보가 다릅니다. 산행은 차량을 둔 주차장, 종료 지점과 열쇠 인계 방법을, 일반 이동은 정확한 출발·도착 주소를 알려주세요."],"전라남도":["시·군·항만·섬 연결 일정","항만이나 섬 관련 차량 이동은 차량 진입과 선박 이용 조건을 먼저 확인해야 합니다. 출발 주차장과 목적지의 차량 인수 담당자, 접수 가능한 시각을 구분해 알려주세요."],"경상북도":["도시 간 장거리·외곽 출발","출발 시·군과 차량 주차 위치를 정확히 알려주세요. 다른 지역으로 이동하거나 외곽에서 출발하는 일정은 기사 접근·복귀 교통편과 목적지 인계 시간을 함께 상담합니다."],"경상남도":["도시권·해안·업무 차량 이동","업무시설·정비소·해안 숙소 등 차량이 있는 장소에 따라 인수 조건을 확인하세요. 인근 도시 이동과 수도권 장거리 이동을 구분하고 경유·대기·인계 시간을 알려주세요."],"제주특별자치도":["제주 내 이동·육지 연계 구분","제주도 안에서 차량을 이동하는 일정과 선박을 이용해 육지와 연결하는 일정은 견적 조건이 다릅니다. 항만 인수 여부, 차량 종류와 선적 일정, 제주항 이후 이동 범위를 별도로 확인하세요."]};
function provinceServiceGuide(r,kind){
 if(r.level!=='시도')return '';
 const profile=provinceServiceProfiles[r.name];if(!profile)return '';
 if(kind==='daeri')return daeriBlogEditorial.province(r,(childrenByParent.get(r.slug)||[]).filter(x=>x.name!=='(직할)'&&x.name!=='직할'),servicePath,esc);
 const label=kind==='taksong'?'자동차탁송':'대리운전';
 const children=childrenByParent.get(r.slug)||[];
 const links=children.map(x=>'<li><a href="'+servicePath(x,kind)+'">'+esc(x.name)+' '+label+'</a></li>').join('');
 return '<section class="province-service-guide"><h2>'+esc(shortPlace(r.name))+' '+label+' · '+esc(profile[0])+'</h2><p>'+esc(profile[1])+'</p><p><strong>24시탁송 안내:</strong> 전국 장거리·심야 차량 이동도 상담하나, 월요일 일부 시간대와 폭우·폭설·강풍 등 악천후에는 지방 외곽의 기사 배정이 지연되거나 불가능할 수 있습니다. 현재 기사 수급과 안전한 도로 운행 가능 여부는 상담으로 확인해야 합니다.</p><p>'+(kind==='taksong'?'차량만 보내는 경우 인수·인계 담당자와 차량 운행 가능 상태를 확인합니다.':'고객 차량으로 이동하며 골프 왕복·일일기사 일정은 편도 이동과 구분해 상담합니다.')+'</p><h3>'+esc(shortPlace(r.name))+' 출발 지역 선택</h3><ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:4px 16px">'+links+'</ul><p><a class="cta" href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.name)+'">출발·도착지 예상요금 조회</a> · <a href="/'+kind+'/#reservation-guide">예약 준비사항</a> · <a href="/reviews/history/?kind='+kind+'">서비스별 완료 운행기록</a></p></section>';
}
const verifiedRepairShops=load('data/verified-repair-shops.json').shops;
const verifiedScrapyards=load('data/verified-scrapyards.json').shops;
function verifiedScrapyardSection(r,kind){
 if(kind!=='taksong')return '';
 const shops=verifiedScrapyards.filter(shop=>shop.placeVerified===true&&/^https:\/\/m\.place\.naver\.com\/place\/\d+\/home(?:\?.*)?$/.test(String(shop.placeUrl||''))&&typeof shop.name==='string'&&typeof shop.address==='string'&&/^https:\/\//.test(String(shop.verificationSourceUrl||''))&&typeof shop.verificationMethod==='string'&&Array.isArray(shop.regionFullNames)&&shop.regionFullNames.includes(r.full_name));
 if(!shops.length)return '';
 return '<section><h2>'+esc(r.name)+' 폐차업체 명칭 확인 및 차량탁송</h2><p>공개 자료의 네이버 플레이스 연결 상호·주소를 다른 업체 자료와 교차 대조한 결과를 안내합니다. 플레이스 상세화면 직접 열람이 제한된 경우 이를 별도 기록하며, 최신 상호·영업 여부 및 입고 가능 여부를 전화로 재확인해야 합니다. 업체와 제휴하거나 폐차·견인·말소 업무를 직접 수행한다는 의미가 아닙니다. 운행 불가능한 차량은 견인·특수 운송을 별도로 확인해야 합니다.</p><ul>'+shops.map(shop=>'<li><strong>'+esc(shop.name)+'</strong> · '+esc(shop.address)+' · '+esc(shop.name+'탁송')+' · <a href="'+esc(shop.placeUrl)+'" rel="noopener noreferrer" target="_blank">업체 정보 확인</a></li>').join('')+'</ul></section>';
}

function verifiedRepairShopSection(r,kind){
 if(kind!=='taksong')return '';
 const shops=verifiedRepairShops.filter(shop=>shop.region===r.name||String(shop.address||'').includes(r.full_name||'__unknown__'));
 if(!shops.length)return '';
 return '<section><h2>'+esc(r.name)+' 실제 등록 정비업체 주변 차량탁송 안내</h2><p>공개 자동차정비업체 자료에서 확인한 지역 업체의 위치를 참고한 차량 이동 상담 예시입니다. 업체와의 제휴·예약·입고 허가·운행 완료를 의미하지 않으며, 업체명 검색어는 차량탁송을 찾는 데 도움을 주기 위한 안내입니다.</p><ul>'+shops.map(shop=>'<li><strong>'+esc(shop.name)+'</strong> ('+esc(shop.address)+') · '+esc(shop.keywords.join(' · '))+' — 정비 입고·출고 차량 이동은 업체와 사전 협의 후 상담</li>').join('')+'</ul><p><a href="https://www.data.go.kr/data/15028204/standard.do" target="_blank" rel="noopener noreferrer">자동차정비업체 공공데이터 출처</a> · <a href="/fare/?service=taksong">탁송 예상요금 조회</a></p></section>';
}
function gijangRoadTaksongGuide(r,kind){
 if(kind!=='taksong'||r.full_name!=='부산광역시 기장군')return '';
 const areas=['기장읍','정관읍','일광읍','장안읍','철마면'];
 const links=areas.map(name=>{
  const area=regions.find(x=>x.full_name==='부산광역시 기장군 '+name);
  return area?'<li><a href="'+servicePath(area,'taksong')+'">'+esc(name)+'탁송 · 로드탁송 상담</a></li>':'';
 }).join('');
 const originalIds=['224388244274','224398217114','224433909733','224452085535'];
 const originals=originalIds.map(id=>publishedBlogPosts.find(post=>post.id===id)).filter(Boolean);
 const sourceLinks=originals.map(post=>'<li><a href="'+esc(post.url)+'" target="_blank" rel="noopener noreferrer">'+esc(post.title)+'</a> · '+esc(post.date||'게시일 미확인')+'</li>').join('');
 const proof='<section id="gijang-original-blog-evidence" aria-labelledby="gijang-original-blog-title"><h2 id="gijang-original-blog-title">부산 기장군탁송 실제 블로그 원문 · 경동오토필드 탁송후기</h2><p>아래 글은 번개탁송대리운전이 이미 발행한 네이버 블로그 원문입니다. 8월 24일 경동오토필드→전주 탁송 후기와 기장군 지역 안내, 기장군→경산 후기 자료를 별도로 연결합니다. 원문 발행일과 과거 요금은 현재 예약 확정금액과 구분합니다.</p><ol>'+sourceLinks+'</ol><h3>기장군탁송 요금·예약 및 빠른 기사 배차 안내</h3><p>기장읍·정관읍·일광읍·장안읍·철마면 등 정확한 차량 주차 위치, 도착지, 차종, 출발 희망시간, 차량 키 인계 방식과 현장 담당자를 알려주시면 기사 접근 및 복귀 조건을 확인하는 데 도움이 됩니다. 당일 즉시 배차를 보장하지 않으며 확정요금과 통행·주차 비용은 상담 시 구분합니다.</p><p><a href="/fare/?service=taksong&amp;from=%EB%B6%80%EC%82%B0%20%EA%B8%B0%EC%9E%A5%EA%B5%B0">기장군탁송 예상요금 확인</a> · <a href="/blog/">스마트24 블로그형 후기 모음</a> · <a href="tel:18114294">1811-4294 예약·배차 상담</a></p></section>';
 return proof+'<section id="gijang-road-taksong-guide"><h2>기장군탁송: 기장읍·정관읍·일광읍 출발 로드탁송</h2><p>이 안내는 부산 기장군에서 기사가 차량을 직접 운전해 목적지로 이동하는 자동차탁송 상담입니다. 자동차를 운송차량 위에 싣는 카캐리어·셀프카 운송이나 화물을 싣는 용달 운송과 방식이 다릅니다. 차량 운행이 불가능하거나 적재 운송이 필요한 경우는 별도 운송 방식을 확인해야 합니다.</p><p>기장읍의 주차장·상가 출입, 정관읍의 아파트 주차장 인수, 일광읍의 해안·숙박시설 차량 인계처럼 실제 출발 장소에 따라 기사 접근 조건이 달라집니다. 특정 장소에 상주 기사가 있다는 뜻은 아닙니다.</p><h3>기장군 안에서 출발 위치 선택</h3><ul>'+links+'</ul><h3>기장군 로드탁송 요금 확인</h3><p>출발지, 도착지, 운행 시간, 차종, 차량 운행 상태, 통행료 및 기사 복귀 조건에 따라 참고요금과 최종 견적이 달라집니다. 정관·일광·기장읍 간 이동도 상세 주소를 기준으로 상담합니다.</p><p><a href="/fare/?service=taksong&amp;from='+encodeURIComponent(r.full_name)+'">기장군 출발 예상요금 조회</a> · <a href="/reviews/history/?kind=taksong&amp;q='+encodeURIComponent('기장')+'">기장 관련 기존 운행기록 검색</a> · <a href="tel:18114294">1811-4294 상담</a></p><p>운행기록 검색에 표시되지 않는 구간을 실제 완료후기로 주장하지 않습니다.</p></section>';
}
function busanDistrictRoadGuide(r,kind){
 if(kind!=='taksong')return '';
 const data={
  '부산광역시 해운대구':['해운대구탁송','우동·중동·좌동','숙박시설과 센텀시티 상가 주차장 출입구를 구분하고, 인수 담당자의 차량 키 전달 시각을 확인합니다.'],
  '부산광역시 강서구':['강서구탁송','명지동·녹산동·대저동','산업시설과 김해공항 주변은 일반 도심 주차장과 출입 조건이 달라 인수 가능 구역을 먼저 확인합니다.'],
  '부산광역시 사하구':['사하구탁송','하단동·다대동·장림동','공업사·정비시설 출고 시간과 도착지 차량 수령 담당자, 기사 복귀 가능 조건을 확인합니다.'],
  '부산광역시 동래구':['동래구탁송','온천동·사직동·안락동','온천동 숙박시설과 사직동 주변 공동주택·상가의 실제 차량 주차층과 출차 방법을 먼저 확인합니다.'],
  '부산광역시 금정구':['금정구탁송','장전동·구서동·부곡동','장전동 일대 주차시설과 구서·부곡 주거지에서 차량 키 인수 담당자와 출발 가능 시간을 확인합니다.'],
  '부산광역시 북구':['북구탁송','화명동·덕천동·구포동','화명·덕천·구포 권역마다 차량 인수 장소와 단지 출입 방법이 다르므로 정확한 도로명주소와 주차 구역을 확인합니다.'],
  '부산광역시 연제구':['연제구탁송','연산동·거제동','연산동 상업시설과 거제동 주거시설에서는 차량이 있는 건물 출입구, 출차 시각, 도착지 인계 담당자를 구체적으로 확인합니다.'],
  '부산광역시 수영구':['수영구탁송','광안동·민락동·남천동','광안·민락 해변 인근의 주차장과 남천동 공동주택은 주차 위치 및 혼잡 시간대가 달라 실제 인수 장소를 구분합니다.'],
  '부산광역시 부산진구':['부산진구탁송','부전동·전포동','부전동과 전포동의 차량 주차 위치, 출차 가능 시간과 키 인계 담당자를 확인합니다.'],
  '부산광역시 남구':['남구탁송','대연동·용호동','대연동 상가와 용호동 공동주택의 실제 차량 인수 위치를 확인합니다.'],
  '부산광역시 서구':['서구탁송','토성동·서대신동','토성동과 서대신동의 주차장 출입 방법과 도착지 차량 수령 시각을 확인합니다.'],
  '부산광역시 동구':['동구탁송','초량동·범일동','초량동과 범일동의 차량 인수 장소 및 주차장 운영 시간을 확인합니다.'],
  '부산광역시 중구':['중구탁송','남포동·중앙동','남포동과 중앙동의 차량 출차 위치와 인계 가능 시간을 확인합니다.']
 };
 const info=data[r.full_name];if(!info)return '';
 const [keyword,places,detail]=info;
 const descendants=(childrenByParent.get(r.slug)||[]).filter(x=>['동','읍','면'].includes(x.level)).slice(0,9).map(x=>'<li><a href="'+servicePath(x,'taksong')+'">'+esc(x.name)+'탁송 지역 안내</a></li>').join('');
 return '<section id="busan-district-road-guide"><h2>'+esc(keyword)+' · '+esc(places)+' 로드탁송 예약</h2><p>기사가 운행 가능한 고객 차량을 직접 운전해 이동하는 자동차탁송 안내입니다. 캐리어·셀프카 차량 적재 운송이나 용달 화물 운송과 구분됩니다. 차량 운행 불가 상태라면 적재 운송 여부를 별도로 확인해야 합니다.</p><p>'+esc(detail)+'</p><ul>'+descendants+'</ul><p><a href="/fare/?service=taksong&amp;from='+encodeURIComponent(r.full_name)+'">출발지·도착지별 예상요금</a> · <a href="/reviews/history/?kind=taksong&amp;q='+encodeURIComponent(r.name.replace(/구$/,''))+'">기존 운행기록 검색</a> · <a href="tel:18114294">1811-4294 상담</a></p><p>안내 지역 모두에 완료 운행내역이나 상주 기사가 있다는 뜻은 아닙니다.</p></section>';
}
function daeguDistrictRoadGuide(r,kind){
 if(kind!=='taksong')return '';
 const data={
  '대구광역시 수성구':['수성구탁송','범어동·만촌동·황금동','범어동 업무시설과 만촌·황금동 주거지의 차량 인수 주차장 층과 키 인계자를 확인합니다.'],
  '대구광역시 달서구':['달서구탁송','상인동·월성동·죽전동','상인·월성 아파트 단지와 죽전동 상가의 출차 위치, 차량 인계 시간을 구분합니다.'],
  '대구광역시 북구':['대구북구탁송','침산동·칠성동·복현동','침산동 주거지와 칠성동 상가, 복현동 주변의 정확한 주차장 입구를 확인합니다.'],
  '대구광역시 동구':['대구동구탁송','신천동·신암동·각산동','신천·신암 도심 시설과 각산동 주거지의 인수 지점 및 차량 출입 시간을 확인합니다.'],
  '대구광역시 중구':['대구중구탁송','동성로·삼덕동·남산동','동성로 상권의 차량 출차 가능 장소와 삼덕·남산 주차시설의 키 전달 방법을 확인합니다.']
 };
 const info=data[r.full_name];if(!info)return '';
 const [keyword,places,detail]=info;
 const sub=(childrenByParent.get(r.slug)||[]).filter(x=>x.level==='동').slice(0,8).map(x=>'<li><a href="'+servicePath(x,'taksong')+'">'+esc(x.name)+' 자동차탁송</a></li>').join('');
 return '<section id="daegu-district-road-guide"><h2>'+esc(keyword)+' · '+esc(places)+' 로드탁송 예약</h2><p>이 안내는 운행 가능한 차량을 기사가 직접 운전하는 로드탁송 상담입니다. 카캐리어·셀프카 차량 적재 운송, 용달 화물운송과는 다릅니다.</p><p>'+esc(detail)+'</p><ul>'+sub+'</ul><p><a href="/fare/?service=taksong&amp;from='+encodeURIComponent(r.full_name)+'">이 지역 출발 예상요금 조회</a> · <a href="/reviews/history/?kind=taksong&amp;q='+encodeURIComponent(r.name)+'">실제 기록 검색</a> · <a href="tel:18114294">1811-4294 상담</a></p><p>운행기록에 없는 지역·요금을 실제 완료사례로 표시하지 않습니다.</p></section>';
}
function priorityLocalGuide(r,kind){
 const info=priorityByKey.get(kind+'|'+r.full_name);
 if(!info)return busanDistrictRoadGuide(r,kind)+daeguDistrictRoadGuide(r,kind);
 const label=kind==='daeri'?'대리운전':'자동차탁송';
 return gijangRoadTaksongGuide(r,kind)+'<section id="priority-region-guide"><h2>'+esc(r.name)+' '+label+' 상세 준비사항: '+esc(info.topic)+'</h2><p>'+esc(info.detail)+'</p><p>이 내용은 지역별 예약 준비 안내이며 해당 구간의 운행을 완료했다는 주장이 아닙니다. 실제 운행내역은 출발지와 도착지가 확인된 자료만 별도로 연결합니다.</p><p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">이 지역 출발 예상요금 조회</a> · <a href="tel:18114294">예약 상담 '+PHONE+'</a></p></section>';
}

function blogPostMatchesService(post,kind){
 const title=String(post.title||'').replace(/번개탁송대리운전(?:\s*\d{2,4}-?\d{3,4}-?\d{4})?/g,'');
 const category=String(post.category||'');
 const mixed=/탁송\s*[+·/&]\s*대리운전/.test(title);
 if(kind==='daeri'){
  // A taksong post must not masquerade as a driver service just because the brand ends in 대리운전.
  if(/탁송/.test(category)&&!mixed)return false;
  if(/탁송/.test(title)&&!mixed)return false;
  return /대리운전|일일기사/.test(title);
 }
 if(/대리운전|일일기사/.test(category)&&!/탁송/.test(category)&&!mixed)return false;
 return /탁송|차량회수/.test(title);
}
function regionalBlogLinks(r,kind){
 if(!['시도','시','군','구'].includes(r.level))return '';
 // Curated province-level driver articles are handled by daeriBlogEditorial.
 if(kind==='daeri'&&r.level==='시도')return '';
 const service=kind==='taksong'?'자동차탁송':'대리운전';
 const compact=s=>String(s||'').replace(/[\s·｜|,，\-]/g,'');
 const trimSuffix=s=>String(s||'').replace(/(특별자치시|특별시|광역시|특별자치도|자치도|시|군|구)$/,'');
 const names=[r.full_name,r.name,seoRegionLabel(r),...regionAliases(r),trimSuffix(r.name)].filter(Boolean).map(compact).filter(x=>x.length>=2);
 const ambiguous=regions.filter(x=>x.name===r.name).length>1;
 const parents=regionAncestors(r).filter(a=>a.level==='시도').flatMap(a=>[trimSuffix(a.name),seoRegionLabel(a),...regionAliases(a)]).map(compact).filter(x=>x.length>=2);
 const chosen=publishedBlogPosts.filter(p=>{
  if(!blogPostMatchesService(p,kind))return false;
  const title=compact(p.title);
  // '기장' is also a substring of '경기장'; require an actual Gijang locality
  // or its known vehicle handoff site before attributing a blog link to Gijang-gun.
  if(r.full_name==='부산광역시 기장군'&&!/(기장군|기장읍|부산기장|기장탁송|정관읍|일광읍|장안읍|철마면|경동오토필드)/.test(title))return false;
  if(r.name==='포항시'&&title.includes('삼길포항')&&!/포항시|포항탁송|경북동부|경상북도/.test(title))return false;
  if(r.full_name==='경상남도 김해시'&&/김해공항|김해국제공항/.test(title)&&!/김해시|장유|율하|진영/.test(title))return false;
  return names.some(n=>title.includes(n))&&(!ambiguous||parents.some(n=>title.includes(n)));
 }).sort((a,b)=>{
  // Prioritize articles about this region instead of passing destination mentions.
  // Prefer posts dedicated to this service rather than mixed-service summaries.
  const score=p=>{
   const title=compact(p.title).replace(/^#+/,'');
   const regionFirst=names.some(n=>title.startsWith(n));
   const regionEarly=!regionFirst&&names.some(n=>title.slice(0,28).includes(n));
   const serviceEarly=(kind==='taksong'?/탁송/:/대리운전/).test(title.slice(0,38));
   const mixed=/탁송/.test(title)&&/대리운전/.test(title);
   // Prioritize only the user-confirmed source of a phone inquiry in Gangwon.
   // An inquiry does not prove a completed delivery or a fixed fare.
   const inquirySignal=kind==='taksong'&&r.full_name==='강원특별자치도'&&p.id==='224378263508'?30:0;
   return inquirySignal+(regionFirst?12:regionEarly?6:0)+Number(serviceEarly)*3-Number(mixed)*4
    +Number(/운행완료|운행후기|배차완료|배차후기/.test(title))*4+Number(/후기|완료/.test(title));
  };
  return score(b)-score(a);
 }).slice(0,3);
 if(!chosen.length)return '';
 return '<section id="regional-blog-links"><h2>'+esc(r.full_name)+' '+service+' 관련 네이버 블로그</h2><p>번개탁송대리운전 블로그의 공개 게시글입니다. 게시글 링크만으로 해당 지역의 완료 운행을 확정하지 않습니다. 운행 완료 여부와 당시 요금은 원문에서 확인하며, 스마트24의 현재 예약요금과 구분합니다.</p><ul>'+chosen.map(p=>'<li><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">'+esc(p.title)+'</a></li>').join('')+'</ul><p><a href="/blog/">다른 블로그 게시글 보기</a> · <a href="/reviews/history/?kind='+kind+'">확인된 완료 운행기록 보기</a></p></section>';
}

function priorityServiceUseCases(r,kind){
 if(!priorityByKey.has(kind+'|'+r.full_name))return '';
 const label=esc(seoRegionLabel(r));
 if(kind==='taksong'){
  return '<section id="priority-service-use-cases"><h2>'+label+' 차량 입고·출고 목적별 준비</h2><p>공업사탁송 또는 자동차검사소탁송이 필요한 경우 업체의 차량 인수 가능 시간, 차량 열쇠 전달 방법, 검사·정비 완료 시점을 먼저 확인합니다. 업체와의 제휴나 예약 대행을 의미하지 않습니다.</p><p>폐차장탁송·폐차산업탁송은 차량이 스스로 운행 가능한 상태인지부터 확인해야 하며, 운행이 불가능하면 별도 견인·특수운송이 필요할 수 있습니다. 블랙박스탁송 같은 시공업체 이동은 사전 예약한 입고 시간과 출고 담당자를 확인합니다.</p><p><a href="/taksong/types/">차종별 차량 이동 안내</a> · <a href="/fare/?service=taksong">탁송 요금 참고하기</a></p></section>';
 }
 return '<section id="priority-service-use-cases"><h2>'+label+' 이용 상황별 예약 확인</h2><p>골프장대리운전은 라운딩 종료 예정 시간, 차량이 있는 클럽하우스 주차 위치, 목적지를 구분해서 알려주세요. 일일기사·왕복 일정은 편도 운행과 달리 대기와 식대 조건을 별도로 확인합니다.</p><p>법인대리운전은 이용 담당자, 업무 일정 및 결제 방식에 대한 사전 협의가 필요합니다. 이용 가능 여부와 최종 요금은 시간·지역·기사 수급에 따라 상담으로 확인합니다.</p><p><a href="/service/golf/">골프장 대리운전 안내</a> · <a href="/service/corporate/">법인 이용 안내</a></p></section>';
}
function jejuTaksongBlogEditorial(){
 return '<section id="jeju-source-route-guide" aria-labelledby="jeju-source-heading"><h2 id="jeju-source-heading">제주도탁송 실제 운행후기와 차량 선적·항만 인계 확인</h2>'+
 '<p>제주도 차량 이동은 제주도 안에서 차량을 로드탁송하는 경우와, 육지에서 항만까지 운반하고 선박 선적 후 제주항에서 인계하거나 반대로 육지로 보내는 경우를 구분해야 합니다. 출발지·도착지·차종 외에 차량 선적일, 항구의 인수 담당자, 차량 열쇠와 서류 전달 방법, 항만 이후 이동이 견적에 포함되는지를 확인해 주세요. 선박 운항 일정과 기상·항만 사정에 따라 실제 인계 시각은 달라질 수 있습니다.</p>'+
 '<h3>8월에 게시된 제주도 왕복탁송·선적탁송 실제 원문</h3><ul>'+
 '<li><a href="https://blog.naver.com/wjdtnr4757/224371918565" target="_blank" rel="noopener noreferrer">8월 8일 제주도 왕복탁송: 트랙스 제주 인도 후 스포티지 반납 사례</a></li>'+
 '<li><a href="https://blog.naver.com/wjdtnr4757/224387354617" target="_blank" rel="noopener noreferrer">8월 23일 청주 오송 출발, 목포항 경유 제주 차량 선적탁송 후기</a></li>'+
 '<li><a href="https://blog.naver.com/wjdtnr4757/224362663400" target="_blank" rel="noopener noreferrer">7월 30일 제주도 차량탁송과 선적 준비 안내</a></li></ul>'+
 '<h3>육지·제주도 연계 시 확인할 차량 인수 동선</h3><p>제주항·목포항 등 항만을 이용하는 일정은 차량이 출발하는 실제 위치, 항만 인계 방식, 선박 적재 가능 여부와 반대편 항구 도착 후 운행 범위를 나누어 상담합니다. 제주 시내·서귀포시·애월·성산 등 섬 안에서의 이동은 선적이 필요 없는 경우도 있으므로 먼저 구분하세요. 특정 항로의 운항·예약 또는 항만 상주 기사를 보장하지 않습니다.</p>'+
 '<p><a href="/blog/archive/jeju-taksong/">제주탁송 차량선적·실제후기 블로그 자료실</a> · <a href="/fare/jeju/">제주 차량탁송·선적 예상요금 구성 보기</a> · <a href="tel:18775245">제주탁송 대표 상담 1877-5245</a></p>'+
 '<p>위 링크는 공개된 기존 네이버 블로그 원문입니다. 당시 사례의 차량·요금·일정은 현재의 고정 요금이나 모든 구간의 배차 가능을 의미하지 않습니다.</p></section>';
}

function seoulEditorialLinks(r,kind){
 if(kind!=='taksong')return '';
 const isSeoul=r.full_name==='서울특별시';
 const cluster=!isSeoul&&r.level==='구'&&r.full_name.startsWith('서울특별시 ')
   ?seoulEditorialGroups.find(g=>g.districts.some(d=>d[0]===r.name)):null;
 if(!isSeoul&&!cluster)return '';
 if(cluster)return '<section id="seoul-editorial-guide"><h2>'+esc(r.name)+'탁송 · 서울 인접 자치구 안내</h2>'+
  '<p>'+esc(cluster.region)+'의 '+esc(cluster.districts.map(d=>d[0]).join('·'))+' 차량 인수 준비와 기존 네이버 원문을 연결했습니다. 새 운행기록을 꾸며낸 글이 아닙니다.</p>'+
  '<p><a href="/blog/seoul-taksong/'+cluster.slug+'/">'+esc(cluster.title)+' 탁송 지역 안내 읽기</a> · <a href="/blog/seoul-taksong/">서울 7개 권역 전체</a></p></section>';
 return '<section id="seoul-editorial-guide"><h2>서울탁송 25개 구를 3~4개씩 묶은 블로그형 지역 안내 7편</h2>'+
  '<p>출발 차량의 실제 주차 위치, 인수 담당자, 정비시설 출고 시간에 따른 지역별 준비 정보와 이미 발행된 네이버 원문을 한곳에 모았습니다.</p>'+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">'+
  seoulEditorialGroups.map(g=>'<article style="border:1px solid #c3daed;border-radius:10px;padding:12px;background:#fff"><a href="/blog/seoul-taksong/'+g.slug+'/"><strong>'+esc(g.districts.map(d=>d[0]).join('·'))+'탁송</strong></a><p>'+esc(g.theme)+'</p></article>').join('')+
  '</div><p><a href="/blog/seoul-taksong/">서울 지역 전체 7편 목차</a> · <a href="tel:18114294">1811-4294 전화상담</a></p></section>';
}
function priorityBlogEvidence(r,kind){
 const entry=priorityBlogLinksByKey.get(kind+'|'+r.full_name);
 if(!entry)return '';
 // The reviewed source section above already cites its exact originals with
 // route/guide scope notes. Avoid repeating those same URLs in the auxiliary
 // blog guide list (not a second independently verified completed journey).
 const reviewedIds=new Set((priorityOriginalsByKey.get(kind+'|'+r.full_name)||[])
  .map(x=>String(x.post.id)));
 const originals=entry.ids.filter(id=>!reviewedIds.has(String(id)))
  .map(id=>publishedBlogById.get(String(id))).filter(Boolean);
 if(!originals.length)return '';
 const label=kind==='daeri'?'대리운전':'자동차탁송';
 const items=originals.map(post=>'<li><a href="'+esc(post.url)+'" target="_blank" rel="noopener noreferrer">'+esc(post.title)+'</a> <small>기존 네이버 블로그 원문 · '+esc(post.category)+'</small></li>').join('');
 const pickupGuidance=entry.handoff?'<h3>'+esc(entry.label||seoRegionLabel(r)+' '+label)+' 지역 차량 인수·인계 안내</h3><p>'+esc(entry.handoff)+'</p>':'';
 return '<section id="local-naver-originals" aria-label="기존 발행 원문 링크"><h2>'+esc(seoRegionLabel(r))+' '+label+' 관련 네이버 블로그 원문</h2><p>'+esc(entry.focus)+'</p>'+pickupGuidance+'<ol>'+items+'</ol><p>이 목록은 번개탁송대리운전이 이미 발행한 글의 제목·원문 링크입니다. 원문 본문·사진을 무단 복사하지 않았으며, 제목만으로 운행완료나 현재 요금을 확인한 것으로 표시하지 않습니다.</p><p><a href="/blog/archive/">공개 원문 630편 자료실</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">'+esc(r.name)+' 출발 예상요금</a> · <a href="tel:18114294">상담 1811-4294</a></p></section>';
}
// Customer-first controls are assembled from the requested administrative region.
// No fictional fare amount, trip, local branch, or instantaneous dispatch is implied.
// Innovation-city first-view guide. These are local customer logistics, not claims
// of public-agency contracts, permanent drivers, completed journeys, or fixed fares.
const innovationAreas={
 '세종특별자치시':['세종 정부청사·나성동·어진동·조치원','업무용 차량은 방문주차 위치와 출차 담당자를, 저녁 귀가는 목적지와 출발 예정 시간을 구분해 전달하세요.',['대전광역시','충청북도 청주시']],
 '강원특별자치도 원주시':['원주 반곡관설동 혁신도시·기업도시','공공기관 인근 주차장과 차량 인수 담당자를 확인하고 원주 도심·기업도시 간 출발 위치를 구분하세요.',['강원특별자치도 강릉시','강원특별자치도 춘천시']],
 '경상남도 진주시':['진주 충무공동 혁신도시·상대동','충무공동 업무시설에서 출발하는 차량은 건물별 출차 위치와 목적지 수령 가능 시각을 함께 확인하세요.',['경상남도 창원시','경상남도 사천시']],
 '전라남도 나주시':['나주 빛가람동 혁신도시·나주역','빛가람동 기관 업무시설과 나주역 인근 주차장은 위치가 다르므로 주소·주차층·인계 시간을 확인하세요.',['광주광역시','전라남도 목포시']],
 '경상북도 김천시':['김천 율곡동 혁신도시·김천구미역','율곡동 업무시설과 김천구미역의 차량 위치를 구분하고 타지역 이동 때 기사 복귀 여건을 확인하세요.',['경상북도 구미시','대구광역시']],
 '전북특별자치도 전주시':['전북혁신도시·효자동·만성동','혁신도시는 전주·완주에 걸쳐 있으므로 실제 차량이 있는 시·군과 주차장을 먼저 확인하세요.',['전북특별자치도 완주군','전북특별자치도 익산시']],
 '전북특별자치도 완주군':['완주 이서면 전북혁신도시·봉동','이서면 혁신도시와 봉동 산업시설은 출입 절차가 다를 수 있으므로 인수 담당자와 희망 시간을 확인하세요.',['전북특별자치도 전주시','전북특별자치도 익산시']],
 '충청북도 진천군':['진천 덕산읍 충북혁신도시','덕산읍 혁신도시와 진천읍은 출발 위치가 다릅니다. 목적지와 주차 구역을 정확히 전달해 주세요.',['충청북도 음성군','충청북도 청주시']],
 '충청북도 음성군':['음성 맹동면 충북혁신도시·금왕','맹동면 혁신도시와 금왕읍의 차량 위치를 구분하고 야간·시외 이동은 기사 접근·복귀를 확인하세요.',['충청북도 진천군','충청북도 충주시']],
 '대구광역시 동구':['대구 신서혁신도시·동대구역','신서동 업무시설과 동대구역 인근 주차 위치를 구분하고 정비 출고 시에는 수령 가능 시간을 확인하세요.',['대구광역시 수성구','경상북도 경산시']],
 '울산광역시 중구':['울산 우정혁신도시·태화강·성남동','혁신도시 업무시설과 태화강·성남동 상권 출발은 주차 위치와 배차 시각을 나누어 상담하세요.',['울산광역시 남구','울산광역시 북구']],
 '부산광역시 영도구':['부산 동삼혁신지구·영도·태종대','동삼동 업무시설과 영도 해안 지역은 차량 주차 위치와 기사 접근 동선이 다를 수 있습니다.',['부산광역시 중구','부산광역시 서구']]
};
const innovationCity100ByRegionKind=new Map();
if(innovationCity100.length!==100||new Set(innovationCity100.map(x=>x.id)).size!==100||
 new Set(innovationCity100.map(x=>x.region+'|'+x.locality+'|'+x.kind)).size!==100||
 innovationCity100.some(x=>!regionByFullName.has(x.region)||!['daeri','taksong'].includes(x.kind)||!x.locality||!x.title||!x.detail||x.status!=='service_guide_not_trip'))
 throw Error('Innovation city 100 guide entries validation failed');
for(const item of innovationCity100){
 const key=item.region+'|'+item.kind;
 const existing=innovationCity100ByRegionKind.get(key)||[];
 existing.push(item);
 innovationCity100ByRegionKind.set(key,existing);
}
function innovationCity100Panel(r,kind){
 const items=innovationCity100ByRegionKind.get(r.full_name+'|'+kind)||[];
 if(!items.length)return '';
 const label=kind==='daeri'?'대리운전':'자동차탁송';
 return '<section id="innovation-city-local-guides" aria-label="'+esc(r.full_name+' '+label)+' 세부 장소별 안내">'+
  '<h2>'+esc(r.full_name+' '+label)+' 세부 장소 5곳</h2>'+
  '<p>각 항목은 이용 준비 안내이며 특정 운행을 완료했다거나 해당 장소에 기사가 상주한다는 의미가 아닙니다.</p>'+
  '<ol>'+items.map(x=>'<li><strong>'+esc(x.title)+'</strong><p>'+esc(x.detail)+'</p><p>'+
   '<a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name+' '+x.locality)+'">'+esc(x.locality)+' 출발 예상요금</a> · '+
   '<a href="tel:18114294">1811-4294 전화 상담</a></p></li>').join('')+'</ol></section>';
}
function innovationCityPanel(r,kind){
 const entry=innovationAreas[r.full_name];
 if(!entry)return '';
 const [title,practical,nearby]=entry;
 const focus=innovationSearchFocus(r.full_name,kind);
 const verified=focus?publicRides.filter(x=>x.service===kind&&tripMatchesRegion(x,r)):[];
 const history=focus?historicalRides.filter(x=>x.service===kind&&matchingHistoryRegion(x,r,regions)):[];
 const evidence=focus?[
  ...verified.filter(x=>matchesInnovationFocus(x,focus)).map(x=>({row:x,url:rideUrl(x)})),
  ...history.filter(x=>matchesInnovationFocus(x,focus)).map(x=>({row:x,url:'/reviews/history/'+x.id+'/'}))
 ].filter(x=>x.row.departure&&x.row.destination&&x.row.departure!=='지역 비공개'&&x.row.destination!=='지역 비공개'):[];
 const uniqueEvidence=[...new Map(evidence.map(x=>[x.row.date+'|'+x.row.departure+'|'+x.row.destination,x])).values()].slice(0,3);
 const evidenceHtml=focus?'<h3>'+esc(focus.keyword)+' 실제 운행정보 확인</h3>'+(uniqueEvidence.length?
  '<p>출발 또는 도착 장소가 확인된 기존 운행정보입니다. 당시 요금은 현재 견적과 다릅니다.</p><ul>'+uniqueEvidence.map(({row,url})=>'<li><a href="'+esc(url)+'">'+esc(row.departure+' → '+row.destination)+'</a> · '+esc(row.date||'운행일 미기록')+' · 당시 요금 '+esc(row.fare||'미기록')+'</li>').join('')+'</ul>':
  '<p>현재 공개 자료에서 '+esc(focus.keyword)+'에 해당하는 완료 운행정보는 확인되지 않아 후기를 연결하지 않았습니다. 아래 행정구역 전체 운행기록은 혁신도시·혁신지구 실적과 구분해 확인해 주세요.</p>'):'';
 const service=kind==='daeri'?'대리운전':'자동차탁송',from=encodeURIComponent(r.full_name);
 const links=nearby.map(name=>{
  const region=regionByFullName.get(name);
  return region?'<a href="'+servicePath(region,kind)+'">'+esc(seoRegionLabel(region)+service)+'</a>':'';
 }).filter(Boolean).join(' · ');
 const steps=kind==='daeri'
  ?'회식·업무 종료 후 출발은 차량 주차층·목적지·희망시각·경유 여부를 알려주세요. 법인카드 결제는 사용 가능 여부를 사전 확인합니다.'
  :'법인·공공기관 업무차량은 인수 권한, 차량 열쇠 전달, 정비 완료 시각과 도착지 인계 담당자를 확인하세요.';
 return '<section id="innovation-city-guide" style="background:#fff;border:1px solid #b5cce5;border-radius:12px;padding:18px;margin:14px 0">'+
  '<h2>'+esc(focus?focus.keyword+' 요금·예약 안내':title+' '+service+' 이용 안내')+'</h2><p>'+esc(practical)+'</p>'+
  (focus?'<p>출발 위치: '+esc(focus.pickup)+'. 희망 날짜·시각과 목적지를 알려주시면 기사 접근·복귀 여건을 확인해 배차 가능 여부와 요금을 안내합니다.</p>':'')+
  '<h3>'+esc(service)+' 예약할 때 필요한 정보</h3><p>'+esc(steps)+'</p>'+
  '<p><a href="/fare/?service='+kind+'&amp;from='+from+'">이 지역 출발 예상요금 조회</a> · <a href="/reviews/history/?kind='+kind+'&amp;region='+encodeURIComponent(r.slug)+'">행정구역 전체 실제 운행기록 확인</a> · <a href="tel:18114294">상담 1811-4294</a></p>'+
  evidenceHtml+
  '<p><a href="/region/innovation-cities/">세종·지방 혁신도시 전체 안내</a></p>'+
  (links?'<nav aria-label="인근 지역 '+esc(service)+' 안내"><strong>인접 지역 연결</strong><p>'+links+'</p></nav>':'')+
  '<p><small>지역 내 지점·상주기사·특정 기관과의 제휴를 의미하지 않으며, 실제 배차와 요금은 상담 후 확인합니다.</small></p></section>';
}
// Reuse one deduplicated regional chooser for all 17 provinces.
function regionalNationwideSubareaChooser(r,kind){return nationwideExplorer.chooser(r,kind,{owners:sitemapOwnerByPath})}
function regionalPublicEvidence(region,kind,verified,history){
 const published=publishedCaseEntries.filter(ride=>ride.service===kind&&tripMatchesRegion(ride,region))
  .map(ride=>({ride:{...ride,date:ride.rideDate},url:ride.path,archive:false}));
 const otherVerified=verified.map(ride=>({ride,url:rideUrl(ride),archive:false}));
 const archive=history.map(ride=>({ride,url:'/reviews/history/'+ride.id+'/',archive:true}));
 const seen=new Set();
 return [...published,...otherVerified,...archive].sort((a,b)=>String(b.ride.date||'').localeCompare(String(a.ride.date||''))).filter(({ride})=>{
  const {date,departure,destination,fare}=ride;
  if(!date||!departure||!destination||[departure,destination].includes('지역 비공개'))return false;
  const key=[date,departure,destination,String(fare||'').replace(/[^0-9]/g,'')].join('|');
  if(seen.has(key))return false;
  seen.add(key);
  return true;
 }).slice(0,6).map(({ride,url,archive})=>({
  url,date:ride.date,departure:ride.departure,destination:ride.destination,fare:ride.fare,
  tollIncluded:ride.tollIncluded===true,
  source:archive?'기존 완료 운행기록':'사용자 확인 공개 운행',
  origin:archive?matchingHistoryRegion({...ride,rawDestination:''},region,regions):tripMatchesRegion({...ride,destination:''},region),
  destinationMatch:archive?matchingHistoryRegion({...ride,rawDeparture:''},region,regions):tripMatchesRegion({...ride,departure:''},region)
 }));
}
const metroLongDistanceFocus=new Map([["부산광역시 해운대구","해운대","호텔 체크아웃·센텀 업무 일정·해안 관광 후 이동","호텔 주차동과 체크아웃 시각, 탑승 또는 차량만 이동 여부","객실 이용 종료 후 차량 보관 가능 시간과 수령인","서울특별시","경상북도 경산시"],["광주광역시 서구 치평동","광주 치평동·상무지구","상무지구 업무 회식·행사 후 시외 귀가","행사 종료 시각과 실제 주차 건물, 법인 정산 방식","업무용 차량 반출 승인과 목적지 담당자","서울특별시","충청북도 청주시"],["전북특별자치도 익산시 부송동","익산 부송동","부송동 생활상권·주거지 출발","식당과 차량 주차장 구분, 귀가 목적지와 경유지","공동주택 출차와 차키 보관자, 차량 인수 시간","전북특별자치도 전주시","서울특별시"],["서울특별시 강남구 역삼동","강남 역삼동","업무시설·기업 회식 종료 후 이동","건물별 지하주차장과 차량별 목적지·정산","업무용 차량 회송 승인 및 수령 시간","부산광역시","대전광역시"],["서울특별시 영등포구 여의도동","서울 여의도","업무·금융시설 방문 차량 이동","빌딩 출구와 회의 종료 시각, 고객 탑승 지점","방문등록·반출 권한과 인계 담당 부서","대전광역시","부산광역시"],["인천광역시 연수구 송도동","인천 송도","국제업무지구·호텔·전시 행사","행사장과 차량 주차동을 구분하고 출차 시각 확인","업무용 차량과 호텔 보관 차량의 인수 절차 구분","서울특별시","대전광역시"],["대전광역시 서구 둔산동","대전 둔산동","청사·업무 상권 방문 후 귀가","건물 출입구와 업무 종료 시간, 경유지","업무 차량 인계 승인 및 키 전달자","서울특별시","광주광역시"],["대전광역시 유성구 봉명동","대전 유성 봉명동","숙박·온천 상권 이용 후 이동","숙소 체크아웃과 차량 실제 주차 위치","숙소 보관 가능 시간과 수령인 일정","충청남도 천안시","서울특별시"],["대구광역시 수성구 범어동","대구 범어동","업무·주거 상권 회식 후 시외 이동","차량별 출차 위치 및 동승 고객 일정","주거지·업무시설 인수 권한과 목적지 주차 위치","부산광역시","서울특별시"],["대구광역시 동구 신서동","대구 신서동 혁신도시","혁신도시 업무 방문","방문등록 주차 위치와 업무 종료 시각","기관 차량 반출 권한 및 인계 담당 부서","경상북도 김천시","대전광역시"],["울산광역시 남구 삼산동","울산 삼산동","상업·업무시설 회식 후 귀가","출차 위치와 심야 출발 시각, 법인 결제 조건","업무용 차량과 개인 차량의 인수 일정 구분","부산광역시","대구광역시"],["울산광역시 중구 우정동","울산 우정동","혁신도시 인접 업무·주거 생활권","업무시설 주소와 실제 차량 위치, 종료 일정","업무용 차량 반출 승인 및 담당자 확인","부산광역시","경상남도 창원시"],["세종특별자치시","세종 정부청사·신도심","청사·업무 방문 후 다른 도시로 이동","청사별 방문주차 구역과 회의 종료 시각","기관별 인수 승인, 차량 열쇠 및 수령 담당자","대전광역시","서울특별시"],["강원특별자치도 원주시 반곡동","원주 반곡동 혁신도시","공공기관 출장 및 주거지 출발","기관 방문 주차장과 복귀 일정 구분","기관 승인과 차량 인수 가능 시각","서울특별시","강원특별자치도 강릉시"],["경상남도 진주시 충무공동","진주 충무공동 혁신도시","공공기관·업무시설 출장","방문 기관과 주차 위치 및 출발 예정 시각","업무차량 수령인과 도착지 업무 시간","부산광역시","경상남도 창원시"],["전라남도 나주시 빛가람동","나주 빛가람동 혁신도시","공공기관·기업 출장과 회식","기관별 주차장 출구 및 정산 담당자","법인 차량 반출 승인과 수령 일정","광주광역시","서울특별시"],["경상북도 김천시 율곡동","김천 율곡동 혁신도시","김천구미역 연계 출장","열차 이용 여부와 실제 차량 주차 지점","역 주차 차량 보관 시간 및 도착지 인수자","대구광역시","서울특별시"],["전북특별자치도 전주시 덕진구 중동","전주 중동 혁신도시","전북혁신도시 업무시설 방문","전주·완주 주소를 구분하고 업무 종료 시각 확인","기관 차량 인수 주소와 차키 담당자","전북특별자치도 익산시","서울특별시"],["전북특별자치도 완주군 이서면","완주 이서면 혁신도시 생활권","혁신도시 구역과 이서면 외곽 이동","실제 혁신도시 출발인지 외곽인지 구분","외곽 진입 조건과 인수 담당자","전북특별자치도 전주시","광주광역시"],["충청북도 진천군 덕산읍","진천 덕산읍 혁신도시 생활권","충북혁신도시 업무·주거지 출발","진천·음성 경계 주소와 차량 주차 위치 구분","기관 차량과 주거지 차량 인수 방식 구분","충청북도 청주시","서울특별시"],["충청북도 음성군 맹동면","음성 맹동면 혁신도시 생활권","충북혁신도시 방문 및 외곽 이동","맹동면 외곽과 혁신도시 주차장을 구분","업무시설 출입 허가와 도착지 인계 가능시간","충청북도 청주시","경기도"],["부산광역시 영도구 동삼동","부산 동삼동 혁신지구","해양 관련 업무시설 및 방문 일정","해안 업무시설의 정확한 주차장 위치","방문 차량 반출 승인과 항만 출입 조건 구분","울산광역시","서울특별시"],["충청북도 청주시 흥덕구 복대동","청주 복대동","상업·업무시설 및 산업권 연계","업무 종료 시각과 주차장 출구, 경유지","사업장 반출 승인 및 차량 규격 확인","대전광역시","서울특별시"],["충청남도 천안시 서북구 불당동","천안 불당동","신도시 업무·상업시설 방문","상가와 차량 주차동 및 기사 접근 시간","차량 인수 시각 및 수령자 일정","경기도","대전광역시"],["경상남도 창원시 성산구 상남동","창원 상남동","업무·식당가 회식 및 시외 귀가","차량별 목적지와 회식 종료 예정 시각","업무 차량 키 보관자 및 정상 주행 상태","부산광역시","울산광역시"],["경기도 성남시 분당구 삼평동","판교 삼평동","판교 업무시설 출장·회식","빌딩별 방문주차장 및 출차 가능 시각","법인 차량 이동 승인 및 수령 부서","서울특별시","대전광역시"],["경기도 화성시 동탄구 반송동","동탄 반송동","동탄 생활상권·업무 방문","실제 주차장과 고객 탑승 위치 구분","주거단지 출차 권한 및 목적지 인수 시각","서울특별시","충청남도 천안시"],["전라남도 여수시 학동","여수 학동","업무·상권 방문 후 시외 이동","방문 장소와 실제 주차장, 기사 복귀 여건","차량 보관 장소와 인수 권한","광주광역시","전라남도 순천시"],["전라남도 순천시 조례동","순천 조례동","생활상권·식당가 모임 후 귀가","주차장 위치 및 최종 하차지","차량 키 전달자와 주행 가능 상태","전라남도 여수시","광주광역시"],["경상북도 구미시 인의동","구미 인의동","산업권 인접 상업·주거 생활권","업무 종료 일정 및 실제 차량 위치","사업장 반출 가능 시간과 수령 담당자","대구광역시","경상북도 김천시"],["제주특별자치도 서귀포시 서호동","서귀포 서호동 혁신도시","혁신도시 업무·숙박 일정","섬 안 이동 목적지와 실제 탑승 지점","섬 내 차량 인계와 육지 선적 상담 구분","제주특별자치도 제주시"],["인천광역시 연수구 옥련동","인천 옥련동","중고차 수출·차량 인수 상담","고객 탑승 장소와 차량 보관 장소 구분","수출차량 반출 승인·차키와 인수 담당자 확인","부산광역시","전라남도 목포시"],["전라남도 목포시 산정동","목포 산정동","목포 도심 차량 이동","실제 주차장과 출발 시각 확인","항만 반입 여부와 일반 차량 인계 구분","인천광역시","광주광역시"],["전라남도 목포시 옥암동","목포 옥암동","주거·업무 생활권 이동","차량 주차층과 최종 하차지 확인","단지 출차 권한 및 수령 일정 확인","부산광역시","서울특별시"],["전라남도 담양군 금성면","담양 금성면","외곽 관광·주거지 차량 이동","기사 접근 및 복귀 교통편 사전 확인","차량 인수 가능 진입로와 키 전달자 확인","광주광역시","전북특별자치도 전주시"],["인천광역시 연수구 동춘동","인천 동춘동","주거·상업 생활권 차량 이동","단지 출입구와 실제 승차 위치 확인","주차층·차량 반출 권한 확인","부산광역시","광주광역시"],["전라남도 광양시 태인동","광양 태인동","산업시설 주변 차량 이동","사업장 출입구와 업무 종료 시각 확인","차량 반출 승인 및 차량 규격 확인","부산광역시","인천광역시"],["세종특별자치시 (직할) 부강면","세종 부강면","산업·외곽 생활권 출발","외곽 기사 접근 조건 확인","사업장 출고 승인과 도착지 담당자 확인","서울특별시","대전광역시"],["강원특별자치도 횡성군 횡성읍","횡성읍","읍내 및 외곽 차량 이동","출발지와 기사 복귀 교통편 확인","차량 인수 가능 시간과 진입로 확인","서울특별시","강원특별자치도 원주시"],["강원특별자치도 평창군 봉평면","평창 봉평면","숙박·관광 후 차량 이동","숙소 출발 시간과 외곽 기사 접근 확인","숙소 차량 보관 및 수령자 확인","서울특별시","강원특별자치도 강릉시"],["강원특별자치도 정선군 사북읍","정선 사북읍","숙박·관광시설 이용 후 이동","심야 출발 및 장거리 복귀 조건 확인","차량 주차 위치 및 인계 시간 확인","서울특별시","경기도"],["서울특별시 서초구 서초동","서울 서초동","업무·회식 후 시외 이동","건물 주차층과 법인 정산 조건 확인","업무 차량 반출 승인 및 키 전달자 확인","부산광역시","대전광역시"],["전북특별자치도 임실군 덕치면","임실 덕치면","외곽·농촌 차량 이동","기사 접근 가능 도로와 출발 시각 확인","차량 주행 가능 상태와 진입로 확인","광주광역시","전북특별자치도 전주시"],["광주광역시 광산구 송정동","광주 송정동","역 주변 차량 인수 및 이동","열차 도착 시각과 실제 차량 위치 확인","역 주차 차량 보관 시간과 인계 담당자 확인","부산광역시","서울특별시"],["부산광역시 강서구 대저2동","부산 대저2동","공항·업무시설 연계 이동","항공 일정과 차량 주차장 구분","차량 보관 가능 시간 및 인수 담당자 확인","경상북도 포항시","강원특별자치도 동해시"],["대구광역시 달서구 두류동","대구 두류동","상업·주거 생활권 출발","고객 승차지와 실제 주차장 확인","차량 반출 가능 시간과 수령지 확인","부산광역시","서울특별시"],["충청남도 부여군 부여읍","부여읍","관광·읍내 생활권 이동","숙박 종료 시각 및 기사 복귀 확인","차량 키 전달과 인수 장소 확인","대전광역시","서울특별시"],["경상북도 경산시 압량읍","경산 압량읍","주거·업무시설 차량 이동","차량 위치와 최종 하차지 확인","출고 승인과 도착지 인수 시각 확인","부산광역시","대구광역시"],["부산광역시 기장군 장안읍","기장 장안읍","외곽 산업·해안 생활권 이동","기사 접근 및 업무 종료 시각 확인","사업장 반출 권한 및 인수 담당자 확인","경상북도 경산시","울산광역시"],["인천광역시 서해구 연희동","인천 서해구 연희동","업무 방문·주거지 출발 차량 이동","서울 서대문구 연희동과 구분하고 차량별 승차 위치 및 최종 하차지 확인","인천 서해구 주소와 차량 주차 구역, 수령자 연락 방법 확인","강원특별자치도 원주시","경기도 파주시"],["강원특별자치도 양양군 서면","양양 서면","산행·외곽 차량 회수 일정","산행 종료 예정 시각과 출발 주차장을 구분하고 외곽 기사 접근 확인","산행 출발 전에 열쇠 인계 및 하산 지점의 차량 수령 시간 협의","강원특별자치도 속초시","경기도 가평군"],["경기도 화성시 만세구 남양읍","화성 남양읍","주거·업무 일정 후 시외 이동","남양읍 내 실제 승차 주소와 안산 방향 최종 하차지 확인","업무시설·주거지 차량 보관 장소와 인수 승인자 구분","경기도 안산시","강원특별자치도 양구군"],["경기도 화성시 만세구 향남읍","화성 향남읍","업무·생활권 차량 이동","퇴근·모임 종료 시각과 차량별 하차지를 정리","향남읍 내 실제 출고지와 인수 가능 시간, 수령 담당자 확인","강원특별자치도 원주시","경기도 양주시"],["경기도 용인시 처인구 양지읍","용인 양지읍","외곽 출발 및 장거리 이동","승차 가능한 도로와 도착지 경유 순서, 장거리 복귀 조건 확인","차량 진입로 및 차키 인계 장소, 차량 정상 주행 여부 확인","울산광역시 중구","서울특별시"],["강원특별자치도 고성군 간성읍","강원 고성 간성읍","읍내·외곽 지역 장거리 차량 이동","경남 고성군과 구분하고 간성읍 주차 위치 및 기사 복귀 교통편 확인","강원 고성군 실제 수령 주소와 인수 시간, 주차 가능 여부 확인","경상북도 안동시","강원특별자치도 속초시"],["경상북도 영덕군 영덕읍","영덕읍","동해안 방문 후 차량 이동","출발 식사·숙박 장소와 차량 주차 지점 구분, 귀가 시간 협의","해안 방문 후 차량 회수 시 차키 보관자와 수령 장소 확인","강원특별자치도 삼척시","강원특별자치도 정선군"],["경상북도 안동시 옥동","안동 옥동","상가·주거지 출발 차량 이동","울산 옥동 등 다른 지역과 구분하고 안동 내 실제 탑승 장소 확인","안동 옥동 차량 인수 주소와 장거리 도착 수령인 확인","강원특별자치도 고성군","대구광역시"],["경기도 화성시 동탄구 방교동","화성 동탄 방교동","업무용·개인 차량 이동","동탄구 방교동의 실제 건물 주차 위치와 하차지 구분","사업장 보관 차량의 반출 승인, 도착 담당자와 키 전달 확인","대전광역시 유성구","광주광역시 광산구"],["경상북도 안동시 수하동","안동 수하동","시 외곽 차량 인수 및 이동","차량이 세워진 실제 주소와 기사 접근, 희망 출발 시각 확인","수하동 차량 보관 장소의 진입 방법 및 장거리 인계 시간 협의","경상남도 김해시","충청북도 제천시"],["경상북도 청송군 진보면","청송 진보면","면 지역 외곽 장거리 차량 이동","기사 접근과 복귀 여건을 고려해 차량 합류 장소 및 일정 확인","차량 키 인계와 목적지 수령 시간, 차량 진입 가능 여부 확인","강원특별자치도 평창군","경상북도 안동시"]].map(x=>[x[0],x]));
function metroLongDistancePanel(r,kind,evidence=[]){
 const entry=metroLongDistanceFocus.get(r.full_name);
 if(!entry||!['daeri','taksong'].includes(kind))return '';
 const [full,label,scene,driver,transfer,...destinations]=entry;
 const isT=kind==='taksong',service=isT?'자동차탁송':'대리운전',long=isT?'장거리탁송':'장거리대리운전';
 // regionalPublicEvidence also emits the older canonical /reviews/{publicId}/
 // format. Do not drop a real record solely because it predates /verified/.
 const completed=[...new Map(evidence.filter(x=>x&&(x.origin||x.destinationMatch)&&/^\/reviews\/(?:(?:verified|history)\/[a-zA-Z0-9_-]+|[a-f0-9]{16})\/$/.test(x.url)&&x.date&&x.departure&&x.destination&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개').map(x=>[x.url,x])).values()].slice(0,2);
 const parentName=full.split(' ').slice(0,-1).join(' ');
 const parent=parentName&&typeof regionByFullName!=='undefined'?regionByFullName.get(parentName):null;
 const evidenceHtml=completed.length?'<h3>'+esc(label+' 공개 완료 운행기록')+'</h3><ul>'+completed.map(x=>'<li><a href="'+esc(x.url)+'">'+esc(x.departure+' → '+x.destination)+'</a> · '+esc(x.date)+' · 당시 요금 '+esc(x.fare||'미기록')+' · '+esc(x.origin&&x.destinationMatch?'이 지역 출발·도착':x.origin?'이 지역 출발':'이 지역 도착')+'</li>').join('')+'</ul><p>과거 요금은 현재 확정 견적이 아닙니다.</p>':'<p>이 지역의 출발·도착이 확인된 공개 완료 운행기록은 현재 이 안내에서 확인되지 않습니다. 다른 지역의 실적을 이 지역의 후기처럼 표시하지 않습니다.</p>'+(parent?'<p><a href="'+esc(servicePath(parent,kind))+'">'+esc(parentName+' '+service+' 안내 및 공개 운행기록')+'</a> — 상위 행정구역 안내이며 이 동·읍·면의 운행 실적을 뜻하지 않습니다.</p>':'');
 const quote=(from,to)=>'/fare/?service='+kind+'&amp;from='+encodeURIComponent(from)+'&amp;to='+encodeURIComponent(to);
 return '<section id="metro-innovation-long-distance-20261127"><h2>'+esc(label+' '+service+' · '+long+' 예약')+'</h2><p>'+esc(scene)+' 시 '+esc(isT?transfer:driver)+' 조건을 확인합니다. '+(isT?'차량만 인수해 이동하는 로드탁송과 고객 동승 대리운전을 구분합니다.':'고객이 본인 차량에 동승하는 이동과 차량만 보내는 탁송을 구분합니다.')+'</p><h3>'+esc(label+' 출발·도착 예상요금')+'</h3><p>'+destinations.map(city=>'<a href="'+quote(full,city)+'">'+esc(label+' → '+city+' '+long)+'</a> · <a href="'+quote(city,full)+'">'+esc(city+' → '+label+' '+long)+'</a>').join('<br>')+'</p>'+evidenceHtml+'<p><a href="'+(isT?'/service/long-distance-taksong/':'/service/long-distance-daeri/')+'">전국 '+long+' 이용 안내</a></p><p>위 구간은 예약 견적 예시이며 실제 운행 실적이나 고정요금이 아닙니다. <a href="/reviews/history/?kind='+kind+'&amp;region='+encodeURIComponent(r.slug)+'">해당 행정구역 공개 운행기록 확인</a> · <a href="'+esc(servicePath(r,isT?'daeri':'taksong'))+'">이 지역 '+(isT?'대리운전':'자동차탁송')+' 안내</a> · <a href="tel:18114294">1811-4294 상담</a></p></section>';
}
// Link the existing canonical locality pages from their national and province hubs.
// No new URLs, no live road API calls, and no claims of completed rides or index inclusion.
function metroLongDistanceDirectory(kind,province=''){
 if(!['daeri','taksong'].includes(kind))return '';
 const groups=new Map(),seen=new Set();
 for(const [name,row] of metroLongDistanceFocus){
  const area=name.split(' ')[0];
  if(province&&area!==province)continue;
  const region=regionByFullName.get(name);
  if(!region)continue;
  const url=servicePath(region,kind);
  if(seen.has(url))continue;
  seen.add(url);
  const entries=groups.get(area)||[];
  entries.push('<a href="'+esc(url)+'">'+esc(row[1]+(kind==='daeri'?' 대리운전':' 탁송'))+'</a>');
  groups.set(area,entries);
 }
 if(!seen.size)return '';
 const service=kind==='daeri'?'장거리대리운전':'장거리탁송';
 return '<section id="metro-long-distance-directory-20261127"><h2>'+esc((province||'전국')+' 주요 업무·상업 생활권 '+service+' 안내')+'</h2><p>혁신도시, 업무·상업지역, 산업단지, 관광 생활권의 실제 차량 위치를 선택해 예약 조건과 공개 운행기록을 확인하세요.</p>'+[...groups].map(([area,links])=>'<p><strong>'+esc(area)+'</strong> · '+links.join(' · ')+'</p>').join('')+'<p>지역별 안내는 현재 배차 가능 여부나 고정요금을 보장하지 않습니다.</p></section>';
}
// Give municipal canonical hubs a concise path to their own reviewed focus
// localities, including deeper districts. Never borrow a same-named locality.
const reviewedMunicipalFocus=naverFocus2900.filter(row=>row.localEvidenceReviewed===true);
function municipalFocusDiscovery(r,kind){
 if(!r||!['시','군','구'].includes(r.level)||!['daeri','taksong'].includes(kind))return '';
 const parentPath=servicePath(r,kind);
 if(!sitemapOwnerByPath[parentPath])return '';
 const seen=new Set(),items=[];
 for(const [name,row] of metroLongDistanceFocus){
  if(!name.startsWith(r.full_name+' '))continue;
  const child=regionByFullName.get(name);
  if(!child)continue;
  const url=servicePath(child,kind);
  if(url===parentPath||!sitemapOwnerByPath[url]||seen.has(url))continue;
  seen.add(url);
  items.push('<li><a href="'+esc(url)+'">'+esc(row[1]+' '+(kind==='daeri'?'대리운전':'자동차탁송'))+'</a> — '+esc(kind==='daeri'?row[3]:row[4])+'</li>');
 }
 // The reviewed source cohort is finite; use exact legal ancestry and existing sitemap ownership.
 for(const row of reviewedMunicipalFocus){
  if(row.kind!==kind||!row.region.startsWith(r.full_name+' '))continue;
  const child=regionByFullName.get(row.region);
  if(!child||!['읍','면','동','리'].includes(child.level))continue;
  const url=servicePath(child,kind);
  if(url===parentPath||!sitemapOwnerByPath[url]||seen.has(url))continue;
  seen.add(url);
  items.push('<li><a href="'+esc(url)+'">'+esc(row.topic)+'</a></li>');
 }
 if(!items.length)return '';
 const service=kind==='daeri'?'대리운전':'자동차탁송';
 return '<section id="municipal-focus-discovery-20261128"><h2>'+esc(r.full_name+' 세부 지역별 '+service+' 예약 안내')+'</h2><p>실제 차량 소재지에 맞는 동·읍·면 또는 구 단위 안내를 선택하세요. 각 지역의 예약 조건과 공개 운행기록을 구분해 확인할 수 있습니다.</p><ul>'+items.join('')+'</ul><p>하위 지역 안내는 기사 상주, 고정 요금 또는 완료 운행 실적을 보장하지 않습니다.</p></section>';
}
// Surface the nearest owned municipal hub for reviewed localities from province pages.
function reviewedProvinceMunicipalDiscovery(r,kind){
 if(!r||r.level!=='시도'||!['daeri','taksong'].includes(kind)||!sitemapOwnerByPath[servicePath(r,kind)])return '';
 const groups=new Map();
 for(const row of reviewedMunicipalFocus){
  if(row.kind!==kind||!row.region.startsWith(r.full_name+' '))continue;
  const child=regionByFullName.get(row.region);
  if(!child||!['읍','면','동','리'].includes(child.level)||!sitemapOwnerByPath[servicePath(child,kind)])continue;
  const parts=row.region.split(' ');
  for(let end=parts.length-1;end>=2;end--){
   const parent=regionByFullName.get(parts.slice(0,end).join(' '));
   if(!parent||!['시','군','구'].includes(parent.level))continue;
   const url=servicePath(parent,kind);
   if(!sitemapOwnerByPath[url])continue;
   const existing=groups.get(url)||{name:parent.full_name,children:new Set()};
   existing.children.add(child.full_name);
   groups.set(url,existing);
   break;
  }
 }
 if(!groups.size)return '';
 const service=kind==='daeri'?'대리운전':'자동차탁송';
 return '<section id="reviewed-province-municipal-discovery-20261129"><h2>'+esc(r.full_name+' 시·군·구별 '+service+' 상세 예약 안내')+'</h2><p>지역별 이용 조건을 확인한 읍·면·동 안내가 연결된 시·군·구를 선택하세요. 실제 차량 소재지와 예약 조건을 확인하는 안내이며 기사 상주나 완료 운행 실적을 의미하지 않습니다.</p><ul>'+[...groups].sort((a,b)=>a[1].name.localeCompare(b[1].name,'ko')).map(([url,entry])=>'<li><a href="'+esc(url)+'">'+esc(entry.name+' '+service)+'</a> — '+esc([...entry.children].sort().map(n=>n.slice(entry.name.length+1)).join(' · '))+'</li>').join('')+'</ul></section>';
}
const routeRecoveryRegionGuides=new Map([["전라남도 담양군","/route-taksong/courses/yeongsan/","영산강길종주탁송","담양댐에서 라이딩을 시작하는 경우 차량 주차 위치와 하구둑 쪽 차량 인계 장소를 각각 정합니다."],["전라남도 목포시","/route-taksong/courses/yeongsan/","영산강길종주탁송","영산강 하구둑 인근에서 차량을 받을 경우 실제 자동차 진입·정차 장소를 확인합니다."],["전북특별자치도 임실군","/route-taksong/courses/seomjin/","섬진강길종주탁송","섬진강생활체육공원 출발 차량의 주차 위치와 배알도 쪽 인계 시간을 협의합니다."],["전라남도 광양시","/route-taksong/courses/seomjin/","섬진강길종주탁송","배알도수변공원 부근의 실제 차량 인계 장소와 반대 방향 이동 여부를 구분합니다."],["강원특별자치도 강릉시","/route-taksong/courses/eastcoast/","동해안자전거길종주탁송","경포대에서 종주를 시작하거나 마칠 때 자동차를 세운 장소와 최종 인계 장소를 구분합니다.","eastcoast-gyeongpo"],["강원특별자치도 고성군","/route-taksong/courses/eastcoast/","동해안자전거길종주탁송","통일전망대 방면은 출입 절차와 차량이 실제 진입할 수 있는 인계 지점을 먼저 확인합니다.","eastcoast-tongil"],["경상북도 울진군","/route-taksong/courses/eastcoast/","동해안자전거길종주탁송","은어다리 인근에서 자동차를 인수할 때 자전거길 진입점과 자동차 주차 장소를 구분합니다.","eastcoast-uljin"],["경상북도 영덕군","/route-taksong/courses/eastcoast/","동해안자전거길종주탁송","해맞이공원 인근 차량 인계 시 주차 위치와 기사 접근 및 복귀 조건을 확인합니다.","eastcoast-yeongdeok"],["강원특별자치도 양양군","/설악산탁송/","설악산종주탁송","오색·한계령 출발 산행은 차량을 남길 주차장과 소공원 등 하산 후 받을 장소를 구분합니다."],["강원특별자치도 속초시","/설악산탁송/","설악산종주탁송","소공원 하산 후 차량을 받는 경우 실제 인계 가능한 주차장과 하산 예상 시각을 협의합니다."],["강원특별자치도 인제군","/설악산탁송/","설악산종주탁송","백담사·남교리 방면 산행은 탐방 출발점과 실제 자동차 인수 장소를 별도로 확인합니다."],["전라남도 구례군","/지리산탁송/","지리산종주탁송","성삼재·화엄사 방면 출발 시 차량 주차 위치와 하산지 인계 계획을 알려주세요."],["경상남도 산청군","/지리산탁송/","지리산종주탁송","중산리·대원사 방면 하산 시 차량이 실제 도착할 수 있는 인계 장소와 희망 시각을 정합니다."],["경상남도 함양군","/지리산탁송/","지리산종주탁송","백무동 방면 차량회수는 산행 출발지와 자동차 인수 지점을 각각 전달해 주세요."],["경상북도 안동시","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","안동댐에서 상주 상풍교까지의 연결 구간과 부산까지 이어지는 본선을 구분하고 차량 인계일을 정합니다.","nakdong-andong"],["경상북도 상주시","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","상풍교·상주보 부분 종주와 새재에서 낙동강으로 이어타는 일정을 구분합니다.","nakdong-sangpung"],["경상북도 의성군","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","단밀면 낙단보 인증센터에서 상주보 또는 구미보 방향으로 이어타는 경우 실제 자동차 주차 위치와 인계 날짜를 확인합니다."],["경상북도 구미시","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","구미보 인계와 구미 시내 숙소 인계는 서로 다른 장소이므로 주차 위치와 수령인을 지정합니다.","nakdong-gumi"],["경상북도 칠곡군","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","칠곡보 주변 보 양쪽의 실제 자동차 진입로와 다음 라이딩 출발 시각을 확인합니다.","nakdong-chilgok"],["대구광역시 달성군","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","강정고령보와 달성보 중 어느 지점인지 구분하고 디아크 주변 등 실제 인계 장소를 정합니다.","nakdong-gangjeong"],["경상남도 창녕군","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","합천창녕보와 창녕함안보는 서로 다른 지점이므로 실제 주차 위치와 외곽 기사 복귀 조건을 확인합니다.","nakdong-hapcheon"],["경상남도 함안군","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","창녕함안보 주변에서 함안 방향 자동차 인계 위치와 숙박 일정을 협의합니다.","nakdong-haman"],["경상남도 양산시","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","물금에서 종료할지 부산까지 계속 이동할지에 따라 차량을 받을 날짜와 장소를 정합니다.","nakdong-yangsan"],["부산광역시 사하구","/route-taksong/courses/nakdonggang/","낙동강자전거길종주탁송","낙동강하굿둑 종착 인증 지점과 실제 주차장 또는 숙소 인계를 구분합니다.","nakdong-estuary"],["충청북도 영동군","/special/cycling-trail-transport/","백두대간자전거길종주탁송","추풍령의 영동 쪽 차량 소재지와 상주 화북 인계 장소를 확인합니다. 공식 인증코스라는 뜻은 아닙니다.","baekdu-cycling-priority-20261128"],["경상북도 김천시","/special/cycling-trail-transport/","백두대간자전거길종주탁송","추풍령 일대에서 김천 쪽 실제 주차장과 기사 접근 도로를 확인합니다. 산행 코스와 자전거 라이딩은 구분합니다.","baekdu-cycling-priority-20261128"],["충청북도 충주시","/special/national-cycling-tour/","국토종주자전거길종주탁송","탄금대에서 새재를 이어타는 일정과 충주 숙소에서 차량을 받는 일정을 구분합니다.","national-chungju"]].map(x=>[x[0],x]));
// Published center IDs; a center selection does not confirm a parking address.
const nakdongRegionalCenters=new Map([["경상북도 안동시",[[27,"안동댐"]]],["경상북도 상주시",[[21,"상주상풍교"],[28,"상주보"]]],["경상북도 의성군",[[29,"낙단보"]]],["경상북도 구미시",[[30,"구미보"]]],["경상북도 칠곡군",[[31,"칠곡보"]]],["대구광역시 달성군",[[32,"강정고령보"],[33,"달성보"]]],["경상남도 창녕군",[[34,"합천창녕보"],[35,"창녕함안보"]]],["경상남도 함안군",[[35,"창녕함안보"]]],["경상남도 양산시",[[36,"양산물문화관"]]],["부산광역시 사하구",[[37,"낙동강하굿둑"]]]]);
function nakdongRegionalBooking(r){
 const centers=nakdongRegionalCenters.get(r.full_name);
 if(!centers)return '';
 return '<div id="nakdong-regional-booking-20261207"><h3>낙동강자전거길 종주 차량회수 예약 지점 선택</h3><p>자동차가 있는 실제 주차장과 차량을 받을 장소를 각각 지정하세요. 인증센터 선택은 예약 상담을 위한 것이며 주차 가능 또는 배차 확정을 뜻하지 않습니다.</p><ul>'+centers.map(([id,name])=>'<li><strong>'+esc(name)+'</strong> · <a href="/route-taksong/centers/?from=center-'+id+'">차량 인수지로 선택</a> · <a href="/route-taksong/centers/?to=center-'+id+'">차량 인계지로 선택</a></li>').join('')+'</ul><p><a href="/route-taksong/courses/nakdonggang/#nakdong-owner-fares-20261128">낙동강 지정 부분 구간 요금·풀코스 별도 견적</a> · <a href="tel:18114294">전화 예약 1811-4294</a></p></div>';
}
function routeRecoveryRegionalDiscovery(r,kind){
 if(kind!=='taksong'||!r)return '';
 const row=routeRecoveryRegionGuides.get(r.full_name);
 if(!row||!sitemapOwnerByPath[servicePath(r,kind)]||!sitemapOwnerByPath[row[1]])return '';
 return '<section id="route-recovery-regional-discovery-20261128"><h2>'+esc(row[2]+' · '+r.full_name+' 차량 인수·인계')+'</h2><p>'+esc(row[3])+' 산행·라이딩 진행 방향과 자동차 이동 방향은 별도로 정하며, 실제 완료 운행이나 고정요금을 뜻하지 않습니다.</p><p><a href="'+esc(row[1])+'">'+esc(row[2]+' 코스별 차량회수 안내')+'</a>'+(row[4]?' · <a href="'+esc(row[1]+'#'+row[4])+'">'+esc(r.full_name+' 주요 지점별 인수·인계')+'</a>':'')+'</p>'+nakdongRegionalBooking(r)+'</section>';
}
function regionalDualFarePanel(r,kind,evidence){
 const full=esc(r.full_name),from=encodeURIComponent(r.full_name);
 const contact=kind==='taksong'&&r.full_name.includes('제주')?{digits:'18775245',label:'1877-5245'}:{digits:'18114294',label:PHONE};
 const fee=service=>'/fare/?service='+service+'&amp;from='+from;
 const row=evidence[0];
 const sample=row?'<p style="margin:12px 0 0"><strong>확인된 '+(kind==='daeri'?'대리운전':'자동차탁송')+' 과거 운행요금:</strong> <a href="'+esc(row.url)+'">'+esc(row.departure+' → '+row.destination)+'</a> · '+esc(row.date)+' · '+esc(row.fare||'요금 미기록')+' (당시 기록, 현재 견적 아님)</p>':'';
 const card=(service,title,notice,background)=>'<div style="min-width:0;border:1px solid #cbdde8;border-radius:12px;background:#fff;padding:14px"><h3 style="margin:0 0 8px;color:#173c54">'+full+' '+title+'</h3><p style="margin:0 0 10px">'+notice+'</p><a href="'+fee(service)+'" style="display:block;min-height:44px;box-sizing:border-box;text-align:center;padding:10px;background:'+background+';color:white;font-weight:800;border-radius:9px;text-decoration:none">'+title+' 예상요금 조회</a><p style="margin:8px 0 0"><a href="'+servicePath(r,service)+'">'+full+' '+(service==='daeri'?'대리운전':'자동차탁송')+' 상세 안내</a></p></div>';
 return '<section id="regional-dual-fare-20261128" aria-label="'+full+' 대리요금 및 탁송요금 안내" style="border:1px solid #b9d6e4;border-radius:16px;background:#eef6fa;padding:16px;margin:12px 0"><h2 style="margin:0 0 10px">'+full+' 지역 안내·대리요금·탁송요금</h2><p>출발지는 선택한 지역입니다. 실제 차량 주차 위치와 도착 주소를 입력하면 도로거리 기반 예상요금을 조회할 수 있습니다.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px">'+card('daeri','대리요금','고객 동승, 출발 시각, 경유·대기 및 기사 복귀 조건 확인.','#126a60')+card('taksong','탁송요금','차량 단독 이동, 차종, 차량 상태, 키 인계 및 인수·인계 시간 확인.','#14558a')+'</div><p style="margin:12px 0 0"><strong>예약 전 안내사항:</strong> 출발지·도착지·희망시간·차종·연락 가능 번호를 준비하세요. 현재 확정요금과 기사 배정은 상담 후 확인합니다.</p>'+sample+'<p style="margin:12px 0 0"><a href="tel:'+contact.digits+'">전화 '+contact.label+'</a> · <a href="https://open.kakao.com/o/sGV88r7h">카카오 상담</a></p></section>';
}
// Reuse the existing explicit-submit form near the top of the regional service page.
function regionalPrimaryQuoteForm(r,kind){
 const label=seoRegionLabel(r),address=String(r.full_name||r.name).replace(/(?:^|\s)(?:\(직할\)|직할)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
 const jejuFareChoice=kind==='taksong'&&String(r.full_name||'').startsWith('제주특별자치도')?'<aside id="jeju-fare-choice-20261207" aria-label="제주탁송 요금조회 유형 선택" style="padding:12px;background:#eef6fa;border:1px solid #bfd5eb;border-radius:10px;margin:10px 0"><strong>제주도 안에서 이동하나요, 육지와 제주 사이를 이동하나요?</strong><p style="margin:6px 0">섬 안의 차량 이동은 아래 도로거리 요금조회로 확인하세요. 육지와 제주를 오갈 때는 차량 선적비·항만 인계 범위·선박 일정 확인이 별도로 필요합니다.</p><a class="cta" href="/fare/jeju/" style="min-height:48px;display:flex;align-items:center;justify-content:center;text-align:center">육지→제주항 차량탁송·선적비 예상요금</a><p style="margin:8px 0 0">제주→육지 방향과 현재 선적 가능 여부는 <a href="tel:18775245">제주탁송 1877-5245</a>로 상담하세요.</p></aside>':'';
 return jejuFareChoice+'<p style="font-size:14px;margin:10px 0 3px;color:#355370">정확한 도로거리 조회를 위해 출발지는 실제 차량 주차장·도로명주소로 수정하고, 도착지도 구체적으로 입력하세요. 행정구역명만으로는 계산이 부정확하거나 조회되지 않을 수 있습니다.</p><form id="regional-direct-route-quote-20261107" action="/fare/" method="get" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:9px;align-items:end;margin:12px 0;padding:12px;border-radius:11px;background:#fff;border:1px solid #bfd5eb">'+
  '<input type="hidden" name="service" value="'+kind+'"><input type="hidden" name="auto" value="1">'+
  '<label style="font-weight:800;color:#234567">출발지<input name="from" value="'+esc(address)+'" autocomplete="street-address" maxlength="130" required style="display:block;width:100%;box-sizing:border-box;min-height:48px;padding:9px;border:1px solid #9ab6d4;border-radius:8px"></label>'+
  '<label style="font-weight:800;color:#234567">도착지<input name="to" placeholder="도착지 주소 또는 지명 입력" autocomplete="off" maxlength="130" required style="display:block;width:100%;box-sizing:border-box;min-height:48px;padding:9px;border:1px solid #9ab6d4;border-radius:8px"></label>'+
  '<button type="submit" style="min-height:48px;background:#0754a0;color:#fff;border:0;border-radius:8px;font-weight:900;cursor:pointer">'+esc(label)+' 출발 '+(kind==='daeri'?'대리비견적':'탁송비견적')+'</button></form>'+
  '<div id="regional-inline-quote-result-20261130" aria-label="지역 페이지 내 예상요금 조회 결과" hidden></div><p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(address)+'">기존 전체 요금 계산기 열기</a></p><script>(function(){var el=document.getElementById("regional-direct-route-quote-20261107"),out=document.getElementById("regional-inline-quote-result-20261130");if(!el||!out)return;var frame,observer;el.addEventListener("submit",function(){try{sessionStorage.setItem("smart24_explicit_quote_submit",String(Date.now()))}catch(_){return}try{if(!frame){frame=document.createElement("iframe");frame.name="regional-fare-result-20261130";frame.title="도로거리와 예상요금 계산 결과";frame.style.cssText="display:block;width:100%;height:680px;border:1px solid #bfd5eb;border-radius:10px;background:#fff";frame.addEventListener("load",function(){try{if(observer)observer.disconnect();var doc=frame.contentDocument;if(!doc||!doc.documentElement.classList.contains("regional-fare-embed"))return;var main=doc.querySelector("main");if(!main)return;var resize=function(){frame.style.height=Math.max(300,Math.ceil(main.getBoundingClientRect().height)+16)+"px"};resize();if(typeof ResizeObserver==="function"){observer=new ResizeObserver(resize);observer.observe(main)}}catch(_){}});out.appendChild(frame);var mode=document.createElement("input");mode.type="hidden";mode.name="embed";mode.value="regional";el.appendChild(mode)}out.hidden=false;el.target=frame.name}catch(_){el.removeAttribute("target");out.hidden=true}})})();</script>';
}
function regionalDecisionPanel(r,kind,evidence,completedReference=''){
 const label=seoRegionLabel(r),service=kind==='daeri'?'대리운전':'자동차탁송';
 const from=encodeURIComponent(r.full_name),fare='/fare/?service='+kind+'&amp;from='+from;
 const local=childrenByParent.get(r.slug)||[];
 const siblings=r.parent_slug?(childrenByParent.get(r.parent_slug)||[]).filter(x=>x.slug!==r.slug):[];
 // Deduplicate every regional child/sibling list by its official full name, not by repeated keyword variants.
 const related=[...new Map((local.length?local:siblings)
  .filter(x=>x&&x.name&&x.name!=='(직할)'&&x.name!=='직할'&&x.level!=='리')
  .map(x=>[x.full_name||x.name,x])).values()].slice(0,8);
 // Summarize only the deduplicated, publicly eligible sample already selected for this region.
 const distinct=[...evidence].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,6);
 const priced=distinct.filter(x=>(x.origin||x.destinationMatch)&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||''))).map(x=>{
  const raw=String(x.fare??'').trim();
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)\s*(?:원)?$/.test(raw)?Number(raw.replace(/[,원\s]/g,'')):NaN;
 }).filter(n=>Number.isSafeInteger(n)&&n>0);
 const recentDate=distinct.find(x=>(x.origin||x.destinationMatch)&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||'')))?.date;
 const localCount=distinct.filter(x=>x.origin||x.destinationMatch).length;
 const sampleStats=localCount?'<div id="regional-public-ride-sample-20261130" style="border:1px solid #cbdde8;background:#fff;border-radius:10px;padding:12px;margin:10px 0"><p><strong>아래 공개 사례 기준:</strong> 지역 출발·도착 확인 '+localCount+'건'+(recentDate?' · 표시 사례 중 최근 운행일 '+esc(recentDate):'')+'</p>'+(priced.length?'<p>금액 확인 '+priced.length+'건 평균 약 '+Math.round(priced.reduce((a,b)=>a+b,0)/priced.length).toLocaleString('ko-KR')+'원 · 당시 기록 최저 '+Math.min(...priced).toLocaleString('ko-KR')+'원 / 최고 '+Math.max(...priced).toLocaleString('ko-KR')+'원</p>':'')+'<p><small>표시된 사례의 요약이며 전체 지역 운행 통계 또는 현재 견적이 아닙니다. 거리 원자료가 확인되지 않으면 평균거리도 산출하지 않습니다.</small></p></div>':'';

 const tripItems=distinct.length?'<div style="overflow-x:auto"><table><caption>실제 운행 구간·운행일·당시 요금</caption><thead><tr><th scope="col">구간</th><th scope="col">운행일</th><th scope="col">당시 요금</th><th scope="col">이 지역과의 관계</th></tr></thead><tbody>'+distinct.map(x=>'<tr><td><a href="'+esc(x.url)+'">'+esc(x.departure+' → '+x.destination)+'</a></td><td><time datetime="'+esc(x.date)+'">'+esc(x.date)+'</time></td><td>'+esc(x.fare||'미기록')+'</td><td>'+esc(x.origin&&x.destinationMatch?'출발·도착':x.origin?'출발':x.destinationMatch?'도착':'지역 연결 기록')+(x.url.startsWith('/reviews/verified/')&&sitemapOwnerByPath[x.url]?'<br><a href="'+esc(rideFareUrl({...x,service:kind}))+'">현재 예상요금</a>':'')+'</td></tr>').join('')+'</tbody></table></div>':
  (completedReference||'<p>이 지역에 연결된 공개 운행기록을 찾지 못했습니다.</p>');
 const nationwideSubareaChoices=regionalNationwideSubareaChooser(r,kind);
 // The full, unique mobile selector replaces the old first-eight repeated text links.
 const childLinks=!nationwideSubareaChoices&&related.length?'<nav aria-label="'+esc(label)+' 인근 세부 지역"><strong>가까운 지역 상세 안내</strong><p>'+related.map(x=>'<a href="'+servicePath(x,kind)+'">'+esc(seoRegionLabel(x)+service)+'</a>').join(' · ')+'</p></nav>':'';
 const instructions=kind==='daeri'?'출발 주차 위치·목적지·출발 시각·경유 여부를 알려주세요.':'차량 인수·인계 위치·차종·희망 시각·열쇠 전달 방법을 알려주세요.';
 // A customer can quote a route from every real locality without visiting a
 // separate empty form first. Auto-calculation requires an explicit submit.

 return '<section id="regional-booking-first" aria-label="'+esc(label+' '+service)+' 요금·후기·상담 바로가기" style="border:2px solid #1764a3;border-radius:15px;padding:18px;margin:12px 0 22px;background:#f5faff">'+
  '<h2 style="margin-top:0">'+esc(label+service)+(kind==='taksong'?' 실제 완료 운행·요금·예약':' 지역별 요금·예약 안내')+'</h2>'+
  '<p>'+esc(instructions)+' <strong>현재 요금과 배차 가능 여부는 상담 후 확정</strong>됩니다.</p>'+
  '<nav aria-label="빠른 예약 메뉴" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px">'+
  '<a href="'+fare+'" style="display:flex;align-items:center;justify-content:center;min-height:48px;padding:9px;border-radius:9px;background:#0755a3;color:#fff;font-weight:800;text-decoration:none">출발지 예상요금 조회</a>'+
  '<a href="/reviews/history/?kind='+kind+'&amp;region='+encodeURIComponent(r.slug)+'" style="display:flex;align-items:center;justify-content:center;min-height:48px;padding:9px;border-radius:9px;background:#e6f0fc;color:#123a6c;font-weight:800;text-decoration:none">'+(kind==='taksong'?'실제 탁송기록 보기':'완료 운행기록 참고')+'</a>'+
  '<a href="tel:18114294" style="display:flex;align-items:center;justify-content:center;min-height:48px;padding:9px;border-radius:9px;background:#ffe082;color:#182638;font-weight:800;text-decoration:none">전화 상담 1811-4294</a></nav>'+
  nationwideSubareaChoices+
  '<h3>지역 대표 완료 운행</h3>'+sampleStats+tripItems+
  (distinct.length?'<p style="font-size:.93em">표시된 요금은 당시 운행금액이며 현재 확정 견적이나 상시 배차를 의미하지 않습니다.</p>':'')+
  childLinks+'</section>';
}
// Eight manually reviewed locality search snippets; no new pages or index-policy changes.
const reviewedLocalSearchMeta=new Map([
  ["daeri|경기도 평택시 진위면",{"title":"평택 진위면대리운전 | 단체 행사·차량별 귀가","description":"평택 진위면 단체대리운전. 갈곶리 진위2산단 등 실제 주차 위치·차량별 합류 시각·하차지 및 정산 상담 1811-4294."}],
  ["taksong|경기도 평택시 진위면",{"title":"평택 진위면 자동차탁송 | 중고차 출고·인수","description":"평택 진위면 중고차탁송. 산업단지 또는 매매업체 실제 보관지·출고 승인·차키 및 구매자 인수 일정 상담 1811-4294."}],
  ["daeri|경기도 시흥시 월곶동",{"title":"시흥 월곶동대리운전 | 외곽·심야 귀가","description":"시흥 월곶동 대리운전. 실제 노상 주차 구역·안전한 합류 장소·외곽 하차지 및 기사 복귀 조건 상담 1811-4294."}],
  ["taksong|경기도 시흥시 월곶동",{"title":"시흥 월곶동 자동차탁송 | 야간 차량 회수","description":"시흥 월곶동 야간탁송. 실제 주차 구역·건물번호·차키 전달자·출차 제한과 도착지 진입 시간 상담 1811-4294."}],
  ["daeri|경기도 양평군 양평읍",{"title":"양평읍대리운전 | 양평시장·주말 귀가","description":"양평읍 주말대리운전. 양근리 시장 공영주차장과 타워식 주차장 구분·출차 정산·하차지 및 복귀 상담 1811-4294."}],
  ["taksong|경기도 양평군 양평읍",{"title":"양평읍 화물차탁송 | 차고지·톤급 확인","description":"양평읍 화물차탁송. 실제 차고지·차체 높이·길이·톤급·적재물 및 대형차 진입과 회차 조건 상담 1811-4294."}],
  ["daeri|경기도 연천군 전곡읍",{"title":"연천 전곡읍대리운전 | 골프장·단체 귀가","description":"연천 전곡읍 골프대리운전. 골프장 또는 전곡읍 모임 장소 구분·차량별 종료 시각·하차지·왕복 대기 상담 1811-4294."}],
  ["taksong|경기도 연천군 전곡읍",{"title":"연천 전곡읍 자동차탁송 | 공항·터미널 인계","description":"연천 전곡읍 공항탁송. 전곡리·은대리 등 실제 보관지·이용 공항·항공편 및 차량 수령 일정 상담 1811-4294."}],
  ["daeri|경기도 용인시 처인구 양지읍",{"title":"용인 양지읍대리운전 | 주차장·출차 예약","description":"용인 처인구 양지읍 대리운전. 실제 차량 주소·건물 출입 허용 여부·합류 장소·경유 및 기사 복귀 상담 1811-4294."}],
  ["taksong|경기도 용인시 처인구 양지읍",{"title":"용인 양지읍 자동차탁송 | 정비 완료·출고","description":"용인 처인구 양지읍 서비스센터탁송. 실제 정비업체 주소·출고 승인·주행 상태·차키 전달 및 수령 일정 상담 1811-4294."}],
  ["daeri|경기도 가평군 북면",{"title":"가평 북면대리운전 | 기업 출장·외곽 귀가","description":"가평 북면 기업대리운전. 도대리·적목리 등 실제 차량 위치·업무 종료 시각·외곽 기사 접근과 정산 상담 1811-4294."}],
  ["taksong|경기도 가평군 북면",{"title":"가평 북면 자동차탁송 | 기업 렌터카 회수","description":"가평 북면 렌터카탁송. 도대리·적목리 등 실제 보관지·이동 승인·반납 기한 및 외곽 기사 복귀 상담 1811-4294."}],
  ["daeri|경기도 김포시 대곶면",{"title":"김포 대곶면대리운전 | 예약 변경·합류","description":"김포 대곶면 대리운전. 율생리 등 변경된 차량 주소·출발 시각·고객 합류 지점 및 경유 재견적 상담 1811-4294."}],
  ["taksong|경기도 김포시 대곶면",{"title":"김포 대곶면 자동차탁송 | 차량 인수·견적","description":"김포 대곶면 자동차탁송. 율생리 공영주차장 또는 실제 차고지·운행 상태·인수 시각과 비용 조건 상담 1811-4294."}],
  ["daeri|경기도 과천시 갈현동",{"title":"과천 갈현동대리운전 | 법인카드·업무 귀가","description":"과천 갈현동 법인카드 대리운전. 찬우물 주차시설 등 실제 차량 위치·회사 승인·경유지 및 결제 증빙 상담 1811-4294."}],
  ["taksong|경기도 과천시 갈현동",{"title":"과천 갈현동 자동차탁송 | 개인 중고차 인계","description":"과천 갈현동 중고차탁송. 판매자 실제 차량 위치·소유자 이동 승인·주행 상태·구매자 수령 주소 상담 1811-4294."}],
  ["daeri|경기도 고양시 덕양구 향동동",{"title":"고양 향동동대리운전 | 법인카드·업무 정산","description":"고양 덕양구 향동동 법인카드 대리운전. 실제 주차 위치·업무 종료·회사 카드 승인 및 영수증 상담 1811-4294."}],
  ["taksong|경기도 고양시 덕양구 향동동",{"title":"고양 향동동 자동차탁송 | 렌터카 반납","description":"고양 덕양구 향동동 렌터카탁송. 실제 보관지·계약상 반납 장소·업체 승인·검수 가능 시간 상담 1811-4294."}],
  ["daeri|부산광역시 동래구 복천동",{"title":"부산 복천동대리운전 | 골프 단체·귀가","description":"부산 동래구 복천동 골프대리운전. 실제 골프장 또는 모임 주차 위치·라운드 종료·차량별 귀가 방향 상담 1811-4294."}],
  ["taksong|부산광역시 동래구 복천동",{"title":"부산 복천동 자동차탁송 | 공항·항공편 일정","description":"부산 동래구 복천동 공항탁송. 실제 차량 보관지·공항 인계 구역·항공편 시간과 수령 담당자 상담 1811-4294."}],
  ["daeri|부산광역시 사상구 삼락동",{"title":"부산 삼락동대리운전 | 야간·장거리 귀가","description":"부산 사상구 삼락동 장거리대리운전. 삼락재첩거리 등 실제 차량 위치·경유 순서·새벽 기사 복귀 상담 1811-4294."}],
  ["taksong|부산광역시 사상구 삼락동",{"title":"부산 삼락동 자동차탁송 | 검사소 예약·인계","description":"부산 사상구 삼락동 검사소탁송. 실제 보관지·검사기관 주소·예약 시각·접수 서류와 차량 회수 상담 1811-4294."}],
  ["daeri|대구광역시 동구 불로동",{"title":"대구 불로동대리운전 | 전통시장·예상요금","description":"대구 동구 불로동 대리운전. 불로전통시장 등 실제 주차시설·합류 장소·목적지·경유 및 예상요금 상담 1811-4294."}],
  ["taksong|대구광역시 동구 불로동",{"title":"대구 불로동 자동차탁송 | 주말 출고·인계","description":"대구 동구 불로동 주말탁송. 실제 차량 주소·업체 휴일 영업·반출 승인·차키 인계와 수령 일정 상담 1811-4294."}],
  ["daeri|서울특별시 광진구 구의동",{"title":"광진 구의동대리운전 | 장거리·공영주차장","description":"서울 광진구 구의동 장거리대리운전. 구의1동·3동 등 실제 주차 위치와 경유지·통행료·기사 복귀 상담 1811-4294."}],
  ["taksong|서울특별시 광진구 구의동",{"title":"광진 구의동 자동차탁송 | 정비센터 입고","description":"서울 광진구 구의동 서비스센터탁송. 실제 차량 보관 주소·차키 전달·정비 예약번호 및 주행 가능 여부 상담 1811-4294."}],
  ["daeri|서울특별시 중랑구 묵동",{"title":"중랑 묵동대리운전 | 화랑대역·외곽 귀가","description":"서울 중랑구 묵동 대리운전. 화랑대역 주변 실제 주차 위치·출차 정산·외곽 하차 주소와 기사 복귀 상담 1811-4294."}],
  ["taksong|서울특별시 중랑구 묵동",{"title":"중랑 묵동 자동차탁송 | 야간 차량 회수","description":"서울 중랑구 묵동 야간탁송. 실제 차량 보관 주소·출차 가능 시각·열쇠 보관자와 도착지 출입 조건 상담 1811-4294."}],
  ["daeri|부산광역시 금정구 금사동",{"title":"부산 금사동대리운전 | 주말 모임·귀가 예약","description":"부산 금정구 금사동 주말대리운전. 실제 주차시설·모임 종료 시각·동승 인원·경유지와 출차 정산 상담 1811-4294."}],
  ["taksong|부산광역시 금정구 금사동",{"title":"부산 금사동 화물차탁송 | 차고지·차량 제원","description":"부산 금정구 금사동 화물차탁송. 실제 차고지·높이·길이·톤급·적재물 및 대형차 회차 공간 상담 1811-4294."}],
  ["daeri|부산광역시 동래구 명장동",{"title":"부산 명장동대리운전 | 공영주차장·귀가 예약","description":"부산 동래구 명장동 대리운전. 실제 주차 구역·출차 방법·고객 합류 지점과 목적지 및 경유 상담 1811-4294."}],
  ["taksong|부산광역시 동래구 명장동",{"title":"부산 명장동 자동차탁송 | 공항·항만 인계","description":"부산 동래구 명장동 공항·항만탁송. 실제 보관지·터미널 인계 구역·출입 허가 및 수령 일정 상담 1811-4294."}],
  ["daeri|경기도 과천시 별양동",{"title":"과천 별양동대리운전 | 단체 행사·귀가 예약","description":"과천 별양동 단체대리운전. 차량별 실제 주차시설·기계식 주차장 출차 절차·행사 종료 및 귀가 주소 상담 1811-4294."}],
  ["taksong|경기도 과천시 별양동",{"title":"과천 별양동 화물차탁송 | 제원·진입 제한","description":"과천 별양동 화물차탁송. 실제 차고지·차량 높이·길이·톤급·주차시설 허용 규격 및 적재물 상담 1811-4294."}],
  ["daeri|경기도 파주시 파주읍",{"title":"파주읍대리운전 | 일일기사·왕복 일정","description":"파주 파주읍 일일기사 대리운전. 봉암리·파주리 등 실제 출발지·방문 순서·대기와 복귀 일정 상담 1811-4294."}],
  ["taksong|경기도 파주시 파주읍",{"title":"파주읍 자동차탁송 | 사고대차 반납 승인","description":"파주 파주읍 사고대차탁송. 실제 차량 보관지·렌터카 업체 반납 승인·외관 확인과 차키 인계 상담 1811-4294."}],
  ["daeri|경기도 남양주시 퇴계원읍",{"title":"남양주 퇴계원읍대리운전 | 장거리·경유 예약","description":"남양주 퇴계원읍 장거리대리운전. 실제 공영주차장·하차 주소·경유 순서·휴식 및 기사 복귀 상담 1811-4294."}],
  ["taksong|경기도 남양주시 퇴계원읍",{"title":"남양주 퇴계원읍 자동차탁송 | 정비센터 접수","description":"남양주 퇴계원읍 서비스센터탁송. 차량 보관 장소·출차 승인·정비 예약 시각·열쇠 전달 및 주행 상태 상담 1811-4294."}],
  ["daeri|경기도 포천시 일동면",{"title":"포천 일동면대리운전 | 심야·새벽 귀가","description":"포천 일동면 심야대리운전. 기산리 일동장터 등 실제 주차 위치·야간 출차와 기사 접근·복귀 조건 상담 1811-4294."}],
  ["taksong|경기도 포천시 일동면",{"title":"포천 일동면 자동차탁송 | 법인차량 이동","description":"포천 일동면 법인차량탁송. 실제 차량 보관지·출고 권한·차키 담당자 및 수령 부서별 인계 일정 상담 1811-4294."}],
  ["daeri|경기도 오산시 수청동",{"title":"오산 수청동대리운전 | 오산대역·외곽 귀가","description":"오산 수청동 대리운전. 오산대역 환승주차장 등 실제 차량 위치·출차 준비 시각·외곽 목적지 및 기사 복귀 상담 1811-4294."}],
  ["taksong|경기도 오산시 수청동",{"title":"오산 수청동 자동차탁송 | 주차 위치·예약 변경","description":"오산 수청동 자동차탁송. 오산대역 등 변경된 주차 주소·차키 전달자·차량 인수 시각과 재견적 상담 1811-4294."}],
  ["daeri|경기도 구리시 교문동",{"title":"구리 교문동대리운전 | 숙박·모임 후 귀가","description":"구리 교문동 대리운전. 숙소 정문과 실제 주차 위치 구분·체크아웃·짐 적재 대기와 귀가 주소 상담 1811-4294."}],
  ["taksong|경기도 구리시 교문동",{"title":"구리 교문동 자동차탁송 | 중고차 출고·인계","description":"구리 교문동 중고차탁송. 실제 보관 장소·차량 인도 권한·출고 승인 및 구매자 인수 시간 상담 1811-4294."}],
  ["daeri|경기도 안성시 가사동",{"title":"안성 가사동대리운전 | 종합터미널·귀가 예약","description":"안성 가사동 대리운전. 안성종합터미널 등 실제 주차 구역·버스 도착과 탑승 가능 시각·목적지 상담 1811-4294."}],
  ["taksong|경기도 안성시 가사동",{"title":"안성 가사동 자동차탁송 | 주말 차량 회수","description":"안성 가사동 주말탁송. 터미널 등 실제 보관 주소·휴일 출차 가능 시각·차키 권한 및 수령 일정 상담 1811-4294."}],
  ["daeri|경기도 양주시 고암동",{"title":"양주 고암동대리운전 | 공영주차장·귀가 요금","description":"양주 고암동 대리운전. 엄상마을 등 실제 주차시설·기사 합류 지점·경유 및 대기 조건과 예상요금 상담 1811-4294."}],
  ["taksong|경기도 양주시 고암동",{"title":"양주 고암동 자동차탁송 | 장거리 차량 인계","description":"양주 고암동 장거리탁송. 실제 주차 주소·주행 가능 상태·차키 보관자·도착지 인계 일정과 통행료 상담 1811-4294."}],
  ["daeri|경기도 의왕시 고천동",{"title":"의왕 고천동대리운전 | 법인 회식·차량별 정산","description":"의왕 고천동 법인대리운전. 실제 주차시설·직원별 합류 시각·최종 하차지·회사 카드 승인 및 증빙 상담 1811-4294."}],
  ["taksong|경기도 의왕시 고천동",{"title":"의왕 고천동 자동차탁송 | 렌터카 반납 예약","description":"의왕 고천동 렌터카탁송. 실제 보관 장소·업체 회수 승인·계약상 반납 기한과 수령 담당자 일정 상담 1811-4294."}],
  ["taksong|서울특별시 중랑구 면목동",{"title":"중랑 면목동 자동차탁송 | 개인 중고차 인수","description":"서울 중랑구 면목동 중고차탁송. 판매자 차량 보관 주소·이동 동의·차키 전달 권한 및 구매자 수령 일정 상담 1811-4294."}],
  ["taksong|대구광역시 달성군 하빈면",{"title":"달성 하빈면 자동차탁송 | 법인 렌터카 반납","description":"대구 달성군 하빈면 렌터카탁송. 실제 보관 리·회사 이동 승인·반납 담당자와 외곽 차고지 진입 조건 상담 1811-4294."}],
  ["taksong|인천광역시 남동구 남촌동",{"title":"인천 남촌동 자동차탁송 | 남동공단·장거리","description":"인천 남동구 남촌동 장거리탁송. 업무시설 차고지 등 실제 보관 주소·반출 권한·목적지 인계 시각 상담 1811-4294."}],
  ["taksong|광주광역시 서구 광천동",{"title":"광주 광천동 자동차탁송 | 인수 장소 변경","description":"광주 서구 광천동 자동차탁송. 변경된 보관 주소·주차층·차키 전달자와 목적지 수령 시각 및 재견적 상담 1811-4294."}],
  ["taksong|서울특별시 강북구 우이동",{"title":"강북 우이동 자동차탁송 | 기업차량·정기 이동","description":"서울 강북구 우이동 기업차량탁송. 교통광장 등 실제 차량 위치·차량별 출고 승인·도착지 인수 일정 상담 1811-4294."}],
  ["taksong|경기도 군포시 금정동",{"title":"군포 금정동 자동차탁송 | 차량 회송·인수","description":"군포 금정동 자동차탁송. 산본로데오 등 실제 주차 시설·이동 승인·차키 담당자 및 수령 일정 상담 1811-4294."}],
  ["daeri|경기도 의왕시 삼동",{"title":"의왕 삼동대리운전 | 왕송호수·의왕역 출발","description":"의왕 삼동 대리운전. 왕송호수공원과 의왕역 실제 주차 위치 구분·합류 시각·하차지 및 예상요금 상담 1811-4294."}],
  ["taksong|경기도 의왕시 삼동",{"title":"의왕 삼동 자동차탁송 | 주말 출고·차량 회수","description":"의왕 삼동 주말탁송. 차량 보관 주소·휴일 반출 가능 시간·차키 인계 권한과 수령 담당자 일정 상담 1811-4294."}],
  ["daeri|경기도 광명시 하안동",{"title":"광명 하안동대리운전 | 법인 회식·귀가 예약","description":"광명 하안동 법인대리운전. 회식 장소와 직원별 차량 위치·하차지·회사 정산 및 영수증 조건 상담 1811-4294."}],
  ["taksong|경기도 광명시 하안동",{"title":"광명 하안동 자동차탁송 | 렌터카 반납·인계","description":"광명 하안동 렌터카탁송. 실제 보관 장소·계약상 반납지·이동 승인·검수 가능 시간 및 키 인계 상담 1811-4294."}],
  ["daeri|경기도 군포시 당정동",{"title":"군포 당정동대리운전 | 골프장·일일기사","description":"군포 당정동 골프대리운전. 출발·귀가 방향과 실제 차량 위치·편도 귀가·왕복 대기 비용 조건 상담 1811-4294."}],
  ["taksong|경기도 군포시 당정동",{"title":"군포 당정동 자동차탁송 | 서비스센터 예약","description":"군포 당정동 서비스센터탁송. 차량 보관 주소·정비 예약 시각·정상 주행 여부와 차키 인계 상담 1811-4294."}],
  ["daeri|경기도 김포시 북변동",{"title":"김포 북변동대리운전 | 장거리·경유 예약","description":"김포 북변동 장거리대리운전. 실제 공영주차장 위치·동승자 하차 순서·휴식·통행료와 기사 복귀 상담 1811-4294."}],
  ["taksong|경기도 김포시 북변동",{"title":"김포 북변동 자동차탁송 | 출고·견적 비교","description":"김포 북변동 자동차탁송. 실제 차량 위치·출고 승인·외관 확인 및 통행료·주차비 포함 조건 상담 1811-4294."}],
  ["daeri|경기도 시흥시 대야동",{"title":"시흥 대야동대리운전 | 심야·새벽 출차","description":"시흥 대야동 심야대리운전. 대야상업1·2 등 실제 주차 위치·출차 가능 시각·목적지와 기사 복귀 상담 1811-4294."}],
  ["taksong|경기도 시흥시 대야동",{"title":"시흥 대야동 자동차탁송 | 법인차량 정기 이동","description":"시흥 대야동 법인차량탁송. 차량별 주차 주소·반출 승인 부서·수령 일정과 회사 비용 증빙 상담 1811-4294."}],
  ["daeri|서울특별시 강동구 암사동",{"title":"강동 암사동대리운전 | 법인 회식·직원별 귀가","description":"서울 강동구 암사동 법인대리운전. 암사1동 등 실제 주차 위치·직원별 하차지·회식 종료 시각 및 정산 상담 1811-4294."}],
  ["taksong|서울특별시 강동구 암사동",{"title":"강동 암사동 자동차탁송 | 렌터카 반납·검수","description":"서울 강동구 암사동 렌터카탁송. 계약상 반납 주소·업체 이동 승인·검수 담당자 및 반납 시한 상담 1811-4294."}],
  ["daeri|서울특별시 강서구 방화동",{"title":"강서 방화동대리운전 | 골프장 편도·일일기사","description":"서울 강서구 방화동 골프대리운전. 실제 골프장 또는 역 주변 차량 위치·라운드 종료·왕복 대기 상담 1811-4294."}],
  ["taksong|서울특별시 강서구 방화동",{"title":"강서 방화동 자동차탁송 | 정비 입고·출고 예약","description":"서울 강서구 방화동 서비스센터탁송. 개화산역 등 실제 보관 주소·센터 접수 위치·주행 가능 여부 및 인계 상담 1811-4294."}],
  ["daeri|서울특별시 강북구 번동",{"title":"강북 번동대리운전 | 심야·새벽 귀가 예약","description":"서울 강북구 번동 심야대리운전. 번동햇살주차장 등 실제 주차 구역·출차 시간·기사 합류와 복귀 조건 상담 1811-4294."}],
  ["taksong|서울특별시 강북구 번동",{"title":"강북 번동 자동차탁송 | 법인차량·정기 이동","description":"서울 강북구 번동 법인차량탁송. 부서별 반출 승인·차량 보관지·차키 담당자와 반복 이동 일정 상담 1811-4294."}],
  ["daeri|부산광역시 사하구 감천동",{"title":"부산 감천동대리운전 | 단체 행사·귀가 순서","description":"부산 사하구 감천동 단체대리운전. 감내 등 실제 주차장·행사 종료 시각·차량별 출발 순서와 하차지 상담 1811-4294."}],
  ["taksong|부산광역시 사하구 감천동",{"title":"부산 감천동 자동차탁송 | 차량 상태·인수 예약","description":"부산 사하구 감천동 자동차탁송. 실제 차량 보관 주소·차키 보관자·배터리와 타이어 상태 및 인계 일정 상담 1811-4294."}],
  ["daeri|부산광역시 남구 감만동",{"title":"부산 감만동대리운전 | 주말 모임·귀가 예약","description":"부산 남구 감만동 주말대리운전. 모임 종료 시각·실제 주차 위치·최종 귀가 주소와 경유 조건 상담 1811-4294."}],
  ["taksong|부산광역시 남구 감만동",{"title":"부산 감만동 자동차탁송 | 중고차 매매·출고","description":"부산 남구 감만동 중고차탁송. 매매상사 보관 주소·차량 관리번호·반출 승인 및 매수인 인수 일정 상담 1811-4294."}],
  ["daeri|인천광역시 계양구 효성동",{"title":"인천 효성동대리운전 | 일일기사·왕복 일정","description":"인천 계양구 효성동 일일기사 대리운전. 방문지별 체류 시간·왕복 일정·대기 및 초과 시간 조건 상담 1811-4294."}],
  ["taksong|인천광역시 계양구 효성동",{"title":"인천 효성동 자동차탁송 | 야간·새벽 차량 회수","description":"인천 계양구 효성동 야간탁송. 실제 보관 주소·출차 승인·차키 인계 권한 및 새벽 도착지 출입 조건 상담 1811-4294."}],
  ["daeri|경기도 양주시 남면",{"title":"양주 남면대리운전 | 골프 단체·왕복 예약","description":"양주 남면 골프대리운전. 신산리 등 실제 출발지·골프장 주차 구역·팀별 종료 시각과 왕복 대기 상담 1811-4294."}],
  ["taksong|경기도 양주시 남면",{"title":"양주 남면 자동차탁송 | 공항·터미널 인계","description":"양주 남면 공항탁송. 차량 보관 주소·이용 공항 터미널·항공편 일정 및 수령 가능 시간 상담 1811-4294."}],
  ["daeri|경기도 광주시 곤지암읍",{"title":"경기광주 곤지암읍대리운전 | 외곽 귀가·예약","description":"경기 광주 곤지암읍 외곽대리운전. 숙소·식당 실제 차량 위치·진입로·기사 합류 및 복귀 조건 상담 1811-4294."}],
  ["taksong|경기도 광주시 곤지암읍",{"title":"경기광주 곤지암읍 화물차탁송 | 차고지·톤급","description":"경기 광주 곤지암읍 화물차탁송. 실제 차고지·톤급·차체 높이·적재물 및 대형차 진입 조건 상담 1811-4294."}],
  ["daeri|경기도 이천시 장호원읍",{"title":"이천 장호원읍대리운전 | 주말·시외 귀가","description":"이천 장호원읍 주말대리운전. 오남리·이황리 등 실제 주차 위치·모임 종료 시각·시외 귀가와 경유 상담 1811-4294."}],
  ["taksong|경기도 이천시 장호원읍",{"title":"이천 장호원읍 자동차탁송 | 중고차 상사 출고","description":"이천 장호원읍 중고차탁송. 실제 상사 주소·차량 관리번호·반출 승인·구매자 차량 인수 및 서류 전달 상담 1811-4294."}],
  ["daeri|경기도 여주시 창동",{"title":"여주 창동대리운전 | 예약 변경·주차장 합류","description":"여주 창동 예약대리운전. 창동공영주차장 등 실제 주차 위치·변경된 출발 시각·고객 합류 장소 상담 1811-4294."}],
  ["taksong|경기도 여주시 창동",{"title":"여주 창동 자동차탁송 | 장거리 차량 회수","description":"여주 창동 장거리탁송. 출장·여행 후 차량 보관지·차키 인계·수령 희망 시간과 통행료 조건 상담 1811-4294."}],
  ["daeri|대구광역시 남구 대명동",{"title":"대구 대명동대리운전 | 법인 회식·직원 귀가","description":"대구 남구 대명동 법인대리운전. 직원별 주차 위치·하차 주소·회식 종료 시각 및 회사 정산 상담 1811-4294."}],
  ["taksong|대구광역시 남구 대명동",{"title":"대구 대명동 자동차탁송 | 렌터카 반납·검수","description":"대구 남구 대명동 렌터카탁송. 계약상 반납 장소·담당자 검수 일정·차키 전달 및 연료 상태 확인 1811-4294."}],
  ["daeri|대구광역시 달서구 용산동",{"title":"대구 용산동대리운전 | 골프장 편도·왕복","description":"대구 달서구 용산동 골프대리운전. 실제 차량 위치·라운드 종료 시각·편도 귀가와 왕복 대기 상담 1811-4294."}],
  ["taksong|대구광역시 달서구 용산동",{"title":"대구 용산동 자동차탁송 | 정비센터 입출고","description":"대구 달서구 용산동 서비스센터탁송. 차량 보관 주소·정비 접수 예약·정상 주행 여부 및 출고 일정 상담 1811-4294."}],
  ["daeri|인천광역시 강화군 선원면",{"title":"강화 선원면대리운전 | 프리미엄·외곽 예약","description":"강화 선원면 프리미엄대리운전. 창리 등 실제 출발지·희망 기사 조건·장거리 귀가 및 복귀 여건 상담 1811-4294."}],
  ["taksong|인천광역시 강화군 선원면",{"title":"강화 선원면 자동차탁송 | 사고대차 반납","description":"강화 선원면 사고대차탁송. 보관 차량 주소·대차 업체 이동 승인·반납 장소 및 검수 일정 상담 1811-4294."}],
  ["daeri|광주광역시 광산구 송정동",{"title":"광주 송정동대리운전 | 시장 주변·외곽 귀가","description":"광주 광산구 송정동 대리운전. 송정매일시장 등 방문 장소와 주차 위치 구분·외곽 목적지 및 기사 복귀 상담 1811-4294."}],
  ["taksong|광주광역시 광산구 송정동",{"title":"광주 송정동 화물차탁송 | 톤급·특장차 상담","description":"광주 광산구 송정동 화물차탁송. 실제 차고지·차체 높이·톤급·적재물 및 진입 도로 조건 상담 1811-4294."}],
  ["daeri|대전광역시 유성구 전민동",{"title":"대전 전민동대리운전 | 모임 귀가·예약 변경","description":"대전 유성구 전민동 예약대리운전. 모임 장소 변경 시 실제 주차 위치·탑승 장소·새 출발 시각 상담 1811-4294."}],
  ["taksong|대전광역시 유성구 전민동",{"title":"대전 전민동 자동차탁송 | 출장 차량·장거리","description":"대전 유성구 전민동 장거리탁송. 출장 차량 보관 주소·차키 담당자·목적지 수령 시간과 기사 복귀 상담 1811-4294."}],
  ["daeri|울산광역시 동구 일산동",{"title":"울산 일산동대리운전 | 골프장·왕복 예약","description":"울산 동구 일산동 골프장대리운전. 라운드 종료 시각·차량별 주차 위치·편도 귀가 및 왕복 대기 상담 1811-4294."}],
  ["taksong|울산광역시 동구 일산동",{"title":"울산 일산동 자동차탁송 | 정비센터 입고","description":"울산 동구 일산동 서비스센터탁송. 실제 차량 주소·입고 시각·차키 인계와 수리 후 차량 회수 상담 1811-4294."}],
  ["daeri|경기도 남양주시 와부읍",{"title":"남양주 와부읍대리운전 | 출발지·예상요금","description":"남양주 와부읍 대리운전. 와부 제3공영 등 실제 차량 위치·경유·대기 및 외곽 기사 이동 조건 상담 1811-4294."}],
  ["taksong|경기도 남양주시 와부읍",{"title":"남양주 와부읍 자동차탁송 | 경매차량 인수","description":"남양주 와부읍 경매차량탁송. 실제 경매장 또는 보관지 주소·반출증·출고 담당자 및 인수 일정 상담 1811-4294."}],
  ["daeri|경기도 포천시 신북면",{"title":"포천 신북면대리운전 | 단체 행사·귀가 예약","description":"포천 신북면 단체대리운전. 기지리 등 실제 행사장 주차 위치·차량별 하차 주소·외곽 기사 이동 상담 1811-4294."}],
  ["taksong|경기도 포천시 신북면",{"title":"포천 신북면 자동차탁송 | 주행 상태·인계","description":"포천 신북면 자동차탁송. 실제 보관지·시동과 타이어 상태·출차 승인 및 로드탁송 가능 여부 상담 1811-4294."}],
  ["daeri|서울특별시 금천구 시흥동",{"title":"금천 시흥동대리운전 | 장거리·경유 예약","description":"서울 금천구 시흥동 장거리대리운전. 실제 주차 위치·최종 하차지·경유 순서와 기사 복귀 조건 상담 1811-4294."}],
  ["taksong|서울특별시 금천구 시흥동",{"title":"금천 시흥동 자동차탁송 | 사고대차 회수·반납","description":"서울 금천구 시흥동 사고대차탁송. 차량 보관 주소·반납 담당자·운행 승인과 계약 종료 시각 상담 1811-4294."}],
  ["daeri|서울특별시 강서구 가양동",{"title":"강서 가양동대리운전 | 단체 행사·귀가 예약","description":"서울 강서구 가양동 단체대리운전. 행사장과 차량별 주차 위치·종료 시각·목적지 및 정산 상담 1811-4294."}],
  ["taksong|서울특별시 강서구 가양동",{"title":"강서 가양동 화물차탁송 | 차고지·차량 제원","description":"서울 강서구 가양동 화물차탁송. 실제 차고지·차량 높이·길이·톤급과 면허 및 도착지 진입 조건 상담 1811-4294."}],
  ["daeri|부산광역시 사상구 괘법동",{"title":"부산 괘법동대리운전 | 골프 일정·차량별 귀가","description":"부산 사상구 괘법동 골프대리운전. 골프장과 별도 모임 장소 구분·차량별 출발 시간·왕복 대기 상담 1811-4294."}],
  ["taksong|부산광역시 사상구 괘법동",{"title":"부산 괘법동 자동차탁송 | 정비센터 출고·인계","description":"부산 사상구 괘법동 서비스센터탁송. 실제 정비소 주소·출고 승인·주행 가능 여부와 차량 수령 일정 상담 1811-4294."}],
  ["daeri|경기도 안양시 동안구 관양동",{"title":"안양 관양동대리운전 | 심야·주차장 출차","description":"안양 동안구 관양동 심야대리운전. 평촌지하 등 실제 주차시설·출차 가능 시간과 기사 합류 위치 상담 1811-4294."}],
  ["taksong|경기도 안양시 동안구 관양동",{"title":"안양 관양동 자동차탁송 | 정비 예약·입고","description":"안양 동안구 관양동 서비스센터탁송. 차량 보관 장소·차키 전달 방법·입고 예약 및 정상 주행 여부 상담 1811-4294."}],
  ["daeri|경기도 의정부시 민락동",{"title":"의정부 민락동대리운전 | 프리미엄 기사 상담","description":"의정부 민락동 프리미엄대리운전. 민락2지구 등 실제 주차 위치·기사 선호 조건·경유와 대기 비용 상담 1811-4294."}],
  ["taksong|경기도 의정부시 민락동",{"title":"의정부 민락동 자동차탁송 | 중고차 거래·인도","description":"의정부 민락동 중고차탁송. 매도인 차량 보관지·반출 승인·외관 확인과 매수인 차량 수령 시간 상담 1811-4294."}],
  ["taksong|인천광역시 계양구 귤현동",{"title":"인천 귤현동 자동차탁송 | 화물차·차고지 예약","description":"인천 계양구 귤현동 화물차탁송. 톤급·차체 높이·면허·적재물과 차고지 진입 조건 및 인계 일정 상담 1811-4294."}],
  ["daeri|인천광역시 계양구 귤현동",{"title":"인천 귤현동대리운전 | 골프장 귀가·예약","description":"인천 계양구 귤현동 골프대리운전. 차량별 실제 주차 위치·라운드 종료 시간·하차지 및 왕복 대기 상담 1811-4294."}],
  ["taksong|경기도 고양시 일산동구 마두동",{"title":"일산 마두동 자동차탁송 | 중고차 인수·인계","description":"고양 일산동구 마두동 중고차탁송. 매도인 차량 보관 주소·차키 전달 승인·매수인 수령 시간 상담 1811-4294."}],
  ["daeri|경기도 고양시 일산동구 마두동",{"title":"일산 마두동대리운전 | 법인 회식·요금 상담","description":"고양 일산동구 마두동 법인대리운전. 회식 종료 시각·직원별 주차 위치·순차 배차와 결제 증빙 상담 1811-4294."}],
  ["taksong|경기도 용인시 기흥구 상갈동",{"title":"용인 상갈동 자동차탁송 | 서비스센터 입출고","description":"용인 기흥구 상갈동 서비스센터탁송. 실제 정비소 주소·입고 예약·주행 가능 상태·수리 후 출고 시간 상담 1811-4294."}],
  ["daeri|경기도 용인시 기흥구 상갈동",{"title":"용인 상갈동대리운전 | 일일기사·왕복 예약","description":"용인 기흥구 상갈동 일일기사 대리운전. 방문지별 체류·왕복 일정·기사 대기와 식대·통행료 조건 상담 1811-4294."}],
  ["taksong|경기도 의왕시 청계동",{"title":"의왕 청계동 자동차탁송 | 야간·새벽 예약","description":"의왕 청계동 야간탁송. 차량 보관 주소·차단기 출입 승인·차키 인계 담당자와 새벽 수령 시간 상담 1811-4294."}],
  ["daeri|경기도 의왕시 청계동",{"title":"의왕 청계동대리운전 | 24시·심야 예약 상담","description":"의왕 청계동 24시대리운전 상담. 실제 주차 위치·출차 가능 시간·목적지 및 심야 기사 접근·복귀 조건 확인 1811-4294."}],
  ["taksong|경기도 군포시 부곡동",{"title":"군포 부곡동 자동차탁송 | 공항·터미널 예약","description":"군포 부곡동 공항탁송. 실제 차량 위치·이용 공항과 터미널·항공편 일정 및 수령 담당자 상담 1811-4294."}],
  ["daeri|경기도 군포시 부곡동",{"title":"군포 부곡동대리운전 | 출발 위치·요금 예약","description":"군포 부곡동 대리운전. 동명 지역 혼동 방지를 위한 상세 주소·합류 위치·목적지·대기 및 예상요금 상담 1811-4294."}],
  ["daeri|서울특별시 강북구 우이동",{"title":"강북 우이동대리운전 | 출퇴근·업무차량 예약","description":"서울 강북구 우이동 출퇴근대리운전. 업무차량 주차 위치·사용 승인·희망 도착 시각과 편도 예상요금 상담 1811-4294.","daytimeContext":"회사 차량은 운전 권한과 이용 승인부터 확인하고, 교통광장 주차시설 또는 사내 주차장 등 실제 차량 소재지에서 출발할 시간을 정하세요."}],
  ["daeri|경기도 군포시 금정동",{"title":"군포 금정동대리운전 | 낮 출장·퇴근 예약","description":"군포 금정동 낮대리운전·퇴근대리운전. 출장지와 차량 보관 위치·합류 시간·회사 정산 조건 상담 1811-4294.","daytimeContext":"출장을 마친 업무 장소와 차량 보관 장소가 다르면 합류 지점을 먼저 정하세요. 편도 귀가와 출장 중 대기 일정은 각각 견적을 받는 편이 좋습니다."}],
  ["daeri|서울특별시 중랑구 면목동",{"title":"중랑 면목동대리운전 | 업무 귀가·출퇴근 예약","description":"서울 중랑구 면목동 출퇴근대리운전. 주차 위치·업무 종료 시각·법인카드 승인 및 현재 예상요금 상담 1811-4294.","daytimeContext":"업무 귀가용 법인카드 이용 시 결제 승인을 먼저 확인하고, 고객 대기 장소와 차량 주차 장소가 다르면 기사 합류 위치를 따로 알려주세요."}],
  ["daeri|대구광역시 달성군 하빈면",{"title":"달성 하빈면대리운전 | 낮 장거리·출장 귀가","description":"대구 달성군 하빈면 낮 장거리대리운전. 실제 리·도로명주소, 출장 종료 시각과 기사 접근·복귀 조건 상담 1811-4294.","daytimeContext":"현내리와 하산리 등 면 안의 서로 다른 출발지를 구분하여 도로명주소를 전달하세요. 낮 출장 후 시외 귀가는 희망 출발 시각과 기사 복귀 조건을 함께 확인합니다."}],
  ["daeri|인천광역시 남동구 남촌동",{"title":"인천 남촌동대리운전 | 출퇴근·낮 업무 예약","description":"인천 남동구 남촌동 출퇴근대리운전·낮대리운전. 업무시설 출입구와 차량 주차 구역·합류 시각 상담 1811-4294.","daytimeContext":"회사 출입구와 차량 보관 구역이 다른 경우 실제 주차 구역에서 기사와 만날 방법을 정하세요. 반복 출퇴근 요청은 요일별 희망 시간부터 협의합니다."}],
  ["daeri|광주광역시 서구 광천동",{"title":"광주 광천동대리운전 | 임직원 출퇴근·낮 예약","description":"광주 서구 광천동 출퇴근대리운전. 임직원별 출발 시각·차량 위치·정산 및 현재 예상요금 상담 1811-4294.","daytimeContext":"여러 임직원 차량을 요청하는 경우 담당자가 차량별 실제 주차 위치와 출발 희망 시각 및 도착지를 따로 정리하세요. 일괄 요청도 배차 확정을 뜻하지 않습니다."}],

  [
    "daeri|경기도 안산시 상록구 부곡동",
    {
      "title": "안산 부곡동 골프장 대리운전 | 차량별 귀가·예약",
      "description": "안산 상록구 부곡동 골프장 대리운전. 라운드 종료 시각·차량별 귀가 목적지·기사 배정 및 대기 상담 1811-4294."
    }
  ],
  [
    "taksong|경기도 안산시 상록구 부곡동",
    {
      "title": "안산 부곡동 화물차탁송 | 톤급·차고지·인계 상담",
      "description": "안산 상록구 부곡동 화물차탁송. 톤급·높이·면허·적재물·차고지 진입 조건과 인계 일정 상담 1811-4294."
    }
  ],
  [
    "daeri|경기도 시흥시 포동",
    {
      "title": "시흥 포동 주말 대리운전 | 모임 귀가·출발 예약",
      "description": "시흥 포동 주말 대리운전. 나눔제16호·15호 등 주차장 명칭과 실제 차량 위치·모임 종료 시각 확인. 상담 1811-4294."
    }
  ],
  [
    "taksong|경기도 시흥시 포동",
    {
      "title": "시흥 포동 차량탁송 | 인수 장소 변경·예약",
      "description": "시흥 포동 차량탁송. 인수 장소 변경 시 새 보관 주소·차키 전달자·목적지 수령 시각과 예상요금 상담 1811-4294."
    }
  ],
  [
    "daeri|경기도 여주시 상동",
    {
      "title": "여주 상동 심야 대리운전 | 주차 위치·귀가 예약",
      "description": "여주 상동 심야 대리운전. 여흥동 공영주차장 등 주차 명칭과 실제 주소·경유지·기사 복귀 조건 확인. 상담 1811-4294."
    }
  ],
  [
    "taksong|경기도 여주시 상동",
    {
      "title": "여주 상동 장거리탁송 | 차량 인수·인계·예상요금",
      "description": "여주 상동 장거리 자동차탁송. 주행 상태·차키 전달 권한·출차 승인·목적지 수령 시각과 요금 상담 1811-4294."
    }
  ],
  [
    "daeri|경기도 하남시 항동",
    {
      "title": "하남 항동 법인카드 대리운전 | 회식 귀가·정산",
      "description": "하남 항동 법인카드 대리운전. 업무 모임 귀가 시각·주차 위치·카드 사용 가능 여부와 영수증 상담 1811-4294."
    }
  ],
  [
    "taksong|경기도 하남시 항동",
    {
      "title": "하남 항동 렌터카탁송 | 반납 승인·검수 일정",
      "description": "하남 항동 렌터카탁송. 계약상 반납 지점·시한·업체 이동 승인·검수 담당자 수령 일정 상담 1811-4294."
    }
  ]
]);
function concisePriorityMetaDescription(keyword,topic,detail,phone){
 // The full source-reviewed booking guidance remains in the page body.
 // Keep search snippets under 170 characters while retaining local intent.
 const prefix=keyword+' · '+topic+'. ';
 const suffix=' 상담 '+phone+'.';
 const limit=Math.max(0,170-prefix.length-suffix.length);
 let summary=String(detail||'').split(/[.!?。]/)[0].trim();
 if(summary.length>limit){
  const part=summary.slice(0,Math.max(0,limit-1));
  const lastSpace=part.lastIndexOf(' ');
  summary=(lastSpace>=Math.floor(part.length*0.65)?part.slice(0,lastSpace):part)
   .replace(/[\s，,·]+$/,'')+'…';
 }
 return prefix+summary+suffix;
}
function boundedRegionalSearchDescription(value){
 // Keep source-specific customer guidance in the page body, not a 240-character search snippet.
 // Only source-empty/non-priority regional snippets use this fallback, preserving hand-reviewed copy.
 const text=String(value||'').replace(/\s+/g,' ').trim(),max=160;
 if(text.length<=max)return text;
 const suffix=' 상담 '+PHONE+'.';
 const budget=max-suffix.length-1;
 let part=text.slice(0,budget);
 const lastSpace=part.lastIndexOf(' ');
 if(lastSpace>Math.floor(budget*0.65))part=part.slice(0,lastSpace);
 return part.replace(/[\s.,，·]+$/,'')+'…'+suffix;
}
// The completed-ride sources are fixed at boot. Cache the exact evidence
// matches by official region and service instead of scanning all archived
// rides on every anonymous crawler request. The small LRU protects 512MB apps
// from caching every 읍/면/동/리 in the national directory.
const regionalRideLookupCache=new Map();
function cachedRegionalRideLookups(r,kind){
 const key=kind+'|'+r.slug;
 if(regionalRideLookupCache.has(key)){
  const cached=regionalRideLookupCache.get(key);
  regionalRideLookupCache.delete(key);
  regionalRideLookupCache.set(key,cached);
  return cached;
 }
 // Preserve original source order and exact deduplication, but stop once
 // the public 20-row display budget is filled instead of scanning every ride.
 const regionalBatchMatches=[];
 for(const x of indexableHistoricalRides){
  if(x.service!==kind||!matchingHistoryRegion(x,r,regions)||x.departure==='지역 비공개'||x.destination==='지역 비공개')continue;
  if(regionalBatchMatches.some(y=>y.date===x.date&&y.departure===x.departure&&y.destination===x.destination&&y.fare===x.fare))continue;
  regionalBatchMatches.push(x);
  if(regionalBatchMatches.length===20)break;
 }
 const matches=publicRides.filter(x=>{
  const raw=String(x.departure||'')+' '+String(x.destination||'');
  const type=String(x.service||x.service_type||x.kind||'').toLowerCase();
  return tripMatchesRegion(x,r)&&(kind==='taksong'
   ?/탁송|taksong/.test(type)||(!type&&/탁\//.test(raw))
   :/대리|daeri/.test(type)||(!type&&!/탁\//.test(raw)));
 });
 const result={regionalBatchMatches,matches};
 if(regionalRideLookupCache.size>=128)
  regionalRideLookupCache.delete(regionalRideLookupCache.keys().next().value);
 regionalRideLookupCache.set(key,result);
 return result;
}
async function servicePage(r,kind){
 const service=kind==='taksong'?'탁송':'대리운전',name=r.full_name||r.name,host=process.env.PUBLIC_HOST||'jeongukdaeri.kr';
 const jejuSearchPage=kind==='taksong'&&r.name==='제주특별자치도';
 const regionalService=regionalServiceSchema(r,kind,host,jejuSearchPage?'1877-5245':PHONE);
 // Avoid constructing the repeated, very long provider/keyword editorial for
 // source-empty village pages. Keep the canonical village address, navigation
 // and customer quote/call accessible, but do not index a templated no-evidence page.
 if(r.level==='리'&&!hasReviewedVillageServiceGuide(r,kind)&&!priorityByKey.has(kind+'|'+r.full_name)&&!focus50ByKey.has(kind+'|'+r.full_name)){
  const actualPublic=publicRides.some(x=>x.service===kind&&tripMatchesRegion(x,r));
  const actualHistory=regionalServiceEvidence(r,kind).length>0;
  if(!actualPublic&&!actualHistory){
   const parent=r.parent_slug?bySlug.get(r.parent_slug):null;
   const label=seoRegionLabel(r),canonicalUrl='https://'+host+servicePath(r,kind);
   const parentLink=parent?'<a href="'+esc(servicePath(parent,kind))+'">'+esc(seoRegionLabel(parent)+service)+' 상위 지역 안내</a> · ':'';
   const quick='<section id="source-empty-village-20261107" style="max-width:780px;margin:auto;padding:16px">'+
    '<div style="border:1px solid #bdd5ea;border-radius:12px;padding:16px;background:#f6faff"><h1>'+esc(label+service)+' 차량 위치·예상요금 안내</h1>'+
    '<p>'+esc(r.full_name)+'은 등록된 행정구역입니다. 이곳의 완료 운행내역은 현재 확인되지 않았으므로 다른 지역 후기나 가격을 이 지역의 실적처럼 표시하지 않습니다.</p>'+
    '<p>'+(kind==='taksong'?'차량 인수·인계 장소와 차종, 열쇠 전달 및 희망 시각을 확인해 주세요.':'기사와 만날 정확한 주차 위치, 도착지, 출발 시간, 경유 여부를 알려주세요.')+'</p>'+
    '<form action="/fare/" method="get" id="village-direct-quote-20261107"><input type="hidden" name="service" value="'+kind+'"><input type="hidden" name="auto" value="1">'+
    '<label style="display:block;font-weight:800">출발지<input type="text" required maxlength="130" name="from" value="'+esc(r.full_name)+'" style="width:100%;box-sizing:border-box;min-height:48px;padding:10px;margin:5px 0 10px"></label>'+
    '<label style="display:block;font-weight:800">도착지<input type="text" required maxlength="130" name="to" placeholder="도착지 주차장 또는 도로명주소" style="width:100%;box-sizing:border-box;min-height:48px;padding:10px;margin:5px 0 10px"></label>'+
    '<button type="submit" style="min-height:48px;padding:12px;background:#0754a0;color:white;border:0;border-radius:9px;font-weight:900">출발·도착 예상요금 조회</button></form>'+
    '<script>(function(){var f=document.getElementById("village-direct-quote-20261107");if(f)f.addEventListener("submit",function(){try{sessionStorage.setItem("smart24_explicit_quote_submit",String(Date.now()))}catch(_){}})})();</script>'+
    '<p><small>행정구역명은 실제 주소가 아닐 수 있습니다. 정확한 주차장·도로명주소로 수정해 조회하세요. 현재 요금·배차 가능 여부는 상담 후 확정합니다.</small></p>'+
    '<p>'+parentLink+'<a href="/reviews/history/?kind='+kind+'">실제 운행기록 확인</a> · <a href="tel:18114294">☎ 상담 1811-4294</a></p></div></section>';
   const serviceMarkup=JSON.stringify({'@context':'https://schema.org',...regionalService,url:canonicalUrl}).replace(/</g,'\\u003c');
   return layout(label+service+' 출발·예약 안내',r.full_name+' '+service+' 출발 위치·요금조회·상위 지역 안내. 공개된 현지 운행기록이 없으므로 완료 후기를 표시하지 않습니다.',quick+nationwideExplorer.localServiceMenu(r,kind)+'<script type="application/ld+json">'+serviceMarkup+'</script>',canonicalUrl,undefined,regionalFooterIdentity(r,kind))
    .replace('<meta name="robots" content="index,follow,max-image-preview:large">','<meta name="robots" content="noindex,follow">');
  }
 }
 const keyword=seoRegionLabel(r)+service;
 const parentRegion=r.parent_slug?bySlug.get(r.parent_slug):null;
 const preciseLocality=seoRegionLabel(r);
 const qualifiedKeyword=name+' '+service;
 // Spread general and industry intent over broader pages; small locality pages focus on pickup details.
 const scope=r.level==='시도'?'province':['시','군','구'].includes(r.level)?'district':['읍','면'].includes(r.level)?'town':'neighborhood';
 const localIntentByScope=kind==='taksong'?{
  province:['공업사탁송','정비소탁송','자동차검사소탁송','서비스센터탁송','중고차탁송','폐차장탁송','폐차탁송','폐차산업탁송','폐차장입고탁송','썬팅탁송','블랙박스탁송','디테일링탁송'],
  district:['자동차탁송','장거리탁송','공업사탁송','서비스센터탁송','폐차장탁송','자동차검사소탁송'],
  town:['장거리탁송','차량인수탁송','정비입고탁송'],
  neighborhood:['차량인수탁송','차량인계탁송']
 }:{
  province:['장거리대리운전','골프장대리운전','법인대리운전','예약대리운전'],
  district:['장거리대리운전','골프장대리운전','예약대리운전'],
  town:['예약대리운전','장거리대리운전'],
  neighborhood:['대리운전예약','주차장대리운전']
 };
 const locationIntent=localIntentByScope[scope];
 const blogKeywordGuide=regionalBlogKeywords.render({name:r.level==='군'?r.name:preciseLocality,kind,scope,esc});
 const priorityKeywordGuide=regionalBlogKeywords.focused({region:r.full_name,kind,label:r.name,esc});
 const focus50Info=focus50ByKey.get(kind+'|'+r.full_name);
 const localIndustryGuide=kind==='taksong'&&scope==='district'?' 공업사탁송·자동차검사소탁송은 차량의 운행 가능 상태와 업체의 인수 가능 시간, 수령 담당자를 먼저 확인합니다. 공업사나 검사소와의 제휴 또는 상주 기사 배정을 뜻하지 않습니다.':'';
 const localIntentLinks='<section><h2>'+esc(preciseLocality)+' '+(kind==='taksong'?'차량탁송 이용 목적':'대리운전 이용 목적')+'</h2><p>'+(kind==='taksong'?'정비·서비스센터 입출고, 중고차 인수, 장거리 차량 이동은 차량 상태와 인계 가능한 시간을 먼저 확인해야 합니다.':'장거리 이동, 골프장 복귀, 예약 대리운전은 출발 시간과 기사 접근·복귀 여건을 함께 확인해야 합니다.')+' '+esc(name)+' 출발·도착지와 실제 이용 조건을 확인해 상담합니다. 특정 업체와 제휴하거나 해당 지역에 기사가 상주한다는 뜻은 아닙니다.'+localIndustryGuide+'</p><p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">지역별 예상요금 조회</a> · <a href="tel:18114294">1811-4294 전화 상담</a></p></section>';
 const companyWords=kind==='taksong'
  ?[preciseLocality+'탁송업체',preciseLocality+'탁송회사',preciseLocality+'자동차탁송']
  :[preciseLocality+'대리운전업체',preciseLocality+'대리운전회사',preciseLocality+'대리업체'];
 const companyIntro=kind==='taksong'
  ?'탁송업체·탁송회사 검색 시 차량 인수·운송·인계 방식, 차종, 운행 가능 상태 및 정확한 예상요금을 구분해 확인하세요.'
  :'대리운전업체·대리운전회사 검색 시 출발 시각·차량 위치·기사 접근과 복귀, 예약 및 결제 방식을 확인하세요.';
 const specialtyLinks=kind==='daeri'
  ?[['골프대리운전','/service/golf/'],['일일기사','/service/daily-driver/'],['법인대리운전','/service/corporate/'],['법인카드대리운전','/service/corporate/'],['카드대리운전','/service/card-daeri/']]
  :[['장거리탁송','/service/long-distance-taksong/'],['서비스센터탁송','/service/taksong/']];
 const companySection='<section id="regional-provider-keywords" aria-label="'+esc(name)+' 업체 및 전문 서비스 선택 안내"><h2>'+esc(preciseLocality)+' '+(kind==='taksong'?'탁송업체·탁송회사':'대리운전업체·대리운전회사')+' 선택 안내</h2><p>'+
  companyWords.map(esc).join(' · ')+' 등의 검색은 '+esc(name)+' '+(r.level==='시도'?'광역 지역':r.level==='리'?'마을':r.level+' 지역')+'에서 이용할 서비스를 비교하기 위한 표현입니다. '+companyIntro+
  ' 특정 지역의 기사 상주·지점 설치·제휴·즉시 배차를 보장하지 않습니다.</p><p>'+
  specialtyLinks.map(([term,url])=>'<a href="'+url+'">'+esc(preciseLocality+term)+'</a>').join(' · ')+
  '</p><p>법인카드 이용은 결제수단 등록·승인 여부를 사전에 확인해야 합니다. 현재 금액은 출발지·도착지·시간·차종을 상담한 후 확정합니다. <a href="/fare/?service='+kind+'">예상요금 확인</a> · <a href="tel:18114294">상담 1811-4294</a></p></section>';
 const crumbItems=[{name:'홈',item:'https://'+host+'/'},{name:'전국 '+service,item:'https://'+host+'/'+kind+'/'},...regionAncestors(r).map(a=>({name:seoRegionLabel(a)+service,item:'https://'+host+servicePath(a,kind)}))].map((a,i)=>({'@type':'ListItem',position:i+1,...a}));
 const priorityMeta=priorityByKey.get(kind+'|'+r.full_name);
 const compactLocalTemplate=['읍','면','동','리'].includes(r.level)&&!priorityMeta&&!focus50Info;
 const focusedTitle=priorityMeta?keyword+' | '+priorityMeta.topic:focus50Info?focus50Info.keyword+' | '+focus50Info.topic+' 예약·요금':keyword+' | '+(scope==='neighborhood'?(kind==='taksong'?'차량 인수·인계·예약':'이용 위치·예약·요금'):scope==='town'?(kind==='taksong'?'장거리 차량탁송·예약':'예약 대리운전·장거리'):kind==='taksong'?'자동차탁송·장거리 요금·예약':'대리운전·장거리 요금·예약');
 const provinceProfile=r.level==='시도'?provinceServiceProfiles[r.name]:null;
 const riContext=r.level==='리'?' 마을 출발 위치와 기사 접근·복귀 여건을 확인합니다.':'';
 const provinceSpecificGuide=scope==='province'&&provinceProfile?(priorityByKey.get(kind+'|'+r.full_name)?.detail||provinceProfile[1]):'';
 const priorityFirstSentence=priorityMeta?priorityMeta.detail.split(/[.!?。]/)[0].trim():'';
 const concisePrioritySentence=r.full_name==='울산광역시'&&kind==='taksong'?'지역별 인수·인계 위치와 출고 시각, 기사 복귀를 확인합니다':priorityFirstSentence;
 // Keep verified booking context after a guide leaves the field-quality backlog.
 const pendingBookingPlan=localityEvidenceGuide.targets.has(kind+'|'+r.full_name) || (focus50Info?.bookingBody && localityEvidenceGuide.plans.has(kind+'|'+r.full_name))
  ?localityEvidenceGuide.plans.get(kind+'|'+r.full_name):null;
 const focusedDesc=priorityMeta
  ?concisePriorityMetaDescription(keyword,priorityMeta.topic,concisePrioritySentence,PHONE)
  :pendingBookingPlan?localityBookingDescription(r.full_name,kind,pendingBookingPlan.intent,PHONE)
  :localityEvidenceGuide.duplicates.has(kind+'|'+r.full_name)?localitySearchDescription(r.full_name,kind,PHONE)
  :focus50Info?focus50Info.keyword+' · '+focus50Info.topic+'. '+focus50Info.pickup+' 예상요금·배차는 상담 후 확인합니다. '+PHONE+'.'
  :name+' '+(kind==='taksong'?'자동차탁송':'대리운전')+' 예상요금·예약 안내. '+(provinceSpecificGuide?provinceSpecificGuide+' ':'')+(kind==='taksong'?'차량 인수·인계 장소, 차종, 이동 시간과 기사 접근·복귀 여건을 확인합니다.':'출발·도착지, 동승·경유·대기 여부와 기사 복귀 여건을 확인합니다.')+' 최종요금과 배차 가능 여부는 상담 후 안내합니다. '+PHONE+'.'+riContext;

 const busanReviewPage=kind==='taksong'&&r.full_name==='부산광역시';
 const gijangTaksongPage=kind==='taksong'&&r.full_name==='부산광역시 기장군';
 const ganghwaReviewPage=kind==='daeri'&&r.full_name==='인천광역시 강화군';
 const busanServiceTitle='부산탁송 실제 운행후기｜부산→대구 8만원·km조회·빠른배차·예약배차 안내';
 const verifiedTitleTrip=kind==='taksong'?publicRides.find(x=>x.service==='taksong'&&x.verified===true&&x.status==='completed'&&x.date&&x.departure&&x.destination&&tripMatchesRegion(x,r)):null;
 const historicalTitleTrip=historicalRides.find(x=>x.service===kind&&matchingHistoryRegion(x,r,regions)&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개');
 const southeastHasEvidence=Boolean(regionalPublicEvidence(r,kind,[],regionalServiceEvidence(r,kind)).length||verifiedTitleTrip);
 const southeastMeta=southeastFiveSeo.meta(r,kind,{hasEvidence:southeastHasEvidence});
 const southeastLocalMeta=southeastLocalSeo.meta(r,kind);
 const haeundaeLocalMeta=haeundaeLocalSeo.meta(r,kind);
 const gijangDeepMeta=gijangDeepSeo.meta(r,kind);
 const gangwonLocalMeta=gangwonLocalSeo.meta(r,kind);
 const ganghwaLocalMeta=ganghwaLocalIntent.meta(r,kind);
 const taksongReviewTitle=verifiedTitleTrip?keyword+' 실제 운행후기 | '+verifiedTitleTrip.departure+'→'+verifiedTitleTrip.destination:historicalTitleTrip&&kind==='taksong'?keyword+' 완료 운행기록 | '+historicalTitleTrip.departure+'→'+historicalTitleTrip.destination:keyword+' | 차량 인수·인계·예상요금';
 const verifiedDaeriTitleTrip=kind==='daeri'?publicRides.find(x=>x.service==='daeri'&&tripMatchesRegion(x,r)):null;
 const daeriReviewTitle=keyword+' | 지역별 예상요금·심야·장거리 예약';
 const innovationFocus=innovationSearchFocus(r.full_name,kind);
 const regionalRequestedTitle=kind==='taksong'&&r.full_name==='울산광역시'?'울산탁송｜자동차탁송·빠른배차·예약배차':kind==='taksong'&&r.full_name==='세종특별자치시'?'세종탁송｜장거리 차량탁송·거리조회·예약':null;
 // Owner-provided Naver snapshot (2026-11-28): Gangneung daeri 2228/4, taksong 556/4
 // (impressions/clicks). These are dated baselines, NOT current Naver growth.
 // Lead with the actual service and customer intent, rather than an isolated
 // historic route in the primary title. Verified rides remain linked in body.
 const gangneungSearchTitle=r.full_name==='강원특별자치도 강릉시'
  ?(kind==='daeri'?'강릉대리운전 | 야간·심야 귀가 요금조회·전화예약'
   :'강릉탁송·자동차탁송 비용조회 | 장거리 차량이동·예약')
  :null;
 const gangwonProvinceDaeri=kind==='daeri'&&r.full_name==='강원특별자치도';
  const gyeongnamSearchMeta=(r.full_name==='경상남도'||(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip))?gyeongnamServiceGuides.searchMeta(r,kind):null;
  const jeonnamGwangjuSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?jeonnamGwangjuServiceGuides.searchMeta(r,kind):null;
  const jeonbukSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?jeonbukServiceGuides.searchMeta(r,kind):null;
  const gyeongbukDaeguSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?gyeongbukDaeguGuides.searchMeta(r,kind):null;
  const chungnamDaejeonSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?chungnamDaejeonGuides.searchMeta(r,kind):null;
  const chungbukInnovationSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?chungbukInnovationGuides.searchMeta(r,kind):null;
  const gyeonggiSouthHwaseoSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?gyeonggiSouthHwaseoGuides.searchMeta(r,kind):null;
  const gyeonggi27SearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?gyeonggi27Guides.searchMeta(r,kind):null;
 const chungnamSearchMeta=(r.full_name==='충청남도'||(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip))?chungnamPortGuides.searchMeta(r,kind):null;
 const chungcheongSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?chungcheongGuides.searchMeta(r,kind):null;
 const iksanSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?iksanBusongSeo.searchMeta(r,kind):null;
 // The owner identifies Busong-dong as the main Iksan pickup search focus.
 // Keep verified case evidence below H1, but improve the city title/snippet even
 // when generic region priority templates happen to exist.
 const iksanCitySearchMeta=r.full_name==='전북특별자치도 익산시'?iksanBusongSeo.searchMeta(r,kind):null;
 // Real Gangnam and Yulhyeon service demand takes the title, while source-only ride history remains in the body.
 const gangnamFocusedSearchMeta=gangnamYulhyeonSeo.searchMeta(r,kind);
 const gangnamPremiumSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?gangnamPremiumCorporate.searchMeta(r,kind):null;
 const gangnamCEOSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?gangnamCEO.searchMeta(r,kind):null;
 const sokchoSearchMeta=(!priorityMeta&&!focus50Info&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)?sokchoRoutes.searchMeta(r,kind):null;
 const busanHubMeta=(r.full_name==='부산광역시'||r.full_name==='부산광역시 기장군')?{
 title:busanReviewPage?'부산탁송 실제 운행후기 | 연산동·부산항·장거리 요금·전국 예약':gijangTaksongPage?'기장군탁송 | 정관·일광·기장읍 차량 인수·요금·장거리 예약':(r.full_name==='부산광역시'?'부산':'기장군')+(kind==='taksong'?'탁송 | 전국 장거리 자동차탁송·예약':'대리운전 | 전국 장거리·법인·심야 예약'),
 description:r.full_name==='부산광역시'?(kind==='taksong'?'부산탁송 예약과 예상요금, 구·군별 차량 인수·인계 안내. 부산항·감만동·해운대·기장 자동차탁송·입출고 상담과 실제 운행기록을 확인합니다.':'부산광역시 부산대리운전. 해운대·기장·서면 출발 장거리대리운전, 법인·심야 예상요금과 예약 상담 1811-4294.'):(kind==='taksong'?'기장군탁송·기장탁송. 기장읍·정관읍·일광읍·장안읍·철마면 차량 인수와 장거리탁송 상담 1811-4294.':'기장군대리운전·기장대리운전. 정관·일광·장안·철마·기장읍 출발 장거리·골프장 예약 1811-4294.')
 }:null;
 const reviewedLocalMeta=focus50Info?.localEvidenceReviewed?reviewedLocalSearchMeta.get(kind+'|'+r.full_name):null;
 let searchTitle=gangneungSearchTitle||reviewedLocalMeta?.title||ganghwaLocalMeta?.title||busanHubMeta?.title||(gangwonProvinceDaeri?'강원도대리운전 | 18개 시군 관광지·호텔·펜션·골프장·장거리 예약':gangwonLocalMeta?.title||gijangDeepMeta?.title||haeundaeLocalMeta?.title||southeastLocalMeta?.title||southeastMeta?.title||regionalRequestedTitle||gangneungSearchTitle||sokchoSearchMeta?.title||gangnamFocusedSearchMeta?.title||gangnamCEOSearchMeta?.title||gangnamPremiumSearchMeta?.title||iksanCitySearchMeta?.title||gyeongnamSearchMeta?.title||jeonnamGwangjuSearchMeta?.title||jeonbukSearchMeta?.title||gyeongbukDaeguSearchMeta?.title||chungnamDaejeonSearchMeta?.title||chungbukInnovationSearchMeta?.title||gyeonggiSouthHwaseoSearchMeta?.title||gyeonggi27SearchMeta?.title||chungnamSearchMeta?.title||chungcheongSearchMeta?.title||iksanSearchMeta?.title||(innovationFocus?innovationFocus.keyword+'｜요금·예약·'+(kind==='taksong'?'차량 인수·인계':'출발 위치 안내'):ganghwaReviewPage?'강화군 대리운전 | 실제 운행요금·강화읍·화도면 예약':jejuSearchPage?'제주도탁송 후기｜차량선적·기존 운행정보 확인':busanReviewPage?busanServiceTitle:gijangTaksongPage?'기장군탁송 | 부산 기장읍·정관읍·일광읍 차량 인수·요금 안내':kind==='taksong'?taksongReviewTitle:daeriReviewTitle));
 const rawSearchDesc=priorityMeta&&innovationFocus?focusedDesc:innovationFocus?innovationFocus.keyword+'. '+innovationFocus.pickup+' 출발 위치와 목적지, 희망 시각을 확인해 요금·배차를 상담합니다. 확인된 실제 운행정보만 후기에 연결합니다. 상담 '+PHONE+'.':ganghwaReviewPage?'강화군 대리운전 실제 요금: 남문주차장→불은면 25,000원. 강화읍·길상면·화도면 출발 예상요금과 예약 상담 1811-4294.':jejuSearchPage?'제주도탁송, 목포항·제주항 차량선적과 항만 인계, 7~8월 실제 운행후기 안내. 제주탁송 대표 상담 1877-5245.':busanReviewPage?'부산탁송 예약과 예상요금, 구·군별 차량 인수·인계 안내. 부산항·감만동·해운대·기장 자동차탁송·입출고 상담과 실제 운행기록을 확인합니다.':gijangTaksongPage?'부산 기장군탁송·기장탁송 차량 인수·인계 안내. 기장읍·정관읍·일광읍 차량 인수 위치, 장안읍·철마면 출고 탁송과 예상요금·예약상담 1811-4294.':priorityMeta||((pendingBookingPlan||focus50Info)&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip)||localityEvidenceGuide.duplicates.has(kind+'|'+r.full_name)?focusedDesc:kind==='taksong'?(verifiedTitleTrip?keyword+' 기존 완료구간 '+verifiedTitleTrip.departure+'→'+verifiedTitleTrip.destination+'. ':'확인된 해당 지역 운행완료 후기는 아직 연결되지 않았습니다. ')+focusedDesc:(verifiedDaeriTitleTrip?keyword+' 기존 완료구간 '+verifiedDaeriTitleTrip.departure+'→'+verifiedDaeriTitleTrip.destination+'. ':'해당 지역에 확인된 완료 대리운전 후기가 없다면 일반 안내와 구분합니다. ')+focusedDesc;
 const gangneungSearchDesc=r.full_name==='강원특별자치도 강릉시'
  ?(kind==='daeri'
   ?'강릉대리운전 야간·심야 귀가 요금조회. 경포·안목·교동·주문진 대리운전·법인·장거리 상담. 경포해변·안목해변의 음식점과 카페 출발 전화예약 1811-4294.'
   :'강릉탁송 비용조회. 강릉항·주문진·동해안 종주 차량회수 자동차탁송·입출고 상담. 강릉 경포대와 주문진·강릉항 차량 인수 상담 1811-4294.')
  :null;
 const searchDescFallback=gangwonProvinceDaeri?'강원특별자치도 대리운전(강원도대리운전) 춘천·원주·강릉·속초·양양 등 18개 시군 관광지·맛집 주변·호텔·펜션·골프장 출발과 장거리대리운전. 차량 주차 위치·기사 복귀·예상요금·예약 상담 1811-4294.':ganghwaReviewPage?rawSearchDesc:gangneungSearchDesc||sokchoSearchMeta?.description||gangnamFocusedSearchMeta?.description||gangnamCEOSearchMeta?.description||gangnamPremiumSearchMeta?.description||iksanCitySearchMeta?.description||gyeongnamSearchMeta?.description||jeonnamGwangjuSearchMeta?.description||jeonbukSearchMeta?.description||gyeongbukDaeguSearchMeta?.description||chungnamDaejeonSearchMeta?.description||chungbukInnovationSearchMeta?.description||gyeonggiSouthHwaseoSearchMeta?.description||gyeonggi27SearchMeta?.description||chungnamSearchMeta?.description||chungcheongSearchMeta?.description||iksanSearchMeta?.description||naverPriorityShortMetaByPath.get(servicePath(r,kind))||
  (priorityMeta?rawSearchDesc:boundedRegionalSearchDescription(rawSearchDesc));
 let searchDesc=gangneungSearchDesc||reviewedLocalMeta?.description||ganghwaLocalMeta?.description||(r.full_name==='부산광역시'?null:busanHubMeta?.description)||gangwonLocalMeta?.description||gijangDeepMeta?.description||haeundaeLocalMeta?.description||southeastLocalMeta?.description||southeastMeta?.description||searchDescFallback;
 // Only recently admitted evidence URLs with generic metadata qualify. Keep reviewed,
 // source-specific, priority, and independently verified titles/description intact.
 if(ownerEvidenceSnippetPaths.has(servicePath(r,kind))&&!priorityMeta&&!focus50Info&&!naverPriorityShortMetaByPath.has(servicePath(r,kind))&&!historicalTitleTrip&&!verifiedTitleTrip&&!verifiedDaeriTitleTrip&&searchTitle===(kind==='taksong'?taksongReviewTitle:daeriReviewTitle)&&searchDesc===boundedRegionalSearchDescription(rawSearchDesc)){
  const evidenceMeta=ownerReview.searchMeta(r,kind);
  if(evidenceMeta){searchTitle=evidenceMeta.title;searchDesc=evidenceMeta.description;}
 }
 searchDesc=seoRules.get(servicePath(r,kind))?.description||searchDesc;
 const genericBookingTitle=kind==='taksong'?keyword+' | 차량 인수·인계·예상요금':daeriReviewTitle;
 if(focus50Info?.bookingBody && !priorityMeta && !historicalTitleTrip && !verifiedTitleTrip &&
    !verifiedDaeriTitleTrip && !innovationFocus && searchTitle===genericBookingTitle){
  searchTitle=focus50Info.bookingBody.topic;
 }
 // Explicit regional SEO titles must also reach the visible heading and WebPage schema.
 const explicitRegionalTitle=seoRules.get(servicePath(r,kind))?.title;
 if(explicitRegionalTitle){
  // layout() already appends the site name to the document title.
  const siteSuffix=' | '+SITE_NAME;
  searchTitle=explicitRegionalTitle.endsWith(siteSuffix)?explicitRegionalTitle.slice(0,-siteSuffix.length):explicitRegionalTitle;
 }
 const hierarchyNote='행정구역 경로: '+regionAncestors(r).map(a=>a.name).join(' → ')+'. '+(r.level==='리'?'마을 단위 상세 위치와 차량 인수 지점을 확인합니다.':r.level==='동'?'건물 출입구와 주차 위치를 확인합니다.':r.level==='면'?'면 소재지와 외곽의 기사 이동 여건을 확인합니다.':'지역별 출발지와 목적지의 이동 조건을 확인합니다.');
 const aliasTerms=[...new Set(regionAliases(r).map(x=>x+service))].filter(x=>x!==name+' '+service&&x!==keyword);const aliasSection=aliasTerms.length?'<section><h2>지역명별 '+service+' 검색 안내</h2><p>'+esc(aliasTerms.join(' · '))+'은(는) '+esc(name)+' 지역의 동일한 서비스 안내를 가리킵니다. 지역별 별도 업체나 기사 상주를 뜻하지 않습니다.</p></section>':'';
 const intro=kind==='taksong'?'자동차탁송은 고객이 지정한 출발지에서 차량을 인수해 목적지로 이동시키는 서비스입니다. 차량 인수·인계 장소와 차종, 도로거리, 시간대, 기사 접근·복귀 동선, 통행료에 따라 요금이 달라집니다.':'대리운전은 고객 차량을 기사에게 맡겨 목적지까지 이동하는 서비스입니다. 고객의 동승 여부와 이용 조건을 상담 시 확인하며, 출발지·도착지·시간대·장거리 여부·기사 복귀 여건에 따라 요금과 배차가 달라집니다.';
 const historicalMatches=regionalServiceEvidence(r,kind);
 const historicalCards=historicalMatches.length?'<section><h2>'+esc(keyword)+(kind==='taksong'?' 실제 완료 운행후기｜출발·도착·당시 요금':' 완료 운행기록｜출발·도착·당시 요금')+'</h2><p>아래 완료 기록은 과거 배차현황이며 현재 빠른배차 가능 여부와 예약배차 확정은 전화 상담 후 안내합니다. 기록에 없는 실제 주행 km와 실시간 기사 현황은 표시하지 않습니다.</p><p>기존 운행기록 중 이 지역명이 실제 출발·도착 내용에 포함된 기록을 정리했습니다. 아래 금액은 각 운행 당시 요금으로 새로운 예약 견적이 아닙니다. 원본에 예약 여부나 배차 시간 정보가 없는 건은 추측하지 않습니다.</p>'+historicalMatches.map(x=>'<article style="border-top:1px solid #d6e0ee;padding:14px 0"><h3><a href="/reviews/history/'+x.id+'/">'+esc(x.departure+' → '+x.destination+' '+service+' 완료 후기')+'</a></h3><p>운행일 '+esc(x.date)+' · 당시 배차요금 <strong>'+esc(x.fare)+'</strong></p><p>원본 배차기록에는 실제 주행거리(km)가 기록되어 있지 않습니다. <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(x.departure)+'&amp;to='+encodeURIComponent(x.destination)+'">'+esc(x.departure+' → '+x.destination)+' 도로거리(km) 및 현재 예상요금 조회</a>에서 출발·도착 주소별 참고 거리를 확인하세요. 지도상 도로거리와 당시 실주행거리는 다를 수 있습니다.</p><p>기사 수급이 어려운 피크타임이나 지방·오지 지역에서 급히 호출하면 배차가 지연되거나 요금이 크게 오를 수 있으므로 미리 가능 여부를 확인하는 것이 중요합니다.</p></article>').join('')+'</section>':'';
 const localitySpecificAdvice=({
  '시도':'광역권 이동은 출발 시·군·구와 도착 시·군·구를 함께 확인합니다.',
  '시':'시내 중심부와 외곽 출발을 구분하고 기사 이동·복귀 조건을 확인합니다.',
  '군':'읍·면 외곽에서는 차량 위치와 출발 희망 시각을 먼저 확인합니다.',
  '구':'주차장 출입구와 차량이 있는 층·구역을 확인합니다.',
  '읍':'읍 중심가와 외곽 마을 위치를 구분해 기사 접근 여건을 확인합니다.',
  '면':'진입로·차량 주차 위치와 복귀 교통편을 확인합니다.',
  '동':'건물명뿐 아니라 실제 차량 주차장과 만날 위치를 확인합니다.',
  '리':'마을 진입로·인수 장소와 차량 열쇠 전달 방법을 확인합니다.'
 })[r.level]||'정확한 출발 주소와 차량 위치를 확인합니다.';
 const regionalLocalityChecklist=priorityMeta?
  '<section id="priority-locality-customer-checklist-20261105"><h2>'+esc(keyword)+' 예약 전 지역별 확인사항</h2><p>'+esc(localitySpecificAdvice)+'</p><p>'+(kind==='taksong'?'차량 운행 가능 상태와 인수·인계 담당자, 열쇠 전달 방법을 확인합니다.':'고객 동승·경유·대기 여부와 목적지 주차 위치를 확인합니다.')+' 희망 날짜와 시각, 차종, 실제 출발·도착 주소를 알려주시면 현재 요금과 배차 가능 여부를 확인합니다.</p><p>해당 지역의 과거 운행이 기록되지 않았다면 완료 후기를 임의로 만들지 않습니다.</p><p><a href="/reviews/history/?region='+encodeURIComponent(r.slug)+'&amp;kind='+kind+'">'+esc(keyword)+' 확인된 지역 후기</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">출발지 요금조회</a> · <a href="tel:18114294">1811-4294 예약상담</a></p></section>':'';
 const {regionalBatchMatches,matches}=cachedRegionalRideLookups(r,kind);
 // Resolve geography from the original dispatch fields, not provisional batch labels.
 // Unqualified neighborhoods and same-name cities must pass the shared locality matcher.
 const regionalBatchLinks=regionalBatchMatches.length?'<section id="regional-archive-matched-ride-links"><h2>'+esc(keyword)+' 실제 운행완료 후기 · 지역별 연결</h2><p>기존 2,591건 중 해당 행정구역이 확인된 운행기록을 연결했습니다. 고객정보와 원본 배차 메모는 공개하지 않습니다.</p><ul>'+regionalBatchMatches.map(old=>'<li><a href="/reviews/history/'+old.id+'/">'+esc(keyword+' 운행완료 후기｜'+old.departure+' → '+old.destination)+'</a> · '+esc(old.date)+' · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(old.departure==='지역 비공개'?'':old.departure)+'&amp;to='+encodeURIComponent(old.destination==='지역 비공개'?'':old.destination)+'">예상요금 조회</a> · <a href="tel:18114294">예약상담</a></li>').join('')+'</ul><p><a href="/reviews/history/?region='+encodeURIComponent(r.slug)+'&amp;kind='+kind+'">이 지역 실제 운행완료 후기 전체 보기</a></p></section>':'';
 const regionHistoryAllLink=regionalBatchLinks+'<p><a href="/reviews/history/?region='+encodeURIComponent(r.slug)+'&amp;kind='+kind+'">'+esc(keyword)+' 실제 운행완료 후기 전체 보기</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">'+esc(keyword)+' 예상요금 조회</a> · <a href="tel:18114294">전화 예약상담 1811-4294</a> · <a href="/reviews/history/">전국 2,591건 운행후기</a></p>';
 
 // Deduplicate repeated public records before rendering SEO review cards.
 const uniqueMatches=[...new Map(matches.map(x=>[String(x.date||'')+'|'+String(x.departure||'')+'|'+String(x.destination||'')+'|'+String(x.service||x.service_type||x.kind||''),x])).values()].slice(0,8);
 // Include newer evidence-backed published cases that older archived inventories miss.
 const publishedRegionalCase=publishedCaseEntries.find(ride=>ride.service===kind&&tripMatchesRegion(ride,r));
 const ownerCompletedReference=ownerReview.reference(r,kind);
 const reviewCards=uniqueMatches.length?'<section><h2>'+esc(keyword)+(kind==='taksong'?' 실제 운행완료 후기 · 출발지·도착지·당시 요금':' 완료 운행기록 · 출발지·도착지·당시 요금')+'</h2><p>확인된 완료 운행 자료만 사용합니다. 예약 시각·배차 과정 등 미제공 정보는 임의로 작성하지 않습니다. 현재 요금은 이용 조건에 따라 달라집니다.</p>'+uniqueMatches.slice(0,5).map(x=>'<article style="border-top:1px solid #d6e0ee;padding:14px 0"><h3>'+esc(x.departure+' → '+x.destination+' '+service+' 운행완료')+'</h3><p><strong>운행일:</strong> '+esc(x.date)+' · <strong>출발:</strong> '+esc(x.departure)+' · <strong>도착:</strong> '+esc(x.destination)+' · <strong>운행요금:</strong> '+esc(x.fare||'미기록')+'</p><p><strong>예약·배차:</strong> 운행완료 확인. 예약 접수 및 배차 세부 과정은 미기록입니다.</p><p><a href="'+rideUrl(x)+'">운행 기록 보기</a> · <a href="tel:18114294">예약·배차 상담 '+PHONE+'</a></p></article>').join('')+'</section>':historicalMatches.length?historicalCards:(verifiedTitleTrip||verifiedDaeriTitleTrip||publishedRegionalCase)?'<section><h2>'+esc(name)+' 공개 완료 운행기록 안내</h2><p>상단에는 이 지역의 출발 또는 도착이 확인된 공개 완료 운행기록이 연결되어 있습니다. 실제 당시 요금과 현재 예상 견적은 별도로 확인해야 합니다.</p><p><a href="'+(publishedRegionalCase?publishedRegionalCase.path:rideUrl(verifiedTitleTrip||verifiedDaeriTitleTrip))+'">이 지역 실제 완료 운행기록 보기</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">현재 예상요금 조회</a></p></section>':ownerCompletedReference?'<section><h2>'+esc(name)+' 완료 운행기록 확인 안내</h2>'+ownerCompletedReference+'</section>':priorityMeta?'<section><h2>'+esc(keyword)+' 운행기록 확인 현황</h2><p>현재 공개 가능한 완료 운행기록에서 이 지역의 출발 또는 도착이 명확하게 확인된 사례는 찾지 못했습니다. 다른 지역의 운행을 이 지역의 실적으로 표시하지 않습니다.</p><p><a href="/reviews/history/?kind='+kind+'">전국 실제 운행기록 확인</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">'+esc(name)+' 예상요금 상담</a></p></section>':'<section><h2>'+esc(name)+' 실제 운행기록 확인 안내</h2><p>현재 공개 가능한 기록에서 이 행정구역의 출발 또는 도착이 확인된 운행은 없습니다. 이름이 비슷한 다른 지역의 운행사례를 이곳의 실적으로 표시하지 않습니다.</p><p><a href="/reviews/history/?kind='+kind+'">전국 전체 운행기록 보기</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">'+esc(name)+' 예상요금·예약 안내</a></p></section>';

 const publicEvidence=regionalPublicEvidence(r,kind,matches,historicalMatches);
 const verifiedFeatured=priorityMeta?publicEvidence.slice(0,6):[];
 const priorityEvidence=priorityMeta?'<section id="priority-verified-rides"><h2>'+esc(keyword)+' 실제 확인된 운행 사례</h2>'+
  (verifiedFeatured.length?'<p>다음은 실제 완료 운행 자료에서 이 지역이 출발지 또는 도착지로 확인된 사례입니다. 기록 당시 요금은 현재 예약 견적이 아니며, 고객 상세주소와 연락처는 공개하지 않습니다.</p><ul>'+
   verifiedFeatured.map(x=>'<li><a href="'+esc(x.url)+'">'+esc(x.departure+' → '+x.destination+' '+service+' 완료 운행')+'</a> · '+esc(x.date)+' · 당시 요금 '+esc(x.fare||'미기록')+' · '+esc(x.origin?'이 지역 출발':'이 지역 도착')+' · '+esc(x.source)+'</li>').join('')+
   '</ul>':(ownerCompletedReference||'<p>현재 공개 가능한 운행기록에서 이 지역의 출발·도착이 명확하게 확인된 사례는 찾지 못했습니다. 다른 지역의 운행을 이 지역의 실적처럼 표시하지 않습니다.</p>'))+
  '<p><a href="/reviews/history/?kind='+kind+'">전체 확인 운행기록</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">'+esc(name)+' 요금·배차 상담</a></p></section>':'';
 const history=regionalUsage(r,kind)+(matches.length?'<p>아래는 확인된 실제 완료 운행 기록입니다. 기록 요금은 당시 운행 조건에 따른 금액이며 현재 예상요금과 다를 수 있습니다.</p><ul>'+matches.map(x=>'<li><a href="'+rideUrl(x)+'">'+esc([x.departure+' → '+x.destination,service+' 운행완료',x.fare?'요금 '+x.fare:'',x.date].filter(Boolean).join(' · '))+'</a></li>').join('')+'</ul><p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">'+esc(name)+' 출발·도착지 입력해 현재 예상요금 조회</a></p>' :'');
 const taebaekGuide=(r.name==='태백시'&&kind==='taksong')?'<section><h2>태백시탁송 지역별 차량 인수·인계 안내</h2><p>태백시 황지동·황연동·상장동·삼수동·장성동·철암동 등에서는 차량 위치와 기사 접근 경로를 구체적으로 확인해야 합니다. 아래 지역은 서비스 상담 가능 지역 안내이며, 기사 상주나 실제 운행완료를 의미하지 않습니다.</p><h3>황지동·황연동·상장동 출발 차량탁송</h3><p>출발 건물의 주차 위치와 차량 열쇠 인계 방식, 목적지의 차량 수령 가능 시간을 상담 시 확인합니다.</p><h3>삼수동·장성동·철암동 차량탁송</h3><p>외곽 출발지의 정확한 위치와 기사 접근·복귀 여건에 따라 배차 가능 여부와 요금이 달라질 수 있습니다. 장거리 운행은 사전 예약을 권장합니다.</p><h3>태백에서 삼척·정선·원주·강릉 및 수도권 방향</h3><p>이동 방향은 상담 가능한 예시 구간입니다. 차종·이동 거리·통행료·시간대 등을 확인한 후 요금을 안내합니다.</p><p><a href="/fare/?service=taksong&amp;from=%ED%83%9C%EB%B0%B1%EC%8B%9C">태백시 출발 탁송 예상요금 조회</a> · <a href="tel:18114294">스마트24탁송 1811-4294 상담</a></p></section>':'';
 const near=(childrenByParent.get(r.parent_slug)||[]).filter(x=>x.slug!==r.slug).slice(0,8).map(x=>'<li><a href="'+servicePath(x,kind)+'">'+esc(x.full_name)+' '+service+'</a></li>').join('');
 const taebaekTaksongHeader=(kind==='taksong'&&r.full_name==='강원특별자치도 태백시')?'<section id="taebaek-taksong-fare-hero" style="background:#103452;color:#fff;padding:20px;border-radius:16px;margin:12px 0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 420" role="img" aria-label="태백탁송 요금 예상요금 조회 대표번호 1811-4294" style="width:100%;height:auto"><rect width="1200" height="420" rx="22" fill="#103452"/><path d="M0 320 L1200 250 V420 H0Z" fill="#16718a"/><text x="40" y="100" fill="white" font-family="Malgun Gothic,sans-serif" font-size="76" font-weight="bold">태백탁송 요금</text><text x="40" y="176" fill="#d6f4ff" font-family="Malgun Gothic,sans-serif" font-size="38">태백시 · 황지동 · 장성동 · 문곡동</text><rect x="35" y="198" width="1120" height="91" rx="15" fill="#ffe171"/><text x="62" y="265" fill="#103452" font-family="Malgun Gothic,sans-serif" font-weight="bold" font-size="59">출발지 · 도착지 예상요금 조회</text><text x="40" y="377" fill="white" font-family="Malgun Gothic,sans-serif" font-weight="bold" font-size="63">대표번호 1811-4294</text></svg><h2 style="color:white">태백탁송 요금 · 기사 직접 운전하는 자동차탁송</h2><p>태백시에서 출발하거나 도착하는 로드탁송 상담입니다. 자동차를 적재하는 셀프카·카캐리어와 방식이 다릅니다. 차량 인수 장소, 도착지, 시간 및 기사 복귀 조건에 따라 최종 금액이 달라집니다.</p><p><a style="color:#ffe171;font-weight:bold" href="/fare/?service=taksong&amp;from='+encodeURIComponent(r.full_name)+'">태백탁송 예상요금 조회</a> · <a style="color:white" href="tel:18114294">1811-4294 상담</a></p></section>':'';
 const daeguTaksongGuide=(kind==='taksong'&&r.full_name==='대구광역시')?
 '<section id="daegu-taksong-search-first-202611" style="border:2px solid #1764a3;background:white;padding:20px;border-radius:12px;margin:14px 0"><h2>대구탁송 요금·구별 차량 이동 안내</h2><p>수성구·달서구·북구·동구·중구 출발 대구 자동차탁송은 운행 가능한 차량을 기사가 직접 운전하는 로드탁송입니다. 중고차 매매시설·서비스센터 차량 출고와 전국 장거리 운행은 실제 출발지·도착지·시간에 따라 견적이 달라집니다.</p><h3>대구 구별 차량 인수와 장거리 코스</h3><ul><li>수성구: 범어·만촌 출발 위치와 목적지 인계 담당자 확인</li><li>달서구: 상인·월성 차량 주차층과 키 전달 시간 확인</li><li>북구: 침산·칠성 출고 가능 시간 확인</li><li>동구: 신천·신암 차량 위치와 출발 희망시간 확인</li><li>중구: 삼덕·남산 출입 가능한 주차장 위치 확인</li></ul><h3>대구탁송 요금·실제 후기</h3><p>대구→부산·경북·서울·수도권 등은 상담 가능한 목적지 예시로, 확인되지 않은 완료 운행으로 표시하지 않습니다. 예상요금은 차종·거리·통행료·기사 접근·복귀 여건에 따라 달라지고 정확한 금액은 상담 후 확정합니다.</p><p><a href="/region/daegu-daeri-taksong/">대구탁송 구별 상세 안내·기존 후기</a> · <a href="/fare/?service=taksong&amp;from=%EB%8C%80%EA%B5%AC%EA%B4%91%EC%97%AD%EC%8B%9C">대구 출발 예상요금</a> · <a href="/reviews/history/?kind=taksong&amp;q=%EB%8C%80%EA%B5%AC">실제 운행기록</a> · <a href="tel:18114294">1811-4294 배차 예약</a></p></section>':'';
 // A concise first-view decision area for curated and provincial taksong pages.
 // The locality-specific FAQ reuses the verified editorial context. It never
 // claims a fixed price, actual local staffing, or a completed trip not in records.
 const regionalCustomerFaq=kind==='taksong'?regionalJourneyByPath.get(servicePath(r,kind))?.faq:null;
 const regionalQuickStartFaq=regionalCustomerFaq
  ?regionalCustomerFaq.map(q=>'<dt><strong>'+esc(q.question)+'</strong></dt><dd>'+esc(q.answer)+'</dd>').join('')
  :'<dt><strong>차량을 맡기려면 무엇이 필요한가요?</strong></dt><dd>출발지 실제 주차장, 도착지 인계 장소, 차량 종류, 희망 인수시각을 알려주세요. '+esc(priorityMeta?.detail||provinceSpecificGuide||hierarchyNote)+'</dd>'+
   '<dt><strong>홈페이지에 표시된 요금으로 바로 예약되나요?</strong></dt><dd>아닙니다. 완료 운행기록에 기재된 금액은 당시 요금이며, 도로거리·시간대·주차·기사 복귀 여건에 따라 현재 견적과 배차 가능 여부를 개별 확인합니다.</dd>';
 const regionalQuickStart=kind==='taksong'&&(priorityMeta||['시도','시','군','구'].includes(r.level))?
  '<section id="regional-taksong-quick-start" style="border:2px solid #1c65a0;background:#fff;padding:18px;margin:12px 0;border-radius:13px">'+
  '<h2>'+esc(preciseLocality)+'탁송 · 예상요금·실제후기·상담</h2>'+
  '<p>차량 인수 장소와 도착지·차종·희망 날짜를 확인한 뒤 배차 가능 여부와 현재 요금을 안내합니다. 기존 완료기록의 당시 요금은 현재 확정 견적이 아닙니다.</p>'+
  '<nav aria-label="'+esc(preciseLocality)+'탁송 고객 바로가기" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px">'+
  '<a style="display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;background:#0755a3;color:#fff;text-decoration:none;padding:10px;font-weight:800" href="/fare/?service=taksong&amp;from='+encodeURIComponent(name)+'">지역별 예상요금 조회</a>'+
  '<a style="display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;background:#eaf2fc;color:#143c72;text-decoration:none;padding:10px;font-weight:800" href="/reviews/history/?region='+encodeURIComponent(r.slug)+'&amp;kind=taksong">'+esc(preciseLocality)+'탁송 실제 운행완료 후기 전체 보기</a>'+
  '<a style="display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;background:#fff1af;color:#17263e;text-decoration:none;padding:10px;font-weight:800" href="tel:18114294">☎ 상담 1811-4294</a>'+
  '<a style="display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;background:#fee500;color:#191919;text-decoration:none;padding:10px;font-weight:800" href="https://open.kakao.com/o/sGV88r7h" target="_blank" rel="noopener noreferrer">카카오톡 상담</a></nav>'+
  '<h3>'+esc(preciseLocality)+'탁송 자주 묻는 질문</h3>'+
  '<dl>'+regionalQuickStartFaq+'</dl></section>':'';
 const southeastTaksongFocus=kind==='taksong'&&['부산광역시','울산광역시'].includes(r.full_name)?(()=>{
  const isBusan=r.full_name==='부산광역시';
  const links=isBusan?[
   ['해운대구탁송','/taksong/busan/haeundae-gu/'],
   ['기장군탁송','/taksong/busan/gijang-gun/'],
   ['강서구탁송','/taksong/busan/gangseo-gu/'],
   ['사하구탁송','/taksong/busan/saha-gu/'],
   ['울산탁송','/taksong/ulsan/']
  ]:[
   ['울산남구탁송','/taksong/ulsan/nam-gu/'],
   ['울산동구탁송','/taksong/ulsan/dong-gu/'],
   ['울산북구탁송','/taksong/ulsan/buk-gu/'],
   ['울주군탁송','/taksong/ulsan/ulju-gun/'],
   ['부산탁송','/taksong/busan/']
  ];
  const postUrl=isBusan?'https://blog.naver.com/wjdtnr4757/224445300887':'https://blog.naver.com/wjdtnr4757/224441226524';
  const postTitle=isBusan?'부산 연산동 출발 경산 중산동 도착 자동차탁송 공개 운행후기':'울산 달천동 출발 사천 사남면 도착 자동차탁송 공개 원문';
  const locality=isBusan?'부산':'울산';
  const terms=isBusan?'부산항·감만동 등 항만시설은 출입 허가와 차량 인계 시간을, 해운대·연산동은 주차층과 담당자를, 기장·강서 외곽은 기사 복귀 여건을 각각 확인합니다.':'울산 남구 삼산동 도심과 동구 방어진 해안권, 북구 달천동, 울주군 언양·온산은 차량 출입 절차와 주차 위치가 다릅니다. 특히 산업시설 입고·출고는 담당자와 출입 가능 시간을 확인합니다.';
  return '<section id="southeast-taksong-local-evidence" style="background:#fff;border:1px solid #a9c4da;padding:18px;margin:12px 0;border-radius:12px">'+
   '<h2>'+locality+'탁송 · 구군별 차량 인수와 실제 공개 원문</h2><p>'+terms+'</p>'+
   '<h3>'+locality+' 지역별 자동차탁송 안내</h3><nav aria-label="'+locality+'탁송 구군 안내"><ul>'+links.map(([label,href])=>'<li><a href="'+href+'">'+label+'</a></li>').join('')+'</ul></nav>'+
   '<h3>실제 게시된 지역 자동차탁송 원문</h3><p><a href="'+postUrl+'" target="_blank" rel="noopener noreferrer">'+postTitle+'</a></p>'+
   '<p>링크는 게시된 네이버 블로그 원문입니다. 당시 일정·요금과 현재 확정 견적은 다르며, 원문에 없는 차종이나 운행 시간을 추정하지 않습니다. <a href="/reviews/history/?kind=taksong&amp;q='+encodeURIComponent(locality)+'">'+locality+' 운행완료 기록 검색</a> · <a href="/fare/?service=taksong&amp;from='+encodeURIComponent(r.full_name)+'">'+locality+'탁송 예상요금</a></p></section>';
 })():'';
 const busanReviewLead=busanReviewPage?'<section id="busan-taksong-real-review-first-20261104" style="background:#f6fbff;border:2px solid #b4d3e8;border-radius:14px;padding:18px;margin:12px 0">'+
  '<h2>부산연산동탁송 후기｜실제 부산 출발 자동차탁송 먼저 보기</h2>'+
  '<p>부산탁송을 찾는 분께는 지역명과 출발·도착 구간이 확인되는 기존 공개 후기부터 안내합니다. 아래 제목은 실제 게시된 네이버 블로그 원문을 근거로 하며, 운행시각·차종 등 원문에서 확인되지 않은 내용을 새로 만들지 않습니다.</p>'+
  '<ol>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224445300887" target="_blank" rel="noopener noreferrer">부산연산동탁송 후기｜부산 스타필드 연산점→경산 중산동 자동차탁송</a></li>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224433939509" target="_blank" rel="noopener noreferrer">부산신평동탁송 후기｜KC오토월드→광주송정역 자동차탁송</a></li>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224452085535" target="_blank" rel="noopener noreferrer">부산기장군탁송 후기｜부산 기장군→경북 경산시 차량탁송</a></li>'+
  '</ol><h3>부산탁송 후기에서 확인할 사항</h3>'+
  '<p>부산 연제구 연산동, 사하구 신평동, 기장군 등 출발지에 따라 차량 인수 장소·주차장 출입·열쇠 인계와 기사 복귀 방법이 달라질 수 있습니다. 과거 게시물의 금액은 현재 확정요금이 아닙니다.</p>'+
  '<p><a href="/reviews/history/?kind=taksong&amp;q=%EB%B6%80%EC%82%B0">부산 자동차탁송 실제 운행기록</a> · <a href="/fare/?service=taksong&amp;from=%EB%B6%80%EC%82%B0%EA%B4%91%EC%97%AD%EC%8B%9C">부산 출발 예상요금</a> · <a href="tel:18114294">상담 1811-4294</a></p>'+
  '<h3>부산 지역 자동차탁송 해시태그 30개</h3>'+
  '<p class="busan-local-taksong-tags">#부산탁송 #부산시탁송 #부산자동차탁송 #부산탁송후기 #부산중구탁송 #부산서구탁송 #부산동구탁송 #부산영도구탁송 #부산부산진구탁송 #부산동래구탁송 #부산남구탁송 #부산북구탁송 #부산해운대구탁송 #부산사하구탁송 #부산금정구탁송 #부산강서구탁송 #부산연제구탁송 #부산수영구탁송 #부산사상구탁송 #부산기장군탁송 #부산연산동탁송 #부산정관탁송 #부산일광탁송 #부산명지탁송 #부산녹산탁송 #부산감만동탁송 #부산항탁송 #부산신평동탁송 #부산해운대탁송 #부산중고차탁송</p>'+
  '</section>':'';
 const ganghwaArchiveEntries=ganghwaReviewPage?historicalRides.filter(x=>x.service==='daeri'&&matchingHistoryRegion(x,r,regions)&&x.departure&&x.destination&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개'):[];
 const ganghwaArchiveTable=ganghwaArchiveEntries.length?'<section id="ganghwa-source-ride-table"><h2>강화 출발·도착 실제 대리운전 기록 '+ganghwaArchiveEntries.length+'건</h2><p>기존 운행자료에서 강화군과 일치하는 기록입니다. 아래는 그중 '+Math.min(12,ganghwaArchiveEntries.length)+'건이며 금액은 운행 당시 요금입니다.</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><caption>운행일·출발지·도착지·당시 요금과 상세 기록</caption><thead><tr><th scope="col">운행일</th><th scope="col">출발 → 도착</th><th scope="col">당시 요금</th></tr></thead><tbody>'+ganghwaArchiveEntries.slice(0,12).map(x=>'<tr><td>'+esc(x.date)+'</td><td><a href="/reviews/history/'+x.id+'/">'+esc(x.departure)+' → '+esc(x.destination)+'</a></td><td>'+esc(x.fare)+'</td></tr>').join('')+'</tbody></table></div><p><a href="/reviews/history/?kind=daeri&amp;q=%EA%B0%95%ED%99%94">강화 관련 기록 전체 검색</a> · <a href="/fare/?service=daeri&amp;from=%EA%B0%95%ED%99%94%EA%B5%B0">내 출발지·도착지 예상요금 확인</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p></section>':'';
 const ganghwaFeaturedRides=ganghwaReviewPage?[...publicRideById.values()].filter(x=>x.service==='daeri'&&(
  (x.date==='2026-10-21'&&x.departure==='강화읍'&&x.destination==='검단아라동')||
  (x.date==='2026-10-20'&&x.departure==='강화갑곳리'&&x.destination==='선원면')||
  (x.date==='2026-10-20'&&x.departure==='강화읍 남문주차장'&&x.destination==='강화군 불은면')
 )):[];
 const ganghwaReviewLead=ganghwaReviewPage?'<section id="ganghwa-daeri-verified-editorial-20261104" style="padding:18px;margin:12px 0;border:2px solid #b4d3e8;border-radius:14px;background:#f6fbff">'+
  '<h2>강화대리운전 실제 운행후기｜강화읍·선원면·불은면 등 강화군 이동</h2>'+
  '<p>강화군 대리운전 예약은 <a href="tel:18114294">1811-4294</a>로 출발 주차장, 도착지, 희망 시각을 알려주세요. <a href="/fare/?service=daeri&amp;from=%EA%B0%95%ED%99%94%EA%B5%B0">현재 예상요금 조회</a></p>'+
  '<h3>실제 운행기록과 당시 요금</h3><ul>'+ganghwaFeaturedRides.map(x=>'<li><a href="'+rideUrl(x)+'">'+esc(x.departure+' → '+x.destination)+'</a> · '+esc(x.date)+' · 당시 <strong>'+esc(x.fare)+'</strong></li>').join('')+'</ul>'+
  '<h3>강화군 읍·면별 원본 안내｜강화읍·길상면·화도면·양도면·하점면</h3>'+
  '<p>강화읍 시장·남문주차장, 길상면 온수리·초지리, 화도면 동막해수욕장·후포항, 선원면 더리미 장어마을, 내가면 외포리, 양사면·하점면·교동도·석모도 등은 정확한 차량 주차 위치와 기사 접근·복귀 조건을 확인해야 합니다. 지역마다 기사 상주나 즉시 배차가 보장되는 것은 아닙니다.</p>'+
  '<ul>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224406966987" rel="noopener noreferrer">강화읍대리운전｜강화읍 맛집·시장·외곽 펜션 기존 원문</a></li>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224405882853" rel="noopener noreferrer">길상면대리운전｜온수리·초지리·장흥리·선두리 원문</a></li>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224404751909" rel="noopener noreferrer">화도면대리운전｜동막해수욕장·분오항·함허동천 원문</a></li>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224380144582" rel="noopener noreferrer">불은면·양도면대리운전｜캠핑장·건평항 원문</a></li>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224379337352" rel="noopener noreferrer">하점면대리운전｜기존 원문</a></li>'+
  '<li><a href="https://blog.naver.com/wjdtnr4757/224408166759" rel="noopener noreferrer">석모도 삼산면대리운전｜민머루해수욕장 원문</a></li>'+
  '</ul>'+
  '<p>표시된 요금은 운행 당시 금액입니다. 현재 요금과 배차 가능 시각은 출발지·도착지·예약 시간에 따라 확인해 주세요.</p>'+
  '<p><a href="/reviews/history/?kind=daeri&amp;q=%EA%B0%95%ED%99%94">강화 대리운전 실제 기록 더 찾기</a> · <a href="/fare/?service=daeri&amp;from=%EA%B0%95%ED%99%94%EA%B5%B0">강화군 출발 예상요금</a> · <a href="tel:18114294">전국 상담 1811-4294</a></p></section>':'';
 const nationwideVerifiedFirst=busanReviewPage?'':(reviewCards||historicalCards||'<section id="nationwide-review-first"><h2>'+esc(keyword)+' 공개 운행후기 확인</h2><p>이 지역에 해당하는 완료 운행기록이 현재 확인되지 않았습니다. 확인되지 않은 지역을 실제 후기처럼 표시하지 않습니다.</p><p><a href="/reviews/history/?kind='+kind+'">전체 완료 운행기록</a> · <a href="/fare/?service='+kind+'">예상요금 조회</a> · <a href="tel:18114294">1811-4294 상담</a></p></section>');
 const featureRide=kind==='taksong'?(verifiedTitleTrip||historicalTitleTrip):null;
 const featureIsVerified=Boolean(verifiedTitleTrip);
 const reviewFirstSummary=featureRide&&['시도','시','군','구'].includes(r.level)?'<section id="regional-taksong-review-first-20261113"><h2>'+esc(keyword)+' 실제 완료 후기 · 운행구간·거리(km)·배차정보</h2><article><h3>'+esc(featureRide.departure+' → '+featureRide.destination+' 자동차탁송 완료')+'</h3><p>실제 완료 운행기록 기준 · 운행일 '+esc(featureRide.date||'미기록')+' · 당시 요금 '+esc(featureRide.fare||'미기록')+'</p><p>배차현황: 과거 운행완료 기록 확인. 빠른배차·예약배차는 현재 출발지와 희망 시각을 상담한 뒤 가능 여부를 확인합니다. 과거 예약 형태와 배차 소요시간은 기록이 없으면 표시하지 않습니다.</p><p>원본에 실제 주행거리(km)가 없는 경우 지도 도로거리로 대체하지 않습니다. <a href="/fare/?service=taksong&amp;from='+encodeURIComponent(featureRide.departure)+'&amp;to='+encodeURIComponent(featureRide.destination)+'">이 구간 도로거리(km)·현재 예상요금 조회</a>는 당시 실주행거리와 다를 수 있습니다.</p><p><a href="'+(featureIsVerified?rideUrl(featureRide):'/reviews/history/'+featureRide.id+'/')+'">해당 운행 원본 후기 확인</a> · <a href="tel:18114294">빠른배차·예약배차 상담 '+PHONE+'</a></p></article></section>':'';
 // Lead with evidence-reviewed customer advice on 59 curated regional pages.
 // Do not elevate 2,535 source-light auto-expanded entries above local navigation.
 // Each source-backed section is rendered exactly once, never copied to new URLs.
 const reviewedContentFirst=priorityMeta
  ?priorityLocalGuide(r,kind)+naverFocus50Guide(r,kind)
  :'';
 const unreviewedFocusLater=priorityMeta?'':naverFocus50Guide(r,kind);
 const body=daeguTaksongGuide+taebaekTaksongHeader+sourceBackedLocalContext.render(r,kind,{esc})+sourceBackedLocalContextSecond.render(r,kind,{esc})+regionalQuickStart+sourceGuidanceBridge.province(r,kind)+gangwonPrioritySearch.section(r,kind,esc)+reviewedContentFirst+regionalLocalityChecklist+regionalJourneyNavigation(r,kind)+gangwonTourismDaeri.regionSection(r,kind)+gangwonFoodPortDaeri.section(r,kind)+gangwonZoneSeo.section(r,kind)+ruralDiscovery.section(r,kind)+gyeongnamServiceGuides.regionSection(r,kind)+jeonnamGwangjuServiceGuides.regionSection(r,kind)+jeonbukServiceGuides.regionSection(r,kind)+gyeongbukDaeguGuides.regionSection(r,kind)+chungnamDaejeonGuides.regionSection(r,kind)+chungbukInnovationGuides.regionSection(r,kind)+gyeonggiSouthHwaseoGuides.regionSection(r,kind)+gyeonggi27Guides.regionSection(r,kind)+chungnamPortGuides.regionSection(r,kind)+chungcheongGuides.regionSection(r,kind)+iksanBusongSeo.regionSection(r,kind)+gangnamYulhyeonSeo.regionSection(r,kind)+gangnamPremiumCorporate.regionSection(r,kind)+gangnamCEO.regionSection(r,kind)+gangnamPremiumIntercity.regionSection(r,kind)+exporterB2BSales.regionSection(r,kind)+sokchoRoutes.regionSection(r,kind)+nationwideTruckTaksong.regionSection(r,kind)+regionalCommercialVehicles.regionSection(r,kind)+touristDaeri.regionSection(r,kind)+unreviewedFocusLater+seoulEditorialLinks(r,kind)+southeastTaksongFocus+(priorityMeta?priorityEvidence+priorityBlogEvidence(r,kind)+regionalBlogLinks(r,kind)+routeKeywordPages.links(r,kind):routeKeywordPages.links(r,kind)+priorityLocalGuide(r,kind)+regionalBlogLinks(r,kind))+vehicleGuideLink(kind)+(priorityMeta?priorityServiceUseCases(r,kind):compactLocalTemplate?'':localIntentLinks)+'<section><nav aria-label="지역별 '+service+' 경로"><a href="/">홈</a> / <a href="/'+kind+'/">전국 '+service+'</a> / '+regionAncestors(r).map(a=>'<a href="'+servicePath(a,kind)+'">'+esc(seoRegionLabel(a))+' '+service+'</a>').join(' / ')+'</nav><h2>'+esc(keyword)+'</h2><h3>'+esc(name)+' '+service+' 전문 안내</h3><p>'+intro+'</p><p>기사 상주를 보장하지 않으며 배차 가능 여부는 상담 시 확인합니다.</p><p><a class="cta" href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(name)+'">'+service+' 예상요금 조회</a> <a class="cta" href="tel:18114294">전화 상담 '+PHONE+'</a></p></section>'+provinceServiceGuide(r,kind)+regionalIntentNav(r)+remoteRegionGuidance(r)+(await regionalQuoteLinks(r,kind))+routeGuides.regionSection(r)+neighborhoodStorySection(r,kind)+taebaekGuide+bookingGuide(kind,r)+(priorityMeta||compactLocalTemplate?'':aliasSection)+(priorityMeta&&matches.length?regionalUsage(r,kind):'')+'<section><h2>'+esc(name)+' '+(matches.length?'실제 완료 운행정보':service+' 상황별 이용 안내')+'</h2>'+(priorityMeta&&matches.length?'<p>상단에 표시된 확인 완료 사례에서 실제 출발·도착지와 당시 요금을 확인할 수 있습니다. 현재 견적은 별도 상담으로 안내합니다.</p><p><a href="/reviews/history/?kind='+kind+'">전체 운행기록 더 보기</a></p>':history)+'</section><section><h2>주변 지역 '+service+'</h2><ul>'+near+'</ul></section>'+hierarchyServiceLinks(r,kind)+'<section><h2>관련 서비스</h2><a href="'+servicePath(r,kind==='taksong'?'daeri':'taksong')+'">'+esc(name)+' '+(kind==='taksong'?'대리운전':'탁송')+'</a></section>';
 // Nationwide service-brand cards dynamically imprint the exact locality and service.
 // These are branded templates, not purported photographs of the city or a completed trip.
 const regionImagePath=cardPngPath(r.slug,kind);
 const imageUrl=regionImagePath?'https://'+host+regionImagePath:null;
 const displayBrand=seoRegionLabel(r)+(kind==='taksong'?'탁송':'대리운전');
 const gangwonCardContext=r.full_name==='강원특별자치도 정선군 사북읍'?' · 강원랜드 주변':r.full_name==='강원특별자치도 평창군 진부면'?' · 진부역·오대산 주변':'';
 const card=regionImagePath?'<figure class="regional-responsive-card" style="width:100%;max-width:700px;margin:16px auto;text-align:center"><a href="'+regionImagePath+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(name)+' '+service+' 지역명 맞춤 명함 이미지 크게 보기"><picture><source type="image/webp" srcset="'+cardPreviewWebpPath(r.slug,kind)+'"><img src="'+regionImagePath+'" alt="'+esc(displayBrand+gangwonCardContext)+' 지역명 맞춤 명함 · 안내용 그래픽 · 상담 1811-4294" width="1200" height="800" loading="eager" fetchpriority="high" decoding="async" style="display:block;width:100%;max-width:100%;height:auto;border-radius:12px"></picture></a></figure>':'';
 const pageUrl='https://'+host+servicePath(r,kind);
 const imageId=imageUrl+'#image';
 const imageData=JSON.stringify({'@context':'https://schema.org','@graph':[{'@type':'WebPage','@id':pageUrl,url:pageUrl,name:searchTitle,description:searchDesc,inLanguage:'ko-KR',breadcrumb:{'@id':pageUrl+'#breadcrumb'},about:{...regionalService,name:displayBrand+' 이용 안내'},...(imageUrl?{primaryImageOfPage:{'@id':imageId}}:{})},...(imageUrl?[{'@type':'ImageObject','@id':imageId,contentUrl:imageUrl,url:imageUrl,name:displayBrand+gangwonCardContext+' 지역별 대표 이미지',caption:displayBrand+gangwonCardContext+' 대표전화 '+PHONE,width:1200,height:800,encodingFormat:'image/png'}]:[]),{'@type':'BreadcrumbList','@id':pageUrl+'#breadcrumb',itemListElement:crumbItems}]}).replace(/</g,'\\u003c');
 const cardEvidencePilotPaths=new Set(["/daeri/gyeonggi/uijeongbu-si/geumo-dong/","/daeri/gyeongbuk/gyeongsan-si/okgok-dong/","/daeri/gyeonggi/yeoju-si/jeombong-dong/","/taksong/jeonnam/muan-gun/ilro-eup/","/taksong/gyeonggi/gimpo-si/haseong-myeon/","/taksong/gyeonggi/yangju-si/jangheung-myeon/","/taksong/gyeonggi/uijeongbu-si/yonghyeon-dong/","/taksong/gyeongnam/gimhae-si/hwamok-dong/","/taksong/gangwon/jeongseon-gun/nam-myeon/","/taksong/jeonnam/haenam-gun/hwawon-myeon/","/taksong/chungnam/dangjin-si/sucheong-dong/","/taksong/gyeongnam/changnyeong-gun/changnyeong-eup/","/daeri/gyeonggi/bucheon-si/sosa-gu/simgokbon-dong/","/daeri/gyeonggi/paju-si/adong-dong/","/daeri/gyeongbuk/gumi-si/hwangsang-dong/","/daeri/gyeonggi/goyang-si/ilsanseo-gu/deoki-dong/","/daeri/gyeonggi/yeoncheon-gun/baekhak-myeon/","/daeri/gwangju/seo-gu/mareuk-dong/","/daeri/gwangju/nam-gu/bangrim-dong/","/daeri/gyeonggi/pyeongtaek-si/ichung-dong/","/daeri/chungnam/gongju-si/useong-myeon/","/taksong/gyeonggi/bucheon-si/ojeong-gu/gogang-dong/","/daeri/gyeonggi/hwaseong-si/byeongjeom-gu/jinan-dong/","/taksong/gyeonggi/pyeongtaek-si/seojeong-dong/","/taksong/incheon/ganghwa-gun/hajeom-myeon/","/taksong/seoul/jongro-gu/sinmunro1ga/","/taksong/gyeonggi/yangju-si/gwangjeok-myeon/","/taksong/seoul/yongsan-gu/galwol-dong/","/daeri/gyeonggi/osan-si/segyo-dong/","/daeri/gyeonggi/bucheon-si/ojeong-gu/gogang-dong/","/daeri/chungnam/seosan-si/unsan-myeon/","/taksong/gyeonggi/uijeongbu-si/sangok-dong/","/daeri/gyeonggi/hwaseong-si/dongtan-gu/cheonggye-dong/","/daeri/gyeonggi/seongnam-si/sujeong-gu/sujin-dong/","/daeri/gyeonggi/siheung-si/baegot-dong/","/daeri/gyeonggi/suwon-si/gwonseon-gu/gwonseon-dong/","/daeri/incheon/seohae-gu/geomam-dong/","/daeri/jeonnam/naju-si/daeho-dong/","/taksong/gangwon/chuncheon-si/onui-dong/","/taksong/gangwon/wonju-si/hakseong-dong/","/taksong/gyeongbuk/uljin-gun/uljin-eup/","/taksong/gyeongbuk/yeongdeok-gun/yeonghae-myeon/","/taksong/gyeonggi/ansan-si/sangrok-gu/sa-dong/","/taksong/gyeonggi/anyang-si/dongan-gu/bisan-dong/","/taksong/gyeonggi/paju-si/geumchon-dong/","/taksong/gyeonggi/paju-si/sangjiseok-dong/","/taksong/gyeonggi/siheung-si/mokgam-dong/","/taksong/gyeongnam/jinju-si/sinan-dong/","/taksong/jeonbuk/wanju-gun/bongdong-eup/","/taksong/jeonnam/hwasun-gun/hwasun-eup/","/daeri/chungbuk/chungju-si/hoam-dong/","/daeri/gyeonggi/yongin-si/suji-gu/jukjeon-dong/","/daeri/incheon/seohae-gu/sinhyeon-dong/","/taksong/busan/gijang-gun/gijang-eup/","/taksong/gyeonggi/ansan-si/sangrok-gu/i-dong/","/taksong/gyeonggi/bucheon-si/ojeong-gu/samjeong-dong/","/taksong/gyeonggi/gimpo-si/gochon-eup/","/taksong/gyeonggi/namyangju-si/pyeongnae-dong/","/taksong/gyeonggi/siheung-si/baegot-dong/","/taksong/gyeongnam/milyang-si/sangnam-myeon/","/taksong/seoul/mapo-gu/sangsu-dong/","/taksong/seoul/songpa-gu/samjeon-dong/"]);
 const cardEvidenceContext=cardEvidencePilotPaths.has(servicePath(r,kind))?ownerReview.cardContext(r,kind):'';
 const caption='<figcaption style="text-align:center">'+esc(displayBrand)+' · 출발지·도착지 확인 후 '+(kind==='taksong'?'자동차탁송':'대리운전')+' 상담 · <a href="tel:18114294">'+PHONE+'</a>'+dispatchNotice(kind)+cardEvidenceContext+'</figcaption>';
 const visibleCard=card?card.replace('</figure>',caption+'</figure>'):'';
 const jejuLead=jejuSearchPage?jejuTaksongBlogEditorial():'';
 const gangwonArchiveLead=kind==='taksong'&&r.name==='강원특별자치도'?'<section id="gangwon-source-archive" aria-labelledby="gangwon-source-archive-heading"><h2 id="gangwon-source-archive-heading">강원도탁송 영동·영서 실제 블로그 글과 차량 인수 안내</h2><p>영동의 속초·양양·주문진·강릉·동해·삼척, 영서의 춘천·원주·홍천·횡성·평창·정선은 차량 인수 위치와 기사 복귀 여건이 서로 다릅니다. 별도 지역 홍보글을 반복하기보다 실제 공개된 원문과 주차장·인계 준비사항을 함께 확인할 수 있도록 정리했습니다.</p><p><a href="/blog/archive/gangwon-taksong/">강원도탁송 영동·영서 블로그 자료실 읽기</a> · <a href="/blog/archive/mountain-cycle/">설악산 종주 차량회수 관련 글</a> · <a href="tel:18114294">전국탁송 상담 1811-4294</a></p></section>':'';
 const jejuPageSchema=jejuSearchPage?JSON.stringify({
  '@context':'https://schema.org',
  '@graph':[
   {'@type':'WebPage','@id':pageUrl,url:pageUrl,name:searchTitle,description:searchDesc,inLanguage:'ko-KR',
    breadcrumb:{'@id':pageUrl+'#breadcrumb'},
    primaryImageOfPage:{'@type':'ImageObject',url:imageUrl,contentUrl:imageUrl,
     name:'제주도탁송 지역명 맞춤 명함',width:1200,height:800,encodingFormat:'image/png'},
    about:{...regionalService,name:'제주탁송'}},
   {'@type':'BreadcrumbList','@id':pageUrl+'#breadcrumb',itemListElement:crumbItems}
  ]
 }).replace(/</g,'\\u003c'):'';
 const jejuContact=jejuSearchPage?'<section id="jeju-dedicated-contact"><h2>제주탁송 대표번호 1877-5245</h2><p>제주도 차량 선적·항구 인계 및 육지 연계 탁송은 제주탁송 전용 번호로 상담해 주세요.</p><p><a class="cta" href="tel:18775245">제주탁송 전화 상담 1877-5245</a></p></section>':'';
 // GEO/AEO: nationwide answer-first guidance for every valid administrative region.
 // Keep sparse neighborhood pages' existing noindex rules and avoid fabricated rides, mileage or dispatch promises.
 const regionalAnswerFirst=require('./lib/regional-answer-v2.cjs').render({r,kind,keyword,name,priorityByKey,focus50Info,localityEvidenceGuide,bookingPlace,pickupAnswer,pickupAnswerId,esc,publicEvidence,rideFareUrl,reviewedLocalMeta,regionalPrimaryQuoteForm});
 const rendered=layout(searchTitle,searchDesc,regionalAnswerFirst+(busanReviewPage?'':ownerReview.regional(r,kind))+regionalEvidenceJourneys.render(r,kind)+gangwonLocalSeo.section(r,kind)+gijangDeepSeo.section(r,kind)+haeundaeLocalSeo.section(r,kind)+reviewFirstSummary+busanReviewLead+(busanReviewPage?ownerReview.regional(r,kind):'')+regionalAreaIdentity(r,kind)+ownerActivity.regional(r,kind)+southeastLocalSeo.section(r,kind,{hasVerifiedRide:publicEvidence.length>0})+southeastFiveSeo.section(r,kind,{hasEvidence:southeastHasEvidence})+priorityOriginalSourceMarkup(r.full_name,kind)+prioritySearchQuestionMarkup(r.full_name,kind)+'<script type="application/ld+json">'+(jejuSearchPage?jejuPageSchema:imageData)+'</script>'+innovationCityPanel(r,kind)+innovationCity100Panel(r,kind)+metroLongDistancePanel(r,kind,publicEvidence)+(r.level==='시도'?metroLongDistanceDirectory(kind,r.full_name):municipalFocusDiscovery(r,kind))+routeRecoveryRegionalDiscovery(r,kind)+regionalDecisionPanel(r,kind,publicEvidence,ownerCompletedReference)+reviewedProvinceMunicipalDiscovery(r,kind)+nationwideExplorer.localServiceMenu(r,kind)+(ganghwaReviewPage?'':ganghwaLocalIntent.section(r,kind)) +ganghwaReviewLead+ganghwaArchiveTable+regionHistoryAllLink+(busanReviewPage||ganghwaReviewPage?'':nationwideVerifiedFirst)+(ganghwaReviewPage?ganghwaLocalIntent.section(r,kind):'')+visibleCard+(jejuSearchPage?jejuContact:'')+(compactLocalTemplate?'':(priorityOriginalsByKey.has(kind+'|'+r.full_name)&&r.full_name!=='부산광역시 기장군'?blogKeywordGuide:companySection+blogKeywordGuide))+priorityKeywordGuide+body.replace('</section>','</section>'+jejuLead+gangwonArchiveLead)+(kind==='taksong'&&!compactLocalTemplate?'<section><h2>'+esc(name)+' 자동차 정비·관리 업체 차량탁송</h2><p>공업사·모터스·정비소 입고와 출고, 자동차검사소 방문, 디테일링·손세차·광택·유리막코팅 업체 방문, 썬팅·블랙박스·내비게이션·PPF·랩핑 시공업체 방문을 위한 운행 가능한 차량의 이동을 상담합니다. 해당 정비·검사·시공을 직접 제공하거나 특정 업체와 제휴한다는 의미는 아닙니다.</p><p>차량 인수 장소, 업체 주소, 예약 시각, 차종, 차량 키 인계 방법을 알려주세요. 운행할 수 없는 차량은 별도 견인이 필요할 수 있습니다.</p><p><a href="/fare/?service=taksong">자동차탁송 예상요금 조회</a> · <a href="/taksong/">전국 자동차탁송 안내</a></p></section>':'')+verifiedScrapyardSection(r,kind)+verifiedRepairShopSection(r,kind)+(compactLocalTemplate?'':keywordEngine.regionSection(r,kind))+(kind==='taksong'&&r.name==='제주특별자치도'?'<section><h2>서울·대구 출발 제주탁송 예상요금</h2><p>아반떼급·월~토·목포항 경유·제주항 인수 기준 계산 예시: 서울역 출발 약 275,000원, 대구시청 출발 약 220,000~250,000원. 2026년 10월 25일 조회 기준 참고금액이며, 제주항 이후 이동과 주유·통행·대기 등 비용은 상담으로 확인합니다.</p><p><a class="cta" href="/fare/jeju/">육지 탁송료 + 차량 선적비 합산 계산 →</a></p></section>':''),pageUrl,imageUrl,regionalFooterIdentity(r,kind));
 // The shared site footer and regional template use the national phone. Change only the Jeju taksong response;
 // do not edit any saved trip records, other provinces, or original Naver post titles.
 // Show useful local service information and a phone CTA before a generic promotional card.
 // Keep the regional card close to the first guide and let it fit mobile widths.
 const dualFare=regionalDualFarePanel(r,kind,publicEvidence);
 const regionalScenery=regionalScenicPhotos.render(r)+require('./lib/regional-vehicle-photos.cjs').render(r,kind,esc);
 const cardWithNewPanels=visibleCard?visibleCard.replace('loading="eager" fetchpriority="high"',(priorityMeta||r.level==='시도')?'loading="eager" fetchpriority="high"':'loading="lazy" decoding="async"')+dualFare+regionalScenery:dualFare+regionalScenery;
 // Keep the verified Busan review-first section within the permitted leading content.
 const reviewAnchor=rendered.indexOf('id="busan-taksong-real-review-first-20261104"');
 const reviewEnd=reviewAnchor>=0?rendered.indexOf('</section>',reviewAnchor):-1;
 const imageAfterContent=reviewEnd>=0
  ?(visibleCard?rendered.replace(visibleCard,''):rendered).replace(/(<section\b[^>]*\bid="busan-taksong-real-review-first-20261104"[^>]*>[\s\S]*?<\/section>)/,match=>match+cardWithNewPanels)
  :(visibleCard?placeRegionalCardAfterIntro(rendered,visibleCard,cardWithNewPanels):rendered.replace('<main>','<main>'+cardWithNewPanels));
 // Keep the regional OG thumbnail fully described and dimensioned for crawlers.
 const mobileCardMeta=regionImagePath?'<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="800"><meta property="og:image:alt" content="'+esc(displayBrand+gangwonCardContext)+' 지역별 차량 서비스 명함 이미지">':'';
 const imageWithMetadata=mobileCardMeta?imageAfterContent.replace('</head>',mobileCardMeta+'</head>'):imageAfterContent;
 // Let mobile browsers defer painting long below-the-fold guide sections while
 // keeping the canonical HTML and links available to crawlers and non-JS users.
 const mobilePaintStyle='<style id="regional-mobile-paint-budget-20261107">@supports (content-visibility: auto){main>section:nth-of-type(n+4){content-visibility:auto;contain-intrinsic-size:auto 360px}}@media(max-width:600px){.regional-responsive-card img{max-width:100%;height:auto}.nationwide-subareas-20261107{overflow-wrap:anywhere}}</style>';
 const reviewedPickupHtml=reviewedVillagePickup(r,kind);
 const paintOptimized=imageWithMetadata.replace('</main>',()=>reviewedPickupHtml+'</main>').replace('</head>',mobilePaintStyle+'</head>');
 // Avoid adding templated village-level pages without specific confirmed trips to the search index.
 // These URLs remain navigable; verified local trips and all priority hubs stay indexable.
 const pickupGuide=hasReviewedVillageServiceGuide(r,kind);
 const sparseVillage=r.level==='리'&&!priorityMeta&&!historicalMatches.length&&!matches.length;
 const crawlerReady=sparseVillage&&!pickupGuide?paintOptimized.replace('<meta name="robots" content="index,follow,max-image-preview:large">','<meta name="robots" content="noindex,follow">'):paintOptimized;
 return jejuSearchPage?crawlerReady.replaceAll('1811-4294','1877-5245').replaceAll('18114294','18775245'):crawlerReady;
}
function remoteRegionGuidance(r){
 const full=r.full_name||'',names=[
  ['울진','경상북도','울진·동해안 구간은 기사 접근 거리와 운행 후 복귀 교통편을 함께 확인해야 합니다. 외곽 출발은 사전 예약을 권합니다.'],
  ['영덕','경상북도','영덕 해안·외곽 구간은 기사 수급과 복귀 동선에 따라 배차 조건이 달라질 수 있습니다.'],
  ['고성','강원','강원 고성은 접경·외곽 지역 출발 위치에 따라 기사 이동시간과 복귀 교통편을 확인해야 합니다. 경남 고성과는 별도 지역입니다.'],
  ['거제','경상남도','거제 지역은 실제 차량 위치와 육지 방향 복귀 동선을 확인한 뒤 배차 가능 여부를 안내합니다.'],
  ['완도','전라남도','완도 지역은 섬·연륙 구간과 기사 복귀 이동 조건을 확인해야 하므로 예약 시간을 여유 있게 상담하세요.'],
  ['해남','전라남도','해남 외곽 지역은 기사 접근과 운행 후 복귀 교통편이 요금 및 배차에 영향을 줄 수 있습니다.']
 ];
 const match=names.find(([name,province])=>full.includes(province)&&full.includes(name));
 if(!match)return '';
 return '<section><h2>'+esc(full)+' 장거리탁송·대리운전 지역별 배차 안내</h2><p>'+esc(match[2])+'</p><p>이 지역은 요금계산기에서 기본 거리별 참고요금에 임시 지역 보정 20%를 적용할 수 있습니다. 장거리 대리운전은 탁송 참고요금 대비 약 30% 가산해 추정합니다. 요금과 배차 가능 여부는 실제 출발지·도착지와 시간대에 따라 달라집니다.</p><p><a href="/fare/">대리운전·탁송 예상요금 조회 →</a></p></section>';
}
function placeRegionalCardAfterIntro(page,originalCard,visibleCard=originalCard){
 if(!originalCard)return page;
 const without=page.includes(originalCard)?page.replace(originalCard,''):page;
 const start=without.indexOf('<main>');
 const finish=without.indexOf('</section>',start);
 // Keep the first booking-information section ahead of the regional image.
 // The image follows immediately, rather than appearing below a long article.
 if(start>=0&&finish>start){
  const at=finish+'</section>'.length;
  return without.slice(0,at)+visibleCard+without.slice(at);
 }
 return without.replace('<main>','<main>'+visibleCard);
}
function serviceTopicDiscoveryLinks(showDetail=false){
 // Link to existing canonical service guides; supplied competitor URLs are research examples, not content sources.
 const topics=serviceTopicBenchmark.entries.filter(x=>x.featured!==false);
 const detailTopics=serviceTopicBenchmark.entries.filter(x=>x.featured===false);
 const featured='<ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;list-style:none;padding:0">'+topics.map(x=>'<li style="border:1px solid #dce7f4;padding:13px;border-radius:10px;background:#f8fbff"><a href="'+esc(x.targetPath)+'"><strong>'+esc(x.label)+'</strong></a><p style="margin:5px 0 0">'+esc(x.description)+'</p></li>').join('')+'</ul>';
 const categories=['산행','자전거','공항','기업','지역','숙박'];
 const detail=showDetail?'<div id="service-topic-deep-links"><h3>산행·자전거·공항·지역·숙박시설 상세 안내</h3><p>아래 링크는 각 이용 상황과 가장 가까운 기존 대표 페이지를 연결합니다. 해당 장소의 배차 실적을 의미하지 않으며 미검증 지역의 색인 확대를 주장하지 않습니다.</p>'+categories.map(c=>'<section aria-label="'+esc(c)+' 상세 서비스"><h3>'+esc(c)+' 관련 안내</h3><ul>'+detailTopics.filter(x=>x.category===c).map(x=>'<li><a href="'+esc(x.targetPath)+'">'+esc(x.label)+'</a> — '+esc(x.description)+(x.relatedPath?' · <a href="'+esc(x.relatedPath)+'">관련 서비스 상세 안내</a>':'')+'</li>').join('')+'</ul></section>').join('')+'</div>':'<p><a href="/coverage/#service-topic-deep-links">산행·자전거·공항·지역·펜션 상세 검색 안내 전체 보기</a></p>';
 return '<section id="service-topic-discovery-20261116" aria-label="전국대리운전 서비스 주제별 안내"><h2>자동차탁송·대리운전 주제별 이용 안내</h2><p>차량탁송·장거리·공항·기업·골프·펜션과 주요 지역 서비스를 구분했습니다. 아래 주소는 서비스 안내이며 기사 상주나 해당 지역의 완료 운행을 의미하지 않습니다. 현재 요금과 실제 배차는 상담 후 확인합니다.</p>'+featured+detail+'<p><a href="/fare/">예상요금 조회</a> · <a href="/region/">전국 읍·면·동 검색</a> · <a href="tel:18114294">전화 상담 1811-4294</a></p></section>';
}
let cachedNationwideCoverage;
function nationwideCoveragePage(){
 if(cachedNationwideCoverage)return cachedNationwideCoverage;
 const host=process.env.PUBLIC_HOST||'jeongukdaeri.kr';
 const provinces=regions.filter(r=>r.level==='시도');
 const unique=new Set(provinces.map(x=>x.full_name));
 if(provinces.length!==17||unique.size!==17)throw Error('Nationwide coverage must preserve 17 provinces');
 const cards=provinces.map(r=>{
  const nearby=childrenByParent.get(r.slug)||[];
  const children=nearby.filter(x=>x.name!=='(직할)'&&x.name!=='직할').slice(0,6).map(x=>'<a href="'+servicePath(x,'taksong')+'">'+esc(x.name)+'탁송</a>').join(' · ');
  const localProfile=provinceServiceProfiles[r.name];
  if(!localProfile)throw Error('Missing unique nationwide province guidance: '+r.name);
  return '<article style="border:1px solid #cbd8ea;border-radius:12px;padding:15px;background:#fff"><h2>'+esc(seoRegionLabel(r))+' 탁송·대리운전</h2><p><strong>'+esc(localProfile[0])+'</strong> · '+esc(localProfile[1])+'</p><p>지역별 서비스 안내이며 기사 상주·실제 운행완료를 보장하지 않습니다.</p><p><a href="'+servicePath(r,'taksong')+'">지역 자동차탁송 안내</a> · <a href="'+servicePath(r,'daeri')+'">대리운전 안내</a></p><p>'+children+'</p><p><strong>탁송:</strong> <a href="/reviews/history/?region='+encodeURIComponent(r.slug)+'&amp;kind=taksong">확인된 완료기록</a> · <a href="/fare/?service=taksong&amp;from='+encodeURIComponent(r.full_name)+'">예상요금</a></p><p><strong>대리운전:</strong> <a href="/reviews/history/?region='+encodeURIComponent(r.slug)+'&amp;kind=daeri">확인된 완료기록</a> · <a href="/fare/?service=daeri&amp;from='+encodeURIComponent(r.full_name)+'">예상요금</a></p></article>';
 }).join('');
 // Visible, server-rendered discovery links: only priority regions backed by preserved
 // canonical completed rides. Links point to both the service page and the original record.
 const coverageSeen=new Set();
 const verifiedCoverage=priorityRegionalPages.flatMap(p=>{
  const r=regionByFullName.get(p.region);
  if(!r||!['시도','시','군','구'].includes(r.level)||!['taksong','daeri'].includes(p.kind))return [];
  const url=servicePath(r,p.kind);
  if(coverageSeen.has(url))return [];
  const ride=indexableHistoricalRides.find(x=>x.service===p.kind&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개'&&matchingHistoryRegion(x,r,regions));
  if(!ride)return [];
  coverageSeen.add(url);
  return [{url,province:r.full_name.split(' ')[0],label:seoRegionLabel(r)+(p.kind==='taksong'?'자동차탁송':'대리운전'),ride}];
 }).slice(0,36);
 // Fill geographic gaps with an existing provincial service and its original trip.
 // Preserve the curated locality links and prefer transport where both services have evidence.
 const coveredProvinces=new Set(verifiedCoverage.map(entry=>entry.province));
 for(const province of provinces){
  if(verifiedCoverage.length>=36)break;
  if(coveredProvinces.has(province.full_name))continue;
  const candidates=[province,...(childrenByParent.get(province.slug)||[]).filter(r=>['시','군','구'].includes(r.level))];
  for(const kind of ['taksong','daeri']){
   let locality;
   const ride=indexableHistoricalRides.find(row=>{
    if(row.service!==kind||!row.departure||!row.destination||[row.departure,row.destination].includes('지역 비공개'))return false;
    locality=candidates.find(r=>matchingHistoryRegion(row,r,regions));
    return Boolean(locality);
   });
   if(!ride)continue;
   verifiedCoverage.push({url:servicePath(locality,kind),label:locality.full_name+' '+(kind==='taksong'?'자동차탁송':'대리운전'),ride});
   break;
  }
 }
 const verifiedCoverageHtml=verifiedCoverage.length
  ?'<section id="verified-coverage-crawl-links"><h2>실제 완료 운행기록이 있는 주요 지역 서비스</h2><p>아래 지역은 보존된 완료 운행기록과 지역명을 대조해 선별했습니다. 운행기록은 과거 사실이며 현재 배차·요금을 보장하지 않습니다.</p><ul>'+verifiedCoverage.map(x=>'<li><a href="'+esc(x.url)+'">'+esc(x.label)+' 예약·지역 안내</a> · <a href="/reviews/history/'+encodeURIComponent(x.ride.id)+'/">'+esc(x.ride.date+' '+x.ride.departure+' → '+x.ride.destination+' 당시 완료기록')+'</a></li>').join('')+'</ul></section>'
  :'';
 const body='<section id="nationwide-seventeen-province-coverage-20261105"><h1>전국 17개 시·도 자동차탁송·대리운전 지역별 안내</h1><p>서울·경기·인천부터 강원·충청·호남·영남·제주까지 실제 행정구역으로 찾을 수 있습니다. 아래 연결은 서비스 안내이며 해당 지역 운행 실적을 의미하지 않습니다. 실제 완료 운행은 각 지역 후기 화면에서 별도로 확인합니다.</p><p><a href="/region/innovation-cities/">세종·지방 혁신도시 상세 안내</a> · <a href="/reviews/history/">전국 2,591건 운행내역</a> · <a href="/fare/">출발·도착 예상요금</a> · <a href="tel:18114294">예약상담 1811-4294</a></p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px">'+cards+'</div></section>'+verifiedCoverageHtml+serviceTopicDiscoveryLinks(true);
 const coverageUrl='https://'+host+'/coverage/';
 const coverageDescription='전국 17개 시·도 자동차탁송·대리운전 서비스를 지역별로 찾아보세요. 서울·경기·인천·강원·충청·호남·영남·제주 출발지와 도착지별 안내, 실제 완료 운행기록과 당시 요금, 예상요금 조회 및 예약 시 차량 인수·인계 확인사항을 제공합니다.';
 const coverageJsonLd=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:'전국 17개 시·도 탁송·대리운전 지역 안내',url:coverageUrl,description:coverageDescription,inLanguage:'ko-KR',isPartOf:{'@type':'WebSite',name:SITE_NAME,url:'https://'+host+'/'}}).replace(/</g,'\\u003c');
 return cachedNationwideCoverage=layout('전국 17개 시·도 탁송·대리운전 지역 안내',coverageDescription,'<script type="application/ld+json">'+coverageJsonLd+'</script>'+body,coverageUrl);
}
function regionPage(r){
 const fullName=regionalAreaHierarchy(r).map(x=>x.name).join(' ')||r.full_name||r.name;
 const full=esc(fullName),short=esc(r.name),context=esc(regionContext(r));
 const ancestors=regionalAreaHierarchy(r);
 const breadcrumb='<nav aria-label="지역 경로"><a href="/region/">전국 지역</a> / '+ancestors.map((x,i)=>i===ancestors.length-1?'<strong>'+esc(x.name)+'</strong>':'<a href="'+canonical(x.slug)+'">'+esc(x.name)+'</a>').join(' / ')+'</nav>';
 const title=fullName+' 대리운전·탁송 | '+shortPlace(r.name)+' 대리운전·탁송 상담';
 const localReviewLinks=localReviewHubSlugs.has(r.slug)?'<section><h2>'+full+' 후기·운행기록 우선 확인</h2><ul>'+Object.entries(require('./lib/review-first-500').names).map(([kind,label])=>'<li><a href="/reviews/local/'+kind+'/'+r.slug+'/">'+full+' '+esc(label)+' 후기·예약 안내</a></li>').join('')+'</ul></section>':'';
 const serviceLinks='<section><h2>지역별 서비스 상세 안내</h2><p><a href="'+servicePath(r,'daeri')+'">'+full+' 대리운전</a> · <a href="'+servicePath(r,'taksong')+'">'+full+' 탁송</a> · <a href="/places/">펜션·캠핑장·관광지·행사장 등 장소별 안내</a> · <a href="/taksong/types/">렉카·암롤·윙바디 등 차종별 탁송</a></p></section>';
 const shortDaeri=r.name.replace(/(특별자치시|특별시|광역시|특별자치도|자치시|시|군|구)$/,'')+'대리';
 const localDaeri=r.name+'대리';
 const qualifiedDaeri=fullName+' 대리';
 const intro=fullName+' 대리운전·탁송, '+shortPlace(r.name)+' 대리운전·탁송 상담 안내. 정식 행정구역명과 간략 지역명을 함께 안내합니다. 출발지와 도착지, 차종, 예약 시간에 따라 기사 배차 가능 여부와 요금이 달라집니다. 전국대리운전·24시탁송·장거리 서비스도 상담합니다.';
 const matches=verifiedRides.filter(x=>tripMatchesRegion(x,r)).slice(0,12);
 // Archived completed dispatches are independently preserved in the historical
 // inventory. A village must not get noindex merely because its documented
 // archived ride was never copied into the smaller public/verified ride feed.
 const archivedVillageTrips=r.level==='리'
  ?[...new Map([...regionalServiceEvidence(r,'taksong'),...regionalServiceEvidence(r,'daeri')]
     .map(ride=>[ride.id,ride])).values()].slice(0,8)
  :[];
 const archivedVillageEvidence=archivedVillageTrips.length
  ?'<section id="archived-village-ride-evidence"><h2>'+esc(fullName)+' 실제 완료 운행기록</h2>'+
   '<p>아래 기록은 보존된 과거 운행정보입니다. 현재 배차 여부나 요금은 별도 상담 후 확인합니다.</p><ul>'+
   archivedVillageTrips.map(ride=>'<li><a href="/reviews/history/'+esc(ride.id)+'/">'+
    esc(ride.departure+' → '+ride.destination+' · '+(ride.service==='taksong'?'탁송':'대리운전')+' · '+ride.date)+
    '</a></li>').join('')+'</ul></section>'
  :'';
 const records=matches.length?'<ul>'+matches.map(x=>'<li>'+esc([x.date,x.departure+' → '+x.destination,x.fare].filter(Boolean).join(' · '))+'</li>').join('')+'</ul>':regionalUsage(r,'taksong')+'<p><a href="'+servicePath(r,'daeri')+'">'+esc(fullName)+' 대리운전 이용 안내 보기</a></p>';
 const children=nationwideExplorer.childrenFor(r);
 const parent=r.parent_slug?bySlug.get(r.parent_slug):null;
 const visibleParent=ancestors.length>1?ancestors.at(-2):null;
 const serviceTip=({시도:'광역권 이동은 출발 시·군·구와 도착 시·군·구를 함께 알려주시면 상담에 도움이 됩니다.',시:'시내와 외곽의 기사 이동 거리가 다를 수 있어 출발 지점을 구체적으로 알려주세요.',군:'읍·면 지역은 기사 복귀 교통편이 제한될 수 있으므로 희망 출발 시간을 미리 알려주세요.',구:'같은 구 안에서도 번화가와 주거지의 출발 여건이 다를 수 있어 상세 주소가 필요합니다.',읍:'읍 소재지와 외곽 마을의 출발 조건이 다를 수 있으므로 도로명주소 또는 인근 건물을 알려주세요.',면:'면 지역은 야간에 기사 접근 및 복귀 이동이 어려울 수 있으므로 사전 상담을 권합니다.',동:'같은 동에서도 건물 출입구나 주차장 위치에 따라 인수 장소가 달라질 수 있습니다.',리:'리 단위 마을은 주소만으로 위치가 모호할 수 있으므로 진입로·주차 위치와 가까운 지점을 알려주세요.'})[r.level]||'출발 위치를 자세히 알려주세요.';
 const siblingList=parent?(childrenByParent.get(parent.slug)||[]).filter(x=>x.slug!==r.slug).slice(0,8):[];
 const localGuide='<section><h2>'+full+' 출발지 확인 안내</h2><p>'+esc(serviceTip)+'</p><p>지역 구분: '+esc(ancestors.map(x=>x.name).join(' → '))+'</p><p>상담 시 출발 주소와 목적지, 희망 시간, 차량 종류를 알려주시면 조건을 확인할 수 있습니다. 실제 배차 가능 여부는 확인 후 안내합니다.</p></section>';
 const bookingSection='<section><h2>'+full+' 대리운전·탁송 예약 · 예상요금 · 빠른배차 안내</h2><h3>'+full+' 예약 방법</h3><p>출발지와 도착지, 이용 날짜와 시간, 차량 종류를 알려주시면 대리운전 또는 탁송 예약 상담을 진행합니다. 인수·인계 장소와 경유지, 장거리·야간 여부도 함께 확인합니다.</p><h3>'+full+' 예상요금 확인</h3><p>예상요금은 실제 도로거리, 이동 시간, 기사 접근·복귀 조건, 차량 상태, 통행료 및 예약 시간에 따라 달라질 수 있습니다. 홈페이지 참고요금 계산기를 이용할 수 있으며, 최종 요금은 상담 후 안내합니다.</p><p><a href="/fare/?from='+encodeURIComponent(fullName)+'&service=taksong">'+full+' 출발 탁송요금 조회 →</a> · <a href="/fare/?from='+encodeURIComponent(fullName)+'&service=daeri">'+full+' 출발 대리운전 요금 조회 →</a></p><h3>'+full+' 빠른배차 문의</h3><p>정확한 출발 주소와 주차 위치, 희망 출발 시각을 알려주시면 배차 가능 여부를 신속히 확인하는 데 도움이 됩니다. 야간·외곽·장거리에서는 기사 수급에 따라 지연될 수 있으며 즉시 배차는 보장되지 않습니다.</p><p><a class="cta" href="tel:18114294">예약·요금·빠른배차 상담 '+PHONE+'</a></p></section>';
 const areaGuide=localAreaGuides[r.name];
 const localAreaSection=areaGuide?'<section><h2>'+full+' 대리운전·탁송 인근 지역 연결 안내</h2><p>'+esc(areaGuide.description)+'</p><p>주요 출발지: '+areaGuide.places.map(esc).join(' · ')+'</p><h3>인근 지역 이동 상담</h3><ul>'+areaGuide.nearby.map(name=>{const candidates=regions.filter(x=>x.name===name);const sameParent=candidates.find(x=>x.parent_slug===r.parent_slug&&x.slug!==r.slug);const sameProvince=candidates.find(x=>x.full_name.startsWith(fullName.split(' ')[0]+' ')&&x.slug!==r.slug);const dest=sameParent||sameProvince||(candidates.length===1?candidates[0]:null);return '<li>'+(dest?'<a href="'+canonical(dest.slug)+'">'+esc(name)+' 대리운전·탁송</a>':esc(name+' 대리운전·탁송'))+'</li>'}).join('')+'</ul><p>지역별 실제 배차 가능 여부와 요금은 상담 후 확인하며 해당 지역에 기사가 상주한다는 뜻은 아닙니다.</p></section>':'';
 const nearby=siblingList.length?'<section><h2>'+esc(regionalAreaHierarchy(parent).map(x=>x.name).join(' '))+'의 다른 지역 안내</h2><ul>'+siblingList.map(x=>'<li><a href="'+canonical(x.slug)+'">'+esc(x.name)+' 대리운전·탁송</a></li>').join('')+'</ul></section>':'';
 const scenarioByLevel={
 시도:[['광역권 장거리 차량 이동','출발 시·군·구와 도착 시·군·구가 확정된 차량 이동은 실제 주행거리뿐 아니라 기사 복귀 동선까지 확인해야 합니다.'],['다른 지역에서 차량 가져오기','중고차 구매·차량 인도처럼 차량 소유자와 인수 장소가 다르면 인수 가능 시간과 인계 담당자를 먼저 확인합니다.']],
 시:[['시내에서 외곽으로 차량 보내기','시내 출발과 외곽 출발은 기사 접근 조건이 다릅니다. 출발 건물과 실제 차량 주차 위치를 함께 알려주세요.'],['장거리 운전 대신 자동차탁송','차량을 직접 장거리 운전하기 어려울 때는 차량 인수 시각과 목적지 인계 가능 시간을 함께 정해야 합니다.']],
 군:[['군 지역 탁송기사 안 잡힐 때','인근 도시에서 기사가 이동해야 하는 경우가 있어 출발시간과 복귀 교통편을 함께 고려해야 합니다.'],['외곽 차량 회수 예약','관광지·산행 출발지 등에 남겨둔 차량을 회수할 때는 정확한 주차 위치와 차량 열쇠 인계 방식을 미리 협의합니다.']],
 구:[['서비스센터 출고 마감 탁송','차량 출고 가능 시간과 인수 담당자, 센터의 차량 인계 절차를 먼저 확인하면 일정 조율에 도움이 됩니다.'],['중고차 매매단지 차량 인수','매매단지의 실제 인수 위치와 출고 가능 시각을 확인하고, 인수 후 도착지 인계 조건을 함께 정합니다.']],
 읍:[['읍내와 외곽마을 탁송요금 차이','같은 읍이라도 차량이 읍내에 있는지 외곽에 있는지에 따라 기사 접근 시간과 이동 조건이 달라질 수 있습니다.'],['새벽 차량 인수 예약','새벽에는 현장 접근과 기사 이동이 어려울 수 있어 정확한 인수 시각과 연락 가능한 담당자를 확인합니다.']],
 면:[['면 지역 탁송 배차가 늦어지는 이유','출발지 주변 기사 위치와 대중교통 복귀 가능 여부가 배차 조건에 영향을 줄 수 있습니다.'],['산행·캠핑 후 차량 회수','차량을 세워둔 주차장과 도착 예정 장소가 다르면 차량 인계 지점과 연락 방법을 사전에 정하는 것이 좋습니다.']],
 동:[['아파트·지하주차장 차량 인수','건물 주소만으로는 차량 위치를 찾기 어려울 수 있으므로 주차 층과 출입 방법을 함께 확인합니다.'],['당일 서비스센터 입출고 탁송','서비스센터 접수·출고 가능 시간과 차량 인계 담당자를 확인한 뒤 배차 일정을 조율합니다.']],
 리:[['마을 안쪽 차량탁송 기사 접근','리 단위 지역은 같은 주소권에서도 진입로가 여러 곳일 수 있어 정확한 주차 위치와 접근 가능한 도로를 확인합니다.'],['외진 곳에서 탁송기사 구하기','기사 이동과 운행 후 복귀에 시간이 필요할 수 있어 출발 날짜·시간을 여유 있게 상담하는 편이 좋습니다.']]
 };
 const scenarios=scenarioByLevel[r.level]||scenarioByLevel.시;
 const scenarioSection='<section><h2>'+full+' 탁송, 이런 상황이라면 어떻게 예약할까요?</h2>'+scenarios.map(([heading,detail])=>'<h3>'+full+' '+esc(heading)+'</h3><p>'+esc(detail)+'</p>').join('')+'<p>상황에 맞는 실제 배차 가능 여부와 요금은 출발지·도착지·차종·희망 시간 확인 후 안내합니다.</p></section>';
 const body=`${breadcrumb}${bookingSection}${remoteRegionGuidance(r)}${localGuide}${localAreaSection}${scenarioSection}<section><h2>${full} 자동차탁송·배차 상담</h2><p>${esc(intro)}</p><p>${context}의 실제 출발 위치에 따라 기사 접근 경로와 배차 조건이 달라질 수 있습니다. 해당 지역의 상주 기사 또는 즉시 배차를 보장하지 않습니다.</p><a class="cta" href="tel:18114294">전화 상담 ${PHONE}</a></section>
 <section><h2>${full} 대리운전 · ${esc(localDaeri)} · ${esc(qualifiedDaeri)}</h2><p>${esc(localDaeri)}는 다른 시·군·구에 같은 지명이 있을 수 있으므로 ${full} 지역을 확인해 상담합니다.</p><h3>${full} 장거리대리운전</h3><p>대리운전 상담 시 정확한 출발지, 목적지, 출발 예정 시각을 알려주세요. 야간·주말 또는 외곽 출발은 기사 이동과 복귀 교통편을 고려해야 합니다. 다른 시·군·구로 이동하는 장거리 운행은 편도 여부와 예상 출발 시간을 함께 확인합니다.</p></section>
 <section><h2>${full} 자동차탁송 · ${short}탁송요금</h2><p>${full} 탁송요금은 단순 직선거리가 아니라 실제 이동 거리, 출발지와 도착지의 접근성, 차량 종류와 운행 상태, 예약 날짜·시간, 통행료, 기사 이동 및 복귀 교통편에 따라 달라질 수 있습니다. 외곽 마을이나 야간 출발은 같은 거리라도 배차 조건이 다를 수 있습니다. 확인되지 않은 고정요금을 표시하지 않으며 출발지·도착지·차종·희망 시간을 확인한 뒤 실제 상담 요금을 안내합니다.</p><h3>${full} 탁송 배차시간·기사 수급</h3><p>배차는 요청 시점에 주변에서 이동할 수 있는 기사와 인수 장소까지의 접근 시간을 함께 확인해야 합니다. 특히 ${context}에서는 시간대와 대중교통·복귀 이동 여건에 따라 배차 소요 시간이 달라질 수 있습니다. 즉시 배차나 상주 기사를 보장하지 않으며, 일정이 정해진 차량 이동은 사전 예약을 권합니다.</p><h3>${full} 탁송 예약 및 차량 인수·인계</h3><p>차량 인수·인계 장소, 도로명주소, 차종, 수동변속기 여부, 운행 가능 상태, 경유지, 통행료 조건과 도착 희망 시간을 준비해 주세요. 서비스센터 입출고, 장거리 차량 이동, 일정이 정해진 차량 회수는 마감 시각도 함께 알려주시면 상담에 도움이 됩니다.</p></section>
 <section><h2>${full} 일일기사·골프장 이동</h2><p>일일기사 이용 시 출발·종료 시각, 대기 시간, 경유지와 왕복 여부를 알려주세요. 골프장 방문이나 지방출장 일정은 도착 희망 시각과 복귀 계획까지 함께 확인하면 좋습니다.</p></section>
 <section><h2>${short} 탁송·대리운전 예약 전 확인사항</h2><p>정확한 도로명주소 또는 인근 위치, 이용 날짜와 시간, 차량 종류, 출발지·도착지, 경유 및 대기 여부를 준비해 주세요. 실제 배차 가능 여부와 요금은 상담 후 확정됩니다.</p></section>
 <section><h2>${full} ${matches.length?'실제 공개 운행정보':'상황별 이용 안내'}</h2>${records}</section>
 ${archivedVillageEvidence}
 ${nearby}
 ${visibleParent?'<section><h2>상위 지역 안내</h2><p><a href="'+canonical(visibleParent.slug)+'">'+esc(regionalAreaHierarchy(visibleParent).map(x=>x.name).join(' '))+' 대리운전·탁송</a></p></section>':''}
 ${children.length?'<section><h2>인접 행정 단계의 하위 지역 찾기</h2><ul>'+children.map(x=>'<li><a href="'+canonical(x.slug)+'">'+esc(x.name)+' 지역 안내</a> · <a href="'+servicePath(x,'taksong')+'">'+esc(x.name)+'탁송</a> · <a href="'+servicePath(x,'daeri')+'">'+esc(x.name)+'대리운전</a></li>').join('')+'</ul></section>':''}`;
 const imageUrl="https://"+(process.env.PUBLIC_HOST||"jeongukdaeri.kr")+cardPngPath(r.slug,'taksong');
 const imageData=JSON.stringify({"@context":"https://schema.org","@type":"ImageObject",contentUrl:imageUrl,url:imageUrl,name:fullName+" 스마트탁송 지역 대표 이미지",description:fullName+" 자동차탁송과 상담 대표번호 1811-4294",width:1200,height:800,encodingFormat:"image/png",representativeOfPage:true}).replace(/</g,"\\u003c");
 const regionHero=`<figure class="regional-responsive-card" style="width:100%;margin:14px auto;max-width:700px;text-align:center"><a href="${cardPngPath(r.slug,'taksong')}" target="_blank" rel="noopener noreferrer" aria-label="${full} 자동차탁송 명함 이미지 크게 보기"><img src="${cardPngPath(r.slug,'taksong')}" loading="eager" fetchpriority="high" decoding="async" alt="${full} 자동차탁송 지역명 맞춤 대표 이미지 · 안내용 그래픽" width="1200" height="800" style="display:block;width:100%;max-width:100%;height:auto;border-radius:12px"></a><figcaption style="text-align:center">지역별 명함 · 이미지 클릭 시 확대 · ${full} 자동차탁송 · <a href="${servicePath(r,'taksong')}" aria-label="${full} 자동차탁송 서비스 자세히 보기">${full} 자동차탁송</a> · <a href="${servicePath(r,'daeri')}">${full} 대리운전</a> · <a href="tel:18114294">${PHONE}</a></figcaption></figure>`;
 const page=layout(title,intro,`<script type="application/ld+json">${imageData}</script>`+localReviewLinks+serviceLinks+regionalIntentNav(r)+body,link(r.slug),'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+cardPngPath(r.slug,'taksong'));
 // Preserve the regional promo card, but place it after substantive local guide content.
 const withCard=placeRegionalCardAfterIntro(page,regionHero,regionHero.replace('loading="eager" fetchpriority="high"',r.level==='리'?'loading="lazy"':'loading="eager" fetchpriority="high"'));
 const decoratedCard=withCard.replace('</head>','<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="800"><meta property="og:image:alt" content="'+full+' 지역별 자동차탁송 맞춤 명함"></head>');
 // Preserve noindex for source-empty village directories; allow genuinely
 // completed archived rides to support an indexable, evidence-linked hub.
 return r.level==='리'&&!matches.length&&!archivedVillageTrips.length
  ?decoratedCard.replace('<meta name="robots" content="index,follow,max-image-preview:large">','<meta name="robots" content="noindex,follow">')
  :decoratedCard;
}
// Service-specific, human-readable category pages: no invented dispatch or completion claims.
// Category discovery pages describe service contexts; they do not invent individual Naver Place listings.
const coastalLocalities=new Map([
 ['강화도','인천광역시 강화군'],
 ['대부도','경기도 안산시 단원구'],
 ['영종도','인천광역시 영종구'],
 ['제부도','경기도 화성시 서신면'],
 ['오이도','경기도 시흥시']
]);
function coastalLocalityService(keyword, findRegion, pathForService){
 const island=keyword.match(/^(석모도|교동도|동검도)(?:음식점|음심점|식당|맛집|골프장|골프클럽)(대리운전|대리|자동차탁송|차량탁송|탁송)$/);
 if(island){
  const township={석모도:'삼산면',교동도:'교동면',동검도:'길상면'}[island[1]];
  const county='인천광역시 강화군';
  const region=findRegion(county+' '+township)||findRegion(county);
  return region?pathForService(region,island[2].endsWith('탁송')?'taksong':'daeri'):null;
 }
 const match=keyword.match(/^(강화도|대부도|영종도|제부도|오이도)(?:횟집|회센터|장어집|장어구이|캠핑장|야영장|오토캠핑장|글램핑장|낚시터|낙시터|펜션|팬션|풀빌라)(대리운전|대리|자동차탁송|차량탁송|탁송)$/);
 if(!match)return null;
 const full=coastalLocalities.get(match[1]);
 const region=findRegion(full)||findRegion(full.slice(0,full.lastIndexOf(' ')));
 return region?pathForService(region,match[2].endsWith('탁송')?'taksong':'daeri'):null;
}
const placeSearchTargets=new Map([
 ['캠핑장','/daeri/activities/camping/'],['야영장','/daeri/activities/camping/'],
 ['글램핑장','/daeri/activities/camping/'],['펜션','/daeri/activities/stay/'],
 ['팬션','/daeri/activities/stay/'],['관광지','/daeri/activities/leisure/'],
 ['유명관광지','/daeri/activities/leisure/'],['계곡','/daeri/activities/valley/'],
 ['골프장','/service/golf/'],
 ['음식점','/daeri/activities/food/'],['식당','/daeri/activities/food/'],['맛집','/daeri/activities/food/'],
 ['낚시터','/places/낚시터/'],
 ['해수욕장','/coast/'],['해변','/coast/'],['항구','/coast/'],
 ['항','/coast/'],['포구','/coast/'],['포','/coast/'],
 ['강원랜드','/daeri/#gangwonland-daeri'],['정선카지노','/daeri/#gangwonland-daeri']
]);
const placeCategories=[
 ['낚시터','낚시터·낚시 출항지','낚시터 이름, 차량이 있는 주차장, 낚시 종료 또는 입항 시각과 도착 주소를 알려주세요. 야간에는 기사 접근과 복귀 여건을 확인합니다.'],
 ['펜션','펜션·풀빌라·리조트','숙박시설의 정확한 출입구·주차 위치와 야간 배차 조건을 확인합니다.'],
 ['캠핑장','캠핑장·글램핑장','산간·외곽 진입로와 주차장, 기사 복귀 동선을 확인합니다.'],
 ['관광지','유원지·관광지·계곡','주차장 위치와 성수기 교통통제, 차량 인수 장소를 확인합니다.'],
 ['맛집','맛집·횟집·음식점','식사 장소의 실제 주소와 차량 주차 위치, 귀가 목적지를 확인합니다.'],
 ['골프장','골프장','라운딩 종료 예정 시간과 클럽하우스 픽업 위치를 확인합니다.'],
 ['항구','전국 항구·항만·포구','항구·항만·포구의 차량 인수 위치, 여객선 운항시간, 부두 출입 제한과 기사 접근 동선을 확인합니다. 항구 대리운전·항구 탁송, 항만 대리운전·항만 탁송 상담을 안내합니다.'],
 ['해수욕장','전국 해수욕장·해변','해수욕장·해변의 주차장, 성수기 차량 통제, 야간 귀가 및 장거리 차량 이동을 확인합니다. 해수욕장 대리운전·해수욕장 탁송 상담을 안내합니다.'],
 ['산행','산행 출발지·하산지','종주 출발지·하산지, 셔틀·통제·차키 인계 조건을 확인합니다.'],
 ['자전거','자전거 종주 인증센터','인증센터의 정확한 위치와 라이딩 종료 시각을 확인합니다.'],
 ['행사','지역 축제·주요 행사·행사장','행사 일정과 차량 진입 제한, 임시 주차장을 확인합니다.'],
 ['선거행사','선거 관련 행사장','행사장 접근·차량 이동 상담이며 정당·후보와의 제휴를 뜻하지 않습니다.']
];
function placeCategoryPage(category){
 const [slug,name,detail]=category,host=process.env.PUBLIC_HOST||'jeongukdaeri.kr';
 const body='<section><h2>'+esc(name)+' 대리운전·탁송</h2><p>'+esc(detail)+'</p><p>개별 장소의 네이버 플레이스 등록 여부나 실시간 영업 상태는 확인되지 않았습니다. 공식 제휴 또는 해당 장소 상주기사를 의미하지 않습니다.</p><p>정확한 장소명·주소, 출발지·도착지, 희망 시간을 알려주시면 배차 가능 여부와 요금을 상담합니다.</p><p><a href="/region/">전국 행정구역별 대리운전·탁송 찾기</a> · <a href="/fare/">참고요금 계산</a> · <a href="tel:18114294">상담 '+PHONE+'</a></p></section><section><h2>다른 장소 유형</h2><ul>'+placeCategories.filter(x=>x[0]!==slug).map(x=>'<li><a href="/places/'+encodeURIComponent(x[0])+'/">'+esc(x[1])+' 대리운전·탁송</a></li>').join('')+'</ul></section>';
 return layout(name+' 대리운전·탁송 | 장소별 예약 상담',name+' 대리운전·탁송 상담. '+detail,body,'https://'+host+'/places/'+encodeURIComponent(slug)+'/');
}
function placeCategoryHub(){
 const body='<section><h2>전국 주요 장소별 대리운전·탁송</h2><p>전국 행정구역 페이지와 장소 유형별 상담 안내를 연결합니다. 개별 업체나 행사와의 제휴를 의미하지 않습니다.</p><ul>'+placeCategories.map(x=>'<li><a href="/places/'+encodeURIComponent(x[0])+'/">'+esc(x[1])+' 대리운전·탁송</a></li>').join('')+'</ul><p><a href="/region/">전국 지역 찾기</a></p></section>';
 return layout('전국 장소별 대리운전·탁송','펜션·캠핑장·관광지·맛집·골프장·산행·자전거·행사장 대리운전·탁송',body,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/places/');
}
const specialVehicleKeywords=require('./lib/special-vehicle-keywords.cjs');
const vehicleTons=['1톤','1.2톤','2.5톤','3.5톤','4톤','5톤','8.5톤','11톤','25톤'];
const truckTypes=['카고','화물차','메가트럭','윙바디','추레라','추레라헤드','렉카','렉카차','견인차','암롤','암롤트럭','탑차','냉동탑차','덤프트럭','믹서트럭','집게차','크레인','특장차'];
const importBrands=['벤츠','BMW','포르쉐','아우디','폭스바겐','볼보','렉서스','토요타','도요타','테슬라','랜드로버','재규어','포드','링컨','혼다','닛산','미니','캐딜락','마세라티','벤틀리','롤스로이스'];
const domesticBrands=['현대','기아','제네시스','르노코리아','KG모빌리티','쉐보레'];
const vehicleTopics=[
 ...vehicleTons.map(n=>[n+'탁송','차량 톤급별 탁송']),
 ...vehicleTons.map(n=>[n+'윙바디탁송','윙바디 톤급별 탁송']),
 ...truckTypes.map(n=>[n+'탁송','화물차 형태별 탁송']),
 ['전기차탁송','전기차 탁송'],['화물차탁송','화물차 탁송'],
 ...importBrands.map(n=>[n+'탁송','수입차 브랜드 탁송']),
 ...domesticBrands.map(n=>[n+'탁송','국산차 브랜드 탁송']),
 ...importBrands.map(n=>[n+'서비스센터탁송','수입차 서비스센터 탁송']),
 ...domesticBrands.map(n=>[n+'서비스센터탁송','국산차 서비스센터 탁송']),
 ['블루핸즈탁송','현대 블루핸즈 탁송'],['기아오토큐탁송','기아 오토큐 탁송']
];
const vehicleTopicMap=new Map(vehicleTopics.map(([name,category])=>[name,{name,category,slug:Buffer.from(name,'utf8').toString('hex')}]));
function vehicleTopicPath(name){return '/taksong/type/'+vehicleTopicMap.get(name).slug+'/'}
const serviceCenterKeywordData=load('data/service-center-keywords-20261117.json');
const serviceCenterTaksong=require('./lib/service-center-taksong.cjs').createServiceCenterTaksong({
 data:serviceCenterKeywordData,vehicleTopicMap,vehicleTopicPath,esc,compact
});
const {FEATURED_BRANDS,injectServiceCenterSchema}=require('./lib/service-center-schema.cjs');
function vehicleTopicPage(topic){
 const name=topic.name,heavy=/톤|카고|화물차|메가트럭|윙바디|추레라|렉카|견인차|암롤|탑차|덤프|믹서|집게차|크레인|특장차/.test(name),center=/서비스센터|블루핸즈|오토큐/.test(name);
 const detail=heavy?'차량의 정확한 톤급, 전장·전고, 적재함·윙바디 형태, 공차·적재 상태, 운행 가능 여부와 운전자 자격 요건을 확인합니다.':'차종과 차량 상태, 출발지·도착지, 보험 적용 범위 및 차량 인수·인계 방법을 확인합니다.';
 const extra=center?'서비스센터 입고·출고 예약 시간과 접수·인계 담당자, 차량 열쇠 및 서류 전달 방법을 확인해야 합니다. 해당 브랜드 또는 센터와 공식 제휴를 의미하지 않습니다.':heavy?'특수 차량은 면허·보험·차량 제원 및 실제 배차 가능 여부를 사전에 확인해야 합니다.':'전기차의 경우 배터리 잔량과 주행 가능 거리 등 차량 상태를 확인할 수 있습니다.';
 const desc=name+' 예약 상담. '+topic.category+' 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. '+PHONE;
 const passengerCenterContext=serviceCenterTaksong.passengerContext[name]||'';
 const body='<section><h2>'+esc(name)+' 안내</h2><p>'+esc(detail)+'</p><p>'+esc(extra)+'</p>'+(passengerCenterContext?'<p>'+esc(passengerCenterContext)+'</p><p><a href="/taksong/types/#commercial-truck-service-centers">상용차·대형트럭 서비스센터와 구분</a></p>':'')+'<p>모든 차량에 대한 배차를 보장하지 않습니다. 실제 운행 가능 여부와 요금은 차량 및 운행 조건을 확인한 후 안내합니다.</p></section><section><h2>예약·요금 상담</h2><p>출발지, 도착지, 희망 날짜·시간, 정확한 차종과 차량 상태를 알려주세요.</p><p><a href="tel:18114294">대표 상담 '+PHONE+'</a> · <a href="/fare/">참고요금 확인</a></p></section><section><h2>관련 탁송 서비스</h2><p><a href="/taksong/">전국 자동차탁송</a> · <a href="/taksong/types/">차종·서비스센터 탁송 전체 보기</a></p></section>';
 const canonicalUrl='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+vehicleTopicPath(name);
 const featured=FEATURED_BRANDS.has(name);
 const cardPath=featured?'/assets/service-center-card-'+topic.slug+'.png':'';
 const card=featured?'<figure style="margin:16px auto;max-width:600px;text-align:center"><img src="'+cardPath+'" width="1200" height="800" loading="lazy" decoding="async" alt="'+esc(name)+' 상담 안내 명함 1811-4294" style="display:block;width:100%;height:auto;border-radius:12px"><figcaption>'+esc(name)+' 입고·출고 로드탁송 상담 · <a href="tel:18114294">1811-4294</a> · 안내용 그래픽</figcaption></figure>':'';
 const html=layout(name+' | '+topic.category+' 예약 상담',desc,(center?serviceCenterTaksong.brandBooking(name,topic.category):'')+card+body,canonicalUrl,featured?new URL(cardPath,canonicalUrl).href:null);
 return FEATURED_BRANDS.has(name)
  ?injectServiceCenterSchema(html,{canonicalUrl,name:name+' 안내',description:desc,kind:'brand'})
  :html;
}
function vehicleTopicsHub(){
 const groups=[...new Set(vehicleTopics.map(x=>x[1]))];
 const editorial='<section id="vehicle-types-original-archive"><h2>승용차·화물차·서비스센터 차량탁송, 무엇이 다를까요?</h2><h3>승용차와 수입차·전기차</h3><p>차량 주행 가능 여부와 키 인수 담당자, 서비스센터 입고·출고 시간 등을 확인합니다. 전기차는 인계 당시 충전 상태와 출발지·도착지 충전 여건을 확인해 주세요. 특정 정비 업체 제휴나 제조사 공식 서비스라는 의미는 아닙니다.</p><h3>화물차와 특장차</h3><p>1톤·3.5톤·5톤 이상 화물차, 윙바디·덤프 등은 차량 크기와 운전 자격, 기사 수급 및 보험 적용 조건을 별도 상담해야 합니다. 운행할 수 없는 차량은 일반 로드탁송이 어려울 수 있습니다.</p><h3>서비스센터·차종별 공개 원문</h3><p><a href="https://blog.naver.com/wjdtnr4757/224431721391" target="_blank" rel="noopener noreferrer">국산차·수입차·화물·특수차량 탁송 공개 글</a> · <a href="https://blog.naver.com/wjdtnr4757/224419673150" target="_blank" rel="noopener noreferrer">기아 오토큐 정비 입고·출고 탁송 안내</a></p><p><a href="/blog/archive/vehicle-taksong/">차종·서비스센터·중고차탁송 블로그 자료실</a> · <a href="/business/used-car/">중고차 매매단지탁송</a> · <a href="/service/long-distance-taksong/">장거리 자동차탁송</a> · <a href="tel:18114294">전국탁송 상담 1811-4294</a></p></section>';
 const body='<section id="aerial-work-truck-discovery"><h2>고소차·고소작업차 톤급별 탁송</h2><p>고소차탁송·고소차량탁송·1톤고소차탁송·3.5톤고소차탁송·스카이차탁송은 <a href="/service/aerial-work-truck-taksong/">고소작업차량 전문 안내</a>에서 제원·면허·작업대 운송상태를 확인하세요. 차종별 배차 가능 여부는 상담 후 결정됩니다.</p><p><a href="/service/ladder-truck-taksong/">사다리차탁송·1톤·3.5톤 이사용 사다리차 차량 이동 안내</a> · <a href="/service/heavy-truck-taksong/">집게차·카고크레인·청소차 등 화물·특장 작업차량 안내</a></p></section><section><h2>차종·톤급·서비스센터별 탁송 안내</h2><p>차량 유형별 조건과 기사 배차 가능 여부를 확인하는 상담 안내입니다. 실제 완료 운행이나 공식 서비스센터 제휴를 뜻하지 않습니다.</p><p><a href="/service/heavy-truck-taksong/">전국 화물차 66종·42개 톤급별 탁송</a> · <a href="/service/taksong-purpose/#vehicle-inspection-tuning-20261215">자동차검사대행·구조변경검사대행 차량 이동 상담</a> · <a href="/region/?service=taksong">전국 지역별 차량탁송 검색</a></p></section>'+serviceCenterTaksong.markup()+editorial+groups.map(g=>'<section><h2>'+esc(g)+'</h2><ul>'+vehicleTopics.filter(x=>x[1]===g).map(([name])=>'<li><a href="'+vehicleTopicPath(name)+'">'+esc(name)+'</a></li>').join('')+'</ul></section>').join('');
 const canonicalUrl='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/taksong/types/';
 const desc='전기차, 화물차, 윙바디, 수입차·국산차 서비스센터 탁송 안내. '+PHONE;
 return injectServiceCenterSchema(layout('전국 차종별 탁송 · 서비스센터탁송',desc,body,canonicalUrl,null),{
  canonicalUrl,name:'국산차·수입차·대형트럭 서비스센터 탁송 안내',description:desc,
  kind:'hub',groups:serviceCenterKeywordData.groups
 });
}
const publishedCaseEntries=loadPublishedCases(ROOT);
const regionalEvidenceJourneys=require('./lib/regional-evidence-journeys.cjs').createRegionalEvidenceJourneys({reviewedRides,publicationQueue:load('data/verified-ride-publication-queue.json'),publishedCases:publishedCaseEntries,regionByFullName,servicePath,owners:sitemapOwnerByPath,esc});
// A library-only regional editorial change must be independently identifiable on the live server.
const REGIONAL_EVIDENCE_REVISION='sha256-'+require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'lib/regional-evidence-journeys.cjs'))).digest('hex').slice(0,16);
const NATIONAL_SEO_RELEASE=require('./lib/national-seo-release-proof.cjs').seoRelease(ROOT);
const publishedCaseByPath=new Map(publishedCaseEntries.map(ride=>[ride.path,ride]));
function nationalRideReviewLead(kind,{reverseQuote=false}={}){
 // Compact HTML may write Hangul directly in an href; browsers percent-encode it on navigation.
 // Never decode reserved ASCII, percent signs, or other query delimiters.
 const compactQuote=ride=>reverseQuote?rideFareUrl(ride).replace(/(?:%[0-9A-F]{2}){3}/gi,encoded=>{try{const value=decodeURIComponent(encoded);return /^[\uAC00-\uD7A3]$/.test(value)?value:encoded;}catch{return encoded;}}):rideFareUrl(ride);
 const rides=publishedCaseEntries.filter(ride=>ride.service===kind).slice(0,4);
 if(!rides.length)return ownerReview.national(kind);
 const label=kind==='taksong'?'자동차탁송':'대리운전';
 const list={'@context':'https://schema.org','@type':'ItemList',name:'전국 '+label+' 실제 운행후기',
  itemListElement:rides.map((ride,i)=>({'@type':'ListItem',position:i+1,
   name:ride.departure+' → '+ride.destination,url:'https://jeongukdaeri.kr'+ride.path}))};
 return '<section id="national-'+kind+'-completed-cases"><h2>'+esc(list.name)+' · 구간과 당시 요금</h2>'+
  '<p>공개된 완료 기록에서 출발지·도착지와 당시 요금을 확인하고, 같은 구간의 현재 예상요금을 조회할 수 있습니다.</p>'+
  rides.map(ride=>'<article><h3><a href="'+esc(ride.path)+'">'+esc(ride.departure+' → '+ride.destination)+'</a></h3>'+
   '<p><time datetime="'+esc(ride.rideDate)+'">'+esc(ride.rideDate)+'</time> 완료 · 당시 요금 <strong>'+esc(ride.fare)+'</strong>'+
   (ride.tollIncluded?' (통행료 포함)':'')+' · <a href="'+esc(compactQuote(ride))+'">이 구간 현재 예상요금</a>'+(reverseQuote?' · <a href="'+esc(compactQuote({...ride,departure:ride.destination,destination:ride.departure}))+'">반대 방향 예상요금</a>':'')+'</p></article>').join('')+
  '<p><a href="/reviews/history/?kind='+kind+'">'+label+' 완료기록 더 보기</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p>'+
  '<script type="application/ld+json">'+JSON.stringify(list).replace(/</g,'\\u003c')+'</script></section>'+ownerReview.national(kind);
}
const publishedCaseByRideKey=new Map(publishedCaseEntries.map(x=>[[x.rideDate,x.service,x.departure,x.destination,x.fare].map(v=>String(v??'')).join('|'),x]));
const ownerReview=require('./lib/owner-completed-reviews-20261129.cjs').create({queue:load('data/verified-ride-publication-queue.json'),summary:load('data/owner-completed-rides-20261129.json'),latestBatch:load('data/owner-completed-rides-20261204.json'),additionalBatch:load('data/owner-completed-rides-20261205.json'),currentBatch:load('data/owner-completed-rides-20261206.json'),dec08Batch:load('data/owner-completed-rides-20261208.json'),dec09Batch:load('data/owner-completed-rides-20261209.json'),dec10Batch:load('data/owner-completed-rides-20261210.json'),dec12Batch:load('data/owner-completed-rides-20261212.json'),dec13Batch:load('data/owner-completed-rides-20261213.json'),regions:regionByFullName,routeFor:servicePath,owners:sitemapOwnerByPath,published:publishedCaseEntries,esc});
const ownerActivity=require('./lib/owner-activity-20261218.cjs').create({batch:load('data/owner-activity-20261218.json'),regions:regionByFullName,routeFor:servicePath,owners:sitemapOwnerByPath,esc});
const sitemapCache=new Map();
let villageServiceKeys;
function localitySitemapUrls(key){
 const level=localitySitemapLevels[key];
 return new Set(regions.filter(region=>region.level===level).flatMap(region=>
  ['daeri','taksong'].filter(kind=>level!=='리'||hasReviewedVillageServiceGuide(region,kind)||eligibleVillageServiceKeys().has(kind+'|'+region.full_name))
   .map(kind=>servicePath(region,kind))));
}
function eligibleVillageServiceKeys(){
 if(villageServiceKeys)return villageServiceKeys;
 const keys=new Set();
 const villages=regions.filter(region=>region.level==='리');
 const candidatesByPrefix=buildVillagePrefixIndex(villages);
 for(const entry of priorityRegionalPages){
  if(regionByFullName.get(entry.region)?.level==='리')keys.add(entry.kind+'|'+entry.region);
 }
 for(const ride of indexableHistoricalRides){
  if(!['daeri','taksong'].includes(ride.service)||!ride.departure||!ride.destination||
   ride.departure==='지역 비공개'||ride.destination==='지역 비공개')continue;
  const fields=[String(ride.rawDeparture||''),String(ride.rawDestination||'')];
  for(const region of villageCandidatesForFields(fields,candidatesByPrefix)){
   const key=ride.service+'|'+region.full_name;
   // The original source-field and parent-locality verification remains the
   // final evidence gate. This only avoids scanning every unrelated village.
   if(!keys.has(key)&&matchingHistoryRegion(ride,region,regions))keys.add(key);
  }
 }
 villageServiceKeys=keys;
 return keys;
}

const localitySitemapLevels={province:'시도',city:'시',county:'군',district:'구',eup:'읍',myeon:'면',dong:'동',ri:'리'};
const majorRegionNames=['서울특별시','부산광역시','인천광역시','대구광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','전북특별자치도','전라남도','경상북도','경상남도','제주특별자치도'];
const regionQuickNames=['서울특별시','부산광역시','인천광역시','대구광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','수원시','성남시','고양시','용인시','화성시','평택시','안산시','부천시','김포시','의정부시','남양주시','파주시','강릉시','속초시','원주시','춘천시','태백시','청주시','충주시','천안시','아산시','당진시','서산시','공주시','전주시','군산시','익산시','남원시','목포시','여수시','순천시','광양시','포항시','경주시','구미시','안동시','경산시','창원시','김해시','양산시','진주시','거제시','통영시','제주시','서귀포시'];
const majorRegions=majorRegionNames.map(n=>regions.find(r=>r.full_name===n)).filter(Boolean);
const quickRegions=regionQuickNames.map(n=>regions.find(r=>r.name===n||r.full_name===n)).filter(Boolean);
function customerVisibleRegions(items){return items.filter(x=>x&&x.name&&x.name!=='(직할)'&&x.name!=='직할'&&x.level!=='리')}
function regionServiceLinks(items,kind){items=customerVisibleRegions(items);const label=kind==='taksong'?'탁송':'대리운전';return '<ul class="region-service-links">'+items.map(r=>'<li><a href="'+servicePath(r,kind)+'">'+esc(seoRegionLabel(r)+label)+'</a></li>').join('')+'</ul>'}
function hierarchyServiceLinks(r,kind){
 const label=kind==='taksong'?'탁송':'대리운전';
 // The full child selector already appears above the ride table; do not
 // duplicate hundreds of child links. Keep actual parent and the closest
 // sitemap-owned ancestor, skipping the internal Sejong (직할) grouping.
 const ancestors=regionAncestors(r).slice(0,-1).reverse().filter(x=>!['(직할)','직할'].includes(x.name));
 const parent=ancestors[0],registered=ancestors.find(x=>sitemapOwnerByPath[servicePath(x,kind)]);
 const rows=[...new Map([parent,registered].filter(Boolean).map(x=>[x.slug,x])).values()];
 if(!rows.length)return '';
 return '<nav aria-label="상위 행정구역 안내"><p>'+rows.map(x=>'<a href="'+esc(servicePath(x,kind))+'">'+esc(x.full_name)+' '+label+' 안내</a>').join(' · ')+'</p></nav>';
}

function homepageTaksongIntentLinks(){
 const groups=[
  ['도시 탁송',['부산광역시','대구광역시','울산광역시','대전광역시','세종특별자치시']],
  ['지방 주요 도시',['경상남도 창원시','강원특별자치도 원주시','경상남도 진주시','전라남도 나주시','경상북도 김천시']],
  ['강원 산간·동해권',['강원특별자치도 태백시','강원특별자치도 정선군','강원특별자치도 삼척시','강원특별자치도 동해시','강원특별자치도 영월군','강원특별자치도 속초시','강원특별자치도 강릉시']]
 ];
 // All 17 top-level regions: link only to already-defined regional service routes.
 const nationwide=[
  ['서울특별시','서울'],['부산광역시','부산'],['대구광역시','대구'],['인천광역시','인천'],
  ['광주광역시','광주'],['대전광역시','대전'],['울산광역시','울산'],['세종특별자치시','세종'],
  ['경기도','경기'],['강원특별자치도','강원'],['충청북도','충북'],['충청남도','충남'],
  ['전북특별자치도','전북'],['전라남도','전남'],['경상북도','경북'],['경상남도','경남'],
  ['제주특별자치도','제주']
 ];
 const nationwideLinks=nationwide.map(([full,label])=>{
  const r=regions.find(x=>x.full_name===full);
  if(!r)return '';
  return '<li><a href="'+esc(servicePath(r,'taksong'))+'">'+esc(label+'탁송')+'</a> · <a href="'+esc(servicePath(r,'daeri'))+'">'+esc(label+'대리운전')+'</a></li>';
 }).filter(Boolean).join('');
 const items=groups.map(([label,names])=>'<div><h3>'+esc(label)+'</h3><ul>'+names.map(full=>{
  const r=regions.find(x=>x.full_name===full);if(!r)return '';
  const name=seoRegionLabel(r),href=servicePath(r,'taksong');
  return '<li><a href="'+esc(href)+'">'+esc(name+'탁송')+'</a> · '+esc(name+'자동차탁송')+' · '+esc(name+'차량탁송')+'</li>';
 }).join('')+'</ul></div>').join('');
 return '<section id="homepage-taksong-intents" aria-label="자동차탁송 서비스별 검색 안내"><h2>자동차탁송 · 차량탁송 · 장거리탁송 · 지역별 탁송</h2><p>자동차탁송업체, 차량탁송업체, 자동차탁송예약, 장거리차량탁송, 중고차탁송, 신차탁송, 렌트카탁송, 사고대차탁송, 서비스센터탁송, 정비차량입고탁송, 정비차량출고탁송, 법인차량탁송, 경매장탁송, 수출차량탁송, 공항차량탁송 등 서비스 목적에 따라 차량 인수와 인계 방법이 다릅니다. 가능한 차량 종류·톤급·배차 시간·요금은 상담으로 확인합니다.</p><p>출발지·도착지 주소, 차량 종류, 희망 인수·인계 시간, 비대면 인계 가능 여부를 확인하세요. 실제 완료 운행 기록이 없는 구간은 후기나 확정 요금으로 표시하지 않습니다.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px">'+items+'</div><h3>전국 17개 시도 탁송·대리운전 안내</h3><ul>'+nationwideLinks+'</ul><p><a href="/taksong/">전국 자동차탁송 안내</a> · <a href="/fare/">차량탁송 예상요금 조회</a></p></section>';
}
function homepageCampingDriverLinks(){
 // Camping-ground intent links to existing city-level driver pages only.
 const areas=[
  ['서울특별시','서울'],['인천광역시','인천'],['경기도','경기'],
  ['강원특별자치도','강원도'],['충청북도','충북'],['충청남도','충남'],
  ['대전광역시','대전'],['세종특별자치시','세종'],
  ['전북특별자치도','전북'],['전라남도','전남'],['광주광역시','광주'],
  ['경상북도','경북'],['경상남도','경남'],['부산광역시','부산'],
  ['대구광역시','대구'],['울산광역시','울산'],['제주특별자치도','제주도']
 ];
 const links=areas.map(([full,name])=>{
  const r=regions.find(x=>x.full_name===full);
  return r?'<li><a href="'+esc(servicePath(r,'daeri'))+'">'+esc(name+'캠핑장대리운전')+'</a></li>':'';
 }).filter(Boolean).join('');
 return '<section id="camping-driver-keywords" aria-label="전국 캠핑장 대리운전"><h2>캠핑장대리운전 · 전국캠핑장대리운전</h2><p>전국 캠핑장대리운전, 캠핑장대리운전예약, 캠핑장야간대리운전, 캠핑장심야대리운전, 캠핑장장거리대리운전, 오토캠핑장대리운전, 글램핑장대리운전, 카라반캠핑장대리운전 등 캠핑장 출발 대리운전 상담을 안내합니다. 캠핑장별 실제 배차 가능 여부는 지역과 시간에 따라 확인이 필요합니다.</p><p>캠핑장 주소와 출입구 위치, 출발 예정 시간, 목적지, 동승 인원, 야간 출차 제한을 알려주시면 상담에 도움이 됩니다. 특정 캠핑장 배차 이력이나 요금은 확인 없이 표시하지 않습니다.</p><h3>지역별 캠핑장 대리운전 찾기</h3><ul>'+links+'</ul></section>';
}
function homepageFocusTenLinks(){
 // Only existing, fully-qualified administrative regions. Never alter overlapping names or create URLs.
 const focus=[
  ['부산광역시','부산'],['대구광역시','대구'],['울산광역시','울산'],
  ['경상남도 창원시','창원'],['대전광역시','대전'],['세종특별자치시','세종'],
  ['강원특별자치도 원주시','원주혁신도시'],['경상남도 진주시','진주혁신도시'],
  ['전라남도 나주시','나주혁신도시'],['경상북도 김천시','김천혁신도시']
 ];
 const items=focus.map(([full,label])=>{
  const r=regionByFullName.get(full);
  if(!r)return '';
  const t=servicePath(r,'taksong'),d=servicePath(r,'daeri');
  return '<li><strong>'+esc(label)+'</strong> <a href="'+esc(t)+'">'+esc(label+'탁송')+'</a> · <a href="'+esc(d)+'">'+esc(label+'대리운전')+'</a></li>';
 }).filter(Boolean).join('');
 return '<section id="homepage-focus-ten" aria-label="지방 주요 도시 및 혁신도시 서비스"><h2>부산·대구·울산·창원·대전·세종 탁송·대리운전</h2><p>지역별 차량탁송과 대리운전은 기존 행정구역별 안내에서 출발·도착 위치, 차량 인수·인계 조건, 배차 가능 시간과 예상요금을 확인할 수 있습니다. 원주·진주·나주·김천 혁신도시는 해당 시의 기존 안내 페이지로 연결합니다.</p><ul>'+items+'</ul><p><a href="/coverage/">전국 17개 시·도 서비스 전체 안내</a> · <a href="/region/innovation-cities/">세종·혁신도시 출발지 안내</a> · <a href="/taksong/busan/gijang-gun/">부산 기장군탁송 상세 안내</a></p><p><a href="/taksong/">전국 자동차탁송</a> · <a href="/daeri/">전국 대리운전</a> · <a href="/fare/">예상요금 확인</a></p></section>';
}
function homepageReviewedRegionalGuides(){
 // Only source-reviewed, individually written local guidance; these are NOT ride-completion claims.
 const items=priorityRegionalPages.map(item=>{
  const r=regionByFullName.get(item.region);if(!r||!['daeri','taksong'].includes(item.kind))return '';
  const name=seoRegionLabel(r)+(item.kind==='taksong'?'탁송':'대리운전');
  return '<li><a href="'+esc(servicePath(r,item.kind))+'">'+esc(name)+'</a> · '+esc(item.topic)+'</li>';
 }).filter(Boolean);
 return '<section id="home-reviewed-regional-guides" aria-label="검토된 전국 지역별 서비스 안내"><h2>지역별 상세 안내 '+items.length+'곳</h2><p>지역별 이동·인수 준비사항을 검토한 대리운전·탁송 안내입니다. 운행완료를 뜻하는 목록이 아니며, 확인된 운행기록은 별도 후기로 연결합니다.</p><ul style="columns:2;column-gap:24px">'+items.join('')+'</ul><p><a href="/region/">전국 지역 찾기</a> · <a href="/reviews/history/">실제 운행기록</a> · <a href="/fare/">요금조회</a></p></section>';
}
function homepagePriorityLinks(){
 // Generate genuine region + service combinations from the existing region registry.
 // "대리" is an alternate search intent, not a duplicate page.
 const preferred=['부산광역시','대구광역시','울산광역시','대전광역시','세종특별자치시','경상남도','경상북도','강원특별자치도','전라남도','전북특별자치도','충청남도','충청북도','광주광역시','제주특별자치도','인천광역시','서울특별시','경기도'];
 const selected=preferred.map(n=>regions.find(r=>r.full_name===n)).filter(Boolean);
 const groups=['taksong','daeri'].map(kind=>{
  const label=kind==='taksong'?'탁송':'대리운전';
  const links=selected.map(r=>{
   const name=seoRegionLabel(r),url=servicePath(r,kind);
   const variants=kind==='taksong'?[name+'탁송',name+'자동차탁송']:[name+'대리운전',name+'대리'];
   return '<li><a href="'+url+'">'+esc(variants[0])+'</a> <small>('+esc(variants[1])+')</small></li>';
  }).join('');
  return '<div><h3>지역별 '+label+' 안내</h3><ul>'+links+'</ul></div>';
 }).join('');
 return homepageFocusTenLinks()+'<section id="home-priority-regions"><h2>지역 + 탁송 · 대리운전 · 대리 서비스 찾기</h2><p>지역별 자동차탁송과 대리운전 정보를 자동 연결합니다. 지역명+대리 검색어는 같은 대리운전 안내 페이지로 연결하여 중복 페이지를 만들지 않습니다. 실제 배차·요금은 상담으로 확인합니다.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px">'+groups+'</div><p><a href="/region/">읍·면·동 지역별 서비스 전체 찾기</a> · <a href="/fare/">출발·도착 예상요금</a></p></section>';
}
function nationwideLinks(){return '<section id="nationwide-service-links" aria-label="전국 지역별 서비스"><h2>전국 지역별 탁송·대리운전 바로가기</h2><p><a href="/fare/routes/">전국 1,000개 구간 예상요금·예약 안내</a></p><p>전국 주요 도시의 개별 안내 페이지로 이동합니다. 실제 기사 배정과 요금은 출발지·목적지·시간에 따라 상담 후 확인합니다.</p><h3>전국 대리운전 지역 안내</h3>'+regionServiceLinks(quickRegions,'daeri')+'<h3>전국 자동차탁송 지역 안내</h3>'+regionServiceLinks(quickRegions,'taksong')+'<p><a href="/taksong/types/">차종·톤급·서비스센터별 탁송 안내</a> · <a href="/region/">전국 읍·면·동 상세 지역 찾기</a></p><p><a href="/taksong/">전국 탁송 지역 전체 보기</a> · <a href="/daeri/">전국 대리운전 지역 전체 보기</a></p></section>'}
const featuredTaksongRoutes=[
 {slug:'busan-gijang-gyeongsan',from:'부산 기장',to:'경산시',keywords:['부산기장경산탁송','기장경산시탁송','부산에서경산탁송','기장군경산자동차탁송']},
 {slug:'daegu-daemyeong-busan',from:'대구 대명동',to:'부산',keywords:['대구대명동부산탁송','대명동부산탁송','대구에서부산탁송','남구대명동부산자동차탁송']}
];
const featuredDaeriRoutes=[
 {slug:'seoul-gangseo-incheon-gyeyang',from:'서울 강서구',to:'인천 계양구',date:'2026-10-19',keywords:['서울강서구인천계양구대리운전','강서구계양구대리운전','서울에서인천대리운전']},
 {slug:'incheon-samsan-goyang-juyeop',from:'인천 삼산동',to:'고양시 주엽동',date:'2026-10-19',keywords:['인천삼산동고양주엽동대리운전','삼산동주엽동대리운전','인천고양대리운전']},
 {slug:'changwon-woryeong-busan-busanjin',from:'창원시 월영동',to:'부산 부산진구',date:'2026-10-19',keywords:['창원월영동부산진구대리운전','창원부산대리운전','월영동부산대리운전']},
 {slug:'gwangju-chowol-gonjiam',from:'경기 광주시 초월읍',to:'경기 광주시 곤지암읍',date:'2026-10-18',keywords:['광주초월읍곤지암읍대리운전','초월곤지암대리운전','경기광주대리운전']}
];
function featuredDaeriRoutePage(route){
 const host=process.env.PUBLIC_HOST||'jeongukdaeri.kr';
 const title=route.from+'에서 '+route.to+' 대리운전 | '+route.keywords[0];
 const desc=route.from+'에서 '+route.to+'까지 실제 완료된 대리운전 구간 안내. 지역별 예약 상담과 예상요금 조회.';
 const related=featuredDaeriRoutes.filter(x=>x.slug!==route.slug).map(x=>'<li><a href="/daeri/route/'+x.slug+'/">'+esc(x.from+' → '+x.to+' 대리운전')+'</a></li>').join('');
 const body='<section><h2>'+esc(route.from+' → '+route.to+' 대리운전')+'</h2><p>'+esc(route.from)+'에서 '+esc(route.to)+'까지 대리운전 운행을 완료한 구간입니다. 고객 정보와 미제공 운행 조건은 공개하지 않습니다.</p><p><a href="/fare/?from='+encodeURIComponent(route.from)+'&to='+encodeURIComponent(route.to)+'&service=daeri">예상요금 조회</a> · <a href="tel:18114294">전화 상담 1811-4294</a></p></section><section><h2>출발지·도착지 대리운전 검색 안내</h2><p>'+esc(route.keywords.join(' · '))+'</p><p>대리운전은 고객 차량을 기사가 운전하는 서비스입니다. 기사 접근과 복귀 동선, 출발 시간, 운행 거리에 따라 상담 조건이 달라질 수 있습니다.</p></section><section><h2>다른 실제 대리운전 구간</h2><ul>'+related+'</ul><p><a href="/daeri/">전국 대리운전 안내</a></p></section>';
 return layout(title,desc,body,'https://'+host+'/daeri/route/'+route.slug+'/',null);
}
function featuredTaksongRoutePage(route){
 const host=process.env.PUBLIC_HOST||'jeongukdaeri.kr';
 const title=route.from+'에서 '+route.to+' 탁송 | '+route.keywords[0];
 const desc=route.from+' 출발 '+route.to+' 도착 차량탁송 안내. 실제 운행 구간을 바탕으로 출발·도착 지역과 차량 인수·인계 및 예상요금을 확인합니다.';
 const related=featuredTaksongRoutes.filter(x=>x.slug!==route.slug).map(x=>'<li><a href="/taksong/route/'+x.slug+'/">'+esc(x.from+' → '+x.to+' 탁송')+'</a></li>').join('');
 const body='<section><h2>'+esc(route.from+' → '+route.to+' 자동차탁송')+'</h2><p>실제 운행 구간으로 알려주신 '+esc(route.from+'에서 '+route.to)+'까지의 탁송 안내입니다. 운행 요금·차종·소요시간은 제공되지 않아 기재하지 않습니다.</p><p><a href="/fare/?from='+encodeURIComponent(route.from)+'&to='+encodeURIComponent(route.to)+'&service=taksong">이 구간 예상요금 조회</a> · <a href="tel:18114294">전화 상담 1811-4294</a></p></section><section><h2>구간별 검색 안내</h2><p>'+esc(route.keywords.join(' · '))+'</p><p>탁송은 차량을 출발지에서 인수하여 목적지에 인계하는 서비스입니다. 차량 종류와 인수·인계 위치, 운행 일정에 따라 상담 조건이 달라집니다.</p></section><section><h2>다른 실제 구간 안내</h2><ul>'+related+'</ul><p><a href="/taksong/">전국 탁송 지역 안내</a></p></section>';
 return layout(title,desc,body,'https://'+host+'/taksong/route/'+route.slug+'/',null);
}
function priorityRegionLinks(kind){
 const label=kind==='daeri'?'대리운전':'탁송';
 const items=priorityRegionalPages.filter(p=>p.kind===kind).map(p=>{
  const region=regionByFullName.get(p.region);
  // Search-friendly locality labels belong on links to the existing canonical region pages.
  const anchor=kind==='daeri'?seoRegionLabel(region)+'대리운전':seoRegionLabel(region)+'탁송';
  return '<li><a href="'+servicePath(region,kind)+'" data-region="'+esc(p.region)+'">'+esc(anchor)+'</a> · '+esc(p.topic)+'</li>';
 }).join('');
 const intro=kind==='daeri'?'출발할 지역을 선택해 주차장 위치, 장거리·골프장 이용 조건과 예약 준비사항을 확인하세요. 실제 배차 가능 여부는 상담 시 확정합니다.':'지역별 차량 인수·인계 조건을 구분해 안내합니다. 실제 완료 운행은 확인된 기록만 게시하며 모든 지역에 기사가 상주하는 것은 아닙니다.';
 return '<section id="priority-regions"><h2>'+(kind==='daeri'?'전국 주요 지역 대리운전 예약 안내':'실제 지역 정보 중심 탁송 우선 안내')+'</h2><p>'+intro+'</p><ul>'+items+'</ul></section>';
}
function staticOriginalSourceSection(relativePath, id){
 // Only reuse vetted source links from existing HTML. Do not copy remote Naver article bodies.
 try{
  const source=fs.readFileSync(path.join(ROOT,relativePath),'utf8');
  const start=source.indexOf('<section id="'+id+'"');
  if(start<0)return '';
  const end=source.indexOf('</section>',start);
  return end<0?'':source.slice(start,end+10);
 }catch(_){return ''}
}
// Canonical nationwide entry links: draw addresses only from the legal-region registry.
// Useful service guidance, not a page generated for each keyword variation.
function nationwideServiceIntentHub(kind){
 const isT=kind==='taksong',service=isT?'자동차탁송':'대리운전';
 const provinces=[
  ['서울특별시','서울'],['부산광역시','부산'],['대구광역시','대구'],['인천광역시','인천'],
  ['광주광역시','광주'],['대전광역시','대전'],['울산광역시','울산'],['세종특별자치시','세종'],
  ['경기도','경기'],['강원특별자치도','강원'],['충청북도','충북'],['충청남도','충남'],
  ['전북특별자치도','전북'],['전라남도','전남'],['경상북도','경북'],
  ['경상남도','경남'],['제주특별자치도','제주']
 ];
 const provinceLinks=provinces.map(([full,short])=>{
  const r=regionByFullName.get(full);
  return r?'<li><a href="'+esc(servicePath(r,kind))+'">'+esc(short+service)+'</a></li>':'';
 }).filter(Boolean).join('');
 // National service hubs previously linked every city/county/district regardless
 // of evidence. This large templated directory diluted the user's path to the
 // existing source-reviewed local guides. Keep all legal URLs accessible in
 // /coverage/ and /region/, but promote only individually reviewed local guides.
 const reviewedLocalGuideNames=new Set(priorityRegionalPages
  .filter(entry=>entry.kind===kind&&entry.region)
  .map(entry=>entry.region));
 const focusLinks=provinces.map(([full,short])=>{
  const links=regions.filter(r=>['시','군','구'].includes(r.level)
    &&r.full_name.startsWith(full+' ')
    &&reviewedLocalGuideNames.has(r.full_name))
   .map(r=>'<li><a href="'+esc(servicePath(r,kind))+'">'+esc(r.full_name+' '+service)+'</a></li>');
  return links.length?'<li><details><summary>'+esc(short)+' 검토된 주요 도시·군·구 ('+links.length+'곳)</summary><ul>'+links.join('')+'</ul></details></li>':'';
 }).join('');
 const heading=isT?'전국자동차탁송 예약 · 차량탁송·로드탁송·장거리탁송':'전국대리운전 예약 · 심야대리운전·장거리대리운전';
 const lead=isT
  ?'전국탁송·전국자동차탁송을 찾는 고객은 일반 로드탁송, 정비차량 입출고, 장거리 차량 이동 중 목적을 먼저 구분하세요. 자동차탁송업체·차량탁송회사 상담 시 운행 가능한 차량인지, 차량 열쇠와 인수·인계 담당자가 누구인지 확인합니다.'
  :'전국대리운전·대리운전업체·대리운전회사를 찾는 고객은 출발지와 목적지, 귀가 예정 시각부터 확인하세요. 일반 야간 귀가, 장거리대리운전, 골프장 편도 대리운전, 법인·단체 운전은 기사 대기·복귀 조건이 서로 다릅니다.';
 const practice=isT
  ?'<h3>탁송요금과 24시 차량 이동 문의</h3><p>24시탁송·24시간탁송·심야탁송은 상담 요청 시간과 실제 출발 가능 시간이 다를 수 있습니다. 차량의 주행 가능 상태, 출발·도착 주소, 희망 인계 시각, 통행료·주차비·기사 복귀 비용 포함 여부를 확인해 최종 견적을 상담합니다. 주행이 불가능한 차량은 로드탁송과 견인·적재운송을 구분해야 합니다.</p><p><a href="/service/long-distance-taksong/">장거리탁송 안내</a> · <a href="/service/taksong-purpose/">정비·중고차·렌트카 탁송</a> · <a href="/taksong/types/">차종별 차량탁송</a></p>'
  :'<h3>대리운전요금과 야간·장거리 예약 문의</h3><p>대리운전요금은 출발 주차장·도착지, 심야 시간, 경유·대기, 기사 접근과 복귀 교통편에 따라 달라집니다. 골프장 왕복 일일기사와 라운딩 후 편도 대리운전은 서로 다른 서비스입니다. 법인카드 결제나 단체 이용 조건은 예약 전에 확인합니다.</p><p><a href="/service/long-distance-daeri/">장거리대리운전 안내</a> · <a href="/service/golf/">골프대리운전</a> · <a href="/service/corporate/">법인대리운전</a> · <a href="/service/daily-driver/">일일기사</a></p>';
 return '<section id="national-commercial-intents-'+kind+'" aria-label="전국 '+service+' 예약과 지역 선택">'+
 '<h2>'+heading+'</h2><p>'+lead+'</p>'+practice+
 '<h3>전국 17개 시·도 '+service+' 지역별 안내</h3><p>지역명은 상담 정보를 찾는 기준입니다. 각 링크는 기존 정식 행정구역 주소로 연결되며, 모든 지역에 기사가 상주하거나 즉시 배차된다는 뜻은 아닙니다.</p>'+
 '<ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:7px;padding-left:20px">'+provinceLinks+'</ul>'+
 '<h3>개별 정보가 검토된 주요 지역 '+service+' 상세 안내</h3><p>지역명만 바꾼 주소 목록 대신 개별 출발 환경과 인수·인계 조건을 정리한 기존 안내를 우선 연결합니다. 이 안내는 완료 운행이나 상주 기사 보증이 아닙니다. 원주·진주·나주·김천 혁신도시는 정확한 출발 동과 도착지를 확인해 주세요.</p>'+
 '<ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:7px;padding-left:20px">'+focusLinks+'</ul>'+
 '<p><a href="/coverage/">17개 시·도 및 전체 지역 안내</a> · <a href="/region/">시·군·구·읍·면·동·리 주소 찾기</a></p>'+
 '<p><a href="/fare/?service='+kind+'">출발지·도착지 '+service+' 예상요금</a> · <a href="/reviews/history/?kind='+kind+'">확인된 실제 운행기록</a> · <a href="/region/">읍·면·동 지역 검색</a> · <a href="tel:18114294">대표전화 1811-4294</a></p>'+
 '<p><small>예상요금과 기존 운행내역은 현재 배차 확정이나 동일 요금 보장이 아닙니다. 기사 배정 가능 여부와 보험 적용 범위는 예약 조건에 따라 확인합니다.</small></p></section>';
}

// Nationwide commercial hubs: crawlable, factual links to completed records from
// distinct priority regions, not an artificial regional-URL inventory.
const evidenceByService=Object.freeze(Object.fromEntries(['taksong','daeri'].map(kind=>{
 const usedRides=new Set();
 const records=[];
 for(const p of priorityRegionalPages){
  if(p.kind!==kind||records.length>=12)continue;
  const r=regionByFullName.get(p.region);
  if(!r||!['시도','시','군','구'].includes(r.level))continue;
  const ride=indexableHistoricalRides.find(x=>x.service===kind&&!usedRides.has(x.id)&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개'&&matchingHistoryRegion(x,r,regions));
  if(!ride)continue;
  usedRides.add(ride.id);
  records.push({region:r,ride});
 }
 return [kind,records];
})));
function nationwideEvidenceSection(kind){
 const label=kind==='taksong'?'자동차탁송':'대리운전';
 const records=evidenceByService[kind]||[];
 if(!records.length)return '';
 return '<section id="national-verified-history-links"><h2>실제 완료 '+label+' 기록과 관련 지역</h2><p>보존된 운행완료 자료에서 지역이 확인되는 일부 사례입니다. 당시 요금은 현재 견적·즉시 배차를 보장하지 않습니다.</p><ul>'+
  records.map(({region,ride})=>'<li><a href="'+esc(servicePath(region,kind))+'">'+esc(seoRegionLabel(region)+label+' 지역 안내')+'</a> · <a href="/reviews/history/'+encodeURIComponent(ride.id)+'/">'+esc(ride.date+' '+ride.departure+' → '+ride.destination+' 운행완료 기록')+'</a></li>').join('')+
  '</ul><p><a href="/reviews/history/?kind='+kind+'">완료 운행기록 전체 검색</a></p></section>';
}
// Place-intent searches nationwide resolve to existing canonical administrative service pages.
// These are search/navigation labels, NOT proof of local dispatch, office presence or completed rides.
// Landmarks never create autogenerated near-duplicate indexable pages.
const nationwidePlaceIntent=[
 ['백운계곡대리운전','daeri','경기도 포천시','계곡·펜션 출발 주차장과 장거리 귀가 예약'],
 ['포천영북면대리운전','daeri','경기도 포천시','영북면 외곽 출발지·기사 복귀 동선 확인'],
 ['산정호수대리운전','daeri','경기도 포천시','산정호수 숙박·식당 출발 위치 확인'],
 ['포천일동대리운전','daeri','경기도 포천시','일동면 식당·골프장 주변 야간 예약'],
 ['포천이동대리운전','daeri','경기도 포천시','이동면 갈비촌·백운계곡 주차장 위치'],
 ['가평현리대리운전','daeri','경기도 가평군','조종면 현리 출발·골프장 이용 후 예약'],
 ['가평설악대리운전','daeri','경기도 가평군','가평군 설악면 출발·목적지 확인(설악산 아님)'],
 ['남한산성대리운전','daeri','경기도 광주시','남한산성 주변 주차장·야간 접근 조건'],
 ['인천공항대리운전','daeri','인천광역시 영종구 운서동','터미널·주차장·희망 출발시각 구분'],
 ['인천공항탁송','taksong','인천광역시 영종구 운서동','공항 터미널·차량 인수·인계 장소 확인'],
 ['인구대리운전','daeri','강원특별자치도 양양군','양양 인구해변 생활권 관광·야간 출발'],
 ['인구해변대리운전','daeri','강원특별자치도 양양군','인구·죽도해변 숙소와 주차 위치 확인'],
 ['경포대대리운전','daeri','강원특별자치도 강릉시','경포대 숙박·해변 출발 주차 위치'],
 ['속초대리운전','daeri','강원특별자치도 속초시','관광지·숙박시설 야간 출발'],
 ['대천해수욕장대리운전','daeri','충청남도 보령시','해수욕장 출발·장거리 귀가 상담'],
 ['만리포대리운전','daeri','충청남도 태안군','해변 숙박시설과 주차장 위치'],
 ['청풍호대리운전','daeri','충청북도 제천시','호반 관광지·숙소 출발 확인'],
 ['전주한옥마을대리운전','daeri','전북특별자치도 전주시 완산구','한옥마을 주변 주차장 위치'],
 ['변산해수욕장대리운전','daeri','전북특별자치도 부안군','해변·펜션 출발 시간 및 기사 접근'],
 ['여수돌산대리운전','daeri','전라남도 여수시','돌산 숙박시설·관광지 시외 귀가'],
 ['담양대리운전','daeri','전라남도 담양군','담양 관광지·식당 출발 시간 확인'],
 ['해운대대리운전','daeri','부산광역시 해운대구','숙소·모임 장소와 실제 차량 주차 위치'],
 ['김해공항탁송','taksong','부산광역시 강서구','공항·주차장 차량 인수 인계 상담'],
 ['경주보문단지대리운전','daeri','경상북도 경주시','리조트·골프장 출발 예약'],
 ['덕유산탁송','taksong','전북특별자치도 무주군','산행 출발지와 차량 회수 지점 확인'],
 ['지리산성삼재탁송','taksong','전라남도 구례군','성삼재 인근 산행 차량 이동 조건'],
 ['제주공항탁송','taksong','제주특별자치도 제주시','공항 인근 차량 인수·인계 조건 확인'],
 ['영종도탁송','taksong','인천광역시 영종구','영종도 차량 인수·인계 위치와 공항권 이동 상담'],
 ['강화도탁송','taksong','인천광역시 강화군','강화도 관광지·숙소 출발 및 장거리 차량 인계'],
 ['을왕리대리운전','daeri','인천광역시 영종구 을왕동','을왕리 숙소·식당·해변 주변 주차 위치'],
 ['을왕리해수욕장대리운전','daeri','인천광역시 영종구 을왕동','을왕리해수욕장 야간 귀가 및 사전 예약'],
 ['삼목항대리운전','daeri','인천광역시 영종구','삼목항 선착장·주차장 위치 확인'],
 ['구읍뱃터대리운전','daeri','인천광역시 영종구','구읍뱃터 선착장과 식당가 출발 위치'],
 ['동막해수욕장대리운전','daeri','인천광역시 강화군','강화 동막해변 펜션·주차장 출발'],
 ['민머루해수욕장대리운전','daeri','인천광역시 강화군','석모도 민머루해변 귀가와 외곽 배차 예약'],
 ['왕산해수욕장대리운전','daeri','인천광역시 영종구 을왕동','영종도 왕산해변 주차장·숙소 출발'],
 ['하나개해수욕장대리운전','daeri','인천광역시 영종구','무의도 하나개해변 출발 및 기사 복귀 조건'],
 ['장봉도대리운전','daeri','인천광역시 옹진군','섬 지역 선박 운항 및 차량 접근 가능 여부 별도 확인'],
 ['방아머리해수욕장대리운전','daeri','경기도 안산시','대부도 방아머리 관광지·주차장 출발'],
 ['제부도대리운전','daeri','경기도 화성시','제부도 진출입·통행 가능시간 확인'],
 ['궁평리해수욕장대리운전','daeri','경기도 화성시','궁평항 인근 해변 주차 위치'],
 ['꽃지해수욕장대리운전','daeri','충청남도 태안군','안면도 꽃지해변 숙소·주차장'],
 ['몽산포해수욕장대리운전','daeri','충청남도 태안군','태안 몽산포 펜션·야간 출발'],
 ['학암포해수욕장대리운전','daeri','충청남도 태안군','학암포 캠핑장과 해변 주차 위치'],
 ['무창포해수욕장대리운전','daeri','충청남도 보령시','무창포 숙박시설·야간 귀가'],
 ['춘장대해수욕장대리운전','daeri','충청남도 서천군','서천 춘장대 해변 출발과 기사 복귀'],
 ['격포해수욕장대리운전','daeri','전북특별자치도 부안군','격포항·해변 관광지 출발 위치'],
 ['선유도해수욕장대리운전','daeri','전북특별자치도 군산시','고군산군도 선유도 차량 위치·접근 여건'],
 ['속초해수욕장대리운전','daeri','강원특별자치도 속초시','속초해변 관광지·숙박시설 출발'],
 ['낙산해수욕장대리운전','daeri','강원특별자치도 양양군','낙산해변 숙박시설·주차장 출발'],
 ['하조대해수욕장대리운전','daeri','강원특별자치도 양양군','하조대 주변 주차 위치 및 예약'],
 ['죽도해변대리운전','daeri','강원특별자치도 양양군','양양 죽도·인구해변 야간 출발'],
 ['주문진해수욕장대리운전','daeri','강원특별자치도 강릉시','주문진 해변 식당가·숙박시설 출발'],
 ['정동진해수욕장대리운전','daeri','강원특별자치도 강릉시','정동진 해변 관광지·주차장 출발'],
 ['망상해수욕장대리운전','daeri','강원특별자치도 동해시','망상해변 야간 귀가 및 장거리 상담'],
 ['삼척해수욕장대리운전','daeri','강원특별자치도 삼척시','삼척해변 숙소·주차장 출발'],
 ['해운대해수욕장대리운전','daeri','부산광역시 해운대구','해운대해변 공영·건물 주차장 위치 구분'],
 ['광안리해수욕장대리운전','daeri','부산광역시 수영구','광안리 주변 야간 모임 후 차량 출차'],
 ['송정해수욕장대리운전','daeri','부산광역시 해운대구','송정해변 숙소·식당 출발'],
 ['다대포해수욕장대리운전','daeri','부산광역시 사하구','다대포해변 주차 위치와 기사 접근'],
 ['일산해수욕장대리운전','daeri','울산광역시 동구','울산 일산해변 식당·주차장 출발'],
 ['진하해수욕장대리운전','daeri','울산광역시 울주군','진하해변 숙박·야간 귀가'],
 ['영일대해수욕장대리운전','daeri','경상북도 포항시','포항 영일대해변 모임·주차장 출발'],
 ['구룡포해수욕장대리운전','daeri','경상북도 포항시','구룡포 해변 주변 주차·귀가 상담'],
 ['경주나정해수욕장대리운전','daeri','경상북도 경주시','경주 나정해변 관광지 출발'],
 ['상주은모래비치대리운전','daeri','경상남도 남해군','남해 상주해변 숙박시설 출발'],
 ['구조라해수욕장대리운전','daeri','경상남도 거제시','거제 구조라해변 숙소·주차장 출발'],
 ['학동몽돌해수욕장대리운전','daeri','경상남도 거제시','거제 학동해변 외곽 예약'],
 ['여수만성리해수욕장대리운전','daeri','전라남도 여수시','만성리 검은모래해변 주변 출발'],
 ['율포해수욕장대리운전','daeri','전라남도 보성군','율포해변 숙박시설·야간 귀가'],
 ['명사십리해수욕장대리운전','daeri','전라남도 완도군','완도 신지명사십리 해변 출발'],
 ['함덕해수욕장대리운전','daeri','제주특별자치도 제주시','함덕해변 관광객 주차장·숙소 출발'],
 ['협재해수욕장대리운전','daeri','제주특별자치도 제주시','협재해변 출발·차량 위치 확인'],
 ['중문색달해수욕장대리운전','daeri','제주특별자치도 서귀포시','중문색달해변 숙박시설 출발'],
 ['표선해수욕장대리운전','daeri','제주특별자치도 서귀포시','표선해변 외곽 출발·예약 조건']
];
function nationwidePlaceIntentLinks(kind){
 const matches=nationwidePlaceIntent.filter(x=>x[1]===kind);
 const grouped=new Map();
 for(const [keyword,service,full,guide] of matches){
  const r=regionByFullName.get(full);
  if(!r)continue;
  const province=full.split(' ')[0];
  if(!grouped.has(province))grouped.set(province,[]);
  grouped.get(province).push('<li><a href="'+esc(servicePath(r,service))+'">'+esc(keyword)+'</a> — '+esc(guide)+'</li>');
 }
 if(!grouped.size)return '';
 return '<section id="nationwide-place-intent-navigation"><h2>전국 관광지·공항·계곡·골프장 '+(kind==='taksong'?'차량탁송':'대리운전')+' 지역 찾기</h2><p>장소명 검색을 해당 지역의 공식 서비스 안내로 연결합니다. 이 목록은 해당 장소에 기사가 상주한다거나 현재 배차가 확정됐다는 뜻이 아닙니다. 정확한 출발지·도착지, 날짜와 시간을 확인하고 예약하세요.</p>'+
 [...grouped].map(([province,items])=>'<h3>'+esc(province)+'</h3><ul>'+items.join('')+'</ul>').join('')+
 '<p><a href="/coverage/">전국 17개 시·도 지역 전체 안내</a> · <a href="/fare/?service='+kind+'">예상요금 조회</a> · <a href="tel:18114294">대표 상담 1811-4294</a></p></section>';
}
// Reuse the existing fare screen: no new endpoint, automatic route request, or quote calculation.
function nationalHubQuoteEntry(kind){
 const isT=kind==='taksong',label=isT?'자동차탁송':'대리운전';
 const inputStyle='display:block;width:100%;min-height:48px;margin-top:4px;padding:10px;border:1px solid #9cb9d8;border-radius:8px;font:inherit';
 return '<form id="national-'+kind+'-quote-entry-20261202" action="/fare/" method="get" aria-label="'+label+' 출발·도착 예상요금 조회" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px;align-items:end;margin:12px 0">'+
 '<input type="hidden" name="service" value="'+kind+'"><label>출발지<input required name="from" maxlength="150" placeholder="예: 부산 해운대구" style="'+inputStyle+'"></label>'+
 '<label>도착지<input required name="to" maxlength="150" placeholder="예: 서울 강남구" style="'+inputStyle+'"></label>'+
 '<button class="cta" type="submit" style="min-height:48px;border:0;font:inherit;font-weight:800;cursor:pointer">예상요금 확인</button></form>'+
 '<p><small>기존 요금조회 화면에서 입력한 구간을 확인합니다. 과거 완료요금과 현재 예상요금은 다르며 최종 금액과 배차는 상담으로 확인합니다.</small></p>';
}
function serviceHub(kind){
 const label=kind==='taksong'?'탁송':'대리운전',host=process.env.PUBLIC_HOST||'jeongukdaeri.kr';
 const isT=kind==='taksong';
 const featuredLinks='<section><h2>실제 운행 구간별 '+label+' 안내</h2><ul>'+(isT?featuredTaksongRoutes.map(x=>'<li><a href="/taksong/route/'+x.slug+'/">'+esc(x.from+' → '+x.to+' 탁송')+'</a></li>'):featuredDaeriRoutes.map(x=>'<li><a href="/daeri/route/'+x.slug+'/">'+esc(x.from+' → '+x.to+' 대리운전')+'</a></li>')).join('')+'</ul></section>';
 const nightTaksongPriority=isT?'<section id="24-hour-taksong" aria-label="24시탁송 야간·심야 차량탁송"><h2>24시간 즉시배차 요청 · 24시탁송 · 야간·심야 자동차탁송</h2><p>밤늦은 차량 이동, 새벽 차량 인수·인계, 장거리탁송 및 지방 간 이동을 상담합니다. 24시간 즉시배차 요청을 우선 접수하고 가능한 기사 배차를 신속히 확인합니다. 다만 지역·시간대별 기사 수급에 따라 즉시 배차가 어려울 수 있어 모든 지역의 즉시 배차를 보장하지는 않습니다. 지역·시간·기사 접근 및 복귀 교통편에 따라 가능 여부가 달라집니다.</p><h3>24시탁송 예약 전 확인사항</h3><ol><li>출발지 주소·주차장 위치와 도착지 주소</li><li>차종·차량 상태 및 차량 키 전달 방식</li><li>희망 인수·인계 날짜와 시간, 현장 담당자</li><li>경유지·통행료·야간 출입 제한과 기사 복귀 조건</li></ol><p>홈페이지 예상요금은 참고용이며 심야·장거리·외곽 지역은 실제 배차 조건을 확인한 뒤 금액을 안내합니다. 확인되지 않은 운행사례나 확정 요금은 표시하지 않습니다.</p><p><a class="cta" href="tel:18114294">24시탁송 상담 1811-4294</a> · <a href="/fare/?service=taksong">탁송 예상요금 조회</a> · <a href="/reviews/history/">실제 운행기록 확인</a></p><h3>지역별 24시탁송 상담</h3><p><a href="/taksong/busan/">부산탁송</a> · <a href="/taksong/daegu/">대구탁송</a> · <a href="/taksong/ulsan/">울산탁송</a> · <a href="/taksong/gangwon/">강원도탁송</a> · <a href="/region/">전국 지역 검색</a></p></section>':'';
 const taksongSearchSignals=isT?'<section id="taksong-search-intent"><h2>자동차탁송 · 24시탁송 · 장거리탁송 지역별 안내</h2><p>차량탁송, 자동차탁송, 24시탁송, 야간탁송, 심야탁송은 출발 지역과 도착 지역, 차량 인수·인계 시간에 따라 상담 조건이 달라집니다. 지역명만 바꾼 운행후기 대신 확인된 운행기록과 실제 서비스 조건을 구분해 제공합니다.</p><h3>차량탁송 이용 목적별 안내</h3><p><a href="/service/taksong-purpose/">서비스센터 입고·출고, 렌트카, 중고차, 경매장 탁송</a> · <a href="/taksong/types/">차종별 탁송</a> · <a href="/reviews/history/?kind=taksong">확인된 운행기록</a></p><h3>지방 주요 도시 탁송</h3><p><a href="/taksong/busan/">부산자동차탁송</a> · <a href="/taksong/daegu/">대구자동차탁송</a> · <a href="/taksong/ulsan/">울산자동차탁송</a> · <a href="/taksong/gangwon/">강원도탁송</a> · '+[['기장군','부산광역시 기장군'],['세종','세종특별자치시'],['창원','경상남도 창원시'],['대전','대전광역시'],['속초','강원특별자치도 속초시'],['강릉','강원특별자치도 강릉시']].map(([name,full])=>{const r=regionByFullName.get(full);if(!r)throw Error('Missing canonical priority taksong region: '+full);return '<a href="'+esc(servicePath(r,'taksong'))+'">'+esc(name+'자동차탁송')+'</a>'}).join(' · ')+' · <a href="/region/">전국 지역 검색</a></p><p><a href="/fare/?service=taksong">출발·도착 예상요금 확인</a> · <a href="tel:18114294">24시탁송 상담 1811-4294</a></p></section>':'';
 const casinoPriority=gangwonPrioritySearch.national(kind);
 const intro=isT?'자동차탁송은 고객이 지정한 장소에서 차량을 인수하여 목적지로 이동시키는 서비스입니다. 장거리 차량 이동, 중고차 인도, 서비스센터 입출고 등 이용 목적에 따라 차량 인수·인계 조건을 먼저 확인합니다.':'대리운전은 고객의 차량을 기사가 운전하는 서비스입니다. 장거리 이동, 골프장 이동, 야간 운전 등 상황에 따라 출발 시간과 기사 배차·복귀 조건을 확인합니다.';
 const faq=isT?[
 ['탁송요금은 어떻게 결정되나요?','출발지와 도착지의 실제 도로거리, 차량 종류, 운행 시간대, 기사 접근·복귀 교통편, 통행료 및 인수·인계 조건을 종합하여 상담합니다. 홈페이지 계산 결과는 참고요금이며 확정 금액이 아닙니다.'],
 ['장거리탁송은 미리 예약해야 하나요?','장거리나 외곽 지역 출발은 기사 이동 및 복귀 조건에 따라 배차가 지연될 수 있습니다. 출발 희망 시각과 인계 가능 시간을 정해 미리 상담하는 것이 좋습니다.'],
 ['차량 인수할 때 무엇을 준비하나요?','차량 위치, 차종, 키 전달 방법, 인수 담당자 연락처, 목적지 인계 장소를 확인합니다. 주차장 출입이나 출고 마감 시간이 있다면 사전에 알려주세요.'],
 ['탁송과 대리운전은 어떻게 다른가요?','탁송은 차량을 지정된 목적지로 이동시키는 서비스이며, 대리운전은 고객 차량의 운전을 대신하는 서비스입니다. 고객 동승 여부와 운행 목적에 맞는 서비스로 상담하세요.']
 ]:[
 ['대리운전 요금은 어떻게 정해지나요?','출발지·도착지, 이용 시간, 도로거리, 기사 수급과 복귀 여건에 따라 달라집니다. 계산기의 금액은 참고용이며 실제 배차 가능 여부와 최종 요금은 상담으로 확인합니다.'],
 ['장거리대리운전도 가능한가요?','전국 장거리 이동을 상담할 수 있습니다. 장거리 운행은 기사 복귀 교통편과 출발 시각을 함께 확인해야 하므로 사전 예약을 권합니다.'],
 ['골프장 출발도 예약할 수 있나요?','골프장 위치와 라운딩 종료 예정 시각, 도착지, 차량 종류를 알려주시면 기사 배차 가능 여부를 확인합니다. 외곽 골프장은 사전 상담이 도움이 됩니다.'],
 ['야간에 바로 배차되나요?','시간대와 지역의 기사 수급에 따라 달라집니다. 24시 상담 안내가 즉시 배차 보장을 의미하지는 않습니다.']
 ];
 const faqHtml='<section><h2>전국 '+label+' 예약 전 자주 묻는 질문</h2>'+faq.map(([q,a])=>'<h3>'+esc(q)+'</h3><p>'+esc(a)+'</p>').join('')+'</section>';
 const customerJourney=isT?'':'<section aria-label="전국대리운전 빠른 안내"><h2>필요한 대리운전 서비스를 선택하세요</h2><p>장거리 귀가, 골프장 이동, 일일기사와 법인 이용 목적에 맞춰 안내합니다. 출발지와 도착지, 희망 시간을 알려주시면 요금과 배차 가능 여부를 확인합니다.</p><p><a href="/service/long-distance-daeri/">장거리 대리운전</a> · <a href="/service/golf/">골프장 대리운전</a> · <a href="/service/daily-driver/">일일기사</a> · <a href="/service/corporate/">법인 대리운전</a></p><p><a class="cta" href="/fare/?service=daeri">대리운전 예상요금 조회</a> · <a href="tel:18114294">예약 상담 1811-4294</a> · <a href="/reviews/">실제 운행기록 보기</a></p><p>예상요금은 참고용입니다. 날짜·시간, 기사 접근과 복귀 여건에 따라 실제 요금과 배차 가능 여부가 달라집니다.</p></section><section><h2>전국대리운전 예약 방법</h2><ol><li>출발지와 도착지, 이용 날짜와 시간을 정합니다.</li><li>예상요금을 조회하고 차종과 경유지 등 필요한 내용을 준비합니다.</li><li>1811-4294로 상담해 최종 요금과 기사 배차 가능 여부를 확인한 후 예약합니다.</li></ol><p>장거리나 외곽 골프장은 미리 예약하면 배차 조건을 확인하는 데 도움이 됩니다. 긴급 호출은 지역과 시간에 따라 요금이 높아지거나 배차가 늦어질 수 있습니다.</p></section>';
 const nationalDriverGuide=isT?'':'<section id="national-driver-guide"><h2>전국대리운전 이용 목적별 준비사항</h2><h3>일반·심야 대리운전</h3><p>식사나 모임 후 고객의 차량으로 이동할 때는 출발지 주차장 위치와 도착 주소, 출발 예정 시각을 알려주세요. 심야에는 지역별 기사 접근 여건이 달라 즉시 배차를 보장할 수 없습니다.</p><h3>장거리 대리운전</h3><p>서울·수도권과 지방을 오가는 이동은 도착지까지의 실제 주행 조건뿐 아니라 운행을 마친 기사의 복귀 교통편도 중요합니다. 날짜·시간·경유지를 확정하여 사전에 상담하는 것이 좋습니다.</p><h3>골프장 대리운전과 일일기사</h3><p>라운딩 종료 후 편도로 이동하는 대리운전과 출발부터 복귀까지 동행하는 일일기사는 다른 일정입니다. 왕복·대기 시간, 식대·통행료 등 추가 조건을 구분하여 예약 상담을 요청해주세요.</p><p>고객의 차량을 대신 운전하는 대리운전과 차량만 인수·인계하는 <a href="/taksong/">자동차탁송</a>은 이용 목적이 다릅니다. 최종 요금과 배차 가능 여부는 <a href="tel:18114294">1811-4294 상담</a>으로 확인합니다.</p></section>';
 const regionalStories=isT?'':'<section id="regional-driver-stories"><h2>전국대리운전 지역별 예약｜서울·경기·인천·부산·대구·강원·충청·전라</h2><p>지역명만 나열하지 않고 이용 목적에 따른 출발지 위치, 기사 접근 및 복귀 조건을 구분합니다. 모든 지역의 기사 상주나 즉시 배차, 완료 실적을 뜻하지 않습니다.</p><h3>서울·경기·인천대리운전｜강남·서초·송파·판교·용인·송도</h3><p>강남·서초 회식 후 귀가와 판교·용인 골프장 이동은 출발 건물, 주차장, 경유 및 왕복 대기를 구분합니다. 인천 송도와 계양에서 수도권으로 이동할 때는 목적지와 기사 복귀 교통편도 확인합니다. <a href="/daeri/seoul/">서울대리운전</a> · <a href="/daeri/incheon/">인천대리운전</a> · <a href="/daeri/gyeonggi/yongin-si/">용인대리운전</a></p><h3>강원도대리운전｜둔내·횡성·평창·진부·태백·영월·정선·속초·강릉</h3><p>둔내·횡성·평창·진부의 골프장·관광지 출발은 차량이 있는 장소와 희망 출발 시간을, 태백·영월·정선에서는 산간·심야 기사 수급과 복귀 여건을 확인합니다. 속초·강릉에서 수도권으로 향하는 장거리 운행도 같은 기준으로 상담합니다. <a href="/daeri/gangwon/">강원도대리운전</a></p><h3>부산·대구·경상대리운전｜해운대·기장·범어동·김해·창원</h3><p>부산 해운대·기장의 장거리 이동은 도착지와 복귀편을, 대구 범어동·수성구 골프장 왕복은 운행 시간과 현장 대기 시간을 각각 확인합니다. 김해·창원에서 다른 시·도로 이동할 때에도 정확한 주차 위치를 알려주세요. <a href="/daeri/busan/">부산대리운전</a> · <a href="/daeri/daegu/">대구대리운전</a></p><h3>충청·전라 대리운전｜세종·천안·아산·청주·광주·전주·여수</h3><p>충청권 업무·골프 일정과 전라권 시외 장거리 귀가는 출발 시간과 도착지, 경유지, 배차 가능 여부를 구분해 상담합니다. <a href="/region/?service=daeri">전국 지역 찾기</a></p><p><a href="/service/corporate/">법인대리운전</a> · <a href="/service/golf/">골프장대리운전</a> · <a href="/service/daily-driver/">일일기사</a> · <a href="tel:18114294">상담 1811-4294</a></p></section>';
 const longDistanceDaeriSourceCases=[
  {date:'2026-10-23',departure:'해운대중동',destination:'평택신장동'},
  {date:'2026-10-23',departure:'고흥군',destination:'종로숭인동'},
  {date:'2026-10-19',departure:'창원시 월영동',destination:'부산 부산진구'}
 ];
 const longDistanceDaeriExamples=isT?'':(()=>{
  const completed=longDistanceDaeriSourceCases.map(ref=>publicRides.find(x=>x.service==='daeri'&&x.verified===true&&x.status==='completed'&&x.date===ref.date&&x.departure===ref.departure&&x.destination===ref.destination&&x.fare));
  const items=completed.filter(Boolean).map(x=>'<li><a href="'+rideUrl(x)+'">'+esc(x.date+' '+x.departure+' → '+x.destination+' 장거리대리운전 운행완료')+'</a> · 당시 기록 요금 '+esc(x.fare)+'</li>').join('');
  return '<section id="long-distance-daeri-verified"><h2>장거리대리운전 실제 운행완료 사례</h2><p>고객이 확인한 완료 운행기록 중 지역 간 이동 사례입니다. 아래 요금은 해당 운행 날짜와 배차 조건에서 기록된 과거 금액이며 지금도 동일한 금액으로 배차된다는 의미가 아닙니다.</p><ul>'+items+'</ul><h3>장거리 운행 예약 전 확인사항</h3><ol><li>출발지의 정확한 주차 위치와 도착지 주소를 알려주세요.</li><li>희망 출발 날짜·시각, 경유지 및 도착 희망 시간을 확인하세요.</li><li>차량 종류와 대기·통행료 등 추가 조건을 미리 전달해주세요.</li><li>운행 후 기사 복귀 교통편과 지역별 기사 수급을 확인하고 최종 요금·배차 여부를 상담으로 확정해주세요.</li></ol><p><a href="/fare/?service=daeri">장거리대리운전 예상요금 조회</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p></section>';
 })();
 const earlierDaeriPosts=isT?'':'<section id="national-driver-source-links"><h2>기존 장거리·법인대리운전 안내 자료</h2><p>번개탁송대리운전 네이버 블로그에 2026년 8월 25일 이전 게시된 자료입니다. 게시 당시 내용과 현재 상담 조건은 다를 수 있으며, 현재 스마트24 홈페이지 상담은 1811-4294입니다.</p><ul><li><a href="https://blog.naver.com/wjdtnr4757/224388328571" target="_blank" rel="noopener noreferrer">8월 24일 서울·부산·대구·광주·완도 장거리대리운전 예약 안내</a></li><li><a href="https://blog.naver.com/wjdtnr4757/224381997772" target="_blank" rel="noopener noreferrer">8월 18일 지방 장거리대리운전 요금·예약 시 확인사항</a></li><li><a href="https://blog.naver.com/wjdtnr4757/224371958009" target="_blank" rel="noopener noreferrer">8월 8일 법인대리운전 법인카드 등록 안내</a></li></ul></section>';
 const operationalNotice=isT?'<section id="taksong-24-hour-and-weather"><h2>24시탁송 · 전국 24시간 차량 이동 상담 안내</h2><p><strong>24시탁송</strong>은 야간·새벽을 포함해 전국 차량탁송을 상담하는 서비스입니다. 상담 접수와 실제 기사 배정·출발은 다르며, 모든 지역에 기사가 상주하거나 즉시 배차된다는 뜻은 아닙니다.</p><p><strong>월요일이나 악천후, 특히 지방·산간·해안 등 외곽에서</strong> 탁송기사 배정 및 도착이 지연되거나 안전상 운행이 어려울 수 있습니다. 폭우·폭설·강풍·도로 통제 시에는 출발 시간과 실제 배차 가능 여부를 먼저 확인해 주세요. 모든 월요일에 지연되는 것은 아닙니다.</p><p><a href="tel:18114294">24시탁송 상담 1811-4294</a> · <a href="/fare/?service=taksong">예상요금 확인</a></p></section>':'<section id="daeri-weather-notice"><h2>전국대리운전 예약 안내｜월요일·악천후 배차 지연 가능</h2><p>월요일 특정 시간대와 비·눈·강풍 등 악천후에는 특히 지방 외곽, 해안·산간·골프장 출발 대리운전의 기사 배정이나 도착이 지연될 수 있습니다. 월요일마다 지연되는 것은 아니며 실제 기사 수급·도로 상황에 따라 달라집니다.</p><p><a href="tel:18114294">대리운전 상담 1811-4294</a></p></section>';
 const curatedArchiveHub=isT?'<section id="national-taksong-blog-archive"><h2>전국 자동차탁송 지역별 공개 블로그 글 찾기</h2><p>지역·서비스별 네이버 블로그 원문을 확인할 수 있습니다. 서울·인천 도심 출고, 강원 산간·해안, 항만 선적, 서비스센터·중고차·렌트카 이동은 차량 인수 방법과 기사 복귀 조건이 다릅니다. 개별 운행완료 여부와 현재 요금은 공개 제목만으로 판단하지 않습니다.</p><p><a href="/blog/archive/capital-taksong/">서울·경기·인천탁송 원문</a> · <a href="/blog/archive/gangwon-taksong/">강원도탁송 원문</a> · <a href="/blog/archive/gyeongsang-taksong/">경상탁송 원문</a> · <a href="/blog/archive/jeolla-taksong/">전라탁송 원문</a> · <a href="/blog/archive/chungcheong-taksong/">충청탁송 원문</a> · <a href="/blog/archive/vehicle-taksong/">중고차·서비스센터탁송 원문</a> · <a href="/blog/archive/mountain-cycle/">종주 산행·자전거 차량회수</a></p><p>제주도 차량 선적과 항구 인계는 <a href="/blog/archive/jeju-taksong/">제주탁송 자료실</a>에서 별도로 확인하세요. 제주탁송 전용 상담은 <a href="tel:18775245">1877-5245</a>이며, 다른 전국 차량탁송 상담은 <a href="tel:18114294">1811-4294</a>입니다.</p></section>':'<section id="national-daeri-blog-archive"><h2>전국 대리운전 실제 원문·골프장 일일기사 비교</h2><p>일반 심야 귀가, 시·도 간 장거리 대리운전, 골프장 편도 대리운전과 왕복·대기 포함 일일기사는 예약 방식이 다릅니다. 공개 블로그 글은 당시 조건을 참고하는 자료이며 현재 배차·요금은 상담으로 확정합니다.</p><p><a href="/blog/archive/general-daeri/">전국·장거리대리운전 원문</a> · <a href="/blog/archive/golf-corporate-daily/">골프장·법인·일일기사 원문</a> · <a href="/service/golf/">골프장 편도 예약</a> · <a href="/service/daily-driver/">왕복 일일기사 예약</a> · <a href="/reviews/history/?kind=daeri">완료 운행기록</a></p></section>';
 const verifiedTaksongProof=isT?publicRides.filter(x=>x.service==='taksong'&&x.verified===true&&x.status==='completed'&&x.departure&&x.destination&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개'&&x.date&&x.fare).slice(0,5):[];
 const taksongTrustFirst=isT?'<section id="taksong-trust-first-20261106" aria-label="전국 자동차탁송 실제 운행과 요금 확인" style="padding:20px;border:2px solid #bad1e5;border-radius:13px;background:#f5faff"><h2>자동차탁송 예약 전, 실제 운행기록과 인수·인계 방법을 확인하세요</h2><p>스마트24탁송은 고객이 지정한 차량을 운전하여 출발지에서 목적지로 이동시키는 로드탁송을 안내합니다. 차량 운반 트럭 이용 여부나 보험 보장범위는 작업 유형과 배차 조건별로 확인해야 하며 자동으로 보장하지 않습니다.</p><nav aria-label="탁송 예약 빠른 확인"><a href="/reviews/history/?kind=taksong">실제 완료 탁송기록 확인</a> · <a href="/fare/?service=taksong">출발·도착 예상요금</a> · <a href="/service/taksong-purpose/">렌트카·중고차·정비센터·경매장 탁송</a> · <a href="tel:18114294">대표 상담 1811-4294</a></nav><h3>확인된 완료 운행 구간</h3>'+(verifiedTaksongProof.length?'<p>다음은 원본에서 운행완료와 출발·도착지·당시 금액이 확인되는 기록만 연결했습니다. 과거 요금은 현재 견적과 다릅니다.</p><ol>'+verifiedTaksongProof.map(x=>'<li><a href="'+esc(rideUrl(x))+'">'+esc(x.date+' '+x.departure+' → '+x.destination)+'</a> · 당시 '+esc(x.fare)+'</li>').join('')+'</ol>':'<p>현재 이 영역에 표시할 출발·도착지가 모두 확인된 운행완료 기록이 없습니다. <a href="/reviews/history/?kind=taksong">탁송 운행기록 목록</a>에서 공개 자료를 확인해 주세요.</p>')+'<h3>탁송 우선 지역별 차량 이동 안내</h3><p>지역별 안내는 현재 기사 상주나 완료 운행 실적을 뜻하지 않습니다. 각 지역의 공개된 실제 운행기록을 별도로 확인하세요.</p><nav aria-label="우선 자동차탁송 지역"><a href="/taksong/busan/">부산탁송</a> · <a href="/taksong/daegu/">대구탁송</a> · <a href="/taksong/ulsan/">울산탁송</a> · <a href="/taksong/gyeongnam/changwon-si/">창원탁송</a> · <a href="/taksong/sejong/">세종탁송</a> · <a href="/taksong/gangwon/sokcho-si/">속초탁송</a> · <a href="/taksong/gangwon/gangreung-si/">강릉탁송</a> · <a href="/설악산탁송/">설악산종주 차량탁송</a></nav><h3>차량 인수부터 인계까지 4단계</h3><ol><li><strong>접수:</strong> 정확한 출발지·목적지, 차종, 운행 가능 상태, 희망 날짜·시각을 전달합니다.</li><li><strong>배차 조건 확인:</strong> 기사 접근·복귀 시간, 도로 여건, 비용 포함 항목과 보험 적용 여부를 상담합니다.</li><li><strong>인수:</strong> 주차 위치와 키 전달자, 차량 상태 및 현장 출입 조건을 당사자 간 확인합니다.</li><li><strong>인계:</strong> 목적지 수령자와 열쇠 전달 위치, 차량 확인 및 인도 절차를 사전에 합의합니다.</li></ol><h3>요금과 보장 조건은 무엇을 확인하나요?</h3><p>예상요금은 도로거리 기반 참고 정보입니다. 통행료·주차비·대기료·기사 복귀 비용·별도 선적 비용의 포함 여부를 상담해 확인하고, 운행 전 보험 적용 및 보장 범위도 실제 계약 조건으로 확인하세요. 기사 상주·즉시배차·모든 차종 운행을 보장하지 않습니다.</p><p><a href="tel:18114294"><strong>탁송 상담 1811-4294</strong></a> · <a href="/fare/?service=taksong">견적 먼저 비교하기</a></p></section>':'';

 const taksongOutdoorRoutes=isT?'<section id="taksong-outdoor-handover"><h2>설악산·지리산 종주 및 자전거길 차량탁송</h2><p>산행과 자전거 종주에서는 출발 주차장과 종착 지점이 서로 다를 수 있습니다. 고객 차량의 인수 장소와 인계 장소, 열쇠 전달 방법, 차량 주차 가능 여부를 먼저 확인하세요. 자전거 자체 운송과 고객 자동차 이동은 별도 서비스입니다.</p><h3>산행 종주 차량 이동</h3><p><a href="/설악산탁송/">설악산 오색·한계령·소공원·백담사 차량탁송 안내</a> · <a href="/지리산탁송/">지리산 성삼재·중산리·대원사 차량탁송 안내</a></p><h3>자전거 종주 차량 이동</h3><p><a href="/route-taksong/">전국 자전거길 종주탁송 안내</a> · <a href="/route-taksong/centers/">자전거길 인증센터 출발·도착 선택</a></p><ul><li><a href="/route-taksong/courses/yeongsan/">영산강길종주탁송 · 담양댐↔영산강하굿둑 차량회수</a></li><li><a href="/route-taksong/courses/seomjin/">섬진강길종주탁송 · 생활체육공원↔배알도 차량 인수·인계</a></li><li><a href="/route-taksong/courses/eastcoast/">동해안자전거길 종주탁송 · 경포대·통일전망대·울진·영덕</a></li><li><a href="/route-taksong/courses/nakdonggang/">낙동강자전거길 종주탁송 · 인증센터별 차량회수</a></li><li><a href="/special/national-cycling-tour/">국토종주자전거길 정코스·역코스 차량회수</a></li></ul><p>각 코스의 실제 배차 가능 여부와 요금은 출발·도착 장소, 시간 및 기사 복귀 조건에 따라 확인합니다. <a href="/fare/?service=taksong">탁송 예상요금 조회</a> · <a href="tel:18114294">차량탁송 상담 1811-4294</a></p></section>':'';
 const taksongCenterHandover=isT?'<section id="taksong-service-center-handover"><h2>자동차 서비스센터 입고·출고탁송 및 사고대차 차량 이동</h2><p>정비 예약 차량은 센터의 입고 가능 시간, 차량 키 전달 담당자, 정비 접수처와 출고 후 수령 장소를 사전에 확인해야 합니다. 블루핸즈·수입차 서비스센터·렌트카 반납 등 목적별로 인수·인계 조건이 다릅니다. 센터와의 공식 제휴나 기사 상주를 의미하지 않습니다.</p><h3>서비스센터 탁송 전 확인사항</h3><ol><li>센터명과 지점 주소, 입고·출고 가능 시각</li><li>차종과 차량 운행 가능 상태, 주차장 출입 절차</li><li>접수·수령 담당자, 차량 키와 서류 전달 방법</li><li>출발지·도착지 및 기사 복귀 조건에 따른 최종 요금</li></ol><p><a href="/service/taksong-purpose/">서비스 목적별 탁송 안내</a> · <a href="/business/rental-car/">렌트카·사고대차 탁송</a> · <a href="/reviews/taksong/">실제 탁송 운행기록</a> · <a href="/fare/?service=taksong">탁송 예상요금</a> · <a href="tel:18114294">입출고탁송 상담 1811-4294</a></p></section>':'';
 let answerFirst=isT
  ?'<section id="national-taksong-direct-answer" aria-labelledby="national-taksong-question"><h2 id="national-taksong-question">전국자동차탁송은 어떻게 예약하고 요금을 확인하나요?</h2><p>스마트24 전국자동차탁송은 출발지에서 차량을 인수해 지정된 도착지로 이동하는 서비스를 상담합니다. 출발·도착 주소, 차종, 운행 가능 상태, 인수·인계 희망 시각을 알려주면 예상요금을 조회하고 기사 배정 가능 여부와 최종 금액을 확인할 수 있습니다. 24시 상담 안내는 전국 모든 지역의 즉시 배차 보장을 의미하지 않습니다.</p><p><a href="/fare/?service=taksong">전국탁송 예상요금 조회</a> · <a href="/reviews/history/?kind=taksong">실제 완료 탁송기록</a> · <a href="/service/long-distance-taksong/">장거리탁송 안내</a> · <a href="/special/24-hour-service/">24시탁송·새벽 차량 인계</a> · <a href="tel:18114294">예약상담 1811-4294</a></p></section>'
  :'<section id="national-daeri-direct-answer" aria-labelledby="national-daeri-question"><h2 id="national-daeri-question">전국대리운전 전화 호출·요금조회·예약</h2><p>지금 대리운전이 필요하면 전화로 출발지와 목적지를 알려 주세요. 24시·야간·심야 귀가와 전국 장거리대리운전은 지역과 시간에 따른 기사 수급 및 복귀 조건을 확인합니다. 전화 상담은 즉시 배차 보장이 아닙니다.</p><div id="national-daeri-call-first" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin:12px 0"><a class="cta" href="tel:18114294" aria-label="전국대리운전 전화 호출 1811-4294" style="display:flex;align-items:center;justify-content:center;min-height:54px;font-size:20px;text-align:center">지금 대리운전 전화하기 1811-4294</a><a class="cta" href="/fare/?service=daeri" style="display:flex;align-items:center;justify-content:center;min-height:54px;text-align:center">출발·도착 대리운전 요금조회</a></div><p id="national-daeri-quick-reservation-20261212"><strong>예약 유형 바로 선택:</strong> <a href="/service/card-daeri/">카드대리운전·신용카드·체크카드</a> · <a href="/service/corporate/#corporate-year-end-booking-20261209">송년회·망년회 단체예약</a> · <a href="/service/corporate/#corporate-card-daeri-20261210">법인카드대리운전</a> · <a href="/service/long-distance-daeri/">전국 장거리대리운전</a> · <a href="/special/24-hour-service/">심야·새벽·24시대리운전</a></p><p>고객 차량을 기사가 대신 운전하는 서비스입니다. 예약 시 희망 출발 시간과 경유·대기 조건을 알려 주시고 최종 요금과 기사 배차 가능 여부는 상담으로 확인합니다. <a href="/reviews/?owner=20261129&amp;kind=daeri">최신 실제 대리운전 완료기록·당시 요금</a> · <a href="/reviews/history/?kind=daeri">과거 실제 완료 운행기록</a> · <a href="/special/24-hour-service/">24시 상담 및 야간 이용 안내</a></p><p><strong>이용 목적별 안내:</strong> <a href="/service/long-distance-daeri/">장거리 대리운전</a> · <a href="/service/golf/">골프장 대리운전</a> · <a href="/service/daily-driver/">일일기사·왕복</a> · <a href="/service/corporate/">법인대리운전·정산</a></p><p><strong>지역별 예약:</strong> <a href="/daeri/busan/">부산대리운전</a> · <a href="/daeri/daegu/">대구대리운전</a> · <a href="/daeri/gangwon/gangreung-si/">강릉대리운전</a> · <a href="/daeri/gyeongnam/changwon-si/">창원대리운전</a> · <a href="/region/">전국 지역 검색</a></p></section>';
 const taksongIntentChoice=isT?'<section id="national-taksong-intent-choice-20261117" aria-label="자동차탁송 이용 목적별 안내"><h2>자동차탁송 인수인계·요금 확인: 일반 차량과 종주 차량을 구분하세요</h2><p>일반 자동차탁송은 주행 가능한 차량의 출발 주차 위치, 키 전달자와 도착지 수령인을 확인합니다. 출발·도착 주소와 차종·시간을 입력해 예상요금을 조회한 뒤 보험 적용 범위와 최종 배차 조건을 상담해 주세요. <a href="/service/taksong/">차량 인수인계 절차 자세히</a> · <a href="/fare/?service=taksong">출발·도착 예상요금 확인</a></p><p>산행·자전거 종주는 출발지에 남겨둔 자동차를 다른 하산지·인증센터로 옮기는 목적이므로 일반 차량 인계와 구분합니다. <a href="/설악산탁송/">설악산 오색·한계령·소공원 차량 회수</a> · <a href="/지리산탁송/">지리산 종주탁송</a> · <a href="/route-taksong/">자전거 종주 탁송 코스</a> · <a href="/route-taksong/centers/">인증센터 안내</a></p><p>이 안내는 각 지역의 배차를 보장하지 않으며, 기존 <a href="/reviews/history/?kind=taksong">실제 운행기록</a>의 요금과 현재 견적은 다릅니다.</p></section>':'';
 answerFirst=answerFirst.replace('</section>',nationalHubQuoteEntry(kind)+require('./lib/priority-booking-nav-20261215.cjs').render(kind)+'</section>');
 answerFirst=(isT?nationalRideReviewLead('taksong'):'')+answerFirst+taksongIntentChoice+(isT?'':nationalRideReviewLead('daeri'));
 const provinceLinks='<section id="national-service-provinces"><h2>전국 시·도 '+label+'</h2>'+(isT?'':'<p>야간·심야·24시 대리운전은 현재 차량이 있는 출발 시·도를 선택하면 시·군·구별 예약 안내를 확인할 수 있습니다. 급하게 귀가해야 할 때는 지역 검색이나 요금 입력 없이 <a href="tel:18114294">1811-4294 전화 상담</a>으로 출발지와 목적지를 알려 주세요.</p>')+regionServiceLinks(majorRegions,kind)+'</section>';
 if(isT)answerFirst+=provinceLinks;
 const body=answerFirst+nationwidePlaceIntentLinks(kind)+nationwideEvidenceSection(kind)+'<section id="national-lodging-golf-discovery-20261204"><h2>전국 리조트·호텔·모텔·골프장 '+label+' 예약</h2><p><a href="/'+kind+'/activities/stay/">리조트·호텔·모텔·콘도·펜션 '+label+'</a> · <a href="/'+kind+'/activities/golf/">골프장 '+label+'</a> · <a href="/service/long-distance-'+kind+'/">장거리 '+label+'</a> · <a href="/fare/?service='+kind+'">예상요금 조회</a></p><p>실제 차량이 있는 숙박시설 또는 골프장의 주소와 주차 위치를 알려 주세요. 고객 동승 여부와 차량만 이동하는 예약을 구분합니다.</p></section>'+ruralDiscovery.national(kind)+'<section id="gangnam-yulhyeon-national-b2b-20261122"><h2>서울강남대리운전·강남탁송 | 율현동매매탁송·수입차탁송·법인후불대리운전</h2><p><a href="'+servicePath(gangnamYulhyeonSeo.district,kind)+'">강남구'+(kind==='daeri'?'대리운전':'탁송')+'</a> · <a href="'+servicePath(gangnamYulhyeonSeo.focus,kind)+'">율현동'+(kind==='daeri'?'법인·후불 대리운전':'매매단지·수입차탁송')+'</a>에서 실제 출발 주차장·도착지·기사 접근·복귀 및 법인 정산을 확인합니다. 강남 외곽·심야는 배차가 지연될 수 있어 예약 상담을 권장하며 무조건 배차를 약속하지 않습니다.</p></section>'+gangnamPremiumCorporate.nationalSection(kind)+gangnamCEO.nationalSection(kind)+gangnamPremiumIntercity.nationalSection(kind)+exporterB2BSales.nationalSection(kind)+sokchoRoutes.nationalSection(kind)+'<section id="chungcheong-4-province-national-discovery"><h2>충청도대리운전·충청도탁송 | 충남·충북·대전·세종</h2><p>펜션·팬션·관광지·골프장·호텔·낚시터 주변 출발과 장거리 예약은 <a href="/region/chungcheong-daeri-taksong/">충청권 4개 권역·32개 시군구 안내</a>에서 실제 차량 주차장 주소를 선택하세요.</p></section>'+taksongTrustFirst+nationwideServiceIntentHub(kind)+operationalNotice+(isT?regionalCommercialVehicles.hubSection():'')+taksongOutdoorRoutes+taksongCenterHandover+(isT?serviceCenterTaksong.markup(true):'')+(isT?'<section id="specialized-business-taksong-hub"><h2>렌터카·중고차 딜러·수출차·경매장 기업탁송 상담</h2><p>고정거래처는 반복 이동 구간, 월 예상 대수, 출고·반납 마감시각과 인수·인계 담당자를 기준으로 운행 조건을 협의합니다. 확정 단가·전담 기사·법인 제휴 여부는 상담으로 확인합니다.</p><p><a href="/business/rental-car/">렌트카·보험사 사고대차탁송</a> · <a href="/business/used-car/">중고차 딜러·매매단지탁송</a> · <a href="/business/export-port/">송도수출단지·항만탁송</a> · <a href="/business/auction/">경매장 차량탁송</a> · <a href="/blog/archive/vehicle-taksong/">기존 블로그 원문</a> · <a href="tel:18114294">고정거래처 상담 1811-4294</a></p></section>':'')+(isT?'<section id="seoul-taksong-seven-articles"><h2>서울 25개 구 · 7권역 자동차탁송 블로그형 안내</h2><p>3~4개 구씩 묶어 차량 인수 환경과 실제 발행된 네이버 원문을 연결했습니다.</p><p><a href="/blog/seoul-taksong/">서울 7개 권역 전체보기</a> · <a href="/taksong/seoul/">서울탁송 요금·예약</a></p></section>':'')+curatedArchiveHub+staticOriginalSourceSection(isT?'service/taksong/index.html':'service/daeri/index.html',isT?'real-original-taksong-links-20261102':'real-original-daeri-links-20261102')+(isT?'':daeriBlogEditorial.national(majorRegions,servicePath,esc))+nationalDriverGuide+metroLongDistanceDirectory(kind)+regionalStories+priorityRegionLinks(kind)+naverFocus50Hub(kind)+'<section><h2>출발지·도착지별 '+label+' 찾기</h2><p><a href="/route-search/?service='+kind+'">전국 시·군·구·읍·면·동·리 구간 검색</a> · <a href="/route-search/?from=%EB%8C%80%EA%B5%AC&amp;service='+kind+'">대구에서 전국 지역 '+label+'</a></p></section>'+serviceJourneyLinks(kind)+customerJourney+nightTaksongPriority+taksongSearchSignals+casinoPriority+'<section><h2>전국 '+label+' 예약·요금·지역별 안내</h2><p>'+esc(intro)+'</p><p>전국 지역별 기사 상주나 즉시 배차를 보장하지 않으며, 실제 가능 여부는 상담 시 확인합니다.</p><p><a class="cta" href="/fare/?service='+kind+'">'+label+' 예상요금 계산하기</a> · <a href="tel:18114294">대표 상담 '+PHONE+'</a></p></section>'+
 '<section id="reservation-guide"><h2>'+label+' 예약할 때 필요한 정보</h2>'+(isT?'<ol><li>차량이 있는 출발지의 정확한 주소와 주차 위치</li><li>도착지 주소와 희망 인수·인계 날짜 및 시각</li><li>차종·주행 가능 상태와 차량 키 전달 방법</li><li>현장 담당자, 경유지, 통행료 및 기타 요청사항</li></ol>':'<ol><li>기사와 만날 출발지 주소 및 주차 위치</li><li>목적지 주소, 경유지와 희망 출발 시각</li><li>차종·동승 인원과 차량 특이사항</li><li>야간·장거리 이동 및 기타 요청사항</li></ol>')+'<p>거리만으로 최종 요금을 확정하지 않으며, 기사 접근·복귀 여건을 확인합니다.</p></section>'+
 bookingGuide(kind)+faqHtml+longDistanceDaeriExamples+earlierDaeriPosts+featuredLinks+
 (isT?'<section><h2>차종·서비스별 자동차탁송</h2><p>국산차·수입차·전기차·화물차 및 서비스센터 입출고 등 차량 종류와 이용 목적에 따라 확인할 사항이 다릅니다.</p><p><a href="/taksong/types/">차종별 자동차탁송</a> · <a href="/service/taksong-purpose/">서비스센터 입출고·정비차량탁송</a> · <a href="/service/long-distance-taksong/">장거리 자동차탁송</a> · <a href="/service/heavy-truck-taksong/">화물차·특장차 탁송</a></p></section>':'<section><h2>장거리·골프장 대리운전</h2><p>일반 시내 이동과 달리 장거리·골프장 출발은 운행 후 기사 복귀 여건이 배차에 영향을 줄 수 있습니다. 출발 예정 시각과 목적지를 함께 알려주세요.</p></section>')+
 '<section><h2>주요 지역 '+label+'</h2>'+regionServiceLinks(quickRegions,kind)+'</section>'+
 '<section id="iksan-busong-national-locality-20261122"><h2>익산대리운전·익산탁송 | 부송동 생활상권·영등동·어양동</h2><p>익산시 대표 안내와 부송동 실제 차량 주차장 출발을 구분합니다. <a href="'+servicePath(iksanBusongSeo.city,kind)+'">익산'+label+' 전체 지역</a> · <a href="'+servicePath(iksanBusongSeo.focus,kind)+'">익산부송동'+label+'</a> · <a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(iksanBusongSeo.focus.full_name)+'">부송동 예상요금 조회</a>. 지역별 배차 가능 여부는 상담으로 확인합니다.</p></section>'+'<section><h2>전국 지역 검색</h2><form action="/region/" method="get"><input type="hidden" name="service" value="'+kind+'"><label>지역명 <input name="q" placeholder="예: 서울, 부산, 인천"></label><button>지역 찾기</button></form><p>지역 검색 후 '+label+' 전용 페이지를 선택할 수 있습니다.</p></section>';
 const hubImage='/assets/smart24-'+kind+'-brand.png';
 const hubCard=serviceVehicleGallery(kind);
 const hubDescription=isT
  ?'고객 차량만 출발지에서 인수하여 목적지까지 이동하고 차량 상태와 키를 확인해 인계합니다. 현재 요금과 기사 배정은 출발·도착 위치, 차종 및 시간 상담 후 확정합니다.'
  :'고객의 차량을 기사가 대신 운전하는 서비스입니다. 일반·심야·장거리·골프장 대리운전은 탑승·대기·복귀 조건과 최종 요금을 상담 후 확인합니다.';
 const primaryDriverLinks=isT?'':[
  ['골프대리운전','/service/golf/','골프장 편도·왕복·대기·복귀 조건'],
  ['일일기사','/service/daily-driver/','업무·골프 일일 운전의 시간·식대·대기 조건'],
  ['법인대리운전','/service/corporate/','법인 정기·단체 운행과 정산 방식'],
  ['법인카드대리운전','/service/corporate/','사전 승인·등록된 법인카드 결제수단 확인'],
  ['카드대리운전','/service/card-daeri/','개인 신용카드·체크카드와 영수증 가능 여부 사전 확인']
 ].map(([word,url,detail])=>'<li><a href="'+url+'"><strong>'+word+'</strong></a> — '+detail+'</li>').join('');
 const focusedDriverSection=isT?'':'<section id="four-specialized-driver-services"><h2>골프대리운전·일일기사·법인대리운전·법인카드대리운전</h2><p>서비스별 운행·기사 대기·복귀·정산 방식을 구분합니다. 법인카드는 모든 결제수단을 무조건 받는다는 의미가 아니며 등록·승인 여부를 상담해야 합니다.</p><ul>'+primaryDriverLinks+'</ul><p><a href="/region/">시·도부터 시·군·구, 읍·면·동·리까지 지역별 대리운전업체·회사 검색</a></p></section>';
 const serviceCardSection='<section id="national-'+kind+'-business-card" aria-label="전국 '+label+' 전용 대표 명함" style="max-width:700px;margin:15px auto"><h2>전국 '+label+' 대표 명함 · '+PHONE+'</h2><p>'+hubDescription+'</p><figure style="margin:12px auto;max-width:640px"><a href="'+hubImage+'" target="_blank" rel="noopener noreferrer" aria-label="전국 '+label+' 전용 명함 크게 보기"><img src="'+hubImage+'" width="1200" height="800" alt="전국 '+label+' 전용 상담 명함, 대표전화 '+PHONE+'" loading="eager" decoding="async" fetchpriority="high" style="display:block;width:100%;height:auto;border-radius:12px"></a><figcaption>전국 '+label+' 상담 대표번호 <a href="tel:18114294">'+PHONE+'</a> · 안내용 디자인 이미지(실제 운행사진 아님)</figcaption></figure></section>';
 return layout(isT?'전국자동차탁송 요금 확인·인수인계｜실제 운행기록·후기':seoRules.get('/daeri/').title,isT?'자동차탁송 인수인계와 출발·도착 예상요금 확인, 실제 운행기록·후기. 설악산·지리산 산행 및 자전거 종주 차량 회수 상담 1811-4294.':'전국대리운전 예상요금 조회와 예약 상담. 장거리·골프장·일일기사·법인 서비스와 실제 운행기록을 확인하세요. '+PHONE,(isT?body.replace('</section>','</section>'+focusedDriverSection+serviceCardSection+hubCard):body.replace('</section>','</section>'+provinceLinks).replace(ownerReview.national('daeri'),ownerReview.national('daeri')+focusedDriverSection+serviceCardSection+hubCard)),'https://'+host+'/'+kind+'/','https://'+host+hubImage);
}
function regionKeywordLabel(r,kind,short=false){
 const parts=r.full_name.split(' ').filter(p=>!['(직할)','직할'].includes(p));
 const location=short?r.name:parts.length>1?parts.slice(1).join(''):r.name;
 return location+(kind==='daeri'?'대리운전':'탁송');
}
function regionKeywordDirectory(kind,page=1){
 const host=process.env.PUBLIC_HOST||'jeongukdaeri.kr',label=kind==='daeri'?'대리운전':'탁송';
 const publicRegions=regions.filter(r=>!['(직할)','직할'].includes(r.name));
 const size=250,total=Math.ceil(publicRegions.length/size),requested=Number(page),current=Math.min(total,Math.max(1,Number.isSafeInteger(requested)?requested:1));
 const items=publicRegions.slice((current-1)*size,current*size);
 const links=items.map(r=>'<li><a href="'+servicePath(r,kind)+'">'+esc(regionKeywordLabel(r,kind))+'</a></li>').join('');
 const nav='<p>'+(current>1?'<a href="/keywords/'+kind+'/?page='+(current-1)+'">이전</a> · ':'')+'페이지 '+current+' / '+total+(current<total?' · <a href="/keywords/'+kind+'/?page='+(current+1)+'">다음</a>':'')+'</p>';
 const body='<section><h2>전국 행정구역 '+label+' 키워드</h2><p>지역명과 '+label+'을 조합한 목록입니다. 키워드를 클릭하면 해당 지역의 서비스 상세 안내와 요금조회로 이동합니다. 실제 서비스 가능 여부와 요금은 별도 확인이 필요합니다.</p><p><a href="/keywords/taksong/">탁송 키워드</a> · <a href="/keywords/daeri/">대리운전 키워드</a></p>'+nav+'<ul>'+links+'</ul>'+nav+'</section>';
 return layout('전국 '+label+' 키워드 목록','전국 지역별 '+label+' 키워드 목록',body,'https://'+host+'/keywords/'+kind+'/?page='+current,null);
}
function routeKeywords(from,to,kind){
 const a=String(from||'').trim(),b=String(to||'').trim(),service=kind==='daeri'?'대리운전':'탁송';
 if(!a||!b||a.length>80||b.length>80)return [];
 return [...new Set([a+'에서 '+b+' '+service,(a+b+service).replace(/\s+/g,''),a+' → '+b+' '+service+' 요금'])];
}
function routeKeywordSearchPage(from,to,kind,page=1){
 const host=process.env.PUBLIC_HOST||'jeongukdaeri.kr',service=kind==='daeri'?'대리운전':'탁송';
 from=String(from).trim().slice(0,80);to=String(to).trim().slice(0,80);
 const matches=regions.filter(r=>[r.full_name,r.name,...regionAliases(r)].some(n=>compact(n)===compact(from)));
 const origin=matches.length===1?matches[0]:(matches.length===0?routeKeywordPages.resolveOrigin(from):null);
 const originName=origin?(origin.address||origin.full_name):from,originLabel=origin?(origin.kind==='airport'?origin.name:seoRegionLabel(origin)):from;
 const seoulDirectory=origin?.full_name==='서울특별시'&&!to;
 const destinations=from&&!to?regions.filter(r=>(!origin||r.slug!==origin.slug)&&
  (!seoulDirectory||['시도','시','군','구','읍'].includes(r.level))):[];
 const total=Math.max(1,Math.ceil(destinations.length/100)),current=Math.min(total,Math.max(1,parseInt(page,10)||1));
 const items=to?[{full_name:to,name:to}]:destinations.slice((current-1)*100,current*100);
 const navUrl=n=>'/route-search/?'+new URLSearchParams({from:originName,service:kind,page:String(n)}).toString();
 const nav=destinations.length?'<p>'+destinations.length.toLocaleString('ko-KR')+'개 도착지 · '+current+' / '+total+'페이지 '+(current>1?'<a href="'+esc(navUrl(current-1))+'">이전</a> · ':'')+(current<total?'<a href="'+esc(navUrl(current+1))+'">다음</a>':'')+'</p>':'';
 const choices=matches.length>1?'<section><h2>출발 지역을 구분해 주세요</h2><ul>'+matches.map(r=>'<li><a href="'+esc('/route-search/?'+new URLSearchParams({from:r.full_name,to,service:kind}))+'">'+esc(r.full_name)+'</a></li>').join('')+'</ul></section>':'';
 const rows=matches.length>1?'':items.map(r=>{
  const label=r.slug?seoRegionLabel(r):r.name,terms=routeKeywords(originLabel,label,kind);
  const fare='/fare/?'+new URLSearchParams({from:originName,to:r.full_name,service:kind,auto:'1'}).toString();
  const destinationMatches=r.slug?[r]:regions.filter(x=>[x.full_name,x.name,...regionAliases(x)].some(alias=>compact(alias)===compact(r.name)));
  const dest=destinationMatches.length===1?destinationMatches[0]:(destinationMatches.length===0?routeKeywordPages.resolveOrigin(r.name):null);
  const target=origin&&dest&&origin.slug!==dest.slug?routeKeywordPages.path(origin,dest,kind):fare;
  const reverse=seoulDirectory?'<p><a href="'+esc('/route-search/?'+new URLSearchParams({
   from:r.full_name,to:originName,service:kind
  }))+'">'+esc(label+'에서 서울 '+service)+'</a></p>':'';
  return '<li><a href="'+esc(target)+'">'+esc(terms[0]||'')+'</a>'+reverse+'<p>'+esc(terms.slice(1).join(' · '))+'</p><p>출발: '+esc(originName)+' / 도착: '+esc(r.full_name)+'</p></li>';
 }).join('');
 const examples=[['부산','인천'],['기장군','대구'],['대구',''],['서울',''],['김해공항','서울'],['김해공항',''],['강릉','부산']];
 const body='<section><h2>출발지에서 전국 지역으로 '+service+'</h2><form action="/route-search/" method="get"><label>출발지 <input name="from" maxlength="80" required value="'+esc(from)+'" placeholder="예: 대구, 부산, 기장군"></label> <label>도착지 <input name="to" maxlength="80" value="'+esc(to)+'" placeholder="비우면 전국 지역 전체"></label> <label>서비스 <select name="service"><option value="taksong"'+(kind==='taksong'?' selected':'')+'>탁송</option><option value="daeri"'+(kind==='daeri'?' selected':'')+'>대리운전</option></select></label> <button type="submit">구간 찾기</button></form><p>시·도, 시·군·구, 읍·면·동·리 출발·도착 조합입니다. 구간을 선택하면 해당 구간의 예약 안내로 연결되고 요금계산기에서 주소를 확인할 수 있습니다. 실제 운행 사례나 확정 요금이 아니며 배차 가능 여부는 상담으로 확인합니다.</p><ul>'+examples.map(([a,b])=>'<li><a href="'+esc('/route-search/?'+new URLSearchParams({from:a,to:b,service:kind}))+'">'+esc(a+'에서 '+(b||'전국 지역')+' '+service)+'</a></li>').join('')+'</ul></section>'+choices+nav+(rows?'<section><h2>'+esc(originLabel)+' 출발 '+service+' 구간</h2><ul>'+rows+'</ul></section>':'')+nav;
 return layout('전국 '+service+' 출발·도착 구간 찾기','지역별 출발지와 도착지를 조합해 예상요금을 조회하세요.',body,'https://'+host+'/route-search/',null);
}
// Recruitment searches are separate from customer booking searches.
// Reuse the two national and 34 existing provincial canonical pages only.
function recruitmentIntent(raw){
 const key=String(raw||'').normalize('NFKC').replace(/[\s·]/g,'');
 if(!key||key.length>100)return null;
 const m=key.match(/^(.*?)(자동차탁송기사|로드탁송기사|화물차탁송기사|특장차탁송기사|대리운전기사|탁송기사|대리기사)(모집|지원|등록|구인)$/);
 if(!m)return null;
 const kind=m[2].startsWith('대리')?'daeri':'taksong',hub='/recruit/'+kind+'/';
 const place=m[1].replace(/^전국/,'');
 if(!place)return hub;
 const exact=nationwideExplorer.resolve(place+(kind==='daeri'?'대리운전':'탁송'));
 if(!exact||exact.kind!==kind||!exact.region)return null;
 const province=regionByFullName.get(exact.region.full_name.split(' ')[0]);
 return province&&province.level==='시도'?hub+province.slug+'/':null;
}
const recruitProvinceRows=load('data/recruitment-province-guidance-20261126.json').rows;
const recruitProvinceByName=new Map(recruitProvinceRows.map(x=>[x.province,x]));
if(recruitProvinceRows.length!==17||recruitProvinceByName.size!==17||
 regions.filter(r=>r.level==='시도').some(r=>!recruitProvinceByName.has(r.full_name)))throw Error('Recruitment province coverage mismatch');
for(const row of recruitProvinceRows){
 if(!['daeri','taksong'].every(k=>typeof row[k]==='string'&&row[k].length>=65)||
 !row.areas.every(a=>regionByFullName.has(row.province+' '+a)))throw Error('Invalid recruitment province source '+row.province);
}
function recruitmentLocalGuidance(region,kind){
 if(!region||region.level!=='시도'||!['daeri','taksong'].includes(kind))return '';
 const row=recruitProvinceByName.get(region.full_name);
 if(!row)return '';
 const name=kind==='taksong'?'탁송기사모집':'대리기사모집',label=kind==='taksong'?'차량탁송':'대리운전';
 const links=row.areas.map(a=>{
  const local=regionByFullName.get(row.province+' '+a);
  return '<a href="'+esc(servicePath(local,kind))+'">'+esc(a.replace(/^\(직할\) /,'')+' '+label+' 이용 안내')+'</a>';
 }).join(' · ');
 return '<section id="recruit-province-local-guidance-20261126"><h2>'+esc(row.province+' '+name+' · '+row.areas.map(a=>a.replace(/^\(직할\) /,'')).join('·')+' 운행 준비')+'</h2><p>'+esc(row[kind])+'</p><p>아래 지역 링크는 실제 고객 이용 조건을 참고할 수 있는 기존 서비스 안내이며, 모집 지점이나 해당 지역의 일감 보장을 의미하지 않습니다.</p><p>'+links+'</p><p><a href="tel:18114294">희망 운행 지역 및 기사 지원 상담 1811-4294</a></p></section>';
}
function recruitmentPage(kind,region){
 const isT=kind==='taksong',label=isT?'탁송기사':'대리운전기사',area=region?region.full_name:'전국',base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const url='/recruit/'+kind+'/'+(region?region.slug+'/':'');
 const title=region?area+' '+(isT?'탁송기사모집 · 자동차탁송기사 지원':'대리기사모집 · 대리운전기사 지원'):isT?'탁송기사모집 | 전국 자동차탁송기사 지원·등록 상담 스마트24':'대리기사모집 | 전국 대리운전기사 지원·등록 상담 스마트24';
 const desc=region?area+' '+(isT?'탁송기사모집':'대리기사모집')+'. '+recruitProvinceByName.get(area).areas.map(a=>a.replace(/^\(직할\) /,'')).join('·')+' 등 희망 지역, '+(isT?'운전 가능 차종·면허':'운행 시간·경력')+' 및 등록 상담 1811-4294.':isT?'전국 탁송기사 모집 안내. 차량 인수·인계 및 운행지역·기사 등록 조건 상담. 1811-4294.':'전국 대리기사 모집 안내. 운행 시간·지역·경력과 기사 등록 조건 상담. 1811-4294.';
 const provinces=regions.filter(r=>r.level==='시도').slice(0,20);
 const regionLinks=!region?'<section><h2>지역별 기사 모집 안내</h2><ul>'+provinces.map(r=>'<li><a href="/recruit/'+kind+'/'+r.slug+'/">'+esc(r.full_name)+' '+(isT?'탁송기사모집':'대리기사모집')+'</a></li>').join('')+'</ul></section>':'<section><h2>'+esc(area)+' 서비스 및 기사 지원 안내</h2><p>해당 지역의 운행 조건과 서비스 범위를 확인한 뒤 기사 등록·배차 가능 여부를 상담하세요.</p><ul><li><a href="'+servicePath(region,kind)+'">'+esc(area)+' '+(isT?'자동차탁송':'대리운전')+' 지역 안내</a></li><li><a href="/recruit/'+kind+'/">전국 '+label+' 모집 안내</a></li><li><a href="/fare/?service='+kind+'">출발·도착 예상요금 안내</a></li></ul></section>';
 const jobFocus=isT?'<section><h2>탁송기사 지원 시 안내할 사항</h2><p>차량을 인수하고 목적지에서 인계하는 로드탁송 업무를 희망하는 경우, 가능한 차종과 지역·거리, 이동 및 복귀 가능 시간, 차량 키와 인수·인계 확인 경험 등을 알려주세요. 현재 가능한 업무·등록 및 보험 적용 조건은 상담으로 확인하며 근무 조건이나 수입을 보장하지 않습니다.</p></section>':'<section><h2>대리운전기사 지원 시 안내할 사항</h2><p>대리운전 지원 상담 시 주 운행 지역, 야간·주말 등 가능한 시간, 운전 경력과 장거리 운행 가능 여부를 알려주세요. 배차 운영 방식, 등록 및 보험 적용 조건은 상담을 통해 확인합니다. 특정 시간의 일감이나 수입을 보장하지 않습니다.</p></section>';
 const supportFocus=isT?'<section id="recruit-taksong-vehicle-experience"><h2>자동차탁송기사모집 · 화물차·특장차 기사 지원</h2><p>승용차·SUV 등 일반 차량과 화물차·특장차는 운전 자격과 인수·인계 조건이 다릅니다. 화물차·대형차 지원자는 운전 가능한 등록 차종, 해당 면허, 실제 운전 경험과 희망 운행 지역을 알려주세요. 특수차는 별도 자격·보험 확인 후 상담합니다.</p><p><a href="/service/heavy-truck-taksong/">화물차·특장차 66종 차량 이동 안내</a> · <a href="/service/long-distance-taksong/">장거리 로드탁송 이용 안내</a></p></section>':'<section id="recruit-daeri-work-types"><h2>대리기사모집 · 일반·장거리·법인·골프장 운행 지원</h2><p>일반 시내 대리운전과 장거리·골프장·법인 운행은 일정, 출발지 접근과 기사 복귀 조건이 다릅니다. 희망 지역과 운행 가능 시간대, 경험을 알려주세요. 등록 및 실제 업무 배정 조건은 상담 후 확인합니다.</p><p><a href="/service/long-distance-daeri/">장거리 대리운전 안내</a> · <a href="/service/golf/">골프장 대리운전 안내</a> · <a href="/service/corporate/">법인 대리운전 안내</a></p></section>';
 const registration='<section id="recruit-registration-questions"><h2>기사 지원 상담 절차</h2><ol><li>대표번호 1811-4294로 지원 희망 서비스와 지역을 알려주세요.</li><li>운행 가능 시간, 차종·면허 및 운전 경력을 확인합니다.</li><li>등록에 필요한 서류와 보험 적용, 정산 및 실제 업무 조건을 담당자에게 확인합니다.</li></ol><p>개인정보나 면허증 사진을 공개 게시판에 올리지 마세요. 등록 가능 여부, 계약 형태 및 비용·수입은 개별 상담으로 확인하며 확정 채용이나 일감 보장을 의미하지 않습니다.</p></section>';
 const pageSchema=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:seoRules.get(url)?.title||title,url:base+url,description:seoRules.get(url)?.description||desc,isPartOf:{'@type':'WebSite',name:BRAND,url:base+'/'}}).replace(/</g,'\\u003c');
 const body='<script type="application/ld+json">'+pageSchema+'</script><section aria-label="기사모집 빠른 지원" style="background:#102e50;color:#fff;padding:20px;border-radius:12px;margin:8px 0 16px"><h1 style="color:#fff;margin:0 0 8px">'+(isT?'탁송기사모집':'대리기사모집')+' · '+esc(area)+'</h1><p style="color:#e9f4ff;margin:0 0 12px">'+esc(area)+' 기사 지원 안내 · 운행 지역·등록 조건 상담</p><a href="tel:18114294" style="display:inline-flex;align-items:center;min-height:52px;padding:10px 18px;border-radius:9px;background:#ffdc55;color:#142b43;font-weight:900;text-decoration:none">기사 지원 전화 1811-4294</a></section><figure><a href="tel:18114294"><img src="/assets/smart24-business-card-inline-v2.png" alt="'+esc(area+' '+(isT?'탁송기사모집':'대리기사모집')+' 상담 명함 1811-4294')+'" width="1200" height="800" loading="eager" fetchpriority="high" style="width:100%;height:auto;max-width:720px"></a><figcaption>기사 모집 상담 1811-4294</figcaption></figure><p>'+esc(desc)+'</p><section><h2>지원 및 상담</h2><p>전국에서 '+label+' 지원 상담을 받고 있습니다. 실제 배차 가능 지역, 운행 시간, 기사 등록 절차 및 필요한 확인 사항은 전화로 안내합니다. 특정 지역의 상시 배차나 수입을 보장하지 않습니다.</p><p><a href="tel:18114294">기사 지원 상담 1811-4294</a></p></section><section><h2>지원 전 확인할 사항</h2><p>주로 운행할 지역, 운행 가능한 요일과 시간, 장거리 이동 가능 여부, 운전 경력 등을 상담 시 알려주세요. 보험·등록 및 업무 조건은 상담 과정에서 확인합니다.</p></section>'+jobFocus+supportFocus+recruitmentLocalGuidance(region,kind)+registration+regionLinks+'<section><h2>관련 안내</h2><p><a href="/recruit/taksong/">전국 탁송기사 모집</a> · <a href="/recruit/daeri/">전국 대리운전기사 모집</a> · <a href="/'+kind+'/">'+(isT?'탁송':'대리운전')+' 서비스 안내</a></p></section>';
 return layout(title,desc,body,base+url,base+'/assets/smart24-business-card-inline-v2.png');
}

// Central SEO overrides: edit data/seo-pages.json; changes apply on next deployment.
const seoRules=new Map(load('data/seo-pages.json').pages.map(p=>[p.path,p]));
function applySeo(html,route){
 const rule=seoRules.get(route);
 if(!rule||typeof html!=='string')return html;
 const replaceTag=(input,regex,value)=>input.replace(regex,()=>value);
 if(rule.title){
  html=replaceTag(html,/<title>[\s\S]*?<\/title>/i,'<title>'+esc(rule.title)+'</title>');
  html=replaceTag(html,/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,'<meta property="og:title" content="'+esc(rule.title)+'">');
 }
 if(rule.description){
  html=replaceTag(html,/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,'<meta name="description" content="'+esc(rule.description)+'">');
  html=replaceTag(html,/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,'<meta property="og:description" content="'+esc(rule.description)+'">');
 }
 if(['/daeri/','/taksong/','/reviews/','/service/long-distance-daeri/','/recruit/daeri/','/recruit/taksong/'].includes(route)
    &&!html.includes('"@type":"WebPage"')){
  const host='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
  const name=rule.title||(route==='/daeri/'?'전국 대리운전':route==='/taksong/'?'전국 자동차탁송':'실제 완료 운행 기록');
  const schema={
   '@context':'https://schema.org','@type':'WebPage',
   name, url:host+route,
   description:rule.description||'스마트24 대리운전·자동차탁송 안내',
   isPartOf:{'@type':'WebSite',name:SITE_NAME,url:host+'/','@id':host+'/#website'}
  };
  // The two national canonical hubs describe distinct services, not local
  // branches, prices, reviews or guaranteed dispatch. Keep one page entity.
  if(route==='/daeri/'||route==='/taksong/'){
   const isT=route==='/taksong/',label=isT?'전국 자동차탁송':'전국 대리운전',url=host+route;
   schema.about={'@type':'Service','@id':url+'#service',url,name:label,
    serviceType:isT?'자동차탁송':'대리운전',
    description:isT?'고객 차량만 출발지에서 인수하여 지정 목적지로 이동하고 인계하는 서비스.':'고객이 동승한 차량을 기사가 대신 운전하여 목적지로 이동하는 서비스.',
    areaServed:{'@type':'Country',name:'대한민국'},
    provider:{'@type':'LocalBusiness','@id':host+'/#organization',name:SITE_NAME,url:host+'/',telephone:PHONE}};
   if(!html.includes('"@type":"BreadcrumbList"'))schema.breadcrumb={'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[
    {'@type':'ListItem',position:1,name:'홈',item:host+'/'},
    {'@type':'ListItem',position:2,name:label,item:url}]};
  }
  const safe=JSON.stringify(schema).replace(/</g,'\u005c\u0075'+'003c');
  html=html.replace('</head>','<script type="application/ld+json">'+safe+'</script></head>');
 }
 return html;
}

// One existing canonical per overnight search intent. Links are ordinary server HTML, not new indexable keyword pages.
const overnightProvinceNames={"seoul":"서울","busan":"부산","daegu":"대구","incheon":"인천","gwangju":"광주","daejeon":"대전","ulsan":"울산","sejong":"세종","gyeonggi":"경기","gangwon":"강원","chungbuk":"충북","chungnam":"충남","jeonbuk":"전북","jeonnam":"전남","gyeongbuk":"경북","gyeongnam":"경남","jeju":"제주"};
function overnightDiscovery(html,route){
 const m=String(route).match(/^\/(daeri|taksong)\/([^/]+)\/$/);
 if(route!=='/'&&(!m||!overnightProvinceNames[m[2]]))return html;
 if(html.includes('id="overnight-service-discovery-20261129"'))return html;
 const region=m?overnightProvinceNames[m[2]]:'전국';
 const lead=m&&m[1]==='taksong'?'새벽 차량 인수·인계는 주차장 출입과 차키 전달 권한, 도착지 수령 시간을 확인합니다.':'새벽 장거리 이동은 실제 탑승 위치와 목적지, 기사 접근 및 복귀 교통편을 확인합니다.';
 const longTaksong='<a href="/service/long-distance-taksong/">'+esc(region)+' 출발 장거리자동차탁송 비용·예약 안내</a>';
 const section='<section id="overnight-service-discovery-20261129"><h2>'+esc(region)+' 새벽·심야 장거리 이동 예약</h2><p>'+lead+' 상담 접수와 기사 배정은 다르며 즉시 배차를 보장하지 않습니다.</p><p>'+(m&&m[1]==='taksong'?longTaksong+' · ':'')+'<a href="/daeri/">24시간대리운전·24시대리 안내</a> · <a href="/service/long-distance-daeri/">새벽 장거리대리운전</a> · <a href="/special/24-hour-service/">24시탁송·새벽 차량탁송</a>'+(route==='/'?' · '+longTaksong:'')+'</p></section>';
 return html.includes('</main>')?html.replace('</main>',section+'</main>'):html.replace('</body>',section+'</body>');
}
let homepageGzip;
function respond(res,status,body,type='text/html; charset=utf-8'){
 // Public conversion tracking works on every Cloudtype HTML route, not just
 // the homepage. Force HTML revalidation when the production version changes.
 const isHtml=status===200&&type.startsWith('text/html;');
 if(isHtml){
  let html=Buffer.isBuffer(body)?body.toString('utf8'):String(body);
  // Keep an explicit, single Korean site name on every crawler-facing HTML page.
  // WebSite structured data remains root-only: no new duplicate WebSite nodes.
  // Normalize and deduplicate both identity tags, including legacy static pages.
  if(/<\/head>/i.test(html)){
   html=html.replace(/<meta\b(?=[^>]*\bproperty=["']og:site_name["'])[^>]*>/gi,'')
            .replace(/<meta\b(?=[^>]*\bname=["']application-name["'])[^>]*>/gi,'');
   const identityTags='<meta property="og:site_name" content="'+SITE_NAME+'"><meta name="application-name" content="'+SITE_NAME+'">';
   html=html.replace(/<\/head>/i,identityTags+'</head>');
  }

  // These three audited information pages are rendered without central SEO
  // overrides by their legacy handlers; synchronize their head and WebPage data.
  if(['/daeri/seoul/gangnam-gu/','/service/long-distance-daeri/','/service/long-distance-taksong/','/recruit/daeri/','/recruit/taksong/'].includes(res._smartPath||''))
    html=applySeo(html,res._smartPath);
  // Keep these three commercial WebPage identities aligned with their canonical search title.
  if(['/daeri/seoul/gangnam-gu/','/service/long-distance-daeri/','/service/long-distance-taksong/'].includes(res._smartPath||'')){
   const rule=seoRules.get(res._smartPath),url='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+res._smartPath;
   html=html.replace(/(<script\b(?=[^>]*\btype=["']application\/ld\+json["'])[^>]*>)([\s\S]*?)(<\/script>)/gi,(whole,open,source,close)=>{
    try{const doc=JSON.parse(source);let changed=false;
     const visit=node=>{if(Array.isArray(node)){node.forEach(visit);return}if(!node||typeof node!=='object')return;
      if([node['@type']].flat().includes('WebPage')&&(node.url===url||node['@id']===url+'#webpage')){node.name=rule.title;node.description=rule.description;changed=true;}
      if(node['@graph'])visit(node['@graph']);
     };visit(doc);
     return changed?open+JSON.stringify(doc).replace(/</g,'\\u003c')+close:whole;
    }catch{return whole;}
   });
  }
  // Human-reviewed descriptions are concise and unique for 16 priority canonicals.
  // Naver's 80-character guidance is advisory, not evidence of actual indexing.
  if(res._smartPath==='/service/taksong/')
   html=html.replace(/<\/h1>/i,heading=>heading+nationalRideReviewLead('taksong'));
  const publishedRide=publishedCaseByPath.get(res._smartPath);
  if(publishedRide){
   const ownerFacts=ownerReview.publishedFacts(publishedRide.id);
   if(ownerFacts&&!html.includes('id="owner-published-facts-20261129"'))html=html.replace(/<section id="related-service">/,section=>ownerFacts+section);
   const regionLinks=regionalEvidenceJourneys.renderReviewLinks(publishedRide.path);
   if(regionLinks&&!html.includes('id="verified-review-region-links-20261126"'))
    html=html.replace(/<section id="related-service">/,section=>regionLinks+section);
   const focusLinks=publishedFocusRegionLinks(publishedRide,html);
   if(focusLinks&&!html.includes('id="published-focus-region-links-20261128"'))
    html=html.replace(/<section id="related-service">/,section=>focusLinks+section);
   const quoteUrl=esc(rideFareUrl(publishedRide));
   html=html.replace('<a href="/fare/">현재 예상요금 조회','<a href="'+quoteUrl+'">현재 예상요금 조회');
   html=html.replace(/<section id="record-facts">[\s\S]*?<\/dl>/,facts=>facts+
    '<p><a href="'+quoteUrl+'">이 구간 현재 예상요금 조회</a> · 위 금액은 운행 당시 기록입니다.</p>');
   const origin='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
   const url=origin+publishedRide.path;
   const article={
    '@context':'https://schema.org','@type':'Article','@id':url+'#article',
    url,mainEntityOfPage:{'@type':'WebPage','@id':url},
    headline:publishedRide.title,datePublished:publishedRide.publishedAt,inLanguage:'ko-KR',
    publisher:{'@type':'Organization',name:SITE_NAME,url:origin+'/'}
   };
   const json=JSON.stringify(article).replace(/</g,'\\u003c');
   html=html.replace('</head>',()=>'<script type="application/ld+json">'+json+'</script></head>');
  }
  const shortMeta=naverPriorityShortMetaByPath.get(res._smartPath||'');
  if(shortMeta){
   const tags=[
    {pattern:/<meta\b(?=[^>]*\bname=["']description["'])[^>]*>/gi,tag:'<meta name="description" content="'+esc(shortMeta)+'">'},
    {pattern:/<meta\b(?=[^>]*\bproperty=["']og:description["'])[^>]*>/gi,tag:'<meta property="og:description" content="'+esc(shortMeta)+'">'}
   ];
   for(const {pattern,tag} of tags){
    // Legacy guides can carry duplicate OG tags. Keep exactly one per head.
    let seen=false;
    html=html.replace(pattern,()=>{
     if(seen)return '';
     seen=true;return tag;
    });
    if(!seen&&html.includes('</head>'))html=html.replace('</head>',tag+'</head>');
   }
  }
  // A legacy release still advertised the retired dynamic-card headline.
  // Remove that display copy from the homepage without disabling keyword search.
  if(res._smartPath==='/')html=removeRetiredHomepageCopy(html);
  // Five primary service links are permanent parts of the homepage.
  // Recover from an older/generated homepage file rather than silently dropping them.
  if(res._smartPath==='/'&&html.includes('</header>')){
   const start='<nav id="homepage-primary-services-20261106"';
   const fixedNav='<nav id="homepage-primary-services-20261106" aria-label="주요 운전 서비스 바로가기" style="position:sticky;top:0;z-index:1100;background:#fff;border-bottom:2px solid #c4d9ee;padding:10px 4%;box-shadow:0 4px 15px #10254420"><div class="homepage-primary-service-grid" style="max-width:1160px;margin:0 auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px"><a href="/daeri/" style="display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:9px;background:#f1f7ff;color:#17436b;font-weight:900">대리운전</a><a href="/taksong/" style="display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:9px;background:#0754a0;color:#fff;font-weight:900">자동차탁송</a><a href="/service/corporate/" style="display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:9px;background:#f1f7ff;color:#17436b;font-weight:900">법인대리운전</a><a href="/service/golf/" style="display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:9px;background:#f1f7ff;color:#17436b;font-weight:900">골프대리운전</a><a href="/service/long-distance-daeri/" style="display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:9px;background:#f1f7ff;color:#17436b;font-weight:900">장거리대리운전</a></div></nav>';
   if(!html.includes(start)){
    const fareStart=html.indexOf('<section id="homepage-fare-top"');
    const fareEnd=fareStart<0?-1:html.indexOf('</section>',fareStart);
    if(fareEnd>=0){
     const afterFare=fareEnd+'</section>'.length;
     html=html.slice(0,afterFare)+fixedNav+html.slice(afterFare);
    }else html=html.replace('</header>','</header>'+fixedNav);
   }
   else {
    const from=html.indexOf(start),end=html.indexOf('</nav>',from);
    if(end>from){
     const present=html.slice(from,end);
     const complete=['/daeri/','/taksong/','/service/corporate/','/service/golf/','/service/long-distance-daeri/'].every(link=>present.includes('href="'+link+'"'));
     if(!complete||!present.includes('position:sticky'))html=html.slice(0,from)+fixedNav+html.slice(end+6);
    }
   }
   if(!html.includes('id="smart24-permanent-nav-fallback-style"')){
    html=html.replace('</head>','<style id="smart24-permanent-nav-fallback-style">@media(min-width:740px){#homepage-primary-services-20261106 .homepage-primary-service-grid{grid-template-columns:repeat(5,minmax(0,1fr))!important}}#homepage-primary-services-20261106{isolation:isolate}#homepage-primary-services-20261106 a{box-sizing:border-box;text-align:center;text-decoration:none;padding:8px;line-height:1.3}#homepage-primary-services-20261106 a:focus-visible{outline:3px solid #e6a900;outline-offset:2px}</style></head>');
   }
  }
  if(html.includes('</body>')&&!/src=["']\/assets\/traffic-analytics\.js(?:\?[^"']*)?["']/.test(html)){
   html=html.replace('</body>','<script src="/assets/traffic-analytics.js?v=20261109-overnight-visit" defer></script></body>');
  }
  if(status===200){html=ownerReview.serviceExamples(html,res._smartPath||'');html=ownerActivity.enhance(html,res._smartPath||'');}
  html=overnightDiscovery(serviceKeywordEntry.enhance(html,res._smartPath||''),res._smartPath||'');
  html=require('./lib/year-end-long-distance-20261208.cjs').enhance(html,res._smartPath||'');
  if(status===200)html=require('./lib/gangneung-booking-intents-20261210.cjs').enhance(html,res._smartPath||'');
  // Apply only to the final HTML head; never change canonical, robots or visible content.
  // Keep all human-reviewed priority topic and first-source-sentence context.
  // The 59 entries fit within 80 Unicode code points when boilerplate is omitted.
  const priorityFocus=priorityMetadataByPath.get(res._smartPath||'');
  const metaFirstSentence=priorityFocus?
    (priorityFocus.region==='울산광역시'&&priorityFocus.kind==='taksong'
      ?'지역별 인수·인계 위치와 출고 시각'
      :priorityFocus.detail.split(/[.!?。]/)[0].trim().slice(0,16)):'';
  const priorityMetaDescription=priorityFocus&&res._smartPath!=='/taksong/gangwon/gangreung-si/'?
    (res._smartPath==='/daeri/gangwon/gangreung-si/'?
     '강릉대리운전 | 경포·안목·교동·주문진 대리운전·법인·장거리 상담. 경포해변·안목해변의 음식점과 카페에서 심야 귀가 예약 '+PHONE:
     priorityFocus.region+' · '+priorityFocus.topic+'. '+metaFirstSentence+' 상담 '+PHONE):'';
  html=stripPersonVehicleImages(keywordExpansion.enhance(html,res._smartPath||''));
  // Final commercial metadata takes precedence over generic keyword-card defaults.
  if(['/daeri/seoul/gangnam-gu/','/service/long-distance-daeri/','/service/long-distance-taksong/'].includes(res._smartPath||''))html=applySeo(html,res._smartPath);
  body=normalizeSeoHead(html,
    {xRobotsTag:res.getHeader('x-robots-tag'),preferredDescription:priorityFocus?(seoRules.get(res._smartPath)?.description||priorityMetaDescription):priorityMetaDescription,
     allowVerifiedRoute:verifiedRoutePagePaths.has(res._smartPath||''),
     // Factual page-level JSON-LD on all valid canonical HTML, including noindex.
     // This does NOT change noindex, sitemaps, or claim verified completed trips.
     includeExcludedWebPage:true,includeUnverifiedRouteWebPage:true});
 }
 const headers={'content-type':type,'x-content-type-options':'nosniff'};
 if(res._smartPath==='/'){headers['cache-control']='no-store, max-age=0, must-revalidate';headers['surrogate-control']='no-store';headers['x-smart24-primary-nav']='four-services-sticky-20261106';}
 // Explicit no-store on deployment diagnostics must survive the common HTML response writer.
 if((isHtml||type.startsWith('text/plain;'))&&!res.getHeader('cache-control'))headers['cache-control']='no-cache, max-age=0, must-revalidate';
 // XML sitemaps must never be served from a stale intermediary cache after rollout.
 const sitemapPath=res._smartPath||'';
 const knownSitemap=status===200&&type.startsWith('application/xml;')&&knownSitemapPaths.has(sitemapPath);
 if(type.startsWith('application/xml;')){
  const rawXml=String(body);
  const cached=knownSitemap?finalSitemapXmlCache.get(sitemapPath):null;
  if(cached&&cached.raw===rawXml)body=cached.filtered;
  else {
  body=rawXml.replace(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g,(entry,loc)=>{
   const route=decodeURIComponent(new URL(loc.replace(/&amp;/g,'&')).pathname);
   if(sitemapOwnershipFeeds.has(res._smartPath||'')){
    const owner=sitemapOwnerByPath[route];
    if(!owner||owner!==res._smartPath)return '';
   }
   const history=route.match(/^\/reviews\/history\/(excel-\d+)\/$/);
   if(history&&(historyCanonicalById[history[1]]||!historySearchEligible(historicalRideById.get(history[1]))))return '';
   const service=route.match(/^\/(taksong|daeri)\/(.+)\/$/);
   const r=service&&byPath.get(service[2]);
   // Match the region servicePage indexable focus-page gate. Otherwise the XML
   // response filter silently discards genuine curated /daeri/ and /taksong/
   // pages (even though those HTML pages deliberately return index,follow).
   if(r&&r.level==='리'&&!hasReviewedVillageServiceGuide(r,service[1])&&!priorityByKey.has(service[1]+'|'+r.full_name)&&!focus50ByKey.has(service[1]+'|'+r.full_name)){
    const kind=service[1];
    const confirmed=publicRides.some(x=>x.service===kind&&tripMatchesRegion(x,r));
    if(!confirmed&&!regionalServiceEvidence(r,kind).length)return '';
   }
   const modified=verifiedPriorityLastmod[route]?.date;
   if(res._smartPath==='/sitemap-priority.xml'&&/^\d{4}-\d{2}-\d{2}$/.test(modified||'')&&!/<lastmod\b/i.test(entry))return entry.replace('</url>','<lastmod>'+esc(modified)+'</lastmod></url>');
   return entry;
  });
  if(knownSitemap)finalSitemapXmlCache.set(sitemapPath,{raw:rawXml,filtered:body});
  }
  headers['cache-control']='no-store, max-age=0, must-revalidate';
  headers['surrogate-control']='no-store';
  headers['x-smart24-sitemap-format']='focused-html-only-202611';
 }
 const isDiscoveryFeed=knownSitemap||(status===200&&['/rss.xml','/feed.xml'].includes(sitemapPath));
 if(isDiscoveryFeed){
  // An unchanged discovery feed can be revalidated without downloading it again.
  const hash=require('node:crypto').createHash('sha256').update(body).digest('hex');
  const tag='"'+hash+'"';
  headers.etag='W/'+tag;
  headers['cache-control']='no-cache, max-age=0, must-revalidate';
  delete headers['surrogate-control'];
  const validators=String(res.req?.headers['if-none-match']||'').split(',').map(value=>value.trim().replace(/^W\//,''));
  if(['GET','HEAD'].includes(res.req?.method)&&validators.some(value=>value==='*'||value===tag)){
   res.writeHead(304,{etag:headers.etag,'cache-control':headers['cache-control'],vary:'Accept-Encoding'});
   return res.end();
  }
 }
 // Negotiate compression for HTML and the frequently revalidated discovery feeds.
 if(isHtml||isDiscoveryFeed){
  const vary=res.getHeader('vary');
  headers['vary']=vary?String(vary)+', Accept-Encoding':'Accept-Encoding';
  const encoding=String(res.req?.headers['accept-encoding']||'');
  const acceptsGzip=/\bgzip\b/i.test(encoding)&&!/\bgzip\s*;\s*q=0(?:\.0*)?(?=\s*(?:,|$))/i.test(encoding);
  if(acceptsGzip){
   const isHomepage=isHtml&&(res._smartPath==='/'||res._smartPath==='/index.html');
   const sendGzip=packed=>{
    headers['content-encoding']='gzip';
    headers['content-length']=packed.length;
    res.writeHead(status,headers);
    res.end(packed);
   };
   if(isHomepage&&homepageGzip?.html===body)return sendGzip(homepageGzip.packed);
   const raw=Buffer.isBuffer(body)?body:Buffer.from(String(body),'utf8');
   if(raw.length>=4096){
    // Reuse the tighter homepage encoding only when the final HTML matches.
    return require('node:zlib').gzip(raw,{level:isHomepage?6:1},(error,packed)=>{
     if(error){
      if(!res.destroyed&&!res.writableEnded){res.writeHead(status,headers);res.end(raw)}
      return;
     }
     if(isHomepage)homepageGzip={html:body,packed};
     if(!res.destroyed&&!res.writableEnded)sendGzip(packed);
    });
   }
  }
 }
 res.writeHead(status,headers);
 res.end(body);
}
let mainCardPngPromise, faviconPngPromise;
const keywordEngine=require('./lib/keyword-engine')({root:ROOT,regions,esc,layout,servicePath,canonical,landmarks});
const touristDaeri=require('./lib/tourist-daeri-keywords').create({landmarks,regionByFullName,servicePath,esc,layout,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'});
const gangwonTourismDaeri=require('./lib/gangwon-tourism-daeri.cjs').create({regions,regionByFullName,servicePath,esc});
const gyeongnamServiceGuides=require('./lib/gyeongnam-service-guides.cjs').create({regions,regionByFullName,servicePath,esc});
const jeonnamGwangjuServiceGuides=require('./lib/jeonnam-gwangju-service-corridors.cjs').create({regions,regionByFullName,servicePath,esc});
const jeonbukServiceGuides=require('./lib/jeonbuk-daeri-taksong-corridors.cjs').create({regions,regionByFullName,servicePath,esc});
const gyeongbukDaeguGuides=require('./lib/gyeongbuk-daegu-bidirectional.cjs').create({regions,regionByFullName,servicePath,esc});
const chungnamDaejeonGuides=require('./lib/chungnam-daejeon-local-corridors.cjs').create({regions,regionByFullName,servicePath,esc});
const chungbukInnovationGuides=require('./lib/chungbuk-innovation-corridors.cjs').create({regions,regionByFullName,servicePath,esc});
const gyeonggiSouthHwaseoGuides=require('./lib/gyeonggi-south-hwaseo-corridors.cjs').create({regions,regionByFullName,servicePath,esc});
const gyeonggi27Guides=require('./lib/gyeonggi-27-municipal-corridors.cjs').create({regions,regionByFullName,servicePath,esc});
const southeastFiveSeo=require('./lib/southeast-five-city-seo.cjs').create({regionByFullName,servicePath,esc});
const southeastLocalSeo=require('./lib/southeast-five-locality-seo.cjs').create({regionByFullName,servicePath,esc});
const haeundaeLocalSeo=require('./lib/haeundae-local-seo-20261124.cjs').create({regionByFullName,servicePath,esc});
const gijangDeepSeo=require('./lib/gijang-deep-local-seo-20261124.cjs').create({regionByFullName,servicePath,esc});
const gangwonLocalSeo=require('./lib/gangwon-seven-local-seo-20261124.cjs').create({regionByFullName,servicePath,esc});
const ganghwaLocalIntent=require('./lib/ganghwa-local-intent-20261129.cjs').create({regionByFullName,servicePath,esc});
const chungnamPortGuides=require('./lib/chungnam-port-service-guides.cjs').create({regions,regionByFullName,servicePath,esc});
const chungcheongGuides=require('./lib/chungcheong-4regions-stay-guide.cjs').create({regions,regionByFullName,servicePath,esc,nationwideExplorer});
const iksanBusongSeo=require('./lib/iksan-busong-seo.cjs').create({regionByFullName,servicePath,esc});
const gangnamYulhyeonSeo=require('./lib/gangnam-yulhyeon-b2b-seo.cjs').create({regionByFullName,servicePath,esc});
const gangnamPremiumIntercity=require('./lib/gangnam-premium-b2b-intercity.cjs').create({regionByFullName,servicePath,esc});
const gangnamPremiumCorporate=require('./lib/gangnam-premium-corporate-20261123.cjs').create({regionByFullName,servicePath,esc});
const gangnamCEO=require('./lib/gangnam-ceo-executive-20261123.cjs').create({regionByFullName,servicePath,esc});
const exporterB2BSales=require('./lib/exporter-b2b-sales-20261123.cjs').create({regionByFullName,servicePath,esc});
const sokchoRoutes=require('./lib/sokcho-daeri-taksong-20261123.cjs').create({regionByFullName,servicePath,esc});
const routeGuides=require('./lib/route-guides')({regions,byPath,pathBySlug,cachedRoadDistance,roadQuote:RoadFareServer.roadQuote,esc,layout,servicePath,phone:PHONE,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr',matchingHistoricalRides});
// Reuse existing privacy-safe completed ride summaries; never expose raw dispatch notes.
const blogRideHighlights=historicalRides.filter(x=>['taksong','daeri'].includes(x.service)&&x.departure!=='지역 비공개'&&x.destination!=='지역 비공개'&&x.fare&&x.date).slice().reverse().slice(0,12);
const dynamicBlogSections=[
 {title:'자동차탁송·대리운전 실제 운행후기',description:'완료된 기록만 소개하고 당시 요금과 현재 상담 요금을 구분합니다.',links:[
  {path:'/reviews/history/?kind=taksong',title:'자동차탁송 완료후기 전체'},
  {path:'/reviews/history/?kind=daeri',title:'대리운전 완료후기 전체'},
  {path:'/reviews/taksong/',title:'실제 자동차탁송 후기와 예약·배차 안내'},
  {path:'/reviews/ride-record-stories/',title:'운행기록 기반 블로그형 후기'},
  {path:'/routes/reviewed/',title:'출발·도착 구간별 검증 후기'}
 ]},
 {title:'전국 지역별 동적 확장 안내',description:'전국 지역별 탁송·대리운전 요금과 배차 조건을 안내합니다.',links:[
  {path:'/taksong/',title:'전국 자동차탁송'},
  {path:'/daeri/',title:'전국 대리운전'},
  {path:'/region/',title:'전국 지역별 서비스 찾기'},
  {path:'/region/daegu-daeri-taksong/',title:'대구 대리운전·탁송'},
  ...priorityRegionalPages.slice(0,26).map(p=>({path:servicePath(regionByFullName.get(p.region),p.kind),title:p.region+' '+(p.kind==='taksong'?'자동차탁송':'대리운전')}))
 ]},
 {title:'요청 지역별 탁송·대리운전 핵심 검색어',description:'실제 지역 페이지로 연결되는 탁송업체·대리운전회사·법인카드·골프장·일일기사·화물차·종주탁송 안내입니다. 별도 지점·후기 생성은 아닙니다.',links:regionalBlogKeywords.focusedLinks.map(entry=>{
   const item=regionByFullName.get(entry.region);
   if(!item)throw Error('Unknown focus locality '+entry.region);
   return {path:servicePath(item,entry.kind),title:entry.title};
 })},
 {title:'설악산·지리산·자전거 종주 차량탁송',description:'산행 출발지, 하산지, 자전거 인증센터의 인수·인계 및 예약 안내입니다.',links:[
  {path:'/설악산탁송/',title:'설악산탁송 요금·후기'},
  {path:'/지리산탁송/',title:'지리산탁송 요금·후기'},
  {path:'/special/cycling-trail-transport/',title:'자전거길탁송 요금·후기'},
  {path:'/route-taksong/centers/',title:'종주 인증센터 안내'}
 ]},
 {title:'탁송 예상요금·예약·특수 서비스',description:'고객이 출발·도착지와 차량 종류를 정해 상담하기 위한 서비스 안내입니다.',links:[
  {path:'/fare/',title:'자동차탁송·대리운전 예상요금'},
  {path:'/service/long-distance-taksong/',title:'장거리 자동차탁송'},
  {path:'/service/daily-driver/',title:'왕복 일일기사'},
  {path:'/service/golf/',title:'골프장 기사 서비스'},
  {path:'/taksong/jeju/',title:'제주도 차량탁송'},
  {path:'/business/rental-car/',title:'렌트카 차량탁송'},
  {path:'/business/auction/',title:'경매장 차량탁송'},
  {path:'/business/export-port/',title:'수출단지·항만 탁송'}
 ]}
];
const blogLatestPage=require('./lib/naver-blog-feed')({esc,layout,phone:PHONE,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr',rideHighlights:blogRideHighlights,dynamicSections:dynamicBlogSections});
const blogArchive=require('./lib/blog-archive');
const routeKeywordPages=require('./lib/route-keyword-pages')({regions,esc,layout,servicePath,label:seoRegionLabel,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr',historicalRides});
// The only eligible route-pair pages are those backed by actual completed rides.
// A Set lookup avoids constructing schemas for unlimited arbitrary origin/destination pairs.
const verifiedRoutePagePaths=new Set(routeKeywordPages.reviewed.entries.map(routeKeywordPages.reviewed.routePath));
// Exact locality lookup for responsive, in-page business-card previews.
// Only public administrative names are indexed. Ambiguous homonyms are never auto-selected.
const liveCardAliases=new Map();
for(const r of regions){
 const province=regionAncestors(r)[0];
 const names=new Set([r.full_name,r.name,seoRegionBase(r),seoRegionLabel(r),...regionAliases(r)]);
 // A user-entered unique shorthand for Seoul Gangnam-gu, not a generic
 // abbreviation for other identical district names.
 if(r.full_name==='서울특별시 강남구')names.add('강남');
 if(r.full_name==='부산광역시 해운대구')names.add('해운대');
 // Searchers omit the internal Sejong '(직할)' grouping when typing 읍·면·동·리.
 if(r.full_name.includes(' (직할) ')){
  names.add(r.full_name.replace(' (직할) ',' '));
  names.add(r.full_name.replace(/[()]/g,''));
 }
 if(province&&province!==r){
  const provinceShort=provinceSeoLabels[province.name]||shortPlace(province.name);
  names.add(provinceShort+r.name);
  names.add(provinceShort+shortPlace(r.name));
 }
 // Local shorthand such as 수원영통구·수원영통, without falsely merging
 // same-name districts of different cities or provinces.
 if(r.parent_slug){
  const parent=bySlug.get(r.parent_slug);
  if(parent&&parent.level!=='시도'){
   names.add(shortPlace(parent.name)+r.name);
   names.add(shortPlace(parent.name)+shortPlace(r.name));
  }
 }
 for(const name of names){
  const key=compact(name);
  if(key.length<2||key.length>80)continue;
  let list=liveCardAliases.get(key);
  if(!list){list=[];liveCardAliases.set(key,list)}
  if(!list.some(x=>x.slug===r.slug))list.push(r);
 }
}
// Prefer an exact officially named place, then a unique city/county/district
// over colliding village shorthand (e.g. 대구중구 vs 대구 ... 중구리).
// Still require the user to choose when two real cities share a name (광주).
const resolvedLiveCardAliases=raw=>{
 const key=compact(raw);
 const found=(liveCardAliases.get(key)||[]).slice().sort((a,b)=>a.full_name.length-b.full_name.length||a.full_name.localeCompare(b.full_name,'ko'));
 const full=found.filter(r=>compact(r.full_name)===key);
 if(full.length===1)return full;
 const major=found.filter(r=>['시도','시','군','구'].includes(r.level));
 return major.length===1?major:found;
};
// District abbreviations belong to directional searches, not the single-locality resolver.
const directionalDistrictAliases=new Map();
for(const r of regions){
 if(r.level!=='구'||!r.name.endsWith('구'))continue;
 const short=r.name.slice(0,-1);
 if(short.length<2)continue;
 const ancestors=regionAncestors(r).slice(0,-1);
 const names=[short,...ancestors.flatMap(a=>[a.name+short,seoRegionBase(a)+short])];
 for(const name of names){
  const key=compact(name);
  if(!directionalDistrictAliases.has(key))directionalDistrictAliases.set(key,[]);
  directionalDistrictAliases.get(key).push(r);
 }
}
function resolveDirectionalAliases(raw){
 const key=compact(raw),base=resolvedLiveCardAliases(raw);
 const exact=base.filter(r=>compact(r.full_name)===key);
 if(exact.length===1)return exact;
 const extra=directionalDistrictAliases.get(key)||[];
 return [...new Map([...base,...extra].map(r=>[r.slug,r])).values()];
}
function directionalServiceTarget(query,resolve,defaultService='taksong',onChoices=null,resolveSingleLocality=null){
 const input=String(query||'').normalize('NFKC').trim();
 if(!input||input.length>180)return null;
 const serviceMatch=input.match(/(24시간자동차탁송|24시자동차탁송|장거리자동차탁송|장거리차량탁송|장거리탁송|24시간탁송|24시탁송|새벽탁송|심야탁송|야간탁송|자동차탁송|차량탁송|탁송|탁소|장거리카드대리운전|24시카드대리운전|신용카드대리운전|체크카드대리운전|카드대리운전|장거리대리운전|24시간대리운전|24시대리운전|심야대리운전|야간대리운전|새벽대리운전|대리운전|장거리대리|대리)(?:전화예약|요금조회|비용조회|요금견적|비용견적|예약|요금|비용|견적|비)?$/);
 const service=serviceMatch?.[1],pair=(serviceMatch?input.slice(0,serviceMatch.index):input).trim();
 if(pair.length<4||pair.length>160)return null;
 const kind=service?(/탁송$|탁소$/.test(service)?'taksong':'daeri'):defaultService;
 const lookup=value=>resolve(value.trim()).filter(r=>r&&r.full_name&&!['(직할)','직할'].includes(r.name));
 const make=(a,b)=>'/route-search/?'+new URLSearchParams({from:a.full_name,to:b.full_name,service:kind});
 const report=choices=>{if(typeof onChoices==='function')onChoices({kind,candidates:[...choices.values()].slice(0,12).map(([a,b])=>({name:a.full_name+' → '+b.full_name,query:a.full_name+'에서 '+b.full_name+' '+(kind==='daeri'?'대리운전':'탁송')}))});};
 // Explicitly separated names have precedence; never guess either endpoint.
 const explicit=pair.match(/^(.{2,80}?)\s*(?:에서|→|->|\+|~|↔)\s*(.{2,80}?)(?:까지)?$/);
 // A double-headed arrow does not specify a travel direction.
 if(pair.includes('↔'))return null;
 if(explicit){
  if(!service)return null;
  const a=lookup(explicit[1]),b=lookup(explicit[2]);
  if(a.length===1&&b.length===1&&a[0].full_name!==b[0].full_name)return make(a[0],b[0]);
  if(a.length&&b.length){const options=new Map();for(const x of a.slice(0,12))for(const y of b.slice(0,12))if(x.full_name!==y.full_name)options.set(x.full_name+'\0'+y.full_name,[x,y]);report(options);}
  return null;
 }
 const joined=pair.replace(/\s+/g,'');
 // A single real administrative name wins over a coincidental split.
 if(joined.length>80||lookup(joined).length)return null;
 // The nationwide legal-region resolver knows qualified aliases that the
 // directional alias table may not contain (e.g. county + township).
 // A verified single-locality service search must not become a two-stop route.
 const singleLocality=service&&typeof resolveSingleLocality==='function'&&resolveSingleLocality(input);
 if(singleLocality?.region&&singleLocality.kind===kind)return null;
 // Preserve the historical suffix-less Seoul-only route search.
 if(!service&&!joined.startsWith('서울')&&!joined.endsWith('서울'))return null;
 const choices=new Map();let ambiguous=false;
 for(let i=2;i<=joined.length-2;i++){
  const a=lookup(joined.slice(0,i)),b=lookup(joined.slice(i));
  if(!a.length||!b.length)continue;
  if(a.length!==1||b.length!==1){ambiguous=true;for(const x of a.slice(0,12))for(const y of b.slice(0,12))if(x.full_name!==y.full_name)choices.set(x.full_name+'\0'+y.full_name,[x,y]);continue;}
  if(a[0].full_name===b[0].full_name)continue;
  choices.set(a[0].full_name+'\0'+b[0].full_name,[a[0],b[0]]);
 }
 if(ambiguous||choices.size!==1){if(choices.size)report(choices);return null;}
 const [a,b]=choices.values().next().value;
 return make(a,b);
}
const liveCardLabel=(r,kind)=>seoRegionLabel(r)+(kind==='daeri'?'대리운전':'탁송');
const liveCardPublicData=(r,kind)=>({
 kind,label:liveCardLabel(r,kind),regionName:r.full_name,
 image:cardPngPath(r.slug,kind),
 previewImage:cardPreviewWebpPath(r.slug,kind),
 url:servicePath(r,kind),
 phone:kind==='taksong'&&r.full_name==='제주특별자치도'?'1877-5245':PHONE,
 description:kind==='daeri'
  ?'고객 차량을 대신 운전하는 일반·심야·장거리·골프장 대리운전입니다. 출발시간과 기사 복귀 조건을 상담 후 확인합니다.'
  :'고객 차량을 인수해 목적지까지 이동·인계하는 자동차탁송입니다. 기존 안내요금은 현재 확정 견적이 아닙니다.'
});
// Build exact-phrase visuals only after proving the legal locality and service.
// This prevents a string like 광주탁송회사 from silently selecting the wrong city.
// Curated search phrases resolve to their canonical legal region without inventing a branch or completed trip.
const focusKeywordByPhrase=new Map(naverFocus2900.map(entry=>[compact(entry.keyword),entry]));
function exactRegionalKeywordCard(r,kind,raw){
 if(!r||!['taksong','daeri'].includes(kind))return null;
 const phrase=String(raw||'').trim();
 if(phrase.length<2||phrase.length>55||!/^[가-힣A-Za-z0-9.\s·_-]+$/u.test(phrase))return null;
 const sameOne=(query)=>{
  const matches=resolvedLiveCardAliases(compact(query));
  return matches.length===1&&matches[0].slug===r.slug;
 };
 const make=(label)=>({displayKeyword:label,keywordImage:'/keyword-card/exact/'+r.slug+'-'+kind+'.svg?q='+encodeURIComponent(phrase)});
 const curated=focusKeywordByPhrase.get(compact(phrase));
 if(curated&&curated.region===r.full_name&&curated.kind===kind)return make(phrase);
 // Exactly named legal localities can have a typed service suffix even when
 // they were not prelisted in the curated focus dataset. Resolve the place
 // independently to avoid cross-city cards for ambiguous names such as 광주.
 const compactPhrase=compact(phrase);
 const serviceSuffix=kind==='daeri'?/(?:대리운전|대리)(?:업체|회사)?$/:/(?:자동차탁송|차량탁송|탁송)(?:업체|회사)?$/;
 if(serviceSuffix.test(compactPhrase)){
  const locality=compactPhrase.replace(serviceSuffix,'');
  if(locality&&sameOne(locality))return make(phrase);
 }
 // A bare legal place name needs the same region-specific service artwork as a full phrase.
 // Keep q as originally typed so the actual SVG endpoint rechecks the same region.
 if(sameOne(phrase))return make(seoRegionLabel(r)+(kind==='daeri'?'대리운전':'탁송'));
 const intent=regionalBlogKeywords.parse(phrase);
 if(intent&&intent.kind===kind&&sameOne(intent.region))return make(phrase);
 // Preserve the service suffix in compound phrases such as 부산렌트카탁송.
 // Require a single verified legal locality: never draw a different city's business card.
 const theme=keywordExpansion.resolve(phrase);
 if(theme&&theme.kind===kind&&theme.image.startsWith('/keyword-card/')){
  const normalized=compact(keywordExpansion.normalizeCompanyKeyword(phrase));
  const suffix=theme.terms.map(compact).sort((a,b)=>b.length-a.length).find(t=>normalized.endsWith(t));
  if(suffix&&normalized.length>suffix.length&&sameOne(normalized.slice(0,-suffix.length)))return make(phrase);
 }
 return null;
}
const millionServiceFinder=require('./lib/service-finder-million').create(regions,servicePath,process.env.PUBLIC_HOST||'jeongukdaeri.kr');
// These two national service hubs depend only on boot-time source data.
 // Build their crawler-facing HTML once to avoid re-rendering all nationwide
 // region links on every Yeti/user request to a 512MB Cloudtype instance.
const regionalPageCache=require('./lib/regional-html-cache.cjs').createRegionalHtmlCache({maxEntries:96,ttlMs:120000});
const exactCardPreviewKeywords=new Set(require('./data/exact-image-priority-20.json'));
const cachedNationalServiceHubHtml=new Map([
 ['taksong',applySeo(serviceHub('taksong'),'/taksong/')],
 ['daeri',applySeo(serviceHub('daeri'),'/daeri/')]
]);
// Stable national hub layouts are rendered once per boot for both modes.
if(process.env.NATIONAL_HUB_LAYOUT_V2==='1'){
 const render=require('./lib/national-hub-v2.cjs').render;
 for(const kind of ['daeri','taksong'])cachedNationalServiceHubHtml.set(kind,render({legacy:cachedNationalServiceHubHtml.get(kind),kind,cases:publishedCaseEntries,rideFareUrl}));
}
// Root-only first rollout. Explicit 0 or any unrecognized value keeps the legacy layout.
const compactHomepageEnabled=process.env.HOMEPAGE_LAYOUT_V2===undefined||process.env.HOMEPAGE_LAYOUT_V2==='1';
let cachedHomepageHtml=null;
let cachedHomepageSignature='';
// Read-only quality diagnostics: no advertising claims, no customer data.
// This endpoint reports software structure, NOT Naver index or visitor performance.
function publicSiteQuality(){
 const focused=naverFocus2900;
 const uniqueKeywords=new Set(focused.map(x=>x.keyword));
 const uniquePairs=new Set(focused.map(x=>x.kind+'|'+x.region));
 const missing=focused.filter(x=>!x.keyword||!x.topic||!x.pickup||!x.handover);
 const provinces=regions.filter(x=>x.level==='시도');
 return {
  ok:focused.length===2900&&uniqueKeywords.size===focused.length&&uniquePairs.size===focused.length&&missing.length===0&&provinces.length===17,
  version:'2026-11-06',
  checks:{
   priorityRegionEntries:focused.length,
   uniquePriorityKeywords:uniqueKeywords.size,
   uniquePriorityServiceRegions:uniquePairs.size,
   incompletePriorityEntries:missing.length,
   administrativeProvinces:provinces.length,
   publishedBlogLinks:publishedBlogPosts.length,
   historicalRideRecords:historicalRides.length
  },
  scope:'Repository-level structural checks only; no claim about live uptime, page speed, search ranking, bookings, or revenue.'
 };
}
const regionSearchCache=new Map(); // Shared bounded regional search cache across requests.
http.createServer((req,res)=>{observeCrawlerRequest(req,res);let u;try{u=new URL(req.url,'http://localhost')}catch{return respond(res,400,'잘못된 요청')};let pathname;try{pathname=decodeURIComponent(u.pathname)}catch{return respond(res,400,'잘못된 주소')}
// Route estimates are private-to-the-query views of the public fare calculator.
if(/^\/fare(?:\/index\.html|\/)?$/.test(pathname)&&
 ['from','to'].some(key=>u.searchParams.get(key)?.trim())){
 res.setHeader('X-Robots-Tag','noindex, follow');
}
res._smartPath=pathname;
// Return approved public image bytes directly, before host or HTML alias redirects.
if(handlePublicImage(req,res,pathname,ROOT))return;
// Redirect only an explicitly confirmed Cloudtype public alias; never redirect
// the official host, ambiguous proxy headers, API calls or health probes.
const hostDecision=canonicalHostDecision(req,u,pathname);
if(pathname==='/health')res.setHeader('X-Smart24-Host-Mode',hostDecision.mode);
if(hostDecision.location){
 res.writeHead(301,{location:hostDecision.location,'cache-control':'no-store, max-age=0'});
 return res.end();
}
// Isolated, explicitly noindex regional drafts; preserve existing /daeri/ and /taksong/ pages.
if(pathname==='/local-service'||pathname.startsWith('/local-service/')){
 return localServiceRegionHandler(req,res);
}
// Central public media allow-list: only audited text cards, fare tables, and scenery-only SVGs.
// Blocks direct photo URLs as well as images removed from rendered HTML, including forgotten nested folders.
if(/\.(?:png|jpe?g|webp|avif|svg|gif)$/i.test(pathname)&&!isSafeVisual(pathname)){
 res.setHeader('cache-control','no-store');res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,410,'차량·사람 등 검증되지 않은 이미지는 공개하지 않습니다. 서비스 내용과 요금 안내는 페이지에서 확인하세요.','text/plain; charset=utf-8');
}
if(pathname==='/api/site-quality'){
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('Cache-Control','public, max-age=60');
 return respond(res,200,JSON.stringify(publicSiteQuality()),'application/json; charset=utf-8');
}
if(pathname==='/find/'||pathname==='/find'){
 return respond(res,200,millionServiceFinder.page(u.searchParams.get('q')||'',u.searchParams.get('service')||'',u.searchParams.get('intent')||''));
}
if(pathname==='/api/find-regions'){
 const data=millionServiceFinder.search(u.searchParams.get('q')||'',u.searchParams.get('service')||'',u.searchParams.get('intent')||'');
 res.setHeader('cache-control','public, max-age=120');
 return respond(res,200,JSON.stringify(data),'application/json; charset=utf-8');
}
if(pathname==='/reviews/local/nationwide/'||pathname==='/reviews/local/nationwide'){
 const page=localReviewHub.nationwideIndex(u.searchParams.get('page')||1);
 return page?respond(res,200,page,'text/html; charset=utf-8'):respond(res,404,'지역 목록 페이지가 없습니다');
}
if(pathname==='/reviews/local/'||pathname==='/reviews/local'){
 return respond(res,200,localReviewHub.index(),'text/html; charset=utf-8');
}
const localReviewMatch=pathname.match(/^\/reviews\/local\/(taksong|daeri|corporate|daily-driver|golf)\/(area-\d+)\/?$/);
if(localReviewMatch){
 const content=localReviewHub.render(localReviewMatch[1],localReviewMatch[2]);
 return content?respond(res,200,content,'text/html; charset=utf-8'):respond(res,404,'지역별 서비스 정보를 찾을 수 없습니다');
}

const focusPosterMatch=pathname.match(/^\/focus-card\/(area-[0-9]+)-(taksong|daeri)\.svg$/);
if(focusPosterMatch){
 const [,slug,kind]=focusPosterMatch,r=bySlug.get(slug);
 const entry=r?focus50ByKey.get(kind+'|'+r.full_name):null;
 if(!entry)return respond(res,404,'등록된 지역별 키워드 명함이 없습니다');
 const tel=kind==='taksong'&&r.full_name==='제주특별자치도'?'1877-5245':PHONE;
 const svg=exactKeywordCard.render({keyword:entry.keyword,region:r.full_name,kind,phone:tel});
 if(!svg)return respond(res,404,'명함 이미지를 만들 수 없습니다');
 res.setHeader('cache-control','public, max-age=3600, must-revalidate');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,svg,'image/svg+xml; charset=utf-8');
}
const exactKeywordImageMatch=pathname.match(/^\/keyword-card\/exact\/(area-[0-9]+)-(taksong|daeri)\.svg$/);
if(exactKeywordImageMatch){
 const [,slug,kind]=exactKeywordImageMatch,region=bySlug.get(slug);
 const q=clean(u.searchParams.get('q')||'');
 const valid=exactRegionalKeywordCard(region,kind,q);
 if(!valid)return respond(res,404,'지역과 서비스가 일치하는 검색어가 아닙니다');
 const phone=kind==='taksong'&&region.full_name==='제주특별자치도'?'1877-5245':PHONE;
 const svg=exactKeywordCard.render({keyword:valid.displayKeyword,region:region.full_name,kind,phone});
 if(!svg)return respond(res,404,'검색어 이미지를 만들 수 없습니다');
 res.setHeader('cache-control','private, no-store, max-age=0');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,svg,'image/svg+xml; charset=utf-8');
}
const regionalKeywordImageMatch=pathname.match(/^\/keyword-card\/([a-z0-9-]+)\/(area-[0-9]+)\.svg$/);
if(regionalKeywordImageMatch){
 const [,topicSlug,regionSlug]=regionalKeywordImageMatch,region=bySlug.get(regionSlug);
 if(!region)return respond(res,404,'지역별 키워드 이미지를 찾을 수 없습니다');
 const label=seoRegionLabel(region);
 const phone=topicSlug.endsWith('taksong')&&region.full_name==='제주특별자치도'?'1877-5245':PHONE;
 const svg=keywordExpansion.svg(topicSlug,label,phone);
 if(!svg)return respond(res,404,'키워드 서비스를 찾을 수 없습니다');
 res.setHeader('cache-control','public, max-age=86400, immutable');
 return respond(res,200,svg,'image/svg+xml; charset=utf-8');
}
if(pathname==='/keyword-card/directional-route.svg'){
 const q=clean(u.searchParams.get('q')||'');
 const target=directionalServiceTarget(q,resolveDirectionalAliases,'taksong',null,nationwideExplorer.resolve);
 if(!target)return respond(res,404,'출발지와 도착지를 확인하세요.');
 const p=new URL(target,'https://jeongukdaeri.kr').searchParams;
 const kind=p.get('service'),from=p.get('from'),to=p.get('to');
 const display=v=>String(v||'').replace(/\s*\(직할\)\s*/g,' ').trim();
 const fit=(v,max=36)=>Math.max(22,Math.min(max,Math.floor(920/Math.max(1,Array.from(v).length))));
 const heading=display(from)+' → '+display(to),service=kind==='daeri'?'대리운전':'자동차탁송';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800" role="img" aria-labelledby="title desc"><title id="title">'+esc(heading+' '+service)+'</title><desc id="desc">출발지와 도착지별 예약 상담 안내용 명함. 실제 운행사진이 아닙니다.</desc><rect width="1200" height="800" fill="#f1f7fe"/><rect width="1200" height="150" fill="#104f96"/><g font-family="sans-serif" text-anchor="middle"><text x="600" y="94" fill="white" font-size="48" font-weight="800">전국대리운전 · '+service+'</text><text x="600" y="240" fill="#123d65" font-size="'+fit(q,52)+'" font-weight="800">'+esc(q)+'</text><text x="600" y="325" fill="#123d65" font-size="'+fit(heading,46)+'">'+esc(heading)+'</text><text x="600" y="420" fill="#245578" font-size="37">출발 · 도착 예상요금 및 예약 상담</text><text x="600" y="565" fill="#087452" font-size="96" font-weight="900">1811-4294</text><text x="600" y="650" fill="#123d65" font-size="36">jeongukdaeri.kr</text><text x="600" y="725" fill="#245578" font-size="29">정확한 주소 · 차종 · 이용시간 확인 후 안내</text></g></svg>';
 res.setHeader('cache-control','private, no-store, max-age=0');res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,svg,'image/svg+xml; charset=utf-8');
}
if(pathname==='/keyword-card/cycling-route.svg'){
 const centers=require('./lib/cycling-centers'),from=centers.find(u.searchParams.get('from')),to=centers.find(u.searchParams.get('to'));
 return from&&to&&from.id!==to.id?respond(res,200,centers.svg(from,to,esc),'image/svg+xml; charset=utf-8'):respond(res,404,'출발·도착 인증센터를 확인하세요.');
}
const keywordImageMatch=pathname.match(/^\/keyword-card\/([a-z0-9-]+)\.svg$/);
if(keywordImageMatch){
 const svg=keywordExpansion.svg(keywordImageMatch[1]);
 if(!svg)return respond(res,404,'해당 키워드 이미지가 없습니다');
 res.setHeader('cache-control','public, max-age=86400, immutable');
 return respond(res,200,svg,'image/svg+xml; charset=utf-8');
}
// Public diagnostics for deployment freshness; reports source HTML only, not Naver indexing.
if(pathname==='/health/locality-sitemaps.json'){
 const counts=Object.fromEntries(Object.keys(localitySitemapLevels).map(key=>[key,localitySitemapUrls(key).size]));
 res.setHeader('X-Robots-Tag','noindex');
 return respond(res,200,JSON.stringify(counts),'application/json; charset=utf-8');
}
if(pathname==='/health/seo.json'){
 res.setHeader('cache-control','no-store, max-age=0, must-revalidate');
 res.setHeader('surrogate-control','no-store');
 const files={
  seoraksan:'special/seoraksan-transport/index.html',
  jirisan:'special/jirisan-transport/index.html',
  cycling:'special/cycling-trail-transport/index.html',
  taksongReviews:'reviews/taksong/index.html',
  daegu:'region/daegu-daeri-taksong/index.html'
 };
 const pages={};
 for(const [key,file] of Object.entries(files)){
  try{
   const html=fs.readFileSync(path.join(ROOT,file),'utf8');
   pages[key]={h1:(html.match(/<h1[^>]*>([^<]+)<\/h1>/)||[])[1]||'',title:(html.match(/<title>([^<]+)<\/title>/)||[])[1]||'',hasPhone:html.includes('1811-4294')};
  }catch{pages[key]={error:'source unavailable'}}
 }
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,JSON.stringify({scope:'deployed file content, not search-engine index',pages,seo_meta:{home:seoRules.get('/'),taksong:seoRules.get('/taksong/'),daeri:seoRules.get('/daeri/'),region:seoRules.get('/region/')},blog_source_count:publishedBlogPosts.length,priority_region_count:priorityRegionalPages.length,naver_focus_region_count:naverFocus2900.length,curated_region_file_count:CURATED_REGION_FINGERPRINT.count,curated_source_groups:priorityBlogLinksByKey.size,curated_source_links:[...priorityBlogLinksByKey.values()].reduce((n,e)=>n+e.ids.length,0),deployment_hashes:Object.fromEntries(['server.js','index.html','business/index.html',"route-taksong/index.html","설악산탁송/index.html","지리산탁송/index.html","special/24-hour-service/index.html","special/cycling-trail-transport/index.html","special/national-cycling-tour/index.html",'data/seo-pages.json','data/priority-blog-links.json','lib/regional-history-evidence.js','data/priority-regions.json','data/region-journey-links.json','data/naver-regional-focus-twelfth-taksong-100.json','lib/service-keyword-entry.js','lib/locality-source-evidence.cjs','data/locality-source-evidence-20261127.json'].map(file=>[file,require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,file))).digest('hex')]).concat([['data/naver-regional-focus-*.json',CURATED_REGION_FINGERPRINT.sha256]]))}),'application/json; charset=utf-8');
}
// Human-readable Cloudtype deployment proof. This page is deliberately not indexable.
if(pathname==='/health/seo-report/'||pathname==='/health/seo-report'){
 res.setHeader('cache-control','no-store, max-age=0, must-revalidate');
 res.setHeader('surrogate-control','no-store');
 const rules=['/','/taksong/','/daeri/','/region/'];
 const sourceLinks=[...priorityBlogLinksByKey.values()].reduce((sum,v)=>sum+v.ids.length,0);
 const fingerprint=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'server.js'))).digest('hex').slice(0,16);
 const coreRows=rules.map(route=>{
  const p=seoRules.get(route)||{};
  return '<tr><td><a href="'+route+'">'+esc(route)+'</a></td><td>'+esc(p.title||'SEO override missing')+'</td></tr>';
 }).join('');
 const diagnostic='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>스마트24 운영 서버 SEO 배포 상태</title><style>body{font:16px/1.75 system-ui,Malgun Gothic,sans-serif;color:#17233d;max-width:930px;margin:24px auto;padding:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left;overflow-wrap:anywhere}code{padding:2px 4px;background:#f1f5f9}</style></head><body><h1>운영 서버 SEO 배포 상태</h1><p><strong>현재 Node 서버가 읽는 SEO 설정</strong>을 보여줍니다. 이 주소가 404로 나오거나 아래 숫자가 630·20·40과 다르면 최신 GitHub 수정본이 실제 배포되지 않았을 가능성이 있습니다.</p><p>네이버 색인 및 검색 순위, 실제 전화 문의 실적은 이 화면으로 확인할 수 없습니다.</p><p><strong>네이버 원문 자료:</strong> '+publishedBlogPosts.length+'편 · <strong>우선 SEO 지역 설정:</strong> '+priorityRegionalPages.length+'개 · <strong>원문 연결 지역:</strong> '+priorityBlogLinksByKey.size+'곳 · <strong>지역별 원문 링크:</strong> '+sourceLinks+'개</p><p><strong>서버 파일 지문:</strong> <code>'+fingerprint+'</code> (현재 배포 소스 식별용, 검색 색인 정보가 아님)</p><h2>대표 페이지 검색 제목</h2><table><thead><tr><th>운영 URL</th><th>현재 설정된 SEO 제목</th></tr></thead><tbody>'+coreRows+'</tbody></table><p><a href="/health/seo.json">상태 JSON</a> · <a href="/taksong/">전국자동차탁송</a> · <a href="/daeri/">전국대리운전</a></p></body></html>';
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 return respond(res,200,diagnostic);
}
// Publish the public IndexNow ownership key at the root on Cloudtype.
if(pathname==='/770f921af32e749f64c1d447c607ea42.txt')return respond(res,200,fs.readFileSync(path.join(ROOT,'770f921af32e749f64c1d447c607ea42.txt'),'utf8'),'text/plain; charset=utf-8');
// Consolidate the old general Gangneung transport guide with the richer
// existing regional service page; keep the original file in the repository.
if(/^\/region\/gangneung-taksong(?:\/index\.html|\/)?$/.test(pathname)){
 res.writeHead(301,{location:'/taksong/gangwon/gangreung-si/'+u.search});return res.end();
}
// Redirect legacy Gangneung spelling to the existing canonical regional pages.
const gangneungLegacyAlias=pathname.match(/^\/(taksong|daeri)\/gangwon\/gangneung-si(?:\/index\.html|\/)?$/);
if(gangneungLegacyAlias){
 res.writeHead(301,{location:'/'+gangneungLegacyAlias[1]+'/gangwon/gangreung-si/'+u.search});return res.end();
}
// Consolidate default-document URLs without changing query parameters.
// Redirect these public aliases to the same URLs listed in the sitemaps.
if(['/coast','/coverage','/service/long-distance-daeri','/service/long-distance-taksong'].includes(pathname)){
 res.writeHead(301,{location:pathname+'/'+u.search});
 return res.end();
}
if(/\/index\.html$/.test(pathname)){const target=u.pathname.slice(0,-'index.html'.length);res.writeHead(301,{location:target+u.search});return res.end()}
// Two legacy nationwide driver pages share the /daeri/ canonical. Redirect
// instead of serving duplicate indexable HTML so search results can consolidate.
if(/^\/(?:service\/daeri|special\/nationwide-daeri)\/?$/.test(pathname)){
 res.writeHead(301,{location:'/daeri/'+u.search,'cache-control':'public, max-age=86400'});return res.end();
}

const routeResult=routeKeywordPages.handle(pathname,u);if(routeResult){if(routeResult.location){res.writeHead(301,{location:routeResult.location});return res.end()}return respond(res,routeResult.status,routeResult.body,routeResult.type)}
if(pathname==='/fare/routes/'||pathname==='/fare/routes')return respond(res,200,routeGuides.index());
const fareRouteMatch=pathname.match(/^\/fare\/route\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)\/(seoul|incheon|daejeon|daegu|busan)\/?$/);
if(fareRouteMatch){if(!pathname.endsWith('/')){res.writeHead(301,{location:pathname+'/'});return res.end()}return routeGuides.page(fareRouteMatch[1],fareRouteMatch[2]).then(html=>html?respond(res,200,html):respond(res,404,'구간을 찾을 수 없습니다.')).catch(err=>{console.error('fare route error',err);respond(res,500,'요금 안내를 불러올 수 없습니다.')})}
const historicalDetail=pathname.match(new RegExp('^/reviews/history/(excel-[0-9]{4})/?$'));if(historicalDetail){const x=historicalRideById.get(historicalDetail[1]);return x?respond(res,200,historyDetailPage(x)):respond(res,404,'운행기록을 찾을 수 없습니다.');}
if(pathname==='/blog/archive'){res.writeHead(301,{location:'/blog/archive/'+u.search});return res.end()}
const archivePage=blogArchive.handle(pathname,u,{layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'});if(archivePage){if(archivePage.noindex)res.setHeader('X-Robots-Tag','noindex, follow');return respond(res,archivePage.status,archivePage.html);}
 if(pathname==='/blog'){res.writeHead(301,{location:'/blog/'+u.search});return res.end()}
 if(pathname==='/blog/')return blogLatestPage().then(html=>respond(res,200,html)).catch(err=>{console.error('blog feed error',err);respond(res,503,'블로그 목록을 불러올 수 없습니다.');});
if(pathname==='/reviews/history/'||pathname==='/reviews/history'){const page=Math.max(1,Math.min(1000,Number(u.searchParams.get('page'))||1)),kind=['daeri','taksong','mixed'].includes(u.searchParams.get('kind'))?u.searchParams.get('kind'):'all';const regionSlug=u.searchParams.get('region')||'';if(regionSlug&&!bySlug.has(regionSlug))return respond(res,404,'지역 기록 연결을 찾을 수 없습니다.');return respond(res,200,historyIndexPage(page,kind,u.searchParams.get('q')||'',regionSlug,{from:u.searchParams.get('from')||'',to:u.searchParams.get('to')||'',minFare:u.searchParams.get('minFare')||'',maxFare:u.searchParams.get('maxFare')||''}));}
if(pathname==='/reviews/'||pathname==='/reviews'){
 if(u.searchParams.get('owner')==='20261129'){
  const view=ownerReview.list(u.searchParams);if(!view)return respond(res,404,'확인된 행정구역을 찾을 수 없습니다.');
  res.setHeader('X-Robots-Tag','noindex, follow');
  return respond(res,200,layout(view.title,'실제 완료 기록의 접수일·구간·당시 요금 안내',view.body,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/reviews/').replace('index,follow,max-image-preview:large','noindex,follow'));
 }
 return respond(res,200,applySeo(ridesIndex(),'/reviews/'));
}
const rideMatch=pathname.match(/^\/reviews\/([a-f0-9]{16})\/?$/);
if(rideMatch){
 const x=publicRideById.get(rideMatch[1]);if(x)return respond(res,200,ridePage(x));
 const view=ownerReview.detail(rideMatch[1]);if(!view)return respond(res,404,'확인된 운행 기록이 없습니다.');
 if(view.redirect){res.writeHead(301,{Location:view.redirect});return res.end();}
 res.setHeader('X-Robots-Tag','noindex, follow');
 return respond(res,200,layout(view.title,view.desc,view.body,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/reviews/'+rideMatch[1]+'/').replace('index,follow,max-image-preview:large','noindex,follow'));
}
const recruitmentMatch=pathname.match(/^\/recruit\/(taksong|daeri)(?:\/([a-z0-9-]+))?\/?$/);
if(recruitmentMatch){const region=recruitmentMatch[2]?bySlug.get(recruitmentMatch[2]):null;if(recruitmentMatch[2]&&(!region||region.level!=='시도'))return respond(res,404,'모집 지역을 찾을 수 없습니다.');if(!pathname.endsWith('/')){res.writeHead(301,{location:pathname+'/'+u.search});return res.end()}return respond(res,200,recruitmentPage(recruitmentMatch[1],region))}
if(pathname==='/taksongdaeri/'||pathname==='/taksongdaeri'){const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');const guideSchema={'@context':'https://schema.org','@type':'WebPage',name:'전국 자동차탁송·대리운전 예약 안내',url:base+'/taksongdaeri/',description:'전국 자동차탁송·대리운전 예약과 예상요금, 산간·오지·항구의 사전 예약 안내',isPartOf:{'@type':'WebSite',name:SITE_NAME,url:base+'/'}};const body='<script type="application/ld+json">'+JSON.stringify(guideSchema)+'</script><h1>전국 자동차탁송·대리운전 예약 안내</h1><p>스마트24는 전국 자동차탁송과 대리운전 예약 상담을 안내합니다. 출발지와 도착지에 따른 예상요금은 도로거리 확인 후 산출하며 실제 배차요금은 기사 수급과 운행 조건에 따라 달라집니다.</p><section><h2>서비스 선택</h2><p><a href="/taksong/">전국 자동차탁송 지역별 안내</a> · <a href="/daeri/">전국 대리운전 지역별 안내</a> · <a href="/fare/">출발지·도착지 예상요금 조회</a></p></section><section><h2>산간·오지·항구 사전 예약</h2><p>산간마을, 오지, 항구·여객선터미널, 관광지와 등산로 입구는 기사 접근·복귀가 어려울 수 있습니다. 당일 또는 심야 긴급 호출은 사전 예약보다 요금이 높아지거나 배차가 지연될 수 있습니다. 실제 추가비용과 배차 가능 여부는 상담 후 확정합니다.</p><p><a href="tel:18114294">예약 상담 1811-4294</a></p></section>';const bookingOriginalGuide=(fs.readFileSync(path.join(ROOT,'taksongdaeri','index.html'),'utf8').match(/<section id="booking-original-ref">[\s\S]*?<\/section>/)||[])[0]||'';return respond(res,200,layout('전국 자동차탁송·대리운전 예약 | 스마트24','전국 자동차탁송·대리운전 지역별 서비스, 예상요금 및 산간·오지·항구 사전 예약 안내',body+bookingOriginalGuide,base+'/taksongdaeri/',base+'/assets/smart24-business-card-inline-v2.png'))}
const brandCenterCard=pathname.match(/^\/assets\/service-center-card-([a-f0-9]{2,128})\.png$/);
if(brandCenterCard){
 const name=[...FEATURED_BRANDS].find(n=>vehicleTopicMap.get(n)?.slug===brandCenterCard[1]);
 if(!name)return respond(res,404,'서비스센터 안내 이미지를 찾을 수 없습니다.');
 const svg=exactKeywordCard.render({keyword:name,region:'전국',kind:'taksong',phone:PHONE}).replace(/스마트24/g,'전국대리운전');
 return require('sharp')(Buffer.from(svg)).png({compressionLevel:6}).toBuffer().then(buf=>{
  res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});
  return req.method==='HEAD'?res.end():res.end(buf);
 }).catch(()=>respond(res,500,'이미지 생성 오류'));
}
const hubCardMatch=pathname.match(/^\/assets\/smart24-(daeri|taksong)-brand\.png$/);
if(hubCardMatch)return regionalCardPng({slug:'national-'+hubCardMatch[1],full_name:null},hubCardMatch[1]).then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'));
if((pathname==='/assets/smart24-business-card.png'||pathname==='/assets/smart24-business-card-light.png'||pathname==='/assets/smart24-business-card-art.png'||pathname==='/assets/smart24-business-card-inline.png'||pathname==='/assets/smart24-business-card-inline-v2.png')){
 if(!mainCardPngPromise)mainCardPngPromise=renderCardArtwork(null).catch(err=>{mainCardPngPromise=undefined;throw err});
 return mainCardPngPromise.then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'));
}
const coastalMatch=pathname.match(/^\/(daeri|taksong)\/coast\/([a-f0-9]{20})\/?$/);
if(coastalMatch){const [,kind,id]=coastalMatch,item=keywordEngine.coastal.byId.get(id);if(!item)return respond(res,404,'해변·항구 정보를 찾을 수 없습니다.');const target=keywordEngine.coastal.url(item,kind);if(pathname!==target){res.writeHead(301,{location:target});return res.end()}return respond(res,200,keywordEngine.coastal.page(item,kind))}
const coastDirectory=pathname.match(/^\/coast(?:\/([^/]+))?\/?$/);
if(coastDirectory){const page=keywordEngine.coastal.directory(coastDirectory[1]);return page?respond(res,200,page):respond(res,404,'해변·항구 지역을 찾을 수 없습니다.')}
if(pathname==='/api/keyword-status'){res.setHeader('X-Robots-Tag','noindex');return respond(res,200,JSON.stringify(keywordEngine.summary),'application/json; charset=utf-8')}
if(pathname==='/activities/'||pathname==='/activities')return respond(res,200,keywordEngine.activityHub());
const serviceActivity=pathname.match(/^\/(daeri|taksong)\/activities\/([a-z-]+)\/?$/);if(serviceActivity){const topic=keywordEngine.topicFromSlug(serviceActivity[2]);return topic?respond(res,200,keywordEngine.topicPage(topic,serviceActivity[1])):respond(res,404,'이용 안내를 찾을 수 없습니다.')}
const activityMatch=pathname.match(/^\/activities\/([a-z-]+)\/?$/);if(activityMatch){const topic=keywordEngine.topicFromSlug(activityMatch[1]);return topic?respond(res,200,keywordEngine.topicPage(topic)):respond(res,404,'이용 안내를 찾을 수 없습니다.')}
const serviceVisit=pathname.match(/^\/(daeri|taksong)\/visit\/([a-f0-9]{20})\/?$/);
if(serviceVisit){const [,kind,id]=serviceVisit,item=keywordEngine.byId.get(id);if(!item)return respond(res,404,'연결된 키워드를 찾을 수 없습니다.');const target=keywordEngine.url(item,kind);if(pathname!==target){res.writeHead(301,{location:target});return res.end()}return respond(res,200,keywordEngine.itemPage(item,kind))}
const visitKeyword=pathname.match(/^\/visit\/([a-f0-9]{20})\/?$/);if(visitKeyword){const item=keywordEngine.byId.get(visitKeyword[1]);if(!item)return respond(res,404,'연결된 키워드를 찾을 수 없습니다.');const target=keywordEngine.url(item);if(pathname!==target){res.writeHead(301,{location:target});return res.end()}return respond(res,200,keywordEngine.itemPage(item))}
// Exact mountain search phrases are routed to their original image-first fare page, not the generic mobile card.
const mountainTarget=(value)=>{
 const q=String(value||'').replace(/\s+/g,'').replace(/[+_-]/g,'').toLowerCase();
 if(!q||q.length>100)return null;
 if(/(설악산|오색|한계령|백담사|남교리|소공원)/.test(q)&&/(탁송|차량회수|종주|요금표|요금)/.test(q))return '/설악산탁송/';
 if(/(지리산|성삼재|중산리|대원사|화엄사|백무동|성중종주|성대종주|화중종주|화대종주|백중종주|백대종주|중삼종주)/.test(q)&&/(탁송|차량회수|종주|요금표|요금)/.test(q))return '/지리산탁송/';
 return null;
};
const explicitMountainKeyword=['q','query','keyword','search','term','wd','kw'].map(k=>u.searchParams.get(k)).find(Boolean);
let searchReferrerKeyword=null;
if(!explicitMountainKeyword&&(pathname==='/'||pathname==='/index.html')){
 try{
  const from=new URL(req.headers.referer||'');
  if(/(^|\.)(naver\.com|google\.com|google\.co\.kr|daum\.net)$/.test(from.hostname)){
   searchReferrerKeyword=['query','q','keyword','wd'].map(k=>from.searchParams.get(k)).find(Boolean)||null;
  }
 }catch{}
}
// The service keyword in the query is not a region. A unique matching region
// routes directly to its image-first canonical page; duplicate names remain a search.
// Source-backed routing: a keyword selects its canonical regional/service or
// mountain/cycling page. No new card images, fares, reviews or content are created.
const regionalServiceTarget=(value)=>{
 const raw=compact(keywordExpansion.normalizeCompanyKeyword(value||''));
 if(raw.length<3||raw.length>90)return null;
 const serviceSuffix=raw.match(/(대리운전|대리|탁송)$/);
 if(!serviceSuffix)return null;
 const kind=serviceSuffix[1]==='탁송'?'taksong':'daeri';
 let place=raw.slice(0,-serviceSuffix[1].length).replace(/(?:전국)?(?:자동차|차량)$/,'').replace(/전국$/,'');
 // e.g. 울산렌트카탁송, 부산중고차탁송, 대구골프장대리운전.
 place=place.replace(/(?:렌트카|렌터카|사고대차|정비소|서비스센터|블루핸즈|중고차|공항|장거리|골프장|법인카드|법인)$/,'');
 if(!place||/^(?:전국|장거리|24시|24시간|자동차|차량|국토종주|자전거길|자전거종주)$/.test(place))return null;
 const focus=focusKeywordByPhrase.get(raw);
 if(focus&&focus.kind===kind){
  const exact=regionByFullName.get(focus.region);
  if(exact)return servicePath(exact,kind);
 }
 const direct=resolvedLiveCardAliases(place);
 if(direct.length===1)return servicePath(direct[0],kind);
 // Use only a unique name in the official legal-administrative directory.
 let found=null;
 for(const r of regions){
  const ancestors=regionAncestors(r);
  const province=ancestors[0]?(provinceSeoLabels[ancestors[0].name]||shortPlace(ancestors[0].name)):'';
  const aliases=[seoRegionLabel(r),r.full_name,...regionAliases(r),
   ancestors.map(x=>shortPlace(x.name)).join(''),
   ancestors.map(x=>x.name).join(''),
   province+r.name,province+shortPlace(r.name)];
  if(aliases.some(label=>compact(label)===place)){
   if(found)return null; // ambiguous like Gwangju: ask user to select region
   found=r;
  }
 }
 return found?servicePath(found,kind):null;
};
// Official Ganghwa 읍/면 search intent returns the verified county page,
// avoiding thin locality pages and leaving exact cost queries on /fare/.
const nationwideRegionTarget=phrase=>{const matched=nationwideExplorer.resolve(phrase)||nationwideExplorer.resolvePlaceCategory(keywordExpansion.normalizeCompanyKeyword(phrase));return matched?matched.url:null};
// SVG previews are generated only for a verified, unambiguous locality and service.
if(pathname==='/api/nationwide-locality-card.svg'){
 const q=clean(u.searchParams.get('q')||''),matched=resolveRegionalCardKeyword(q);
 const requested=u.searchParams.get('service');
 if(!matched||requested!==matched.kind)return respond(res,404,'행정구역과 서비스 검색어가 일치하지 않습니다');
 const contact=matched.kind==='taksong'&&matched.region.full_name==='제주특별자치도'?'1877-5245':PHONE;
 const svg=exactKeywordCard.render({keyword:q,region:matched.region.full_name,kind:matched.kind,phone:contact});
 if(!svg)return respond(res,404,'검색어 명함을 만들 수 없습니다');
 res.setHeader('cache-control','private, no-store, max-age=0');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,svg,'image/svg+xml; charset=utf-8');
}
const keywordEntryPath=pathname==='/'||pathname==='/index.html'||pathname==='/keyword-search/'||pathname==='/keyword-search';
const explicitKeyword=['q','query','keyword','search','term','wd','kw'].map(k=>u.searchParams.get(k)).find(Boolean);
// Twenty existing hand-picked exact-card phrases use /region/?q= to render
// an on-page SVG preview with the *typed* label. Preserve that customer
// workflow instead of redirecting these card previews to a generic hub.
const exactCardPreviewIntent=pathname==='/region/'&&explicitKeyword&&
 exactCardPreviewKeywords.has(explicitKeyword.trim());
const searchIntent=keywordEntryPath?(explicitKeyword||searchReferrerKeyword)
 :(pathname==='/region/'&&!exactCardPreviewIntent?explicitKeyword:null);
const directionalKeyword=searchIntent||(pathname==='/region/'?explicitKeyword:null);
const combinedChoice=explicitKeyword&&(keywordEntryPath||pathname==='/region/')?nationwideExplorer.combinedBookingChoices(explicitKeyword):null;
if(combinedChoice&&!ganghwaLocalIntent.resolve(explicitKeyword)){
 const requested=u.searchParams.get('service');
 const candidates=requested&&['daeri','taksong'].includes(requested)&&requested!==combinedChoice.kind?[]:combinedChoice.candidates;
 const list=candidates.map(c=>'<li><a href="/?q='+encodeURIComponent(c.query)+'&amp;service='+combinedChoice.kind+'">'+esc(c.name+' '+combinedChoice.term)+'</a></li>').join('');
 const body='<section id="combined-locality-choice-20261216"><h1>정확한 출발 지역을 선택하세요</h1><p>'+esc(explicitKeyword)+' 검색은 같은 이름의 여러 행정구역과 일치합니다. 지역을 선택하면 기존 예약 목적을 유지합니다.</p>'+(list?'<ul>'+list+'</ul>':'<p>선택한 서비스와 검색어를 다시 확인해 주세요.</p>')+'<p><a href="/region/">전국 지역 다시 찾기</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p></section>';
 res.setHeader('X-Robots-Tag','noindex, follow');res.setHeader('Cache-Control','no-store');
 return respond(res,200,layout('지역 선택 · 대리운전·자동차탁송','동일한 지역명 중 실제 출발 지역을 선택하세요.',body,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/region/'));
}
let directionalChoices=null;
const directionalTarget=directionalKeyword&&directionalServiceTarget(directionalKeyword,resolveDirectionalAliases,u.searchParams.get('service')==='daeri'?'daeri':'taksong',x=>directionalChoices=x,nationwideExplorer.resolve);
// Keep existing curated Sokcho guides for ambiguous short names; the guide
// does not select a destination, and explicit full-name pair search still works.
const curatedDirectionalGuide=directionalChoices?.candidates.length&&sokchoRoutes.resolve(directionalKeyword);
if(curatedDirectionalGuide){res.writeHead(302,{location:curatedDirectionalGuide,'cache-control':'no-store'});return res.end();}
if(directionalChoices?.candidates.length){
 const list=directionalChoices.candidates.map(c=>'<li><a href="/?q='+encodeURIComponent(c.query)+'&amp;service='+directionalChoices.kind+'">'+esc(c.name)+'</a></li>').join('');
 const body='<section id="directional-locality-choice-20261217"><h1>출발지와 도착지의 정확한 지역을 선택하세요</h1><p>'+esc(directionalKeyword)+' 검색은 여러 행정구역 조합과 일치합니다.</p><ul>'+list+'</ul><p><a href="/route-search/">출발·도착 직접 입력</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p></section>';
 res.setHeader('X-Robots-Tag','noindex, follow');res.setHeader('Cache-Control','no-store');
 return respond(res,200,layout('출발·도착 지역 선택','동일한 지역명 중 정확한 이동 구간을 선택하세요.',body,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/route-search/'));
}
if(directionalTarget){
 res.writeHead(302,{location:directionalTarget,'cache-control':'no-store'});
 return res.end();
}
if(searchIntent){
 const normalized=compact(searchIntent).toLowerCase();
 // Explicit inspection booking queries reuse established pages, not new indexable URLs.
 const inspectionQuery=explicitKeyword&&u.searchParams.get('service')!=='daeri'?compact(explicitKeyword).normalize('NFKC').replace(/[·ㆍ]/g,''):'';
 const inspectionIntent='(?:자동차검사대행|정기검사대행|종합검사대행|구조변경검사대행|튜닝검사대행|자동차튜닝검사대행|구조변경탁송|검사소탁송|검사대행탁송|튜닝검사탁송|구조변경검사탁송|검사소입고탁송|검사소출고탁송)';
 const generalInspection=new RegExp('^(?:전국)?(?:승용차|승합차|SUV|수입차|국산차|전기차|하이브리드|캠핑카|모터홈)?'+inspectionIntent+'$','i');
 const heavyInspection=new RegExp('^(?:전국)?(?:[0-9]{1,2}(?:\\.[0-9])?톤(?:화물차|카고|윙바디|탑차|냉동탑차|냉장탑차|무진동화물차|무진동차량|무진동윙바디|무진동|특장차|덤프트럭|암롤|고소차|탱크로리)?|화물차|특장차|특수차|카고|윙바디|탑차|냉동탑차|냉장탑차|무진동화물차|무진동차량|무진동윙바디|무진동|덤프트럭|암롤|고소차|사다리차|집게차|크레인|탱크로리|물차|살수차|추레라|렉카|버스)'+inspectionIntent+'
 const inspectionTarget=heavyInspection.test(inspectionQuery)?'/service/heavy-truck-taksong/#heavy-truck-inspection-tuning-20261215':generalInspection.test(inspectionQuery)?'/service/taksong-purpose/#vehicle-inspection-tuning-20261215':null;
 if(inspectionTarget){res.writeHead(302,{location:inspectionTarget,'cache-control':'no-store'});return res.end();}
 const recruitTarget=recruitmentIntent(searchIntent);
 if(recruitTarget){res.writeHead(302,{location:recruitTarget,'cache-control':'no-store'});return res.end();}

 const place=normalized.match(/^(?:전국)?(.+?)(?:대리운전|대리)$/);
 const placeTarget=place&&placeSearchTargets.get(place[1]);
 const truck=normalized.match(/^(?:전국)?(?:화물차)?([0-9]+(?:\.[0-9]+)?톤)(?:화물차)?(윙바디)?(?:차량|자동차)?탁송$/);
 const truckTopic=truck&&truck[1]+(truck[2]||'')+'탁송';
 const truckTarget=truckTopic&&(vehicleTopicMap.has(truckTopic)?vehicleTopicPath(truckTopic):'/service/heavy-truck-taksong/');
 const workVehicleTarget=specialVehicleKeywords.resolve(searchIntent);
 const truckLocalityTarget=nationwideTruckTaksong.resolve(searchIntent);
 const truckOtherTarget=nationwideTruckTaksong.resolveGeneral(searchIntent);
 const busVehicleTarget=regionalCommercialVehicles.resolve(searchIntent);
 const mountain=mountainTarget(searchIntent);
  const touristPlaceTarget=ganghwaLocalIntent.resolve(searchIntent)||chungnamPortGuides.resolve(searchIntent)||chungcheongGuides.resolve(searchIntent)||iksanBusongSeo.resolve(searchIntent)||gangnamYulhyeonSeo.resolve(searchIntent)||gangnamPremiumIntercity.resolveRouteIntent(searchIntent)||gangnamCEO.resolve(searchIntent)||exporterB2BSales.resolve(searchIntent)||sokchoRoutes.resolve(searchIntent)||touristDaeri.resolve(searchIntent);
  // Exact used-car taksong buyer-intent phrases share an established canonical, not a pretend on-site office.
  // No redirects for bare M Park/used-car shopping terms or for unrelated regions and services.
  const usedCarBuyerTarget=({
   '중고차매매단지탁송':'/business/used-car/',
   '가좌엠파크탁송':'/business/used-car/',
   '인천가좌엠파크탁송':'/business/used-car/',
   '가좌동엠파크탁송':'/business/used-car/',
   '인천엠파크탁송':'/business/used-car/',
   '엠파크탁송':'/business/used-car/',
   '엠파크차량탁송':'/business/used-car/',
   '엠파크허브탁송':'/business/used-car/',
   '엠파크타워탁송':'/business/used-car/',
   '엠파크랜드탁송':'/business/used-car/',
   '인천중고차매매단지탁송':'/business/used-car/',
   '전국중고차매매단지탁송':'/business/used-car/',
   '전국매매단지탁송':'/business/used-car/',
   '서울장안평중고차시장탁송':'/business/used-car/',
   '장안평중고차시장탁송':'/business/used-car/',
   '수원도이치오토월드탁송':'/business/used-car/',
   '도이치오토월드탁송':'/business/used-car/',
   '대구엠월드탁송':'/business/used-car/',
   '엠월드탁송':'/business/used-car/',
   '부산kc오토월드탁송':'/business/used-car/',
   'kc오토월드탁송':'/business/used-car/',
   '부산경동오토필드탁송':'/business/used-car/',
   '경동오토필드탁송':'/business/used-car/',
   '창원kc월드카프라자탁송':'/business/used-car/',
   '사천경남매매단지탁송':'/business/used-car/',
   '구미금오자동차매매단지탁송':'/business/used-car/',
   '안동중고자동차유통단지탁송':'/business/used-car/',
   '포항대잠중고매매단지탁송':'/business/used-car/',
   '순천ic매매단지탁송':'/business/used-car/',
   '순천강변매매단지탁송':'/business/used-car/'
  }[normalized])||null;
 // Bidirectional course search resolves only exact, human-reviewed rider intent to existing canonical guides.
 const cyclingBidirectionalTarget=({
  '낙동강자전거길부분종주':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길부분종주탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길분할종주탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강길자전거종주':'/route-taksong/courses/nakdonggang/',
  '낙동강길자전거종주탁송':'/route-taksong/courses/nakdonggang/',
  '백두대간자전거길':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길종주':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거종주':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거종주탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길종주탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길역코스':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길차량회수':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길종주탁송요금':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '상주화북추풍령탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '추풍령상주화북탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '상주화북면추풍령면탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '추풍령면상주화북면탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '국토종주':'/special/national-cycling-tour/',
  '국토종주탁송':'/special/national-cycling-tour/',
  '국토종주자전거길':'/special/national-cycling-tour/',
  '국토종주자전거길종주탁송':'/special/national-cycling-tour/',
  '국토종주차량회수':'/special/national-cycling-tour/',
  '국토종주자전거길차량회수':'/special/national-cycling-tour/',
  '국토종주부분종주탁송':'/special/national-cycling-tour/',
  '국토종주분할종주탁송':'/special/national-cycling-tour/',
  '국토종주역코스탁송':'/special/national-cycling-tour/',
  '인천부산국토종주탁송':'/special/national-cycling-tour/',
  '부산인천국토종주탁송':'/special/national-cycling-tour/',
  '섬진강자전거길':'/route-taksong/courses/seomjin/',
  '섬진강자전거길종주':'/route-taksong/courses/seomjin/',
  '섬진강자전거길탁송':'/route-taksong/courses/seomjin/',
  '섬진강자전거길종주탁송':'/route-taksong/courses/seomjin/',
  '섬진강자전거길종주탁송요금':'/route-taksong/courses/seomjin/',
  '섬진강자전거길코스':'/route-taksong/courses/seomjin/',
  '섬진강자전거길차량회수':'/route-taksong/courses/seomjin/',
  '영산강자전거길':'/route-taksong/courses/yeongsan/',
  '영산강자전거길종주':'/route-taksong/courses/yeongsan/',
  '영산강자전거길탁송':'/route-taksong/courses/yeongsan/',
  '영산강자전거길종주탁송':'/route-taksong/courses/yeongsan/',
  '영산강자전거길종주탁송요금':'/route-taksong/courses/yeongsan/',
  '영산강자전거길코스':'/route-taksong/courses/yeongsan/',
  '영산강자전거길차량회수':'/route-taksong/courses/yeongsan/',
  '동해안자전거길':'/route-taksong/courses/eastcoast/',
  '동해안자전거길종주':'/route-taksong/courses/eastcoast/',
  '동해안자전거길탁송':'/route-taksong/courses/eastcoast/',
  '동해안자전거길종주탁송':'/route-taksong/courses/eastcoast/',
  '동해안자전거길종주탁송요금':'/route-taksong/courses/eastcoast/',
  '동해안자전거길코스':'/route-taksong/courses/eastcoast/',
  '동해안자전거길차량회수':'/route-taksong/courses/eastcoast/',
  '낙동강자전거길':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길종주':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길종주탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길종주탁송요금':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길코스':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길차량회수':'/route-taksong/courses/nakdonggang/',
  '금강자전거길':'/route-taksong/courses/geumgang/',
  '금강자전거길종주':'/route-taksong/courses/geumgang/',
  '금강자전거길탁송':'/route-taksong/courses/geumgang/',
  '금강자전거길종주탁송':'/route-taksong/courses/geumgang/',
  '금강자전거길종주탁송요금':'/route-taksong/courses/geumgang/',
  '금강자전거길코스':'/route-taksong/courses/geumgang/',
  '금강자전거길차량회수':'/route-taksong/courses/geumgang/',
  '오천자전거길':'/route-taksong/courses/ocheon/',
  '오천자전거길종주':'/route-taksong/courses/ocheon/',
  '오천자전거길탁송':'/route-taksong/courses/ocheon/',
  '오천자전거길종주탁송':'/route-taksong/courses/ocheon/',
  '오천자전거길종주탁송요금':'/route-taksong/courses/ocheon/',
  '오천자전거길코스':'/route-taksong/courses/ocheon/',
  '오천자전거길차량회수':'/route-taksong/courses/ocheon/',
  '전국자전거길종주탁송요금':'/route-taksong/',
  '전국자전거길코스별탁송요금':'/route-taksong/',
  '자전거길종주탁송요금':'/route-taksong/',
  '국토종주자전거길탁송요금':'/special/national-cycling-tour/',
  '동해안자전거길탁송요금':'/route-taksong/courses/eastcoast/',
  '동해안자전거길풀코스탁송요금':'/route-taksong/courses/eastcoast/',
  '경포대통일전망대탁송요금':'/route-taksong/courses/eastcoast/',
  '통일전망대경포대탁송요금':'/route-taksong/courses/eastcoast/',
  '낙동강자전거길탁송요금':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길풀코스탁송요금':'/route-taksong/courses/nakdonggang/',
  '영산강자전거길탁송요금':'/route-taksong/courses/yeongsan/',
  '섬진강자전거길탁송요금':'/route-taksong/courses/seomjin/',
  '백두대간자전거길탁송요금':'/special/cycling-trail-transport/',
  '전국자전거길종주':'/route-taksong/',
  '전국자전거길종주코스':'/route-taksong/',
  '전국자전거길역코스':'/route-taksong/',
  '전국자전거종주코스':'/route-taksong/',
  '국토종주역코스':'/special/national-cycling-tour/',
  '국토종주자전거길역코스':'/special/national-cycling-tour/',
  '국토종주자전거길종주':'/special/national-cycling-tour/',
  '국토종주자전거길탁송':'/special/national-cycling-tour/',
  '인천부산국토종주':'/special/national-cycling-tour/',
  '부산인천국토종주':'/special/national-cycling-tour/',
  '아라서해갑문낙동강하굿둑탁송':'/special/national-cycling-tour/',
  '낙동강하굿둑아라서해갑문탁송':'/special/national-cycling-tour/',
  '전국자전거길종주탁송':'/special/cycling-trail-transport/',
  '전국자전거길역코스탁송':'/special/cycling-trail-transport/',
  '자전거종주차량회수':'/special/cycling-trail-transport/',
  '자전거길역코스탁송':'/special/cycling-trail-transport/',
  '동해안자전거길역코스':'/route-taksong/courses/eastcoast/',
  '동해안자전거길역코스탁송':'/route-taksong/courses/eastcoast/',
  '경포대통일전망대탁송':'/route-taksong/courses/eastcoast/',
  '통일전망대경포대탁송':'/route-taksong/courses/eastcoast/',
  '울진은어다리영덕해맞이공원탁송':'/route-taksong/courses/eastcoast/',
  '영덕해맞이공원울진은어다리탁송':'/route-taksong/courses/eastcoast/',
  '섬진강자전거길역코스':'/route-taksong/courses/seomjin/',
  '섬진강자전거길역코스탁송':'/route-taksong/courses/seomjin/',
  '섬진강생활체육공원배알도탁송':'/route-taksong/courses/seomjin/',
  '배알도생활체육공원탁송':'/route-taksong/courses/seomjin/',
  '영산강자전거길역코스':'/route-taksong/courses/yeongsan/',
  '영산강자전거길역코스탁송':'/route-taksong/courses/yeongsan/',
  '담양댐영산강하굿둑탁송':'/route-taksong/courses/yeongsan/',
  '영산강하굿둑담양댐탁송':'/route-taksong/courses/yeongsan/',
  '오천자전거길역코스':'/route-taksong/courses/ocheon/',
  '오천자전거길역코스탁송':'/route-taksong/courses/ocheon/',
  '행촌교차로합강공원탁송':'/route-taksong/courses/ocheon/',
  '합강공원행촌교차로탁송':'/route-taksong/courses/ocheon/',
  '금강자전거길역코스':'/route-taksong/courses/geumgang/',
  '금강자전거길역코스탁송':'/route-taksong/courses/geumgang/',
  '대청댐금강하굿둑탁송':'/route-taksong/courses/geumgang/',
  '금강하굿둑대청댐탁송':'/route-taksong/courses/geumgang/',
  '낙동강자전거길역코스':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길역코스탁송':'/route-taksong/courses/nakdonggang/',
  '상주상풍교낙동강하굿둑탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강하굿둑상주상풍교탁송':'/route-taksong/courses/nakdonggang/'
 }[normalized])||null;
 const exactCycle=[
  [/^영산강(?:길)?자전거(?:길)?종주(?:탁송)?(?:요금표|요금|비용|예약)?$/,'/route-taksong/courses/yeongsan/'],
  [/^금강(?:길)?자전거(?:길)?종주(?:탁송)?(?:요금표|요금|비용|예약)?$/,'/route-taksong/courses/geumgang/'],
  [/^섬진강(?:길)?자전거(?:길)?종주(?:탁송)?(?:요금표|요금|비용|예약)?$/,'/route-taksong/courses/seomjin/'],
  [/^낙동강(?:길)?자전거(?:길)?종주?(?:탁송)?$/,'/route-taksong/courses/nakdonggang/'],
  [/^백두대간자전거(?:길)?종주(?:탁송)?$/,'/special/cycling-trail-transport/#baekdudaegan-cycling'],
  [/^국토종주자전거길종주(?:탁송)?$/,'/special/cycling-trail-transport/#national-cycle-tour']
 ].find(([pattern])=>pattern.test(normalized))?.[1];

 const cycle=/((?:자전거|자전)길|자전거종주|국토종주|동해안|섬진강|영산강|낙동강|금강|오천).*(?:종주|탁송|완벽정리|코스|인증센터)|(?:전국)?자전길탁송/.test(normalized);
 const named=keywordExpansion.resolve(searchIntent);
 const specificCycle=named&&['eastcoast','yeongsan','seomjin','geumgang','ocheon','nakdong','cycling','cycling-route','baekdudaegan-cycling'].includes(named.slug);
 // Distinct trekking routes always win over a generic locality match.
 const daytimeExactTarget=({"출퇴근대리운전":"/service/daily-driver/","전국출퇴근대리운전":"/service/daily-driver/","출근대리운전":"/service/daily-driver/","전국출근대리운전":"/service/daily-driver/","퇴근대리운전":"/service/daily-driver/","전국퇴근대리운전":"/service/daily-driver/","출퇴근대리":"/service/daily-driver/","전국출퇴근대리":"/service/daily-driver/","출근대리":"/service/daily-driver/","전국출근대리":"/service/daily-driver/","퇴근대리":"/service/daily-driver/","전국퇴근대리":"/service/daily-driver/","정기출퇴근대리운전":"/service/daily-driver/","전국정기출퇴근대리운전":"/service/daily-driver/","낮대리운전":"/service/daily-driver/","전국낮대리운전":"/service/daily-driver/","낮대리":"/service/daily-driver/","전국낮대리":"/service/daily-driver/","주간대리운전":"/service/daily-driver/","전국주간대리운전":"/service/daily-driver/","주간대리":"/service/daily-driver/","전국주간대리":"/service/daily-driver/","낮시간대리운전":"/service/daily-driver/","전국낮시간대리운전":"/service/daily-driver/","오전대리운전":"/service/daily-driver/","전국오전대리운전":"/service/daily-driver/","오후대리운전":"/service/daily-driver/","전국오후대리운전":"/service/daily-driver/","평일낮대리운전":"/service/daily-driver/","전국평일낮대리운전":"/service/daily-driver/","낮장거리대리운전":"/service/long-distance-daeri/","전국낮장거리대리운전":"/service/long-distance-daeri/","주간장거리대리운전":"/service/long-distance-daeri/","전국주간장거리대리운전":"/service/long-distance-daeri/","출퇴근일일기사":"/service/daily-driver/","전국출퇴근일일기사":"/service/daily-driver/"}[normalized])||null;
 const overnightExactTarget=({"24시대리":"/daeri/","24시간대리":"/daeri/","24시긴대리":"/daeri/","24시긴대리운전":"/daeri/","24시대리운전":"/daeri/","24시간대리운전":"/daeri/","전국24시대리":"/daeri/","전국24시간대리운전":"/daeri/","새벽대리운전":"/daeri/","새벽대리":"/daeri/","심야대리운전":"/daeri/","야간대리운전":"/daeri/","24시탁송":"/special/24-hour-service/","24시간탁송":"/special/24-hour-service/","전국24시탁송":"/special/24-hour-service/","전국24시간탁송":"/special/24-hour-service/","새벽탁송":"/special/24-hour-service/","심야탁송":"/special/24-hour-service/","야간탁송":"/special/24-hour-service/","24시자동차탁송":"/special/24-hour-service/","24시간자동차탁송":"/special/24-hour-service/","새벽자동차탁송":"/special/24-hour-service/","새벽장거리대리운전":"/service/long-distance-daeri/","새벽장거리대리":"/service/long-distance-daeri/","전국새벽장거리대리운전":"/service/long-distance-daeri/","야간장거리대리운전":"/service/long-distance-daeri/","심야장거리대리운전":"/service/long-distance-daeri/","24시장거리대리운전":"/service/long-distance-daeri/","24시간장거리대리운전":"/service/long-distance-daeri/","장거리새벽대리운전":"/service/long-distance-daeri/"}[normalized])||null;
 let target=cyclingBidirectionalTarget||require('./lib/outdoor-course-booking-20261216.cjs').resolve(searchIntent,u.searchParams.get('service'))||exactCycle||mountain||require('./lib/national-24h-booking-20261216.cjs').resolve(searchIntent,u.searchParams.get('service'))||gangwonPrioritySearch.resolve(searchIntent,regionByFullName,servicePath)?.url||gangwonPrioritySearch.paradise(searchIntent,regionByFullName,servicePath)?.url||(gangwonPrioritySearch.generic(searchIntent)?'/'+gangwonPrioritySearch.generic(searchIntent)+'/#paradise-transport-'+gangwonPrioritySearch.generic(searchIntent):null)||gangwonFoodPortDaeri.resolve(searchIntent)?.url||gangwonZoneSeo.resolve(searchIntent)?.url||touristPlaceTarget||usedCarBuyerTarget||serviceCenterTaksong.find(normalized)||coastalLocalityService(normalized,full=>regionByFullName.get(full),servicePath)||placeTarget||workVehicleTarget||truckTarget||truckLocalityTarget||truckOtherTarget||busVehicleTarget||(specificCycle?named.url:cycle?'/special/cycling-trail-transport/':null)||overnightExactTarget||daytimeExactTarget||
  nationwideRegionTarget(searchIntent)||regionalServiceTarget(searchIntent)||resolveRegionalKeywordVariant(searchIntent,nationwideExplorer.resolve)||
  ({
   '대리운전':'/daeri/','전국대리운전':'/daeri/','전국대리':'/daeri/',
   '탁송':'/taksong/','자동차탁송':'/taksong/','차량탁송':'/taksong/','전국탁송':'/taksong/','전국자동차탁송':'/taksong/',
   '대리비':'/fare/?service=daeri','대리비견적':'/fare/?service=daeri',
   '탁송비':'/fare/?service=taksong','탁송견적':'/fare/?service=taksong','탁송비견적':'/fare/?service=taksong',
   '골프대리운전':'/service/golf/','골프장대리운전':'/service/golf/',
   '카드대리운전':'/service/card-daeri/','신용카드대리운전':'/service/card-daeri/','체크카드대리운전':'/service/card-daeri/','법인대리운전':'/service/corporate/','법인카드대리운전':'/service/corporate/',
   '대리운전예약':'/taksongdaeri/','단체대리운전':'/service/corporate/',
   '장거리대리운전':'/service/long-distance-daeri/','전국장거리대리운전':'/service/long-distance-daeri/','시외대리운전':'/service/long-distance-daeri/','전국시외대리운전':'/service/long-distance-daeri/','장거리대리운전예약':'/service/long-distance-daeri/','장거리대리운전요금':'/service/long-distance-daeri/','심야장거리대리운전':'/service/long-distance-daeri/','지방장거리대리운전':'/service/long-distance-daeri/','장거리대리요금':'/service/long-distance-daeri/','장거리탁송':'/service/long-distance-taksong/',
   '일일기사':'/service/daily-driver/'
  }[normalized])||nationwideExplorer.resolveServiceBooking(searchIntent)||(named&&named.url);
 // A specialized regional resolver may already select the same canonical page.
 // Retain that page, but do not let it swallow an exact long-distance or
 // regional booking/quote intent. Distinct mountain, facility, and corridor
 // landing pages retain their established precedence.
 const exactAdministrativeIntent=nationwideExplorer.resolve(searchIntent);
 if(exactAdministrativeIntent&&!exactAdministrativeIntent.combinedBooking&&/^(?:장거리|시외|지역)/.test(exactAdministrativeIntent.term)&&target===exactAdministrativeIntent.canonical){
  target=exactAdministrativeIntent.url;
 }
 if(target){res.writeHead(302,{location:target.startsWith('/fare/?')?target:encodeURI(target),'cache-control':'no-store','vary':'Referer'});return res.end();}
}
if(pathname==='/keyword-search/'||pathname==='/keyword-search'){
 const target=keywordEngine.topicUrl(u.searchParams.get('category'));
 if(target&&!u.searchParams.get('q')){res.writeHead(301,{location:target});return res.end()}
 res.setHeader('X-Robots-Tag','noindex, follow');
 return respond(res,200,keywordEngine.search(u.searchParams.get('q'),u.searchParams.get('page'),u.searchParams.get('category')));
}
const innovationSearchRoute=pathname==='/'||pathname==='/index.html'||pathname==='/region/';
if(innovationSearchRoute&&/^(?:전북|충북)혁신도시(?:대리운전|탁송)$/.test(compact(u.searchParams.get('q')||''))){
 res.writeHead(302,{location:'/region/innovation-cities/','cache-control':'no-store'});return res.end();
}
const innovationQuery=innovationSearchRoute?findInnovationFocus(u.searchParams.get('q')):null;
const innovationKind=u.searchParams.get('service');
if(innovationQuery&&(!innovationKind||innovationKind===innovationQuery.kind)){
 res.writeHead(302,{location:servicePath(regionByFullName.get(innovationQuery.region),innovationQuery.kind),'cache-control':'no-store'});return res.end();
}
if((pathname==='/'||pathname==='/index.html')&&compactHomepageEnabled){const original=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');return respond(res,200,applySeo(require('./lib/homepage-v2.cjs').render({original,publishedCases:publishedCaseEntries,rideFareUrl,priorityLinks:homepageFocusTenLinks(),completedLeads:nationalRideReviewLead('daeri',{reverseQuote:true})+nationalRideReviewLead('taksong',{reverseQuote:true})}),'/'));}
if(pathname==='/'||pathname==='/index.html'){const homepageStat=fs.statSync(path.join(ROOT,'index.html'));const signature=homepageStat.size+':'+homepageStat.mtimeMs;if(!cachedHomepageHtml||cachedHomepageSignature!==signature){cachedHomepageSignature=signature;const home=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const ticker=publicRides.slice(-18).reverse().map(x=>'<a class="trip-flow-card" href="'+rideUrl(x)+'"><span>'+esc(x.date)+'</span><strong>'+esc(x.departure)+' → '+esc(x.destination)+'</strong><span>'+esc(x.fare||'요금 문의')+'</span></a>').join('');const homepage=home.replace('<!-- HOMEPAGE_VERIFIED_DAERI -->',nationalRideReviewLead('daeri')).replace('<!-- HOMEPAGE_VERIFIED_TAKSONG -->',nationalRideReviewLead('taksong')).replace(/href="#ride-history"/g,'href="/reviews/"').replace('<span class="trip-flow-card">확인된 운행 기록을 불러오는 중입니다.</span>',ticker||'<a class="trip-flow-card" href="/reviews/">완료 운행 후기 보기</a>');cachedHomepageHtml=applySeo(homepage.replace('<!-- DYNAMIC_REGION_LINKS -->','<section id="hiking-transport-quicklinks" aria-label="산행 종주 차량탁송 바로가기"><h2>설악산·지리산 종주 차량탁송</h2><p>설악산탁송은 오색·한계령·소공원·백담사 등 산행 출발지와 하산지 사이 차량 이동을 안내합니다. 일반 대리운전과 구분해 산행 코스, 차량 인수·인계, 주차장 위치 및 요금을 확인하세요.</p><p><a class="cta" href="/설악산탁송/">설악산탁송 코스·요금 자세히 보기</a> <a href="/지리산탁송/">지리산 종주탁송 안내</a></p></section>'+serviceTopicDiscoveryLinks()+nationwideLinks()+homepagePriorityLinks()+homepageReviewedRegionalGuides()+'<section><h2>전국 기사 모집</h2><p><a href="/recruit/taksong/">전국 탁송기사 모집</a> · <a href="/recruit/daeri/">전국 대리운전기사 모집</a></p></section><section><h2>장소·활동으로 찾기</h2><p><a href="/activities/">맛집·여행지·산행·자전거·행사 후 귀가와 차량 이동 안내</a> · <a href="/daeri/tourist-spots/">전국 유명 관광지·전통시장 대리운전·대리 검색</a></p></section>'),'/');}return respond(res,200,cachedHomepageHtml)}
// Redirect regional search clicks to a single service-specific, image-first landing page.
if(pathname==='/go/region-service/'||pathname==='/go/region-service'){
 // Preserve an explicit user-entered search term when a shortcut uses ?q= rather than region/kind.
 // The /region/ resolver handles ambiguity and service intent; never guess a same-name locality here.
 if(u.searchParams.has('q')&&!u.searchParams.has('region')){
  const q=String(u.searchParams.get('q')||'').trim().slice(0,120);
  const dest='/region/'+(q?'?q='+encodeURIComponent(q):'');
  res.writeHead(302,{location:dest,'cache-control':'no-store'});return res.end();
 }
 const region=String(u.searchParams.get('region')||'').trim(),parent=String(u.searchParams.get('parent')||'').trim();
 const kind=u.searchParams.get('kind');
 if(!['daeri','taksong'].includes(kind)){res.writeHead(302,{location:'/region/'});return res.end()}
 const candidates=regions.filter(x=>x.name===region&&(!parent||x.parent_name===parent));
 if(candidates.length!==1||!(candidates[0].services||[]).includes(kind)){res.writeHead(302,{location:'/region/'});return res.end()}
 // Serve the validated image-first region landing rather than redirecting away
 // from the regional card and service-specific customer journey.
 // The landing page is intentionally noindex; the unique service URL remains
 // the canonical, indexable destination linked from the landing.
 res.setHeader('cache-control','no-store, max-age=0, must-revalidate');
 res.setHeader('x-robots-tag','noindex, follow');
 return respond(res,200,fs.readFileSync(path.join(ROOT,'go/region-service/index.html'),'utf8'));
}
const keywordMatch=pathname.match(/^\/keywords\/(taksong|daeri)\/?$/);if(keywordMatch){res.setHeader('X-Robots-Tag','noindex, follow');return respond(res,200,regionKeywordDirectory(keywordMatch[1],u.searchParams.get('page')))}
if(pathname==='/route-search/'||pathname==='/route-search'){res.setHeader('X-Robots-Tag','noindex, follow');const from=String(u.searchParams.get('from')||''),to=String(u.searchParams.get('to')||''),kind=u.searchParams.get('service')==='daeri'?'daeri':'taksong';return respond(res,200,routeKeywordSearchPage(from,to,kind,u.searchParams.get('page')))}
if(pathname==='/places/'||pathname==='/places')return respond(res,200,placeCategoryHub());
const placeCategoryMatch=pathname.match(/^\/places\/([^/]+)\/?$/);
if(placeCategoryMatch){const category=placeCategories.find(x=>x[0]===placeCategoryMatch[1]);return category?respond(res,200,placeCategoryPage(category)):respond(res,404,'장소 분류를 찾을 수 없습니다.')}
const featuredRouteMatch=pathname.match(/^\/taksong\/route\/([a-z-]+)\/?$/);if(featuredRouteMatch){const route=featuredTaksongRoutes.find(x=>x.slug===featuredRouteMatch[1]);return route?respond(res,200,featuredTaksongRoutePage(route)):respond(res,404,'해당 구간을 찾을 수 없습니다.')}
if(pathname==='/taksong'){res.writeHead(301,{location:'/taksong/'+u.search});return res.end()}
if(pathname==='/coverage/')return respond(res,200,nationwideCoveragePage());
if(pathname==='/taksong/')return respond(res,200,cachedNationalServiceHubHtml.get('taksong'));
if(pathname==='/taksong/types/'||pathname==='/taksong/types')return respond(res,200,vehicleTopicsHub());
const vehicleMatch=pathname.match(/^\/taksong\/type\/([a-f0-9]+)\/?$/);if(vehicleMatch){const topic=[...vehicleTopicMap.values()].find(x=>x.slug===vehicleMatch[1]);return topic?respond(res,200,vehicleTopicPage(topic)):respond(res,404,'차종별 탁송 정보를 찾을 수 없습니다.')}
const daeriRouteMatch=pathname.match(/^\/daeri\/route\/([a-z-]+)\/?$/);if(daeriRouteMatch){const route=featuredDaeriRoutes.find(x=>x.slug===daeriRouteMatch[1]);return route?respond(res,200,featuredDaeriRoutePage(route)):respond(res,404,'해당 대리운전 구간을 찾을 수 없습니다.')}
if(pathname==='/travel/food-map'){res.writeHead(301,{location:'/travel/food-map/'+u.search});return res.end()}
if(pathname==='/travel/food-map/')return respond(res,200,foodTravelMap.page({layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr',regions,servicePath}));
const foodDistrictMatch=pathname.match(/^\/daeri\/food-district\/(busan|daegu|ulsan|changwon|daejeon)\/$/);
if(foodDistrictMatch){
 const html=require('./lib/food-district-discovery').page(foodDistrictMatch[1],{layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'});
 return respond(res,html?200:404,html||'해당 지역 정보를 찾을 수 없습니다.');
}

if(pathname==='/daeri/gangnam-food-guide/'){
 const host='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const title='강남역·역삼·신사 음식점 안내와 대리운전 귀가 준비 | 스마트24';
 const desc='강남역·역삼동·신사동의 공개 음식점 상호와 주요 메뉴, 차량 주차 위치·귀가 준비를 함께 안내합니다. 음식점과 제휴하거나 해당 식당에서 운행을 완료했다는 의미는 아닙니다.';
 const places=[
  {name:'양산도 역삼점',area:'역삼동 논현로85길',food:'장어덮밥·히츠마부시'},
  {name:'을지다락 강남역',area:'강남대로96길',food:'오므라이스·파스타'},
  {name:'꾸아 강남역CGV점',area:'강남대로102길',food:'쌀국수·베트남 음식'},
  {name:'신사 모소리',area:'신사동 도산대로1길',food:'돼지고기 구이'},
  {name:'순남시래기 역삼점',area:'테헤란로34길',food:'시래기국·한식'},
  {name:'짬뽕지존 역삼점',area:'테헤란로10길',food:'짬뽕·중식'}
 ];
 const rows=places.map(p=>'<li><strong>'+esc(p.name)+'</strong> — '+esc(p.area)+' / '+esc(p.food)+'. 방문 전 영업·주차 정보는 지도에서 다시 확인하세요.</li>').join('');
 const body='<article><h1>강남역·역삼동·신사동 음식점과 귀가 대리운전 안내</h1><p>음식점 위치와 음식 종류를 찾는 분을 위한 지역 정보입니다. 아래 상호는 공개된 매장 목록을 참고한 것이며 당사 제휴 매장, 추천 순위, 실제 출발 운행 후기 또는 주차 가능 보증이 아닙니다.</p><h2>강남역·역삼동·신사동 음식점과 대표 음식</h2><ul>'+rows+'</ul><p>상호·메뉴·영업 상태는 변동될 수 있습니다. 상호 검색 후 공식 매장 안내와 지도 서비스를 확인하세요.</p><h2>식사 후 대리운전 부를 때 확인할 사항</h2><ol><li>식당 이름 대신 실제 자동차가 있는 주차장 주소와 출구를 확인합니다.</li><li>강남역·역삼역·신사역 주변은 길 건너편이나 지하주차장 출차 동선이 다를 수 있어 구체적 만남 장소를 전달합니다.</li><li>목적지·출발 희망 시각·경유지·차종을 알려주고 요금과 배차 가능 여부를 상담합니다.</li><li>음주했다면 직접 운전하지 않고 대리운전이나 대중교통을 이용하세요.</li></ol><h2>음식점 상권별 지역 안내</h2><p><a href="/daeri/seoul/gangnam-gu/">강남구 대리운전</a> · <a href="/daeri/">전국 대리운전</a> · <a href="/travel/food-map/">전국 음식·관광지 안내</a> · <a href="/recruit/daeri/">대리운전기사 지원 안내</a></p><p><a href="tel:18114294">차량 위치 확인·대리운전 상담 1811-4294</a></p><p><small>공개 음식점 정보 확인 기준: 2026년 11월. 당사의 음식점 방문 경험이나 제휴·특정 식당 고객 운행 기록은 주장하지 않습니다.</small></p></article>';
 return respond(res,200,layout(title,desc,body,host+'/daeri/gangnam-food-guide/'));
}

const driverTravelMatch=pathname.match(/^\/daeri\/travel\/([a-z-]+)\/?$/);
if(driverTravelMatch){const canonical='/daeri/travel/'+driverTravelMatch[1]+'/';if(pathname!==canonical){res.writeHead(301,{location:canonical});return res.end()};const article=daeriTravelGuides.page(driverTravelMatch[1],{layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'});return respond(res,article?200:404,article||'대리운전 지역 여행 안내를 찾을 수 없습니다.')}
if(pathname==='/daeri/tourist-spots'){res.writeHead(301,{location:'/daeri/tourist-spots/'+u.search});return res.end()}
if(pathname==='/daeri/tourist-spots/'){
 const query=u.searchParams.get('q')||'';
 if(query)res.setHeader('X-Robots-Tag','noindex,follow');
 return respond(res,200,touristDaeri.page(query));
}
if(pathname==='/daeri'){res.writeHead(301,{location:'/daeri/'+u.search});return res.end()}
if(pathname==='/daeri/')return respond(res,200,cachedNationalServiceHubHtml.get('daeri'));
if(pathname==='/route-taksong/centers/'||pathname==='/route-taksong/centers')return respond(res,200,require('./lib/cycling-centers').page(u.searchParams,{layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'}));
// Lightweight nationwide locality autocomplete for the first mobile screen.
// Exact legal names and links only; no user-level visit data or false dispatch claims.
// Public exact-match lookup for the noindex regional handoff page.
// /data/ is intentionally blocked; never expose the full regional source file.
if(pathname==='/api/public-region-lookup'){
 const name=(u.searchParams.get('region')||'').trim();
 const parent=(u.searchParams.get('parent')||'').trim();
 const kind=u.searchParams.get('kind');
 res.setHeader('cache-control','no-store');
 res.setHeader('x-robots-tag','noindex, nofollow');
 if(!name||name.length>60||parent.length>60||!['daeri','taksong'].includes(kind))
  return respond(res,400,JSON.stringify({matches:[]}), 'application/json; charset=utf-8');
 try{
  // Use the same 20,562 legal administrative localities as all active regional routes.
  // The legacy data/regions.json is only a partial historical seed and returns false
  // negatives for real cities on the public booking handoff.
  const matches=regions.filter(x=>x.name===name&&(!parent||x.parent_name===parent)&&(x.services||[]).includes(kind))
   .map(x=>({name:x.name,parent_name:x.parent_name,level:x.level,services:x.services}));
  return respond(res,200,JSON.stringify({matches}), 'application/json; charset=utf-8');
 }catch(_){return respond(res,503,JSON.stringify({matches:[]}), 'application/json; charset=utf-8')}
}
if(pathname==='/api/locality-suggest'){
 const query=clean(u.searchParams.get('q')||'');
 const requested=u.searchParams.get('service');
 const exact=resolveRegionalCardKeyword(query);
 const kind=exact?.kind||(requested==='daeri'?'daeri':'taksong');
 const items=exact?[{
  name:exact.region.name,full_name:exact.region.full_name,
  service_url:servicePath(exact.region,kind),
  quote_url:nationwideExplorer.estimateUrl(exact.region,kind)
 }]:nationwideExplorer.suggestions(query,{kind,limit:8});
 res.setHeader('cache-control','private, no-store, max-age=0');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,JSON.stringify({query,service:kind,items,notice:'실제 등록된 행정구역만 표시합니다. 지역 지점·즉시 배차나 요금 확정이 아닙니다.'}),'application/json; charset=utf-8');
}
if(pathname==='/api/region-card-preview'){
 const query=clean(u.searchParams.get('q')||'');
 let pairChoices=null;
 const pairTarget=directionalServiceTarget(query,resolveDirectionalAliases,u.searchParams.get('service')==='daeri'?'daeri':'taksong',x=>pairChoices=x,nationwideExplorer.resolve);
 if(pairTarget||pairChoices?.candidates.length){
  const params=pairTarget?new URL(pairTarget,'https://jeongukdaeri.kr').searchParams:null;
  const kind=params?.get('service')||pairChoices.kind,requested=u.searchParams.get('service');
  const allowed=!requested||!['daeri','taksong'].includes(requested)||requested===kind;
  const from=params?.get('from'),to=params?.get('to');
  const a=from&&regionByFullName.get(from),b=to&&regionByFullName.get(to);
  const image='/keyword-card/directional-route.svg?q='+encodeURIComponent(query);
  const matched=allowed&&a&&b;
  const candidates=allowed&&!matched?(pairChoices?.candidates||[]):[];
  const cards=matched?[{kind,label:query,displayKeyword:query,regionName:from+' → '+to,from,to,image,previewImage:image,keywordImage:image,url:routeKeywordPages.path(a,b,kind),phone:PHONE,description:'출발지와 도착지가 확인된 구간 예약 안내입니다. 실제 완료 기록과 현재 견적은 구분합니다.'}]:[];
  res.setHeader('cache-control','private, no-store, max-age=0');res.setHeader('x-robots-tag','noindex, nofollow');
  return respond(res,200,JSON.stringify({status:matched?'matched':candidates.length?'ambiguous':'not_found',query,service:kind,region:matched?from+' → '+to:null,cards,candidates,source:'등록 행정구역의 출발·도착 구간 안내이며 실제 배차 확정은 아닙니다.'}),'application/json; charset=utf-8');
 }

 const paradiseKind=gangwonPrioritySearch.generic(query);
 if(paradiseKind){
  const requested=u.searchParams.get('service');
  const candidates=(!requested||requested===paradiseKind)?gangwonPrioritySearch.sites.map(site=>{const r=regionByFullName.get(site[0]);return r?{name:site[1]+' · '+r.full_name,query:site[3][0]+(paradiseKind==='daeri'?'대리운전':'탁송'),slug:r.slug}:null;}).filter(Boolean):[];
  res.setHeader('x-robots-tag','noindex, nofollow');
  return respond(res,200,JSON.stringify({status:candidates.length?'ambiguous':'not_found',query,locality:query,service:paradiseKind,region:null,cards:[],candidates,source:'실제 차량이 있는 파라다이스 지역을 선택해 주세요.'}),'application/json; charset=utf-8');
 }
 const national=resolveRegionalCardKeyword(query);
 if(national){
  const requested=u.searchParams.get('service'),kind=national.kind;
  if(requested&&['daeri','taksong'].includes(requested)&&requested!==kind){
   res.setHeader('x-robots-tag','noindex,nofollow');
   return respond(res,200,JSON.stringify({status:'not_found',query,locality:query,service:requested,region:null,cards:[],candidates:[],source:'선택한 서비스와 검색어가 일치하지 않습니다.'}),'application/json; charset=utf-8');
  }
  const contact=kind==='taksong'&&national.region.full_name==='제주특별자치도'?'1877-5245':PHONE;
  // Preserve existing purpose-specific artwork when the expanded legal alias
  // resolves a category that previously used the themed preview fallback.
  const categoryTopic=national.category?keywordExpansion.resolve(query):null;
  const categoryCard=categoryTopic&&categoryTopic.kind===kind&&categoryTopic.image.startsWith('/keyword-card/')&&categoryTopic.terms.some(term=>compact(query).endsWith(compact(term)))
   ?keywordExpansion.preview(categoryTopic,{slug:national.region.slug,label:seoRegionLabel(national.region),url:servicePath(national.region,kind),phone:contact}):null;
  const image=categoryCard?.image||nationwideExplorer.imageUrl(query,kind);
  const data={status:'matched',query,locality:national.region.full_name,service:kind,
   region:national.region.full_name,cards:[{kind,label:query,image,previewImage:image,regionName:national.region.full_name,
    ...(categoryCard?{keywordImage:nationwideExplorer.imageUrl(query,kind)}:{}),
    // A regional card always opens its representative guide, not a transient
    // quote URL or fragment. Keep the prefilled quote as a separate action.
    url:national.canonical||national.url,quote_url:nationwideExplorer.estimateUrl(national.region,kind),phone:contact,displayKeyword:query,
    description:national.category?'지역 서비스 안내용 명함입니다. 특정 시설의 소재나 제휴 여부는 별도로 확인해 주세요.':'등록된 행정구역과 검색어가 일치하는 안내용 이미지입니다. 지역 지점·상주기사·실제 운행완료를 의미하지 않으며 예상요금과 배차는 상담 후 확인합니다.'}],
   candidates:[],source:'전국 17개 시·도 행정구역 데이터와 일치하는 검색어입니다. 요금·배차는 상담 후 확정합니다.'};
  res.setHeader('x-robots-tag','noindex,nofollow');
  return respond(res,200,JSON.stringify(data),'application/json; charset=utf-8');
 }
 const combinedChoices=nationwideExplorer.combinedBookingChoices(query);
 if(combinedChoices){
  const requested=u.searchParams.get('service');
  const candidates=requested&&['daeri','taksong'].includes(requested)&&requested!==combinedChoices.kind?[]:combinedChoices.candidates;
  res.setHeader('cache-control','private, no-store, max-age=0');res.setHeader('x-robots-tag','noindex, nofollow');
  return respond(res,200,JSON.stringify({status:candidates.length?'ambiguous':'not_found',query,locality:query,service:combinedChoices.kind,region:null,cards:[],candidates,source:'동일한 이름의 지역 중 실제 출발지를 선택하면 예약 목적이 유지됩니다.'}),'application/json; charset=utf-8');
 }
 const curated=focusKeywordByPhrase.get(compact(query));
 const normalizedKeyword=curated?curated.region+(curated.kind==='taksong'?'탁송':'대리운전'):keywordExpansion.normalizeCompanyKeyword(query);
 const requested=u.searchParams.get('service');
 const blogIntent=regionalBlogKeywords.parse(normalizedKeyword);
 const visualTopic=keywordExpansion.resolve(query);
 const isSpecialVisual=visualTopic&&visualTopic.image.startsWith('/keyword-card/')&&visualTopic.slug!=='general-daeri'&&visualTopic.slug!=='general-taksong';
 const inferred=/대리운전$|대리$/.test(normalizedKeyword)?'daeri':/(?:자동차|차량)?탁송$/.test(normalizedKeyword)?'taksong':blogIntent?.kind||visualTopic?.kind||null;
 const kind=inferred||(['daeri','taksong'].includes(requested)?requested:null);
 const locality=clean(blogIntent&&!isSpecialVisual?blogIntent.region:normalizedKeyword.replace(/(?:전국)?(?:자동차|차량)?탁송$|대리운전$|대리$/,''));
 const key=compact(locality||query);
 // A full official place name must take precedence over colliding shorthand (e.g. 경기도 vs 경기+도리).
 const exact=key.length>=2?resolvedLiveCardAliases(key):[];
 let status='not_found',region=null,candidates=[];
 if(exact.length===1){status='matched';region=exact[0]}
 else if(exact.length>1){status='ambiguous';candidates=exact.slice(0,10)}
 else if(key.length>=2){
  candidates=regions.filter(r=>compact(seoRegionBase(r)).startsWith(key)||compact(r.full_name).startsWith(key)).slice(0,8);
  status=candidates.length?'suggestions':'not_found';
 }
 const topic=region?null:keywordExpansion.resolve(query);
 // e.g. 부산렌트카탁송, 서울강남골프장대리운전: dynamically include BOTH the
 // verified legal region AND exact service keyword, never a random same-name city.
 let themedRegion=null,themeSuffix='',themedAmbiguous=false;
 if(topic&&topic.image.startsWith('/keyword-card/')&&exact.length===0){
  const whole=normalizedKeyword;
  themeSuffix=topic.terms.map(compact).sort((a,b)=>b.length-a.length).find(t=>whole.endsWith(t))||'';
  const regionPrefix=themeSuffix?whole.slice(0,-themeSuffix.length):'';
  const options=regionPrefix.length>=2?resolvedLiveCardAliases(regionPrefix):[];
  if(options.length===1)themedRegion=options[0];
  else if(options.length>1){themedAmbiguous=true;status='ambiguous';candidates=options.slice(0,10)}
 }
 if(topic&&exact.length===0&&!themedAmbiguous){status='matched';candidates=[]}
 const themedInfo=themedRegion?{
  slug:themedRegion.slug,label:seoRegionLabel(themedRegion),
  url:servicePath(themedRegion,topic.kind),
  phone:topic.kind==='taksong'&&themedRegion.full_name==='제주특별자치도'?'1877-5245':PHONE
 }:null;
 const cards=region?(kind?[liveCardPublicData(region,kind)]:[liveCardPublicData(region,'daeri'),liveCardPublicData(region,'taksong')]):
  (topic&&!themedAmbiguous&&(!kind||kind===topic.kind)?[keywordExpansion.preview(topic,themedInfo)]:[]);
 for(const card of cards){
  if(topic&&!region&&!themedRegion){
   if(['daeri-cost-quote','taksong-cost-quote'].includes(topic.slug))card.displayKeyword=query+' · 예상 참고요금 조회';
   else if(topic.slug==='long-daeri'||topic.slug==='long-taksong')card.displayKeyword=query+' · 요금조회·예약 안내';
   else if(!/탁송$/.test(compact(query)))card.displayKeyword=query+' · 코스·차량회수 안내';
  }
  if(region||themedRegion)card.regionName=(region||themedRegion).full_name;
  const exact=exactRegionalKeywordCard(region||themedRegion,card.kind,query);
  if(exact)Object.assign(card,exact);
 }
 const destination=region?.full_name||themedRegion?.full_name||(topic?topic.label:null);
 if(topic&&kind&&kind!==topic.kind){status='not_found';candidates=[]}
 const data={status,query,locality:locality||query,service:kind,region:destination,
  cards,candidates:candidates.map(r=>({name:r.full_name,query:r.full_name+(themedAmbiguous?themeSuffix:(kind==='daeri'?'대리운전':kind==='taksong'?'탁송':'')),slug:r.slug})),
  source:'지역별 서비스 소개 이미지이며 실제 배차·운행완료를 의미하지 않습니다.'};
 res.setHeader('cache-control','private, no-store, max-age=0');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,JSON.stringify(data),'application/json; charset=utf-8');
}
if(pathname==='/region/innovation-cities'){
 res.writeHead(301,{location:'/region/innovation-cities/'});return res.end();
}
if(pathname==='/region/innovation-cities/'){
 const cards=innovationFocusAreas.map(area=>{
  const r=regionByFullName.get(area.region),guide=innovationAreas[area.region];
  const hints=[...new Set(['daeri','taksong'].flatMap(kind=>
   (innovationCity100ByRegionKind.get(area.region+'|'+kind)||[]).slice(0,3).map(x=>x.locality)))].slice(0,3);
  const sources=priorityOriginalSourceMarkup(area.region,'taksong',true)+priorityOriginalSourceMarkup(area.region,'daeri',true);
  // Show only cases that already have source-controlled, public, canonical
  // verified pages. Region matching uses the same geographically guarded
  // resolver as regional SEO pages: a city match is not proof of a trip inside
  // a specific innovation district.
  const cityRides=publishedCaseEntries.filter(ride=>
   ride&&['taksong','daeri'].includes(ride.service)&&tripMatchesRegion(ride,r)).slice(0,8);
  const completedCityRides=cityRides.length
   ?'<div class="innovation-city-confirmed-scope"><h3>'+esc(area.region)+' 출발·도착 확인 운행기록</h3>'+
    '<p>아래는 실제 공개된 완료 기록 중 이 시·군 또는 세종시가 출발지·도착지에 포함된 사례입니다. 해당 혁신도시 건물·구역에서 완료된 운행으로 확인된 것은 아니며, 과거 요금은 현재 견적이 아닙니다.</p>'+
    '<ul>'+cityRides.map(ride=>'<li><a href="'+esc(ride.path)+'">'+
      esc(ride.departure+' → '+ride.destination)+'</a> · '+esc(ride.rideDate)+
      ' · 당시 기록요금 '+esc(ride.fare)+'</li>').join('')+'</ul></div>'
   :'';
  return '<section><h2>'+esc(area.pickup)+'</h2><p>'+esc(guide[1])+'</p>'+
   (hints.length?'<p><strong>출발 장소별 확인:</strong> '+hints.map(esc).join(' · ')+'</p>':'')+
   '<p>'+['daeri','taksong'].map(kind=>'<a href="'+servicePath(r,kind)+'">'+esc(innovationSearchFocus(area.region,kind).keyword)+'</a>').join(' · ')+'</p>'+
   completedCityRides+sources+'</section>';
 }).join('');
 const body='<section><h1>세종·지방 혁신도시 대리운전·탁송</h1><p>전주·완주, 진천·음성처럼 여러 시·군에 걸친 혁신도시는 실제 차량이 있는 행정구역을 선택해 주세요. 아래는 세종과 혁신도시·혁신지구가 있는 12개 행정구역의 안내입니다.</p><p>대리운전은 고객 동승·출발 시각·목적지·경유 여부를, 탁송은 차종·차량 상태·열쇠 인수인·도착지 수령인을 확인합니다. 요금은 거리·시간대·기사 접근과 복귀 여건에 따라 상담 후 확정합니다.</p><p><a href="/coverage/">전국 17개 시·도 지역별 서비스 비교</a> · <a href="/region/">일반 행정구역으로 찾기</a></p><p><a class="cta" href="tel:18114294">예약 상담 1811-4294</a></p></section>'+cards+'<section><h2>운행정보 확인 기준</h2><p>혁신도시·혁신지구의 출발 또는 도착이 확인되는 실제 운행정보만 해당 구역의 후기로 연결합니다. 시·군·구 전체 기록은 구역별 실적과 구분합니다. 과거 요금은 현재 예약 견적이 아닙니다.</p></section>';
 return respond(res,200,layout('세종·지방 혁신도시 대리운전·탁송 지역 안내','세종·원주·진주·나주·김천·전주·완주·진천·음성·대구 신서·울산 우정·부산 동삼 혁신도시에서 출발하는 대리운전·자동차탁송 이용 안내입니다. 차량 주차 위치, 기사 접근·복귀, 장거리 예약과 요금조회 방법을 지역별로 구분합니다.',body,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/region/innovation-cities/'));
}
if(pathname==='/region/chungcheong-daeri-taksong'||pathname==='/region/chungcheong-daeri-taksong/'){
 if(pathname.endsWith('taksong')){res.writeHead(301,{location:chungcheongGuides.HUB});return res.end()}
 return respond(res,200,chungcheongGuides.hubPage({layout,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'}));
}
if(pathname==='/region'){res.writeHead(301,{location:'/region/'+u.search});return res.end()}
if(pathname==='/region/'){
 const rawQuery=clean(u.searchParams.get('q')||'');
 // Legacy region search links must obey the same explicit service and course intent.
 const directTopic=rawQuery?keywordExpansion.resolve(rawQuery):null;
 // Preserve exact locality+specialty images in the regional search instead of
 // redirecting 김포화물차탁송 to a generic nationwide type information page.
 const normalizedCompound=compact(keywordExpansion.normalizeCompanyKeyword(rawQuery));
 const compoundExactLocality=Boolean(directTopic&&['daeri','taksong'].includes(directTopic.kind)&&
  directTopic.image&&directTopic.image.startsWith('/keyword-card/')&&
  Array.isArray(directTopic.terms)&&directTopic.terms.some(term=>{
   const suffix=compact(term);
   if(!suffix||!normalizedCompound.endsWith(suffix)||normalizedCompound.length<=suffix.length)return false;
   const candidates=resolvedLiveCardAliases(normalizedCompound.slice(0,-suffix.length));
   return candidates.length===1&&Boolean(exactRegionalKeywordCard(candidates[0],directTopic.kind,rawQuery));
  }));
 // The same verified suffix+locality rule used by exact SVG previews must
 // win over generic thematic redirects, so the typed phrase stays visible.
 const exactIntent=rawQuery?regionalBlogKeywords.parse(rawQuery):null;
 const exactRegions=exactIntent?resolvedLiveCardAliases(exactIntent.region):[];
 const exactLocalKeyword=exactRegions.length===1&&Boolean(exactRegionalKeywordCard(exactRegions[0],exactIntent.kind,rawQuery));
 const nationalDirect=rawQuery?(nationwideExplorer.resolve(rawQuery)||nationwideExplorer.resolvePlaceCategory(normalizedCompound)):null;
 const mountainDirect=rawQuery?mountainTarget(rawQuery):null;
 const directTarget=mountainDirect||(nationalDirect?nationalDirect.url:rawQuery&&!(compoundExactLocality||exactLocalKeyword)?
  (regionalServiceTarget(rawQuery)||(directTopic&&directTopic.url)):null);
 if(directTarget){res.writeHead(302,{location:directTarget.startsWith('/fare/?')?directTarget:encodeURI(directTarget),'cache-control':'no-store'});return res.end()}
 const categoryTarget=rawQuery&&!directTopic&&!exactLocalKeyword
  ?nationwideExplorer.resolvePlaceCategory(normalizedCompound):null;
 if(categoryTarget){res.writeHead(302,{location:categoryTarget.url,'cache-control':'no-store'});return res.end()}
 const requestedService=u.searchParams.get('service');
 // Strip only a trailing service name. A typed keyword like 부산대리운전
 // should expand 부산, while an ambiguous 광주 still requires a choice.
 const normalizedKeyword=keywordExpansion.normalizeCompanyKeyword(rawQuery);
 const blogIntent=regionalBlogKeywords.parse(normalizedKeyword);
 const visualTopic=keywordExpansion.resolve(rawQuery);
 const isSpecialVisual=visualTopic&&visualTopic.image.startsWith('/keyword-card/')&&visualTopic.slug!=='general-daeri'&&visualTopic.slug!=='general-taksong';
 const queryRegion=clean(blogIntent&&!isSpecialVisual?blogIntent.region:normalizedKeyword.replace(/(?:전국)?(?:자동차|차량)?탁송$|대리운전$|대리$/,''));
 const searchPlace=queryRegion||rawQuery;
 const inferredService=/대리운전$|대리$/.test(normalizedKeyword)?'daeri':/(?:자동차|차량)?탁송$/.test(normalizedKeyword)?'taksong':blogIntent?.kind||visualTopic?.kind||null;
 const selectedService=['daeri','taksong'].includes(requestedService)?requestedService:inferredService;
 const directRegion=selectedService?regionalServiceTarget(rawQuery):null;
 if(directRegion){res.writeHead(302,{location:directRegion,'cache-control':'no-store'});return res.end()}
 const key=compact(searchPlace);
 // Prefer matching town/province names before generic landmark associations.
 // '울산' must not be crowded out by other cities' '중구' when 울산혁신도시 is in landmarks.
 const regionMatchRank=r=>{
  const names=[seoRegionBase(r),seoRegionLabel(r),r.full_name,shortPlace(r.name),r.name].map(compact);
  if(names.includes(key))return 0;
  if(names.some(n=>n.startsWith(key)))return 1;
  if(names.some(n=>n.includes(key)))return 2;
  if(regionAncestors(r).some(a=>[compact(a.name),compact(shortPlace(a.name)),compact(seoRegionLabel(a))].includes(key)))return 3;
  return 4;
 };
 const matches=rawQuery?regions.filter(r=>regionMatches(r,searchPlace))
  .sort((a,b)=>regionMatchRank(a)-regionMatchRank(b)||a.full_name.length-b.full_name.length)
  .slice(0,100):regions.filter(r=>r.level==='시도');
 const matchedLandmarks=rawQuery?landmarks.filter(item=>compact(item[0]).includes(compact(searchPlace))).slice(0,20):[];
 const landmarkLinks=matchedLandmarks.length?'<section><h2>관련 역·관광지 안내</h2><ul>'+matchedLandmarks.map(item=>'<li><a href="/place/'+landmarkSlug(item[0])+'/">'+esc(item[0])+' 대리운전·탁송</a></li>').join('')+'</ul></section>':'';
 const exactMatches=rawQuery?matches.filter(r=>compact(seoRegionBase(r))===key||compact(r.full_name)===key||compact(seoRegionLabel(r))===key):[];
 // Keep names shared by multiple provinces separate, e.g. Gwangju metro vs Gyeonggi.
 const homonymMatches=rawQuery?regions.filter(r=>['시도','시','군','구'].includes(r.level)&&compact(shortPlace(r.name))===key):[];
 const exactPreviewSlug=homonymMatches.length===1&&matches.some(r=>r.slug===homonymMatches[0].slug)
  ?homonymMatches[0].slug
  :(homonymMatches.length===0&&exactMatches.length===1?exactMatches[0].slug:null);
 const showAllServices=!selectedService;
 const previewFor=(r,kind)=>{
  const matched=exactRegionalKeywordCard(r,kind,rawQuery);
  const image=matched?.keywordImage||cardPngPath(r.slug,kind),brand=matched?.displayKeyword||(seoRegionLabel(r)+(kind==='taksong'?'탁송':'대리운전'));
  const isJejuTaksong=kind==='taksong'&&r.full_name==='제주특별자치도';
  const phone=isJejuTaksong?'1877-5245':PHONE,phoneHref='tel:'+phone.replace(/-/g,'');
  const open=r.slug===exactPreviewSlug;
  const description=kind==='taksong'
   ?'출발지·도착지의 차량 인수·인계와 기사 복귀를 확인하며 기존 요금은 현재 확정 견적이 아닙니다.'
   :'고객 차량 대리운전의 출발지·도착지·시간과 장거리·골프장·기사 복귀 조건을 확인합니다.';
  return '<details class="dynamic-region-card-preview"'+(open?' open':'')+'><summary style="cursor:pointer;font-weight:800;color:#07539c;min-height:44px;padding:9px 0">'+esc(brand)+' 명함 '+(open?'펼쳐보기':'열어보기')+'</summary>'+
   '<figure style="margin:9px auto;max-width:600px;width:100%;text-align:center"><a href="'+image+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(brand)+' 고화질 명함 확대"><img src="'+image+'" width="1200" height="800" alt="'+esc(brand)+' 맞춤 상담 명함 이미지 · '+phone+'" loading="'+(open?'eager':'lazy')+'" decoding="async" style="display:block;width:100%;max-width:100%;height:auto;border-radius:12px" /></a>'+
   '<figcaption style="line-height:1.6"><strong>'+esc(brand)+'</strong> · '+description+'<p><a href="'+servicePath(r,kind)+'">지역별 '+(kind==='taksong'?'탁송':'대리운전')+' 상세 안내</a> · <a href="'+image+'" target="_blank" rel="noopener noreferrer">큰 이미지로 확대</a> · <a href="'+phoneHref+'">상담 '+phone+'</a></p></figcaption></figure></details>';
 };
 const links='<ul class="dynamic-region-card-directory" style="list-style:none;margin:12px 0;padding:0">'+matches.map(r=>{
  const navigation=showAllServices?'<a href="'+servicePath(r,'daeri')+'">'+esc(r.full_name)+' 대리운전</a> · <a href="'+servicePath(r,'taksong')+'">'+esc(r.full_name)+' 탁송</a>':'<a href="'+servicePath(r,selectedService)+'">'+esc(r.full_name)+' '+(selectedService==='daeri'?'대리운전':'탁송')+'</a>';
  const previews=showAllServices?previewFor(r,'daeri')+previewFor(r,'taksong'):previewFor(r,selectedService);
  return '<li style="border:1px solid #c6d8ec;background:#f8fbff;border-radius:12px;padding:12px;margin:10px 0">'+navigation+'<div class="dynamic-region-card-options" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px">'+previews+'</div></li>';
 }).join('')+'</ul>';
 const sel=selectedService||'all';
 const form='<form method="get" action="/region/" id="region-card-keyword-form" data-card-preview-form style="display:flex;flex-wrap:wrap;align-items:end;gap:10px">'+
  '<label for="q" style="flex:2 1 220px">지역·코스·서비스 키워드<input id="q" name="q" value="'+esc(rawQuery)+'" placeholder="부산렌트카탁송·영산강길종주탁송" style="display:block;width:100%;box-sizing:border-box;padding:12px;font-size:17px"></label>'+
  '<label for="region-card-kind">명함 종류<select id="region-card-kind" name="service" style="display:block;min-height:49px;padding:10px;font-size:16px"><option value=""'+(sel==='all'?' selected':'')+'>대리운전·탁송 모두</option><option value="daeri"'+(sel==='daeri'?' selected':'')+'>대리운전 명함</option><option value="taksong"'+(sel==='taksong'?' selected':'')+'>탁송 명함</option></select></label>'+
  '<button type="submit" style="min-height:49px;padding:11px 18px;border:0;border-radius:8px;background:#14517e;color:#fff;font-weight:800">키워드별 이미지 보기</button></form>';
 const regionOriginalGuide=(fs.readFileSync(path.join(ROOT,'region','index.html'),'utf8').match(/<section id="region-original-ref">[\s\S]*?<\/section>/)||[])[0]||'';
 const regionDirectOriginalLinks=rawQuery?'':staticOriginalSourceSection('region/index.html','verified-naver-region-links-20261102');
 const regionDirectorySchema=JSON.stringify({'@context':'https://schema.org','@type':'CollectionPage',name:'전국 지역별 자동차탁송·대리운전 검색',url:'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/region/',description:'전국 행정구역별 자동차탁송·대리운전 안내와 상담'}).replace(/</g,'\\u003c');
 if(rawQuery||requestedService)res.setHeader('X-Robots-Tag','noindex, follow');
 const countNote=rawQuery?(matches.length===0?(keywordExpansion.resolve(rawQuery)?'코스·서비스 키워드에 맞는 이미지를 아래에 자동 표시합니다.':'일치하는 행정구역이 없습니다. 지역명을 다시 확인하거나 서비스 키워드를 입력해 주세요.'):'검색 일치 최대 100개 지역을 표시합니다. 정확히 일치하는 지역의 명함은 자동으로 열립니다.'):'지역명·산행 코스·자전거길·대리운전·탁송 서비스별 이미지를 자동 펼침으로 확인할 수 있습니다.';
 return respond(res,200,applySeo(layout('전국 대리운전·탁송 지역 검색','전국 '+regions.length+'개 지역 검색', '<script type="application/ld+json">'+regionDirectorySchema+'</script><section aria-label="전국 지역 검색"><p>부산대리운전·부산렌트카탁송·영산강길종주탁송·설악산탁송·골프장대리운전 등 키워드마다 해당 지역·코스·서비스의 이미지를 자동 표시합니다. 이미지를 누르거나 확대 링크로 크게 볼 수 있습니다.</p>'+form+'<div class="region-card-live" data-card-preview-output hidden aria-label="지역별 실시간 명함 미리보기"></div><p>'+countNote+'</p>'+links+'</section>'+regionOriginalGuide+regionDirectOriginalLinks+landmarkLinks,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/region/').replace('</head>','<link rel="stylesheet" href="/assets/region-card-preview.css?v=20261128-locality-guide-v15"></head>').replace('</body>','<script src="/assets/region-card-preview.js?v=20261128-locality-guide-v15" defer></script></body>'),'/region/'));
}
const placeMatch=pathname.match(new RegExp('^/place/(place-[a-f0-9]+)/?$'));if(placeMatch){const item=landmarkBySlug.get(placeMatch[1]);return item?respond(res,200,landmarkPage(item)):respond(res,404,'장소 정보를 찾을 수 없습니다.')}
 // Serve current v7 WebP regional cards while retaining old v5/v6 URLs for compatibility.
 const previewWebpMatch=pathname.match(/^\/card\/(area-[0-9]+)-(daeri|taksong)-brand-v[567]\.webp$/);
 if(previewWebpMatch){
  const [,slug,kind]=previewWebpMatch,r=bySlug.get(slug);
  if(!r)return respond(res,404,'명함을 찾을 수 없습니다');
  return regionalCardWebp(r,kind).then(buf=>{
   const etag='"'+require('node:crypto').createHash('sha256').update(buf).digest('hex').slice(0,24)+'"';
   const headers={'content-type':'image/webp','cache-control':'public, max-age=86400, immutable','etag':etag,'x-content-type-options':'nosniff'};
   if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
   res.writeHead(200,{...headers,'content-length':buf.length});
   return req.method==='HEAD'?res.end():res.end(buf);
  }).catch(()=>respond(res,500,'이미지 생성 오류'));
 }
 const brandCardMatch=pathname.match(/^\/card\/(area-[0-9]+)-(daeri|taksong)-brand(?:-v[234567])?\.(png|svg)$/);
 if(brandCardMatch){const [,slug,kind,format]=brandCardMatch,r=bySlug.get(slug);if(!r)return respond(res,404,'명함을 찾을 수 없습니다.');if(format==='svg')return respond(res,200,cardSvg(seoRegionLabel(r),kind),'image/svg+xml; charset=utf-8');return regionalCardPng(r,kind).then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'))}
 const intentCardMatch=pathname.match(/^\/card\/(area-[0-9]+)-(daeri|taksong)-(fare|long-distance|handover)\.png$/);
 if(intentCardMatch){const [,slug,kind,topic]=intentCardMatch,r=bySlug.get(slug);if(!r||!regionalIntentSlugs.has(slug)||!regionalIntentTypes[kind].includes(topic))return respond(res,404,'명함을 찾을 수 없습니다.');return regionalCardPng(r,kind,topic).then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'))}
 const cardPngMatch=pathname.match(/^\/card\/(area-[0-9]+)(?:-(taksong|daeri)-brand(?:-v[234567])?|-(?:light|art(?:-v2)?|inline(?:-v2)?))?\.png$/);if(cardPngMatch){const r=bySlug.get(cardPngMatch[1]);if(!r)return respond(res,404,'명함을 찾을 수 없습니다');return regionalCardPng(r,cardPngMatch[2]||undefined).then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'))}
const cardMatch=pathname.match(/^\/card\/(area-[0-9]+)\.svg$/);if(cardMatch){const r=bySlug.get(cardMatch[1]);if(!r)return respond(res,404,'명함을 찾을 수 없습니다');res.writeHead(200,{'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=86400','x-content-type-options':'nosniff'});return res.end(cardSvg(r.full_name));}
if(pathname==='/api/public-rides'){
 const rows=load('data/ride-history-upload-202610.json');
 const safe=Array.isArray(rows)?rows.filter(r=>r.status==='종료'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&[r.departure,r.destination,r.fare].every(v=>typeof v==='string'&&v.length>0&&v.length<100)).map(r=>({date:r.date,departure:r.departure,destination:r.destination,fare:r.fare})):[];
 return respond(res,200,JSON.stringify(safe),'application/json; charset=utf-8');
}
// Full official-region index for the interactive /region/index.html fallback.
// The committed data/regions.json is a 255-location pilot and must not silently
// truncate searches in the production dynamic legal-dong hierarchy.
if(pathname==='/api/legal-region-index'){
 res.setHeader('cache-control','public, max-age=3600');
 res.setHeader('x-robots-tag','noindex, nofollow');
 const compactRegions=regions.map(r=>({name:r.name,parent_name:r.parent_name,level:r.level,services:r.services}));
 return respond(res,200,JSON.stringify({regions:compactRegions,source:'official legal-region hierarchy'}),'application/json; charset=utf-8');
}
if(pathname==='/health'){
 res.setHeader('cache-control','no-store, max-age=0, must-revalidate');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,JSON.stringify({ok:true,regions:regions.length,source:'public legal-dong hierarchy',release:'sha256-'+DEPLOY_SHA256.slice(0,16),publishedCases:{count:publishedCaseEntries.length,latestId:publishedCaseEntries[0]?.id||null,latestPublishedAt:publishedCaseEntries[0]?.publishedAt||null},trafficAnalytics:TRAFFIC_ANALYTICS_SHA256,nationalSeoRelease:NATIONAL_SEO_RELEASE,layoutModes:{homepage:compactHomepageEnabled?'compact':'legacy',nationalHubs:process.env.NATIONAL_HUB_LAYOUT_V2==='1'?'compact':'legacy'},regionalEvidence:{revision:REGIONAL_EVIDENCE_REVISION,activeRegionServicePages:regionalEvidenceJourneys.size},localitySearch:{revision:LOCALITY_EXPLORER_REVISION,regionCount:nationwideExplorer.regionCount},regionalGuideAreas:regionalIntentAreas.length,regionalGuides:regionalIntentAreas.length*4,innovationCity:{guideCount:innovationCity100.length,regionServiceGroups:innovationCity100ByRegionKind.size,uniqueRegions:new Set(innovationCity100.map(x=>x.region)).size,guideRevision:require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'data/innovation-city-100.json'))).digest('hex').slice(0,16)},keywordAutomation:{stored:keywordEngine.summary.stored,collected:keywordEngine.summary.collected,updatedAt:keywordEngine.summary.updatedAt},features:{keywordAutoLinking:true,pngBusinessCards:true,cardClickToCall:true,publicRideHistory:true,hideDepartureTime:true}}), 'application/json; charset=utf-8');
}
if(pathname==='/rss.xml'||pathname==='/feed.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 // Newly PUBLISHED cases lead the feed, ordered by the saved publication time.
 // The original ride date is never used as a fake publication timestamp.
 const published=publishedCaseEntries.slice(0,20);
 const archival=[...publicRideById.values()]
  .sort((a,b)=>b.date.localeCompare(a.date)||a.publicId.localeCompare(b.publicId))
  .slice(0,Math.max(0,20-published.length));
 const publishedItems=published.map(x=>{
  const url=base+x.path;
  return '<item><title>'+esc(x.title)+'</title><link>'+esc(url)+'</link>'+
   '<guid isPermaLink="true">'+esc(url)+'</guid><description>'+esc(x.description)+'</description>'+
   '<pubDate>'+new Date(x.publishedAt).toUTCString()+'</pubDate></item>';
 });
 const archiveItems=archival.map(x=>{
  const url=base+rideUrl(x),label=x.service==='taksong'?'자동차탁송':'대리운전';
  const title=x.date+' '+x.departure+' → '+x.destination+' '+label+' 운행완료'+(x.fare?' · 당시 요금 '+x.fare:'');
  const full=ridePage(x).split('<main>')[1]?.split('</main>')[0]||'';
  // Historical ride dates are not publication dates.
  const pubDate=x.publishedAt&&Number.isFinite(Date.parse(x.publishedAt))?'<pubDate>'+new Date(x.publishedAt).toUTCString()+'</pubDate>':'';
  return '<item><title>'+esc(title)+'</title><link>'+esc(url)+'</link><guid isPermaLink="true">'+esc(url)+'</guid><description>'+esc(full)+'</description>'+pubDate+'</item>';
 });
 const rss='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+esc(BRAND+' 실제 완료 운행기록')+'</title><link>'+base+'/reviews/verified/</link><description>'+esc('실제 완료 운행사례 공개 게시일 기준 최신 '+published.length+'건과 기존 운행기록 안내. 실제 운행일과 게시일은 서로 다릅니다.')+'</description><language>ko</language>'+[...publishedItems,...archiveItems].join('')+'</channel></rss>';
 return respond(res,200,rss,'application/rss+xml; charset=utf-8');
}
if(pathname==='/robots.txt'){const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');const txt=['User-agent: *','Allow: /','Sitemap: '+base+'/sitemap-priority.xml','Sitemap: '+base+'/sitemap.xml','Sitemap: '+base+'/sitemap-reviewed-routes.xml','Sitemap: '+base+'/sitemap-published.xml','Sitemap: '+base+'/sitemap-taksong.xml','Sitemap: '+base+'/sitemap-daeri.xml','Sitemap: '+base+'/sitemap-all.xml','Sitemap: '+base+'/sitemap-history.xml',''].join('\n');return respond(res,200,txt,'text/plain; charset=utf-8')}
// Full discoverability inventory for genuine historical completed rides.
// Six bounded shards; preserve all original 2,591 records and never fabricate rides.
// Source-reviewed regional service pages only; no fabricated trip URLs.
// Source-backed saved-case sitemap. A new verified case is included after its
// repository page and publication manifest are saved and the Node app redeploys.
if(pathname==='/sitemap-published.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  publishedCaseEntries.map(x=>'<url><loc>'+esc(base+x.path)+'</loc><lastmod>'+esc(x.publishedAt.slice(0,10))+'</lastmod></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-chungnam-port-guides.xml'){
  // Existing legal region service canonical URLs only: 15 cities/counties,
  // province, and original harbor-side 읍/면/동 service pages. No mass village URLs.
  const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+chungnamPortGuides.canonicalPaths.map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
  return respond(res,200,xml,'application/xml; charset=utf-8');
 }
 if(pathname==='/sitemap-gyeongnam-guides.xml'){
  // Only 38 existing canonical URLs: one province + 18 cities/counties per service.
  // Each municipal page has distinct, human-authored taksong/daeri guidance.
  const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
  const urls=gyeongnamServiceGuides.canonicalPaths;
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
  return respond(res,200,xml,'application/xml; charset=utf-8');
 }
 if(pathname==='/sitemap-reviewed-routes.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const routes=[...new Set(priorityRegionalPages.flatMap(entry=>{
  const region=regionByFullName.get(entry.region);
  return region&&['daeri','taksong'].includes(entry.kind)?[servicePath(region,entry.kind)]:[];
 }))];
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
// Discovery supplement: only regional pages supported by real completed ride records.
// Do not expose templated village pages or create synthetic route URLs.
// Single discovery feed for existing 2,900 curated local service guides.
// It never creates new landing pages, and makes no claim of verified local trips.
if(pathname==='/sitemap-focused-regions.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 // Expose only the 59 individually reviewed location/service guides to
 // crawlers. The other 2,900 search candidates remain accessible to customers
 // through existing routes, but are not proactively submitted as a bulk feed.
 const routes=[...new Set(priorityRegionalPages.map(entry=>{
  const region=regionByFullName.get(entry.region);
  return region&&['daeri','taksong'].includes(entry.kind)?servicePath(region,entry.kind):null;
 }).filter(Boolean))];
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  routes.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-verified-regions.xml'){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 // Extract only named region candidates from the original ride fields,
 // then use the unchanged exact evidence matcher. This preserves the
 // sitemap set and its original locality order with much less cold CPU.
 const verifiedKeys=verifiedBroadRegionServiceKeys(regions,indexableHistoricalRides,matchingHistoryRegion,PROVINCE_ALIASES);
 // Published case URLs and archived rides can support different regional routes.
 const publishedEvidence=publishedCaseEntries.map(ride=>({
  service:ride.service,departure:ride.departure,destination:ride.destination,
  rawDeparture:ride.departure,rawDestination:ride.destination
 }));
 const publishedKeys=verifiedBroadRegionServiceKeys(regions,publishedEvidence,matchingHistoryRegion,PROVINCE_ALIASES);
 for(const key of publishedKeys)verifiedKeys.add(key);
 const supported=regions.filter(r=>['시도','시','군','구'].includes(r.level)).flatMap(r=>
  ['taksong','daeri'].filter(kind=>verifiedKeys.has(kind+'|'+r.full_name))
   .map(kind=>servicePath(r,kind)));
 // Include village hubs ONLY when the same preserved completed-ride
 // evidence gate already admits a village service URL. Their /region/ hub now
 // links directly to that real archived trip and is not marked noindex.
 // No source-empty village directory pages enter this discoverability feed.
 const eligibleVillageKeys=eligibleVillageServiceKeys();
 const verifiedVillageHubs=regions.filter(r=>r.level==='리'&&
  ['daeri','taksong'].some(kind=>eligibleVillageKeys.has(kind+'|'+r.full_name)))
  .map(r=>canonical(r.slug));
 const publishedRoutes=regions.filter(r=>['시도','시','군','구'].includes(r.level)).flatMap(r=>
  ['taksong','daeri'].filter(kind=>publishedKeys.has(kind+'|'+r.full_name)).map(kind=>servicePath(r,kind)));
 const publishedLocalities=[];
 for(const ride of publishedCaseEntries){
  for(const endpoint of [ride.departure,ride.destination]){
   const region=regionByFullName.get(endpoint);
   if(region&&['읍','면','동'].includes(region.level))publishedLocalities.push(servicePath(region,ride.service));
  }
 }
 const urls=[...new Set([...publishedRoutes,...supported,...verifiedVillageHubs,...publishedLocalities])].slice(0,2000);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
const localityMapMatch=pathname.match(/^\/sitemap-localities-(province|city|county|district|eup|myeon|dong|ri)\.xml$/);
if(localityMapMatch){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const urls=localitySitemapUrls(localityMapMatch[1]);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  [...urls].map(route=>'<url><loc>'+esc(new URL(route,base).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-regional-guides.xml'){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 // Do not submit every locality/topic permutation. Keep the pages available,
 // but prioritize guides with reviewed, service-specific local information.
 const reviewedGuideKeys=new Set(priorityRegionalPages
  .filter(entry=>entry.region&&entry.topic&&entry.detail)
  .map(entry=>entry.kind+'|'+entry.region));
 const urls=new Set(regionalIntentAreas.flatMap(region=>
  Object.entries(regionalIntentTypes).flatMap(([kind,topics])=>
   reviewedGuideKeys.has(kind+'|'+region.full_name)
    ?topics.map(topic=>regionalIntentPath(region,kind,topic)):[])));
 for(const [name] of placeCategories)urls.add('/places/'+encodeURIComponent(name)+'/');
 for(const route of keywordEngine.activityUrls)urls.add(route);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  [...urls].map(route=>'<url><loc>'+esc(new URL(route,base).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-coast.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  keywordEngine.coastal.urls.map(p=>'<url><loc>'+esc(new URL(p,base).href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-locality-evidence.xml'){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const routes=Object.keys(sitemapOwnerByPath).filter(route=>sitemapOwnerByPath[route]===pathname);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  routes.map(route=>'<url><loc>'+esc(new URL(route,base).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-history.xml'||pathname==='/sitemap-all.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const rootSitemaps=pathname==='/sitemap-all.xml'
  ?['/sitemap-priority.xml','/sitemap.xml','/sitemap-reviewed-routes.xml','/sitemap-verified-regions.xml','/sitemap-regional-guides.xml','/sitemap-gyeongnam-guides.xml','/sitemap-chungnam-port-guides.xml','/sitemap-published.xml','/sitemap-taksong.xml','/sitemap-daeri.xml','/sitemap-coast.xml',
   // Do not promote thousands of formulaic 읍/면/동/리 locality pages in
   // the public sitemap index. Keep routes and old shard URLs functional;
   // retain province/city/county/district for broad navigation.
   '/sitemap-locality-evidence.xml',
   ...['city','county','district'].map(key=>'/sitemap-localities-'+key+'.xml'),
   ...Array.from({length:Math.ceil(indexableHistoricalRides.length/500)},(_,i)=>'/sitemap-history-'+(i+1)+'.xml')]
  :Array.from({length:Math.ceil(indexableHistoricalRides.length/500)},(_,i)=>'/sitemap-history-'+(i+1)+'.xml');
 const xml='<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+rootSitemaps.map(p=>'<sitemap><loc>'+esc(new URL(base+p).href)+'</loc></sitemap>').join('')+'</sitemapindex>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
const historySitemapMatch=pathname.match(/^\/sitemap-history-([1-9][0-9]*)\.xml$/);
if(historySitemapMatch){
 const segment=Number(historySitemapMatch[1]),total=Math.ceil(indexableHistoricalRides.length/500);
 if(segment>total)return respond(res,404,'존재하지 않는 운행후기 사이트맵입니다.');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const selected=indexableHistoricalRides.slice((segment-1)*500,segment*500).filter(historySearchEligible);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+selected.map(x=>'<url><loc>'+esc(new URL(base+'/reviews/history/'+x.id+'/').href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-priority.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const nationwideProvinceHubs=regions.filter(r=>r.level==='시도').flatMap(r=>[canonical(r.slug),servicePath(r,'taksong'),servicePath(r,'daeri')]);
 // Prioritize real city/county landing pages alongside province hubs; never fabricate routes.
 const priorityLocalities=[
  '인천광역시 강화군', // Actual completed rides and dedicated indexable review-first region page.
  '부산광역시 기장군','부산광역시 해운대구','대구광역시 수성구', // Specific high-intent regional taksong guides, not generic keyword pages.
  '강원특별자치도 태백시','강원특별자치도 정선군','강원특별자치도 영월군',
  '강원특별자치도 속초시','강원특별자치도 강릉시','강원특별자치도 원주시',
  '경상남도 창원시','경상남도 진주시','경상북도 김천시',
  '전라남도 나주시','전북특별자치도 전주시',
  '충청북도 진천군','충청북도 음성군'
 ];
 // Every source-verified priority regional editorial must be discoverable here,
 // including Gimhae and metro districts; never silently exclude a real local page.
 const sourceVerifiedRoutes=priorityRegionalPages.map(entry=>servicePath(regionByFullName.get(entry.region),entry.kind));
 const priorityLocalityRoutes=[...new Set([...priorityLocalities.flatMap(full=>{
  const r=regions.find(x=>x.full_name===full);
  return r?[servicePath(r,'taksong'),servicePath(r,'daeri')]:[];
 }),...sourceVerifiedRoutes])];
 // The priority sitemap must follow the same reviewed source gate as
 // sitemap-regional-guides.xml and the internal guide links. Without this gate,
 // dozens of near-duplicate unreviewed fare/handover pages are still advertised
 // as priority targets even after their main guide-sitemap removal.
 const priorityRegionalGuides=priorityLocalities.flatMap(full=>{
  const region=regionByFullName.get(full);
  return region?Object.entries(regionalIntentTypes).flatMap(([kind,topics])=>
   reviewedIntentLinkKeys.has(kind+'|'+region.full_name)
    ?topics.map(topic=>regionalIntentPath(region,kind,topic)):[]):[];
 });
 const nationwideRecruitmentHubs=regions.filter(r=>r.level==='시도').flatMap(r=>['/recruit/daeri/'+r.slug+'/','/recruit/taksong/'+r.slug+'/']);
 // Prioritize nationwide commercial-intent pages before broad regional inventories.
 // Resolve existing legal regions rather than manufacturing keyword landing URLs.
 const nationwideCommercialPriority=['대구광역시','울산광역시','세종특별자치시'].flatMap(full=>{
  const r=regionByFullName.get(full);
  return r?[servicePath(r,'taksong'),servicePath(r,'daeri')]:[];
 });
 const urls=['/','/taksong/','/daeri/','/service/taksong/','/service/long-distance-taksong/','/recruit/taksong/','/recruit/daeri/',...nationwideCommercialPriority,'/service/card-daeri/','/region/chungcheong-daeri-taksong/','/service/long-distance-daeri/',...serviceTopicBenchmark.entries.filter(x=>x.featured!==false).map(x=>x.targetPath),'/business/','/business/used-car/','/business/rental-car/','/business/export-port/','/business/scrapyard/','/business/auction/','/daeri/tourist-spots/','/coverage/','/reviews/completed-calls-20261114/','/reviews/integrated-20261114/',...nationwideProvinceHubs,...priorityLocalityRoutes,...[...metroLongDistanceFocus.keys()].flatMap(name=>{const r=regionByFullName.get(name);return r?['daeri','taksong'].map(kind=>servicePath(r,kind)).filter(url=>sitemapOwnerByPath[url]==='/sitemap-priority.xml'):[]}),'/taksong/seoul/dongdaemun-gu/jegi-dong/',...priorityRegionalGuides,...nationwideRecruitmentHubs,'/설악산탁송/','/region/busan-daeri-taksong/','/region/daegu-daeri-taksong/','/region/innovation-cities/','/daeri/','/route-taksong/','/설악산탁송/','/지리산탁송/','/special/cycling-trail-transport/','/service/long-distance-taksong/','/service/golf/','/service/corporate/','/service/daily-driver/','/service/taksong/','/business/used-car/','/business/rental-car/','/business/auction/','/business/export-port/','/taksong/types/','/fare/','/fare/routes/','/reviews/history/','/reviews/taksong/','/reviews/ride-record-stories/','/reviews/verified/','/routes/reviewed/','/region/','/find/','/service/corporate/','/service/heavy-truck-taksong/','/service/aerial-work-truck-taksong/','/service/ladder-truck-taksong/','/business/rental-car/','/business/used-car/','/business/export-port/','/business/auction/','/blog/taksong-categories/','/blog/archive/gyeongsang-taksong/','/blog/archive/vehicle-taksong/','/blog/archive/general-daeri/','/blog/','/blog/archive/','/blog/archive/categories/','/blog/guides/','/blog/daeri-regions/',...blogHashtagArticlePaths,...["/blog/daeri-regions/sanjeong-lake/","/blog/daeri-regions/baegun-valley/","/blog/daeri-regions/jangheung-valley/","/blog/daeri-regions/namhansanseong/","/blog/daeri-regions/gapyeong-hyeonri/","/blog/daeri-regions/gapyeong-seorak/","/blog/daeri-regions/ilyeong-valley/","/blog/daeri-regions/bukhansan-valley/","/blog/daeri-regions/buyeo-daeri/","/blog/daeri-regions/daegu-daeri/"],...[...["/blog/guides/seoraksan-handover/","/blog/guides/jirisan-hiking-return/","/blog/guides/bicycle-certification-pickup/","/blog/guides/golf-daily-driver/","/blog/guides/corporate-card-daeri/","/blog/guides/service-center-car-transfer/","/blog/guides/cargo-truck-road-delivery/","/blog/guides/airport-terminal-parking/","/blog/guides/rental-return-accident-car/","/blog/guides/auction-export-car-yard/"]],'/route-taksong/centers/','/travel/food-map/','/taksong/jeju/','/recruit/daeri/','/recruit/taksong/',
  '/blog/seoul-taksong/',...seoulEditorialGroups.map(g=>'/blog/seoul-taksong/'+g.slug+'/'),
  '/special/national-cycling-tour/',
  '/route-taksong/courses/eastcoast/',
  '/route-taksong/courses/geumgang/',
  '/route-taksong/courses/nakdonggang/',
  '/route-taksong/courses/ocheon/',
  '/route-taksong/courses/seomjin/',
  '/route-taksong/courses/yeongsan/',
  '/daeri/gangwon/jeongseon-gun/sabuk-eup/',
  '/daeri/incheon/yeongjong-gu/eulwang-dong/',
  '/daeri/incheon/yeongjong-gu/unseo-dong/',
  '/taksong/gangwon/jeongseon-gun/sabuk-eup/',
  '/taksong/incheon/yeongjong-gu/unseo-dong/',
  '/daeri/gangwon/gangreung-si/jumunjin-eup/',
  '/taksong/gangwon/gangreung-si/jumunjin-eup/',
  '/daeri/incheon/ganghwa-gun/yangdo-myeon/',
  '/daeri/gyeonggi/gapyeong-gun/gapyeong-eup/',
  '/daeri/seoul/gangnam-gu/yeoksam-dong/',
  '/taksong/incheon/ganghwa-gun/yangdo-myeon/',
  '/taksong/gyeonggi/gapyeong-gun/gapyeong-eup/',
  '/taksong/seoul/gangnam-gu/yeoksam-dong/',
  ...blogRideHighlights.map(x=>'/reviews/history/'+(historyCanonicalById[x.id]||x.id)+'/')];
 // Keep priority discovery bounded to nationwide hubs, services and editorial guides; curated regions remain in service sitemaps.
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...new Set(urls)].map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-daeri.xml'||pathname==='/sitemap-taksong.xml'){const service=pathname==='/sitemap-daeri.xml'?'daeri':'taksong';const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');const cached=sitemapCache.get(pathname);if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');// Keep existing 20,562 region URLs usable for route lookup, but prioritize the
 // 17 province hubs and 12 hand-curated driver regions for Naver crawl discovery.
 // Both sitemaps now prioritize useful province hubs and operationally relevant city/district pages.
 // Other valid regional URLs remain available through navigation and search; no data is deleted.
 // Use the same nationwide selection rules for both services; avoid city-only boosts.
 const baseRoutes=['/'+service+'/',...(service==='daeri'?['/service/long-distance-daeri/',...daeriTravelGuides.destinations.map(daeriTravelGuides.pathFor)]:['/service/taksong/','/service/taksong-purpose/','/service/long-distance-taksong/','/service/heavy-truck-taksong/','/service/aerial-work-truck-taksong/','/service/ladder-truck-taksong/','/business/','/business/rental-car/','/business/used-car/','/business/auction/','/business/export-port/','/business/scrapyard/','/설악산탁송/','/지리산탁송/','/route-taksong/','/route-taksong/centers/'])];
 // Always retain the first three verified 50-keyword batches in discovery,
 // before rotating through the remaining curated 2,700 locality targets.
 const primaryRegions=regions.filter(r=>r.level==='시도'||priorityByKey.has(service+'|'+r.full_name));
 const primarySlugs=new Set(primaryRegions.map(r=>r.slug));
 const additionalCurated=regions.filter(r=>!primarySlugs.has(r.slug)&&focus50ByKey.has(service+'|'+r.full_name));
 // Interleave curated districts by all 17 provinces instead of filling the
 // bounded discovery sitemap in registry/keyword insertion order.
 const provinceNames=regions.filter(r=>r.level==='시도').map(r=>r.full_name);
 const provinceBuckets=new Map(provinceNames.map(name=>[name,[]]));
 const otherCurated=[];
 for(const region of additionalCurated){
  const province=provinceNames.find(name=>region.full_name.startsWith(name+' '));
  if(province)provinceBuckets.get(province).push(region);
  else otherCurated.push(region);
 }
 const nationwideCurated=[];
 let more=true;
 while(more){
  more=false;
  for(const bucket of provinceBuckets.values()){
   if(bucket.length){nationwideCurated.push(bucket.shift());more=true}
  }
 }
 // Reserve province hubs, then round-robin all curated regions across 17 provinces.
 // A large focus list in one city must not exhaust the 500-URL sitemap.
 const provinceHubs=primaryRegions.filter(r=>r.level==='시도');
 const candidateRegions=[...new Map([...primaryRegions.filter(r=>r.level!=='시도'),...nationwideCurated,...otherCurated].map(r=>[r.slug,r])).values()];
 const balancedBuckets=new Map(provinceNames.map(name=>[name,[]]));
 const unmatchedRegions=[];
 for(const region of candidateRegions){
  const province=provinceNames.find(name=>region.full_name.startsWith(name+' '));
  if(province)balancedBuckets.get(province).push(region);
  else unmatchedRegions.push(region);
 }
 const balancedRegions=[];
 let hasMore=true;
 while(hasMore){
  hasMore=false;
  for(const bucket of balancedBuckets.values()){
   if(bucket.length){balancedRegions.push(bucket.shift());hasMore=true}
  }
 }
 const uniqueBaseRoutes=[...new Set(baseRoutes)];
 // Reserve all first 150 hand-reviewed SEO focus localities before the
 // bounded round-robin discovery list; otherwise high-volume regional
 // keywords can disappear from the sitemap as the 2,900-target set grows.
 const firstFocusNames=new Set([...naverFocus50,...naverFocusNext50,...naverFocusThird50].filter(x=>x.kind===service).map(x=>x.region));
 const firstFocusRegions=regions.filter(r=>firstFocusNames.has(r.full_name));
 // A URL advertised in a sitemap must not answer with a noindex meta tag.
 // The 2026-11-15 full crawler audit found 67 such URLs; every one was a
 // source-only '리' village, not a reviewed priority landing page.  Keep the
 // actual village pages available for directions and quote lookup, but promote
 // only villages with a real public completion or preserved ride-history
 // evidence; editing a 2,900-keyword guide alone is not ride evidence.
 const sitemapRegionIndexable=r=>{
  if(r.level!=='리'||priorityByKey.has(service+'|'+r.full_name)||hasReviewedVillageServiceGuide(r,service))return true;
  if(regionalServiceEvidence(r,service).length)return true;
  return publicRides.some(ride=>ride.service===service&&tripMatchesRegion(ride,r));
 };
 // Filter before the 500-entry limit: excluded noindex villages must not
 // waste sitemap slots, and the next useful district/municipality stays visible.
 const discoveryRegions=[...new Map([...provinceHubs,...firstFocusRegions,...balancedRegions,...unmatchedRegions]
  .filter(r=>sitemapOwnerByPath[servicePath(r,service)]===pathname)
  .filter(sitemapRegionIndexable).map(r=>[r.slug,r])).values()]
  .slice(0,Math.max(0,500-uniqueBaseRoutes.length));
 // Do not submit generated business-card illustrations for separate image crawling.
 // Keep actual HTML region pages and all on-page images intact.
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+uniqueBaseRoutes.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+discoveryRegions.map(r=>'<url><loc>'+esc(new URL(base+servicePath(r,service)).href)+'</loc></url>').join('')+'</urlset>';sitemapCache.set(pathname,xml);return respond(res,200,xml,'application/xml; charset=utf-8')}
if(pathname==='/sitemap.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 // A new site should first expose helpful national hubs, curated regions and
 // SOURCE-VERIFIED trips, not 20k near-identical directory pages or 500k routes.
 // All historic URLs remain reachable; this is a crawl-discovery change only.
 const provinceRegions=regions.filter(r=>r.level==='시도');
 const focused=[
  // Give every province equal crawl-discovery priority before city-specific guides.
  '/','/coverage/','/region/','/daeri/','/taksong/',
  // Protect factual mountain handover hubs: previously buried beyond the
  // 499-entry cutoff and flagged missing by the production SEO monitor.
  '/설악산탁송/','/지리산탁송/',
  // Keep all hand-reviewed locality pages ahead of the bounded 499-URL cutoff.
  ...priorityRegionalPages.map(entry=>servicePath(regionByFullName.get(entry.region),entry.kind)),
  // Previously exposed canonical Jegi-dong taksong URL; no broad locality-sitemap expansion.
  '/taksong/seoul/dongdaemun-gu/jegi-dong/',
  // Preserve core cycling handover guides before large regional lists and the 499-URL cutoff.
  '/route-taksong/','/route-taksong/centers/','/special/cycling-trail-transport/',
  // Core automobile delivery services take priority in crawl discovery.
  '/service/taksong/','/service/taksong-purpose/','/service/long-distance-taksong/','/service/heavy-truck-taksong/','/service/aerial-work-truck-taksong/','/service/ladder-truck-taksong/',
  '/taksong/types/',
  // Three existing, now individually explained passenger-center pages; no 44 near-identical new URLs.
  ...['현대서비스센터탁송','벤츠서비스센터탁송','볼보서비스센터탁송'].map(vehicleTopicPath),
  '/taksong/jeju/','/reviews/taksong/','/fare/',
  '/business/','/business/used-car/','/business/rental-car/','/business/export-port/','/business/scrapyard/','/business/auction/',
  // Curated high-intent automobile delivery localities, only where official legal-region records exist.
  ...[
   '부산광역시','대구광역시','울산광역시','세종특별자치시',
   '경상남도 창원시','경상남도 진주시','경상북도 김천시',
   '강원특별자치도 원주시','강원특별자치도 속초시','강원특별자치도 강릉시',
   '전라남도 나주시'
  ].map(name=>regionByFullName.get(name)).filter(Boolean).map(r=>servicePath(r,'taksong')),
  ...provinceRegions.flatMap(r=>[canonical(r.slug),servicePath(r,'daeri'),servicePath(r,'taksong')]),
  // These genuine category guides must be listed before the 499-URL limit;
  // the national driver destinations can otherwise exhaust the sitemap first.
  '/places/','/taksong/types/',
  ...placeCategories.map(x=>'/places/'+encodeURIComponent(x[0])+'/'),
  ...['렉카탁송','전기차탁송','블루핸즈탁송'].filter(name=>vehicleTopicMap.has(name)).map(vehicleTopicPath),
  '/region/innovation-cities/',...innovationFocusEntries.map(x=>servicePath(regionByFullName.get(x.region),x.kind)),
  '/blog/guides/',...[...["/blog/guides/seoraksan-handover/","/blog/guides/jirisan-hiking-return/","/blog/guides/bicycle-certification-pickup/","/blog/guides/golf-daily-driver/","/blog/guides/corporate-card-daeri/","/blog/guides/service-center-car-transfer/","/blog/guides/cargo-truck-road-delivery/","/blog/guides/airport-terminal-parking/","/blog/guides/rental-return-accident-car/","/blog/guides/auction-export-car-yard/"]],
  // Province and locality discovery is provided by the balanced registry selection below.
 
  ...daeriTravelGuides.destinations.map(daeriTravelGuides.pathFor),
  '/','/coverage/','/taksongdaeri/','/daeri/','/taksong/','/travel/food-map/','/taksong/jeju/','/fare/','/fare/jeju/',
  '/reviews/','/reviews/completed-calls-20261114/','/reviews/integrated-20261114/','/reviews/history/','/reviews/taksong/','/reviews/ride-record-stories/','/reviews/verified/',...publishedCaseEntries.slice(0,40).map(x=>x.path),'/routes/reviewed/','/blog/','/blog/archive/','/find/',
  // Search value comes from publicly verified completed rides, not mass-generated localities.
  ...publicRides.slice(0,60).map(rideUrl),
  '/route-taksong/','/route-taksong/centers/','/설악산탁송/','/지리산탁송/','/special/cycling-trail-transport/',
   ...blogArchive.groups.map(g=>'/blog/archive/'+g.id+'/'),'/region/',
  '/service/golf/','/service/taksong/','/recruit/daeri/','/recruit/taksong/',
  '/service/daily-driver/','/service/long-distance-taksong/',
  '/service/corporate/','/taksong/types/','/places/','/activities/',
  '/special/24-hour-service/',
  '/business/','/business/rental-car/','/business/used-car/',
  '/business/auction/','/business/scrapyard/','/business/export-port/',
  ...placeCategories.map(x=>'/places/'+encodeURIComponent(x[0])+'/'),
  ...vehicleTopics.map(([name])=>vehicleTopicPath(name)),
  ...priorityRegionalPages.map(p=>servicePath(regionByFullName.get(p.region),p.kind)),
  '/blog/seoul-taksong/',...seoulEditorialGroups.map(g=>'/blog/seoul-taksong/'+g.slug+'/'),
  '/blog/archive/categories/',
  '/blog/daeri-regions/',...blogHashtagArticlePaths,'/blog/taksong-categories/','/region/busan-daeri-taksong/','/region/daegu-daeri-taksong/','/region/incheon-daeri-taksong/',...["/blog/daeri-regions/sanjeong-lake/","/blog/daeri-regions/baegun-valley/","/blog/daeri-regions/jangheung-valley/","/blog/daeri-regions/namhansanseong/","/blog/daeri-regions/gapyeong-hyeonri/","/blog/daeri-regions/gapyeong-seorak/","/blog/daeri-regions/ilyeong-valley/","/blog/daeri-regions/bukhansan-valley/","/blog/daeri-regions/buyeo-daeri/","/blog/daeri-regions/daegu-daeri/"],
  // Additional completed trips are already linked from /reviews/verified/ and route sitemaps.
  ...featuredTaksongRoutes.map(r=>'/taksong/route/'+r.slug+'/'),
  ...featuredDaeriRoutes.map(r=>'/daeri/route/'+r.slug+'/'),
  // Keep a limited selection of reviewed routes in the main sitemap;
  // the dedicated reviewed-routes sitemap retains all source-backed routes.
  ...routeKeywordPages.reviewed.entries.slice(0,50).map(e=>routeKeywordPages.reviewed.routePath(e)),
  ...keywordEngine.activityUrls,
  // Curated guides and verified routes remain ahead of rotating locality entries.
  ...(() => { const names=provinceRegions.map(r=>r.full_name); const buckets=new Map(names.map(n=>[n,[]])); for(const p of naverFocus2900){ const region=regionByFullName.get(p.region); if(!region)continue; const province=names.find(n=>region.full_name===n||region.full_name.startsWith(n+' ')); if(province)buckets.get(province).push(servicePath(region,p.kind)); } const selected=[]; let more=true; while(more&&selected.length<200){ more=false; for(const bucket of buckets.values()){ if(bucket.length){ selected.push(bucket.shift());more=true; if(selected.length>=200)break; } } } return selected; })()
 ];
 // The primary discovery map stays intentionally under 500 URLs; deeper regional
 // and completed-route pages remain reachable in their dedicated sitemaps.
 const urls=[...new Set(focused)].slice(0,499);
 // Never allow new keyword targets to displace reviewed regional guide URLs.
 const sitemapUrls=new Set(urls);
 const missingReviewed=priorityRegionalPages.map(entry=>servicePath(regionByFullName.get(entry.region),entry.kind)).filter(p=>!sitemapUrls.has(p));
 if(missingReviewed.length)throw Error('Reviewed region guides missing from primary sitemap: '+missingReviewed.join(', '));
 for(const hub of ['/설악산탁송/','/지리산탁송/'])if(!sitemapUrls.has(hub))throw Error('Priority mountain hub missing from main sitemap: '+hub);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
const intentMatch=pathname.match(/^\/(daeri|taksong)\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)\/(fare|long-distance|handover)\/?$/);
if(intentMatch){const [,kind,regionPath,topic]=intentMatch,r=byPath.get(regionPath);if(!r||!regionalIntentSlugs.has(r.slug)||!regionalIntentTypes[kind].includes(topic))return respond(res,404,'지역별 이용 안내를 찾을 수 없습니다.');const target=regionalIntentPath(r,kind,topic);if(pathname!==target){res.writeHead(301,{location:target});return res.end()}return respond(res,200,regionalIntentPage(r,kind,topic))}
// Live Supabase regional keyword lookup; database remains authoritative and is not bundled into builds.
if(pathname==='/region-live/'||pathname==='/region-live'){return (async()=>{
 const q=String(u.searchParams.get('q')||'').trim().slice(0,75);
 const form='<form method="get" action="/region-live/"><label>지역·서비스 검색 <input name="q" maxlength="75" value="'+esc(q)+'" placeholder="예: 부산탁송, 역삼동대리" required></label><button type="submit">실시간 조회</button></form>';
 let rows='',notice='지역명과 탁송·대리운전·대리를 입력해 검색하세요.';
 if(q.length>=2){
  try{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4500);
   let data;
   try{const key=q.normalize('NFC');const hit=regionSearchCache.get(key);if(hit&&hit.expires>Date.now()){data=hit.data}else{const api=await fetch('https://xgdijyiotsemfnsuwwoi.supabase.co/functions/v1/region-keyword-search?q='+encodeURIComponent(q),{signal:ctrl.signal});if(!api.ok)throw Error('HTTP '+api.status);data=await api.json();if(regionSearchCache.size>=100)regionSearchCache.delete(regionSearchCache.keys().next().value);regionSearchCache.set(key,{data,expires:Date.now()+60000})}}finally{clearTimeout(timer)}
   rows=(Array.isArray(data.results)?data.results:[]).slice(0,30).map(x=>{const target=canonicalForKeywordRecord(x,regionByFullName,servicePath);return target?'<li><a href="'+esc(target)+'">'+esc(x.keyword)+'</a> <small>'+esc(x.region)+'</small></li>':'';}).join('');
   notice=rows?'Supabase 등록 지역 검색 결과입니다.':'일치하는 등록 지역 검색어가 없습니다.';
  }catch(err){console.error('region-live database lookup',err.message);notice='실시간 지역 검색을 일시적으로 사용할 수 없습니다. 기존 지역 안내를 이용하세요.'}
 }
 const body='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>전국 읍면동리 실시간 탁송·대리운전 검색 | 스마트24</title></head><body><main style="max-width:760px;margin:30px auto;padding:20px;font:17px/1.7 sans-serif"><h1>전국 읍·면·동·리 탁송·대리운전 실시간 검색</h1>'+form+'<p>'+esc(notice)+'</p><ul>'+rows+'</ul><p><a href="/region/">전체 지역 안내</a> · <a href="tel:18114294">상담 1811-4294</a></p><p>실제 기사 배정과 요금은 지역·시간·기사 수급에 따라 확인됩니다.</p></main></body></html>';
 return respond(res,200,body,'text/html; charset=utf-8');
})().catch(err=>{console.error('region-live handler error',err);return respond(res,500,'지역 검색 오류')})}
// The Sejong administrative grouping is not a customer locality. Only its exact standalone paths redirect; all descendant canonicals stay unchanged.
const sejongInternalGroup=pathname.match(/^\/(daeri|taksong)\/sejong\/jikhal\/?$/);
if(sejongInternalGroup){res.writeHead(301,{location:'/'+sejongInternalGroup[1]+'/sejong/'+u.search});return res.end()}
const hierarchicalMatch=pathname.match(/^\/(daeri|taksong)\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)\/?$/);
if(hierarchicalMatch){const r=byPath.get(hierarchicalMatch[2]);if(!r)return respond(res,404,'지역 정보를 찾을 수 없습니다.');const target=servicePath(r,hierarchicalMatch[1]);if(pathname!==target){res.writeHead(301,{location:target+u.search});return res.end()}return regionalPageCache.get(hierarchicalMatch[1]+'|'+r.slug,()=>servicePage(r,hierarchicalMatch[1])).then(html=>{
 // Add the original-source, direction-labelled v2 evidence on two canonical pages only.
 // Existing article title, canonical, fare engine, reviews and regional navigation stay unchanged.
 if(target==='/daeri/sejong/'||target==='/taksong/busan/'){
  try{const evidence=localServiceEvidenceForPath(target);if(evidence&&html.includes('</main>'))html=html.replace('</main>',evidence+'</main>');}
  catch(error){console.error('v2 regional evidence unavailable:',error.message);}
 }
 return respond(res,200,html);
}).catch(err=>{console.error('regional page error',err);respond(res,500,'페이지 생성 오류')})}
const serviceMatch=pathname.match(/^\/service\/(area-[0-9]+)\/(daeri|taksong)\/?$/);if(serviceMatch){const r=bySlug.get(serviceMatch[1]);if(!r)return respond(res,404,'지역 정보를 찾을 수 없습니다.');res.writeHead(301,{location:servicePath(r,serviceMatch[2]).replace(/^\/(daeri|taksong)\/sejong\/jikhal\/$/,'/$1/sejong/')});return res.end()}
const curatedRegionFiles=new Set(['seoul-daeri-taksong','gyeonggi-daeri-taksong','incheon-daeri-taksong','busan-daeri-taksong','daegu-daeri-taksong','gangwon-daeri-taksong','gangneung-taksong','detail']);
const match=pathname.match(/^\/region\/([^/]+)\/?$/);
if(match){
 const r=bySlug.get(match[1]);
 if(r)return respond(res,200,regionPage(r));
 if(match[1]==='detail'){
  const region=String(u.searchParams.get('region')||'').trim(), parent=String(u.searchParams.get('parent')||'').trim();
  if(region){const matches=regions.filter(x=>x.name===region&&(!parent||x.parent_name===parent));
   if(matches.length===1){const kind=u.searchParams.get('kind')==='daeri'?'daeri':'taksong';res.writeHead(302,{location:servicePath(matches[0],kind),'cache-control':'no-store'});return res.end()}}
 }
 if(curatedRegionFiles.has(match[1])){
  try{return respond(res,200,fs.readFileSync(path.join(ROOT,'region',match[1],'index.html')),'text/html; charset=utf-8')}
  catch{return respond(res,404,'지역 안내를 찾을 수 없습니다.')}
 }
 return respond(res,404,'지역 정보를 찾을 수 없습니다.');
}
if(/^\/(?:data(?:\/|$)|server\.js|package(?:-lock)?\.json|HOSTING_SETUP\.md|tests\/|\.github\/|node_modules\/|\.env)/i.test(pathname))return respond(res,403,'접근 불가');
let p=path.resolve(ROOT,'.'+pathname);
if(!p.startsWith(ROOT+path.sep)&&p!==ROOT)return respond(res,403,'접근 불가');
try{
 if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');
 const ext=path.extname(p).toLowerCase();
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon'};
 if(!types[ext])return respond(res,403,'허용되지 않는 형식');
 if(['.html','.json','.xml','.txt'].includes(ext)){
  return fs.readFile(p,(error,data)=>error?respond(res,404,'페이지를 찾을 수 없습니다'):respond(res,200,data,types[ext]));
 }
 // Images, CSS and JavaScript need cache validation and nonblocking streaming.
 // Previously every asset used synchronous readFileSync on the single Node event loop.
 const stat=fs.statSync(p),etag='"'+stat.size.toString(16)+'-'+Math.round(stat.mtimeMs).toString(16)+'"';
 // Conversion tracking must revalidate on each request after a Cloudtype deployment;
 // a stale JS file can silently suppress visits, fare submissions and phone taps.
 const analyticsAsset=pathname==='/assets/traffic-analytics.js';
 const headers={'content-type':types[ext],'cache-control':analyticsAsset?'no-cache, max-age=0, must-revalidate':'public, max-age=3600, must-revalidate','etag':etag,'x-content-type-options':'nosniff'};
 if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
 res.writeHead(200,{...headers,'content-length':stat.size});
 if(req.method==='HEAD')return res.end();
 return fs.createReadStream(p).on('error',()=>res.destroy()).pipe(res);
}catch{return respond(res,404,'페이지를 찾을 수 없습니다')}
}).listen(PORT,'0.0.0.0',function(){console.log('Dynamic website listening on '+this.address().port);});
);
 const inspectionTarget=heavyInspection.test(inspectionQuery)?'/service/heavy-truck-taksong/#heavy-truck-inspection-tuning-20261215':generalInspection.test(inspectionQuery)?'/service/taksong-purpose/#vehicle-inspection-tuning-20261215':null;
 if(inspectionTarget){res.writeHead(302,{location:inspectionTarget,'cache-control':'no-store'});return res.end();}
 const recruitTarget=recruitmentIntent(searchIntent);
 if(recruitTarget){res.writeHead(302,{location:recruitTarget,'cache-control':'no-store'});return res.end();}

 const place=normalized.match(/^(?:전국)?(.+?)(?:대리운전|대리)$/);
 const placeTarget=place&&placeSearchTargets.get(place[1]);
 const truck=normalized.match(/^(?:전국)?(?:화물차)?([0-9]+(?:\.[0-9]+)?톤)(?:화물차)?(윙바디)?(?:차량|자동차)?탁송$/);
 const truckTopic=truck&&truck[1]+(truck[2]||'')+'탁송';
 const truckTarget=truckTopic&&(vehicleTopicMap.has(truckTopic)?vehicleTopicPath(truckTopic):'/service/heavy-truck-taksong/');
 const workVehicleTarget=specialVehicleKeywords.resolve(searchIntent);
 const truckLocalityTarget=nationwideTruckTaksong.resolve(searchIntent);
 const truckOtherTarget=nationwideTruckTaksong.resolveGeneral(searchIntent);
 const busVehicleTarget=regionalCommercialVehicles.resolve(searchIntent);
 const mountain=mountainTarget(searchIntent);
  const touristPlaceTarget=ganghwaLocalIntent.resolve(searchIntent)||chungnamPortGuides.resolve(searchIntent)||chungcheongGuides.resolve(searchIntent)||iksanBusongSeo.resolve(searchIntent)||gangnamYulhyeonSeo.resolve(searchIntent)||gangnamPremiumIntercity.resolveRouteIntent(searchIntent)||gangnamCEO.resolve(searchIntent)||exporterB2BSales.resolve(searchIntent)||sokchoRoutes.resolve(searchIntent)||touristDaeri.resolve(searchIntent);
  // Exact used-car taksong buyer-intent phrases share an established canonical, not a pretend on-site office.
  // No redirects for bare M Park/used-car shopping terms or for unrelated regions and services.
  const usedCarBuyerTarget=({
   '중고차매매단지탁송':'/business/used-car/',
   '가좌엠파크탁송':'/business/used-car/',
   '인천가좌엠파크탁송':'/business/used-car/',
   '가좌동엠파크탁송':'/business/used-car/',
   '인천엠파크탁송':'/business/used-car/',
   '엠파크탁송':'/business/used-car/',
   '엠파크차량탁송':'/business/used-car/',
   '엠파크허브탁송':'/business/used-car/',
   '엠파크타워탁송':'/business/used-car/',
   '엠파크랜드탁송':'/business/used-car/',
   '인천중고차매매단지탁송':'/business/used-car/',
   '전국중고차매매단지탁송':'/business/used-car/',
   '전국매매단지탁송':'/business/used-car/',
   '서울장안평중고차시장탁송':'/business/used-car/',
   '장안평중고차시장탁송':'/business/used-car/',
   '수원도이치오토월드탁송':'/business/used-car/',
   '도이치오토월드탁송':'/business/used-car/',
   '대구엠월드탁송':'/business/used-car/',
   '엠월드탁송':'/business/used-car/',
   '부산kc오토월드탁송':'/business/used-car/',
   'kc오토월드탁송':'/business/used-car/',
   '부산경동오토필드탁송':'/business/used-car/',
   '경동오토필드탁송':'/business/used-car/',
   '창원kc월드카프라자탁송':'/business/used-car/',
   '사천경남매매단지탁송':'/business/used-car/',
   '구미금오자동차매매단지탁송':'/business/used-car/',
   '안동중고자동차유통단지탁송':'/business/used-car/',
   '포항대잠중고매매단지탁송':'/business/used-car/',
   '순천ic매매단지탁송':'/business/used-car/',
   '순천강변매매단지탁송':'/business/used-car/'
  }[normalized])||null;
 // Bidirectional course search resolves only exact, human-reviewed rider intent to existing canonical guides.
 const cyclingBidirectionalTarget=({
  '낙동강자전거길부분종주':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길부분종주탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길분할종주탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강길자전거종주':'/route-taksong/courses/nakdonggang/',
  '낙동강길자전거종주탁송':'/route-taksong/courses/nakdonggang/',
  '백두대간자전거길':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길종주':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거종주':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거종주탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길종주탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길역코스':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길차량회수':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '백두대간자전거길종주탁송요금':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '상주화북추풍령탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '추풍령상주화북탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '상주화북면추풍령면탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '추풍령면상주화북면탁송':'/special/cycling-trail-transport/#baekdu-cycling-priority-20261128',
  '국토종주':'/special/national-cycling-tour/',
  '국토종주탁송':'/special/national-cycling-tour/',
  '국토종주자전거길':'/special/national-cycling-tour/',
  '국토종주자전거길종주탁송':'/special/national-cycling-tour/',
  '국토종주차량회수':'/special/national-cycling-tour/',
  '국토종주자전거길차량회수':'/special/national-cycling-tour/',
  '국토종주부분종주탁송':'/special/national-cycling-tour/',
  '국토종주분할종주탁송':'/special/national-cycling-tour/',
  '국토종주역코스탁송':'/special/national-cycling-tour/',
  '인천부산국토종주탁송':'/special/national-cycling-tour/',
  '부산인천국토종주탁송':'/special/national-cycling-tour/',
  '섬진강자전거길':'/route-taksong/courses/seomjin/',
  '섬진강자전거길종주':'/route-taksong/courses/seomjin/',
  '섬진강자전거길탁송':'/route-taksong/courses/seomjin/',
  '섬진강자전거길종주탁송':'/route-taksong/courses/seomjin/',
  '섬진강자전거길종주탁송요금':'/route-taksong/courses/seomjin/',
  '섬진강자전거길코스':'/route-taksong/courses/seomjin/',
  '섬진강자전거길차량회수':'/route-taksong/courses/seomjin/',
  '영산강자전거길':'/route-taksong/courses/yeongsan/',
  '영산강자전거길종주':'/route-taksong/courses/yeongsan/',
  '영산강자전거길탁송':'/route-taksong/courses/yeongsan/',
  '영산강자전거길종주탁송':'/route-taksong/courses/yeongsan/',
  '영산강자전거길종주탁송요금':'/route-taksong/courses/yeongsan/',
  '영산강자전거길코스':'/route-taksong/courses/yeongsan/',
  '영산강자전거길차량회수':'/route-taksong/courses/yeongsan/',
  '동해안자전거길':'/route-taksong/courses/eastcoast/',
  '동해안자전거길종주':'/route-taksong/courses/eastcoast/',
  '동해안자전거길탁송':'/route-taksong/courses/eastcoast/',
  '동해안자전거길종주탁송':'/route-taksong/courses/eastcoast/',
  '동해안자전거길종주탁송요금':'/route-taksong/courses/eastcoast/',
  '동해안자전거길코스':'/route-taksong/courses/eastcoast/',
  '동해안자전거길차량회수':'/route-taksong/courses/eastcoast/',
  '낙동강자전거길':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길종주':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길종주탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길종주탁송요금':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길코스':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길차량회수':'/route-taksong/courses/nakdonggang/',
  '금강자전거길':'/route-taksong/courses/geumgang/',
  '금강자전거길종주':'/route-taksong/courses/geumgang/',
  '금강자전거길탁송':'/route-taksong/courses/geumgang/',
  '금강자전거길종주탁송':'/route-taksong/courses/geumgang/',
  '금강자전거길종주탁송요금':'/route-taksong/courses/geumgang/',
  '금강자전거길코스':'/route-taksong/courses/geumgang/',
  '금강자전거길차량회수':'/route-taksong/courses/geumgang/',
  '오천자전거길':'/route-taksong/courses/ocheon/',
  '오천자전거길종주':'/route-taksong/courses/ocheon/',
  '오천자전거길탁송':'/route-taksong/courses/ocheon/',
  '오천자전거길종주탁송':'/route-taksong/courses/ocheon/',
  '오천자전거길종주탁송요금':'/route-taksong/courses/ocheon/',
  '오천자전거길코스':'/route-taksong/courses/ocheon/',
  '오천자전거길차량회수':'/route-taksong/courses/ocheon/',
  '전국자전거길종주탁송요금':'/route-taksong/',
  '전국자전거길코스별탁송요금':'/route-taksong/',
  '자전거길종주탁송요금':'/route-taksong/',
  '국토종주자전거길탁송요금':'/special/national-cycling-tour/',
  '동해안자전거길탁송요금':'/route-taksong/courses/eastcoast/',
  '동해안자전거길풀코스탁송요금':'/route-taksong/courses/eastcoast/',
  '경포대통일전망대탁송요금':'/route-taksong/courses/eastcoast/',
  '통일전망대경포대탁송요금':'/route-taksong/courses/eastcoast/',
  '낙동강자전거길탁송요금':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길풀코스탁송요금':'/route-taksong/courses/nakdonggang/',
  '영산강자전거길탁송요금':'/route-taksong/courses/yeongsan/',
  '섬진강자전거길탁송요금':'/route-taksong/courses/seomjin/',
  '백두대간자전거길탁송요금':'/special/cycling-trail-transport/',
  '전국자전거길종주':'/route-taksong/',
  '전국자전거길종주코스':'/route-taksong/',
  '전국자전거길역코스':'/route-taksong/',
  '전국자전거종주코스':'/route-taksong/',
  '국토종주역코스':'/special/national-cycling-tour/',
  '국토종주자전거길역코스':'/special/national-cycling-tour/',
  '국토종주자전거길종주':'/special/national-cycling-tour/',
  '국토종주자전거길탁송':'/special/national-cycling-tour/',
  '인천부산국토종주':'/special/national-cycling-tour/',
  '부산인천국토종주':'/special/national-cycling-tour/',
  '아라서해갑문낙동강하굿둑탁송':'/special/national-cycling-tour/',
  '낙동강하굿둑아라서해갑문탁송':'/special/national-cycling-tour/',
  '전국자전거길종주탁송':'/special/cycling-trail-transport/',
  '전국자전거길역코스탁송':'/special/cycling-trail-transport/',
  '자전거종주차량회수':'/special/cycling-trail-transport/',
  '자전거길역코스탁송':'/special/cycling-trail-transport/',
  '동해안자전거길역코스':'/route-taksong/courses/eastcoast/',
  '동해안자전거길역코스탁송':'/route-taksong/courses/eastcoast/',
  '경포대통일전망대탁송':'/route-taksong/courses/eastcoast/',
  '통일전망대경포대탁송':'/route-taksong/courses/eastcoast/',
  '울진은어다리영덕해맞이공원탁송':'/route-taksong/courses/eastcoast/',
  '영덕해맞이공원울진은어다리탁송':'/route-taksong/courses/eastcoast/',
  '섬진강자전거길역코스':'/route-taksong/courses/seomjin/',
  '섬진강자전거길역코스탁송':'/route-taksong/courses/seomjin/',
  '섬진강생활체육공원배알도탁송':'/route-taksong/courses/seomjin/',
  '배알도생활체육공원탁송':'/route-taksong/courses/seomjin/',
  '영산강자전거길역코스':'/route-taksong/courses/yeongsan/',
  '영산강자전거길역코스탁송':'/route-taksong/courses/yeongsan/',
  '담양댐영산강하굿둑탁송':'/route-taksong/courses/yeongsan/',
  '영산강하굿둑담양댐탁송':'/route-taksong/courses/yeongsan/',
  '오천자전거길역코스':'/route-taksong/courses/ocheon/',
  '오천자전거길역코스탁송':'/route-taksong/courses/ocheon/',
  '행촌교차로합강공원탁송':'/route-taksong/courses/ocheon/',
  '합강공원행촌교차로탁송':'/route-taksong/courses/ocheon/',
  '금강자전거길역코스':'/route-taksong/courses/geumgang/',
  '금강자전거길역코스탁송':'/route-taksong/courses/geumgang/',
  '대청댐금강하굿둑탁송':'/route-taksong/courses/geumgang/',
  '금강하굿둑대청댐탁송':'/route-taksong/courses/geumgang/',
  '낙동강자전거길역코스':'/route-taksong/courses/nakdonggang/',
  '낙동강자전거길역코스탁송':'/route-taksong/courses/nakdonggang/',
  '상주상풍교낙동강하굿둑탁송':'/route-taksong/courses/nakdonggang/',
  '낙동강하굿둑상주상풍교탁송':'/route-taksong/courses/nakdonggang/'
 }[normalized])||null;
 const exactCycle=[
  [/^영산강(?:길)?자전거(?:길)?종주(?:탁송)?(?:요금표|요금|비용|예약)?$/,'/route-taksong/courses/yeongsan/'],
  [/^금강(?:길)?자전거(?:길)?종주(?:탁송)?(?:요금표|요금|비용|예약)?$/,'/route-taksong/courses/geumgang/'],
  [/^섬진강(?:길)?자전거(?:길)?종주(?:탁송)?(?:요금표|요금|비용|예약)?$/,'/route-taksong/courses/seomjin/'],
  [/^낙동강(?:길)?자전거(?:길)?종주?(?:탁송)?$/,'/route-taksong/courses/nakdonggang/'],
  [/^백두대간자전거(?:길)?종주(?:탁송)?$/,'/special/cycling-trail-transport/#baekdudaegan-cycling'],
  [/^국토종주자전거길종주(?:탁송)?$/,'/special/cycling-trail-transport/#national-cycle-tour']
 ].find(([pattern])=>pattern.test(normalized))?.[1];

 const cycle=/((?:자전거|자전)길|자전거종주|국토종주|동해안|섬진강|영산강|낙동강|금강|오천).*(?:종주|탁송|완벽정리|코스|인증센터)|(?:전국)?자전길탁송/.test(normalized);
 const named=keywordExpansion.resolve(searchIntent);
 const specificCycle=named&&['eastcoast','yeongsan','seomjin','geumgang','ocheon','nakdong','cycling','cycling-route','baekdudaegan-cycling'].includes(named.slug);
 // Distinct trekking routes always win over a generic locality match.
 const daytimeExactTarget=({"출퇴근대리운전":"/service/daily-driver/","전국출퇴근대리운전":"/service/daily-driver/","출근대리운전":"/service/daily-driver/","전국출근대리운전":"/service/daily-driver/","퇴근대리운전":"/service/daily-driver/","전국퇴근대리운전":"/service/daily-driver/","출퇴근대리":"/service/daily-driver/","전국출퇴근대리":"/service/daily-driver/","출근대리":"/service/daily-driver/","전국출근대리":"/service/daily-driver/","퇴근대리":"/service/daily-driver/","전국퇴근대리":"/service/daily-driver/","정기출퇴근대리운전":"/service/daily-driver/","전국정기출퇴근대리운전":"/service/daily-driver/","낮대리운전":"/service/daily-driver/","전국낮대리운전":"/service/daily-driver/","낮대리":"/service/daily-driver/","전국낮대리":"/service/daily-driver/","주간대리운전":"/service/daily-driver/","전국주간대리운전":"/service/daily-driver/","주간대리":"/service/daily-driver/","전국주간대리":"/service/daily-driver/","낮시간대리운전":"/service/daily-driver/","전국낮시간대리운전":"/service/daily-driver/","오전대리운전":"/service/daily-driver/","전국오전대리운전":"/service/daily-driver/","오후대리운전":"/service/daily-driver/","전국오후대리운전":"/service/daily-driver/","평일낮대리운전":"/service/daily-driver/","전국평일낮대리운전":"/service/daily-driver/","낮장거리대리운전":"/service/long-distance-daeri/","전국낮장거리대리운전":"/service/long-distance-daeri/","주간장거리대리운전":"/service/long-distance-daeri/","전국주간장거리대리운전":"/service/long-distance-daeri/","출퇴근일일기사":"/service/daily-driver/","전국출퇴근일일기사":"/service/daily-driver/"}[normalized])||null;
 const overnightExactTarget=({"24시대리":"/daeri/","24시간대리":"/daeri/","24시긴대리":"/daeri/","24시긴대리운전":"/daeri/","24시대리운전":"/daeri/","24시간대리운전":"/daeri/","전국24시대리":"/daeri/","전국24시간대리운전":"/daeri/","새벽대리운전":"/daeri/","새벽대리":"/daeri/","심야대리운전":"/daeri/","야간대리운전":"/daeri/","24시탁송":"/special/24-hour-service/","24시간탁송":"/special/24-hour-service/","전국24시탁송":"/special/24-hour-service/","전국24시간탁송":"/special/24-hour-service/","새벽탁송":"/special/24-hour-service/","심야탁송":"/special/24-hour-service/","야간탁송":"/special/24-hour-service/","24시자동차탁송":"/special/24-hour-service/","24시간자동차탁송":"/special/24-hour-service/","새벽자동차탁송":"/special/24-hour-service/","새벽장거리대리운전":"/service/long-distance-daeri/","새벽장거리대리":"/service/long-distance-daeri/","전국새벽장거리대리운전":"/service/long-distance-daeri/","야간장거리대리운전":"/service/long-distance-daeri/","심야장거리대리운전":"/service/long-distance-daeri/","24시장거리대리운전":"/service/long-distance-daeri/","24시간장거리대리운전":"/service/long-distance-daeri/","장거리새벽대리운전":"/service/long-distance-daeri/"}[normalized])||null;
 let target=cyclingBidirectionalTarget||require('./lib/outdoor-course-booking-20261216.cjs').resolve(searchIntent,u.searchParams.get('service'))||exactCycle||mountain||require('./lib/national-24h-booking-20261216.cjs').resolve(searchIntent,u.searchParams.get('service'))||gangwonPrioritySearch.resolve(searchIntent,regionByFullName,servicePath)?.url||gangwonPrioritySearch.paradise(searchIntent,regionByFullName,servicePath)?.url||(gangwonPrioritySearch.generic(searchIntent)?'/'+gangwonPrioritySearch.generic(searchIntent)+'/#paradise-transport-'+gangwonPrioritySearch.generic(searchIntent):null)||gangwonFoodPortDaeri.resolve(searchIntent)?.url||gangwonZoneSeo.resolve(searchIntent)?.url||touristPlaceTarget||usedCarBuyerTarget||serviceCenterTaksong.find(normalized)||coastalLocalityService(normalized,full=>regionByFullName.get(full),servicePath)||placeTarget||workVehicleTarget||truckTarget||truckLocalityTarget||truckOtherTarget||busVehicleTarget||(specificCycle?named.url:cycle?'/special/cycling-trail-transport/':null)||overnightExactTarget||daytimeExactTarget||
  nationwideRegionTarget(searchIntent)||regionalServiceTarget(searchIntent)||resolveRegionalKeywordVariant(searchIntent,nationwideExplorer.resolve)||
  ({
   '대리운전':'/daeri/','전국대리운전':'/daeri/','전국대리':'/daeri/',
   '탁송':'/taksong/','자동차탁송':'/taksong/','차량탁송':'/taksong/','전국탁송':'/taksong/','전국자동차탁송':'/taksong/',
   '대리비':'/fare/?service=daeri','대리비견적':'/fare/?service=daeri',
   '탁송비':'/fare/?service=taksong','탁송견적':'/fare/?service=taksong','탁송비견적':'/fare/?service=taksong',
   '골프대리운전':'/service/golf/','골프장대리운전':'/service/golf/',
   '카드대리운전':'/service/card-daeri/','신용카드대리운전':'/service/card-daeri/','체크카드대리운전':'/service/card-daeri/','법인대리운전':'/service/corporate/','법인카드대리운전':'/service/corporate/',
   '대리운전예약':'/taksongdaeri/','단체대리운전':'/service/corporate/',
   '장거리대리운전':'/service/long-distance-daeri/','전국장거리대리운전':'/service/long-distance-daeri/','시외대리운전':'/service/long-distance-daeri/','전국시외대리운전':'/service/long-distance-daeri/','장거리대리운전예약':'/service/long-distance-daeri/','장거리대리운전요금':'/service/long-distance-daeri/','심야장거리대리운전':'/service/long-distance-daeri/','지방장거리대리운전':'/service/long-distance-daeri/','장거리대리요금':'/service/long-distance-daeri/','장거리탁송':'/service/long-distance-taksong/',
   '일일기사':'/service/daily-driver/'
  }[normalized])||nationwideExplorer.resolveServiceBooking(searchIntent)||(named&&named.url);
 // A specialized regional resolver may already select the same canonical page.
 // Retain that page, but do not let it swallow an exact long-distance or
 // regional booking/quote intent. Distinct mountain, facility, and corridor
 // landing pages retain their established precedence.
 const exactAdministrativeIntent=nationwideExplorer.resolve(searchIntent);
 if(exactAdministrativeIntent&&!exactAdministrativeIntent.combinedBooking&&/^(?:장거리|시외|지역)/.test(exactAdministrativeIntent.term)&&target===exactAdministrativeIntent.canonical){
  target=exactAdministrativeIntent.url;
 }
 if(target){res.writeHead(302,{location:target.startsWith('/fare/?')?target:encodeURI(target),'cache-control':'no-store','vary':'Referer'});return res.end();}
}
if(pathname==='/keyword-search/'||pathname==='/keyword-search'){
 const target=keywordEngine.topicUrl(u.searchParams.get('category'));
 if(target&&!u.searchParams.get('q')){res.writeHead(301,{location:target});return res.end()}
 res.setHeader('X-Robots-Tag','noindex, follow');
 return respond(res,200,keywordEngine.search(u.searchParams.get('q'),u.searchParams.get('page'),u.searchParams.get('category')));
}
const innovationSearchRoute=pathname==='/'||pathname==='/index.html'||pathname==='/region/';
if(innovationSearchRoute&&/^(?:전북|충북)혁신도시(?:대리운전|탁송)$/.test(compact(u.searchParams.get('q')||''))){
 res.writeHead(302,{location:'/region/innovation-cities/','cache-control':'no-store'});return res.end();
}
const innovationQuery=innovationSearchRoute?findInnovationFocus(u.searchParams.get('q')):null;
const innovationKind=u.searchParams.get('service');
if(innovationQuery&&(!innovationKind||innovationKind===innovationQuery.kind)){
 res.writeHead(302,{location:servicePath(regionByFullName.get(innovationQuery.region),innovationQuery.kind),'cache-control':'no-store'});return res.end();
}
if((pathname==='/'||pathname==='/index.html')&&compactHomepageEnabled){const original=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');return respond(res,200,applySeo(require('./lib/homepage-v2.cjs').render({original,publishedCases:publishedCaseEntries,rideFareUrl,priorityLinks:homepageFocusTenLinks(),completedLeads:nationalRideReviewLead('daeri',{reverseQuote:true})+nationalRideReviewLead('taksong',{reverseQuote:true})}),'/'));}
if(pathname==='/'||pathname==='/index.html'){const homepageStat=fs.statSync(path.join(ROOT,'index.html'));const signature=homepageStat.size+':'+homepageStat.mtimeMs;if(!cachedHomepageHtml||cachedHomepageSignature!==signature){cachedHomepageSignature=signature;const home=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const ticker=publicRides.slice(-18).reverse().map(x=>'<a class="trip-flow-card" href="'+rideUrl(x)+'"><span>'+esc(x.date)+'</span><strong>'+esc(x.departure)+' → '+esc(x.destination)+'</strong><span>'+esc(x.fare||'요금 문의')+'</span></a>').join('');const homepage=home.replace('<!-- HOMEPAGE_VERIFIED_DAERI -->',nationalRideReviewLead('daeri')).replace('<!-- HOMEPAGE_VERIFIED_TAKSONG -->',nationalRideReviewLead('taksong')).replace(/href="#ride-history"/g,'href="/reviews/"').replace('<span class="trip-flow-card">확인된 운행 기록을 불러오는 중입니다.</span>',ticker||'<a class="trip-flow-card" href="/reviews/">완료 운행 후기 보기</a>');cachedHomepageHtml=applySeo(homepage.replace('<!-- DYNAMIC_REGION_LINKS -->','<section id="hiking-transport-quicklinks" aria-label="산행 종주 차량탁송 바로가기"><h2>설악산·지리산 종주 차량탁송</h2><p>설악산탁송은 오색·한계령·소공원·백담사 등 산행 출발지와 하산지 사이 차량 이동을 안내합니다. 일반 대리운전과 구분해 산행 코스, 차량 인수·인계, 주차장 위치 및 요금을 확인하세요.</p><p><a class="cta" href="/설악산탁송/">설악산탁송 코스·요금 자세히 보기</a> <a href="/지리산탁송/">지리산 종주탁송 안내</a></p></section>'+serviceTopicDiscoveryLinks()+nationwideLinks()+homepagePriorityLinks()+homepageReviewedRegionalGuides()+'<section><h2>전국 기사 모집</h2><p><a href="/recruit/taksong/">전국 탁송기사 모집</a> · <a href="/recruit/daeri/">전국 대리운전기사 모집</a></p></section><section><h2>장소·활동으로 찾기</h2><p><a href="/activities/">맛집·여행지·산행·자전거·행사 후 귀가와 차량 이동 안내</a> · <a href="/daeri/tourist-spots/">전국 유명 관광지·전통시장 대리운전·대리 검색</a></p></section>'),'/');}return respond(res,200,cachedHomepageHtml)}
// Redirect regional search clicks to a single service-specific, image-first landing page.
if(pathname==='/go/region-service/'||pathname==='/go/region-service'){
 // Preserve an explicit user-entered search term when a shortcut uses ?q= rather than region/kind.
 // The /region/ resolver handles ambiguity and service intent; never guess a same-name locality here.
 if(u.searchParams.has('q')&&!u.searchParams.has('region')){
  const q=String(u.searchParams.get('q')||'').trim().slice(0,120);
  const dest='/region/'+(q?'?q='+encodeURIComponent(q):'');
  res.writeHead(302,{location:dest,'cache-control':'no-store'});return res.end();
 }
 const region=String(u.searchParams.get('region')||'').trim(),parent=String(u.searchParams.get('parent')||'').trim();
 const kind=u.searchParams.get('kind');
 if(!['daeri','taksong'].includes(kind)){res.writeHead(302,{location:'/region/'});return res.end()}
 const candidates=regions.filter(x=>x.name===region&&(!parent||x.parent_name===parent));
 if(candidates.length!==1||!(candidates[0].services||[]).includes(kind)){res.writeHead(302,{location:'/region/'});return res.end()}
 // Serve the validated image-first region landing rather than redirecting away
 // from the regional card and service-specific customer journey.
 // The landing page is intentionally noindex; the unique service URL remains
 // the canonical, indexable destination linked from the landing.
 res.setHeader('cache-control','no-store, max-age=0, must-revalidate');
 res.setHeader('x-robots-tag','noindex, follow');
 return respond(res,200,fs.readFileSync(path.join(ROOT,'go/region-service/index.html'),'utf8'));
}
const keywordMatch=pathname.match(/^\/keywords\/(taksong|daeri)\/?$/);if(keywordMatch){res.setHeader('X-Robots-Tag','noindex, follow');return respond(res,200,regionKeywordDirectory(keywordMatch[1],u.searchParams.get('page')))}
if(pathname==='/route-search/'||pathname==='/route-search'){res.setHeader('X-Robots-Tag','noindex, follow');const from=String(u.searchParams.get('from')||''),to=String(u.searchParams.get('to')||''),kind=u.searchParams.get('service')==='daeri'?'daeri':'taksong';return respond(res,200,routeKeywordSearchPage(from,to,kind,u.searchParams.get('page')))}
if(pathname==='/places/'||pathname==='/places')return respond(res,200,placeCategoryHub());
const placeCategoryMatch=pathname.match(/^\/places\/([^/]+)\/?$/);
if(placeCategoryMatch){const category=placeCategories.find(x=>x[0]===placeCategoryMatch[1]);return category?respond(res,200,placeCategoryPage(category)):respond(res,404,'장소 분류를 찾을 수 없습니다.')}
const featuredRouteMatch=pathname.match(/^\/taksong\/route\/([a-z-]+)\/?$/);if(featuredRouteMatch){const route=featuredTaksongRoutes.find(x=>x.slug===featuredRouteMatch[1]);return route?respond(res,200,featuredTaksongRoutePage(route)):respond(res,404,'해당 구간을 찾을 수 없습니다.')}
if(pathname==='/taksong'){res.writeHead(301,{location:'/taksong/'+u.search});return res.end()}
if(pathname==='/coverage/')return respond(res,200,nationwideCoveragePage());
if(pathname==='/taksong/')return respond(res,200,cachedNationalServiceHubHtml.get('taksong'));
if(pathname==='/taksong/types/'||pathname==='/taksong/types')return respond(res,200,vehicleTopicsHub());
const vehicleMatch=pathname.match(/^\/taksong\/type\/([a-f0-9]+)\/?$/);if(vehicleMatch){const topic=[...vehicleTopicMap.values()].find(x=>x.slug===vehicleMatch[1]);return topic?respond(res,200,vehicleTopicPage(topic)):respond(res,404,'차종별 탁송 정보를 찾을 수 없습니다.')}
const daeriRouteMatch=pathname.match(/^\/daeri\/route\/([a-z-]+)\/?$/);if(daeriRouteMatch){const route=featuredDaeriRoutes.find(x=>x.slug===daeriRouteMatch[1]);return route?respond(res,200,featuredDaeriRoutePage(route)):respond(res,404,'해당 대리운전 구간을 찾을 수 없습니다.')}
if(pathname==='/travel/food-map'){res.writeHead(301,{location:'/travel/food-map/'+u.search});return res.end()}
if(pathname==='/travel/food-map/')return respond(res,200,foodTravelMap.page({layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr',regions,servicePath}));
const foodDistrictMatch=pathname.match(/^\/daeri\/food-district\/(busan|daegu|ulsan|changwon|daejeon)\/$/);
if(foodDistrictMatch){
 const html=require('./lib/food-district-discovery').page(foodDistrictMatch[1],{layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'});
 return respond(res,html?200:404,html||'해당 지역 정보를 찾을 수 없습니다.');
}

if(pathname==='/daeri/gangnam-food-guide/'){
 const host='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const title='강남역·역삼·신사 음식점 안내와 대리운전 귀가 준비 | 스마트24';
 const desc='강남역·역삼동·신사동의 공개 음식점 상호와 주요 메뉴, 차량 주차 위치·귀가 준비를 함께 안내합니다. 음식점과 제휴하거나 해당 식당에서 운행을 완료했다는 의미는 아닙니다.';
 const places=[
  {name:'양산도 역삼점',area:'역삼동 논현로85길',food:'장어덮밥·히츠마부시'},
  {name:'을지다락 강남역',area:'강남대로96길',food:'오므라이스·파스타'},
  {name:'꾸아 강남역CGV점',area:'강남대로102길',food:'쌀국수·베트남 음식'},
  {name:'신사 모소리',area:'신사동 도산대로1길',food:'돼지고기 구이'},
  {name:'순남시래기 역삼점',area:'테헤란로34길',food:'시래기국·한식'},
  {name:'짬뽕지존 역삼점',area:'테헤란로10길',food:'짬뽕·중식'}
 ];
 const rows=places.map(p=>'<li><strong>'+esc(p.name)+'</strong> — '+esc(p.area)+' / '+esc(p.food)+'. 방문 전 영업·주차 정보는 지도에서 다시 확인하세요.</li>').join('');
 const body='<article><h1>강남역·역삼동·신사동 음식점과 귀가 대리운전 안내</h1><p>음식점 위치와 음식 종류를 찾는 분을 위한 지역 정보입니다. 아래 상호는 공개된 매장 목록을 참고한 것이며 당사 제휴 매장, 추천 순위, 실제 출발 운행 후기 또는 주차 가능 보증이 아닙니다.</p><h2>강남역·역삼동·신사동 음식점과 대표 음식</h2><ul>'+rows+'</ul><p>상호·메뉴·영업 상태는 변동될 수 있습니다. 상호 검색 후 공식 매장 안내와 지도 서비스를 확인하세요.</p><h2>식사 후 대리운전 부를 때 확인할 사항</h2><ol><li>식당 이름 대신 실제 자동차가 있는 주차장 주소와 출구를 확인합니다.</li><li>강남역·역삼역·신사역 주변은 길 건너편이나 지하주차장 출차 동선이 다를 수 있어 구체적 만남 장소를 전달합니다.</li><li>목적지·출발 희망 시각·경유지·차종을 알려주고 요금과 배차 가능 여부를 상담합니다.</li><li>음주했다면 직접 운전하지 않고 대리운전이나 대중교통을 이용하세요.</li></ol><h2>음식점 상권별 지역 안내</h2><p><a href="/daeri/seoul/gangnam-gu/">강남구 대리운전</a> · <a href="/daeri/">전국 대리운전</a> · <a href="/travel/food-map/">전국 음식·관광지 안내</a> · <a href="/recruit/daeri/">대리운전기사 지원 안내</a></p><p><a href="tel:18114294">차량 위치 확인·대리운전 상담 1811-4294</a></p><p><small>공개 음식점 정보 확인 기준: 2026년 11월. 당사의 음식점 방문 경험이나 제휴·특정 식당 고객 운행 기록은 주장하지 않습니다.</small></p></article>';
 return respond(res,200,layout(title,desc,body,host+'/daeri/gangnam-food-guide/'));
}

const driverTravelMatch=pathname.match(/^\/daeri\/travel\/([a-z-]+)\/?$/);
if(driverTravelMatch){const canonical='/daeri/travel/'+driverTravelMatch[1]+'/';if(pathname!==canonical){res.writeHead(301,{location:canonical});return res.end()};const article=daeriTravelGuides.page(driverTravelMatch[1],{layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'});return respond(res,article?200:404,article||'대리운전 지역 여행 안내를 찾을 수 없습니다.')}
if(pathname==='/daeri/tourist-spots'){res.writeHead(301,{location:'/daeri/tourist-spots/'+u.search});return res.end()}
if(pathname==='/daeri/tourist-spots/'){
 const query=u.searchParams.get('q')||'';
 if(query)res.setHeader('X-Robots-Tag','noindex,follow');
 return respond(res,200,touristDaeri.page(query));
}
if(pathname==='/daeri'){res.writeHead(301,{location:'/daeri/'+u.search});return res.end()}
if(pathname==='/daeri/')return respond(res,200,cachedNationalServiceHubHtml.get('daeri'));
if(pathname==='/route-taksong/centers/'||pathname==='/route-taksong/centers')return respond(res,200,require('./lib/cycling-centers').page(u.searchParams,{layout,esc,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'}));
// Lightweight nationwide locality autocomplete for the first mobile screen.
// Exact legal names and links only; no user-level visit data or false dispatch claims.
// Public exact-match lookup for the noindex regional handoff page.
// /data/ is intentionally blocked; never expose the full regional source file.
if(pathname==='/api/public-region-lookup'){
 const name=(u.searchParams.get('region')||'').trim();
 const parent=(u.searchParams.get('parent')||'').trim();
 const kind=u.searchParams.get('kind');
 res.setHeader('cache-control','no-store');
 res.setHeader('x-robots-tag','noindex, nofollow');
 if(!name||name.length>60||parent.length>60||!['daeri','taksong'].includes(kind))
  return respond(res,400,JSON.stringify({matches:[]}), 'application/json; charset=utf-8');
 try{
  // Use the same 20,562 legal administrative localities as all active regional routes.
  // The legacy data/regions.json is only a partial historical seed and returns false
  // negatives for real cities on the public booking handoff.
  const matches=regions.filter(x=>x.name===name&&(!parent||x.parent_name===parent)&&(x.services||[]).includes(kind))
   .map(x=>({name:x.name,parent_name:x.parent_name,level:x.level,services:x.services}));
  return respond(res,200,JSON.stringify({matches}), 'application/json; charset=utf-8');
 }catch(_){return respond(res,503,JSON.stringify({matches:[]}), 'application/json; charset=utf-8')}
}
if(pathname==='/api/locality-suggest'){
 const query=clean(u.searchParams.get('q')||'');
 const requested=u.searchParams.get('service');
 const exact=resolveRegionalCardKeyword(query);
 const kind=exact?.kind||(requested==='daeri'?'daeri':'taksong');
 const items=exact?[{
  name:exact.region.name,full_name:exact.region.full_name,
  service_url:servicePath(exact.region,kind),
  quote_url:nationwideExplorer.estimateUrl(exact.region,kind)
 }]:nationwideExplorer.suggestions(query,{kind,limit:8});
 res.setHeader('cache-control','private, no-store, max-age=0');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,JSON.stringify({query,service:kind,items,notice:'실제 등록된 행정구역만 표시합니다. 지역 지점·즉시 배차나 요금 확정이 아닙니다.'}),'application/json; charset=utf-8');
}
if(pathname==='/api/region-card-preview'){
 const query=clean(u.searchParams.get('q')||'');
 let pairChoices=null;
 const pairTarget=directionalServiceTarget(query,resolveDirectionalAliases,u.searchParams.get('service')==='daeri'?'daeri':'taksong',x=>pairChoices=x,nationwideExplorer.resolve);
 if(pairTarget||pairChoices?.candidates.length){
  const params=pairTarget?new URL(pairTarget,'https://jeongukdaeri.kr').searchParams:null;
  const kind=params?.get('service')||pairChoices.kind,requested=u.searchParams.get('service');
  const allowed=!requested||!['daeri','taksong'].includes(requested)||requested===kind;
  const from=params?.get('from'),to=params?.get('to');
  const a=from&&regionByFullName.get(from),b=to&&regionByFullName.get(to);
  const image='/keyword-card/directional-route.svg?q='+encodeURIComponent(query);
  const matched=allowed&&a&&b;
  const candidates=allowed&&!matched?(pairChoices?.candidates||[]):[];
  const cards=matched?[{kind,label:query,displayKeyword:query,regionName:from+' → '+to,from,to,image,previewImage:image,keywordImage:image,url:routeKeywordPages.path(a,b,kind),phone:PHONE,description:'출발지와 도착지가 확인된 구간 예약 안내입니다. 실제 완료 기록과 현재 견적은 구분합니다.'}]:[];
  res.setHeader('cache-control','private, no-store, max-age=0');res.setHeader('x-robots-tag','noindex, nofollow');
  return respond(res,200,JSON.stringify({status:matched?'matched':candidates.length?'ambiguous':'not_found',query,service:kind,region:matched?from+' → '+to:null,cards,candidates,source:'등록 행정구역의 출발·도착 구간 안내이며 실제 배차 확정은 아닙니다.'}),'application/json; charset=utf-8');
 }

 const paradiseKind=gangwonPrioritySearch.generic(query);
 if(paradiseKind){
  const requested=u.searchParams.get('service');
  const candidates=(!requested||requested===paradiseKind)?gangwonPrioritySearch.sites.map(site=>{const r=regionByFullName.get(site[0]);return r?{name:site[1]+' · '+r.full_name,query:site[3][0]+(paradiseKind==='daeri'?'대리운전':'탁송'),slug:r.slug}:null;}).filter(Boolean):[];
  res.setHeader('x-robots-tag','noindex, nofollow');
  return respond(res,200,JSON.stringify({status:candidates.length?'ambiguous':'not_found',query,locality:query,service:paradiseKind,region:null,cards:[],candidates,source:'실제 차량이 있는 파라다이스 지역을 선택해 주세요.'}),'application/json; charset=utf-8');
 }
 const national=resolveRegionalCardKeyword(query);
 if(national){
  const requested=u.searchParams.get('service'),kind=national.kind;
  if(requested&&['daeri','taksong'].includes(requested)&&requested!==kind){
   res.setHeader('x-robots-tag','noindex,nofollow');
   return respond(res,200,JSON.stringify({status:'not_found',query,locality:query,service:requested,region:null,cards:[],candidates:[],source:'선택한 서비스와 검색어가 일치하지 않습니다.'}),'application/json; charset=utf-8');
  }
  const contact=kind==='taksong'&&national.region.full_name==='제주특별자치도'?'1877-5245':PHONE;
  // Preserve existing purpose-specific artwork when the expanded legal alias
  // resolves a category that previously used the themed preview fallback.
  const categoryTopic=national.category?keywordExpansion.resolve(query):null;
  const categoryCard=categoryTopic&&categoryTopic.kind===kind&&categoryTopic.image.startsWith('/keyword-card/')&&categoryTopic.terms.some(term=>compact(query).endsWith(compact(term)))
   ?keywordExpansion.preview(categoryTopic,{slug:national.region.slug,label:seoRegionLabel(national.region),url:servicePath(national.region,kind),phone:contact}):null;
  const image=categoryCard?.image||nationwideExplorer.imageUrl(query,kind);
  const data={status:'matched',query,locality:national.region.full_name,service:kind,
   region:national.region.full_name,cards:[{kind,label:query,image,previewImage:image,regionName:national.region.full_name,
    ...(categoryCard?{keywordImage:nationwideExplorer.imageUrl(query,kind)}:{}),
    // A regional card always opens its representative guide, not a transient
    // quote URL or fragment. Keep the prefilled quote as a separate action.
    url:national.canonical||national.url,quote_url:nationwideExplorer.estimateUrl(national.region,kind),phone:contact,displayKeyword:query,
    description:national.category?'지역 서비스 안내용 명함입니다. 특정 시설의 소재나 제휴 여부는 별도로 확인해 주세요.':'등록된 행정구역과 검색어가 일치하는 안내용 이미지입니다. 지역 지점·상주기사·실제 운행완료를 의미하지 않으며 예상요금과 배차는 상담 후 확인합니다.'}],
   candidates:[],source:'전국 17개 시·도 행정구역 데이터와 일치하는 검색어입니다. 요금·배차는 상담 후 확정합니다.'};
  res.setHeader('x-robots-tag','noindex,nofollow');
  return respond(res,200,JSON.stringify(data),'application/json; charset=utf-8');
 }
 const combinedChoices=nationwideExplorer.combinedBookingChoices(query);
 if(combinedChoices){
  const requested=u.searchParams.get('service');
  const candidates=requested&&['daeri','taksong'].includes(requested)&&requested!==combinedChoices.kind?[]:combinedChoices.candidates;
  res.setHeader('cache-control','private, no-store, max-age=0');res.setHeader('x-robots-tag','noindex, nofollow');
  return respond(res,200,JSON.stringify({status:candidates.length?'ambiguous':'not_found',query,locality:query,service:combinedChoices.kind,region:null,cards:[],candidates,source:'동일한 이름의 지역 중 실제 출발지를 선택하면 예약 목적이 유지됩니다.'}),'application/json; charset=utf-8');
 }
 const curated=focusKeywordByPhrase.get(compact(query));
 const normalizedKeyword=curated?curated.region+(curated.kind==='taksong'?'탁송':'대리운전'):keywordExpansion.normalizeCompanyKeyword(query);
 const requested=u.searchParams.get('service');
 const blogIntent=regionalBlogKeywords.parse(normalizedKeyword);
 const visualTopic=keywordExpansion.resolve(query);
 const isSpecialVisual=visualTopic&&visualTopic.image.startsWith('/keyword-card/')&&visualTopic.slug!=='general-daeri'&&visualTopic.slug!=='general-taksong';
 const inferred=/대리운전$|대리$/.test(normalizedKeyword)?'daeri':/(?:자동차|차량)?탁송$/.test(normalizedKeyword)?'taksong':blogIntent?.kind||visualTopic?.kind||null;
 const kind=inferred||(['daeri','taksong'].includes(requested)?requested:null);
 const locality=clean(blogIntent&&!isSpecialVisual?blogIntent.region:normalizedKeyword.replace(/(?:전국)?(?:자동차|차량)?탁송$|대리운전$|대리$/,''));
 const key=compact(locality||query);
 // A full official place name must take precedence over colliding shorthand (e.g. 경기도 vs 경기+도리).
 const exact=key.length>=2?resolvedLiveCardAliases(key):[];
 let status='not_found',region=null,candidates=[];
 if(exact.length===1){status='matched';region=exact[0]}
 else if(exact.length>1){status='ambiguous';candidates=exact.slice(0,10)}
 else if(key.length>=2){
  candidates=regions.filter(r=>compact(seoRegionBase(r)).startsWith(key)||compact(r.full_name).startsWith(key)).slice(0,8);
  status=candidates.length?'suggestions':'not_found';
 }
 const topic=region?null:keywordExpansion.resolve(query);
 // e.g. 부산렌트카탁송, 서울강남골프장대리운전: dynamically include BOTH the
 // verified legal region AND exact service keyword, never a random same-name city.
 let themedRegion=null,themeSuffix='',themedAmbiguous=false;
 if(topic&&topic.image.startsWith('/keyword-card/')&&exact.length===0){
  const whole=normalizedKeyword;
  themeSuffix=topic.terms.map(compact).sort((a,b)=>b.length-a.length).find(t=>whole.endsWith(t))||'';
  const regionPrefix=themeSuffix?whole.slice(0,-themeSuffix.length):'';
  const options=regionPrefix.length>=2?resolvedLiveCardAliases(regionPrefix):[];
  if(options.length===1)themedRegion=options[0];
  else if(options.length>1){themedAmbiguous=true;status='ambiguous';candidates=options.slice(0,10)}
 }
 if(topic&&exact.length===0&&!themedAmbiguous){status='matched';candidates=[]}
 const themedInfo=themedRegion?{
  slug:themedRegion.slug,label:seoRegionLabel(themedRegion),
  url:servicePath(themedRegion,topic.kind),
  phone:topic.kind==='taksong'&&themedRegion.full_name==='제주특별자치도'?'1877-5245':PHONE
 }:null;
 const cards=region?(kind?[liveCardPublicData(region,kind)]:[liveCardPublicData(region,'daeri'),liveCardPublicData(region,'taksong')]):
  (topic&&!themedAmbiguous&&(!kind||kind===topic.kind)?[keywordExpansion.preview(topic,themedInfo)]:[]);
 for(const card of cards){
  if(topic&&!region&&!themedRegion){
   if(['daeri-cost-quote','taksong-cost-quote'].includes(topic.slug))card.displayKeyword=query+' · 예상 참고요금 조회';
   else if(topic.slug==='long-daeri'||topic.slug==='long-taksong')card.displayKeyword=query+' · 요금조회·예약 안내';
   else if(!/탁송$/.test(compact(query)))card.displayKeyword=query+' · 코스·차량회수 안내';
  }
  if(region||themedRegion)card.regionName=(region||themedRegion).full_name;
  const exact=exactRegionalKeywordCard(region||themedRegion,card.kind,query);
  if(exact)Object.assign(card,exact);
 }
 const destination=region?.full_name||themedRegion?.full_name||(topic?topic.label:null);
 if(topic&&kind&&kind!==topic.kind){status='not_found';candidates=[]}
 const data={status,query,locality:locality||query,service:kind,region:destination,
  cards,candidates:candidates.map(r=>({name:r.full_name,query:r.full_name+(themedAmbiguous?themeSuffix:(kind==='daeri'?'대리운전':kind==='taksong'?'탁송':'')),slug:r.slug})),
  source:'지역별 서비스 소개 이미지이며 실제 배차·운행완료를 의미하지 않습니다.'};
 res.setHeader('cache-control','private, no-store, max-age=0');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,JSON.stringify(data),'application/json; charset=utf-8');
}
if(pathname==='/region/innovation-cities'){
 res.writeHead(301,{location:'/region/innovation-cities/'});return res.end();
}
if(pathname==='/region/innovation-cities/'){
 const cards=innovationFocusAreas.map(area=>{
  const r=regionByFullName.get(area.region),guide=innovationAreas[area.region];
  const hints=[...new Set(['daeri','taksong'].flatMap(kind=>
   (innovationCity100ByRegionKind.get(area.region+'|'+kind)||[]).slice(0,3).map(x=>x.locality)))].slice(0,3);
  const sources=priorityOriginalSourceMarkup(area.region,'taksong',true)+priorityOriginalSourceMarkup(area.region,'daeri',true);
  // Show only cases that already have source-controlled, public, canonical
  // verified pages. Region matching uses the same geographically guarded
  // resolver as regional SEO pages: a city match is not proof of a trip inside
  // a specific innovation district.
  const cityRides=publishedCaseEntries.filter(ride=>
   ride&&['taksong','daeri'].includes(ride.service)&&tripMatchesRegion(ride,r)).slice(0,8);
  const completedCityRides=cityRides.length
   ?'<div class="innovation-city-confirmed-scope"><h3>'+esc(area.region)+' 출발·도착 확인 운행기록</h3>'+
    '<p>아래는 실제 공개된 완료 기록 중 이 시·군 또는 세종시가 출발지·도착지에 포함된 사례입니다. 해당 혁신도시 건물·구역에서 완료된 운행으로 확인된 것은 아니며, 과거 요금은 현재 견적이 아닙니다.</p>'+
    '<ul>'+cityRides.map(ride=>'<li><a href="'+esc(ride.path)+'">'+
      esc(ride.departure+' → '+ride.destination)+'</a> · '+esc(ride.rideDate)+
      ' · 당시 기록요금 '+esc(ride.fare)+'</li>').join('')+'</ul></div>'
   :'';
  return '<section><h2>'+esc(area.pickup)+'</h2><p>'+esc(guide[1])+'</p>'+
   (hints.length?'<p><strong>출발 장소별 확인:</strong> '+hints.map(esc).join(' · ')+'</p>':'')+
   '<p>'+['daeri','taksong'].map(kind=>'<a href="'+servicePath(r,kind)+'">'+esc(innovationSearchFocus(area.region,kind).keyword)+'</a>').join(' · ')+'</p>'+
   completedCityRides+sources+'</section>';
 }).join('');
 const body='<section><h1>세종·지방 혁신도시 대리운전·탁송</h1><p>전주·완주, 진천·음성처럼 여러 시·군에 걸친 혁신도시는 실제 차량이 있는 행정구역을 선택해 주세요. 아래는 세종과 혁신도시·혁신지구가 있는 12개 행정구역의 안내입니다.</p><p>대리운전은 고객 동승·출발 시각·목적지·경유 여부를, 탁송은 차종·차량 상태·열쇠 인수인·도착지 수령인을 확인합니다. 요금은 거리·시간대·기사 접근과 복귀 여건에 따라 상담 후 확정합니다.</p><p><a href="/coverage/">전국 17개 시·도 지역별 서비스 비교</a> · <a href="/region/">일반 행정구역으로 찾기</a></p><p><a class="cta" href="tel:18114294">예약 상담 1811-4294</a></p></section>'+cards+'<section><h2>운행정보 확인 기준</h2><p>혁신도시·혁신지구의 출발 또는 도착이 확인되는 실제 운행정보만 해당 구역의 후기로 연결합니다. 시·군·구 전체 기록은 구역별 실적과 구분합니다. 과거 요금은 현재 예약 견적이 아닙니다.</p></section>';
 return respond(res,200,layout('세종·지방 혁신도시 대리운전·탁송 지역 안내','세종·원주·진주·나주·김천·전주·완주·진천·음성·대구 신서·울산 우정·부산 동삼 혁신도시에서 출발하는 대리운전·자동차탁송 이용 안내입니다. 차량 주차 위치, 기사 접근·복귀, 장거리 예약과 요금조회 방법을 지역별로 구분합니다.',body,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/region/innovation-cities/'));
}
if(pathname==='/region/chungcheong-daeri-taksong'||pathname==='/region/chungcheong-daeri-taksong/'){
 if(pathname.endsWith('taksong')){res.writeHead(301,{location:chungcheongGuides.HUB});return res.end()}
 return respond(res,200,chungcheongGuides.hubPage({layout,host:process.env.PUBLIC_HOST||'jeongukdaeri.kr'}));
}
if(pathname==='/region'){res.writeHead(301,{location:'/region/'+u.search});return res.end()}
if(pathname==='/region/'){
 const rawQuery=clean(u.searchParams.get('q')||'');
 // Legacy region search links must obey the same explicit service and course intent.
 const directTopic=rawQuery?keywordExpansion.resolve(rawQuery):null;
 // Preserve exact locality+specialty images in the regional search instead of
 // redirecting 김포화물차탁송 to a generic nationwide type information page.
 const normalizedCompound=compact(keywordExpansion.normalizeCompanyKeyword(rawQuery));
 const compoundExactLocality=Boolean(directTopic&&['daeri','taksong'].includes(directTopic.kind)&&
  directTopic.image&&directTopic.image.startsWith('/keyword-card/')&&
  Array.isArray(directTopic.terms)&&directTopic.terms.some(term=>{
   const suffix=compact(term);
   if(!suffix||!normalizedCompound.endsWith(suffix)||normalizedCompound.length<=suffix.length)return false;
   const candidates=resolvedLiveCardAliases(normalizedCompound.slice(0,-suffix.length));
   return candidates.length===1&&Boolean(exactRegionalKeywordCard(candidates[0],directTopic.kind,rawQuery));
  }));
 // The same verified suffix+locality rule used by exact SVG previews must
 // win over generic thematic redirects, so the typed phrase stays visible.
 const exactIntent=rawQuery?regionalBlogKeywords.parse(rawQuery):null;
 const exactRegions=exactIntent?resolvedLiveCardAliases(exactIntent.region):[];
 const exactLocalKeyword=exactRegions.length===1&&Boolean(exactRegionalKeywordCard(exactRegions[0],exactIntent.kind,rawQuery));
 const nationalDirect=rawQuery?(nationwideExplorer.resolve(rawQuery)||nationwideExplorer.resolvePlaceCategory(normalizedCompound)):null;
 const mountainDirect=rawQuery?mountainTarget(rawQuery):null;
 const directTarget=mountainDirect||(nationalDirect?nationalDirect.url:rawQuery&&!(compoundExactLocality||exactLocalKeyword)?
  (regionalServiceTarget(rawQuery)||(directTopic&&directTopic.url)):null);
 if(directTarget){res.writeHead(302,{location:directTarget.startsWith('/fare/?')?directTarget:encodeURI(directTarget),'cache-control':'no-store'});return res.end()}
 const categoryTarget=rawQuery&&!directTopic&&!exactLocalKeyword
  ?nationwideExplorer.resolvePlaceCategory(normalizedCompound):null;
 if(categoryTarget){res.writeHead(302,{location:categoryTarget.url,'cache-control':'no-store'});return res.end()}
 const requestedService=u.searchParams.get('service');
 // Strip only a trailing service name. A typed keyword like 부산대리운전
 // should expand 부산, while an ambiguous 광주 still requires a choice.
 const normalizedKeyword=keywordExpansion.normalizeCompanyKeyword(rawQuery);
 const blogIntent=regionalBlogKeywords.parse(normalizedKeyword);
 const visualTopic=keywordExpansion.resolve(rawQuery);
 const isSpecialVisual=visualTopic&&visualTopic.image.startsWith('/keyword-card/')&&visualTopic.slug!=='general-daeri'&&visualTopic.slug!=='general-taksong';
 const queryRegion=clean(blogIntent&&!isSpecialVisual?blogIntent.region:normalizedKeyword.replace(/(?:전국)?(?:자동차|차량)?탁송$|대리운전$|대리$/,''));
 const searchPlace=queryRegion||rawQuery;
 const inferredService=/대리운전$|대리$/.test(normalizedKeyword)?'daeri':/(?:자동차|차량)?탁송$/.test(normalizedKeyword)?'taksong':blogIntent?.kind||visualTopic?.kind||null;
 const selectedService=['daeri','taksong'].includes(requestedService)?requestedService:inferredService;
 const directRegion=selectedService?regionalServiceTarget(rawQuery):null;
 if(directRegion){res.writeHead(302,{location:directRegion,'cache-control':'no-store'});return res.end()}
 const key=compact(searchPlace);
 // Prefer matching town/province names before generic landmark associations.
 // '울산' must not be crowded out by other cities' '중구' when 울산혁신도시 is in landmarks.
 const regionMatchRank=r=>{
  const names=[seoRegionBase(r),seoRegionLabel(r),r.full_name,shortPlace(r.name),r.name].map(compact);
  if(names.includes(key))return 0;
  if(names.some(n=>n.startsWith(key)))return 1;
  if(names.some(n=>n.includes(key)))return 2;
  if(regionAncestors(r).some(a=>[compact(a.name),compact(shortPlace(a.name)),compact(seoRegionLabel(a))].includes(key)))return 3;
  return 4;
 };
 const matches=rawQuery?regions.filter(r=>regionMatches(r,searchPlace))
  .sort((a,b)=>regionMatchRank(a)-regionMatchRank(b)||a.full_name.length-b.full_name.length)
  .slice(0,100):regions.filter(r=>r.level==='시도');
 const matchedLandmarks=rawQuery?landmarks.filter(item=>compact(item[0]).includes(compact(searchPlace))).slice(0,20):[];
 const landmarkLinks=matchedLandmarks.length?'<section><h2>관련 역·관광지 안내</h2><ul>'+matchedLandmarks.map(item=>'<li><a href="/place/'+landmarkSlug(item[0])+'/">'+esc(item[0])+' 대리운전·탁송</a></li>').join('')+'</ul></section>':'';
 const exactMatches=rawQuery?matches.filter(r=>compact(seoRegionBase(r))===key||compact(r.full_name)===key||compact(seoRegionLabel(r))===key):[];
 // Keep names shared by multiple provinces separate, e.g. Gwangju metro vs Gyeonggi.
 const homonymMatches=rawQuery?regions.filter(r=>['시도','시','군','구'].includes(r.level)&&compact(shortPlace(r.name))===key):[];
 const exactPreviewSlug=homonymMatches.length===1&&matches.some(r=>r.slug===homonymMatches[0].slug)
  ?homonymMatches[0].slug
  :(homonymMatches.length===0&&exactMatches.length===1?exactMatches[0].slug:null);
 const showAllServices=!selectedService;
 const previewFor=(r,kind)=>{
  const matched=exactRegionalKeywordCard(r,kind,rawQuery);
  const image=matched?.keywordImage||cardPngPath(r.slug,kind),brand=matched?.displayKeyword||(seoRegionLabel(r)+(kind==='taksong'?'탁송':'대리운전'));
  const isJejuTaksong=kind==='taksong'&&r.full_name==='제주특별자치도';
  const phone=isJejuTaksong?'1877-5245':PHONE,phoneHref='tel:'+phone.replace(/-/g,'');
  const open=r.slug===exactPreviewSlug;
  const description=kind==='taksong'
   ?'출발지·도착지의 차량 인수·인계와 기사 복귀를 확인하며 기존 요금은 현재 확정 견적이 아닙니다.'
   :'고객 차량 대리운전의 출발지·도착지·시간과 장거리·골프장·기사 복귀 조건을 확인합니다.';
  return '<details class="dynamic-region-card-preview"'+(open?' open':'')+'><summary style="cursor:pointer;font-weight:800;color:#07539c;min-height:44px;padding:9px 0">'+esc(brand)+' 명함 '+(open?'펼쳐보기':'열어보기')+'</summary>'+
   '<figure style="margin:9px auto;max-width:600px;width:100%;text-align:center"><a href="'+image+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(brand)+' 고화질 명함 확대"><img src="'+image+'" width="1200" height="800" alt="'+esc(brand)+' 맞춤 상담 명함 이미지 · '+phone+'" loading="'+(open?'eager':'lazy')+'" decoding="async" style="display:block;width:100%;max-width:100%;height:auto;border-radius:12px" /></a>'+
   '<figcaption style="line-height:1.6"><strong>'+esc(brand)+'</strong> · '+description+'<p><a href="'+servicePath(r,kind)+'">지역별 '+(kind==='taksong'?'탁송':'대리운전')+' 상세 안내</a> · <a href="'+image+'" target="_blank" rel="noopener noreferrer">큰 이미지로 확대</a> · <a href="'+phoneHref+'">상담 '+phone+'</a></p></figcaption></figure></details>';
 };
 const links='<ul class="dynamic-region-card-directory" style="list-style:none;margin:12px 0;padding:0">'+matches.map(r=>{
  const navigation=showAllServices?'<a href="'+servicePath(r,'daeri')+'">'+esc(r.full_name)+' 대리운전</a> · <a href="'+servicePath(r,'taksong')+'">'+esc(r.full_name)+' 탁송</a>':'<a href="'+servicePath(r,selectedService)+'">'+esc(r.full_name)+' '+(selectedService==='daeri'?'대리운전':'탁송')+'</a>';
  const previews=showAllServices?previewFor(r,'daeri')+previewFor(r,'taksong'):previewFor(r,selectedService);
  return '<li style="border:1px solid #c6d8ec;background:#f8fbff;border-radius:12px;padding:12px;margin:10px 0">'+navigation+'<div class="dynamic-region-card-options" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px">'+previews+'</div></li>';
 }).join('')+'</ul>';
 const sel=selectedService||'all';
 const form='<form method="get" action="/region/" id="region-card-keyword-form" data-card-preview-form style="display:flex;flex-wrap:wrap;align-items:end;gap:10px">'+
  '<label for="q" style="flex:2 1 220px">지역·코스·서비스 키워드<input id="q" name="q" value="'+esc(rawQuery)+'" placeholder="부산렌트카탁송·영산강길종주탁송" style="display:block;width:100%;box-sizing:border-box;padding:12px;font-size:17px"></label>'+
  '<label for="region-card-kind">명함 종류<select id="region-card-kind" name="service" style="display:block;min-height:49px;padding:10px;font-size:16px"><option value=""'+(sel==='all'?' selected':'')+'>대리운전·탁송 모두</option><option value="daeri"'+(sel==='daeri'?' selected':'')+'>대리운전 명함</option><option value="taksong"'+(sel==='taksong'?' selected':'')+'>탁송 명함</option></select></label>'+
  '<button type="submit" style="min-height:49px;padding:11px 18px;border:0;border-radius:8px;background:#14517e;color:#fff;font-weight:800">키워드별 이미지 보기</button></form>';
 const regionOriginalGuide=(fs.readFileSync(path.join(ROOT,'region','index.html'),'utf8').match(/<section id="region-original-ref">[\s\S]*?<\/section>/)||[])[0]||'';
 const regionDirectOriginalLinks=rawQuery?'':staticOriginalSourceSection('region/index.html','verified-naver-region-links-20261102');
 const regionDirectorySchema=JSON.stringify({'@context':'https://schema.org','@type':'CollectionPage',name:'전국 지역별 자동차탁송·대리운전 검색',url:'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/region/',description:'전국 행정구역별 자동차탁송·대리운전 안내와 상담'}).replace(/</g,'\\u003c');
 if(rawQuery||requestedService)res.setHeader('X-Robots-Tag','noindex, follow');
 const countNote=rawQuery?(matches.length===0?(keywordExpansion.resolve(rawQuery)?'코스·서비스 키워드에 맞는 이미지를 아래에 자동 표시합니다.':'일치하는 행정구역이 없습니다. 지역명을 다시 확인하거나 서비스 키워드를 입력해 주세요.'):'검색 일치 최대 100개 지역을 표시합니다. 정확히 일치하는 지역의 명함은 자동으로 열립니다.'):'지역명·산행 코스·자전거길·대리운전·탁송 서비스별 이미지를 자동 펼침으로 확인할 수 있습니다.';
 return respond(res,200,applySeo(layout('전국 대리운전·탁송 지역 검색','전국 '+regions.length+'개 지역 검색', '<script type="application/ld+json">'+regionDirectorySchema+'</script><section aria-label="전국 지역 검색"><p>부산대리운전·부산렌트카탁송·영산강길종주탁송·설악산탁송·골프장대리운전 등 키워드마다 해당 지역·코스·서비스의 이미지를 자동 표시합니다. 이미지를 누르거나 확대 링크로 크게 볼 수 있습니다.</p>'+form+'<div class="region-card-live" data-card-preview-output hidden aria-label="지역별 실시간 명함 미리보기"></div><p>'+countNote+'</p>'+links+'</section>'+regionOriginalGuide+regionDirectOriginalLinks+landmarkLinks,'https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr')+'/region/').replace('</head>','<link rel="stylesheet" href="/assets/region-card-preview.css?v=20261128-locality-guide-v15"></head>').replace('</body>','<script src="/assets/region-card-preview.js?v=20261128-locality-guide-v15" defer></script></body>'),'/region/'));
}
const placeMatch=pathname.match(new RegExp('^/place/(place-[a-f0-9]+)/?$'));if(placeMatch){const item=landmarkBySlug.get(placeMatch[1]);return item?respond(res,200,landmarkPage(item)):respond(res,404,'장소 정보를 찾을 수 없습니다.')}
 // Serve current v7 WebP regional cards while retaining old v5/v6 URLs for compatibility.
 const previewWebpMatch=pathname.match(/^\/card\/(area-[0-9]+)-(daeri|taksong)-brand-v[567]\.webp$/);
 if(previewWebpMatch){
  const [,slug,kind]=previewWebpMatch,r=bySlug.get(slug);
  if(!r)return respond(res,404,'명함을 찾을 수 없습니다');
  return regionalCardWebp(r,kind).then(buf=>{
   const etag='"'+require('node:crypto').createHash('sha256').update(buf).digest('hex').slice(0,24)+'"';
   const headers={'content-type':'image/webp','cache-control':'public, max-age=86400, immutable','etag':etag,'x-content-type-options':'nosniff'};
   if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
   res.writeHead(200,{...headers,'content-length':buf.length});
   return req.method==='HEAD'?res.end():res.end(buf);
  }).catch(()=>respond(res,500,'이미지 생성 오류'));
 }
 const brandCardMatch=pathname.match(/^\/card\/(area-[0-9]+)-(daeri|taksong)-brand(?:-v[234567])?\.(png|svg)$/);
 if(brandCardMatch){const [,slug,kind,format]=brandCardMatch,r=bySlug.get(slug);if(!r)return respond(res,404,'명함을 찾을 수 없습니다.');if(format==='svg')return respond(res,200,cardSvg(seoRegionLabel(r),kind),'image/svg+xml; charset=utf-8');return regionalCardPng(r,kind).then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'))}
 const intentCardMatch=pathname.match(/^\/card\/(area-[0-9]+)-(daeri|taksong)-(fare|long-distance|handover)\.png$/);
 if(intentCardMatch){const [,slug,kind,topic]=intentCardMatch,r=bySlug.get(slug);if(!r||!regionalIntentSlugs.has(slug)||!regionalIntentTypes[kind].includes(topic))return respond(res,404,'명함을 찾을 수 없습니다.');return regionalCardPng(r,kind,topic).then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'))}
 const cardPngMatch=pathname.match(/^\/card\/(area-[0-9]+)(?:-(taksong|daeri)-brand(?:-v[234567])?|-(?:light|art(?:-v2)?|inline(?:-v2)?))?\.png$/);if(cardPngMatch){const r=bySlug.get(cardPngMatch[1]);if(!r)return respond(res,404,'명함을 찾을 수 없습니다');return regionalCardPng(r,cardPngMatch[2]||undefined).then(buf=>{res.writeHead(200,{'content-type':'image/png','cache-control':'public, max-age=86400','content-length':buf.length,'x-content-type-options':'nosniff'});return req.method==='HEAD'?res.end():res.end(buf)}).catch(()=>respond(res,500,'이미지 생성 오류'))}
const cardMatch=pathname.match(/^\/card\/(area-[0-9]+)\.svg$/);if(cardMatch){const r=bySlug.get(cardMatch[1]);if(!r)return respond(res,404,'명함을 찾을 수 없습니다');res.writeHead(200,{'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=86400','x-content-type-options':'nosniff'});return res.end(cardSvg(r.full_name));}
if(pathname==='/api/public-rides'){
 const rows=load('data/ride-history-upload-202610.json');
 const safe=Array.isArray(rows)?rows.filter(r=>r.status==='종료'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&[r.departure,r.destination,r.fare].every(v=>typeof v==='string'&&v.length>0&&v.length<100)).map(r=>({date:r.date,departure:r.departure,destination:r.destination,fare:r.fare})):[];
 return respond(res,200,JSON.stringify(safe),'application/json; charset=utf-8');
}
// Full official-region index for the interactive /region/index.html fallback.
// The committed data/regions.json is a 255-location pilot and must not silently
// truncate searches in the production dynamic legal-dong hierarchy.
if(pathname==='/api/legal-region-index'){
 res.setHeader('cache-control','public, max-age=3600');
 res.setHeader('x-robots-tag','noindex, nofollow');
 const compactRegions=regions.map(r=>({name:r.name,parent_name:r.parent_name,level:r.level,services:r.services}));
 return respond(res,200,JSON.stringify({regions:compactRegions,source:'official legal-region hierarchy'}),'application/json; charset=utf-8');
}
if(pathname==='/health'){
 res.setHeader('cache-control','no-store, max-age=0, must-revalidate');
 res.setHeader('x-robots-tag','noindex, nofollow');
 return respond(res,200,JSON.stringify({ok:true,regions:regions.length,source:'public legal-dong hierarchy',release:'sha256-'+DEPLOY_SHA256.slice(0,16),publishedCases:{count:publishedCaseEntries.length,latestId:publishedCaseEntries[0]?.id||null,latestPublishedAt:publishedCaseEntries[0]?.publishedAt||null},trafficAnalytics:TRAFFIC_ANALYTICS_SHA256,nationalSeoRelease:NATIONAL_SEO_RELEASE,layoutModes:{homepage:compactHomepageEnabled?'compact':'legacy',nationalHubs:process.env.NATIONAL_HUB_LAYOUT_V2==='1'?'compact':'legacy'},regionalEvidence:{revision:REGIONAL_EVIDENCE_REVISION,activeRegionServicePages:regionalEvidenceJourneys.size},localitySearch:{revision:LOCALITY_EXPLORER_REVISION,regionCount:nationwideExplorer.regionCount},regionalGuideAreas:regionalIntentAreas.length,regionalGuides:regionalIntentAreas.length*4,innovationCity:{guideCount:innovationCity100.length,regionServiceGroups:innovationCity100ByRegionKind.size,uniqueRegions:new Set(innovationCity100.map(x=>x.region)).size,guideRevision:require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'data/innovation-city-100.json'))).digest('hex').slice(0,16)},keywordAutomation:{stored:keywordEngine.summary.stored,collected:keywordEngine.summary.collected,updatedAt:keywordEngine.summary.updatedAt},features:{keywordAutoLinking:true,pngBusinessCards:true,cardClickToCall:true,publicRideHistory:true,hideDepartureTime:true}}), 'application/json; charset=utf-8');
}
if(pathname==='/rss.xml'||pathname==='/feed.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 // Newly PUBLISHED cases lead the feed, ordered by the saved publication time.
 // The original ride date is never used as a fake publication timestamp.
 const published=publishedCaseEntries.slice(0,20);
 const archival=[...publicRideById.values()]
  .sort((a,b)=>b.date.localeCompare(a.date)||a.publicId.localeCompare(b.publicId))
  .slice(0,Math.max(0,20-published.length));
 const publishedItems=published.map(x=>{
  const url=base+x.path;
  return '<item><title>'+esc(x.title)+'</title><link>'+esc(url)+'</link>'+
   '<guid isPermaLink="true">'+esc(url)+'</guid><description>'+esc(x.description)+'</description>'+
   '<pubDate>'+new Date(x.publishedAt).toUTCString()+'</pubDate></item>';
 });
 const archiveItems=archival.map(x=>{
  const url=base+rideUrl(x),label=x.service==='taksong'?'자동차탁송':'대리운전';
  const title=x.date+' '+x.departure+' → '+x.destination+' '+label+' 운행완료'+(x.fare?' · 당시 요금 '+x.fare:'');
  const full=ridePage(x).split('<main>')[1]?.split('</main>')[0]||'';
  // Historical ride dates are not publication dates.
  const pubDate=x.publishedAt&&Number.isFinite(Date.parse(x.publishedAt))?'<pubDate>'+new Date(x.publishedAt).toUTCString()+'</pubDate>':'';
  return '<item><title>'+esc(title)+'</title><link>'+esc(url)+'</link><guid isPermaLink="true">'+esc(url)+'</guid><description>'+esc(full)+'</description>'+pubDate+'</item>';
 });
 const rss='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+esc(BRAND+' 실제 완료 운행기록')+'</title><link>'+base+'/reviews/verified/</link><description>'+esc('실제 완료 운행사례 공개 게시일 기준 최신 '+published.length+'건과 기존 운행기록 안내. 실제 운행일과 게시일은 서로 다릅니다.')+'</description><language>ko</language>'+[...publishedItems,...archiveItems].join('')+'</channel></rss>';
 return respond(res,200,rss,'application/rss+xml; charset=utf-8');
}
if(pathname==='/robots.txt'){const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');const txt=['User-agent: *','Allow: /','Sitemap: '+base+'/sitemap-priority.xml','Sitemap: '+base+'/sitemap.xml','Sitemap: '+base+'/sitemap-reviewed-routes.xml','Sitemap: '+base+'/sitemap-published.xml','Sitemap: '+base+'/sitemap-taksong.xml','Sitemap: '+base+'/sitemap-daeri.xml','Sitemap: '+base+'/sitemap-all.xml','Sitemap: '+base+'/sitemap-history.xml',''].join('\n');return respond(res,200,txt,'text/plain; charset=utf-8')}
// Full discoverability inventory for genuine historical completed rides.
// Six bounded shards; preserve all original 2,591 records and never fabricate rides.
// Source-reviewed regional service pages only; no fabricated trip URLs.
// Source-backed saved-case sitemap. A new verified case is included after its
// repository page and publication manifest are saved and the Node app redeploys.
if(pathname==='/sitemap-published.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  publishedCaseEntries.map(x=>'<url><loc>'+esc(base+x.path)+'</loc><lastmod>'+esc(x.publishedAt.slice(0,10))+'</lastmod></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-chungnam-port-guides.xml'){
  // Existing legal region service canonical URLs only: 15 cities/counties,
  // province, and original harbor-side 읍/면/동 service pages. No mass village URLs.
  const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+chungnamPortGuides.canonicalPaths.map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
  return respond(res,200,xml,'application/xml; charset=utf-8');
 }
 if(pathname==='/sitemap-gyeongnam-guides.xml'){
  // Only 38 existing canonical URLs: one province + 18 cities/counties per service.
  // Each municipal page has distinct, human-authored taksong/daeri guidance.
  const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
  const urls=gyeongnamServiceGuides.canonicalPaths;
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
  return respond(res,200,xml,'application/xml; charset=utf-8');
 }
 if(pathname==='/sitemap-reviewed-routes.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const routes=[...new Set(priorityRegionalPages.flatMap(entry=>{
  const region=regionByFullName.get(entry.region);
  return region&&['daeri','taksong'].includes(entry.kind)?[servicePath(region,entry.kind)]:[];
 }))];
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
// Discovery supplement: only regional pages supported by real completed ride records.
// Do not expose templated village pages or create synthetic route URLs.
// Single discovery feed for existing 2,900 curated local service guides.
// It never creates new landing pages, and makes no claim of verified local trips.
if(pathname==='/sitemap-focused-regions.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 // Expose only the 59 individually reviewed location/service guides to
 // crawlers. The other 2,900 search candidates remain accessible to customers
 // through existing routes, but are not proactively submitted as a bulk feed.
 const routes=[...new Set(priorityRegionalPages.map(entry=>{
  const region=regionByFullName.get(entry.region);
  return region&&['daeri','taksong'].includes(entry.kind)?servicePath(region,entry.kind):null;
 }).filter(Boolean))];
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  routes.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-verified-regions.xml'){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 // Extract only named region candidates from the original ride fields,
 // then use the unchanged exact evidence matcher. This preserves the
 // sitemap set and its original locality order with much less cold CPU.
 const verifiedKeys=verifiedBroadRegionServiceKeys(regions,indexableHistoricalRides,matchingHistoryRegion,PROVINCE_ALIASES);
 // Published case URLs and archived rides can support different regional routes.
 const publishedEvidence=publishedCaseEntries.map(ride=>({
  service:ride.service,departure:ride.departure,destination:ride.destination,
  rawDeparture:ride.departure,rawDestination:ride.destination
 }));
 const publishedKeys=verifiedBroadRegionServiceKeys(regions,publishedEvidence,matchingHistoryRegion,PROVINCE_ALIASES);
 for(const key of publishedKeys)verifiedKeys.add(key);
 const supported=regions.filter(r=>['시도','시','군','구'].includes(r.level)).flatMap(r=>
  ['taksong','daeri'].filter(kind=>verifiedKeys.has(kind+'|'+r.full_name))
   .map(kind=>servicePath(r,kind)));
 // Include village hubs ONLY when the same preserved completed-ride
 // evidence gate already admits a village service URL. Their /region/ hub now
 // links directly to that real archived trip and is not marked noindex.
 // No source-empty village directory pages enter this discoverability feed.
 const eligibleVillageKeys=eligibleVillageServiceKeys();
 const verifiedVillageHubs=regions.filter(r=>r.level==='리'&&
  ['daeri','taksong'].some(kind=>eligibleVillageKeys.has(kind+'|'+r.full_name)))
  .map(r=>canonical(r.slug));
 const publishedRoutes=regions.filter(r=>['시도','시','군','구'].includes(r.level)).flatMap(r=>
  ['taksong','daeri'].filter(kind=>publishedKeys.has(kind+'|'+r.full_name)).map(kind=>servicePath(r,kind)));
 const publishedLocalities=[];
 for(const ride of publishedCaseEntries){
  for(const endpoint of [ride.departure,ride.destination]){
   const region=regionByFullName.get(endpoint);
   if(region&&['읍','면','동'].includes(region.level))publishedLocalities.push(servicePath(region,ride.service));
  }
 }
 const urls=[...new Set([...publishedRoutes,...supported,...verifiedVillageHubs,...publishedLocalities])].slice(0,2000);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
const localityMapMatch=pathname.match(/^\/sitemap-localities-(province|city|county|district|eup|myeon|dong|ri)\.xml$/);
if(localityMapMatch){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const urls=localitySitemapUrls(localityMapMatch[1]);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  [...urls].map(route=>'<url><loc>'+esc(new URL(route,base).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-regional-guides.xml'){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 // Do not submit every locality/topic permutation. Keep the pages available,
 // but prioritize guides with reviewed, service-specific local information.
 const reviewedGuideKeys=new Set(priorityRegionalPages
  .filter(entry=>entry.region&&entry.topic&&entry.detail)
  .map(entry=>entry.kind+'|'+entry.region));
 const urls=new Set(regionalIntentAreas.flatMap(region=>
  Object.entries(regionalIntentTypes).flatMap(([kind,topics])=>
   reviewedGuideKeys.has(kind+'|'+region.full_name)
    ?topics.map(topic=>regionalIntentPath(region,kind,topic)):[])));
 for(const [name] of placeCategories)urls.add('/places/'+encodeURIComponent(name)+'/');
 for(const route of keywordEngine.activityUrls)urls.add(route);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  [...urls].map(route=>'<url><loc>'+esc(new URL(route,base).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-coast.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  keywordEngine.coastal.urls.map(p=>'<url><loc>'+esc(new URL(p,base).href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-locality-evidence.xml'){
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const routes=Object.keys(sitemapOwnerByPath).filter(route=>sitemapOwnerByPath[route]===pathname);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  routes.map(route=>'<url><loc>'+esc(new URL(route,base).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-history.xml'||pathname==='/sitemap-all.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const rootSitemaps=pathname==='/sitemap-all.xml'
  ?['/sitemap-priority.xml','/sitemap.xml','/sitemap-reviewed-routes.xml','/sitemap-verified-regions.xml','/sitemap-regional-guides.xml','/sitemap-gyeongnam-guides.xml','/sitemap-chungnam-port-guides.xml','/sitemap-published.xml','/sitemap-taksong.xml','/sitemap-daeri.xml','/sitemap-coast.xml',
   // Do not promote thousands of formulaic 읍/면/동/리 locality pages in
   // the public sitemap index. Keep routes and old shard URLs functional;
   // retain province/city/county/district for broad navigation.
   '/sitemap-locality-evidence.xml',
   ...['city','county','district'].map(key=>'/sitemap-localities-'+key+'.xml'),
   ...Array.from({length:Math.ceil(indexableHistoricalRides.length/500)},(_,i)=>'/sitemap-history-'+(i+1)+'.xml')]
  :Array.from({length:Math.ceil(indexableHistoricalRides.length/500)},(_,i)=>'/sitemap-history-'+(i+1)+'.xml');
 const xml='<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+rootSitemaps.map(p=>'<sitemap><loc>'+esc(new URL(base+p).href)+'</loc></sitemap>').join('')+'</sitemapindex>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
const historySitemapMatch=pathname.match(/^\/sitemap-history-([1-9][0-9]*)\.xml$/);
if(historySitemapMatch){
 const segment=Number(historySitemapMatch[1]),total=Math.ceil(indexableHistoricalRides.length/500);
 if(segment>total)return respond(res,404,'존재하지 않는 운행후기 사이트맵입니다.');
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const selected=indexableHistoricalRides.slice((segment-1)*500,segment*500).filter(historySearchEligible);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+selected.map(x=>'<url><loc>'+esc(new URL(base+'/reviews/history/'+x.id+'/').href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-priority.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const nationwideProvinceHubs=regions.filter(r=>r.level==='시도').flatMap(r=>[canonical(r.slug),servicePath(r,'taksong'),servicePath(r,'daeri')]);
 // Prioritize real city/county landing pages alongside province hubs; never fabricate routes.
 const priorityLocalities=[
  '인천광역시 강화군', // Actual completed rides and dedicated indexable review-first region page.
  '부산광역시 기장군','부산광역시 해운대구','대구광역시 수성구', // Specific high-intent regional taksong guides, not generic keyword pages.
  '강원특별자치도 태백시','강원특별자치도 정선군','강원특별자치도 영월군',
  '강원특별자치도 속초시','강원특별자치도 강릉시','강원특별자치도 원주시',
  '경상남도 창원시','경상남도 진주시','경상북도 김천시',
  '전라남도 나주시','전북특별자치도 전주시',
  '충청북도 진천군','충청북도 음성군'
 ];
 // Every source-verified priority regional editorial must be discoverable here,
 // including Gimhae and metro districts; never silently exclude a real local page.
 const sourceVerifiedRoutes=priorityRegionalPages.map(entry=>servicePath(regionByFullName.get(entry.region),entry.kind));
 const priorityLocalityRoutes=[...new Set([...priorityLocalities.flatMap(full=>{
  const r=regions.find(x=>x.full_name===full);
  return r?[servicePath(r,'taksong'),servicePath(r,'daeri')]:[];
 }),...sourceVerifiedRoutes])];
 // The priority sitemap must follow the same reviewed source gate as
 // sitemap-regional-guides.xml and the internal guide links. Without this gate,
 // dozens of near-duplicate unreviewed fare/handover pages are still advertised
 // as priority targets even after their main guide-sitemap removal.
 const priorityRegionalGuides=priorityLocalities.flatMap(full=>{
  const region=regionByFullName.get(full);
  return region?Object.entries(regionalIntentTypes).flatMap(([kind,topics])=>
   reviewedIntentLinkKeys.has(kind+'|'+region.full_name)
    ?topics.map(topic=>regionalIntentPath(region,kind,topic)):[]):[];
 });
 const nationwideRecruitmentHubs=regions.filter(r=>r.level==='시도').flatMap(r=>['/recruit/daeri/'+r.slug+'/','/recruit/taksong/'+r.slug+'/']);
 // Prioritize nationwide commercial-intent pages before broad regional inventories.
 // Resolve existing legal regions rather than manufacturing keyword landing URLs.
 const nationwideCommercialPriority=['대구광역시','울산광역시','세종특별자치시'].flatMap(full=>{
  const r=regionByFullName.get(full);
  return r?[servicePath(r,'taksong'),servicePath(r,'daeri')]:[];
 });
 const urls=['/','/taksong/','/daeri/','/service/taksong/','/service/long-distance-taksong/','/recruit/taksong/','/recruit/daeri/',...nationwideCommercialPriority,'/service/card-daeri/','/region/chungcheong-daeri-taksong/','/service/long-distance-daeri/',...serviceTopicBenchmark.entries.filter(x=>x.featured!==false).map(x=>x.targetPath),'/business/','/business/used-car/','/business/rental-car/','/business/export-port/','/business/scrapyard/','/business/auction/','/daeri/tourist-spots/','/coverage/','/reviews/completed-calls-20261114/','/reviews/integrated-20261114/',...nationwideProvinceHubs,...priorityLocalityRoutes,...[...metroLongDistanceFocus.keys()].flatMap(name=>{const r=regionByFullName.get(name);return r?['daeri','taksong'].map(kind=>servicePath(r,kind)).filter(url=>sitemapOwnerByPath[url]==='/sitemap-priority.xml'):[]}),'/taksong/seoul/dongdaemun-gu/jegi-dong/',...priorityRegionalGuides,...nationwideRecruitmentHubs,'/설악산탁송/','/region/busan-daeri-taksong/','/region/daegu-daeri-taksong/','/region/innovation-cities/','/daeri/','/route-taksong/','/설악산탁송/','/지리산탁송/','/special/cycling-trail-transport/','/service/long-distance-taksong/','/service/golf/','/service/corporate/','/service/daily-driver/','/service/taksong/','/business/used-car/','/business/rental-car/','/business/auction/','/business/export-port/','/taksong/types/','/fare/','/fare/routes/','/reviews/history/','/reviews/taksong/','/reviews/ride-record-stories/','/reviews/verified/','/routes/reviewed/','/region/','/find/','/service/corporate/','/service/heavy-truck-taksong/','/service/aerial-work-truck-taksong/','/service/ladder-truck-taksong/','/business/rental-car/','/business/used-car/','/business/export-port/','/business/auction/','/blog/taksong-categories/','/blog/archive/gyeongsang-taksong/','/blog/archive/vehicle-taksong/','/blog/archive/general-daeri/','/blog/','/blog/archive/','/blog/archive/categories/','/blog/guides/','/blog/daeri-regions/',...blogHashtagArticlePaths,...["/blog/daeri-regions/sanjeong-lake/","/blog/daeri-regions/baegun-valley/","/blog/daeri-regions/jangheung-valley/","/blog/daeri-regions/namhansanseong/","/blog/daeri-regions/gapyeong-hyeonri/","/blog/daeri-regions/gapyeong-seorak/","/blog/daeri-regions/ilyeong-valley/","/blog/daeri-regions/bukhansan-valley/","/blog/daeri-regions/buyeo-daeri/","/blog/daeri-regions/daegu-daeri/"],...[...["/blog/guides/seoraksan-handover/","/blog/guides/jirisan-hiking-return/","/blog/guides/bicycle-certification-pickup/","/blog/guides/golf-daily-driver/","/blog/guides/corporate-card-daeri/","/blog/guides/service-center-car-transfer/","/blog/guides/cargo-truck-road-delivery/","/blog/guides/airport-terminal-parking/","/blog/guides/rental-return-accident-car/","/blog/guides/auction-export-car-yard/"]],'/route-taksong/centers/','/travel/food-map/','/taksong/jeju/','/recruit/daeri/','/recruit/taksong/',
  '/blog/seoul-taksong/',...seoulEditorialGroups.map(g=>'/blog/seoul-taksong/'+g.slug+'/'),
  '/special/national-cycling-tour/',
  '/route-taksong/courses/eastcoast/',
  '/route-taksong/courses/geumgang/',
  '/route-taksong/courses/nakdonggang/',
  '/route-taksong/courses/ocheon/',
  '/route-taksong/courses/seomjin/',
  '/route-taksong/courses/yeongsan/',
  '/daeri/gangwon/jeongseon-gun/sabuk-eup/',
  '/daeri/incheon/yeongjong-gu/eulwang-dong/',
  '/daeri/incheon/yeongjong-gu/unseo-dong/',
  '/taksong/gangwon/jeongseon-gun/sabuk-eup/',
  '/taksong/incheon/yeongjong-gu/unseo-dong/',
  '/daeri/gangwon/gangreung-si/jumunjin-eup/',
  '/taksong/gangwon/gangreung-si/jumunjin-eup/',
  '/daeri/incheon/ganghwa-gun/yangdo-myeon/',
  '/daeri/gyeonggi/gapyeong-gun/gapyeong-eup/',
  '/daeri/seoul/gangnam-gu/yeoksam-dong/',
  '/taksong/incheon/ganghwa-gun/yangdo-myeon/',
  '/taksong/gyeonggi/gapyeong-gun/gapyeong-eup/',
  '/taksong/seoul/gangnam-gu/yeoksam-dong/',
  ...blogRideHighlights.map(x=>'/reviews/history/'+(historyCanonicalById[x.id]||x.id)+'/')];
 // Keep priority discovery bounded to nationwide hubs, services and editorial guides; curated regions remain in service sitemaps.
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...new Set(urls)].map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
if(pathname==='/sitemap-daeri.xml'||pathname==='/sitemap-taksong.xml'){const service=pathname==='/sitemap-daeri.xml'?'daeri':'taksong';const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');const cached=sitemapCache.get(pathname);if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');// Keep existing 20,562 region URLs usable for route lookup, but prioritize the
 // 17 province hubs and 12 hand-curated driver regions for Naver crawl discovery.
 // Both sitemaps now prioritize useful province hubs and operationally relevant city/district pages.
 // Other valid regional URLs remain available through navigation and search; no data is deleted.
 // Use the same nationwide selection rules for both services; avoid city-only boosts.
 const baseRoutes=['/'+service+'/',...(service==='daeri'?['/service/long-distance-daeri/',...daeriTravelGuides.destinations.map(daeriTravelGuides.pathFor)]:['/service/taksong/','/service/taksong-purpose/','/service/long-distance-taksong/','/service/heavy-truck-taksong/','/service/aerial-work-truck-taksong/','/service/ladder-truck-taksong/','/business/','/business/rental-car/','/business/used-car/','/business/auction/','/business/export-port/','/business/scrapyard/','/설악산탁송/','/지리산탁송/','/route-taksong/','/route-taksong/centers/'])];
 // Always retain the first three verified 50-keyword batches in discovery,
 // before rotating through the remaining curated 2,700 locality targets.
 const primaryRegions=regions.filter(r=>r.level==='시도'||priorityByKey.has(service+'|'+r.full_name));
 const primarySlugs=new Set(primaryRegions.map(r=>r.slug));
 const additionalCurated=regions.filter(r=>!primarySlugs.has(r.slug)&&focus50ByKey.has(service+'|'+r.full_name));
 // Interleave curated districts by all 17 provinces instead of filling the
 // bounded discovery sitemap in registry/keyword insertion order.
 const provinceNames=regions.filter(r=>r.level==='시도').map(r=>r.full_name);
 const provinceBuckets=new Map(provinceNames.map(name=>[name,[]]));
 const otherCurated=[];
 for(const region of additionalCurated){
  const province=provinceNames.find(name=>region.full_name.startsWith(name+' '));
  if(province)provinceBuckets.get(province).push(region);
  else otherCurated.push(region);
 }
 const nationwideCurated=[];
 let more=true;
 while(more){
  more=false;
  for(const bucket of provinceBuckets.values()){
   if(bucket.length){nationwideCurated.push(bucket.shift());more=true}
  }
 }
 // Reserve province hubs, then round-robin all curated regions across 17 provinces.
 // A large focus list in one city must not exhaust the 500-URL sitemap.
 const provinceHubs=primaryRegions.filter(r=>r.level==='시도');
 const candidateRegions=[...new Map([...primaryRegions.filter(r=>r.level!=='시도'),...nationwideCurated,...otherCurated].map(r=>[r.slug,r])).values()];
 const balancedBuckets=new Map(provinceNames.map(name=>[name,[]]));
 const unmatchedRegions=[];
 for(const region of candidateRegions){
  const province=provinceNames.find(name=>region.full_name.startsWith(name+' '));
  if(province)balancedBuckets.get(province).push(region);
  else unmatchedRegions.push(region);
 }
 const balancedRegions=[];
 let hasMore=true;
 while(hasMore){
  hasMore=false;
  for(const bucket of balancedBuckets.values()){
   if(bucket.length){balancedRegions.push(bucket.shift());hasMore=true}
  }
 }
 const uniqueBaseRoutes=[...new Set(baseRoutes)];
 // Reserve all first 150 hand-reviewed SEO focus localities before the
 // bounded round-robin discovery list; otherwise high-volume regional
 // keywords can disappear from the sitemap as the 2,900-target set grows.
 const firstFocusNames=new Set([...naverFocus50,...naverFocusNext50,...naverFocusThird50].filter(x=>x.kind===service).map(x=>x.region));
 const firstFocusRegions=regions.filter(r=>firstFocusNames.has(r.full_name));
 // A URL advertised in a sitemap must not answer with a noindex meta tag.
 // The 2026-11-15 full crawler audit found 67 such URLs; every one was a
 // source-only '리' village, not a reviewed priority landing page.  Keep the
 // actual village pages available for directions and quote lookup, but promote
 // only villages with a real public completion or preserved ride-history
 // evidence; editing a 2,900-keyword guide alone is not ride evidence.
 const sitemapRegionIndexable=r=>{
  if(r.level!=='리'||priorityByKey.has(service+'|'+r.full_name)||hasReviewedVillageServiceGuide(r,service))return true;
  if(regionalServiceEvidence(r,service).length)return true;
  return publicRides.some(ride=>ride.service===service&&tripMatchesRegion(ride,r));
 };
 // Filter before the 500-entry limit: excluded noindex villages must not
 // waste sitemap slots, and the next useful district/municipality stays visible.
 const discoveryRegions=[...new Map([...provinceHubs,...firstFocusRegions,...balancedRegions,...unmatchedRegions]
  .filter(r=>sitemapOwnerByPath[servicePath(r,service)]===pathname)
  .filter(sitemapRegionIndexable).map(r=>[r.slug,r])).values()]
  .slice(0,Math.max(0,500-uniqueBaseRoutes.length));
 // Do not submit generated business-card illustrations for separate image crawling.
 // Keep actual HTML region pages and all on-page images intact.
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+uniqueBaseRoutes.map(route=>'<url><loc>'+esc(new URL(base+route).href)+'</loc></url>').join('')+discoveryRegions.map(r=>'<url><loc>'+esc(new URL(base+servicePath(r,service)).href)+'</loc></url>').join('')+'</urlset>';sitemapCache.set(pathname,xml);return respond(res,200,xml,'application/xml; charset=utf-8')}
if(pathname==='/sitemap.xml'){
 const base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const cached=sitemapCache.get(pathname);
 if(cached)return respond(res,200,cached,'application/xml; charset=utf-8');
 // A new site should first expose helpful national hubs, curated regions and
 // SOURCE-VERIFIED trips, not 20k near-identical directory pages or 500k routes.
 // All historic URLs remain reachable; this is a crawl-discovery change only.
 const provinceRegions=regions.filter(r=>r.level==='시도');
 const focused=[
  // Give every province equal crawl-discovery priority before city-specific guides.
  '/','/coverage/','/region/','/daeri/','/taksong/',
  // Protect factual mountain handover hubs: previously buried beyond the
  // 499-entry cutoff and flagged missing by the production SEO monitor.
  '/설악산탁송/','/지리산탁송/',
  // Keep all hand-reviewed locality pages ahead of the bounded 499-URL cutoff.
  ...priorityRegionalPages.map(entry=>servicePath(regionByFullName.get(entry.region),entry.kind)),
  // Previously exposed canonical Jegi-dong taksong URL; no broad locality-sitemap expansion.
  '/taksong/seoul/dongdaemun-gu/jegi-dong/',
  // Preserve core cycling handover guides before large regional lists and the 499-URL cutoff.
  '/route-taksong/','/route-taksong/centers/','/special/cycling-trail-transport/',
  // Core automobile delivery services take priority in crawl discovery.
  '/service/taksong/','/service/taksong-purpose/','/service/long-distance-taksong/','/service/heavy-truck-taksong/','/service/aerial-work-truck-taksong/','/service/ladder-truck-taksong/',
  '/taksong/types/',
  // Three existing, now individually explained passenger-center pages; no 44 near-identical new URLs.
  ...['현대서비스센터탁송','벤츠서비스센터탁송','볼보서비스센터탁송'].map(vehicleTopicPath),
  '/taksong/jeju/','/reviews/taksong/','/fare/',
  '/business/','/business/used-car/','/business/rental-car/','/business/export-port/','/business/scrapyard/','/business/auction/',
  // Curated high-intent automobile delivery localities, only where official legal-region records exist.
  ...[
   '부산광역시','대구광역시','울산광역시','세종특별자치시',
   '경상남도 창원시','경상남도 진주시','경상북도 김천시',
   '강원특별자치도 원주시','강원특별자치도 속초시','강원특별자치도 강릉시',
   '전라남도 나주시'
  ].map(name=>regionByFullName.get(name)).filter(Boolean).map(r=>servicePath(r,'taksong')),
  ...provinceRegions.flatMap(r=>[canonical(r.slug),servicePath(r,'daeri'),servicePath(r,'taksong')]),
  // These genuine category guides must be listed before the 499-URL limit;
  // the national driver destinations can otherwise exhaust the sitemap first.
  '/places/','/taksong/types/',
  ...placeCategories.map(x=>'/places/'+encodeURIComponent(x[0])+'/'),
  ...['렉카탁송','전기차탁송','블루핸즈탁송'].filter(name=>vehicleTopicMap.has(name)).map(vehicleTopicPath),
  '/region/innovation-cities/',...innovationFocusEntries.map(x=>servicePath(regionByFullName.get(x.region),x.kind)),
  '/blog/guides/',...[...["/blog/guides/seoraksan-handover/","/blog/guides/jirisan-hiking-return/","/blog/guides/bicycle-certification-pickup/","/blog/guides/golf-daily-driver/","/blog/guides/corporate-card-daeri/","/blog/guides/service-center-car-transfer/","/blog/guides/cargo-truck-road-delivery/","/blog/guides/airport-terminal-parking/","/blog/guides/rental-return-accident-car/","/blog/guides/auction-export-car-yard/"]],
  // Province and locality discovery is provided by the balanced registry selection below.
 
  ...daeriTravelGuides.destinations.map(daeriTravelGuides.pathFor),
  '/','/coverage/','/taksongdaeri/','/daeri/','/taksong/','/travel/food-map/','/taksong/jeju/','/fare/','/fare/jeju/',
  '/reviews/','/reviews/completed-calls-20261114/','/reviews/integrated-20261114/','/reviews/history/','/reviews/taksong/','/reviews/ride-record-stories/','/reviews/verified/',...publishedCaseEntries.slice(0,40).map(x=>x.path),'/routes/reviewed/','/blog/','/blog/archive/','/find/',
  // Search value comes from publicly verified completed rides, not mass-generated localities.
  ...publicRides.slice(0,60).map(rideUrl),
  '/route-taksong/','/route-taksong/centers/','/설악산탁송/','/지리산탁송/','/special/cycling-trail-transport/',
   ...blogArchive.groups.map(g=>'/blog/archive/'+g.id+'/'),'/region/',
  '/service/golf/','/service/taksong/','/recruit/daeri/','/recruit/taksong/',
  '/service/daily-driver/','/service/long-distance-taksong/',
  '/service/corporate/','/taksong/types/','/places/','/activities/',
  '/special/24-hour-service/',
  '/business/','/business/rental-car/','/business/used-car/',
  '/business/auction/','/business/scrapyard/','/business/export-port/',
  ...placeCategories.map(x=>'/places/'+encodeURIComponent(x[0])+'/'),
  ...vehicleTopics.map(([name])=>vehicleTopicPath(name)),
  ...priorityRegionalPages.map(p=>servicePath(regionByFullName.get(p.region),p.kind)),
  '/blog/seoul-taksong/',...seoulEditorialGroups.map(g=>'/blog/seoul-taksong/'+g.slug+'/'),
  '/blog/archive/categories/',
  '/blog/daeri-regions/',...blogHashtagArticlePaths,'/blog/taksong-categories/','/region/busan-daeri-taksong/','/region/daegu-daeri-taksong/','/region/incheon-daeri-taksong/',...["/blog/daeri-regions/sanjeong-lake/","/blog/daeri-regions/baegun-valley/","/blog/daeri-regions/jangheung-valley/","/blog/daeri-regions/namhansanseong/","/blog/daeri-regions/gapyeong-hyeonri/","/blog/daeri-regions/gapyeong-seorak/","/blog/daeri-regions/ilyeong-valley/","/blog/daeri-regions/bukhansan-valley/","/blog/daeri-regions/buyeo-daeri/","/blog/daeri-regions/daegu-daeri/"],
  // Additional completed trips are already linked from /reviews/verified/ and route sitemaps.
  ...featuredTaksongRoutes.map(r=>'/taksong/route/'+r.slug+'/'),
  ...featuredDaeriRoutes.map(r=>'/daeri/route/'+r.slug+'/'),
  // Keep a limited selection of reviewed routes in the main sitemap;
  // the dedicated reviewed-routes sitemap retains all source-backed routes.
  ...routeKeywordPages.reviewed.entries.slice(0,50).map(e=>routeKeywordPages.reviewed.routePath(e)),
  ...keywordEngine.activityUrls,
  // Curated guides and verified routes remain ahead of rotating locality entries.
  ...(() => { const names=provinceRegions.map(r=>r.full_name); const buckets=new Map(names.map(n=>[n,[]])); for(const p of naverFocus2900){ const region=regionByFullName.get(p.region); if(!region)continue; const province=names.find(n=>region.full_name===n||region.full_name.startsWith(n+' ')); if(province)buckets.get(province).push(servicePath(region,p.kind)); } const selected=[]; let more=true; while(more&&selected.length<200){ more=false; for(const bucket of buckets.values()){ if(bucket.length){ selected.push(bucket.shift());more=true; if(selected.length>=200)break; } } } return selected; })()
 ];
 // The primary discovery map stays intentionally under 500 URLs; deeper regional
 // and completed-route pages remain reachable in their dedicated sitemaps.
 const urls=[...new Set(focused)].slice(0,499);
 // Never allow new keyword targets to displace reviewed regional guide URLs.
 const sitemapUrls=new Set(urls);
 const missingReviewed=priorityRegionalPages.map(entry=>servicePath(regionByFullName.get(entry.region),entry.kind)).filter(p=>!sitemapUrls.has(p));
 if(missingReviewed.length)throw Error('Reviewed region guides missing from primary sitemap: '+missingReviewed.join(', '));
 for(const hub of ['/설악산탁송/','/지리산탁송/'])if(!sitemapUrls.has(hub))throw Error('Priority mountain hub missing from main sitemap: '+hub);
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+esc(new URL(base+p).href)+'</loc></url>').join('')+'</urlset>';
 sitemapCache.set(pathname,xml);
 return respond(res,200,xml,'application/xml; charset=utf-8');
}
const intentMatch=pathname.match(/^\/(daeri|taksong)\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)\/(fare|long-distance|handover)\/?$/);
if(intentMatch){const [,kind,regionPath,topic]=intentMatch,r=byPath.get(regionPath);if(!r||!regionalIntentSlugs.has(r.slug)||!regionalIntentTypes[kind].includes(topic))return respond(res,404,'지역별 이용 안내를 찾을 수 없습니다.');const target=regionalIntentPath(r,kind,topic);if(pathname!==target){res.writeHead(301,{location:target});return res.end()}return respond(res,200,regionalIntentPage(r,kind,topic))}
// Live Supabase regional keyword lookup; database remains authoritative and is not bundled into builds.
if(pathname==='/region-live/'||pathname==='/region-live'){return (async()=>{
 const q=String(u.searchParams.get('q')||'').trim().slice(0,75);
 const form='<form method="get" action="/region-live/"><label>지역·서비스 검색 <input name="q" maxlength="75" value="'+esc(q)+'" placeholder="예: 부산탁송, 역삼동대리" required></label><button type="submit">실시간 조회</button></form>';
 let rows='',notice='지역명과 탁송·대리운전·대리를 입력해 검색하세요.';
 if(q.length>=2){
  try{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4500);
   let data;
   try{const key=q.normalize('NFC');const hit=regionSearchCache.get(key);if(hit&&hit.expires>Date.now()){data=hit.data}else{const api=await fetch('https://xgdijyiotsemfnsuwwoi.supabase.co/functions/v1/region-keyword-search?q='+encodeURIComponent(q),{signal:ctrl.signal});if(!api.ok)throw Error('HTTP '+api.status);data=await api.json();if(regionSearchCache.size>=100)regionSearchCache.delete(regionSearchCache.keys().next().value);regionSearchCache.set(key,{data,expires:Date.now()+60000})}}finally{clearTimeout(timer)}
   rows=(Array.isArray(data.results)?data.results:[]).slice(0,30).map(x=>{const target=canonicalForKeywordRecord(x,regionByFullName,servicePath);return target?'<li><a href="'+esc(target)+'">'+esc(x.keyword)+'</a> <small>'+esc(x.region)+'</small></li>':'';}).join('');
   notice=rows?'Supabase 등록 지역 검색 결과입니다.':'일치하는 등록 지역 검색어가 없습니다.';
  }catch(err){console.error('region-live database lookup',err.message);notice='실시간 지역 검색을 일시적으로 사용할 수 없습니다. 기존 지역 안내를 이용하세요.'}
 }
 const body='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>전국 읍면동리 실시간 탁송·대리운전 검색 | 스마트24</title></head><body><main style="max-width:760px;margin:30px auto;padding:20px;font:17px/1.7 sans-serif"><h1>전국 읍·면·동·리 탁송·대리운전 실시간 검색</h1>'+form+'<p>'+esc(notice)+'</p><ul>'+rows+'</ul><p><a href="/region/">전체 지역 안내</a> · <a href="tel:18114294">상담 1811-4294</a></p><p>실제 기사 배정과 요금은 지역·시간·기사 수급에 따라 확인됩니다.</p></main></body></html>';
 return respond(res,200,body,'text/html; charset=utf-8');
})().catch(err=>{console.error('region-live handler error',err);return respond(res,500,'지역 검색 오류')})}
// The Sejong administrative grouping is not a customer locality. Only its exact standalone paths redirect; all descendant canonicals stay unchanged.
const sejongInternalGroup=pathname.match(/^\/(daeri|taksong)\/sejong\/jikhal\/?$/);
if(sejongInternalGroup){res.writeHead(301,{location:'/'+sejongInternalGroup[1]+'/sejong/'+u.search});return res.end()}
const hierarchicalMatch=pathname.match(/^\/(daeri|taksong)\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)\/?$/);
if(hierarchicalMatch){const r=byPath.get(hierarchicalMatch[2]);if(!r)return respond(res,404,'지역 정보를 찾을 수 없습니다.');const target=servicePath(r,hierarchicalMatch[1]);if(pathname!==target){res.writeHead(301,{location:target+u.search});return res.end()}return regionalPageCache.get(hierarchicalMatch[1]+'|'+r.slug,()=>servicePage(r,hierarchicalMatch[1])).then(html=>{
 // Add the original-source, direction-labelled v2 evidence on two canonical pages only.
 // Existing article title, canonical, fare engine, reviews and regional navigation stay unchanged.
 if(target==='/daeri/sejong/'||target==='/taksong/busan/'){
  try{const evidence=localServiceEvidenceForPath(target);if(evidence&&html.includes('</main>'))html=html.replace('</main>',evidence+'</main>');}
  catch(error){console.error('v2 regional evidence unavailable:',error.message);}
 }
 return respond(res,200,html);
}).catch(err=>{console.error('regional page error',err);respond(res,500,'페이지 생성 오류')})}
const serviceMatch=pathname.match(/^\/service\/(area-[0-9]+)\/(daeri|taksong)\/?$/);if(serviceMatch){const r=bySlug.get(serviceMatch[1]);if(!r)return respond(res,404,'지역 정보를 찾을 수 없습니다.');res.writeHead(301,{location:servicePath(r,serviceMatch[2]).replace(/^\/(daeri|taksong)\/sejong\/jikhal\/$/,'/$1/sejong/')});return res.end()}
const curatedRegionFiles=new Set(['seoul-daeri-taksong','gyeonggi-daeri-taksong','incheon-daeri-taksong','busan-daeri-taksong','daegu-daeri-taksong','gangwon-daeri-taksong','gangneung-taksong','detail']);
const match=pathname.match(/^\/region\/([^/]+)\/?$/);
if(match){
 const r=bySlug.get(match[1]);
 if(r)return respond(res,200,regionPage(r));
 if(match[1]==='detail'){
  const region=String(u.searchParams.get('region')||'').trim(), parent=String(u.searchParams.get('parent')||'').trim();
  if(region){const matches=regions.filter(x=>x.name===region&&(!parent||x.parent_name===parent));
   if(matches.length===1){const kind=u.searchParams.get('kind')==='daeri'?'daeri':'taksong';res.writeHead(302,{location:servicePath(matches[0],kind),'cache-control':'no-store'});return res.end()}}
 }
 if(curatedRegionFiles.has(match[1])){
  try{return respond(res,200,fs.readFileSync(path.join(ROOT,'region',match[1],'index.html')),'text/html; charset=utf-8')}
  catch{return respond(res,404,'지역 안내를 찾을 수 없습니다.')}
 }
 return respond(res,404,'지역 정보를 찾을 수 없습니다.');
}
if(/^\/(?:data(?:\/|$)|server\.js|package(?:-lock)?\.json|HOSTING_SETUP\.md|tests\/|\.github\/|node_modules\/|\.env)/i.test(pathname))return respond(res,403,'접근 불가');
let p=path.resolve(ROOT,'.'+pathname);
if(!p.startsWith(ROOT+path.sep)&&p!==ROOT)return respond(res,403,'접근 불가');
try{
 if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');
 const ext=path.extname(p).toLowerCase();
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon'};
 if(!types[ext])return respond(res,403,'허용되지 않는 형식');
 if(['.html','.json','.xml','.txt'].includes(ext)){
  return fs.readFile(p,(error,data)=>error?respond(res,404,'페이지를 찾을 수 없습니다'):respond(res,200,data,types[ext]));
 }
 // Images, CSS and JavaScript need cache validation and nonblocking streaming.
 // Previously every asset used synchronous readFileSync on the single Node event loop.
 const stat=fs.statSync(p),etag='"'+stat.size.toString(16)+'-'+Math.round(stat.mtimeMs).toString(16)+'"';
 // Conversion tracking must revalidate on each request after a Cloudtype deployment;
 // a stale JS file can silently suppress visits, fare submissions and phone taps.
 const analyticsAsset=pathname==='/assets/traffic-analytics.js';
 const headers={'content-type':types[ext],'cache-control':analyticsAsset?'no-cache, max-age=0, must-revalidate':'public, max-age=3600, must-revalidate','etag':etag,'x-content-type-options':'nosniff'};
 if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end()}
 res.writeHead(200,{...headers,'content-length':stat.size});
 if(req.method==='HEAD')return res.end();
 return fs.createReadStream(p).on('error',()=>res.destroy()).pipe(res);
}catch{return respond(res,404,'페이지를 찾을 수 없습니다')}
}).listen(PORT,'0.0.0.0',function(){console.log('Dynamic website listening on '+this.address().port);});
