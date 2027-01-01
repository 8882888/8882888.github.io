'use strict';
const assert=require('node:assert/strict');
const {inventory,plan,rotation,PRIORITY,SUFFIXES}=require('../scripts/naver-all-keyword-monitor');
const {QUERIES,FOCUS_150}=require('../scripts/naver-web-monitor');
const inv=inventory();
assert.ok(inv.regions.length>=6000);
assert.ok(inv.curated.includes('서울강동구길동대리운전'));
assert.ok(inv.curated.includes('섬진강자전거길'));
assert.ok(inv.curated.includes('국토종주자전거길탁송'));
assert.ok(inv.types.length>=66);
assert.ok(inv.tons.length>=42);
for(const q of [...QUERIES,...FOCUS_150,'5톤무진동탁송','군포복합물류센터 5톤탁송','법인카드대리운전','강원랜드대리운전'])assert.ok(inv.curated.includes(q),q);
for(const s of SUFFIXES)assert.ok(inv.regional.includes('서울특별시 강남구 역삼동'+s));
assert.equal(new Set([...inv.curated,...inv.regional]).size,inv.curated.length+inv.regional.length);
const a=plan(inv,new Date('2026-12-21T00:00:00Z')),b=plan(inv,new Date('2026-12-21T01:00:00Z'));
assert.equal(a.queries.length,92);
assert.equal(new Set(a.queries).size,a.queries.length);
assert.ok(PRIORITY.every(q=>a.queries.includes(q)));
assert.ok(b.queries.some(q=>!a.queries.includes(q)));
assert.deepEqual(rotation(['a','b','c'],1,2),['c','a']);
assert.equal(new Set(Array.from({length:Math.ceil(inv.regional.length/60)},(_,i)=>rotation(inv.regional,i,60)).flat()).size,inv.regional.length);
console.log(JSON.stringify(a.coverage));

const {diagnose,targetOwnership}=require('../scripts/naver-all-keyword-monitor');
const ownerFixtureForFragments={'/business/':'/sitemap-priority.xml','/places/병원/':'/sitemap-regional-guides.xml'};
assert.equal(targetOwnership(ownerFixtureForFragments,'/business/#industrial-logistics'),'/sitemap-priority.xml');
assert.equal(targetOwnership(ownerFixtureForFragments,'/places/%EB%B3%91%EC%9B%90/'),'/sitemap-regional-guides.xml');
assert.equal(targetOwnership(ownerFixtureForFragments,'/not-published/'),null);
assert.equal(targetOwnership(ownerFixtureForFragments,'//other.example/business/'),null);
assert.equal(diagnose({query:'산업단지화물차탁송',targetPath:'/business/#industrial-logistics',matches:[{url:'https://jeongukdaeri.kr/business/',position:3}]}).targetBestPosition,3);
assert.ok(inv.truckCostQueries.length>1500);
assert.ok(inv.truckCombinationQueries.length>=500);
for(const q of ['1톤카고탁송','5톤윙바디탁송','25톤암롤탁송','5톤준설차탁송','25톤탱크로리탁송']){
 assert.ok(inv.truckCombinationQueries.includes(q),q);
 for(const suffix of ['', '비용','견적'])assert.ok(inv.curated.includes(q+suffix),q+suffix);
}
for(const q of ['25톤탁송비용','탱크로리탁송비용','윙바디탁송요금조회','냉동탑차탁송견적'])assert.ok(inv.curated.includes(q),q);
const mismatch=diagnose({query:'카드대리운전',targetPath:'/service/card-daeri/',matches:[{url:'https://jeongukdaeri.kr/',position:8}],comparisons:{'example.com':[{position:2}]}});
assert.equal(mismatch.visibility,'other-site-page-only');assert.equal(mismatch.competitorPositionGap,6);assert.equal(mismatch.targetBestPosition,null);
const exact=diagnose({targetPath:'/service/card-daeri/',matches:[{url:'https://www.jeongukdaeri.kr/service/card-daeri/?ref=x',position:4}],comparisons:{}});
assert.equal(exact.visibility,'target-found');assert.equal(exact.targetBestPosition,4);
assert.equal(diagnose({matches:[],comparisons:{}}).visibility,'site-not-found');
assert.equal(diagnose({error:'HTTP 429'}).visibility,'query-error');

const {targetFor,truckTargetQueries}=require('../scripts/naver-all-keyword-monitor');
const truckTargets=truckTargetQueries(inv);
for(const q of [...inv.truckCostQueries,...inv.truckCombinationQueries,...inv.types,...inv.tons.map(t=>t+'화물차탁송')]) assert.ok(['/service/heavy-truck-taksong/','/service/aerial-work-truck-taksong/','/service/ladder-truck-taksong/'].includes(targetFor(q,truckTargets)),q);
for(const q of ['1톤고소작업차탁송','1톤고소작업차탁송비용','스카이차탁송견적'])assert.equal(targetFor(q,truckTargets),'/service/aerial-work-truck-taksong/',q);
for(const q of ['3.5톤사다리차탁송','3.5톤사다리차탁송견적'])assert.equal(targetFor(q,truckTargets),'/service/ladder-truck-taksong/',q);
assert.equal(targetFor('25톤암롤탁송비용',truckTargets),'/service/heavy-truck-taksong/');
const niche=require('../lib/niche-commercial-intents-20261229.cjs');
for(const q of niche.queries){assert.ok(inv.curated.includes(q),q);assert.ok(niche.resolve(q),q);}
for(const [q,dest] of [['병원대리운전','/places/병원/'],['대학병원대리운전예약','/places/병원/'],['송도수출단지탁송세금계산서','/business/export-port/'],['중고화물차매매단지탁송','/business/used-car/'],['산업단지화물차탁송','/business/#industrial-logistics'],['경매장탁송세금계산서','/business/auction/']])assert.equal(targetFor(q,truckTargets),dest,q);
for(const q of ['병원','임의병원대리운전','택배배송','임의수출단지탁송'])assert.equal(niche.resolve(q),null,q);
const nicheOwners=require('../data/sitemap-url-owners.json');
assert.equal(nicheOwners['/places/병원/'],'/sitemap-regional-guides.xml');
for(const path of ['/business/','/business/export-port/','/business/used-car/','/business/auction/'])assert.ok(nicheOwners[path],path);
assert.equal(targetFor('강원랜드대리운전',truckTargets),'/daeri/gangwon/jeongseon-gun/sabuk-eup/');
assert.equal(targetFor('섬진강자전거길종주',truckTargets),'/route-taksong/courses/seomjin/');
assert.equal(targetFor('서울특별시 강남구 역삼동대리운전',truckTargets),null);

const {regionalTargetMap}=require('../scripts/naver-all-keyword-monitor');
const fixture=[{full_name:'서울특별시 강남구 역삼동',name:'역삼동',path:'seoul/gangnam-gu/yeoksam-dong'}, {full_name:'서울특별시 중구 신당동',name:'신당동',path:'seoul/jung-gu/sindang-dong'}, {full_name:'대구광역시 달서구 신당동',name:'신당동',path:'daegu/dalseo-gu/sindang-dong'},{full_name:'세종특별자치시 직할',name:'직할',path:'sejong/jikhal'}];
const regionTargets=regionalTargetMap(fixture,[{region:fixture[0].full_name,kind:'daeri',keyword:'강남역삼동심야대리운전'}]);
for(const s of SUFFIXES)assert.equal(targetFor(fixture[0].full_name+s,truckTargets,regionTargets),'/'+(s.endsWith('대리운전')?'daeri':'taksong')+'/seoul/gangnam-gu/yeoksam-dong/');
assert.equal(regionTargets.get('역삼동탁송'),'/taksong/seoul/gangnam-gu/yeoksam-dong/');
assert.equal(regionTargets.has('신당동탁송'),false);
assert.equal(regionTargets.get('대구광역시 달서구 신당동탁송'),'/taksong/daegu/dalseo-gu/sindang-dong/');
assert.equal(regionTargets.get('세종특별자치시 직할대리운전'),'/daeri/sejong/');
assert.equal(regionTargets.get('강남역삼동심야대리운전'),'/daeri/seoul/gangnam-gu/yeoksam-dong/');
(async()=>{const {regionsFromLegal}=await import('../scripts/dynamic-url-inventory.mjs');const records=regionsFromLegal();const full=regionalTargetMap(records,inv.curatedRecords);assert.equal(records.length,inv.regions.length);assert.ok(inv.regional.every(q=>full.has(q)),'all regional queries need an exact source-backed target');console.log('Regional target mapping:',inv.regional.length);})().catch(e=>{console.error(e);process.exitCode=1;});

const owned=new Set(inv.regional.slice(0,100));
const balanced=plan(inv,new Date('2026-12-21T00:00:00Z'),owned);
assert.equal(balanced.queries.length,92);assert.equal(new Set(balanced.queries).size,92);
assert.equal(balanced.queries.filter(q=>owned.has(q)).length,12);
const allRegional=new Set(inv.regional);
assert.equal(balanced.queries.filter(q=>allRegional.has(q)&&!owned.has(q)).length,48);
assert.equal(balanced.coverage.regionalOwnedCycleHours,Math.ceil(100/12));
assert.equal(balanced.coverage.regionalOtherCycleHours,Math.ceil((inv.regional.length-100)/48));
const observedOwned=new Set(Array.from({length:9},(_,i)=>plan(inv,new Date(i*3600000),owned).queries.filter(q=>owned.has(q))).flat());
assert.equal(observedOwned.size,owned.size);
const allOwned=plan(inv,new Date(0),allRegional);assert.equal(allOwned.coverage.regionalOwnedPerRun,60);assert.equal(allOwned.queries.length,92);

const {regionalAliasTargets}=require('../scripts/naver-all-keyword-monitor');
const {variants,supplementalVariants}=require('../lib/keyword-canonical-bridge');
const ownerFixture={'/daeri/seoul/gangnam-gu/yeoksam-dong/':'/sitemap.xml','/taksong/seoul/gangnam-gu/yeoksam-dong/':'/sitemap.xml','/daeri/seoul/jung-gu/sindang-dong/':'/sitemap.xml','/daeri/sejong/':'/sitemap.xml'};
const alias=regionalAliasTargets(fixture,ownerFixture,new Set(['역삼동대리운전','역삼동탁송']));
for(const kind of ['daeri','taksong'])for(const suffix of [...variants[kind],...supplementalVariants[kind]])assert.equal(alias.get(fixture[0].full_name+suffix),'/'+kind+'/seoul/gangnam-gu/yeoksam-dong/',suffix);
assert.equal(alias.has('역삼동대리운전'),false);
assert.equal(alias.has('신당동법인카드대리운전'),false);
assert.equal(alias.has('대구광역시 달서구 신당동법인카드대리운전'),false);
assert.equal(alias.get('세종특별자치시 직할대리비조회'),'/daeri/sejong/');
const aliasKeys=[...alias.keys()].filter(q=>!allRegional.has(q)&&!inv.curated.includes(q));
const expanded=plan(inv,new Date(0),owned,aliasKeys);
assert.equal(expanded.queries.length,92);
assert.equal(new Set(expanded.queries).size,92);
assert.equal(expanded.coverage.regionalAliasPerRun,24);
assert.equal(expanded.coverage.regionalOtherPerRun,24);
assert.equal(expanded.coverage.regionalOwnedPerRun,12);
assert.equal(expanded.queries.filter(q=>aliasKeys.includes(q)).length,24);
assert.ok([...alias.values()].every(p=>Object.hasOwn(ownerFixture,p)));

const {reviewedRouteTargets}=require('../scripts/naver-all-keyword-monitor');
const routeFixture=[
 {slug:'area-1',name:'대구광역시',full_name:'대구광역시',level:'시도'},
 {slug:'area-2',name:'부산광역시',full_name:'부산광역시',level:'시도'},
 {slug:'area-3',name:'강서구',full_name:'서울특별시 강서구',level:'구'},
 {slug:'area-4',name:'강서구',full_name:'부산광역시 강서구',level:'구'}
];
const routeOwners={'/routes/taksong/area-1/area-2/':'/sitemap-reviewed-routes.xml','/routes/daeri/area-3/area-2/':'/sitemap-reviewed-routes.xml','/routes/taksong/airport-gimhae/area-1/':'/sitemap-reviewed-routes.xml','/routes/taksong/area-2/area-1/':'/sitemap-other.xml'};
const reviewed=reviewedRouteTargets(routeFixture,routeOwners,new Set(['대구부산탁송비용']));
assert.equal(reviewed.get('대구부산탁송'),'/routes/taksong/area-1/area-2/');
assert.equal(reviewed.get('대구부산자동차탁송'),'/routes/taksong/area-1/area-2/');
assert.equal(reviewed.has('대구부산탁송비용'),false);
assert.equal(reviewed.has('부산대구탁송'),false);
assert.equal(reviewed.has('강서부산대리운전'),false);
assert.equal(reviewed.get('서울강서부산대리운전'),'/routes/daeri/area-3/area-2/');
assert.equal(reviewed.get('김해공항대구탁송'),'/routes/taksong/airport-gimhae/area-1/');
const routeKeys=[...reviewed.keys()].filter(q=>!inv.curated.includes(q)&&!allRegional.has(q)&&!aliasKeys.includes(q));
const routePlan=plan(inv,new Date(0),owned,aliasKeys,routeKeys);
assert.equal(routePlan.queries.length,92);assert.equal(new Set(routePlan.queries).size,92);
assert.equal(routePlan.coverage.reviewedRoutePerRun,6);
assert.equal(routePlan.coverage.regionalOtherPerRun,18);
assert.equal(routePlan.queries.filter(q=>routeKeys.includes(q)).length,6);

const {FOCUS_GROUPS}=require('../scripts/naver-all-keyword-monitor');
const curatedOnly=new Set(inv.curated);
const focusSeen=new Set();
for(let hour=0;hour<12;hour++){
 const p=plan(inv,new Date(hour*3600000),owned,aliasKeys,routeKeys);
 assert.equal(p.queries.length,92);
 assert.equal(new Set(p.queries).size,92);
 for(const [group,list] of Object.entries(FOCUS_GROUPS)){
  const eligible=list.filter(q=>curatedOnly.has(q)&&!PRIORITY.includes(q));
  // Keep the increased commercial and course-search coverage while testing the actual rotation.
  const quota={kangwon:2,price:3,cycling:4,mountain:3,night:2,niche:2,contactFare:2,truck:4}[group];
  assert.ok(Number.isInteger(quota),`missing expected quota: ${group}`);
  assert.equal(p.coverage.focusGroups[group].perRun,Math.min(quota,eligible.length),group);
  assert.equal(p.queries.filter(q=>eligible.includes(q)).length,Math.min(quota,eligible.length),group);
  for(const q of p.queries.filter(q=>eligible.includes(q)))focusSeen.add(q);
 }
}
for(const list of Object.values(FOCUS_GROUPS))for(const q of list.filter(q=>curatedOnly.has(q)&&!PRIORITY.includes(q)))assert.ok(focusSeen.has(q),q);
assert.equal(targetFor('낙동강길종주',truckTargets),'/route-taksong/courses/nakdonggang/');
assert.equal(targetFor('지리산종주탁송',truckTargets),'/지리산탁송/');
assert.equal(targetFor('국토종주자전거길탁송',truckTargets),'/special/national-cycling-tour/');

// Phone-number and price variants map to existing owned destinations; unknown names never get invented pages.
for(const [q,dest] of [
 ['서울특별시 강남구 역삼동탁송전화번호','/taksong/seoul/gangnam-gu/yeoksam-dong/'],
 ['서울특별시 강남구 역삼동탁송금액','/taksong/seoul/gangnam-gu/yeoksam-dong/'],
 ['서울특별시 강남구 역삼동탁송비용','/taksong/seoul/gangnam-gu/yeoksam-dong/'],
 ['서울특별시 강남구 역삼동대리운전전화번호','/daeri/seoul/gangnam-gu/yeoksam-dong/']]) assert.equal(alias.get(q),dest,q);
for(const [q,dest] of [
 ['장흥유원지대리운전전화번호','/blog/daeri-regions/jangheung-valley/'],
 ['장흥유원지대리비','/blog/daeri-regions/jangheung-valley/'],
 ['송도수출단지탁송전화번호','/business/export-port/'],
 ['송도수출단지탁송금액','/business/export-port/']]){assert.equal(niche.resolve(q),dest,q);assert.ok(nicheOwners[dest],dest);assert.ok(inv.curated.includes(q),q);}
assert.equal(niche.resolve('미확인유원지대리운전전화번호'),null);
assert.equal(niche.resolve('미확인수출단지탁송금액'),null);

for(const q of FOCUS_GROUPS.contactFare){assert.ok(inv.curated.includes(q),q);assert.ok(nicheOwners[targetFor(q,truckTargets)],q);}
assert.equal(FOCUS_GROUPS.contactFare.length,24);
assert.equal(targetFor('부산탁송전화번호',truckTargets),'/taksong/busan/');
assert.equal(targetFor('대구탁송금액',truckTargets),'/taksong/daegu/');

// Preserve full deterministic coverage while spreading adjacent samples across targets.
const {diverseTargetOrder}=require('../scripts/naver-all-keyword-monitor');
const spread=new Map();
for(let n=0;n<3;n++)for(let i=0;i<24;i++)spread.set('q'+n+'-'+i,['/taksong/busan/a/','/daeri/seoul/b/','/taksong/gangwon/c/'][n]);
const spreadKeys=[...spread.keys()], spreadOrder=diverseTargetOrder(spreadKeys,spread);
assert.equal(spreadOrder.length,spreadKeys.length);
assert.equal(new Set(spreadOrder).size,spreadKeys.length);
assert.deepEqual([...spreadOrder].sort(),[...spreadKeys].sort());
assert.equal(new Set(spreadOrder.slice(0,24).map(q=>spread.get(q))).size,3);
assert.deepEqual(diverseTargetOrder(spreadKeys,spread),spreadOrder);
assert.deepEqual(diverseTargetOrder([],spread),[]);

// Every exact commercial query in the owner report gets a scheduled observation
// in any four consecutive hourly slots, without expanding the API budget.
const {OWNER_REPORT_QUERIES}=require('../scripts/naver-all-keyword-monitor');
assert.equal(OWNER_REPORT_QUERIES.length,9);
for(const q of OWNER_REPORT_QUERIES){assert.ok(inv.curated.includes(q),q);assert.ok(targetFor(q,truckTargets),q);}
assert.equal(targetFor('대리운전 예약',truckTargets),'/daeri/');
assert.equal(targetFor('탁송비용조회',truckTargets),'/fare/');
for(let start=0;start<12;start++){
 const windows=Array.from({length:4},(_,i)=>plan(inv,new Date((start+i)*3600000),owned,aliasKeys,routeKeys));
 const seen=new Set(windows.flatMap(p=>p.queries));
 for(const p of windows)assert.equal(p.queries.length,92);
 for(const q of OWNER_REPORT_QUERIES)assert.ok(seen.has(q),'owner report query missing in four-hour window: '+q);
}
console.log('PASS owner-report commercial queries: rolling four-hour coverage within 92-query budget');

// Naver response-shape diagnostics retain real errors; do not confuse them with zero results.
const {fetchSearchItems}=require('../scripts/naver-all-keyword-monitor');
(async()=>{
 const ok=body=>({ok:true,status:200,json:async()=>body});
 const invalidJson={ok:true,status:200,json:async()=>{throw new SyntaxError('invalid JSON');}};
 const mock=(responses)=>{let count=0;return {get count(){return count;},fetch:async()=>{assert.ok(count<responses.length,'unexpected retry');return responses[count++];}};};
 let m=mock([ok({items:[]})]);assert.deepEqual(await fetchSearchItems('test',{},m.fetch),[]);assert.equal(m.count,1);
 m=mock([invalidJson,ok({items:[{title:'observed'}]})]);assert.deepEqual(await fetchSearchItems('test',{},m.fetch),[{title:'observed'}]);assert.equal(m.count,2);
 m=mock([ok({errorCode:'SE01'}),ok({error:{code:'SE02'}})]);await assert.rejects(fetchSearchItems('test',{},m.fetch),/api-code:SE01; api-code:SE02/);assert.equal(m.count,2);
 m=mock([ok({errorCode:'secret body with spaces'}),invalidJson]);await assert.rejects(fetchSearchItems('test',{},m.fetch),/items-missing-or-not-array; invalid-json/);assert.equal(m.count,2);
 for(const status of [401,403,429]){m=mock([{ok:false,status}]);await assert.rejects(fetchSearchItems('test',{},m.fetch),new RegExp('HTTP '+status));assert.equal(m.count,1);}
 console.log('Naver API response validation and safe diagnostics passed');
})().catch(error=>{console.error(error);process.exitCode=1;});

const {mountainLocalAliases,resolve:resolveOutdoorMountain}=require('../lib/outdoor-course-booking-20261216.cjs');
const mountainOwner=require('../data/sitemap-url-owners.json');
const mujuTarget='/taksong/jeonbuk/muju-gun/';
const reviewedMuju=require('../data/priority-regions.json').pages.find(x=>x.kind==='taksong'&&x.region==='전북특별자치도 무주군');
assert.ok(reviewedMuju?.topic.includes('덕유산')&&mountainOwner[mujuTarget]);
for(const query of Object.keys(mountainLocalAliases)){
 assert.ok(inv.curated.includes(query),query);
 assert.equal(targetFor(query,truckTargets),mujuTarget,query);
 assert.equal(resolveOutdoorMountain(query,'taksong'),mujuTarget,query);
 assert.equal(resolveOutdoorMountain(query,'daeri'),null,query);
}
for(const query of ['육십령탁송','육십령차량회수','덕유산대리운전','덕유산','덕유산 등산코스'])assert.equal(resolveOutdoorMountain(query),null,query);
