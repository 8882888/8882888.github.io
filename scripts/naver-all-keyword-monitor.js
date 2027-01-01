'use strict';
// Search visibility audit only: no clicks, index submissions, or generated pages.
const fs = require('node:fs');
const path = require('node:path');
const {inspect, QUERIES, FOCUS_150, COMPARISONS, TARGET_LANDINGS} = require('./naver-web-monitor');
const ROOT = path.resolve(__dirname, '..');
const specialTruckTarget=require('../lib/special-vehicle-keywords.cjs');
const nicheCommercialIntents=require('../lib/niche-commercial-intents-20261229.cjs');
const {variants,supplementalVariants}=require('../lib/keyword-canonical-bridge');
const SUFFIXES = ['대리운전','탁송','자동차탁송','24시대리운전','24시탁송','카드대리운전','화물차탁송'];
const PRIORITY = ['강원랜드대리운전','전국대리운전','전국자동차탁송','전국화물차탁송','카드대리운전','24시대리운전','자동차탁송 비용 조회','화물차탁송비용'];
// Exact owner-reported commercial queries, including spacing as reported.
const OWNER_REPORT_QUERIES=Object.freeze(['자동차 탁송 비용 조회','차량 탁송 비용 조회','강원랜드대리운전','설악산탁송','장거리 대리','대리운전 비용 조회','대리운전 예약','지방대리운전요금','탁송비용조회']);
const EXTRA = ['자동차 탁송 비용 조회','대리운전 비용 조회','지방대리운전요금','장거리 대리','낙동강 자전거길종주탁송','백두대간 자전거 종주방법','법인카드대리운전','법인대리운전','야간대리운전','새벽대리운전','장거리대리운전','대리운전요금','대리비조회','차량 탁송 비용 조회','자동차탁송비용','장거리탁송','화물차탁송요금','화물차대리운전','장거리화물차탁송','법인화물차탁송','화물차탁송 세금계산서','특수차탁송','대형차탁송','탱크로리탁송','암롯탁송','25톤암롤탁송','25톤카고탁송','25톤탱크로리탁송','5톤탁송','5톤무진동탁송','무진동화물차탁송','군포복합물류센터탁송','군포복합물류센터 5톤탁송','캠핑카탁송','트레일러탁송','자동차검사대행','구조변경검사대행','강원랜드새벽대리운전','정선카지노대리운전','사북대리운전','고한대리운전','하이원대리운전','설악산탁송','지리산탁송','덕유산탁송','낙동강자전거길종주','섬진강자전거길종주','섬진강자전거길 완벽정리','국토종주자전거길 완벽정리','동해안자전거길종주탁송완벽정리','인천공항탁송','수출차량탁송','경매장탁송','폐차장탁송','서비스센터탁송','골프장대리운전','일일기사','프리미엄대리운전','렌터카탁송','사고대차탁송'];
const COMPETITORS = [...new Set([...COMPARISONS,'kdaeri.co.kr','66mobility.kr','carbd.co.kr','gooddelivery.co.kr'])];
const CONTACT_FARE_TARGETS=Object.freeze({"부산탁송비용":"/taksong/busan/","부산탁송전화번호":"/taksong/busan/","부산탁송금액":"/taksong/busan/","대구탁송비용":"/taksong/daegu/","대구탁송전화번호":"/taksong/daegu/","대구탁송금액":"/taksong/daegu/","인천탁송비용":"/taksong/incheon/","인천탁송전화번호":"/taksong/incheon/","인천탁송금액":"/taksong/incheon/","서울탁송비용":"/taksong/seoul/","서울탁송전화번호":"/taksong/seoul/","서울탁송금액":"/taksong/seoul/","창원탁송비용":"/taksong/gyeongnam/changwon-si/","창원탁송전화번호":"/taksong/gyeongnam/changwon-si/","창원탁송금액":"/taksong/gyeongnam/changwon-si/","수원탁송비용":"/taksong/gyeonggi/suwon-si/","수원탁송전화번호":"/taksong/gyeonggi/suwon-si/","수원탁송금액":"/taksong/gyeonggi/suwon-si/"});
const CONTACT_FARE_FOCUS=Object.freeze([...Object.keys(CONTACT_FARE_TARGETS),...["장흥유원지대리운전전화번호","장흥유원지대리비","산정호수대리운전전화번호","백운계곡대리비","송도수출단지탁송전화번호","송도수출단지탁송금액"]]);
const {mountainLocalAliases}=require('../lib/outdoor-course-booking-20261216.cjs');
const SPECIAL_TARGETS = Object.freeze({
  ...mountainLocalAliases,
  ...CONTACT_FARE_TARGETS,
  '통일전망대자전거길종주탁송':'/route-taksong/courses/eastcoast/',
  '통일전망대경포대탁송':'/route-taksong/courses/eastcoast/',
  '통일전망대영덕탁송':'/route-taksong/courses/eastcoast/',
  '국토종주자전거길종주탁송':'/special/national-cycling-tour/',
  '섬진강인증센터탁송':'/route-taksong/courses/seomjin/',
  '영산강인증센터탁송':'/route-taksong/courses/yeongsan/',
  '동해안인증센터탁송':'/route-taksong/courses/eastcoast/',
  '담양댐영산강하굿둑탁송':'/route-taksong/courses/yeongsan/',
  '임실배알도탁송':'/route-taksong/courses/seomjin/',
  '강원랜드대리운전':'/daeri/gangwon/jeongseon-gun/sabuk-eup/',
  '강원랜드새벽대리운전':'/daeri/gangwon/jeongseon-gun/sabuk-eup/',
  '정선카지노대리운전':'/daeri/gangwon/jeongseon-gun/sabuk-eup/',
  '사북대리운전':'/daeri/gangwon/jeongseon-gun/sabuk-eup/',
  '고한대리운전':'/daeri/gangwon/jeongseon-gun/gohan-eup/',
  '하이원대리운전':'/daeri/gangwon/jeongseon-gun/',
  '낙동강자전거길종주':'/route-taksong/courses/nakdonggang/',
  '섬진강자전거길종주':'/route-taksong/courses/seomjin/',
  '섬진강자전거길 완벽정리':'/route-taksong/courses/seomjin/',
  '동해안자전거길종주탁송완벽정리':'/route-taksong/courses/eastcoast/',
  '국토종주자전거길 완벽정리':'/special/national-cycling-tour/',
  '국토종주자전거길':'/special/national-cycling-tour/','국토종주자전거길탁송':'/special/national-cycling-tour/',
  '낙동강자전거길종주탁송':'/route-taksong/courses/nakdonggang/','낙동강길종주':'/route-taksong/courses/nakdonggang/',
  '섬진강자전거길종주탁송':'/route-taksong/courses/seomjin/','섬진강길종주':'/route-taksong/courses/seomjin/',
  '섬진강자전거길':'/route-taksong/courses/seomjin/','동해안자전거길종주탁송':'/route-taksong/courses/eastcoast/',
  '동해안길종주':'/route-taksong/courses/eastcoast/','영산강자전거길종주탁송':'/route-taksong/courses/yeongsan/',
  '금강자전거길종주탁송':'/route-taksong/courses/geumgang/',
  '설악산종주탁송':'/설악산탁송/','설악산탁송 요금표':'/설악산탁송/','오색소공원탁송':'/설악산탁송/','백담사탁송':'/설악산탁송/',
  '지리산종주탁송':'/지리산탁송/','지리산탁송 요금표':'/지리산탁송/',
  '법인대리운전':'/service/corporate/','새벽대리운전':'/special/24-hour-service/','야간대리운전':'/special/24-hour-service/',
  '전국대리운전':'/daeri/','전국자동차탁송':'/taksong/',
  '전국화물차탁송':'/service/heavy-truck-taksong/','화물차탁송비용':'/service/heavy-truck-taksong/',
  '화물차탁송요금':'/service/heavy-truck-taksong/','법인화물차탁송':'/service/heavy-truck-taksong/',
  '카드대리운전':'/service/card-daeri/','법인카드대리운전':'/service/corporate/',
  '24시대리운전':'/special/24-hour-service/','24시탁송':'/special/24-hour-service/',
  '자동차탁송 비용 조회':'/fare/','자동차 탁송 비용 조회':'/fare/','차량 탁송 비용 조회':'/fare/',
  '대리운전 비용 조회':'/fare/','지방대리운전요금':'/fare/','장거리 대리':'/service/long-distance-daeri/',
  '대리운전 예약':'/daeri/','탁송비용조회':'/fare/',
  '낙동강 자전거길종주탁송':'/route-taksong/courses/nakdonggang/'
});
function targetFor(query,truckQueries,regionalTargets=new Map()){
  return SPECIAL_TARGETS[query]||TARGET_LANDINGS[query]||nicheCommercialIntents.resolve(query)||regionalTargets.get(query)||(truckQueries.has(query)?specialTruckTarget.resolve(query.replace(/탁송(?:비용조회|요금조회|비용|요금|견적|예약|문의|업체)$/,'탁송'))||'/service/heavy-truck-taksong/':null);
}
// Exact full name and unique final name only. Ambiguous short locality names
// must not be assigned arbitrarily. Service paths come from the existing census,
// with the known Sejong internal grouping redirect resolved to its final URL.
function regionalTargetMap(records, curatedRecords=[]){
  const targets=new Map(), ambiguous=new Set(), names=new Map(), byFull=new Map();
  const add=(q,p)=>{if(ambiguous.has(q))return;if(targets.has(q)&&targets.get(q)!==p){targets.delete(q);ambiguous.add(q);}else targets.set(q,p);};
  const route=(r,kind)=>('/'+kind+'/'+r.path+'/').replace(/^\/(daeri|taksong)\/sejong\/jikhal\/$/,'/$1/sejong/');
  for(const r of records){byFull.set(r.full_name,r);names.set(r.name,(names.get(r.name)||0)+1);}
  for(const r of records){
    for(const name of names.get(r.name)===1?[r.full_name,r.name]:[r.full_name]){
      for(const suffix of SUFFIXES)add(name+suffix,route(r,suffix.endsWith('대리운전')?'daeri':'taksong'));
    }
  }
  // The reviewed editorial source already names the exact region and kind.
  const exactGenerated=new Set(targets.keys());
  for(const row of curatedRecords){
    if(exactGenerated.has(row.keyword))continue;
    const r=byFull.get(row.region);
    if(r&&typeof row.keyword==='string'&&['daeri','taksong'].includes(row.kind))add(row.keyword,route(r,row.kind));
  }
  return targets;
}
// All recognized service variants for existing sitemap-owned pages. Do not
// create pages or index requests for aliases; ambiguous names remain excluded.
function regionalAliasTargets(records,owners,excluded=new Set()){
  const names=new Map(),targets=new Map(),ambiguous=new Set();
  for(const r of records)names.set(r.name,(names.get(r.name)||0)+1);
  for(const r of records){
    for(const kind of ['daeri','taksong']){
      const target=('/'+kind+'/'+r.path+'/').replace(/^\/(daeri|taksong)\/sejong\/jikhal\/$/,'/$1/sejong/');
      if(!Object.hasOwn(owners,target))continue;
      for(const name of new Set(names.get(r.name)===1?[r.full_name,r.name]:[r.full_name])){
        for(const suffix of [...variants[kind],...supplementalVariants[kind]]){
          const query=name+suffix;
          if(excluded.has(query)||ambiguous.has(query))continue;
          if(targets.has(query)&&targets.get(query)!==target){targets.delete(query);ambiguous.add(query);}
          else targets.set(query,target);
        }
      }
    }
  }
  return targets;
}
// Only existing reviewed directional route URLs. No reverse-route inference.
const ROUTE_PROVINCES={'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','경기도':'경기','강원특별자치도':'강원','충청북도':'충북','충청남도':'충남','전북특별자치도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주'};
function reviewedRouteTargets(records,owners,excluded=new Set()){
  const bySlug=new Map(records.map(r=>[r.slug,r])), counts=new Map(),targets=new Map(),ambiguous=new Set();
  const short=r=>ROUTE_PROVINCES[r.name]||(r.name.length>2?r.name.replace(/[시군구]$/,''):r.name);
  for(const r of records.filter(r=>['시도','시','군','구'].includes(r.level))){
    const n=short(r);counts.set(n,(counts.get(n)||0)+1);
  }
  bySlug.set('airport-gimhae',{name:'김해공항',full_name:'부산광역시 강서구 김해국제공항',level:'공항'});
  const labels=r=>{
    if(r.level==='공항')return ['김해공항','김해국제공항'];
    const full=r.full_name.replace(/\s+/g,''), province=ROUTE_PROVINCES[r.full_name.split(' ')[0]];
    const n=short(r), qualified=r.full_name.split(' ').slice(1,-1).join('')+n;
    return [...new Set([full,province&&r.level!=='시도'?province+qualified:null,counts.get(n)===1?n:null].filter(Boolean))];
  };
  const add=(q,p)=>{
    if(excluded.has(q)||ambiguous.has(q))return;
    if(targets.has(q)&&targets.get(q)!==p){targets.delete(q);ambiguous.add(q);}
    else targets.set(q,p);
  };
  for(const [target,owner] of Object.entries(owners)){
    const m=target.match(/^\/routes\/(daeri|taksong)\/([^/]+)\/([^/]+)\/$/);
    if(!m||owner!=='/sitemap-reviewed-routes.xml')continue;
    const [,kind,a,b]=m,from=bySlug.get(a),to=bySlug.get(b);
    if(!from||!to||a===b)continue;
    const suffixes=kind==='daeri'?['대리운전','장거리대리운전','대리운전요금','대리비조회']:['탁송','자동차탁송','장거리탁송','탁송비용','자동차탁송비용'];
    for(const x of labels(from))for(const y of labels(to))for(const suffix of suffixes)add(x+y+suffix,target);
  }
  return targets;
}
function truckTargetQueries(inv){
  return new Set([...inv.types,...inv.truckCombinationQueries,...inv.truckCostQueries,...inv.tons.flatMap(t=>[t+'탁송',t+'화물차탁송']),
    ...EXTRA.filter(q=>/화물차|탱크로리|암롯|암롤|무진동|군포복합물류센터|특수차|대형차|캠핑카|트레일러|^5톤/.test(q))]);
}
function pathOf(url) {
  try {const u=new URL(url);if(!['jeongukdaeri.kr','www.jeongukdaeri.kr'].includes(u.hostname))return null;return decodeURIComponent(u.pathname).replace(/\/?$/,'/');}catch{return null;}
}
// Fragments (e.g. industrial-logistics) and percent-encoded Korean paths share the same indexable document.
function targetOwnership(owners,targetPath){
  if(typeof targetPath!=='string'||!targetPath.startsWith('/')||targetPath.startsWith('//'))return null;
  const ownerPath=pathOf('https://jeongukdaeri.kr'+targetPath);
  return ownerPath?owners[ownerPath]||null:null;
}
// Discover unlisted search-result hosts without assuming they are commercial competitors.
function discoverSearchHosts(items){
  const hosts=new Map();
  for(const [i,item] of items.entries()){
    try{
      const u=new URL(item.link),host=u.hostname.toLowerCase().replace(/^www\./,'');
      if(!['http:','https:'].includes(u.protocol)||host==='jeongukdaeri.kr'||hosts.has(host))continue;
      hosts.set(host,{host,position:i+1,url:u.href,title:String(item.title||'').replace(/<[^>]*>/g,'').slice(0,200)});
    }catch{}
  }
  return [...hosts.values()].slice(0,10);
}
function diagnose(row){
  if(row.error)return {...row,visibility:'query-error'};
  const matches=row.matches||[], target=row.targetPath?pathOf('https://jeongukdaeri.kr'+row.targetPath):null;
  const exact=target?matches.filter(m=>pathOf(m.url)===target):[];
  const competitors=Object.entries(row.comparisons||{}).flatMap(([domain,items])=>items.map(m=>({domain,position:m.position}))).sort((a,b)=>a.position-b.position);
  const best=matches.length?Math.min(...matches.map(m=>m.position)):null;
  const targetBest=exact.length?Math.min(...exact.map(m=>m.position)):null;
  return {...row,siteBestPosition:best,targetBestPosition:targetBest,bestCompetitor:competitors[0]||null,
    visibility:target?(exact.length?'target-found':matches.length?'other-site-page-only':'site-not-found'):(matches.length?'site-found-target-unverified':'site-not-found'),
    competitorPositionGap:best!==null&&competitors.length?best-competitors[0].position:null};
}
const unique = a => [...new Set(a.map(q=>String(q).trim()).filter(Boolean))];
function inventory(root=ROOT) {
  const dir=path.join(root,'data/legal-regions');
  const regions=unique(fs.readdirSync(dir).filter(f=>/^\d\d\.json$/.test(f)).sort().flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')).full_names));
  const byLast=new Map();
  for(const region of regions){const last=region.split(' ').at(-1);byLast.set(last,(byLast.get(last)||0)+1);}
  const names=unique(regions.flatMap(r=>{const last=r.split(' ').at(-1);return byLast.get(last)===1?[r,last]:[r];}));
  const truck=fs.readFileSync(path.join(root,'service/heavy-truck-taksong/index.html'),'utf8');
  const types=unique([...truck.matchAll(/<option value="\d+">([^<]+탁송)<\/option>/g)].map(m=>m[1]));
  const tons=unique([...truck.matchAll(/(\d+(?:\.\d+)?톤)화물차탁송/g)].map(m=>m[1]));
  const baseTruck=JSON.parse(fs.readFileSync(path.join(root,'data/nationwide-truck-types-20261122.json'),'utf8'));
  const extraTruck=JSON.parse(fs.readFileSync(path.join(root,'data/special-truck-types-20261126.json'),'utf8'));
  const truckAliases=unique([...baseTruck.types,...extraTruck.types].flatMap(t=>t.aliases));
  const tableStart=truck.indexOf('<tbody',truck.indexOf('id="truck-filter-type"'));
  const tableEnd=truck.indexOf('</tbody>',tableStart);
  if(tableStart<0||tableEnd<=tableStart)throw Error('Missing visible truck tonnage/body consultation table');
  const truckCombinationQueries=unique([...truck.slice(tableStart,tableEnd).matchAll(/(\d+(?:\.\d+)?톤[가-힣A-Za-z0-9]+탁송)/g)].map(m=>m[1]));
  const truckCostQueries=unique([...truckAliases.flatMap(t=>['비용','요금조회','견적','예약','문의','업체'].map(s=>t+'탁송'+s)),...tons.flatMap(t=>[t+'탁송비용',t+'화물차탁송비용',t+'탁송요금']),...truckCombinationQueries.flatMap(q=>[q+'비용',q+'견적'])]);
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/keywords/catalog.json'),'utf8'));
  const destinationTerms=(catalog.items||[]).filter(x=>x.state==='linked' && x.term).flatMap(x=>/자전거|종주|산행|설악산|지리산|덕유산/.test(x.term)?[x.term+'탁송']:[x.term+'대리운전',x.term+'탁송']);
  const structuredKeywords=[], curatedRecords=[];
  for(const f of fs.readdirSync(path.join(root,'data')).filter(f=>/^naver-regional-focus-.*\.json$/.test(f)||/^(seo-keywords|blog-priority-regional-keywords|blog-regional-keywords|blog-regional-work-100|cycling-search-keywords-20261106|service-center-keywords-20261117)\.json$/.test(f))){
    const data=JSON.parse(fs.readFileSync(path.join(root,'data',f),'utf8'));
    const collect=(x)=>{if(!x||typeof x!=='object')return;for(const [k,v] of Object.entries(x)){if(k==='keyword'&&typeof v==='string')structuredKeywords.push(v);else if(k==='keywords'&&Array.isArray(v))structuredKeywords.push(...v.filter(t=>typeof t==='string'));if(typeof v==='object')collect(v);}};
    collect(data);
    if(Array.isArray(data.priority))curatedRecords.push(...data.priority);
    if(f==='cycling-search-keywords-20261106.json')for(const group of Object.values(data.groups||{}))if(Array.isArray(group))structuredKeywords.push(...group.filter(t=>typeof t==='string'));
  }
  const curated=unique([...structuredKeywords,...Object.keys(mountainLocalAliases),...CONTACT_FARE_FOCUS,...nicheCommercialIntents.queries,...QUERIES,...FOCUS_150,...Object.keys(TARGET_LANDINGS),...PRIORITY,...OWNER_REPORT_QUERIES,...EXTRA,...types,...truckCombinationQueries,...truckCostQueries,...tons.flatMap(t=>[t+'탁송',t+'화물차탁송']),...destinationTerms]);
  const exclude=new Set(curated);
  const regional=unique(names.flatMap(n=>SUFFIXES.map(s=>n+s))).filter(q=>!exclude.has(q));
  return {regions, curated, regional, types, tons, truckCombinationQueries, truckCostQueries, curatedRecords};
}
function rotation(items, slot, count) {
  if(!items.length)return [];
  return Array.from({length:Math.min(count,items.length)},(_,i)=>items[((slot*count+i)%items.length+items.length)%items.length]);
}
// The last full run selected 60 off-sitemap queries and no sitemap-owned
// regional entries. Keep the 92-query budget and separate the two rotations.
// Reserve focused hourly checks for each commercial group, including four truck queries; the rest of
// the curated inventory retains its own complete deterministic rotation.
const FOCUS_GROUPS=Object.freeze({
  kangwon:['강원랜드새벽대리운전','정선카지노대리운전','사북대리운전','고한대리운전','하이원대리운전'],
  price:['자동차 탁송 비용 조회','차량 탁송 비용 조회','대리운전 비용 조회','지방대리운전요금','장거리 대리','대리운전 예약','탁송비용조회'],
  cycling:['통일전망대자전거길종주탁송','통일전망대경포대탁송','통일전망대영덕탁송','국토종주자전거길종주탁송','섬진강인증센터탁송','영산강인증센터탁송','동해안인증센터탁송','담양댐영산강하굿둑탁송','임실배알도탁송','낙동강 자전거길종주탁송','백두대간 자전거 종주방법','낙동강자전거길종주','낙동강자전거길종주탁송','낙동강길종주','섬진강자전거길종주','섬진강자전거길종주탁송','섬진강자전거길 완벽정리','섬진강길종주','섬진강자전거길','동해안자전거길종주탁송','동해안자전거길종주탁송완벽정리','동해안길종주','국토종주자전거길','국토종주자전거길탁송','국토종주자전거길 완벽정리','영산강자전거길종주탁송','금강자전거길종주탁송'],
  mountain:['설악산탁송','설악산종주탁송','설악산탁송 요금표','오색소공원탁송','백담사탁송','한계령탁송','지리산탁송','지리산종주탁송','지리산탁송 요금표','성삼재중산리탁송','덕유산탁송'],
  night:['법인카드대리운전','법인대리운전','새벽대리운전','야간대리운전','24시탁송'],
  niche:nicheCommercialIntents.focus,
  contactFare:CONTACT_FARE_FOCUS,
  truck:['법인화물차탁송','화물차탁송 세금계산서','5톤탁송','5톤무진동탁송','무진동화물차탁송','군포복합물류센터탁송','군포복합물류센터 5톤탁송','25톤암롤탁송','25톤카고탁송','25톤탱크로리탁송','특수차탁송','화물차탁송요금','1톤카고탁송','2.5톤탑차탁송','3.5톤냉동탑차탁송','5톤윙바디탁송','5톤윙바디탁송비용','11톤카고탁송','11톤윙바디탁송','14톤냉동탑차탁송','25톤덤프트럭탁송','25톤윙바디탁송','25톤카고탁송견적','25톤탱크로리탁송비용','25톤암롤탁송비용','5톤급수차탁송','5톤살수차탁송','5톤준설차탁송','5톤진공흡입차탁송','1톤고소작업차탁송','3.5톤사다리차탁송','5톤카고크레인탁송','5톤집게차탁송','추레라헤드탁송','셀프로더탁송','특장차탁송견적']
});
function curatedSelection(curated,slot){
  const remaining=new Set(curated),queries=[],groups={};
  for(const [name,list] of Object.entries(FOCUS_GROUPS)){
    const eligible=list.filter(q=>remaining.has(q));
    for(const q of eligible)remaining.delete(q);
    const count=Math.min(name==='cycling'||name==='truck'?4:name==='mountain'||name==='price'?3:2,eligible.length);
    queries.push(...rotation(eligible,slot,count));
    groups[name]={keywords:eligible.length,perRun:count,cycleHours:count?Math.ceil(eligible.length/count):0};
  }
  const general=[...remaining],count=Math.min(24-queries.length,general.length);
  return {queries:[...queries,...rotation(general,slot,count)],groups,generalCycleHours:count?Math.ceil(general.length/count):0};
}
// Deterministic round-robin across target pages. Preserve every query exactly once
// per cycle, but avoid spending an entire sample on one locality's spelling variants.
function diverseTargetOrder(queries,targetMap){
  if(!targetMap)return queries;
  const byTarget=new Map();
  for(const q of queries){
    const target=targetMap.get(q)||q;
    if(!byTarget.has(target))byTarget.set(target,[]);
    byTarget.get(target).push(q);
  }
  const byProvince=new Map();
  for(const [target,items] of byTarget){
    const parts=target.split('/');
    const bucket=parts[1]==='routes'?'routes/'+parts[2]:parts.slice(1,3).join('/');
    if(!byProvince.has(bucket))byProvince.set(bucket,[]);
    byProvince.get(bucket).push(items);
  }
  // Interleave service/province groups, then take one query per target in each pass.
  let buckets=[...byProvince.values()].map(items=>({items,i:0})), groups=[];
  while(buckets.length){
    for(const b of buckets)groups.push({items:b.items[b.i++],i:0});
    buckets=buckets.filter(b=>b.i<b.items.length);
  }
  const ordered=[];
  while(groups.length){
    for(const g of groups)ordered.push(g.items[g.i++]);
    groups=groups.filter(g=>g.i<g.items.length);
  }
  return ordered;
}
function plan(inv, now=new Date(), ownedRegional=null, aliasQueries=[], routeQueries=[], targetMap=null) {
  const slot=Math.floor(now.getTime()/3600000);
  const curated=inv.curated.filter(q=>!PRIORITY.includes(q)), curatedPlan=curatedSelection(curated,slot);
  const owned=ownedRegional===null?[]:inv.regional.filter(q=>ownedRegional.has(q));
  const other=ownedRegional===null?inv.regional:inv.regional.filter(q=>!ownedRegional.has(q));
  const aliasBudget=Math.min(24,aliasQueries.length),routeBudget=Math.min(6,routeQueries.length), regionalBudget=60-aliasBudget-routeBudget;
  const ownedBudget=Math.min(12,owned.length),otherBudget=Math.min(regionalBudget-ownedBudget,other.length);
  const additionalOwned=Math.min(regionalBudget-ownedBudget-otherBudget,owned.length-ownedBudget);
  const ownedCount=ownedBudget+additionalOwned;
  const ownedCycleHours=ownedCount?Math.ceil(owned.length/ownedCount):0,otherCycleHours=otherBudget?Math.ceil(other.length/otherBudget):0;
  return {slot,queries:unique([...PRIORITY,...curatedPlan.queries,...rotation(diverseTargetOrder(aliasQueries,targetMap),slot,aliasBudget),...rotation(diverseTargetOrder(routeQueries,targetMap),slot,routeBudget),...rotation(diverseTargetOrder(owned,targetMap),slot,ownedCount),...rotation(diverseTargetOrder(other,targetMap),slot,otherBudget)]),
    coverage:{regions:inv.regions.length,curated:inv.curated.length,regional:inv.regional.length,truckTypes:inv.types.length,truckTonnages:inv.tons.length,truckCostQueries:inv.truckCostQueries.length,truckCombinationQueries:inv.truckCombinationQueries.length,
      curatedCycleHours:Math.max(curatedPlan.generalCycleHours,...Object.values(curatedPlan.groups).map(g=>g.cycleHours)),curatedGeneralCycleHours:curatedPlan.generalCycleHours,focusGroups:curatedPlan.groups,regionalCycleHours:Math.max(ownedCycleHours,otherCycleHours),
      reviewedRouteQueries:routeQueries.length,reviewedRoutePerRun:routeBudget,reviewedRouteCycleHours:routeBudget?Math.ceil(routeQueries.length/routeBudget):0,
      regionalAliasQueries:aliasQueries.length,regionalAliasPerRun:aliasBudget,regionalAliasCycleHours:aliasBudget?Math.ceil(aliasQueries.length/aliasBudget):0,
      regionalOwnedPerRun:ownedCount,regionalOtherPerRun:otherBudget,regionalOwnedCycleHours:ownedCycleHours,regionalOtherCycleHours:otherCycleHours}};
}
// A malformed HTTP 200 response is not a zero-result search. Retry this
// response shape once and retain only a safe diagnostic code (never body or credentials).
async function fetchSearchItems(endpoint,headers,fetchImpl=fetch){
  const safeCode=data=>{
    const code=data?.errorCode??data?.error?.errorCode??data?.error?.code??data?.code;
    return typeof code==='string'&&/^[A-Za-z0-9_-]{1,32}$/.test(code)?code:
      Number.isSafeInteger(code)?String(code):null;
  };
  const problems=[];
  for(let attempt=0;attempt<2;attempt++){
    const res=await fetchImpl(endpoint,{headers,signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error('HTTP '+res.status);
    let data;
    try{data=await res.json();}catch{problems.push('invalid-json');continue;}
    if(Array.isArray(data?.items))return data.items;
    const code=safeCode(data);
    problems.push(code?'api-code:'+code:'items-missing-or-not-array');
  }
  throw Error('Invalid response after one retry ('+problems.join('; ')+')');
}
async function main(){
  const inv=inventory(), truckQueries=truckTargetQueries(inv);
  const {regionsFromLegal}=await import('./dynamic-url-inventory.mjs');
  const records=regionsFromLegal(ROOT), regionalTargets=regionalTargetMap(records,inv.curatedRecords);
  const owners=JSON.parse(fs.readFileSync(path.join(ROOT,'data/sitemap-url-owners.json'),'utf8'));
  const mapCoverage=inv.regional.filter(q=>regionalTargets.has(q)).length;
  if(records.length!==inv.regions.length||mapCoverage!==inv.regional.length)throw Error('Regional query target census mismatch: '+mapCoverage+'/'+inv.regional.length);
  const ownedRegional=new Set(inv.regional.filter(q=>Object.hasOwn(owners,regionalTargets.get(q))));
  const aliasTargets=regionalAliasTargets(records,owners,new Set([...inv.curated,...inv.regional,...Object.keys(SPECIAL_TARGETS),...Object.keys(TARGET_LANDINGS)]));
  for(const [query,target] of aliasTargets)regionalTargets.set(query,target);
  const routes=reviewedRouteTargets(records,owners,new Set([...regionalTargets.keys(),...Object.keys(SPECIAL_TARGETS),...Object.keys(TARGET_LANDINGS)]));
  for(const [query,target] of routes)regionalTargets.set(query,target);
  const curatedSet=new Set(inv.curated);
  const routeQueries=[...routes.keys()].filter(q=>!curatedSet.has(q));
  const selected=plan(inv,new Date(),ownedRegional,[...aliasTargets.keys()],routeQueries,regionalTargets);
  selected.coverage.distinctRegionalTargetsInSample=new Set(selected.queries.map(q=>regionalTargets.get(q)).filter(Boolean)).size;
  selected.coverage.distinctAliasTargetsInSample=new Set(selected.queries.map(q=>aliasTargets.get(q)).filter(Boolean)).size;
  selected.coverage.reviewedRouteTargets=routes.size;
  selected.coverage.ownerReportQueries=OWNER_REPORT_QUERIES.length;
  selected.coverage.ownerReportQueriesThisRun=selected.queries.filter(q=>OWNER_REPORT_QUERIES.includes(q)).length;
  selected.coverage.regionalTargetMapped=mapCoverage;
  selected.coverage.regionalTargetSitemapOwned=ownedRegional.size;
  const report={...selected,checkedAt:new Date().toISOString(),source:'Naver web-document API top 100, not integrated search or URL indexing',results:[]};
  const id=process.env.NAVER_SEARCH_CLIENT_ID, secret=process.env.NAVER_SEARCH_CLIENT_SECRET;
  const save=()=>fs.writeFileSync('naver-all-keyword-result.json',JSON.stringify(report,null,2)+'\n');
  if(!id||!secret){report.error='Missing Naver Search API credentials';save();throw Error(report.error);}
  let failures=0;
  report.failureDetails=[];
  for(const query of selected.queries){
    try{
      const endpoint=new URL('https://naverapihub.apigw.ntruss.com/search/v1/webkr');
      endpoint.search=new URLSearchParams({query,display:'100',start:'1'}).toString();
      const items=await fetchSearchItems(endpoint,{'X-NCP-APIGW-API-KEY-ID':id,'X-NCP-APIGW-API-KEY':secret});
      const targetPath=targetFor(query,truckQueries,regionalTargets);
      report.results.push(diagnose({query,inspected:items.length,discoveredSearchHosts:discoverSearchHosts(items),matches:inspect(items),comparisons:Object.fromEntries(COMPETITORS.map(d=>[d,inspect(items,d)])),targetPath,targetSitemapOwner:targetOwnership(owners,targetPath)}));
    }catch(e){failures++;report.failureDetails.push({query,error:e.message});report.results.push({query,error:e.message});if(/HTTP (401|403|429)/.test(e.message)||failures>=5)break;}
  }
  report.unattempted=selected.queries.length-report.results.length;
  report.checked=report.results.filter(r=>!r.error).length;
  report.siteObserved=report.results.filter(r=>r.matches?.length).length;
  report.failed=failures;
  report.targetFound=report.results.filter(r=>r.visibility==='target-found').length;
  report.otherPageOnly=report.results.filter(r=>r.visibility==='other-site-page-only').length;
  report.targetUnknown=report.results.filter(r=>!r.error&&!r.targetPath).length;
  report.targetOutsideSitemap=report.results.filter(r=>!r.error&&r.targetPath&&!r.targetSitemapOwner).length;
  // Non-owned dynamic pages may intentionally be noindex; don't treat their absence
  // as a ranking failure or instruct automatic index submission.
  report.opportunities=report.results.filter(r=>!r.error&&(!r.targetPath||r.targetSitemapOwner)&&(r.visibility==='site-not-found'||r.visibility==='other-site-page-only'||r.competitorPositionGap>0)).map(({query,visibility,siteBestPosition,targetBestPosition,bestCompetitor,targetPath,targetSitemapOwner})=>({query,visibility,siteBestPosition,targetBestPosition,bestCompetitor,targetPath,targetSitemapOwner}));
  // Group distinct search observations by canonical target, rather than treating
  // many aliases as separate page edits. Keep non-owned targets in a separate
  // eligibility queue; a broad hub result is not proof of cannibalization.
  const targetGroups=new Map(),eligibilityGroups=new Map();
  for(const row of report.results){
    if(row.error||!row.targetPath)continue;
    const target=pathOf('https://jeongukdaeri.kr'+row.targetPath);
    if(!target)continue;
    const groups=row.targetSitemapOwner?targetGroups:eligibilityGroups;
    const group=groups.get(target)||{targetPath:target,owner:row.targetSitemapOwner||null,checked:0,exact:0,otherPageOnly:0,siteMissing:0,queries:[],observedPaths:[]};
    group.checked++;
    if(row.visibility==='target-found')group.exact++;
    if(row.visibility==='other-site-page-only')group.otherPageOnly++;
    if(row.visibility==='site-not-found')group.siteMissing++;
    if(row.visibility!=='target-found'){
      group.queries.push({query:row.query,siteBestPosition:row.siteBestPosition});
      for(const match of row.matches||[]){const observed=pathOf(match.url);if(observed&&observed!==target&&!group.observedPaths.includes(observed))group.observedPaths.push(observed);}
    }
    groups.set(target,group);
  }
  report.targetReviewQueue=[...targetGroups.values()].filter(g=>g.otherPageOnly||g.siteMissing)
    .sort((a,b)=>b.otherPageOnly-a.otherPageOnly||b.siteMissing-a.siteMissing||a.targetPath.localeCompare(b.targetPath));
  report.targetEligibilityQueue=[...eligibilityGroups.values()].sort((a,b)=>b.checked-a.checked||a.targetPath.localeCompare(b.targetPath));
  const discovered=new Map();
  for(const row of report.results)for(const entry of row.discoveredSearchHosts||[]){
    const current=discovered.get(entry.host)||{host:entry.host,queryCount:0,bestPosition:Infinity,exampleQueries:[]};
    current.queryCount++;
    current.bestPosition=Math.min(current.bestPosition,entry.position);
    if(current.exampleQueries.length<5)current.exampleQueries.push(row.query);
    discovered.set(entry.host,current);
  }
  report.discoveredSearchHosts=[...discovered.values()].sort((a,b)=>b.queryCount-a.queryCount||a.bestPosition-b.bestPosition);
  // Focus rows are search API observations only; missing/unattempted observations are not zero impressions.
  const groupFor=new Map(Object.entries(FOCUS_GROUPS).flatMap(([group,queries])=>queries.map(q=>[q,group])));
  const byQuery=new Map(report.results.map(r=>[r.query,r]));
  report.focusResults=selected.queries.filter(q=>PRIORITY.includes(q)||groupFor.has(q)).map(query=>{
    const row=byQuery.get(query),targetPath=targetFor(query,truckQueries,regionalTargets);
    return {query,group:PRIORITY.includes(query)?'priority':groupFor.get(query),targetPath,targetSitemapOwner:targetOwnership(owners,targetPath),visibility:!row?'not-attempted':row.error?'query-error':row.visibility,siteBestPosition:row?.siteBestPosition??null,targetBestPosition:row?.targetBestPosition??null,error:row?.error??null};
  });
  report.ownerReportFocus=OWNER_REPORT_QUERIES.map(query=>({query,intendedTargetPath:targetFor(query,truckQueries,regionalTargets),observation:report.focusResults.find(r=>r.query===query)??null}));
  console.log(JSON.stringify({focusResults:report.focusResults,ownerReportFocus:report.ownerReportFocus}));
  console.log(JSON.stringify({discoveredSearchHosts:report.discoveredSearchHosts.slice(0,15),representativeUrlMismatches:report.results.filter(r=>r.visibility==='other-site-page-only'&&r.targetSitemapOwner).slice(0,20).map(r=>({query:r.query,targetPath:r.targetPath,observedPaths:(r.matches||[]).slice(0,3).map(m=>pathOf(m.url))}))}));
  console.log(JSON.stringify({targetReviewQueue:report.targetReviewQueue.slice(0,15),targetEligibilityQueue:report.targetEligibilityQueue.slice(0,10)}));
  save();
  console.log(JSON.stringify({checked:report.checked,siteObserved:report.siteObserved,failed:report.failed,targetFound:report.targetFound,otherPageOnly:report.otherPageOnly,targetUnknown:report.targetUnknown,targetOutsideSitemap:report.targetOutsideSitemap,coverage:report.coverage}));
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'# 전국 전체 키워드 순환 검색 점검\n\n'+Object.entries(report.coverage).map(([k,v])=>'- '+k+': '+(typeof v==='object'?JSON.stringify(v):v)).join('\n')+'\n\n- 정상 조회: '+report.checked+'\n- 사이트 발견: '+report.siteObserved+'\n- 실패: '+failures+'\n- 미시도: '+report.unattempted+'\n\n웹문서 API 결과이며 통합검색 순위나 색인 확정이 아닙니다. 순환 기간은 모든 예약 실행이 정상 수행될 때의 이론값입니다.\n');
  if(process.env.GITHUB_STEP_SUMMARY){
    const lines=report.focusResults.map(r=>'| '+r.group+' | '+r.query+' | '+(r.targetPath??'미설정')+' | '+(r.siteBestPosition??'미확인')+' | '+(r.targetBestPosition??'미확인')+' | '+r.visibility+' |');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'\n## 주요 검색어 대표 URL 비교\n\n| 구분 | 검색어 | 목표 URL | 사이트 순위 | 대표 URL 순위 | 상태 |\n|---|---|---|---:|---:|---|\n'+lines.join('\n')+'\n\n- 대표 URL 확인: '+report.targetFound+'\n- 다른 자사 URL만 확인: '+report.otherPageOnly+'\n- 목표 URL 미설정: '+report.targetUnknown+'\n- 사이트맵 미등록 대표 URL (색인 적격성 별도 검수): '+report.targetOutsideSitemap+'\n- 개선 후보: '+report.opportunities.length+'\n');
  }
  if(process.env.GITHUB_STEP_SUMMARY){
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'\n- 중복 검색어를 통합한 대표 페이지 개선 후보: '+report.targetReviewQueue.length+'\n- 별도 색인 적격성 확인 대상: '+report.targetEligibilityQueue.length+'\n');
  }
  if(failures||report.unattempted){
    console.error(JSON.stringify({failureDetails:report.failureDetails,unattempted:report.unattempted}));
    throw Error('Partial search monitoring; inspect artifact');
  }
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={fetchSearchItems,inventory,plan,rotation,PRIORITY,SUFFIXES,diagnose,targetOwnership,SPECIAL_TARGETS,targetFor,truckTargetQueries,regionalTargetMap,regionalAliasTargets,reviewedRouteTargets,FOCUS_GROUPS,diverseTargetOrder,OWNER_REPORT_QUERIES};
