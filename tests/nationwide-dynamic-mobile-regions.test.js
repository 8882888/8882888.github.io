'use strict';
// Coverage is generated from the committed 17 province files; no fake branch,
// fare, ride record or 20,562 duplicate keyword pages are created.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {createNationwideLocalityExplorer}=require('../lib/nationwide-locality-explorer');
const regions=[],byFull=new Map(),bySlug=new Map(),childrenByParent=new Map(),provinces=[];
for(let i=1;i<=17;i++){
 const file='data/legal-regions/'+String(i).padStart(2,'0')+'.json';
 const doc=JSON.parse(read(file));const names=doc.full_names;
 assert(names.length>0&&new Set(names).size===names.length,file+' must be nonempty and duplicate-free');
 assert(names[0]===doc.province,file+' must begin with its province');
 provinces.push(doc.province);
 for(const full of names){
  assert(!byFull.has(full),'Nationwide duplicate full locality: '+full);
  const parts=full.split(' '),parentName=parts.slice(0,-1).join(' '),parent=byFull.get(parentName);
  if(parts.length>1)assert(parent,'Parent not found for '+full);
  const r={name:parts.at(-1),level:parts.length===1?'시도':/리$/.test(parts.at(-1))?'리':/읍$/.test(parts.at(-1))?'읍':/면$/.test(parts.at(-1))?'면':/구$/.test(parts.at(-1))?'구':/군$/.test(parts.at(-1))?'군':/시$/.test(parts.at(-1))?'시':'동',full_name:full,slug:'test-'+regions.length,parent_slug:parent?.slug||null};
  regions.push(r);byFull.set(full,r);bySlug.set(r.slug,r);
  if(parent){const kids=childrenByParent.get(parent.slug)||[];kids.push(r);childrenByParent.set(parent.slug,kids)}
 }
}
assert.equal(provinces.length,17,'All seventeen provinces must be loaded');
assert(regions.length>=20562,'Preserve at least the current 20,562 legal locality paths while allowing future region additions');
const explorer=createNationwideLocalityExplorer({regions,bySlug,childrenByParent,servicePath:(r,kind)=>'/'+kind+'/'+r.slug+'/'});
assert(explorer.indexedAliases>regions.length,'Region aliases should include qualified and unique shorthand names');
for(const full of provinces){
 const r=byFull.get(full),children=explorer.childrenFor(r);
 assert(children.length>0,full+' must present useful descendants or children');
 assert.equal(new Set(children.map(x=>x.full_name)).size,children.length,'No repeated subareas in '+full);
 for(const kind of ['daeri','taksong']){
  const page=explorer.chooser(r,kind);
  assert(page.includes('id="nationwide-subareas-20261107"'),full+' mobile chooser missing');
  assert(page.includes('<summary')&&page.includes('<details'),full+' must be collapsed on mobile');
  assert.equal(page.split('class="nationwide-child-region"').length-1,children.length,
    full+' must display each child exactly once');
  assert.equal(page.split('href="/fare/?service=').length-1,children.length,
    full+' must provide one quote link for every child');
 }
}
// Full legal names must agree across service links, estimates and card artwork.
const {render:renderKeywordCard}=require('../lib/exact-keyword-card');
let checked=0;
for(const region of regions){
 if(region.name==='(직할)')continue;
 for(const [kind,service,estimate] of [
  ['daeri','대리운전','대리비견적'],['taksong','탁송','탁송비견적']
 ]){
  const keyword=region.full_name+service;
  const menu=explorer.localServiceMenu(region,kind);
  const terms=kind==='daeri'?['법인대리운전','법인카드대리운전','기업대리운전','골프대리운전','골프일일기사','장거리대리운전','VIP대리운전','고급대리운전','고급CEO대리운전','CEO수행기사','일일기사']:['화물차탁송','화물자동차탁송','특장차탁송','지역탁송','장거리탁송'];
  for(const term of terms){
   assert.equal(explorer.resolveServiceBooking(region.full_name+term),'/'+kind+'/'+region.slug+'/#local-service-booking');
  }
  assert(menu.includes('id="local-service-booking"'));
  assert(menu.includes(kind==='daeri'?'/service/corporate/#nationwide-ceo-daeri-booking-20261124':'/service/heavy-truck-taksong/'));
  if(kind==='daeri')assert(menu.includes('/service/daily-driver/#nationwide-executive-driver-booking-20261124'));
  const detail=explorer.resolve(keyword);
  assert.equal(detail?.region,region,'Incorrect locality for '+keyword);
  assert.equal(detail.kind,kind,keyword);
  assert.equal(detail.url,'/'+kind+'/'+region.slug+'/',keyword);
  if(['시도','시','군','구','읍','면','동','리'].includes(region.level)){
   const longTerm=kind==='daeri'?'장거리대리운전':'장거리탁송';
   const longKeyword=region.full_name+' '+longTerm;
   assert.equal(explorer.resolve(longKeyword+' 예약').url,detail.canonical+'#local-long-distance',longKeyword);
   assert.equal(explorer.resolve(longKeyword+' 요금').url,explorer.estimateUrl(region,kind),longKeyword);
   assert(menu.includes('id="local-long-distance"'),longKeyword);
  }
  const regionalTerm=kind==='daeri'?'지역대리운전':'지역탁송';
  for(const suffix of [regionalTerm,regionalTerm+'예약']){
   assert.equal(explorer.resolve(region.full_name+suffix)?.url,detail.canonical+'#local-service-booking',region.full_name+suffix);
  }
  for(const suffix of [regionalTerm+'요금',regionalTerm+'비용견적',service+'요금',service+'비용',service+'견적']){
   assert.equal(explorer.resolve(region.full_name+suffix)?.url,explorer.estimateUrl(region,kind),region.full_name+suffix);
  }
  const price=explorer.resolve(region.full_name+estimate);
  assert.equal(price?.region,region,keyword);
  assert.equal(price.kind,kind,keyword);
  assert.equal(price.quote,true,keyword);
  const quoteUrl=new URL(price.url,'https://jeongukdaeri.kr');
  assert.equal(quoteUrl.pathname,'/fare/',keyword);
  assert.equal(quoteUrl.searchParams.get('service'),kind,keyword);
  assert.equal(quoteUrl.searchParams.get('from'),region.full_name,keyword);
  const svg=renderKeywordCard({keyword,region:region.full_name,kind,phone:'1811-4294'});
  assert(svg.includes('<title id="title">'+keyword+' | 스마트24 1811-4294</title>'),keyword);
  checked++;
 }
}
console.log('PASS '+checked+' nationwide locality and service combinations');
let categoriesChecked=0;
for(const region of regions){
 if(region.name==='(직할)')continue;
 for(const category of ['음식점','계곡','펜션','관광지','항구','골프장','카페','캠핑장','해수욕장','축제']){
  for(const [service,kind] of [['대리운전','daeri'],['장거리대리운전','daeri'],['탁송','taksong'],['장거리탁송','taksong']]){
   const keyword=region.full_name+' '+category+' '+service;
   const match=explorer.resolvePlaceCategory(keyword);
   assert.equal(match?.region,region,keyword);
   assert.equal(match.kind,kind,keyword);
   assert.equal(match.url,'/'+kind+'/'+region.slug+'/',keyword);
   categoriesChecked++;
  }
 }
}
assert.equal(explorer.resolvePlaceCategory('광주 항구 탁송'),null);
console.log('PASS '+categoriesChecked+' regional place-category search combinations');

const ganghwa=byFull.get('인천광역시 강화군');
const official=['강화읍','선원면','불은면','길상면','화도면','양도면','내가면','하점면','양사면','송해면','교동면','삼산면','서도면'];
assert.deepEqual(explorer.childrenFor(ganghwa).map(r=>r.name),official,
 'Ganghwa 13 official subdivisions must come from the nationwide dataset');
const ganghwaHtml=explorer.chooser(ganghwa,'daeri');
for(const town of official){
 const child=byFull.get('인천광역시 강화군 '+town);
 assert(ganghwaHtml.includes('href="/fare/?service=daeri&amp;from='+encodeURIComponent(child.full_name)+'"'),
  'Prefilled town estimate missing '+town);
}
assert.equal(explorer.childrenFor(byFull.get('서울특별시')).length,25,'Seoul 25 districts');
assert.equal(explorer.childrenFor(byFull.get('세종특별자치시')).length,33,
 'Sejong direct districts/towns must skip the internal (직할) grouping');
const cases=[
 ['강화군양도면대리운전','인천광역시 강화군 양도면','daeri'],
 ['인천광역시 강화군 화도면탁송','인천광역시 강화군 화도면','taksong'],
 ['강화읍대리비견적','인천광역시 강화군 강화읍','daeri'],
 ['서울강남구역삼동대리운전','서울특별시 강남구 역삼동','daeri'],
 ['부산해운대구우동탁송','부산광역시 해운대구 우동','taksong'],
 ['세종나성동대리운전','세종특별자치시 (직할) 나성동','daeri'],
 ['제주제주시연동탁송견적','제주특별자치도 제주시 연동','taksong']
];
for(const [keyword,locality,kind] of cases){
 const result=explorer.resolve(keyword);
 assert(result&&result.region.full_name===locality&&result.kind===kind,keyword+' wrong service or locality');
}
for(const keyword of ['중구대리운전','고성군대리운전','대구양도면대리운전']){
 assert.equal(explorer.resolve(keyword),null,'Ambiguous or invalid locality must not choose a false address: '+keyword);
}
const corporate=read('service/corporate/index.html');
const daily=read('service/daily-driver/index.html');
assert(corporate.includes('id="nationwide-ceo-daeri-booking-20261124"'));
assert(daily.includes('id="nationwide-executive-driver-booking-20261124"'));
assert(corporate.includes('전국 CEO·대표이사·임원 고급대리운전'));
assert(daily.includes('전국 CEO·임원 수행기사와 일일기사'));
for(const q of ['중구VIP대리운전','고성군법인카드대리운전','중구특장차탁송']){
 assert.equal(explorer.resolveServiceBooking(q),null,'Ambiguous or non-unique specialty locality: '+q);
}
const server=read('server.js');
for(const phrase of [
 "createNationwideLocalityExplorer({regions,bySlug,childrenByParent,servicePath,escapeHtml:esc})",
 "const nationwideSubareaChoices=regionalNationwideSubareaChooser(r,kind);",
 "nationwideRegionTarget(searchIntent)||regionalServiceTarget(searchIntent)",
 "const nationalDirect=rawQuery?(nationwideExplorer.resolve(rawQuery)||nationwideExplorer.resolvePlaceCategory(normalizedCompound)):null;",
 "const national=resolveRegionalCardKeyword(query)",
 "if(pathname==='/api/nationwide-locality-card.svg')"
])assert(server.includes(phrase),'Missing nationwide server integration: '+phrase);
const completeRouteHeading=server.indexOf("'<h3>지역 대표 완료 운행</h3>");
assert(completeRouteHeading>=0 && server.indexOf('  directQuoteForm+nationwideSubareaChoices+')<completeRouteHeading,
 'Mobile town chooser must appear above long ride lists');
assert(server.includes('const childLinks=!nationwideSubareaChoices&&related.length?'),
 'Do not duplicate nearby region links when the full nationwide selector is shown');
assert(!server.includes('ganghwaTownTarget('),'No special county-only query routing may survive');
assert(server.includes("location:target.startsWith('/fare/?')?target:encodeURI(target)"),
 'Protect query-string percent encodings from double encoding');
const history=JSON.parse(read('data/ride-history.json'));
assert.equal(history.length,2591,'The original 2591 completed ride records must stay intact');
console.log('PASS 17 provinces, 20,562 complete localities, mobile chooser, service intents, no ambiguous matching or invented prices');

 // Existing legal children remain available; sitemap-owned pages sort first.
 const ownerFixture={};
 for(const full of provinces){
  const province=byFull.get(full),kids=explorer.childrenFor(province);
  const last=kids.at(-1);
  for(const kind of ['daeri','taksong']){
   const url='/'+kind+'/'+last.slug+'/';ownerFixture[url]='/sitemap-priority.xml';
   const html=explorer.chooser(province,kind,{owners:ownerFixture});
   assert.equal(html.split('class="nationwide-child-region"').length-1,kids.length);
   assert.equal(html.split('href="/fare/?service=').length-1,kids.length);
   assert.ok(html.includes('기존 사이트맵 등록 지역 1곳을 먼저 표시합니다'));
   assert.ok(html.indexOf('href="'+url+'"')<html.indexOf('href="/'+kind+'/'+kids[0].slug+'/"')||kids.length===1);
   assert.ok(html.includes('네이버 색인 완료 수가 아닙니다'));
  }
 }
 console.log('PASS sitemap-owned priority navigation for all 17 provinces and both services');

const levelsChecked=new Set(regions.filter(r=>r.name!=='(직할)').map(r=>r.level));
assert.deepEqual([...levelsChecked].sort(),['시도','시','군','구','읍','면','동','리'].sort());
for(const [keyword,full,kind,anchor] of [
 ['경기도장거리대리운전','경기도','daeri','#local-long-distance'],
 ['제주장거리탁송','제주특별자치도','taksong','#local-long-distance'],
 ['제주시장거리탁송','제주특별자치도 제주시','taksong','#local-long-distance'],
 ['오산장거리탁송','경기도 오산시','taksong','#local-long-distance'],
 ['서울강남지역대리운전','서울특별시 강남구','daeri','#local-service-booking'],
 ['강화군양도면지역탁송','인천광역시 강화군 양도면','taksong','#local-service-booking']
]){
 const matched=explorer.resolve(keyword);
 assert.equal(matched?.region.full_name,full,keyword);
 assert.equal(matched.kind,kind,keyword);
 assert.equal(matched.url,matched.canonical+anchor,keyword);
 assert.equal(explorer.suggestions(keyword,{kind:kind==='daeri'?'taksong':'daeri'})[0]?.service_url,matched.canonical,keyword);
}
assert.equal(explorer.resolve('광주탁송')?.region.full_name,'광주광역시','Preserve established metropolitan taksong canonical');
assert.equal(explorer.resolve('경기광주지역탁송')?.region.full_name,'경기도 광주시','Qualified new regional intent must select Gyeonggi Gwangju');
for(const query of ['고성장거리대리운전','중구지역탁송','광주지역대리운전','대구양도면장거리탁송']){
 assert.equal(explorer.resolve(query),null,query);
}
const ambiguousSuggestions=explorer.suggestions('중구지역대리운전',{kind:'taksong'});
assert(ambiguousSuggestions.length>1);
assert(ambiguousSuggestions.every(item=>item.service_url.startsWith('/daeri/')));
console.log('PASS all eight administrative levels: long-distance and regional booking/quote intents, safe abbreviations and homonyms');
