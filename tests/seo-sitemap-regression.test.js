'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=fs.readFileSync(path.join(root,'server.js'),'utf8');
const robots=fs.readFileSync(path.join(root,'robots.txt'),'utf8');
const reviewed=JSON.parse(fs.readFileSync(path.join(root,'data/priority-regions.json'),'utf8')).pages;

test('service sitemaps do not promote village pages that remain deliberately noindex',()=>{
 const start=server.indexOf("if(pathname==='/sitemap-daeri.xml'||pathname==='/sitemap-taksong.xml')");
 const end=server.indexOf("if(pathname==='/sitemap.xml')",start);
 assert(start>=0&&end>start,'Driver and vehicle service sitemap source must exist');
 const code=server.slice(start,end);
 assert(code.includes("const sitemapRegionIndexable=r=>"),'Indexability predicate must be applied before sitemap selection');
 assert(code.includes("r.level!=='리'"),'Restrict noindex rule to unsupported village scale');
 assert(code.includes("regionalServiceEvidence(r,service).length"),'Allow already documented real village rides');
 assert(code.includes("publicRides.some(ride=>ride.service===service&&tripMatchesRegion(ride,r))"),
  'Keep verified public trip village routes in the eligible set');
 const filtered=code.indexOf('.filter(sitemapRegionIndexable)');
 const cutoff=code.indexOf('.slice(0,Math.max(0,500-uniqueBaseRoutes.length))');
 assert(filtered>=0&&cutoff>filtered,'Filter noindex village candidates BEFORE 500-entry cutoff');
 assert(server.includes('content="noindex,follow"'),'Do not remove the original noindex protections merely to fix sitemap errors');
});

test('every declared sitemap has an explicit server route',()=>{
 const routes=[...robots.matchAll(/^Sitemap:\s+https:\/\/jeongukdaeri\.kr(\/[^\s]+)$/gm)].map(m=>m[1]);
 assert.equal(routes.length,8,'keep eight published sitemap declarations, including source-backed cases');
 assert.ok(routes.includes('/sitemap-published.xml'),'source-backed real case sitemap must be discoverable');
 for(const route of routes){
  assert.ok(server.includes("pathname==='"+route+"'"),'missing sitemap handler: '+route);
 }
});
test('live release verifies actual saved case URLs in both sitemap and RSS',()=>{
 const live=fs.readFileSync(path.join(root,'scripts/verify-live-seo-release.cjs'),'utf8');
 assert.ok(live.includes("const publishedXml=await read('/sitemap-published.xml'),feedXml=await read('/rss.xml')"));
 assert.ok(live.includes("if(!root.includes(new URL('/sitemap-published.xml',base).href))"));
 assert.ok(live.includes("if(!publishedXml.includes('<loc>'+canonical+'</loc>'))"));
 assert.ok(live.includes("if(!feedXml.includes('<link>'+canonical+'</link>')"));
});

test('homepage declares the authoritative automatically updated RSS feed',()=>{
 const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.ok(home.includes('<link rel="alternate" type="application/rss+xml"'),
  'homepage must advertise RSS to readers and crawlers');
 assert.ok(home.includes('href="https://jeongukdaeri.kr/rss.xml"'),
  'advertised feed uses the same canonical production host');
});

test('latest published cases connect to main sitemap, dedicated sitemap and RSS',()=>{
 assert.ok(server.includes("const publishedCaseEntries=loadPublishedCases(ROOT)"));
 assert.ok(server.includes("if(pathname==='/sitemap-published.xml')"));
 assert.ok(server.includes("'../reviews/verified/'")===false,'do not fabricate case path URL');
 assert.ok(server.includes("...publishedCaseEntries.slice(0,40).map(x=>x.path)"));
 assert.ok(server.includes("published=publishedCaseEntries.slice(0,20)"));
 assert.ok(server.includes("'/sitemap-published.xml'"),'sitemap root index links published cases');
});

test('eight robots sitemap declarations have consistent official host and verified cases',()=>{
 const sitemapPaths=[...robots.matchAll(/^Sitemap:\s+(https:\/\/[^\s]+)$/gm)].map(m=>new URL(m[1]).pathname);
 assert.equal(new Set(sitemapPaths).size,8,'no duplicate sitemap declarations');
 const wanted=['/sitemap-priority.xml','/sitemap.xml','/sitemap-reviewed-routes.xml','/sitemap-published.xml','/sitemap-taksong.xml','/sitemap-daeri.xml','/sitemap-all.xml','/sitemap-history.xml'];
 assert.deepEqual(sitemapPaths,wanted);
 const rootIndex=server.slice(server.indexOf("if(pathname==='/sitemap-history.xml'"),server.indexOf("const historySitemapMatch="));
 assert.ok(rootIndex.includes("'/sitemap-published.xml'"),'root sitemap index must include real published cases');
 const publishedHandler=server.slice(server.indexOf("if(pathname==='/sitemap-published.xml')"),server.indexOf("if(pathname==='/sitemap-reviewed-routes.xml')"));
 assert.ok(publishedHandler.includes("publishedCaseEntries.map"),'published sitemap must only use existing published records');
 assert.ok(publishedHandler.includes("x.publishedAt.slice(0,10)"),'lastmod must reflect publish dates');
});

test('runtime robots handler matches static robots exactly, including verified publication sitemap',()=>{
 const a=server.indexOf("if(pathname==='/robots.txt')");
 const b=server.indexOf("// Full discoverability inventory",a);
 assert.ok(a>0&&b>a,'runtime robots handler must remain present');
 const handler=server.slice(a,b);
 const paths=[...robots.matchAll(/^Sitemap:\s+https:\/\/jeongukdaeri\.kr(\/[^\s]+)$/gm)].map(m=>m[1]);
 for(const path of paths){
  assert.ok(handler.includes("'Sitemap: '+base+'"+path+"'"),'runtime robots sitemap missing '+path);
 }
 const declared=[...handler.matchAll(/'Sitemap: '\+base\+'(\/sitemap(?:-[^']+)?\.xml)'/g)].map(m=>m[1]);
 assert.deepEqual(declared,paths,'runtime and static robots must list the same exact eight sitemaps in the same order');
});

test('sitemap index includes reviewed routes and history inventory',()=>{
 for(const route of ['/sitemap-reviewed-routes.xml','/sitemap-history.xml','/sitemap-priority.xml']){
  assert.ok(server.includes("'"+route+"'"),'missing sitemap index reference: '+route);
 }
 assert.ok(server.includes("'/sitemap-history-'+(i+1)+'.xml'"),'history shards must remain reachable');
});
test('reviewed regional sitemap is backed by source-reviewed pages only',()=>{
 assert.ok(server.includes('priorityRegionalPages.flatMap(entry=>'),'reviewed sitemap must use curated records');
 assert.ok(server.includes('regionByFullName.get(entry.region)'),'region names must resolve to canonical regions');
 assert.ok(server.includes('servicePath(region,entry.kind)'),'sitemap must use canonical service routes');
 assert.ok(reviewed.length>0);
 const keys=new Set();
 for(const entry of reviewed){
  assert.ok(['daeri','taksong'].includes(entry.kind));
  assert.ok(entry.region&&entry.topic&&entry.detail);
  const key=entry.kind+'|'+entry.region;
  assert.ok(!keys.has(key),'duplicate reviewed route '+key);
  keys.add(key);
 }
});

test('priority sitemap guide selection respects the reviewed region and service gate',()=>{
 const start=server.indexOf("if(pathname==='/sitemap-priority.xml')");
 assert.ok(start>=0,'dynamic priority sitemap handler must exist');
 const code=server.slice(start,server.indexOf("if(pathname==='/sitemap-daeri.xml'",start));
 assert.ok(code.includes("reviewedIntentLinkKeys.has(kind+'|'+region.full_name)"),
   'priority sitemap must not relist all unreviewed topic permutations');
 assert.ok(code.includes('...priorityLocalityRoutes'),
   'original canonical locality landings remain discoverable');
 assert.ok(code.includes('...priorityRegionalGuides'),
   'reviewed regional guide entries remain discoverable');
});

test('live release verifier rejects unreviewed priority guide resurrection',()=>{
 const verifier=fs.readFileSync(path.join(root,'scripts/verify-live-seo-release.cjs'),'utf8');
 assert.ok(verifier.includes("const priorityXml=await read('/sitemap-priority.xml')"),
  'verify the actual priority sitemap after Cloudtype deployment');
 assert.ok(verifier.includes("const reviewedXml=await read('/sitemap-regional-guides.xml')"),
  'compare priority and reviewed sitemap on the same release');
 assert.ok(verifier.includes("priorityXml.includes(unreviewedLoc)")&&verifier.includes("reviewedXml.includes(unreviewedLoc)"),
  'release must fail if a template-only priority guide is reintroduced in either feed');
 assert.ok(verifier.includes("priorityCount!==Number(owner==='/sitemap-priority.xml')")&&verifier.includes("reviewedCount!==Number(owner==='/sitemap-regional-guides.xml')"),
  'release must require exactly one reviewed URL in its assigned sitemap and zero in the other');
 const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
 assert.ok(['/sitemap-priority.xml','/sitemap-regional-guides.xml'].includes(owners['/taksong/busan/gijang-gun/fare/']));
 assert.equal(owners['/taksong/gangwon/taebaek-si/fare/'],undefined);
});

test('Gijang-gun taksong has a direct homepage link and priority discovery URL',()=>{
 const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const priority=fs.readFileSync(path.join(root,'sitemap-priority.xml'),'utf8');
 const url='https://jeongukdaeri.kr/taksong/busan/gijang-gun/';
 assert.ok(home.includes('<a href="/taksong/busan/gijang-gun/">기장군탁송</a>'),'Missing county exact-match link from national homepage');
 assert.ok(priority.includes('<loc>'+url+'</loc>'),'Gijang canonical missing from priority sitemap');
 assert.equal(priority.split('<loc>'+url+'</loc>').length-1,1,'Gijang canonical appears more than once');
 assert.ok(server.includes("'부산광역시 기장군'"),'Live dynamic priority sitemap must select a real legal region');
});

test('cycling center discovery stays in priority and main sitemaps',()=>{
 const main=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
 const priority=fs.readFileSync(path.join(root,'sitemap-priority.xml'),'utf8');
 const url='<loc>https://jeongukdaeri.kr/route-taksong/centers/</loc>';
 assert.ok(main.includes(url),'main sitemap must include cycling center guide');
 assert.ok(priority.includes(url),'priority sitemap must include cycling center guide');
 const page=fs.readFileSync(path.join(root,'route-taksong/centers/index.html'),'utf8');
 assert.ok(page.includes('rel="canonical" href="https://jeongukdaeri.kr/route-taksong/centers/"'),'canonical must point to indexable base URL');
 assert.ok(page.includes('action="/route-taksong/centers/" method="get"'),'search must submit query before fragment');
 assert.ok(page.includes('name="q"'),'search input must be submitted as q');
 assert.equal((page.match(/href="\?q=[^"]+#result"/g)||[]).length,25,'retain 25 center shortcuts');
 const shortcuts=[...page.matchAll(/href="\?q=([^"#]+)#result"/g)].map(match=>decodeURIComponent(match[1]));
 assert.equal(new Set(shortcuts).size,25,'center shortcuts must be unique');
 const script=page.slice(page.indexOf('const officialCenters='),page.indexOf('</script>'));
 for(const name of shortcuts){
  assert.ok(script.includes("'"+name+"'"),'search data missing center shortcut: '+name);
 }

});

test('all sitemap index entries are declared and handled',()=>{
 const indexStart=server.indexOf("const rootSitemaps=pathname==='/sitemap-all.xml'");
 assert.ok(indexStart>=0,'sitemap-all index handler must exist');
 const indexCode=server.slice(indexStart,server.indexOf("const xml=",indexStart));
 const expected=['/sitemap-priority.xml','/sitemap.xml','/sitemap-reviewed-routes.xml','/sitemap-taksong.xml','/sitemap-daeri.xml'];
 for(const route of expected){
  assert.ok(indexCode.includes("'"+route+"'"),'sitemap-all missing '+route);
  assert.ok(robots.includes('Sitemap: https://jeongukdaeri.kr'+route),'robots missing '+route);
 }
 assert.ok(indexCode.includes("...Array.from({length:Math.ceil(indexableHistoricalRides.length/500)}"),'root must link every canonical history shard directly');
 assert.ok(indexCode.includes("'/sitemap-history-'+(i+1)+'.xml'"),'root must emit numbered history shard URLs');
 assert.ok(!indexCode.includes("'/sitemap-history.xml'"),'do not nest a sitemap index inside the root index');
 assert.ok(robots.includes('Sitemap: https://jeongukdaeri.kr/sitemap-history.xml'),'standalone history index remains advertised');
 assert.ok(server.includes("const historySitemapMatch=pathname.match("),'history shard route must exist');
 assert.ok(server.includes("if(segment>total)return respond(res,404"),'history shards must reject out-of-range requests');
});

test('dynamic sitemap retains cycling guide before 499-URL cutoff',()=>{
 const start=server.indexOf("if(pathname==='/sitemap.xml')");
 assert.ok(start>=0,'dynamic main sitemap handler must exist');
 const end=server.indexOf("const urls=[...new Set(focused)].slice(0,499)",start);
 assert.ok(end>start,'main sitemap URL limit must remain explicit');
 const focused=server.slice(start,end);
 for(const route of ['/route-taksong/','/route-taksong/centers/','/special/cycling-trail-transport/']){
  assert.ok(focused.includes("'"+route+"'"),'dynamic sitemap missing cycling route '+route);
 }
 assert.ok(focused.indexOf("'/route-taksong/centers/'")<focused.indexOf('...provinceRegions.flatMap('),
  'cycling center guide must precede province and locality expansion');
 assert.ok(focused.indexOf("'/special/cycling-trail-transport/'")<focused.indexOf('...provinceRegions.flatMap('),
  'cycling service guide must precede province and locality expansion');
});

test('automobile delivery service guides precede province expansion in dynamic sitemap',()=>{
 const start=server.indexOf("if(pathname==='/sitemap.xml')");
 const end=server.indexOf("const urls=[...new Set(focused)].slice(0,499)",start);
 assert.ok(start>=0&&end>start,'dynamic sitemap source must be present');
 const focused=server.slice(start,end);
 const province=focused.indexOf('...provinceRegions.flatMap(');
 assert.ok(province>0,'province expansion must exist');
 for(const route of [
  '/service/taksong/','/service/taksong-purpose/','/service/long-distance-taksong/','/service/heavy-truck-taksong/',
  '/taksong/types/','/taksong/jeju/','/reviews/taksong/','/fare/',
  '/business/rental-car/','/business/used-car/','/business/auction/','/business/export-port/'
 ]){
  const index=focused.indexOf("'"+route+"'");
  assert.ok(index>=0&&index<province,'priority automobile delivery guide missing or delayed: '+route);
 }
});

test('priority taksong locality discovery uses real legal regions before broad expansion',()=>{
 const start=server.indexOf("if(pathname==='/sitemap.xml')");
 const end=server.indexOf("const urls=[...new Set(focused)].slice(0,499)",start);
 assert.ok(start>=0&&end>start,'dynamic sitemap handler exists');
 const focused=server.slice(start,end);
 const first=focused.indexOf("'부산광역시','대구광역시','울산광역시','세종특별자치시'");
 const province=focused.indexOf('...provinceRegions.flatMap(');
 assert.ok(first>=0&&first<province,'priority taksong localities must precede broad province list');
 assert.ok(focused.includes(".map(name=>regionByFullName.get(name)).filter(Boolean).map(r=>servicePath(r,'taksong'))"),
  'priority taksong regions must resolve official regions, never invent URL slugs');
 for(const name of ['경상남도 창원시','경상남도 진주시','경상북도 김천시','강원특별자치도 원주시','전라남도 나주시']){
  assert.ok(focused.includes("'"+name+"'"),'missing priority innovation-city taksong '+name);
 }
});


test('local service-center taksong discovery links to the purpose-specific handover guide',()=>{
 const {relatedLinks,renderRelatedLinks}=require('../lib/regional-related-navigation.cjs');
 assert.ok(server.includes("require('./lib/regional-related-navigation.cjs').renderRelatedLinks(info,kind,esc)"),
  'real regional renderer must use the tested shared navigation');
 assert.ok(server.includes('relatedNavigation+'),'rendered navigation must be included in the actual regional HTML');
 const purpose='/service/taksong-purpose/';
 for(const info of [undefined,{kind:'taksong',related:'/service/taksong/'},{kind:'taksong',related:purpose},{kind:'taksong',related:'/business/export-port/'}]){
  const links=relatedLinks(info,'taksong');
  assert.equal(links.filter(([url])=>url===purpose).length,1,'purpose-specific handover destination must remain directly linked once');
  const html=renderRelatedLinks(info,'taksong',String);
  assert.match(html,/<a href="\/service\/taksong-purpose\/">[^<]+<\/a>/);
  if(info?.related===purpose)assert.equal(links[0][0],purpose,'editorially selected purpose must remain first');
 }
});

test('vehicle guide navigation does not promise removed promotional images',()=>{
 assert.ok(server.includes('차종·차량 크기와 출발지·도착지, 희망 인수 시각을 알려주시면 차량 이동 조건을 상담합니다.'),
  'vehicle guide must explain available booking information');
 assert.ok(!server.includes('차종별 소개 이미지를 확인하세요'),
  'vehicle guide must not promise images that are intentionally hidden');
});

test('vehicle guide includes actionable handover details without promotional imagery',()=>{
 for(const phrase of ['차량의 정확한 주차 위치','차량 키 전달 방법','시동·주행 가능 상태','정비 입출고나 렌트카 반납']){
  assert.ok(server.includes(phrase),'missing handover information: '+phrase);
 }
 assert.ok(server.includes("kind==='taksong'?'자동차탁송 인수·인계 전 확인':'대리운전 출발 전 확인'"),
  'vehicle guide heading must reflect the actual service');
});

test('chauffeur and taksong vehicle guides use distinct operational checklists',()=>{
 assert.ok(server.includes("kind==='taksong'?'<ol><li>차량의 정확한 주차 위치"),
  'taksong-only handover checklist must be conditional');
 assert.ok(server.includes(":'<ol><li>출발지의 정확한 위치와 주차장 출입 방법"),
  'chauffeur checklist must describe driver pickup rather than vehicle delivery');
});

test('vehicle guide introduction uses service-specific pickup terminology',()=>{
 assert.ok(server.includes("kind==='taksong'?'차량 인수·인계 조건과 예약 준비사항':'출발지·목적지와 기사 호출 전 확인사항'"));
 assert.ok(server.includes("kind==='taksong'?'차종·차량 크기와 출발지·도착지, 희망 인수 시각"));
 assert.ok(server.includes(":'차종과 출발지·목적지, 희망 출발 시각"));
});

test('booking journey labels distinguish vehicle handover from chauffeur pickup',()=>{
 assert.ok(server.includes("isT?'차량 인수·인계와 예약 준비':'출발지 확인과 기사 호출 준비'"),
  'service journey must use service-specific booking language');
});

test('national reservation guide does not reuse vehicle handover instructions for chauffeur',()=>{
 assert.ok(server.includes("isT?'<ol><li>차량이 있는 출발지의 정확한 주소와 주차 위치"));
 assert.ok(server.includes(":'<ol><li>기사와 만날 출발지 주소 및 주차 위치"));
 assert.ok(server.includes('차종·동승 인원과 차량 특이사항'));
});

test('national taksong hub builds priority city links from canonical region paths',()=>{
 for(const city of ['세종','창원','대전','속초','강릉']){
  assert.ok(server.includes("['"+city+"',"),'missing priority city: '+city);
 }
 assert.ok(server.includes("servicePath(r,'taksong')"),'priority city links must use canonical region paths');
 assert.ok(server.includes("if(!r)throw Error('Missing canonical priority taksong region: '+full)"),
  'missing official city data must fail loudly rather than silently drop links');
 assert.ok(!server.includes("regions.find(x=>x.name===name+'시'"),
  'ambiguous city-name fallback must never choose the wrong province');
});

test('history sitemaps publish canonical ride URLs only while preserving original records',()=>{
 const duplicates=JSON.parse(fs.readFileSync(path.join(root,'data/seo-history-duplicates.json'),'utf8')).canonicalById;
 assert.ok(Object.keys(duplicates).length>0,'duplicate mappings should be evaluated');
 assert.ok(server.includes("const indexableHistoricalRides=historicalRides.filter("),'sitemap-specific canonical ride list must exist');
 assert.ok(server.includes("!historyCanonicalById[x.id]||historyCanonicalById[x.id]===x.id"),'noncanonical originals must be excluded from discovery');
 assert.ok(server.includes("indexableHistoricalRides.slice((segment-1)*500,segment*500)"),'history sitemap shards must use filtered canonical records');
 assert.ok(server.includes("const historicalRides=(Array.isArray(rides)?rides:[]).map("),'original ride dataset must remain intact');
});

test('primary taksong and recruitment titles retain the approved search intent',()=>{
 const pages=JSON.parse(fs.readFileSync(path.join(root,'data/seo-pages.json'),'utf8')).pages;
 const titles=new Map(pages.map(p=>[p.path,p.title]));
 assert.equal(titles.get('/taksong/'),'전국 자동차탁송 비용 조회 | 출발·도착 예상요금·예약');
 assert.equal(titles.get('/recruit/taksong/'),'탁송기사모집 · 자동차탁송기사 지원 | 전국대리운전');
 assert.equal(titles.get('/recruit/daeri/'),'대리기사모집 · 대리운전기사 지원 | 전국대리운전');
 assert.ok(server.includes("r.full_name==='울산광역시'?'울산탁송｜자동차탁송·빠른배차·예약배차'"),'Ulsan title override must remain');
 assert.ok(server.includes("r.full_name==='세종특별자치시'?'세종탁송｜장거리 차량탁송·거리조회·예약'"),'Sejong title override must remain');
});

test('national commercial keywords and recruitment hubs stay in priority discovery',()=>{
 const priority=fs.readFileSync(path.join(root,'sitemap-priority.xml'),'utf8');
 const paths=['/taksong/','/daeri/','/taksong/daegu/','/taksong/ulsan/','/taksong/sejong/',
              '/daeri/daegu/','/daeri/ulsan/','/daeri/sejong/','/recruit/taksong/','/recruit/daeri/'];
 for(const p of paths){
  const url='<loc>https://jeongukdaeri.kr'+p+'</loc>';
  assert.equal(priority.split(url).length-1,1,'Expected one canonical nationwide priority URL: '+p);
 }
 assert.ok(server.includes("'/recruit/daeri/','/recruit/taksong/'"),'Dynamic priority should retain recruitment hubs');
});

test('dynamic priority sitemap puts nationwide commercial-intent pages before regional inventories',()=>{
 const at=server.indexOf("if(pathname==='/sitemap-priority.xml')");
 assert.ok(at>=0,'dynamic priority sitemap handler required');
 const block=server.slice(at,server.indexOf("if(pathname==='/sitemap-daeri.xml'",at));
 assert.ok(block.includes("const nationwideCommercialPriority=['대구광역시','울산광역시','세종특별자치시']"),'metro focus routes must use real legal regions');
 assert.ok(block.includes("servicePath(r,'taksong'),servicePath(r,'daeri')"),'metro routes must use canonical service paths');
 const early=block.indexOf("const urls=['/','/taksong/','/daeri/','/service/taksong/','/service/long-distance-taksong/','/recruit/taksong/','/recruit/daeri/',...nationwideCommercialPriority");
 assert.ok(early>=0,'national taksong, recruitment and metro intent URLs must lead discovery sitemap');
 assert.ok(early<block.indexOf('...nationwideProvinceHubs'),'national intent URLs must precede province inventory');
});

test('verified regional discovery uses completed source records, canonical pages and stays in sitemap-all',()=>{
 const start=server.indexOf("if(pathname==='/sitemap-verified-regions.xml')");
 assert.ok(start>=0,'verified-region sitemap route is missing');
 const code=server.slice(start,server.indexOf("if(pathname==='/sitemap-history.xml'",start));
 assert.ok(code.includes("verifiedBroadRegionServiceKeys(regions,indexableHistoricalRides,matchingHistoryRegion,PROVINCE_ALIASES)"),'canonical archived records must support discovery');
 assert.ok(code.includes('publishedCaseEntries.map')&&code.includes('verifiedBroadRegionServiceKeys(regions,publishedEvidence,matchingHistoryRegion,PROVINCE_ALIASES)'),'published completed records use the same geographic discovery rules');
 const evidenceHelper=fs.readFileSync(path.join(root,'lib/verified-broad-region-evidence.js'),'utf8');
 assert.ok(evidenceHelper.includes("match(ride,region,regions)"),'geographic evidence must use the same original matcher');
 assert.ok(evidenceHelper.includes("ride.departure==='지역 비공개'"),'privacy exclusions must remain enforced');
 assert.ok(code.includes("verifiedKeys.has(kind+'|'+r.full_name)"),'candidate results must be mapped back to legal region identities');
 assert.ok(code.includes("['시도','시','군','구'].includes(r.level)"),'avoid village-scale templated pages');
 assert.ok(code.includes("servicePath(r,kind)"),'use canonical region routing');
 assert.ok(server.slice(server.indexOf("const rootSitemaps="),server.indexOf("const historySitemapMatch=")).includes("'/sitemap-verified-regions.xml'"),'integrated sitemap must link new discovery supplement');
});

test('verified regional discovery is cached and linked from the root sitemap index',()=>{
 const start=server.indexOf("if(pathname==='/sitemap-verified-regions.xml')");
 const end=server.indexOf("if(pathname==='/sitemap-history.xml'",start);
 const block=server.slice(start,end);
 assert.ok(block.includes("sitemapCache.get(pathname)"),'repeated verified sitemap requests should reuse cached XML');
 assert.ok(block.includes("sitemapCache.set(pathname,xml)"),'verified region XML must be cached');
 const indexCode=server.slice(server.indexOf("const rootSitemaps="),server.indexOf("const historySitemapMatch="));
 assert.ok(indexCode.includes("'/sitemap-verified-regions.xml'"),'source-backed region sitemap stays discoverable through the root sitemap index');
});

test('national answer-first content is visible, useful and tied to real consultation',()=>{
 assert.ok(server.includes('id="national-taksong-direct-answer"'),'national taksong needs a direct-answer summary');
 assert.ok(server.includes('id="national-daeri-direct-answer"'),'national daeri needs a direct-answer summary');
 assert.ok(/const body=answerFirst\+[^;\n]*\+taksongTrustFirst\+/.test(server),'answer-first section must lead rendered national hubs');
 assert.ok(server.includes('24시 상담 안내는 전국 모든 지역의 즉시 배차 보장을 의미하지 않습니다'),'do not promise universal dispatch');
 assert.ok(server.includes('/reviews/history/?kind=taksong'),'cite actual completed taksong records in visible answer');
 assert.ok(server.includes('/fare/?service=daeri'),'include actual fare lookup');
});

test('regional AEO direct answers cover all nationwide administrative levels without artificial indexability',()=>{
 const answer=fs.readFileSync(path.join(root,'lib/regional-answer-v2.cjs'),'utf8');
 assert.ok(server.includes("require('./lib/regional-answer-v2.cjs').render("),'shared answer module must be wired into the real regional renderer');
 assert.ok(answer.includes("['시도','시','군','구','읍','면','동','리'].includes(r.level)"),'all existing administrative levels need visible region answers');
 assert.ok(answer.includes("const regionalAnswerEditorial=priorityByKey.get(kind+'|'+r.full_name)")&&answer.includes("const regionalAnswerFocus=focus50Info?.bookingBody || focus50Info"),'first-screen local answers must use reviewed regional content before fallbacks');
 assert.ok(answer.includes("r.level==='시도'?'시·군·구별 출발 위치")&&answer.includes("['시','군','구'].includes(r.level)"),'fallback answer text must still distinguish province city and neighborhood conditions');
 assert.ok(answer.includes('외곽이나 심야에는 배차가 제한될 수 있습니다'),'sparse rural locality guidance must not promise instant dispatch');
 assert.ok(answer.includes('id="regional-direct-answer"'),'indexable region answers should be visible in HTML');
 assert.ok(server.includes("const rendered=layout(searchTitle,searchDesc,regionalAnswerFirst+"),'direct answer should lead the regional content');
 assert.ok(answer.includes("' · 당시 '+esc(leadRide.fare)")&&answer.includes('이 구간 현재 예상요금 조회'),'past completed ride fares cannot be presented as current quotes');
 assert.ok(answer.includes('const regionalRideLead=leadRide?')&&server.includes('지역 비공개'),'show regional evidence only when a public ride exists');
});

test('favicon is retained and served as a valid crawlable icon instead of deleting its URL',async()=>{
 const {handlePublicImage,publicImages}=require('../lib/public-image-assets.cjs');
 const entry=server.indexOf('if(handlePublicImage(req,res,pathname,ROOT))return;');
 assert.ok(entry>=0&&entry<server.indexOf('const hostDecision=canonicalHostDecision(req,u,pathname)'), 'favicon must bypass application redirects');
 assert.deepEqual(publicImages.get('/favicon.ico'),{file:'favicon.ico',type:'image/x-icon'});
 const listener=require('node:http').createServer((req,res)=>{
  if(!handlePublicImage(req,res,new URL(req.url,'http://localhost').pathname,root)){
   res.writeHead(404);res.end();
  }
 });
 await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
 try{
  const url='http://127.0.0.1:'+listener.address().port+'/favicon.ico';
  for(const method of ['GET','HEAD']){
   const response=await fetch(url,{method,redirect:'manual'});
   assert.equal(response.status,200);
   assert.equal(response.headers.get('location'),null);
   assert.equal(response.headers.get('content-type'),'image/x-icon');
   assert.match(response.headers.get('cache-control'),/public, max-age=[1-9][0-9]*/);
   const bytes=Buffer.from(await response.arrayBuffer());
   if(method==='GET')assert.deepEqual(bytes,fs.readFileSync(path.join(root,'favicon.ico')));
   else assert.equal(bytes.length,0);
  }
 }finally{listener.close();}
});

test('nationwide coverage exposes crawlable region and original ride links only with evidence',()=>{
 assert.ok(server.includes('id="verified-coverage-crawl-links"'),'nationwide hub must have visible crawlable evidence links');
 assert.ok(server.includes("const ride=indexableHistoricalRides.find(x=>x.service===p.kind"),'region links must be grounded in completed immutable records');
 assert.ok(server.includes("matchingHistoryRegion(x,r,regions)"),'rides must match canonical administrative region');
 assert.ok(server.includes("'+cards+'</div></section>'+verifiedCoverageHtml"),'evidence links must appear in nationwide HTML');
 assert.ok(server.includes("encodeURIComponent(x.ride.id)"),'original completed record must have a direct crawlable URL');
 assert.ok(server.includes("}).slice(0,36)"),'limit hub links to avoid indiscriminate mass linking');
});

test('national commercial hubs link only canonical evidence-backed regional rides',()=>{
 assert.ok(server.includes("const evidenceByService=Object.freeze("),'evidence must be derived from immutable ride inventory');
 assert.ok(server.includes("indexableHistoricalRides.find(x=>x.service===kind"),'only canonical records for the correct service');
 assert.ok(server.includes("!usedRides.has(x.id)"),'do not list duplicate records');
 assert.ok(server.includes("records.length>=12"),'limit nationwide hub outbound link count');
 assert.ok(server.includes('id="national-verified-history-links"'),'visible server-rendered national evidence section');
 assert.ok(/const body=answerFirst\+(?:nationwidePlaceIntentLinks\(kind\)\+)?nationwideEvidenceSection\(kind\)\+/.test(server),'both national commercial hubs must expose real evidence near top');
 assert.ok(server.includes("encodeURIComponent(ride.id)"),'link directly to canonical source ride detail');
});

test('nationwide place intent discovery covers requested airport valley beach and Gyeonggi searches',()=>{
 for(const word of ['백운계곡대리운전','포천영북면대리운전','산정호수대리운전','남한산성대리운전','인천공항대리운전','인천공항탁송','인구대리운전','인구해변대리운전','가평현리대리운전','가평설악대리운전','포천일동대리운전','포천이동대리운전']){
  assert.ok(server.includes(word),'missing requested local search phrase '+word);
 }
 for(const word of ['대천해수욕장대리운전','전주한옥마을대리운전','해운대대리운전','경주보문단지대리운전','여수돌산대리운전','제주공항탁송']){
  assert.ok(server.includes(word),'missing nationwide intent region '+word);
 }
 assert.ok(server.includes('const body=answerFirst+nationwidePlaceIntentLinks(kind)+'),'both national service hubs must expose nationwide place links');
 assert.ok(server.includes('regionByFullName.get(full)'),'place links must resolve known canonical administrative pages');
 assert.ok(server.includes('해당 장소에 기사가 상주한다거나 현재 배차가 확정됐다는 뜻이 아닙니다'),'do not fabricate local dispatch presence');
});

test('nationwide beach and Incheon coastal search intents resolve to existing region links',()=>{
 for(const term of ['영종도탁송','강화도탁송','을왕리대리운전','을왕리해수욕장대리운전','삼목항대리운전','구읍뱃터대리운전','동막해수욕장대리운전','민머루해수욕장대리운전']){
  assert.ok(server.includes("'"+term+"'"),'required user keyword missing: '+term);
 }
 for(const term of ['꽃지해수욕장대리운전','무창포해수욕장대리운전','선유도해수욕장대리운전','낙산해수욕장대리운전','광안리해수욕장대리운전','영일대해수욕장대리운전','구조라해수욕장대리운전','함덕해수욕장대리운전']){
  assert.ok(server.includes("'"+term+"'"),'nationwide beach keyword missing: '+term);
 }
 assert.ok(server.includes("regionByFullName.get(full)"),'beach keyword must link to existing administrative region');
 assert.ok(server.includes("servicePath(r,service)"),'beach keywords cannot point to synthetic keyword URLs');
 assert.ok(server.includes('기사가 상주한다거나 현재 배차가 확정됐다는 뜻이 아닙니다'),'no unsupported immediate dispatch claims');
});

test('previously exposed Jegi-dong taksong remains discoverable without all-locality expansion',()=>{
 const target='https://jeongukdaeri.kr/taksong/seoul/dongdaemun-gu/jegi-dong/';
 for(const name of ['sitemap.xml','sitemap-priority.xml']){
  const xml=fs.readFileSync(path.join(root,name),'utf8');
  assert.equal(xml.split('<loc>'+target+'</loc>').length-1,1,name+' one canonical URL');
 }
 const priority=server.slice(server.indexOf("if(pathname==='/sitemap-priority.xml')"),server.indexOf("if(pathname==='/sitemap-daeri.xml')"));
 const main=server.slice(server.indexOf("if(pathname==='/sitemap.xml')"),server.indexOf("const intentMatch=",server.indexOf("if(pathname==='/sitemap.xml')")));
 assert.ok(priority.includes("'/taksong/seoul/dongdaemun-gu/jegi-dong/'"),'dynamic priority sitemap');
 assert.ok(main.includes("'/taksong/seoul/dongdaemun-gu/jegi-dong/'"),'dynamic primary sitemap');
 assert.ok(server.includes("...['city','county','district'].map"),'city/county/district URL-set feeds remain listed once');
 assert.ok(!server.slice(server.indexOf("const rootSitemaps="),server.indexOf("const historySitemapMatch=")).includes("'/sitemap-localities-province.xml'"),'province routes already have priority-feed ownership');
});

test('CTR read-only guard recognizes separate national fare and service-center handover intent',()=>{
 const {titleMatchesIntent}=require('../scripts/audit-live-taksong-ctr-intent-20261117.cjs');
 assert.equal(titleMatchesIntent('전국 자동차탁송 요금·실제 운행후기 | 스마트24','national'),true);
 assert.equal(titleMatchesIntent('차량탁송 예약·인수인계 | 정비센터 입고·출고 안내','service'),true);
 assert.equal(titleMatchesIntent('정비센터 홈페이지','service'),false);
 assert.equal(titleMatchesIntent('전국 자동차탁송 후기','national'),false,'national page still needs price intent');
});


test('regional lower evidence uses the same public sample as booking panel, not archive-only absence',()=>{
 const {renderLocalityRideEvidence}=require('../lib/locality-evidence-guide-20261127.cjs');
 const escapeHtml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 const rows=[{url:'/reviews/verified/example-case/',departure:'지역 A',destination:'지역 B',date:'2026-11-20',fare:'50,000원'}, {url:'/reviews/history/excel-0123/',departure:'지역 B',destination:'지역 C',date:'2026-11-19',fare:'40,000원'}];
 const html=renderLocalityRideEvidence(rows,escapeHtml);
 assert.ok(html.includes(rows[0].url)&&html.includes(rows[1].url));
 assert.ok(html.includes('당시 요금 50,000원'));
 assert.ok(!html.includes('현재 확인되지 않습니다'));
 assert.ok(renderLocalityRideEvidence([],escapeHtml).includes('현재 확인되지 않습니다'));
 assert.ok(!renderLocalityRideEvidence([{...rows[0],url:'https://other.example/'}],escapeHtml).includes('other.example'));
 assert.ok(!renderLocalityRideEvidence([{...rows[0],destination:'지역 비공개'}],escapeHtml).includes(rows[0].url));
 assert.ok(server.includes("publicEvidenceFor:(r,kind)=>regionalPublicEvidence(r,kind,cachedRegionalRideLookups(r,kind).matches,regionalServiceEvidence(r,kind))"));
});


test('national long-distance taksong and corporate pages answer the customer intent with consistent source-backed schema',()=>{
 const {normalizeSeoHead}=require('../lib/seo-head-guard.cjs');
 const owners=require('../data/sitemap-url-owners.json');
 for(const route of ['/service/long-distance-taksong/','/service/corporate/']){
  const raw=fs.readFileSync(path.join(root,route.slice(1),'index.html'),'utf8'),html=normalizeSeoHead(raw);
  const url='https://jeongukdaeri.kr'+route,title=html.match(/<title>([^<]+)<\/title>/)[1],desc=html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.ok(owners[route]);assert.ok([...desc].length<=80);assert.equal((html.match(/<h1\b/g)||[]).length,1);assert.ok(html.includes('rel="canonical" href="'+url+'"'));
  assert.ok(html.includes('property="og:title" content="'+title+'"'));assert.ok(html.includes('property="og:description" content="'+desc+'"'));
  const schemas=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const d=JSON.parse(m[1]);return d['@graph']||[d]});
  const pages=schemas.filter(x=>x['@type']==='WebPage'),services=schemas.filter(x=>x['@type']==='Service');
  assert.equal(pages.length,1);assert.equal(pages[0].url,url);assert.equal(pages[0].name,title);assert.equal(pages[0].description,desc);assert.equal(services.length,1);assert.equal(services[0].url,url);assert.equal(services[0].provider.telephone,'1811-4294');assert.ok(!services[0].offers&&!services[0].aggregateRating);
  assert.ok(html.includes('href="/fare/?service='+(route.includes('taksong')?'taksong':'daeri')+'"'));
  if(route.includes('taksong')){assert.ok(html.includes('표본 13건'));assert.equal((html.match(/data-evidence-case="/g)||[]).length,13);assert.ok(html.includes('전국 전체 평균이나 현재 확정요금이 아닙니다.'));}else{assert.ok(html.includes('법인 거래에는 전자세금계산서를 발행합니다.'));assert.ok(html.includes('후불 계약·월별 정산·영수증 제공은 사전 협의'));assert.ok(html.includes('일반 완료 운행기록은 법인 계약 운행이 확인된 경우에만 법인 실적으로 구분합니다.'));}
 }
});


test('national lodging aliases route to existing service-specific pages',()=>{
 const map=server.match(/const placeSearchTargets=new Map\(\[[\s\S]*?\]\);/);
 assert.ok(map,'shared place search map exists');
 const lines=server.split('\n').filter(line=>/^\s*const (place=normalized|placeTaksong=|placeTaksongCategory=|placeTarget=)/.test(line));
 assert.equal(lines.length,4);
 const resolve=new Function('normalized',map[0]+'\n'+lines.join('\n')+'\nreturn placeTarget;');
 for(const lodging of ['호텔','관광호텔','모텔','콘도','숙박시설','숙소','펜션','팬션','리조트','풀빌라'])
  for(const prefix of ['','전국'])
   for(const suffix of ['대리운전','대리','탁송','자동차탁송','차량탁송'])
    assert.equal(resolve(prefix+lodging+suffix),suffix.includes('탁송')?'/taksong/activities/stay/':'/daeri/activities/stay/',prefix+lodging+suffix);
 assert.equal(resolve('캠핑장탁송'),'/taksong/activities/camping/');
 assert.equal(resolve('서울호텔대리운전'),undefined,'regional search is handled separately');
});


test('national tourism, coastal and fishing aliases preserve service destinations',()=>{
 const map=server.match(/const placeSearchTargets=new Map\(\[[\s\S]*?\]\);/);
 assert.ok(map);
 const lines=server.split('\n').filter(line=>/^\s*const (place=normalized|placeTaksong=|placeTaksongCategory=|placeTarget=)/.test(line));
 assert.equal(lines.length,4);
 const resolve=new Function('normalized',map[0]+'\n'+lines.join('\n')+'\nreturn placeTarget;');
 const groups=[{"k":["유원지","관광명소","관광지","유명관광지"],"d":"/daeri/activities/leisure/","t":"/taksong/activities/leisure/"},{"k":["계곡","계곡유원지"],"d":"/daeri/activities/valley/","t":"/taksong/activities/valley/"},{"k":["캠핑장","오토캠핑장","야영장","야영지","글램핑","글램핑장"],"d":"/daeri/activities/camping/","t":"/taksong/activities/camping/"},{"k":["해수욕장","해변","바닷가"],"d":"/coast/","t":"/places/%ED%95%B4%EC%88%98%EC%9A%95%EC%9E%A5/"},{"k":["항구","항만","포구","항","포","어항","여객선터미널"],"d":"/coast/","t":"/places/%ED%95%AD%EA%B5%AC/"},{"k":["낚시터","낙시터","바다낚시터","민물낚시터","낚시출항지"],"d":"/places/낚시터/","t":"/places/%EB%82%9A%EC%8B%9C%ED%84%B0/"}];
 for(const g of groups)for(const k of g.k)for(const prefix of ['','전국'])
  for(const suffix of ['대리','대리운전','탁송','자동차탁송','차량탁송'])
   assert.equal(resolve(prefix+k+suffix),suffix.endsWith('탁송')?g.t:g.d,prefix+k+suffix);
 assert.equal(resolve('강릉해변대리운전'),undefined,'locality resolution remains separate');
 assert.equal(resolve('호텔탁송'),'/taksong/activities/stay/','previous lodging aliases preserved');
});


test('exact commercial search variants reach existing pages and leave unrelated/local intent intact',()=>{
 const start=server.indexOf('const commercialPlaceIntentGroups=');
 const end=server.indexOf('const placeSearchTargets=new Map([',start);
 assert.ok(start>=0&&end>start);
 const resolve=new Function(server.slice(start,end)+'\nreturn commercialPlaceIntentTarget;')();
 const groups=[["daeri","/service/corporate/",["회식","회사회식","기업회식","단체회식","워크숍","워크샵","기업행사","송년회","신년회","망년회"]],["daeri","/daeri/activities/food/",["한정식","한정식집","고깃집","고기집","갈비집","일식집","중식당","한식당","회식장소","상업지역","상권","먹자골목"]],["taksong","/business/#industrial-logistics",["산업단지","국가산업단지","공업단지","공장","공장단지","물류센터","복합물류센터","물류단지","자동차출고센터","차량보관소","차량보관센터","물류창고"]],["taksong","/business/auction/",["자동차경매장","중고차경매장","경매장","공매장","자동차공매장","낙찰차량","경매차량","경매장출고","경매장입고"]],["taksong","/business/used-car/",["중고차","중고차매매단지","자동차매매단지","매매단지","매매상사","중고차딜러","중고차출고"]],["taksong","/business/export-port/",["수출단지","중고차수출단지","수출차량","수출업체","중고차수출업체","수출자동차","수출차","수출단지입고","항만수출차량"]]];
 for(const [kind,url,terms] of groups)for(const term of terms)for(const prefix of ['','전국'])
  for(const suffix of kind==='daeri'?['대리','대리운전']:['탁송','자동차탁송','차량탁송'])
   assert.equal(resolve(prefix+term+suffix),url,prefix+term+suffix);
 for(const query of ['산업단지','서울회식대리운전','오산경매장탁송','물류센터대리운전','회식탁송','수출차량가격','강릉해변대리운전'])
  assert.equal(resolve(query),null,query);
 assert.ok(server.includes('||usedCarBuyerTarget||commercialPlaceIntentTarget(normalized)||serviceCenterTaksong.find(normalized)||nicheCommercialIntents.resolve(searchIntent)'));
 const niche=require('../lib/niche-commercial-intents-20261229.cjs');
 assert.equal(niche.resolve('수출차량보관장탁송세금계산서'),'/business/export-port/');
 assert.equal(niche.resolve('공장'),null);
 const business=fs.readFileSync(path.join(root,'business/index.html'),'utf8');
 assert.ok(business.includes('id="industrial-logistics"'));
 assert.ok(business.includes('href="/fare/?service=taksong"'));
});


test('fleet and repair search variants reuse existing destinations',()=>{
 const start=server.indexOf('const commercialPlaceIntentGroups='),end=server.indexOf('const placeSearchTargets=new Map([',start);
 const resolve=new Function(server.slice(start,end)+'\nreturn commercialPlaceIntentTarget;')();
 const groups=[["taksong","/service/taksong-purpose/#service-center-checklist",["서비스센터","자동차서비스센터","정비소","자동차정비소","공업사","자동차공업사","정비공장","서비스센터입고","서비스센터출고","정비소입고","정비소출고","수리완료차량","리콜차량","정기점검차량"]],["taksong","/business/rental-car/",["렌터카","렌트카","렌터카업체","렌트카업체","렌터카회송","렌트카회송","렌터카반납","렌트카반납","렌터카고객인도","사고대차","보험사사고대차","대차차량","대차차량회수","대차차량반납"]],["taksong","/business/rental-car/#capital-returns",["장기렌터카반납","장기렌트카반납","장기렌트반납","리스반납","리스차량반납","캐피탈반납","캐피탈차량반납","만기반납차량"]],["taksong","/business/scrapyard/",["폐차장","자동차폐차장","폐차업체","폐차장입고","폐차차량","폐차예정차량","폐차장매입차량","폐차장낙찰차량"]],["taksong","/business/scrapyard/#scrapyard-partnership",["폐차장정기","폐차업체정기","폐차장협력","폐차업체협력"]]];
 for(const [,url,terms] of groups)for(const term of terms)for(const prefix of ['','전국'])
  for(const suffix of ['탁송','자동차탁송','차량탁송'])assert.equal(resolve(prefix+term+suffix),url,prefix+term+suffix);
 for(const q of ['렌터카','서울폐차장탁송','제주렌터카예약','서비스센터대리운전'])assert.equal(resolve(q),null,q);
 const lines=server.split('\n').filter(x=>/^\s*const (inspectionIntent|generalInspection|heavyInspection|inspectionTarget)=/.test(x));
 assert.equal(lines.length,4);
 const inspect=new Function('inspectionQuery',lines.join('\n')+'\nreturn inspectionTarget;');
 const fixture={"terms":["자동차정기검사대행","자동차종합검사대행","자동차구조변경검사대행","자동차검사소탁송","정기검사탁송","종합검사탁송","자동차검사탁송","자동차검사입고탁송","검사장탁송","구조변경검사소탁송","튜닝검사소탁송"],"general":["","승용차","수입차","전기차","캠핑카"],"heavy":["대형화물차","대형트럭","상용차","트럭","화물차","특장차","25톤윙바디","5톤냉동탑차","추레라헤드","냉동차"]};
 for(const [types,url] of [[fixture.general,'/service/taksong-purpose/#vehicle-inspection-tuning-20261215'],[fixture.heavy,'/service/heavy-truck-taksong/#heavy-truck-inspection-tuning-20261215']])
  for(const type of types)for(const term of fixture.terms)for(const prefix of ['','전국'])assert.equal(inspect(prefix+type+term),url,prefix+type+term);
 for(const q of ['자동차검사비용','서울자동차검사대행','자동차검사대리운전','폐차장대리운전'])assert.equal(inspect(q),null,q);
});
test('registered service-center topics support booking and handover variants without new URLs',()=>{
 const {createServiceCenterTaksong}=require('../lib/service-center-taksong.cjs');
 const data=JSON.parse(fs.readFileSync(path.join(root,'data/service-center-keywords-20261117.json'),'utf8'));
 const code=server.slice(server.indexOf('const importBrands='),server.indexOf('const vehicleTopics='));
 const brands=new Function(code+'\nreturn {importBrands,domesticBrands};')();
 const map=new Map([...brands.importBrands.map(x=>[x+'서비스센터탁송',{category:'수입차 서비스센터 탁송'}]),...brands.domesticBrands.map(x=>[x+'서비스센터탁송',{category:'국산차 서비스센터 탁송'}]),['블루핸즈탁송',{category:'현대 블루핸즈 탁송'}],['기아오토큐탁송',{category:'기아 오토큐 탁송'}]]);
 const pathFor=name=>'/existing/'+name+'/';
 const engine=createServiceCenterTaksong({data,vehicleTopicMap:map,vehicleTopicPath:pathFor,esc:String,compact:x=>String(x).replace(/\s+/g,'')});
 const suffixes=['탁송','입고탁송','출고탁송','입출고탁송','수리완료탁송','정비입고탁송','정비출고탁송','정기점검탁송','리콜탁송','픽업탁송','딜리버리탁송','탁송예약','탁송비용','탁송요금조회','자동차탁송','차량탁송'];
 for(const brand of [...brands.importBrands,...brands.domesticBrands])for(const prefix of ['','전국'])for(const suffix of suffixes)
  assert.equal(engine.find(prefix+brand+'서비스센터'+suffix),pathFor(brand+'서비스센터탁송'),brand+suffix);
 for(const q of ['서울벤츠서비스센터탁송','자동차수리비','벤츠서비스센터','가짜서비스센터입고탁송'])assert.equal(engine.find(q),null,q);
 assert.ok(engine.markup().includes('재규어서비스센터탁송'));
 assert.equal(engine.bookingKeywordCount,190,'previous booking aliases retained');
});


test('golf, executive, airport and island travel queries keep separate booking intents',()=>{
 const commercial=server.slice(server.indexOf('const commercialPlaceIntentGroups='),server.indexOf('const placeSearchTargets=new Map(['));
 const resolve=new Function(commercial+'\nreturn commercialPlaceIntentTarget;')();
 const groups=[["daeri","/service/golf/",["골프","골프장","골프장귀가","골프장예약","골프장장거리","골프장법인","골프장단체","골프라운딩","cc","골프장편도"]],["daeri","/service/corporate/#nationwide-ceo-daeri-booking-20261124",["프리미엄","고급","고급차","정장기사","정장","비흡연","비흡연기사","vip","vip의전","임원","대표이사","ceo","기업임원","의전"]],["taksong","/service/golf/#golf-car-transfer-20261204",["골프장","골프장차량회수","골프장자동차","골프장주차차량","골프장회송"]]];
 for(const [kind,url,terms] of groups)for(const term of terms)for(const prefix of ['','전국'])
  for(const suffix of kind==='daeri'?['대리','대리운전']:['탁송','자동차탁송','차량탁송'])assert.equal(resolve(prefix+term+suffix),url);
 const code=server.slice(server.indexOf('const nationwidePlaceIntent=['),server.indexOf('function nationwidePlaceIntentLinks'));
 const rows=new Function(code+'\nreturn nationwidePlaceIntent;')();
 const names=new Set(rows.filter(x=>x[0].includes('공항')).map(x=>x[2]));
 const folder=path.join(root,'data/legal-regions');
 const legal=new Set(fs.readdirSync(folder).filter(n=>/^\d{2}\.json$/.test(n)).flatMap(n=>JSON.parse(fs.readFileSync(path.join(folder,n),'utf8')).full_names));
 const regions=new Map([...names].map(name=>{assert.ok(legal.has(name),'registered region: '+name);return [name,{full_name:name}]}));
 const servicePath=(r,k)=>'/'+k+'/'+r.full_name+'/';
 const eng=new Function('regionByFullName','servicePath','esc',code+'\nreturn {airportPlaceIndex,airportIntentTarget,executiveDriverBookingTarget,airportRegionalBookingLinks};')(regions,servicePath,String);
 for(const [name,full] of eng.airportPlaceIndex)for(const prefix of ['','전국'])
  for(const [suffix,kind] of [['대리운전','daeri'],['대리','daeri'],['자동차탁송','taksong'],['차량탁송','taksong'],['탁송','taksong']])
   assert.equal(eng.airportIntentTarget(prefix+name+suffix),servicePath(regions.get(full),kind));
 const driver=[{"url":"/service/golf/#golf-driver-comparison-8","q":["골프장일일기사","골프장왕복기사","골프장왕복대리운전","골프장수행기사","골프장대기기사","골프장왕복예약","골프수행기사","골프장정장기사"]},{"url":"/service/corporate/#nationwide-ceo-daeri-booking-20261124","q":["정장기사","정장대리기사","비흡연대리기사","프리미엄대리기사","고급차대리기사","vip대리기사","임원대리기사","법인정장기사"]},{"url":"/service/daily-driver/","q":["vip수행기사","ceo수행기사","대표이사수행기사","임원수행기사","의전기사","출장동행기사","프리미엄일일기사","정장일일기사"]}];
 const islands=[{"url":"/fare/jeju/","q":["제주도탁송요금","제주도탁송비용","제주탁송비용","제주도차량선적비","제주도자동차선적비","육지제주탁송비용","목포제주탁송비용","목포항제주항탁송비용","육지제주차량탁송","목포제주차량탁송","제주도자동차탁송비용"]},{"url":"/taksong/jeju/","q":["제주육지탁송","제주도육지탁송","제주육지차량탁송","제주목포탁송","제주항목포항탁송","제주육지탁송비용","제주목포탁송비용","제주도차량선적","제주도자동차선적","제주도탁송예약","제주도차량탁송예약"]}];
 for(const {url,q} of driver)for(const name of q)for(const prefix of ['','전국'])assert.equal(eng.executiveDriverBookingTarget(prefix+name),url);
 for(const {url,q} of islands)for(const name of q)for(const prefix of ['','전국'])assert.equal(eng.airportIntentTarget(prefix+name),url);
 for(const term of ['공항','공항장기주차','공항차량인수','공항픽업','공항주차장','공항새벽예약'])for(const prefix of ['','전국'])
  for(const suffix of ['대리','대리운전','탁송','자동차탁송','차량탁송'])assert.equal(eng.airportIntentTarget(prefix+term+suffix),'/blog/guides/airport-terminal-parking/');
 for(const [,r] of regions)for(const kind of ['daeri','taksong'])assert.ok(eng.airportRegionalBookingLinks(r,kind).includes('/fare/?service='+kind));
 assert.equal(eng.airportRegionalBookingLinks({full_name:'경기도 오산시'},'daeri'),'');
 assert.equal(eng.airportIntentTarget('제주도탁송비용','daeri'),null);
 assert.equal(eng.airportIntentTarget('인천공항대리운전','taksong'),null);
 assert.equal(eng.executiveDriverBookingTarget('정장기사','taksong'),null);
 assert.equal(eng.airportIntentTarget('공항주차요금'),null);
 assert.equal(eng.airportIntentTarget('서울제주공항탁송'),null);
});

// Focus keywords are discoverability candidates, not automatic evidence for indexation.
test('final XML gate does not bypass village evidence for focus-list membership',()=>{
 const start=server.indexOf('   // Match the service sitemap and HTML evidence gate.');
 const end=server.indexOf('   const modified=verifiedPriorityLastmod',start);
 assert.ok(start>=0&&end>start);
 const gate=server.slice(start,end);
 assert.ok(gate.includes("r.level==='리'"));
 assert.ok(gate.includes('hasReviewedVillageServiceGuide(r,service[1])'));
 assert.ok(gate.includes('priorityByKey.has'));
 assert.ok(gate.includes('regionalServiceEvidence(r,kind).length'));
 assert.ok(gate.includes('publicRides.some'));
 assert.ok(!gate.includes('!focus50ByKey.has'),'a focused but source-empty noindex village must not pass');
});

test('priority discovery audit counts unassigned, unresolved and reviewed candidates separately',()=>{
 const start=server.indexOf('function priorityRegionDiscoveryAudit(');
 const end=server.indexOf('function publicSiteQuality(){',start);
 assert.ok(start>=0&&end>start);
 const audit=require('node:vm').runInNewContext(server.slice(start,end)+';priorityRegionDiscoveryAudit');
 const rows=[
  {region:'경기도 A',kind:'daeri',topic:'a',pickup:'b',handover:'c',localEvidenceReviewed:true},
  {region:'경기도 B',kind:'taksong',topic:'a',pickup:' b ',handover:'c',localEvidenceReviewed:true},
  {region:'경기도 C',kind:'taksong',bookingBody:{topic:'x',pickup:'y',handover:'z'}},
  {region:'unknown',kind:'daeri'}
 ];
 const regions=new Map(['A','B','C'].map((name,i)=>['경기도 '+name,{full_name:'경기도 '+name,slug:name,level:i===0?'동':'리'}]));
 const result=audit(rows,regions,(r,k)=>'/'+k+'/'+r.slug+'/',{'/daeri/A/':'/sitemap-daeri.xml'});
 assert.equal(result.entries,4);
 assert.equal(result.assigned,1);
 assert.equal(result.unassigned,2);
 assert.equal(result.unresolved,1);
 assert.equal(result.reviewedFlag,2);
 assert.equal(result.reviewedUnassigned,1);
 assert.equal(result.uniqueCanonicalPaths,3);
 assert.equal(result.byLevel['리'].unassigned,2);
 assert.equal(result.byService.taksong.unassigned,2);
 assert.equal(result.byProvince['경기도'].entries,3);
 assert.equal(result.byOwner['/sitemap-daeri.xml'],1);
 assert.equal(result.exactRepeatedBodyGroups,1);
 assert.equal(result.exactRepeatedBodyEntries,2);
 assert.ok(server.includes('priorityRegionDiscovery:priorityRegionDiscoveryAudit(focused,regionByFullName,servicePath,sitemapOwnerByPath)'));
});

test('fare quote results and booking contact stay immediately after form, before discovery navigation',()=>{
 const html=fs.readFileSync(path.join(root,'fare/index.html'),'utf8');
 const formEnd=html.indexOf('</form>',html.indexOf('id="quote-form"'));
 const result=html.indexOf('id="result" role="status"');
 const contact=html.indexOf('id="fare-consult-after-result-20261105"');
 const specialists=html.indexOf('id="fare-specialist-links-20261216"');
 assert.ok(formEnd>0&&formEnd<result&&result<contact&&contact<specialists);
 assert.equal((html.match(/id="result"/g)||[]).length,1);
 assert.ok(html.includes('<button id="fare-swap-direction" type="button"'));
});

test('fare direction swap and input changes invalidate old quote without an automatic provider request',()=>{
 const html=fs.readFileSync(path.join(root,'fare/index.html'),'utf8');
 const reset=html.match(/function resetQuoteForInput\(\)\{[\s\S]*?\n\}/)?.[0];
 const swap=html.match(/document\.getElementById\('fare-swap-direction'\)\.addEventListener\('click',\(\)=>\{[\s\S]*?\n\}\);/)?.[0];
 assert.ok(reset&&swap);
 const fields={from:{value:'서울',focus(){}},to:{value:'부산'}};
 let click,sync=0,aborts=0;
 const result={hidden:false,dataset:{quoteState:'success'},replaceChildren(){this.cleared=true}};
 const submit={disabled:true};
 const context={document:{getElementById(id){return id==='fare-swap-direction'?{addEventListener(type,cb){click=cb}}:fields[id]}},result,submit,syncFareHistoryLinks(){sync++},controller:{abort(){aborts++}}};
 const vm=require('node:vm');
 vm.runInNewContext('let quoteRevision=0,activeQuoteController=controller;'+reset+'\n'+swap,context);
 click();
 assert.equal(fields.from.value,'부산');assert.equal(fields.to.value,'서울');
 assert.equal(result.hidden,true);assert.equal(result.cleared,true);
 assert.equal(result.dataset.quoteState,undefined);assert.equal(submit.disabled,false);
 assert.equal(aborts,1);assert.equal(sync,1);
 assert.doesNotMatch(swap,/fetch\(|requestSubmit\(/);
 assert.ok(html.includes("resetQuoteForInput();syncFareHistoryLinks();"));
 assert.ok((html.match(/if\(revision!==quoteRevision\)return/g)||[]).length>=3);
 assert.ok(html.includes('if(revision===quoteRevision){activeQuoteController=null;submit.disabled=false}'));
});

test('golf, corporate and daily-driver pages expose service-specific one-way fare forms with distinct booking caveats',()=>{
 const routes={
  'service/golf/index.html':['golf-route-quote-20261227','왕복 일일기사·대기시간·식대·통행료'],
  'service/corporate/index.html':['corporate-route-quote-20261227','법인카드·후불·단체·월별 계약'],
  'service/daily-driver/index.html':['daily-driver-route-quote-20261227','일일기사·왕복·반복 출퇴근·대기 일정']
 };
 for(const [file,[id,caveat]] of Object.entries(routes)){
  const html=fs.readFileSync(path.join(root,file),'utf8');
  const start=html.indexOf('id="'+id+'"'),end=html.indexOf('</section>',start);
  assert.ok(start>=0&&end>start,file);
  const section=html.slice(start,end);
  assert.ok(section.includes('action="/fare/" method="get"'));
  assert.ok(section.includes('name="service" value="daeri"'));
  for(const field of ['from','to'])assert.ok(section.includes('name="'+field+'" required minlength="2" maxlength="150"'));
  assert.ok(section.includes('position:static'),'avoid floating submit control inherited from legacy CSS');
  assert.ok(section.includes(caveat)&&section.includes('href="tel:18114294"'));
  assert.doesNotMatch(section,/name="auto"|<script\b/i,'form navigation must not silently calculate a quote');
  const url='https://jeongukdaeri.kr/'+file.replace('index.html','');
  assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
  assert.ok(html.includes('rel="canonical" href="'+url+'"'));
  assert.ok(html.includes('property="og:url" content="'+url+'"'));
 }
});

test('golf and daily-driver primary menus use service canonical hubs; golf schema matches visible intent',()=>{
 for(const file of ['service/golf/index.html','service/daily-driver/index.html']){
  const html=fs.readFileSync(path.join(root,file),'utf8');
  assert.doesNotMatch(html,/href="\/special\/nationwide-daeri\/"[^>]*>전국대리운전<\/a>/);
  assert.doesNotMatch(html,/href="\/service\/taksong\/"[^>]*>전국자동차탁송<\/a>/);
  assert.match(html,/href="\/daeri\/"[^>]*>전국대리운전<\/a>/);
  assert.match(html,/href="\/taksong\/"[^>]*>전국자동차탁송<\/a>/);
 }
 const golf=fs.readFileSync(path.join(root,'service/golf/index.html'),'utf8');
 const scripts=[...golf.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 const graph=JSON.parse(scripts[0][1])['@graph'];
 const page=graph.find(node=>node['@type']==='WebPage');
 assert.equal(page.url,'https://jeongukdaeri.kr/service/golf/');
 assert.equal(page.name,golf.match(/<title>([^<]+)<\/title>/)[1]);
 assert.equal(page.description,golf.match(/<meta name="description" content="([^"]+)"/)[1]);
 assert.equal(graph.filter(node=>node['@type']==='Service').length,1);
 assert.equal(graph.filter(node=>node['@type']==='BreadcrumbList').length,1);
 assert.ok(golf.includes('<h1>전국 골프장대리운전 · 편도 귀가·왕복 일일기사</h1>'));
});

test('home links distinguish national vehicle transport from overnight and service-center intent',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const anchors=[...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)];
 const expected={
  '24시·야간·심야탁송':'/special/24-hour-service/',
  '24시탁송 서비스 안내':'/special/24-hour-service/',
  '전국 24시탁송 안내':'/special/24-hour-service/',
  '전국 차량탁송 신청 방법':'/taksong/',
  '전국자동차탁송 자세히 보기':'/taksong/',
  '자동차탁송 서비스 자세히 보기':'/taksong/'
 };
 for(const [label,target] of Object.entries(expected)){
  assert.deepEqual(anchors.filter(m=>m[2]===label).map(m=>m[1]),[target],label);
 }
});

test('overnight quote is inline and only back-to-top button is fixed',()=>{
 const html=fs.readFileSync(path.join(root,'special/24-hour-service/index.html'),'utf8');
 const quote=html.match(/<section id="overnight-route-quote-20261216"[\s\S]*?<\/section>/)?.[0];
 assert.ok(quote);
 assert.match(html,/button\.page-top-button\{position:fixed;/);
 assert.doesNotMatch(html,/[}\n]button\{position:fixed;/);
 assert.match(html,/<button class="page-top-button" type="button"[^>]*aria-label="맨 위로 이동"/);
 assert.match(quote,/<button type="submit" style="position:static;/);
 assert.match(quote,/<form action="\/fare\/" method="get"/);
 assert.ok(quote.includes('name="auto" value="1" data-explicit-quote'));
 for(const field of ['from','to'])assert.ok(quote.includes('name="'+field+'" required minlength="2" maxlength="150"'));
 assert.ok(quote.includes('<option value="taksong">24시탁송')&&quote.includes('<option value="daeri">24시대리운전'));
 assert.doesNotMatch(html,/href="\/service\/taksong\/"[^>]*>전국자동차탁송<\/a>/);
 assert.equal((html.match(/href="\/taksong\/"[^>]*>전국자동차탁송<\/a>/g)||[]).length,2);
 assert.ok(html.includes('href="#overnight-direct-booking-20261212">24시간대리운전·24시대리 예약'));
 assert.ok(html.includes('/assets/explicit-quote-submit.js'));
});

test('Gangneung CTR metadata is service-specific and does not present old quoted amounts as current fares',()=>{
 const rules=JSON.parse(fs.readFileSync(path.join(root,'data/seo-pages.json'),'utf8')).pages;
 for(const [kind,label] of [['daeri','강릉대리운전 요금조회'],['taksong','강릉탁송 비용조회']]){
  const rule=rules.find(p=>p.path==='/'+kind+'/gangwon/gangreung-si/');
  assert.ok(rule.title.startsWith(label));
  assert.ok(rule.title.endsWith(' | 전국대리운전'));
  assert.ok(rule.description.includes('예상요금')&&rule.description.includes('1811-4294'));
  assert.ok([...rule.description].length<=80);
  assert.doesNotMatch(rule.description,/\d[\d,]+원|2026-\d{2}-\d{2}/);
 }
});

test('Gangneung route shortcuts preserve the existing form and prefill only the correct service',()=>{
 const {enhance,routes,marker}=require(path.join(root,'lib/gangneung-booking-intents-20261210.cjs'));
 const form='<form id="regional-direct-route-quote-20261107" action="/fare/"><input name="from"></form>';
 const html='<html><body><main><h1>강릉</h1>'+form+'<div id="regional-inline-quote-result-20261130" hidden></div></main></body></html>';
 for(const [i,kind] of ['daeri','taksong'].entries()){
  const page=enhance(html,routes[i]);
  const block=page.match(/<aside id="gangneung-fare-route-choices-20261227"[\s\S]*?<\/aside>/)?.[0];
  assert.ok(block);
  assert.ok(page.indexOf(block)<page.indexOf(form));
  assert.ok(page.includes(form+'<div id="regional-inline-quote-result-20261130" hidden>'));
  const links=[...block.matchAll(/href="(\/fare\/\?[^"]+)"/g)];
  assert.equal(links.length,kind==='taksong'?4:3);
  const pairs=links.map(m=>{
   const u=new URL(m[1].replaceAll('&amp;','&'),'https://jeongukdaeri.kr');
   assert.equal(u.searchParams.get('service'),kind);
   assert.deepEqual([...u.searchParams.keys()].sort(),['from','service','to']);
   return [u.searchParams.get('from'),u.searchParams.get('to')];
  });
  assert.ok(pairs.every(([from,to])=>from&&to&&from!==to));
  assert.ok(block.includes('완료 운행기록이나 확정 요금이 아닙니다')&&block.includes('tel:18114294'));
  assert.ok(page.includes('id="'+marker+'"'));
  assert.equal(enhance(page,routes[i]),page);
  if(kind==='taksong'){
   assert.deepEqual(pairs,[['강릉역','서울역'],['서울역','강릉역'],['강릉 경포해변','원주역'],['강릉 주문진항','서울역']]);
   assert.match(page,/주문진항·경포해변·안목해변 출발 장거리탁송/);
   const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
   for(const slug of ['jumunjin-eup','gangmun-dong','gyeonso-dong']){
    const local='/taksong/gangwon/gangreung-si/'+slug+'/';
    assert.ok(owners[local]&&page.includes('href="'+local+'"'));
   }
  }else assert.doesNotMatch(page,/주문진항·경포해변·안목해변 출발 장거리탁송/);
 }
 assert.equal(enhance(html,'/daeri/gangwon/sokcho-si/'),html);
 assert.doesNotMatch(enhance('<main>no form</main>',routes[0]),/id="gangneung-fare-route-choices-20261227"/);
});

test('canonical fare metadata, visible cost search intent and social metadata are consistent',()=>{
 const html=fs.readFileSync(path.join(root,'fare/index.html'),'utf8');
 const title=html.match(/<title>([^<]+)<\/title>/)[1],desc=html.match(/<meta name="description" content="([^"]+)"/)[1];
 assert.match(title,/자동차 탁송 비용 조회·대리운전 비용 조회/);
 assert.ok(desc.includes('차량 탁송 비용 조회')&&desc.includes('예상요금 비교'));
 assert.ok(html.includes('<meta property="og:title" content="'+title+'">')&&html.includes('<meta property="og:description" content="'+desc+'">'));
 assert.ok(html.includes('<meta property="og:url" content="https://jeongukdaeri.kr/fare/">'));
 const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
 const page=graph.find(n=>n['@type']==='WebPage');
 assert.equal(page.name,title);assert.equal(page.description,desc);
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
 assert.match(html,/<h1>자동차 탁송 비용 조회·대리운전 비용 조회<\/h1>/);
 assert.match(html,/차량 탁송 비용 조회는 자동차탁송을 선택한 뒤 실제 차량 인수지와 인계지 주소를 입력하세요/);
});

test('fare comparison uses the existing engine for both services without a new distance request',()=>{
 const html=fs.readFileSync(path.join(root,'fare/index.html'),'utf8');
 const fn=html.match(/function appendQuoteComparison\(km,from,to,selectedService\)\{[\s\S]*?\n\}/)?.[0];
 assert.ok(fn);
 const RoadFare=require(path.join(root,'assets/road-fare.js'));
 function node(tag){return {tag,children:[],style:{},append(...nodes){this.children.push(...nodes)}}}
 const result=node('div'),calls=[];
 const engine={roadQuote(...args){calls.push(args);return RoadFare.roadQuote(...args)}};
 const vm=require('node:vm');
 const render=vm.runInNewContext(fn+';appendQuoteComparison',{document:{createElement:node},result,RoadFare:engine});
 render(227,'강릉역','서울역','daeri');
 assert.deepEqual(calls,[[227,'daeri','강릉역','서울역'],[227,'taksong','강릉역','서울역']]);
 const panel=result.children[0];
 assert.equal(panel.tag,'details');assert.equal(panel.id,'fare-service-comparison-20261227');
 assert.equal(panel.children[1].children[0].textContent,'대리운전 (고객 동승) · 선택 서비스');
 assert.equal(panel.children[1].children[1].textContent,RoadFare.roadQuote(227,'daeri','강릉역','서울역').band.map(n=>n.toLocaleString('ko-KR')+'원').join(' ~ '));
 assert.equal(panel.children[1].children[3].textContent,RoadFare.roadQuote(227,'taksong','강릉역','서울역').band.map(n=>n.toLocaleString('ko-KR')+'원').join(' ~ '));
 assert.match(panel.children[2].textContent,/최종 견적은 상담 후 확정/);
 assert.doesNotMatch(fn,/fetch\(|lookupRoad\(|requestSubmit\(/);
 const success=html.indexOf("result.dataset.quoteState='success'"),comparison=html.indexOf('appendQuoteComparison(km,from,to,service);'),error=html.indexOf('}catch(err){',success);
 assert.ok(success<comparison&&comparison<error);
});

test('cycling landing pages put one H1 and useful route navigation before long guide content',()=>{
 for(const [file,nav,href] of [
  ['route-taksong/index.html','전국 자전거길 종주탁송 빠른 예약','/route-taksong/courses/nakdonggang/'],
  ['special/national-cycling-tour/index.html','국토종주 정·역방향 차량회수 선택','/route-taksong/centers/?from=center-01&amp;to=center-37']
 ]){
  const html=fs.readFileSync(path.join(root,file),'utf8');
  assert.equal((html.match(/<h1\b/g)||[]).length,1);
  assert.match(html,/<main><h1>[^<]+<\/h1><nav\b/);
  const main=html.slice(html.indexOf('<main>')),end=main.indexOf('</nav>');
  const front=main.slice(0,end);
  assert.ok(front.includes('aria-label="'+nav+'"')&&front.includes('href="'+href+'"')&&front.includes('href="tel:18114294"'));
  for(const m of front.matchAll(/href="#([^"]+)"/g))assert.ok(html.includes('id="'+m[1]+'"'),m[1]);
 }
});
test('Nakdong booking list has all 12 existing center IDs paired in both directions',()=>{
 const html=fs.readFileSync(path.join(root,'route-taksong/courses/nakdonggang/index.html'),'utf8');
 assert.match(html,/<main><h1>낙동강자전거길종주탁송/);
 const s=html.indexOf('<section id="smart24-course-centers-20261128"'),e=html.indexOf('</section>',s);
 const rows=[...html.slice(s,e).matchAll(/<span>인증센터 (\d+)<\/span><strong>([^<]+)<\/strong><a href="\/route-taksong\/centers\/\?from=(center-\d+)">차량 인수지<\/a> · <a href="\/route-taksong\/centers\/\?to=(center-\d+)">차량 인계지<\/a>/g)];
 assert.equal(rows.length,12);
 assert.deepEqual(rows.map(m=>m[3]),['center-27','center-21',...Array.from({length:10},(_,i)=>'center-'+(i+28))]);
 assert.ok(rows.every((m,i)=>+m[1]===i+1&&m[3]===m[4]));
 assert.equal(rows[1][2],'상주 상풍교');
 const desc=html.match(/<meta name="description" content="([^"]+)"/)[1];
 assert.ok(desc.includes('기존 10만원')&&desc.includes('전체 별도 견적')&&desc.includes('1811-4294'));
 assert.ok(html.includes('property="og:description" content="'+desc+'"'));
 assert.ok(html.includes('"description":'+JSON.stringify(desc)));
});
test('Seoraksan six price-table routes link to specific handover reference locations in both directions',()=>{
 const html=fs.readFileSync(path.join(root,'설악산탁송/index.html'),'utf8');
 const s=html.indexOf('<section id="mountain-route-fare-table-202611"'),e=html.indexOf('</section>',s);
 const part=html.slice(s,e);
 const pairs=[...part.matchAll(/href="(\/fare\/\?service=taksong&amp;from=[^"]+)"/g)].map(m=>{
  const p=new URL(m[1].replaceAll('&amp;','&'),'https://jeongukdaeri.kr').searchParams;
  assert.deepEqual([...p.keys()],['service','from','to']);return [p.get('from'),p.get('to')];
 });
 const expected=[['오색공영주차장','설악산 소공원 주차장'],['한계령휴게소','설악산 소공원 주차장'],['백담사 입구','설악산 소공원 주차장'],['남교리 주차장','설악산 소공원 주차장'],['한계령휴게소','백담사 입구'],['오색공영주차장','백담사 입구']];
 assert.deepEqual(pairs,expected.flatMap(([from,to])=>[[from,to],[to,from]]));
 assert.equal((part.match(/<strong>7만원<\/strong>/g)||[]).length,1);
 assert.equal((part.match(/<strong>8만원<\/strong>/g)||[]).length,5);
 assert.ok(part.includes('현재 확정 견적은 아닙니다')&&part.includes('역방향은 별도 견적'));
});

test('regional tourism and accommodation booking grammar handles both services without new keyword URLs',()=>{
 const {createNationwideLocalityExplorer}=require(path.join(root,'lib/nationwide-locality-explorer.js'));
 const regions=[
  {full_name:'경기도',name:'경기도',slug:'gyeonggi',level:'시도'},
  {full_name:'경기도 오산시',name:'오산시',slug:'osan',level:'시',parent_slug:'gyeonggi'},
  {full_name:'강원특별자치도 고성군',name:'고성군',slug:'gangwon-goseong',level:'군'},
  {full_name:'경상남도 고성군',name:'고성군',slug:'gyeongnam-goseong',level:'군'},
  {full_name:'경기도 오산시 세교동',name:'세교동',slug:'segyo',level:'동',parent_slug:'osan'}
 ];
 const eng=createNationwideLocalityExplorer({regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
 const categories=["숙박시설","관광호텔","호텔","모텔","리조트","콘도","풀빌라","팬션","펜션","음식점","맛집","횟집","장어집","카페","계곡","관광지","항구","골프장","캠핑장","오토캠핑장","글램핑장","글램핑","야영지","해수욕장","축제"];
 for(const region of regions)for(const category of categories)
  for(const [service,kind] of [['대리운전','daeri'],['대리','daeri'],['자동차탁송','taksong'],['차량탁송','taksong'],['탁송','taksong']])
   for(const action of ['전화예약','예약','요금조회','비용조회']){
    const query=region.full_name+' '+category+service+action;
    const match=eng.resolve(query);
    assert.ok(match,query);assert.equal(match.region,region,query);assert.equal(match.kind,kind);
    const canonical='/'+kind+'/'+region.slug+'/';
    assert.equal(match.canonical,canonical);
    assert.equal(match.url,action.endsWith('조회')?'/fare/?service='+kind+'&from='+encodeURIComponent(region.full_name):canonical+'#local-service-booking');
   }
 assert.equal(eng.resolve('고성군모텔대리운전예약'),null);
 assert.equal(eng.combinedBookingChoices('고성군모텔대리운전예약').candidates.length,2);
 assert.equal(eng.resolvePlaceCategory('오산시글램핑장탁송').canonical,'/taksong/osan/');
 assert.equal(eng.resolvePlaceCategory('고성군해수욕장대리운전'),null);
 assert.equal(eng.resolve('없는지역호텔탁송예약'),null);
 assert.equal(eng.resolve('오산시카드대리운전비용조회').kind,'daeri');
 assert.equal(eng.resolve('오산시특장차탁송예약').kind,'taksong');
 assert.equal(eng.suggestions('오산시캠핑장탁송예약')[0].full_name,'경기도 오산시');
});

test('broad regional pages link six existing service-specific activity guides without venue claims',()=>{
 const {createNationwideLocalityExplorer}=require(path.join(root,'lib/nationwide-locality-explorer.js'));
 const regions=[{name:'오산시',full_name:'경기도 오산시',slug:'osan',level:'시'},{name:'세교동',full_name:'경기도 오산시 세교동',slug:'segyo',level:'동'}];
 const eng=createNationwideLocalityExplorer({regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
 for(const kind of ['daeri','taksong']){
  const html=eng.localServiceMenu(regions[0],kind);
  const nav=html.match(/<nav id="regional-activity-guide-20261228"[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav&&nav.includes('특정 업체나 배차를 보장하지 않습니다'));
  const routes=[...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(routes,['stay','golf','food','valley','camping','leisure'].map(cat=>'/'+kind+'/activities/'+cat+'/'));
  assert.ok(html.includes('id="local-service-booking"'));
  assert.doesNotMatch(eng.localServiceMenu(regions[1],kind),/id="regional-activity-guide-20261228"/);
 }
});

test('business vehicle booking grammar handles region-specific actions without new keyword URLs',()=>{
 const {createNationwideLocalityExplorer}=require(path.join(root,'lib/nationwide-locality-explorer.js'));
 const regions=[
  {full_name:'경기도',name:'경기도',slug:'gyeonggi',level:'시도'},
  {full_name:'경기도 오산시',name:'오산시',slug:'osan',level:'시',parent_slug:'gyeonggi'},
  {full_name:'강원특별자치도 고성군',name:'고성군',slug:'gangwon-goseong',level:'군'},
  {full_name:'경상남도 고성군',name:'고성군',slug:'gyeongnam-goseong',level:'군'},
  {full_name:'경기도 오산시 세교동',name:'세교동',slug:'segyo',level:'동',parent_slug:'osan'}
 ];
 const eng=createNationwideLocalityExplorer({regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
 const categories=["산업단지","공단","물류센터","복합물류센터","자동차경매장","중고차경매장","경매장","중고차매매단지","매매단지","매매상사","자동차매매상사","수출단지","중고차수출단지","수출업체","항만","폐차장","자동차폐차장","폐차업체","정비소","공업사","자동차서비스센터","서비스센터","정비센터","렌터카","렌트카","리스반납","장기렌터카반납"];
 for(const region of regions)for(const category of categories)for(const service of ['자동차탁송','차량탁송','탁송']){
  const canonical='/taksong/'+region.slug+'/';
  const bare=eng.resolvePlaceCategory(region.full_name+' '+category+service);
  assert.ok(bare,region.full_name+category+service);assert.equal(bare.canonical,canonical);
  for(const action of ['전화예약','예약','요금조회','비용조회']){
   const query=region.full_name+' '+category+service+action;
   const match=eng.resolve(query);
   assert.ok(match,query);assert.equal(match.region,region,query);assert.equal(match.kind,'taksong');
   assert.equal(match.canonical,canonical);
   assert.equal(match.url,action.endsWith('조회')?'/fare/?service=taksong&from='+encodeURIComponent(region.full_name):canonical+'#local-service-booking');
  }
 }
 assert.equal(eng.resolve('고성군물류센터탁송예약'),null);
 assert.equal(eng.combinedBookingChoices('고성군물류센터탁송예약').candidates.length,2);
 assert.equal(eng.resolvePlaceCategory('고성군산업단지탁송'),null);
 assert.equal(eng.resolvePlaceCategory('산업단지탁송'),null);
 assert.equal(eng.resolvePlaceCategory('오산시산업단지대리운전'),null);
 assert.equal(eng.resolve('없는지역폐차장탁송예약'),null);
 assert.equal(eng.suggestions('오산시물류센터탁송예약')[0].full_name,'경기도 오산시');
 assert.equal(eng.resolve('오산시서비스센터입고탁송예약').kind,'taksong');
 assert.equal(eng.resolve('오산시카드대리운전비용조회').kind,'daeri');
});
test('broad taksong region menus expose existing business guides and quote limitations',()=>{
 const {createNationwideLocalityExplorer}=require(path.join(root,'lib/nationwide-locality-explorer.js'));
 const regions=[{name:'오산시',full_name:'경기도 오산시',slug:'osan',level:'시'},{name:'세교동',full_name:'경기도 오산시 세교동',slug:'segyo',level:'동'}];
 const eng=createNationwideLocalityExplorer({regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
 const html=eng.localServiceMenu(regions[0],'taksong');
 const nav=html.match(/<nav id="regional-business-taksong-guide-20261228"[\s\S]*?<\/nav>/)?.[0];
 assert.ok(nav&&nav.includes('별도 상담')&&nav.includes('주행 불가능한 차량'));
 assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/business/#industrial-logistics','/business/auction/','/business/used-car/','/business/export-port/','/business/scrapyard/#scrapyard-partnership','/business/rental-car/']);
 assert.doesNotMatch(eng.localServiceMenu(regions[0],'daeri'),/id="regional-business-taksong-guide-20261228"/);
 assert.doesNotMatch(eng.localServiceMenu(regions[1],'taksong'),/id="regional-business-taksong-guide-20261228"/);
});

test('airport and island booking actions preserve local road and shipping distinctions',()=>{
 const code=server.slice(server.indexOf('const nationwidePlaceIntent=['),server.indexOf('function nationwidePlaceIntentLinks'));
 const rows=new Function(code+'\nreturn nationwidePlaceIntent;')();
 const regions=new Map(rows.filter(x=>x[0].includes('공항')).map(x=>[x[2],{full_name:x[2]}]));
 const servicePath=(r,k)=>'/'+k+'/'+r.full_name+'/';
 const eng=new Function('regionByFullName','servicePath','esc',code+'\nreturn {airportPlaceIndex,airportIntentTarget};')(regions,servicePath,String);
 const actions=['전화예약','예약문의','비용조회','요금조회','견적조회','비용견적','요금견적','예약','비용','요금','견적','상담','문의'];
 for(const [name,full] of eng.airportPlaceIndex)for(const [suffix,kind] of [['대리운전','daeri'],['대리','daeri'],['자동차탁송','taksong'],['차량탁송','taksong'],['탁송','taksong']])for(const act of actions){
  assert.equal(eng.airportIntentTarget(name+suffix+act),servicePath(regions.get(full),kind),name+suffix+act);
  assert.equal(eng.airportIntentTarget(name+suffix+act,kind==='daeri'?'taksong':'daeri'),null);
 }
 for(const name of ['제주도','육지제주','목포제주','목포항제주항'])for(const suffix of ['탁송','차량탁송','자동차탁송','차량선적','자동차선적'])for(const act of ['전화예약','요금조회','비용조회','견적조회']){
  assert.equal(eng.airportIntentTarget(name+suffix+act),act==='전화예약'?'/taksong/jeju/':'/fare/jeju/');
 }
 for(const name of ['제주육지','제주도육지','제주목포','제주항목포항'])for(const act of ['전화예약','요금조회','비용조회','견적조회'])assert.equal(eng.airportIntentTarget(name+'차량탁송'+act),'/taksong/jeju/');
 for(const name of ['인천항','부산항','평택항','광양항','목포항','울산항'])for(const act of actions)assert.equal(eng.airportIntentTarget(name+'수출차량탁송'+act),'/business/export-port/');
 assert.equal(eng.airportIntentTarget('제주공항탁송요금조회'),servicePath(regions.get(eng.airportPlaceIndex.get('제주공항')),'taksong'));
 assert.equal(eng.airportIntentTarget('인천항대리운전예약'),null);
 assert.equal(eng.airportIntentTarget('서울제주공항탁송'),null);
 assert.equal(eng.airportIntentTarget('제주도차량탁송비용조회','daeri'),null);
});
test('special vehicle booking query actions use specialist guides without passenger-car quote redirect',()=>{
 const {resolve,AERIAL,LADDER,HEAVY}=require(path.join(root,'lib/special-vehicle-keywords.cjs'));
 for(const [aliases,url] of [[['고소작업차량','고소작업차','스카이차','바가지차'],AERIAL],[['사다리차','사다리작업차','이사용사다리차'],LADDER],[['카고크레인','집게차','노면청소차','펌프카','특장차','화물차'],HEAVY]])for(const a of aliases)for(const act of ['전화예약','예약문의','비용조회','요금조회','견적조회','비용견적','요금견적','예약','비용','요금','견적','상담','문의'])assert.equal(resolve(a+'탁송'+act),url);
 assert.equal(resolve('고소작업차기사모집'),null);
 assert.equal(resolve('사다리차대리운전예약'),null);
});
test('regional transport menu separates road, island shipping and export guides',()=>{
 const {createNationwideLocalityExplorer}=require(path.join(root,'lib/nationwide-locality-explorer.js'));
 const regions=[{name:'오산시',full_name:'경기도 오산시',slug:'osan',level:'시'},{name:'세교동',full_name:'경기도 오산시 세교동',slug:'segyo',level:'동'}];
 const eng=createNationwideLocalityExplorer({regions,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
 const html=eng.localServiceMenu(regions[0],'taksong');
 const nav=html.match(/<nav id="regional-transport-guide-20261228"[\s\S]*?<\/nav>/)?.[0];
 assert.ok(nav&&nav.includes('별도 조건'));
 assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/blog/guides/airport-terminal-parking/','/taksong/jeju/','/fare/jeju/','/business/export-port/']);
 assert.ok(html.includes('/service/aerial-work-truck-taksong/')&&html.includes('/service/ladder-truck-taksong/'));
 assert.doesNotMatch(eng.localServiceMenu(regions[0],'daeri').match(/<nav id="regional-transport-guide-20261228"[\s\S]*?<\/nav>/)[0],/\/fare\/jeju\//);
 assert.doesNotMatch(eng.localServiceMenu(regions[1],'taksong'),/id="regional-transport-guide-20261228"/);
});

test('truck locality and body queries accept missing inquiry suffixes without a passenger fare redirect',()=>{
 const {createNationwideLocalityExplorer}=require(path.join(root,'lib/nationwide-locality-explorer.js'));
 const {create,HEAVY}=require(path.join(root,'lib/nationwide-truck-taksong.cjs'));
 const regions=['서울특별시','부산광역시','대구광역시','인천광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','전북특별자치도','전라남도','경상북도','경상남도','제주특별자치도'].map((n,i)=>({full_name:n,name:n,slug:'province-'+i,level:'시도'}));
 regions.push({full_name:'경기도 오산시',name:'오산시',slug:'osan',level:'시',parent_slug:'province-8'});
 const servicePath=(r,k)=>'/'+k+'/'+r.slug+'/';
 const nationwideExplorer=createNationwideLocalityExplorer({regions,servicePath});
 const eng=create({regions,servicePath,esc:String,nationwideExplorer});
 for(const act of ['전화예약','비용견적','요금견적']){
  for(const q of ['오산시5톤윙바디탁송','오산시냉동탑차탁송','오산시2.5톤탁송'])assert.equal(eng.resolve(q+act),'/taksong/osan/',q+act);
  assert.equal(eng.resolveGeneral('5톤탁송'+act),HEAVY+'#special-truck-tonnage-20261126');
  assert.equal(eng.resolveGeneral('윙바디탁송'+act),HEAVY+'#truck-type-wingbody');
  assert.equal(eng.resolve('없는지역5톤윙바디탁송'+act),null);
 }
});

test('reviewed search snippets cover ten real priority owners without changing canonical or robots',()=>{
 const {applyReviewedSearchSnippet,normalizeSeoHead}=require(path.join(root,'lib/seo-head-guard.cjs'));
 const rules=JSON.parse(fs.readFileSync(path.join(root,'data/seo-pages.json'),'utf8')).pages;
 const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
 const paths=["/","/daeri/","/taksong/","/service/long-distance-daeri/","/service/taksong/","/route-taksong/","/service/long-distance-taksong/","/daeri/gangwon/gangreung-si/","/service/corporate/","/taksong/gangwon/gangreung-si/"];
 const configured=server.match(/const reviewedSearchSnippetPaths=new Set\((\[[^\n]+\])\);/);
 assert.deepEqual(JSON.parse(configured[1]),paths);
 assert.ok(server.includes('body=applyReviewedSearchSnippet(body,seoRules.get(snippetPath))'));
 for(const route of paths){
  const url='https://jeongukdaeri.kr'+route,rule=rules.find(x=>x.path===route);
  assert.equal(owners[route],'/sitemap-priority.xml');
  assert.ok(rule.title&&rule.description.includes('1811-4294')&&[...rule.description].length<=80);
  const body='<body><h1>기존 안내</h1><a href="/fare/">요금 조회</a></body>';
  const schema={'@graph':[{'@type':'WebPage',url,name:'old',description:'old'},{'@type':'Service',url,name:'service',description:'original service'},{'@type':'WebPage',url:'https://example.org/',name:'offsite',description:'offsite description'}]};
  const raw='<html><head><title>old</title><meta name="description" content="old"><meta name="description" content="duplicate"><meta property="og:title" content="outdated"><meta property="og:description" content="different"><meta name="robots" content="noindex,follow"><link rel="canonical" href="'+url+'"><script type="application/ld+json">'+JSON.stringify(schema)+'</script></head>'+body+'</html>';
  const html=applyReviewedSearchSnippet(raw,rule);
  assert.ok(html.includes('<title>'+rule.title+'</title>'));
  assert.equal((html.match(/<meta name="description"/g)||[]).length,1);
  assert.ok(html.includes('name="description" content="'+rule.description+'"')&&html.includes('property="og:description" content="'+rule.description+'"')&&html.includes('property="og:title" content="'+rule.title+'"'));
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">')&&html.includes('<meta name="robots" content="noindex,follow">')&&html.includes(body));
  const nodes=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  assert.equal(nodes[0].name,rule.title);assert.equal(nodes[0].description,rule.description);
  assert.deepEqual(nodes.slice(1),schema['@graph'].slice(1));
  assert.equal(applyReviewedSearchSnippet(html,rule),html);
  const wrong=raw.replace('rel="canonical" href="'+url+'"','rel="canonical" href="https://jeongukdaeri.kr/region/"');
  assert.equal(applyReviewedSearchSnippet(wrong,rule),wrong);
 }
 for(const route of ['/','/service/long-distance-daeri/','/service/taksong/','/route-taksong/','/service/long-distance-taksong/','/service/corporate/']){
  const rule=rules.find(x=>x.path===route);
  const raw=fs.readFileSync(path.join(root,route.slice(1),'index.html'),'utf8');
  const result=applyReviewedSearchSnippet(normalizeSeoHead(raw),rule);
  assert.ok(result.includes('<title>'+rule.title+'</title>'),route);
  assert.ok(result.includes('property="og:description" content="'+rule.description+'"'),route);
  assert.equal((result.match(/rel="canonical"/g)||[]).length,(raw.match(/rel="canonical"/g)||[]).length,route);
 }
});

test('service taksong social metadata identifies canonical page and actual existing SVG dimensions',()=>{
 const svg=fs.readFileSync(path.join(root,'assets/service-taksong-visual.svg'),'utf8');
 assert.match(svg,/<svg[^>]+width="1200"[^>]+height="630"[^>]+viewBox="0 0 1200 630"/);
 for(const route of ['service/taksong/','service/long-distance-taksong/']){
  const head=fs.readFileSync(path.join(root,route,'index.html'),'utf8').split('</head>')[0];
  const url='https://jeongukdaeri.kr/'+route;
  for(const [key,value] of [['og:url',url],['og:image','https://jeongukdaeri.kr/assets/service-taksong-visual.svg'],['og:image:width','1200'],['og:image:height','630']]){
   assert.equal((head.match(new RegExp('property="'+key+'"','g'))||[]).length,1,route+' '+key);
   assert.ok(head.includes('property="'+key+'" content="'+value+'"'),route+' '+key);
  }
  assert.ok(head.includes('rel="canonical" href="'+url+'"'));
  assert.match(head,/property="og:image:alt" content="[^"]+"/);
  assert.ok(head.includes('name="twitter:image" content="https://jeongukdaeri.kr/assets/service-taksong-visual.svg"'));
 }
});

test('six existing cycling course social images preserve source dimensions and Korean alternative labels',()=>{
 for(const [slug,label] of [['nakdonggang','낙동강'],['eastcoast','동해안'],['yeongsan','영산강'],['seomjin','섬진강'],['geumgang','금강'],['ocheon','오천']]){
  const asset='assets/cycling-routes/'+slug+'-taksong.svg';
  const svg=fs.readFileSync(path.join(root,asset),'utf8');
  assert.match(svg,/<svg[^>]+width="1200"[^>]+height="630"[^>]+viewBox="0 0 1200 630"/);
  const route='route-taksong/courses/'+slug+'/';
  const head=fs.readFileSync(path.join(root,route,'index.html'),'utf8').split('</head>')[0];
  for(const [key,value] of [['og:url','https://jeongukdaeri.kr/'+route],['og:image','https://jeongukdaeri.kr/'+asset],['og:image:width','1200'],['og:image:height','630'],['og:image:alt',label+' 자전거길 종주·차량회수 정보 이미지']]){
   assert.equal((head.match(new RegExp('property="'+key+'"','g'))||[]).length,1,slug+' '+key);
   assert.ok(head.includes('property="'+key+'" content="'+value+'"'),slug+' '+key);
  }
 }
});
