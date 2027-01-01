'use strict';
// All tourist landmark search variants reuse the existing legal-region canonical.
// A source keyword is a service intent, never evidence of a completed dispatch.
const curated=require('../data/tourist-daeri-places-20261114.json');
const clean=v=>String(v??'').normalize('NFKC').replace(/[\s·_,.()\/-]+/g,'').toLowerCase();
const eligible=new Set(['시도','시','군','구']);
const hikingSuffixes=['단체대리운전','장거리대리운전','산행후대리운전','등산후대리운전','해맞이대리운전','신년산행대리운전'];
const mountain=x=>x.category==='산행·호수'&&/(산(?:국립공원)?|새재)$/.test(x.name);
const templeNames=new Set(['전등사','석모도보문사','양평용문사','해동용궁사','향일암','통도사','해인사','마곡사','직지사','낙산사','백담사','월정사','수타사']);
const sunriseNames=new Set(['정동진','추암촛대바위','간절곶','호미곶','성산일출봉','경포해변','향일암','낙산사']);
const temple=x=>templeNames.has(x.name)||/(표충사|운문사)$/.test(x.name);
const sunrise=x=>sunriseNames.has(x.name);
const mealSuffixes=['맛집대리운전','주변식당대리운전','식사후대리운전'];
const seasonalTopicFilters=new Map();
for(const term of ['산행','등산','산악회','산행대리운전','등산대리운전','산악회대리운전','산행후대리운전','등산후대리운전','신년산행대리운전','산악회단체대리운전'])seasonalTopicFilters.set(term,mountain);
for(const term of ['해맞이','해돋이','해맞이대리운전','해돋이대리운전'])seasonalTopicFilters.set(term,x=>sunrise(x)||['마니산','태백산국립공원'].includes(x.name));
for(const term of ['사찰','사찰대리운전'])seasonalTopicFilters.set(term,temple);
for(const term of ['단체대리운전','식사후대리운전','주변식당대리운전','맛집대리운전','단체귀가','장거리대리운전'])seasonalTopicFilters.set(term,x=>mountain(x)||temple(x)||sunrise(x)||leisure(x));
const leisure=x=>['숙박·리조트','골프·파크골프'].includes(x.category)||/(유원지|캠핑장|펜션|골프장|낚시터|계곡|리조트)/.test(x.name);
for(const term of ['숙박','리조트','펜션','캠핑장','골프장','유원지','낚시터','계곡','골프장대리운전'])seasonalTopicFilters.set(term,x=>clean(x.name).includes(term)||((term==='숙박'||term==='리조트')&&x.category==='숙박·리조트')||((term==='골프장'||term==='골프장대리운전')&&x.category==='골프·파크골프'));
function seasonalSuffixes(x){
 const suffixes=mountain(x)?[...hikingSuffixes,'산악회대리운전','해돋이대리운전','동호회대리운전','산악회단체대리운전']:temple(x)||sunrise(x)?['단체대리운전','장거리대리운전']:[];
 if(mountain(x)||temple(x)||sunrise(x))suffixes.push(...mealSuffixes);
 if(leisure(x))suffixes.push('단체대리운전','장거리대리운전',...mealSuffixes);
 if(sunrise(x))suffixes.push('해맞이대리운전','해돋이대리운전');
 return [...new Set(suffixes)];
}
function create({landmarks,regionByFullName,servicePath,esc,layout,host='jeongukdaeri.kr'}){
 const regions=[...regionByFullName.values()];
 function knownRegion(areas){
  if(!Array.isArray(areas)||!areas.length)return null;
  const fullNames=areas.map(x=>regionByFullName.get(x)).filter(x=>x&&eligible.has(x.level));
  const province=fullNames.find(x=>x.level==='시도');
  const exact=fullNames.find(x=>x.level!=='시도');
  if(exact)return exact;
  const local=regions.filter(r=>eligible.has(r.level)&&r.level!=='시도'&&areas.includes(r.name)&&(!province||r.full_name.startsWith(province.full_name+' ')));
  if(local.length===1)return local[0];
  if(local.length>1)return null; // Ambiguous district labels cannot be routed to another city.
  return province||null;
 }
 const byName=new Map();
 function add(name,region,category,aliases=[]){
  if(!region||!eligible.has(region.level))return;
  const id=clean(name);
  if(id.length<2||byName.has(id))return;
  byName.set(id,{name,region,category,aliases:[...new Set(aliases)].filter(x=>clean(x)!==id)});
 }
 for(const item of curated.places){
  const region=regionByFullName.get(item.region);
  if(!region)throw Error('Tourist keyword has unknown legal region: '+item.region+' / '+item.name);
  add(item.name,region,item.category,item.aliases);
 }
 for(const [name,areas] of landmarks||[]){
  if(/(?:혁신도시|(?:^|.)역$|톨게이트|주차장|환타지아)/.test(name))continue;
  const region=knownRegion(areas);
  if(region)add(name,region,/(해수욕장|해변|비치|항$)/.test(name)?'해변·항구':/(시장|장터)/.test(name)?'전통시장':/(계곡|산|호수|폭포)/.test(name)?'산행·호수':'관광명소');
 }
 const entries=[...byName.values()];
 const exactQueries=new Map();
 for(const item of entries)for(const alias of [item.name,...item.aliases]){
  for(const suffix of ['대리운전','대리',...seasonalSuffixes(item)]){
   const query=clean(alias+suffix),old=exactQueries.get(query);
   if(old&&old.region.full_name!==item.region.full_name)exactQueries.set(query,null);
   else if(!exactQueries.has(query))exactQueries.set(query,item);
  }
 }
 const hwado=regionByFullName.get('인천광역시 강화군 화도면');
 const bookingRegion=x=>x.name==='마니산'&&hwado?hwado:x.region;
 const resolve=query=>{
  const q=clean(query);
  if(!q||q.length>110)return null;
  const match=exactQueries.get(q);
  return match?servicePath(match.region,'daeri'):null;
 };
 function regionSection(region,kind){
  if(kind!=='daeri'||!['시','군','구','시도'].includes(region.level))return '';
  const nearby=entries.filter(x=>x.region.full_name===region.full_name).slice(0,9);
  if(!nearby.length)return '';
  const local=entries.filter(x=>x.region.full_name===region.full_name);
  const mountains=local.filter(mountain);
  const temples=local.filter(temple);
  const sunriseSpots=local.filter(sunrise);
  const mealGuide=temples.length||sunriseSpots.length?'<div data-seasonal-meal-booking="true">'+
   (temples.length?'<h3>'+esc(temples.map(x=>x.name).join('·'))+' 방문 후 식당 대리운전</h3><p>사찰 방문 일정을 마치고 외부 식당에서 식사한 뒤 귀가하는 경우, 사찰 이름만으로 접수하지 말고 실제 차량을 세운 식당이나 주차장 위치를 전달하세요. 산사 입구·외곽 식당은 기사 합류 장소와 출차 가능 여부도 확인합니다.</p>':'')+
   (sunriseSpots.length?'<h3>'+esc(sunriseSpots.map(x=>x.name).join('·'))+' 해맞이·해돋이 후 대리운전</h3><p>해맞이 일정 뒤 주변 식당이나 숙소에서 출발할 때는 행사장과 실제 차량 위치를 구분하고 교통 통제·혼잡 여부를 확인하세요. 새벽 또는 이른 오전에는 희망 출발 시각에 맞춰 기사 수급을 사전에 상담합니다.</p>':'')+
   '<p>단체 모임이라면 차량별 목적지·출발시각·결제 조건을 구분하세요. 시외 이동은 통행료·기사 복귀 교통편을 별도 확인합니다. <a href="/service/long-distance-daeri/">장거리 귀가 예약 안내</a> · <a href="/fare/?service=daeri">대리운전 예상요금 조회</a> · <a href="tel:18114294">단체 대리운전 상담 1811-4294</a></p></div>':'';
  const hikeGuide=mountains.length?'<div data-hiking-group-guide="true"><h3>'+esc(mountains.map(x=>x.name).join('·'))+' 산행 후 단체 대리운전 예약</h3>'+
   '<p>신년산행·해맞이·산악회 등산을 마치고 주변 식당에서 식사와 음주 후 귀가할 때는 산 입구가 아니라 차량이 실제 주차된 식당 또는 주차장으로 예약하세요. '+(region.full_name==='인천광역시 강화군'?'강화 마니산·고려산·혈구산 모임은 식사 장소와 차량별 김포·인천·서울 등 도착지를 구분해 전달해 주세요. ':'')+'여러 대가 동시에 출발하면 차량별 목적지, 기사 필요 대수와 식사 종료 예정시간을 먼저 알려 주세요.</p>'+
   '<p>외곽에서 수도권 또는 다른 시·도로 장거리 귀가할 때는 기사 접근·복귀와 야간 도로 여건을 고려하여 사전에 배차 가능 여부를 상담하세요. 즉시 배차나 고정요금은 보장하지 않습니다.</p>'+
   '<p><a href="/service/long-distance-daeri/">산행 후 장거리대리운전 예약 안내</a> · <a href="/fare/?service=daeri">차량별 귀가 예상요금 조회</a> · <a href="tel:18114294">단체 예약 상담 1811-4294</a></p></div>':'';
  return '<section id="tourist-landmark-daeri-guide"><h2>'+esc(region.name)+' 주요 관광지·전통시장 대리운전</h2>'+
   '<p>아래는 '+esc(region.name)+'의 관광지와 시장 이름을 기준으로 찾는 대리운전 상담 검색어입니다. 실제 운행완료 후기나 해당 장소 기사 상주를 의미하지 않습니다. 주차장·출발시각·도착지·기사 복귀 조건을 먼저 확인하세요.</p><ul>'+
   nearby.map(x=>'<li><strong>'+esc(x.name+'대리운전')+'</strong> · '+esc(x.name+'대리')+
    ' · <a href="/fare/?service=daeri&amp;from='+encodeURIComponent(x.name)+'">출발·도착 예상요금</a></li>').join('')+
   '</ul>'+hikeGuide+mealGuide+'<p><a href="/daeri/tourist-spots/">전국 관광지 대리운전·대리 검색 더 보기</a> · <a href="tel:18114294">1811-4294 예약 상담</a></p></section>';
 }
 function page(query=''){
  const q=clean(String(query||'').slice(0,80));
  const topic=seasonalTopicFilters.get(q);
  const matches=q?entries.filter(x=>topic?topic(x):exactQueries.get(q)===x||[x.name,...x.aliases].some(v=>clean(v).includes(q)||clean(v+'대리운전').includes(q)||clean(v+'대리').includes(q))):entries;
  const featuredNames=['마니산','관악산','용문산','치악산','칠갑산','마이산','월출산','주왕산','금정산','정동진','간절곶','호미곶','석모도보문사','해동용궁사','향일암','통도사'];
  const featured=featuredNames.map(n=>entries.find(x=>x.name===n)).filter(Boolean);
  const seasonalNavigation='<nav aria-label="관광지 이용 목적별 검색"><p>'+
   [['산행·산악회','산행'],['해맞이·해돋이','해맞이'],['사찰 방문','사찰'],['단체 귀가','단체대리운전'],['숙박·리조트','숙박'],['골프장','골프장'],['계곡','계곡']].map(([label,term])=>'<a href="/daeri/tourist-spots/?q='+encodeURIComponent(term)+'">'+esc(label)+'</a>').join(' · ')+
   (q?' · <a href="/daeri/tourist-spots/">전체 관광지 보기</a>':'')+'</p></nav>';
  const seasonalDiscovery=q?'':'<section id="seasonal-daeri-destination-links"><h2>산행·해맞이·사찰별 대리운전 예약 지역 바로가기</h2><p>방문 명소를 선택하면 실제 차량 출발지 안내와 예상요금을 확인할 수 있습니다. 단체 예약은 차량별 귀가 목적지와 희망 출발시간을 구분합니다.</p><ul>'+
   featured.map(x=>'<li><a href="'+esc(servicePath(bookingRegion(x),'daeri'))+'">'+esc(x.name+' 대리운전 예약 지역 안내')+'</a></li>').join('')+
   '</ul><p><a href="/service/long-distance-daeri/#hiking-group-intercity-daeri-20270101">산행 후 장거리·단체 대리운전 예약 안내</a> · <a href="tel:18114294">전화 상담 1811-4294</a></p></section>';
  const byProvince=new Map();
  for(const x of matches){const p=x.region.full_name.split(' ')[0];if(!byProvince.has(p))byProvince.set(p,[]);byProvince.get(p).push(x)}
  const sections=[...byProvince].map(([province,items])=>
   '<section><h2>'+esc(province)+' 주요 관광지·전통시장 대리운전</h2><ul>'+
   items.map(x=>'<li><strong>'+esc(x.name+'대리운전')+'</strong> · <span>'+esc(x.name+'대리')+'</span>'+
    (x.aliases.length?' · 통칭 '+x.aliases.map(a=>esc(a+'대리운전')+' / '+esc(a+'대리')).join(', '):'')+
    '<p>'+esc(bookingRegion(x).full_name)+' · '+esc(x.category)+' · <a href="'+esc(servicePath(bookingRegion(x),'daeri'))+'">지역 대리운전 안내</a> · <a href="/fare/?service=daeri&amp;from='+encodeURIComponent(x.name)+'">출발·도착 요금조회</a></p></li>').join('')+
   '</ul></section>').join('');
  const body='<section><h1>전국 유명 관광지·전통시장 대리운전·대리 검색</h1>'+
   '<p>속초관광시장대리운전·속초관광시장대리처럼 현장에서 사용하는 통칭도 검색할 수 있습니다. 속초관광시장·속초관광수산시장·속초중앙시장은 같은 장소로 묶고 속초시 대리운전 안내로 연결합니다.</p>'+
   '<p>전국 주요 관광시장·해변·항구·관광단지·계곡·관광명소의 출발지 상담 안내이며, 개별 장소마다 새로운 중복 검색 페이지를 만들지 않습니다. 실제 배차 확정이나 완료 운행기록을 뜻하지 않습니다.</p>'+
   '<form method="get" action="/daeri/tourist-spots/"><label for="tourist-daeri-q">관광지 또는 시장명 검색</label> '+
   '<input id="tourist-daeri-q" name="q" type="search" maxlength="80" value="'+esc(String(query||'').slice(0,80))+'" placeholder="속초관광시장대리운전"> <button type="submit">관광지 찾기</button></form>'+
   '<p><a href="/fare/?service=daeri">대리운전 예상요금 조회</a> · <a href="/reviews/history/?kind=daeri">확인된 완료 운행기록</a> · <a href="tel:18114294">1811-4294 예약 상담</a></p>'+
   '<p>검색 결과: '+matches.length+'개 장소 · '+(q?'검색 결과는 같은 대표 페이지 주소를 사용합니다.':'전국 17개 시·도 명소를 기존 지역 안내로 연결합니다.')+'</p>'+seasonalNavigation+'</section>'+seasonalDiscovery+
   '<section id="new-year-hiking-group-daeri"><h2>전국 새해 산행·해맞이 후 단체 대리운전</h2><p>강화 마니산·고려산·혈구산 등 새해 산행 명소에서 하산 후 산악회나 동호회가 식사와 음주를 마친 경우, 차량이 주차된 식당 이름과 출발 예정시간, 차량별 귀가 목적지를 확인합니다. 여러 대를 동시에 요청하거나 서울·경기·인천 등 다른 지역으로 장거리 이동할 경우 기사 수급과 복귀 교통편을 미리 확인하세요.</p><p>산행 후 고객이 동승하는 귀가는 대리운전이며 차량만 다른 등산로 입구로 이동하는 종주 차량회수는 탁송입니다. <a href="/service/long-distance-daeri/">장거리대리운전 안내</a> · <a href="/fare/?service=daeri">차량별 예상요금 조회</a> · <a href="tel:18114294">단체 예약 상담 1811-4294</a></p></section>'+
   '<section id="seasonal-meal-daeri"><h2>사찰 방문·해맞이 후 주변 식당 대리운전</h2><p>산악회와 동호회가 방문 일정을 마치고 외부 식당에서 모임을 가진 뒤 여러 대의 차량을 이용해 귀가할 때는 차량별 출발 위치, 희망 시간, 목적지 및 결제 방식을 미리 정리합니다. 새벽·오전 또는 외곽 관광지는 당일 기사 배정이 어려울 수 있어 사전 상담이 필요합니다.</p><p><a href="/service/long-distance-daeri/">관광지 장거리대리운전 예약</a> · <a href="/fare/?service=daeri">출발·도착 예상요금</a> · <a href="tel:18114294">단체 예약 상담 1811-4294</a></p></section>'+
   (sections||'<section><p>일치하는 관광지 명칭이 없습니다. 정확한 지역을 알고 있다면 <a href="/region/">행정구역 검색</a>에서 조회하세요.</p></section>')+
   '<section><h2>관광지에서 대리운전 부를 때</h2><p>시장·축제장·관광지 출입구와 실제 차량 주차장이 다를 수 있습니다. 기사와 만날 위치와 목적지, 출발 희망 시각을 알려주고 야간·주말·외곽 지역은 미리 배차 가능 여부를 확인하세요. 상담 가능 지역 안내는 상주 기사 또는 즉시 배차 보장이 아닙니다.</p><p>기록되지 않은 실제 운행후기나 지역별 고정요금을 만들어 표시하지 않습니다.</p></section>';
  return layout('전국 관광지 대리운전 | 산행·해맞이·사찰·전통시장 단체 예약',
   '마니산 등 전국 산행·산악회, 해맞이·사찰 방문 후 단체 및 장거리 대리운전 상담. 속초관광시장·전통시장·해변·항구 지역별 예약과 출발·도착 요금조회 1811-4294.',
   body,'https://'+host+'/daeri/tourist-spots/');
 }
 return {resolve,page,regionSection,entries,keywordVariants:exactQueries.size,sourcePlaces:curated.places.length};
}
module.exports={create,clean};
