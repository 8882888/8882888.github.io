'use strict';
// Reuse the existing seventeen legal-region source files loaded by server.js.
// This is a regional navigation and estimate intent resolver, not a price,
// dispatch, branch-location or ride-completion database.
const compact=value=>String(value||'').normalize('NFKC').replace(/[\s·_.,()\-/]+/g,'').trim();
const provinceNames={
 '서울특별시':['서울','서울시'],'부산광역시':['부산','부산시'],
 '대구광역시':['대구','대구시'],'인천광역시':['인천','인천시'],
 '광주광역시':['광주','광주시'],'대전광역시':['대전','대전시'],
 '울산광역시':['울산','울산시'],'세종특별자치시':['세종','세종시'],
 '경기도':['경기'],'강원특별자치도':['강원','강원도'],
 '충청북도':['충북'],'충청남도':['충남'],
 '전북특별자치도':['전북','전라북도'],'전라남도':['전남'],
 '경상북도':['경북'],'경상남도':['경남'],
 '제주특별자치도':['제주','제주도']
};
// Correct only a terminal service typo in user queries; never rewrite legal names or create keyword URLs.
const normalizeQuery=value=>compact(value).replace(/탁소(?=(?:전화예약|예약|요금조회|비용조회|요금견적|비용견적|요금|비용|견적|비견적|비)?$)/,'탁송');
const localityLevels=new Set(['시도','시','군','구','읍','면','동','리']);
const longDistanceTerms=[
 ['장거리대리운전','daeri'],['시외대리운전','daeri'],
 ['장거리자동차탁송','taksong'],['장거리차량탁송','taksong'],['장거리탁송','taksong']
];
const longDistanceSuffixes=longDistanceTerms.flatMap(([term,kind])=>[
 ...['요금견적','비용견적','요금','비용','견적'].map(tail=>[term+tail,kind,true]),
 [term+'예약',kind,false],[term,kind,false]
]);
const regionalTerms=[['지역대리운전','daeri'],['지역자동차탁송','taksong'],['지역차량탁송','taksong'],['지역탁송','taksong']];
const regionalSuffixes=regionalTerms.flatMap(([term,kind])=>[
 ...['요금견적','비용견적','요금','비용','견적'].map(tail=>[term+tail,kind,true]),
 [term+'예약',kind,false],[term,kind,false]
]);
// Overnight service phrases are navigational intent, never new keyword URLs.
const overnightTerms=[["새벽장거리대리운전","daeri"],["심야장거리대리운전","daeri"],["야간장거리대리운전","daeri"],["24시장거리대리운전","daeri"],["24시간장거리대리운전","daeri"],["새벽장거리대리","daeri"],["장거리새벽대리운전","daeri"],["24시간대리운전","daeri"],["24시대리운전","daeri"],["24시간대리","daeri"],["24시대리","daeri"],["24시긴대리","daeri"],["24시긴대리운전","daeri"],["새벽대리운전","daeri"],["새벽대리","daeri"],["심야대리운전","daeri"],["야간대리운전","daeri"],["24시탁송","taksong"],["24시간탁송","taksong"],["새벽탁송","taksong"],["심야탁송","taksong"],["야간탁송","taksong"],["24시자동차탁송","taksong"],["24시간자동차탁송","taksong"],["새벽자동차탁송","taksong"],["새벽장거리탁송","taksong"],["심야장거리탁송","taksong"],["야간장거리탁송","taksong"]];
const daytimeTerms=["출퇴근대리운전","출근대리운전","퇴근대리운전","출퇴근대리","출근대리","퇴근대리","정기출퇴근대리운전","낮대리운전","낮대리","주간대리운전","주간대리","낮시간대리운전","오전대리운전","오후대리운전","평일낮대리운전","낮장거리대리운전","주간장거리대리운전","출퇴근일일기사"];
const daytimeSuffixes=daytimeTerms.flatMap(term=>[...['요금견적','비용견적','요금','비용','견적'].map(tail=>[term+tail,'daeri',true]),[term+'예약','daeri',false],[term,'daeri',false]]).sort((a,b)=>b[0].length-a[0].length);
const overnightSuffixes=overnightTerms.flatMap(([term,kind])=>[
 ...['요금견적','비용견적','요금','비용','견적'].map(tail=>[term+tail,kind,true]),
 [term+'예약',kind,false],[term,kind,false]
]).sort((a,b)=>b[0].length-a[0].length);
const suffixes=[
 ...regionalSuffixes,
 ...[['대리운전','daeri'],['자동차탁송','taksong'],['차량탁송','taksong'],['탁송','taksong']].flatMap(([term,kind])=>[
  ...['요금견적','비용견적','요금','비용','견적'].map(tail=>[term+tail,kind,true]),
  [term+'예약',kind,false]
 ]),
 ['대리비조회','daeri',true],['탁송비조회','taksong',true],['대리비견적','daeri',true],['탁송비견적','taksong',true],
 ['대리운전견적','daeri',true],['탁송견적','taksong',true],
 ['대리비','daeri',true],['탁송비','taksong',true],
 ['자동차탁송','taksong',false],['차량탁송','taksong',false],
 ['대리운전','daeri',false],['탁송','taksong',false],['대리','daeri',false]
];
// Qualified locality + explicit specialized service + booking action.
// Bounded grammar, not new indexable pages or a stored cartesian product.
const combinedBookingTerms=new Map([["카드대리운전","daeri"],["신용카드대리운전","daeri"],["체크카드대리운전","daeri"],["카드결제대리운전","daeri"],["법인카드대리운전","daeri"],["24시카드대리운전","daeri"],["24시신용카드대리운전","daeri"],["24시체크카드대리운전","daeri"],["24시카드결제대리운전","daeri"],["24시법인카드대리운전","daeri"],["24시간카드대리운전","daeri"],["24시간신용카드대리운전","daeri"],["24시간체크카드대리운전","daeri"],["24시간카드결제대리운전","daeri"],["24시간법인카드대리운전","daeri"],["야간카드대리운전","daeri"],["야간신용카드대리운전","daeri"],["야간체크카드대리운전","daeri"],["야간카드결제대리운전","daeri"],["야간법인카드대리운전","daeri"],["심야카드대리운전","daeri"],["심야신용카드대리운전","daeri"],["심야체크카드대리운전","daeri"],["심야카드결제대리운전","daeri"],["심야법인카드대리운전","daeri"],["새벽카드대리운전","daeri"],["새벽신용카드대리운전","daeri"],["새벽체크카드대리운전","daeri"],["새벽카드결제대리운전","daeri"],["새벽법인카드대리운전","daeri"],["장거리카드대리운전","daeri"],["장거리신용카드대리운전","daeri"],["장거리체크카드대리운전","daeri"],["장거리카드결제대리운전","daeri"],["장거리법인카드대리운전","daeri"],["골프장대리운전","daeri"],["골프장왕복대리운전","daeri"],["골프장일일기사","daeri"],["법인대리운전","daeri"],["단체대리운전","daeri"],["프리미엄대리운전","daeri"],["고급대리운전","daeri"],["수행기사","daeri"],["일일기사","daeri"],["출퇴근일일기사","daeri"],["호텔대리운전","daeri"],["리조트대리운전","daeri"],["펜션대리운전","daeri"],["음식점대리운전","daeri"],["서비스센터입고탁송","taksong"],["서비스센터출고탁송","taksong"],["정비소입고탁송","taksong"],["수리완료탁송","taksong"],["블루핸즈입고탁송","taksong"],["블루핸즈출고탁송","taksong"],["오토큐입고탁송","taksong"],["오토큐출고탁송","taksong"],["국산차탁송","taksong"],["수입차탁송","taksong"],["전기차탁송","taksong"],["중고차탁송","taksong"],["매매단지탁송","taksong"],["경매장탁송","taksong"],["수출차량탁송","taksong"],["렌터카탁송","taksong"],["렌트카탁송","taksong"],["사고대차탁송","taksong"],["렌터카회수탁송","taksong"],["캐피탈반납차탁송","taksong"],["공항탁송","taksong"],["화물차탁송","taksong"],["대형트럭탁송","taksong"],["특수차탁송","taksong"],["특장차탁송","taksong"],["윙바디탁송","taksong"],["냉동탑차탁송","taksong"],["탱크로리탁송","taksong"],["덤프트럭탁송","taksong"],["고소작업차탁송","taksong"],["캠핑카탁송","taksong"],["자동차검사소탁송","taksong"],["구조변경검사탁송","taksong"],["1톤화물차탁송","taksong"],["2점5톤화물차탁송","taksong"],["3점5톤화물차탁송","taksong"],["5톤화물차탁송","taksong"],["8톤화물차탁송","taksong"],["11톤화물차탁송","taksong"],["25톤화물차탁송","taksong"]]);
// Place-related booking verbs reuse canonical legal-region pages and the existing quote screen.
// No location + keyword pages are generated and no venue availability is inferred.
const placeCategories=["숙박시설","관광호텔","호텔","모텔","리조트","콘도","풀빌라","팬션","펜션","음식점","맛집","횟집","장어집","카페","계곡","관광지","항구","골프장","캠핑장","오토캠핑장","글램핑장","글램핑","야영지","해수욕장","축제"].sort((a,b)=>b.length-a.length);
const placeBookingServices=[['대리운전','daeri'],['대리','daeri'],['자동차탁송','taksong'],['차량탁송','taksong'],['탁송','taksong']];
for(const category of placeCategories)for(const [service,kind] of placeBookingServices){
 const term=category+service;
 if(!combinedBookingTerms.has(term))combinedBookingTerms.set(term,kind);
}
// Business vehicle movement uses existing legal-region pages, not new keyword URLs.
const businessPlaceCategories=["산업단지","공단","물류센터","복합물류센터","자동차경매장","중고차경매장","경매장","중고차매매단지","매매단지","매매상사","자동차매매상사","수출단지","중고차수출단지","수출업체","항만","폐차장","자동차폐차장","폐차업체","정비소","공업사","자동차서비스센터","서비스센터","정비센터","렌터카","렌트카","리스반납","장기렌터카반납"].sort((a,b)=>b.length-a.length);
for(const category of businessPlaceCategories)for(const service of ['자동차탁송','차량탁송','탁송']){
 const term=category+service;
 if(!combinedBookingTerms.has(term))combinedBookingTerms.set(term,'taksong');
}
const combinedBookingActions=new Map([["전화예약",false],["예약",false],["요금조회",true],["비용조회",true],["전화번호",false],["연락처",false],["금액",true],["금액조회",true]]);
// New core expressions use only previously unsupported action pairs, so legacy
// 예약/요금/장거리 routing and established specialist pages keep priority.
const coreBookingTerms=new Map([...[["대리운전","daeri"],["대리","daeri"],["자동차탁송","taksong"],["차량탁송","taksong"],["탁송","taksong"]],...overnightTerms,...longDistanceTerms,...regionalTerms,...daytimeTerms.map(term=>[term,'daeri'])].filter(([term])=>!combinedBookingTerms.has(term)));
const coreBookingActions=new Map([['전화예약',false],['요금조회',true],['비용조회',true],['전화번호',false],['연락처',false],['금액',true],['금액조회',true]]);
const coreBookingPattern=new RegExp('^(.+?)('+[...coreBookingTerms.keys()].sort((a,b)=>b.length-a.length).join('|')+')('+[...coreBookingActions.keys()].sort((a,b)=>b.length-a.length).join('|')+')$');
const combinedBookingPattern=new RegExp('^(.+?)('+[...combinedBookingTerms.keys()].sort((a,b)=>b.length-a.length).join('|')+')('+[...combinedBookingActions.keys()].sort((a,b)=>b.length-a.length).join('|')+')$');
const isPlaceholder=r=>!r||/^\(직할\)$/.test(r.name||'');
function createNationwideLocalityExplorer({regions,childrenByParent,bySlug,servicePath,escapeHtml}){
 if(!Array.isArray(regions)||!regions.length)throw Error('Nationwide legal regions are unavailable');
 const escaped=escapeHtml||((x)=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])));
 const aliases=new Map(),ambiguous=new Set(),ambiguousRegions=new Map();
 function register(value,region){
  const key=compact(value);
  if(key.length<2||isPlaceholder(region))return;
  if(ambiguous.has(key)){ambiguousRegions.get(key).set(region.full_name,region);return;}
  const existing=aliases.get(key);
  if(existing&&existing.full_name!==region.full_name){aliases.delete(key);ambiguous.add(key);ambiguousRegions.set(key,new Map([[existing.full_name,existing],[region.full_name,region]]))}
  else if(!existing)aliases.set(key,region);
 }
 const allByFull=new Map(regions.map(x=>[x.full_name,x]));
 for(const r of regions){
  if(isPlaceholder(r))continue;
  const full=String(r.full_name||r.name),parts=full.split(' ');
  const province=parts[0],names=provinceNames[province]||[];
  // Full address always wins; abbreviated names can only win if globally unique.
  register(full,r);
  register(full.replace(/\s*\(직할\)\s*/g,' '),r);
  register(r.name,r);
  if(parts.length>1){
   const tail=parts.slice(1).join(' ');
   register(tail,r);
   register(tail.replace(/\s*\(직할\)\s*/g,' '),r);
   register(parts.slice(-2).join(' '),r);
   // Common search names omit the city/county/district suffix. Retain the
   // collision guard so names such as 광주, 고성 and 중구 never guess a region.
   if(['시','군','구'].includes(r.level)){
    const shortName=r.name.slice(0,-1);
    if(shortName.length>=2){
     // A city sharing its own province's established short name must not steal that province's canonical search (제주 / 제주시).
     if(!names.some(alias=>compact(alias)===compact(shortName)))register(shortName,r);
     register(parts.slice(0,-1).concat(shortName).join(' '),r);
     for(const short of names)register(short+' '+parts.slice(1,-1).concat(shortName).join(' '),r);
    }
   }
   for(const short of names){
    register(short+' '+tail,r);
    register(short+' '+tail.replace(/\s*\(직할\)\s*/g,' '),r);
   }
  } else {
   for(const short of names)register(short,r);
  }
 }
 const childMap=childrenByParent||new Map();
 const slugMap=bySlug||new Map(regions.map(r=>[r.slug,r]));
 function childrenFor(r){
  const kids=childMap.get(r.slug)||[];
  const expanded=kids.flatMap(child=>isPlaceholder(child)?(childMap.get(child.slug)||[]):[child]);
  return [...new Map(expanded.filter(x=>x&&x.full_name&&!isPlaceholder(x)).map(x=>[x.full_name,x])).values()];
 }
 function forDisplay(r){
  const children=childrenFor(r);
  if(children.length)return {items:children,relationship:'하위'};
  if(!r.parent_slug)return {items:[],relationship:'하위'};
  const parent=slugMap.get(r.parent_slug);
  if(!parent)return {items:[],relationship:'인근'};
  const siblings=childrenFor(parent).filter(x=>x.slug!==r.slug);
  return {items:siblings,relationship:'같은 상위 지역의 다른'};
 }
 function estimateUrl(r,kind){
  return '/fare/?service='+kind+'&from='+encodeURIComponent(r.full_name);
 }
 function combinedBookingKey(query){return normalizeQuery(String(query||'').normalize('NFKC').replace(/([23])\s*\.\s*5(?=\s*톤\s*화물차\s*탁송)/g,'$1점5'));}
 function bookingMatch(key){
  const specialized=key.match(combinedBookingPattern);
  if(specialized)return {match:specialized,kind:combinedBookingTerms.get(specialized[2]),quote:combinedBookingActions.get(specialized[3])};
  const core=key.match(coreBookingPattern);
  return core?{match:core,kind:coreBookingTerms.get(core[2]),quote:coreBookingActions.get(core[3])}:null;
 }
 function combinedBookingChoices(query){
  const key=combinedBookingKey(query);if(!key||key.length>100)return null;
  const booking=bookingMatch(key);if(!booking||!ambiguous.has(booking.match[1]))return null;
  const [,place,service,action]=booking.match,kind=booking.kind;
  const candidates=[...ambiguousRegions.get(place).values()].filter(r=>localityLevels.has(r.level)&&aliases.get(compact(r.full_name))===r).sort((a,b)=>a.full_name.split(' ').length-b.full_name.split(' ').length||a.full_name.localeCompare(b.full_name,'ko')).slice(0,12).map(r=>({name:r.full_name,query:r.full_name+' '+service+action,slug:r.slug}));
  return {kind,term:service+action,candidates};
 }
 function resolveCombinedBooking(query){
  const key=combinedBookingKey(query);
  if(!key||key.length>100)return null;
  const booking=bookingMatch(key);if(!booking)return null;
  const [,place,service,action]=booking.match;
  if(ambiguous.has(place))return null;
  const region=aliases.get(place);if(!region||!localityLevels.has(region.level))return null;
  const {kind,quote}=booking,canonical=servicePath(region,kind);
  return {region,kind,term:service+action,quote,canonical,combinedBooking:true,url:quote?estimateUrl(region,kind):canonical+(['전화번호','연락처'].includes(action)?'#regional-contact-price-20261230':'#local-service-booking')};
 }
 function resolve(query){
  const key=normalizeQuery(query);
  if(!key||key.length>100)return null;
  const combined=resolveCombinedBooking(query);if(combined)return combined;
  const daytime=daytimeSuffixes.find(([term])=>key.endsWith(term)&&key.length>term.length);
  if(daytime){
   const [term,kind,quote]=daytime,place=key.slice(0,-term.length);
   const region=aliases.get(place);
   if(!region||ambiguous.has(place)||!localityLevels.has(region.level))return null;
   const canonical=servicePath(region,kind);
   return {region,kind,term,quote,canonical,url:quote?estimateUrl(region,kind):canonical};
  }
  const overnight=overnightSuffixes.find(([term])=>key.endsWith(term)&&key.length>term.length);
  if(overnight){
   const [term,kind,quote]=overnight,place=key.slice(0,-term.length);
   const region=aliases.get(place);
   if(!region||ambiguous.has(place)||!localityLevels.has(region.level))return null;
   const canonical=servicePath(region,kind);
   return {region,kind,term,quote,canonical,url:quote?estimateUrl(region,kind):canonical};
  }
  const longDistance=longDistanceSuffixes.find(([term])=>key.endsWith(term));
  if(longDistance){
   const [term,kind,quote]=longDistance;
   const region=aliases.get(key.slice(0,-term.length));
   if(region&&localityLevels.has(region.level)){
    const canonical=servicePath(region,kind);
    return {region,kind,term,quote,canonical,url:quote?estimateUrl(region,kind):canonical+'#local-long-distance'};
   }
   return null;
  }
  const matched=suffixes.find(([term])=>key.endsWith(term));
  if(!matched)return null;
  const [term,kind,quote]=matched,place=key.slice(0,-compact(term).length);
  // Preserve the established exact metropolitan service landing. Bare place
  // search and new regional/long-distance variants still require disambiguation.
  const legacyMetro=place==='광주'&&term==='탁송'?allByFull.get('광주광역시'):null;
  if(!place||(!legacyMetro&&ambiguous.has(place)))return null;
  const region=legacyMetro||aliases.get(place);
  if(!region)return null;
  const canonical=servicePath(region,kind);
  return {region,kind,term,quote,canonical,url:quote?estimateUrl(region,kind):regionalSuffixes.some(([suffix])=>suffix===term)?canonical+'#local-service-booking':canonical};
 }
 function resolvePlaceCategory(query){
  const key=normalizeQuery(query);
  if(!key||key.length>100)return null;
  const service=[...new Set([...overnightTerms.map(x=>x[0]),...longDistanceTerms.map(x=>x[0]),'대리운전','대리','자동차탁송','차량탁송','탁송'])].sort((a,b)=>b.length-a.length).find(term=>key.endsWith(term));
  if(!service)return null;
  const place=key.slice(0,-service.length);
  const kind=service.endsWith('탁송')?'taksong':'daeri';
  const categories=kind==='taksong'?[...placeCategories,...businessPlaceCategories].sort((a,b)=>b.length-a.length):placeCategories;
  const category=categories.find(term=>place.endsWith(term));
  if(!category)return null;
  const locality=place.slice(0,-category.length);
  if(!locality||locality==='광주'||ambiguous.has(locality))return null;
  const region=aliases.get(locality);
  if(!region)return null;
  const canonical=servicePath(region,kind);
  return {region,kind,category,canonical,url:canonical};
 }
 function localServiceMenu(r,kind){
  if(isPlaceholder(r))return '';
  const place=escaped(r.full_name.replace(/\s*\(직할\)/g,''));
  const driver=kind==='daeri';
  const links=driver?[
   ['/service/card-daeri/#card-night-booking-20261216','24시·심야 신용카드·체크카드 결제 상담'],
   ['/service/card-daeri/#card-long-booking-20261216','장거리 카드대리운전 예약'],
   ['/service/corporate/','법인대리운전 결제·정산'],
   ['/service/golf/','골프대리운전 편도·왕복'],
   ['/service/long-distance-daeri/','장거리대리운전 예약'],
   ['/service/corporate/#nationwide-ceo-daeri-booking-20261124','CEO·임원 고급대리운전'],
   ['/service/daily-driver/#nationwide-executive-driver-booking-20261124','여러 일정에 동행하는 CEO 수행기사'],
   [servicePath(r,'taksong'),'이 지역 차량탁송']
  ]:[
   ['/service/taksong/#service-center-direct-quote-20261215','서비스센터 정비 입고·출고 예상요금'],
   ['/service/taksong-purpose/#vehicle-inspection-tuning-20261215','자동차검사·구조변경검사 차량 이동'],
   ['/service/heavy-truck-taksong/','화물차탁송 톤수·차종별 운행 조건'],
   ['/service/aerial-work-truck-taksong/','고소작업차탁송 운행 조건'],
   ['/service/ladder-truck-taksong/','사다리차탁송 운행 조건'],
   ['/service/long-distance-taksong/','장거리 차량탁송 인수·인계'],
   [servicePath(r,'daeri'),'이 지역 대리운전']
  ];
  // Broad regions expose existing specialist activity guides; do not imply any
  // particular accommodation or tourist site exists in a small locality.
  const placeGuide=['시도','시','군','구'].includes(r.level)
   ?'<nav id="regional-activity-guide-20261228" aria-label="'+place+' 장소 유형별 이용 안내"><h3>숙박시설·관광지 이용 후 '+(driver?'귀가 예약':'차량 이동')+'</h3><p>실제 차량이 있는 주차 주소와 희망 시간을 확인하세요. 다음은 전국 장소 유형별 이용 안내이며 이 지역의 특정 업체나 배차를 보장하지 않습니다.</p><ul>'+
    [['stay','호텔·모텔·펜션·리조트'],['golf','골프장'],['food','맛집·횟집·음식점'],['valley','계곡'],['camping','캠핑장·글램핑'],['leisure','관광지·해수욕장']].map(([category,label])=>'<li><a href="/'+kind+'/activities/'+category+'/">'+label+' '+(driver?'대리운전':'차량탁송')+' 안내</a></li>').join('')+'</ul></nav>':'';
  const businessGuide=!driver&&['시도','시','군','구'].includes(r.level)
   ?'<nav id="regional-business-taksong-guide-20261228" aria-label="'+place+' 기업 차량 이동 안내"><h3>'+place+' 기업·사업장 차량탁송</h3><p>산업단지·물류센터·경매장·매매단지·수출단지·폐차장 등은 차량별 실제 출발 주소, 출차 승인 여부, 열쇠와 인수 담당자, 희망 시간을 확인합니다. 일반 거리요금은 주행 가능한 차량의 편도 이동 참고용이며 여러 대, 화물차 및 특수차의 견적은 별도 상담이 필요합니다. 주행 불가능한 차량은 견인 가능 여부를 별도로 확인하세요.</p><ul>'+
    [['/business/#industrial-logistics','산업단지·물류센터'],['/business/auction/','자동차경매장'],['/business/used-car/','중고차매매단지·매매상사'],['/business/export-port/','수출단지·항만'],['/business/scrapyard/#scrapyard-partnership','폐차장 차량 인계'],['/business/rental-car/','렌터카 회수·반납']].map(([url,label])=>'<li><a href="'+url+'">'+label+' 탁송 안내</a></li>').join('')+'</ul></nav>':'';
  const transportGuide=['시도','시','군','구'].includes(r.level)
   ?'<nav id="regional-transport-guide-20261228" aria-label="'+place+' 공항 및 항만 이동 안내"><h3>공항·항만 '+(driver?'귀가 예약':'차량탁송')+'</h3><p>공항 터미널과 주차 구역, 여객선 터미널과 출입 가능한 인계 장소를 구분하세요.'+(driver?' 고객 동승 이동은 실제 도착 예정시간을 확인합니다.':' 제주도 차량 선적은 도로 탁송과 별도 조건이며 수출 및 특수차는 차종과 반입 조건을 확인합니다.')+'</p><ul><li><a href="/blog/guides/airport-terminal-parking/">공항 터미널·장기주차 '+(driver?'대리운전':'탁송')+' 안내</a></li>'+(!driver?'<li><a href="/taksong/jeju/">제주도 차량 선적·인계 안내</a></li><li><a href="/fare/jeju/">육지→제주 차량 선적비 참고 조회</a></li><li><a href="/business/export-port/">수출 차량 항만 반입 안내</a></li>':'')+'</ul></nav>':'';
  const note=driver?'법인 행사나 골프장 귀가는 차량별 출발 시각과 목적지를, 임원 수행 일정은 방문 순서와 대기시간을 함께 알려주세요.':'화물차 자체를 이동할 때는 차량 톤수·차체 종류와 주행 가능 여부, 출발지와 도착지의 진입 조건을 알려주세요.';
  const localLongDistance=localityLevels.has(r.level)
   ?'<section id="local-long-distance"><h2>'+place+(driver?' 장거리대리운전':' 장거리탁송')+'</h2>'+
    '<p>'+(driver
     ?'시외 이동은 탑승 인원, 도착지, 경유·대기 여부와 출발 희망 시각을 함께 알려주세요. 심야에는 출발지까지 기사 접근과 운행 후 복귀 교통편에 따라 예약 가능 시간이 달라집니다.'
     :'다른 시·군·도까지 차량만 보낼 때는 차종과 주행 가능 여부, 열쇠 전달 방법, 도착지 수령자와 인계 가능 시간을 함께 알려주세요.')+'</p>'+
    '<p>'+((r.level==='시도')?'도·광역시 안에서도 시·군·구별 기사 접근 조건이 다르므로 실제 출발 도시와 목적지를 알려주세요.':(['시','군','구'].includes(r.level))?'시내와 외곽의 이동 조건이 다르므로 실제 읍·면·동과 차량 위치를 먼저 확인하세요.':(['면','리'].includes(r.level)
     ?'마을 안쪽에서 출발한다면 기사와 만날 도로명주소나 공용 주차장 위치, 차량이 드나들 수 있는 길을 알려주세요.'
     :'건물 지하주차장이나 상가에서 출발한다면 출입구, 주차 층과 차량 위치를 알려주세요.'))+'</p>'+
    '<p><a href="'+escaped(estimateUrl(r,kind))+'">이 지역 출발 예상요금 조회</a> · <a href="/service/long-distance-'+kind+'/">장거리 '+(driver?'대리운전 예약':'탁송 인수·인계')+' 안내</a></p></section>'
   :'';
  const overnightGuide=localityLevels.has(r.level)?'<section id="local-overnight-service-20261129"><h2>'+place+(driver?' 24시간대리운전·새벽 장거리 예약':' 24시탁송·새벽 차량 인수')+'</h2><p>'+(driver?'고객이 동승하는 심야 이동은 자정 이후 실제 출발 날짜와 시간, 하차 주소, 경유 여부를 확인합니다.':'고객이 동승하지 않는 야간 차량 이동은 실제 차량 보관 위치, 출차 허용 시각, 열쇠 전달 권한과 수령 가능 시간을 확인합니다.')+' '+(r.level==='시도'?'출발 시군구에 따라 기사 접근·복귀 조건이 다릅니다.':(['시','군','구'].includes(r.level)?'시내와 외곽의 기사 접근 및 복귀 교통편을 구분해 상담합니다.':'실제 도로명주소와 안전한 차량 합류 지점을 확인하세요.'))+' 상담 접수는 기사 배차 확정이 아닙니다.</p><p><a href="'+escaped(estimateUrl(r,kind))+'">이 지역 출발 예상요금</a> · <a href="'+(driver?'/service/long-distance-daeri/':'/special/24-hour-service/')+'">'+(driver?'새벽 장거리대리운전':'24시탁송 예약')+' 안내</a> · <a href="tel:18114294">전화 상담</a></p></section>':'';
  const daytimeGuide=driver&&localityLevels.has(r.level)?'<section id="local-daytime-commute-20261129"><h2>'+place+' 출퇴근대리운전·낮대리운전 예약</h2><p>고객 차량으로 출근하거나 퇴근하는 편도 이동, 낮 시간 병원·업무 방문, 기사 대기가 필요한 일정은 각각 구분해 상담합니다. '+(r.level==='시도'?'실제 출발 시군구와 도착지를 확인하세요.':(['시','군','구'].includes(r.level)?'출발지 주차 위치와 출근 도착 희망 시각을 확인하세요.':'정확한 차량 위치와 만날 수 있는 안전한 장소를 알려주세요.'))+' 반복 이용은 요일과 편도·왕복 일정, 변경·취소 및 기사 배정 조건을 사전에 협의하며 정기 전담 배차를 보장하지 않습니다.</p><p><a href="'+escaped(estimateUrl(r,kind))+'">이 지역 출발 편도 예상요금</a> · <a href="/service/daily-driver/#daytime-commute-guide-20261129">출퇴근·주간대리 예약 안내</a> · <a href="/service/long-distance-daeri/">낮 장거리대리운전</a></p></section>':'';
  return localLongDistance+overnightGuide+daytimeGuide+placeGuide+businessGuide+transportGuide+'<nav id="local-service-booking" aria-label="'+place+' 이용 목적별 안내"><h3>'+place+' 출발 '+(driver?'대리운전':'차량탁송')+' 선택</h3><p>'+note+'</p><ul>'+
   links.map(([url,label])=>'<li><a href="'+escaped(url)+'">'+label+'</a></li>').join('')+'</ul></nav>';
 }
 function resolveServiceBooking(query){
  const key=normalizeQuery(query).toUpperCase();
  if(key.length>100)return null;
  const match=key.match(/^(.+?)(고급CEO대리운전|CEO대리운전|CEO수행기사|CEO일일기사|대표이사대리운전|임원대리운전|고급대리운전|프리미엄대리운전|VIP대리운전|기업대리운전|법인카드대리운전|단체대리운전|골프장대리운전|골프대리운전|골프일일기사|법인일일기사|일일기사|법인대리운전|장거리대리운전|지역대리운전|화물자동차탁송|화물차탁송|특장차탁송|지역탁송|장거리탁송)$/);
  if(!match)return null;
  const region=aliases.get(match[1]);
  if(!region)return null;
  const kind=match[2].endsWith('탁송')?'taksong':'daeri';
  return servicePath(region,kind)+'#local-service-booking';
 }
 // Preserve an owned guide's discovery path even where its administrative
 // parent is not in the sitemap. The nearest owned ancestor links directly.
 const ownedBridgeCache=new WeakMap();
 function ownedBridges(owners,kind){
  let cache=ownedBridgeCache.get(owners);
  if(!cache){cache=new Map();ownedBridgeCache.set(owners,cache);}
  if(cache.has(kind))return cache.get(kind);
  const result=new Map(),owned=r=>r&&Object.hasOwn(owners,servicePath(r,kind));
  for(const child of regions){
   if(isPlaceholder(child)||!owned(child)||!child.parent_slug)continue;
   let parent=slugMap.get(child.parent_slug);
   // The internal direct-administration grouping is already expanded by childrenFor.
   while(isPlaceholder(parent)&&parent?.parent_slug)parent=slugMap.get(parent.parent_slug);
   if(!parent||owned(parent))continue;
   while(parent&&!owned(parent))parent=parent.parent_slug?slugMap.get(parent.parent_slug):null;
   if(!parent)continue;
   const group=result.get(parent.slug)||[];group.push(child);result.set(parent.slug,group);
  }
  cache.set(kind,result);return result;
 }
 function chooser(r,kind,{owners}={}){
  if(!r||!['daeri','taksong'].includes(kind))return '';
  const {items:direct,relationship}=forDisplay(r);
  const bridged=owners&&relationship==='하위'?ownedBridges(owners,kind).get(r.slug)||[]:[];
  const directSlugs=new Set(direct.map(child=>child.slug));
  const original=[...direct,...bridged.filter(child=>!directSlugs.has(child.slug))];
  const isOwned=child=>Boolean(owners&&Object.prototype.hasOwnProperty.call(owners,servicePath(child,kind)));
  // Preserve every legal locality link for customers, but place registered
  // search-discovery candidates before unregistered quote-only destinations.
  const items=owners?[...original.filter(isOwned),...original.filter(child=>!isOwned(child))]:original;
  const registered=owners?original.filter(isOwned).length:0;
  if(!items.length)return '';
  const label=kind==='daeri'?'대리운전':'탁송';
  const rows=items.map(child=>{
   const detail=servicePath(child,kind),estimate=estimateUrl(child,kind);
   return '<div class="nationwide-child-region" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;min-height:48px;padding:6px 0;border-bottom:1px solid #e0eaf5">'+
    '<a href="'+escaped(detail)+'" style="display:inline-flex;align-items:center;min-height:44px;flex:1 1 120px;color:#114677;font-weight:800;text-decoration:underline">'+escaped((directSlugs.has(child.slug)?child.name:child.full_name)+label)+'</a>'+
    '<a href="'+escaped(estimate)+'" rel="nofollow" style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;border-radius:8px;border:1px solid #bad1e8;background:#fff;padding:8px 12px;color:#104a80;font-weight:800;text-decoration:none">'+(kind==='daeri'?'대리비견적':'탁송비견적')+'</a></div>';
  }).join('');
  // A collapsed native details control prevents long lists from covering the
  // first mobile viewport; each region still has a direct quote action.
  return '<details id="nationwide-subareas-20261107" class="nationwide-subareas-20261107" style="margin:12px 0;border:1px solid #bbd2e8;border-radius:11px;background:#f8fbff;padding:10px">'+
   '<summary style="font-weight:900;cursor:pointer;min-height:48px;display:list-item;padding:10px 4px;line-height:1.45">'+
   escaped(r.name+' '+relationship+' 지역 '+items.length+'곳 · '+label+' 선택')+'</summary>'+
   '<p style="font-size:14px;line-height:1.6;margin:6px 0 10px">기존 전국 행정구역 데이터에 등록된 서로 다른 지역을 표시합니다. 지역명을 누르면 상세 안내, 견적을 누르면 해당 출발지가 입력됩니다. 실제 기사 상주·배차·요금 확정은 의미하지 않습니다.</p>'+
   (owners&&registered?'<p class="regional-sitemap-discovery-note" style="font-size:14px">기존 사이트맵 등록 지역 '+registered+'곳을 먼저 표시합니다. 이는 네이버 색인 완료 수가 아닙니다.</p>':'')+
   '<nav aria-label="'+escaped(r.full_name+' '+label+' 세부 지역')+'">'+rows+'</nav>'+
   '<p style="font-size:13px;margin:9px 0 0">행정구역 데이터는 시·도별 수록 기준일이 다를 수 있습니다. 현재 요금과 배차 가능 여부는 1811-4294로 확인합니다.</p></details>';
 }
 // Search existing administrative geography only, never speculative service branches.
 // Keep homonymous places separate by returning their fully qualified names.
 const searchRows=regions.filter(r=>!isPlaceholder(r)).map(r=>({
  region:r,full:compact(r.full_name),name:compact(r.name),
  short:compact(r.full_name.replace(/^(서울특별시|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|경기도|강원특별자치도|충청북도|충청남도|전북특별자치도|전라남도|경상북도|경상남도|제주특별자치도)\s*/,''))
 }));
 function suggestions(value,{kind='taksong',limit=8}={}){
  const normalized=combinedBookingKey(value);
  const max=Math.max(1,Math.min(12,Number(limit)||8));
  if(normalized.length<2||normalized.length>75)return [];
  const combined=bookingMatch(normalized);
 const term=combined?[combined.match[2]+combined.match[3],combined.kind]:[...daytimeSuffixes,...overnightSuffixes,...longDistanceSuffixes,...suffixes].find(([suffix])=>normalized.endsWith(suffix)&&normalized.length>suffix.length);
  const service=term?.[1]||(kind==='daeri'?'daeri':'taksong');
  const needle=term?normalized.slice(0,-term[0].length):normalized;
  if(needle.length<2)return [];
  const found=[],exactAlias=aliases.get(needle);
  for(const row of searchRows){
   const {region,full,name,short}=row;
   let rank=Number.POSITIVE_INFINITY;
   if(exactAlias&&exactAlias.full_name===region.full_name)rank=0;
   else if(full===needle)rank=0;
   else if(name===needle)rank=1;
   else if(short===needle)rank=2;
   else if(full.startsWith(needle)||short.startsWith(needle))rank=3;
   else if(name.startsWith(needle))rank=4;
   else if(full.includes(needle)||short.includes(needle))rank=5;
   if(!Number.isFinite(rank))continue;
   found.push({region,rank});
  }
  found.sort((a,b)=>a.rank-b.rank||
   a.region.full_name.split(' ').length-b.region.full_name.split(' ').length||
   a.region.full_name.localeCompare(b.region.full_name,'ko'));
  return found.slice(0,max).map(({region})=>({
   name:region.name,full_name:region.full_name,
   service_url:servicePath(region,service),
   quote_url:estimateUrl(region,service)
  }));
 }
 function imageUrl(query,kind){return '/api/nationwide-locality-card.svg?service='+kind+'&q='+encodeURIComponent(query)}
 return {resolve,resolveCombinedBooking,combinedBookingChoices,combinedBookingTermCount:combinedBookingTerms.size,combinedBookingActionCount:combinedBookingActions.size,coreBookingTermCount:coreBookingTerms.size,coreBookingActionCount:coreBookingActions.size,resolveServiceBooking,localServiceMenu,resolvePlaceCategory,suggestions,chooser,childrenFor,forDisplay,estimateUrl,imageUrl,ambiguousCount:ambiguous.size,indexedAliases:aliases.size,regionCount:regions.length};
}
module.exports={compact,createNationwideLocalityExplorer};
