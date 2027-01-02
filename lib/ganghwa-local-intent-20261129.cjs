'use strict';
// Owner-provided Ganghwa booking guide, 2026-11-29. Location examples are not partner listings,
// operating-hour verification, staffed dispatch locations, or evidence of a completed ride.
// Only existing sitemap-owned county/township URLs are targeted.
const ROOT='인천광역시 강화군';
const AREAS={
 '':{slug:'',label:'강화도',places:'교동도·석모도·동검도·동막해수욕장·외포리·황청포구',d:'석모도 유니아일랜드CC, 민머루해수욕장, 황포낚시터와 교동도 대룡시장·난정저수지, 동검도 펜션, 동막해수욕장 캠핑장은 서로 다른 출발권입니다. 새벽 낚시 후 귀가, 골프 라운딩 후 식사, 펜션 퇴실 후 아침 출근은 실제 차량 주차 위치와 희망 출발시간을 전날부터 상담하는 것이 좋습니다.',t:'강화도 여행 후 고객은 다른 교통수단으로 이동하고 차량만 집이나 정비센터로 보내는 경우, 석모도·교동도·동검도 및 해안 숙소의 실제 보관 위치와 키 전달 방법을 확인합니다. 선박이 필요한 주문도·볼음도는 차량 운송 및 선박 운항 조건을 별도 상담합니다.'},
 '강화읍':{slug:'ganghwa-eup',label:'강화읍',places:'강화풍물시장·강화터미널·남문주차장·강화대교',d:'강화풍물시장이나 강화읍 식당가에서 식사 후 김포·검단 방향으로 귀가할 때 시장 출입구가 아닌 차량이 주차된 구역을 알려 주세요. 강화터미널 주변에서 새벽 또는 아침에 출발하는 예약은 실제 탑승시간과 목적지 도착 희망시간을 구분합니다.',t:'강화읍 시장·터미널 주변에서 차량을 인수할 때 보관 주소와 출차 가능한 시간, 차량 키를 맡긴 사람을 확인합니다. 김포·인천·서울 정비센터로 이동하는 차량은 센터의 예약 및 수령 담당자를 먼저 정합니다.'},
 '교동면':{slug:'gyodong-myeon',label:'교동도',places:'대룡시장·난정저수지·고구저수지·교동대교',d:'교동도 대룡시장 식사 후 귀가와 난정저수지·고구저수지 낚시 후 새벽 이동은 출발 여건이 다릅니다. 교동대교 통행과 민간인 출입통제 관련 절차가 적용될 수 있어 예약 전에 실제 기사 진입 가능 여부를 확인하세요. 아침에 출발할 때 전날 상담을 권장합니다.',t:'교동도에서 차량만 보내려면 실제 차량 주차 위치와 교동대교 통행 및 출입 절차, 차량 이동 승인과 차키 전달자를 확인합니다. 저수지나 외곽 숙소의 차량은 진입 가능 도로를 확인하고 도착지 담당자의 수령 시각을 조율합니다.'},
 '길상면':{slug:'gilsang-myeon',label:'길상면·동검도',places:'동검도·초지항·황산도항·선두리·온수리·전등사',d:'동검도 펜션이나 캠핑장에서 아침 퇴실 후 귀가하는 일정과 초지항·황산도항·선두리포구의 저녁 식사 후 이동을 구분합니다. 전등사 주변 방문 후에는 실제 차량 주차장을 확인하고 초지대교 방향 기사 접근 및 복귀 조건을 상담합니다.',t:'동검도 숙소와 초지항·황산도항 주변에서 차량을 인수하려면 차가 있는 장소와 차키 전달자를 정합니다. 차량만 김포·서울·인천으로 보내거나 정비센터 입고가 필요할 때 도착지 인수 가능시간과 정상 주행 여부를 확인합니다.'},
 '내가면':{slug:'naega-myeon',label:'내가면·외포리',places:'외포항·황청포구·황청리·고려저수지·황청낚시터',d:'외포항 횟집이나 황청포구 장어집에서 식사 후 귀가할 때 정확한 상호와 실제 주차 위치를 알려 주세요. 고려저수지·황청낚시터 밤낚시를 마친 새벽 귀가는 전날 출발 시각을 상담하고 외곽 기사 접근과 목적지에서의 복귀 교통을 확인합니다.',t:'외포리와 황청포구에서 차량을 회수하는 경우 포구 이름만으로 인수 위치를 지정하지 말고 실제 주차 구역과 차량 열쇠 담당자를 알려 주세요. 낚시터에 남겨 둔 차량도 이동 승인을 확인한 뒤 수령자와 도착 일정을 정합니다.'},
 '선원면':{slug:'seonwon-myeon',label:'선원면',places:'더리미장어마을·신정리·선행리·찬우물삼거리',d:'더리미장어마을과 신정리 식당에서 가족모임을 마친 경우 차량별 출발시간과 귀가 주소를 구분합니다. 선행리·찬우물삼거리 주변 음식점 출발은 실제 도로명주소와 기사 합류 장소를 확인하고 김포·일산·파주 장거리 귀가를 상담합니다.',t:'선원면 신정리·선행리 주변에서 차량을 보내려면 주차 위치와 차키 수령 권한을 확인합니다. 사고대차 종료 차량은 계약 업체 반납 승인 및 검수 일정을 확인하고 지정 인수점까지의 이동 조건을 협의합니다.'},
 '불은면':{slug:'bureun-myeon',label:'불은면',places:'옥토끼우주센터 주변·캠핑장·펜션·음식점',d:'불은면 관광시설이나 캠핑장 방문 후 당일 저녁 귀가와 숙박 후 다음 날 아침 출발을 나누어 상담합니다. 가족 여행 차량이 여러 대라면 실제 주차장과 차별 하차지를 알려 주고 외곽 기사 이동시간을 고려해 예약하세요.',t:'불은면 캠핑장·숙소에 있는 차량을 회수할 때는 실제 진입로와 차량 위치, 캠핑용품 등 적재 상태를 확인합니다. 정비 입고나 집으로의 차량 이동은 차키 전달자와 정상 주행 여부, 인계 시각을 확인해 진행합니다.'},
 '양도면':{slug:'yangdo-myeon',label:'양도면',places:'건평항·해안도로·새우양식장 주변',d:'건평항과 양도면 해안도로 주변 식사 후 귀가는 점포명과 실제 차량 주차 위치를 구분해야 합니다. 새우구이 모임이나 펜션 퇴실 후 서울·김포로 출발할 때 희망시각과 목적지를 사전 상담하여 기사 접근 여건을 확인합니다.',t:'양도면 건평항 주변과 해안 숙소에서 차량을 인수할 때 도로 진입 가능 위치와 차키 보관자, 현재 출차 조건을 확인합니다. 수도권 또는 지방으로 이동하는 차량은 차종과 정상 주행 가능 상태 및 목적지 수령 시각을 협의합니다.'}
};
// Reviewed location references from Ganghwa County, verified 2027-01-02.
const VILLAGES={
 '불은면 삼동암리':{label:'삼동암리',parent:'불은면',landmark:'삼동암2리마을회관·불은북로',source:'https://www.ganghwa.go.kr/open_content/main/locinfo/physicalTraining.do?act=detail&loc_seq=1648&pgno=9',d:'불은북로142번길의 삼동암2리마을회관 인근과 실제 식당·숙소의 주차장은 서로 다를 수 있습니다. 모임을 끝내고 귀가할 때는 기사와 만날 장소와 차량 위치를 따로 전달하고, 김포·인천 방면 목적지 및 희망 출발시간을 먼저 상담하세요.',t:'삼동암리에서 차량만 회수할 때 불은북로 또는 강화동로 방면의 실제 차량 보관 주소를 알려 주세요. 차량이 사유지 안에 있는 경우 출차 허가와 차키 전달 권한을 확인하고 목적지 수령자가 받을 시간에 맞춰 상담합니다.'},
 '길상면 온수리':{label:'온수리',parent:'길상면',landmark:'온수시장·전등사·온수리 공영주차장',source:'https://www.ganghwa.go.kr/main/bbs/bbsMsgDetail.do?bcd=report&msg_seq=21635',d:'온수시장 식사 후 귀가하거나 전등사 관광을 마친 경우 시장 골목과 차량이 있는 주차장을 구분합니다. 온수리 공영주차장에 차량을 두었다면 정확한 입구와 주차 구역을 알려 주고 초지대교 방향 또는 서울·김포·인천 장거리 귀가 희망시간을 상담하세요.',t:'온수시장이나 사찰 방문 뒤 다른 교통수단으로 먼저 귀가한다면 자동차가 남은 공영주차장 또는 숙소의 출차 가능 시간, 주차료 처리와 차키 인수 방법을 확인합니다. 차량만 목적지로 옮길 때에는 비대면 인수·인계를 사전 협의할 수 있습니다.'},
 '선원면 냉정리':{label:'냉정리',parent:'선원면',landmark:'대문고개로·강화농협 선원지소 주변',source:'https://www.ganghwa.go.kr/open_content/main/part/local/service_estate.jsp?act=detail&loc_seq=739',d:'대문고개로의 강화농협 선원지소는 위치를 설명할 때 참고할 수 있는 지점입니다. 차량이 집 또는 다른 식당에 있다면 농협을 집결지로 가정하지 말고 실제 차량 주차 장소를 알려 주세요. 야간 귀가는 차량별 최종 하차지와 기사 합류 위치를 먼저 확정하세요.',t:'냉정리에서 집이나 정비업체로 차량을 이동할 때 대문고개로 등 도로명주소와 실제 차량의 진출입 조건을 확인합니다. 사유지의 열쇠 전달 권한과 정상 주행 가능 여부를 확인한 뒤 도착지 수령자와 인계 방법을 정합니다.'}
};
const reviewedVillageNames=Object.keys(VILLAGES).map(n=>ROOT+' '+n);
function isReviewedVillage(r,kind){return ['daeri','taksong'].includes(kind)&&reviewedVillageNames.includes(r?.full_name);}
const names=Object.freeze(Object.keys(AREAS));
// Specific mountain/valley group intents target the existing Hwado daeri page.
// Preserve the former county-level tourism, card and vehicle-transfer aliases.
const hwadoSeasonalPlaces=['마니산화도면','화도면마니산','강화화도면마니산','함허동천','강화함허동천','함허동천계곡','강화정수사'];
const hwadoSeasonalSuffixes=['단체대리운전','산행후대리운전','맛집대리운전','주변식당대리운전','식사후대리운전','산악회대리운전','해돋이대리운전','해맞이대리운전'];
const hwadoSeasonalQueries=new Set(hwadoSeasonalPlaces.flatMap(p=>hwadoSeasonalSuffixes.map(s=>p+s)));
const aliases=new Map();
function add(list,area){for(const name of list)aliases.set(name,area);}
add(['강화','강화도','강화군','석모도','강화삼산면','유니아일랜드cc','유니아일랜드cc골프장','황포벌떡장어','황포낚시터','민머루해수욕장','석모도미네랄온천','보문사','어류정항','동막해수욕장','동막해변','강화화도면','장화리','후포항','선수선착장','함허동천','강화하점면','강화양사면','강화송해면','강화서도면','창후항','양오낚시터','인화리'],'');
add(['강화읍','강화풍물시장','강화터미널'],'강화읍');
add(['교동도','교동면','강화교동면','대룡시장','난정저수지','고구저수지'],'교동면');
add(['동검도','강화길상면','초지항','황산도항','선두리포구','전등사'],'길상면');
add(['외포리','외포항','황청포구','황청리','고려저수지','황청낚시터','강화내가면'],'내가면');
add(['강화선원면','더리미장어마을'],'선원면');
add(['강화불은면','옥토끼우주센터'],'불은면');
add(['강화양도면','건평항'],'양도면');
function create({regionByFullName,servicePath,esc}){
 const regionFor=n=>regionByFullName.get(ROOT+(n?' '+n:''));
 function meta(r,kind){
  const village=VILLAGES[r?.full_name?.slice(ROOT.length+1)];
  if(isReviewedVillage(r,kind)&&village){const label=kind==='taksong'?'자동차탁송':'대리운전';return {title:'강화 '+village.label+label+' | '+village.landmark+' 요금·예약',description:'강화군 '+village.parent+' '+village.label+label+'. '+village.landmark+' 주변 실제 차량 위치·예상요금·예약 1811-4294.'};}
  if(r?.full_name!==ROOT)return null;
  return kind==='daeri'?{title:'강화대리운전 | 강화군·강화도 대리운전 요금·예약',description:'강화대리운전 1811-4294. 강화읍·교동도·석모도·동검도 새벽·장거리 예약, 실제 운행요금 및 지역별 안내.'}:kind==='taksong'?{title:'강화도탁송 | 석모도·교동도·동검도 차량회수·장거리',description:'강화자동차탁송. 석모도·교동도·동검도 숙소 차량회수, 정비센터 입출고·수도권 장거리 차량 인계 상담 1877-5245.'}:null;
 }
 function resolve(query){
  const q=String(query||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/(대리운전|대리)(?:전화예약|예약|요금조회)$/,'$1').replace(/(?:신용카드|체크카드|카드결제|법인카드|카드)(?=(?:대리운전|대리)$)/,'');
  if(hwadoSeasonalQueries.has(q)){
   const r=regionFor('화도면');if(r)return servicePath(r,'daeri');
  }
  const m=q.match(/^(.*?)(?:골프장|횟집|장어집|펜션|캠핑장|낚시터|새벽|아침|예약|장거리|24시|24시간|출근|심야|야간)*(대리운전|대리|자동차탁송|차량탁송|탁송)$/);
  if(!m)return null;
  // Prefer the longest exact place prefix; never redirect bare places or unrelated searches.
  const kind=m[2].endsWith('탁송')?'taksong':'daeri';
  const base=q.slice(0,-m[2].length);
  const suffix=/^(?:골프장|횟집|장어집|펜션|캠핑장|낚시터|새벽|아침|예약|장거리|24시|24시간|출근|심야|야간)*$/;
  const villageKey=Object.keys(VILLAGES).find(n=>[VILLAGES[n].label,'강화'+VILLAGES[n].label,n.replace(/\s+/g,''),'강화군'+n.replace(/\s+/g,'')].some(p=>base.startsWith(p)&&suffix.test(base.slice(p.length))));
  if(villageKey){const vr=regionFor(villageKey);if(vr)return servicePath(vr,kind);}
  const found=[...aliases.keys()].sort((a,b)=>b.length-a.length).find(n=>base.startsWith(n)&&suffix.test(base.slice(n.length)));
  if(!found)return null;
  const r=regionFor(aliases.get(found));return r?servicePath(r,kind):null;
 }
 function section(r,kind){
  if(!['daeri','taksong'].includes(kind)||!r?.full_name)return '';
  const villageKey=r.full_name.slice(ROOT.length+1),village=VILLAGES[villageKey];
  if(isReviewedVillage(r,kind)&&village){
   const label=kind==='taksong'?'자동차탁송':'대리운전';
   const actual=kind==='taksong'?'차량 인수 장소·차종·정상 주행 상태·열쇠 전달자·도착지 수령 시각을 확인하며 인수 및 도착 후 외관과 계기판을 확인할 방법을 협의합니다.':'차량 주차 위치·목적지·출발 예정 시각·경유 여부를 확인해 현재 요금 및 기사 배정 가능 여부를 상담합니다.';
   return '<section id="ganghwa-reviewed-village-20270102"><h2>'+esc('강화 '+village.label+label+' 이용 방법')+'</h2><p>'+esc(kind==='taksong'?village.t:village.d)+'</p><p>'+actual+'</p><p>위 장소는 지역 위치 안내용으로, 기사 대기 장소나 제휴 업체를 뜻하지 않습니다. <a href="'+esc(village.source)+'" rel="noopener noreferrer">강화군 공식 지역정보 확인</a></p><p><a href="/fare/?service='+kind+'&amp;from='+encodeURIComponent(r.full_name)+'">'+esc(village.label+' 출발 예상요금 조회')+'</a> · <a href="'+esc(servicePath(regionFor(village.parent),kind))+'">'+esc(village.parent+label)+'</a> · <a href="'+esc(servicePath(regionFor(''),kind))+'">강화군 전체 안내</a> · <a href="'+esc(servicePath(r,kind==='daeri'?'taksong':'daeri'))+'">다른 차량 서비스</a> · <a href="tel:18114294">예약 1811-4294</a></p></section>';
  }
  if(kind==='daeri'&&r.full_name===ROOT+' 화도면'){
   return '<section id="hwado-hiking-group-booking-20270101"><h2>화도면 마니산·함허동천 산행 후 단체 대리운전</h2>'+
   '<p>마니산 산행이나 정수사 방문, 함허동천·동막해변 일정을 마치고 외부 식당에서 모임을 가진 후 귀가할 때는 산 이름 대신 실제 식당·숙소 또는 차량 주차장 주소를 알려 주세요. 산악회나 동호회 차량이 여러 대라면 출발 예정시간, 차량별 목적지와 기사 필요 대수를 구분하여 상담합니다.</p>'+
   '<p>화도면에서 김포·인천·서울 등으로 장거리 이동할 때는 기사 합류 장소와 야간·새벽 도로 상황, 통행료 및 기사 복귀 교통편을 확인합니다. 식사 종료 예상시간을 알려주시면 배차 가능 여부를 상담하며 즉시 배차나 고정요금은 보장하지 않습니다.</p>'+
   '<p><a href="/service/long-distance-daeri/#hiking-group-intercity-daeri-20270101">산행 후 단체 장거리대리운전 예약 안내</a> · <a href="/fare/?service=daeri&amp;from='+encodeURIComponent(r.full_name)+'">화도면 출발 예상요금 조회</a> · <a href="'+esc(servicePath(regionFor(''),'daeri'))+'">강화군 전체 대리운전 안내</a> · <a href="tel:18114294">단체 예약 상담 1811-4294</a></p></section>';
  }
  const n=names.find(x=>r.full_name===ROOT+(x?' '+x:''));if(n===undefined)return '';
  const a=AREAS[n],isT=kind==='taksong',label=isT?'자동차탁송':'대리운전';
  const quote=(from,to)=>'/fare/?service='+kind+'&amp;from='+encodeURIComponent(from)+(to?'&amp;to='+encodeURIComponent(to):'');
  const link=(url,txt)=>'<a href="'+url+'">'+esc(txt)+'</a>';
  const dest=['경기도 김포시','인천광역시','서울특별시','경기도 고양시','경기도 부천시','경기도 수원시'];
  const routes=dest.map(x=>link(quote(r.full_name,x),a.label+' → '+x+' '+label)+' · '+link(quote(x,r.full_name),x+' → '+a.label+' '+label)).join('<br>');
  const areas=n?link(servicePath(regionFor(''),kind),'강화군 전체 '+label):names.filter(x=>x&&regionFor(x)).map(x=>link(servicePath(regionFor(x),kind),AREAS[x].label+label)).join(' · ');
  const villageLinks=Object.keys(VILLAGES).filter(key=>(!n||VILLAGES[key].parent===n)&&regionFor(key)).map(key=>link(servicePath(regionFor(key),kind),VILLAGES[key].label+label)).join(' · ');
  const island=n?'':isT?'<h3>섬과 해안 숙소 차량회수</h3><p>삼산면 석모도 유니아일랜드CC·황포·민머루해수욕장, 화도면 동막해수욕장·장화리·후포항, 교동도와 동검도는 차량 주차장, 인수 권한 및 실제 진입 가능 시간 확인이 필요합니다.</p>':'<h3>석모도·교동도·동검도 새벽·아침 예약</h3><p>황포낚시터·고려저수지·황청낚시터의 새벽 귀가, 유니아일랜드CC 골프장 및 황포벌떡장어 식사 후 이동, 동막해수욕장·민머루해수욕장 펜션 퇴실 후 이동은 출발 예정 시각을 전날 상담하세요. 외포항·황청포구 횟집과 후포항·선수선착장·장화리, 초지항·황산도항은 상호와 실제 주차장을 구분합니다. 하점면 창후항·양사면 인화리·송해면 외곽도 사전예약을 권장합니다.</p><h3>강화도 장거리·골프장·펜션 대리운전 예약 방법</h3><p>새벽 3~5시와 아침 6~8시 출발은 즉시 배차를 전제로 하지 않습니다. 전날 상담으로 기사 이동 시간을 확보하고 차량 대수·경유·도착 희망시간을 확인합니다. 요금은 기사 접근 및 복귀, 시간대, 통행료에 따라 달라집니다.</p>';
  const card=isT?'':'<div id="ganghwa-card-booking-20261216"><h3>'+esc(a.label+' 카드대리운전·야간 장거리 예약')+'</h3><p>'+esc(n?a.places+' 주변에서 차량이 있는 실제 주차장, 합류 장소와 희망 출발 시각을 확인하세요.': '석모도 골프 일정, 동막해변 숙박, 교동도 방문 후 귀가할 때 실제 주차장과 출발 시각을 확인하세요.')+' 신용카드·체크카드·법인카드 결제와 영수증, 통행료·대기 조건을 배차 전에 확인합니다. 섬과 외곽 지역은 기사 접근 및 복귀 조건에 따라 달라지며 즉시 배차를 보장하지 않습니다. 카드번호·비밀번호·보안코드는 전달하지 마세요.</p><p>'+link('/service/card-daeri/#card-night-booking-20261216','24시·야간 카드대리운전')+' · '+link('/service/card-daeri/#card-long-booking-20261216','장거리 카드대리운전')+' · '+link('/service/corporate/#corporate-card-daeri-20261210','법인카드 상담')+' · '+link(quote(r.full_name),'출발 지역 예상요금')+' · <a href="tel:18114294">전국 카드대리운전 전화상담 1811-4294</a></p></div>';
  const hwadoLink=!n&&!isT&&regionFor('화도면')?'<p>'+link(servicePath(regionFor('화도면'),'daeri'),'마니산·함허동천 산행 후 화도면 단체 대리운전')+' · '+link('/service/long-distance-daeri/#hiking-group-intercity-daeri-20270101','산행 후 장거리 귀가 예약')+'</p>':'';
  return '<section id="ganghwa-local-intent-20261129"><h2>'+esc(a.label+label+' | '+a.places)+'</h2><p>'+esc(isT?a.t:a.d)+'</p>'+island+card+hwadoLink+
  '<p>장소명은 예약 시 위치를 구분하기 위한 참고이며 시설의 현재 영업·제휴·배차 가능 여부를 확인한 정보는 아닙니다. 출입 제한이나 선박 운항은 사전에 확인하세요.</p>'+
  '<h3>'+esc(a.label+' 출발·도착 양방향 예상요금 조회')+'</h3><p>아래 구간은 견적 조회 예시이며 완료 운행 또는 확정 요금이 아닙니다.</p><p>'+routes+'</p>'+
  (villageLinks?'<h3>강화군 법정리별 이용 안내</h3><p>'+villageLinks+'</p>':'')+'<p>'+areas+' · '+link('/reviews/history/?kind='+kind+'&amp;q='+encodeURIComponent('강화'),'강화 기존 완료 운행기록')+' · '+link(servicePath(r,isT?'daeri':'taksong'),a.label+(isT?'대리운전':'자동차탁송'))+'</p>'+
  '<p>강화 지역 예약 상담 <a href="tel:18775245">1877-5245</a> · 전국 상담 <a href="tel:18114294">1811-4294</a></p></section>';
 }
 return {meta,section,resolve};
}
module.exports={create,isReviewedVillage,reviewedVillageNames};
