'use strict';
// Exact service intent only: never claim a facility is a branch or resolve bare tourism queries.
const P='강원특별자치도';
const facilities=[
  [
    "하이원 그랜드호텔 메인타워",
    "사북읍",
    [
      "하이원그랜드호텔메인타워",
      "하이원메인타워",
      "그랜드호텔메인타워"
    ],
    "하이원길 265",
    "https://reserve.high1.com/res/hb/HBIR100003.do",
    "메인타워와 컨벤션타워를 구분하고 주차동·층을 확인"
  ],
  [
    "하이원 그랜드호텔 컨벤션타워",
    "사북읍",
    [
      "하이원그랜드호텔컨벤션타워",
      "하이원컨벤션타워",
      "그랜드호텔컨벤션타워",
      "컨벤션타워"
    ],
    "하이원길 265",
    "https://high1.com/common/fullmap.html",
    "행사 종료 시각과 행사장 출구, 실제 차량 주차장을 구분"
  ],
  [
    "하이원 팰리스호텔",
    "고한읍",
    [
      "하이원팰리스호텔",
      "팰리스호텔",
      "하이원호텔"
    ],
    "고한7길 399",
    "https://reserve.high1.com/res/hb/HBIR100003.do",
    "고한읍 호텔 주소와 산간도로 접근 조건 확인"
  ],
  [
    "하이원 마운틴콘도",
    "고한읍",
    [
      "하이원마운틴콘도",
      "마운틴콘도",
      "마운틴스키하우스"
    ],
    "콘도별 실제 주차동 확인",
    "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=49000e0c-1c82-4447-80ac-03dc3eabafd0",
    "숙박동과 스키하우스 주차장이 같은지 확인"
  ],
  [
    "하이원 밸리콘도",
    "고한읍",
    [
      "하이원밸리콘도",
      "밸리콘도",
      "밸리스키하우스"
    ],
    "콘도별 실제 주차동 확인",
    "https://high1.com/common/fullmap.html",
    "밸리 스키하우스와 콘도 출발 위치를 구분"
  ],
  [
    "하이원 힐콘도",
    "고한읍",
    [
      "하이원힐콘도",
      "힐콘도"
    ],
    "콘도별 실제 주차동 확인",
    "https://high1.com/common/fullmap.html",
    "숙소 동 번호와 주차장 진입로를 확인"
  ],
  [
    "메이힐스리조트",
    "고한읍",
    [
      "메이힐스",
      "메이힐스리조트",
      "정선메이힐스리조트"
    ],
    "물한리길 8",
    "https://www.mayhills.co.kr/view/viewLink.do?page=homepage%2FKOR%2Fcompany%2Flocation",
    "예약한 객실 동과 차량 보관 구역을 확인"
  ],
  [
    "정선 인투라온호텔",
    "사북읍",
    [
      "정선인투라온호텔",
      "인투라온호텔",
      "그랜드인투라온호텔",
      "그랜드인투라온호텔정선"
    ],
    "사북리 354-32 (공개 자료 기준)",
    "https://oudigo.go.co.kr/home/view/?p_no=Gkt4Gmoe&sub_edate=2026-01-03&sub_sdate=2026-01-02",
    "숙소의 실제 차량 주차 구역과 출차 정산을 확인"
  ],
  [
    "하이캐슬리조트",
    "사북읍",
    [
      "하이캐슬리조트",
      "정선하이캐슬리조트"
    ],
    "하이원길 202",
    "https://www.google.co.kr/travel/hotels/entity/ChcI_e6UgJXhjb4kGgsvZy8xdGQ2MzRsNxAB",
    "숙소 출입구와 차량 인수 가능 시간을 확인"
  ]
];
const aliases=Object.freeze({
 ...Object.fromEntries(facilities.flatMap(f=>f[2].map(a=>[a,P+' 정선군 '+f[1]]))),
 '하이원':P+' 정선군','하이원리조트':P+' 정선군','하이원콘도':P+' 정선군','하이원스키장':P+' 정선군',
 '강원도':P,'강원특별자치도':P,
 '평창':P+' 평창군','평창군':P+' 평창군',
 '영월':P+' 영월군','영월군':P+' 영월군',
 '정선':P+' 정선군','정선군':P+' 정선군',
 '진부':P+' 평창군 진부면','진부면':P+' 평창군 진부면','평창진부':P+' 평창군 진부면','진부역':P+' 평창군 진부면',
 '사북':P+' 정선군 사북읍','강원랜드호텔':P+' 정선군 사북읍','하이원그랜드호텔':P+' 정선군 사북읍',
 '사북읍':P+' 정선군 사북읍','정선사북':P+' 정선군 사북읍','정선사북읍':P+' 정선군 사북읍','사북역':P+' 정선군 사북읍',
 '강원랜드':P+' 정선군 사북읍','정선강원랜드':P+' 정선군 사북읍','강원랜드카지노':P+' 정선군 사북읍','정선카지노':P+' 정선군 사북읍',
 '고한':P+' 정선군 고한읍','고한읍':P+' 정선군 고한읍','정선고한':P+' 정선군 고한읍','고한역':P+' 정선군 고한읍',
 '대관령면':P+' 평창군 대관령면','평창대관령':P+' 평창군 대관령면','횡계':P+' 평창군 대관령면'
});
// Explicit intercity intent keeps the existing canonical resort page; no new doorway URLs.
const resortRouteOrigins=new Set(['강원랜드','강원랜드카지노','정선카지노','정선강원랜드','사북','사북읍','정선사북','고한','고한읍','정선고한','하이원','하이원리조트']);
const resortRouteDestinations=new Set(['서울','서울시','서울특별시','경기','경기도','인천','인천시','수도권','횡성','횡성군','원주','원주시','태백','태백시','영월','영월군','강릉','강릉시','춘천','춘천시','부산','부산시','대구','대구시','광주','광주광역시','대전','대전시','수원','성남','고양','용인']);
function resolve(query,regions,path){
 // Resolve exact contact and cost intent without guessing a location for a bare brand.
 const q=String(query||'').normalize('NFKC').replace(/\s+/g,'')
  .replace(/(대리운전|대리|자동차탁송|차량탁송|탁송)(?:전화예약|전화번호|전화|예약|비용조회|요금조회|금액조회|비용|요금|금액|견적|상담|문의)$/,'$1')
  .replace(/대리비(?:조회|견적)?$/,'대리운전')
  .replace(/탁송비(?:조회|견적)?$/,'탁송');
 const m=q.match(/^(.+?)(?:장거리|심야|새벽|야간|24시|24시간|예약|신용카드|체크카드|카드결제|법인카드|카드)*(대리운전|대리)$/)||q.match(/^(.+?)(?:장거리|심야|새벽|야간|24시|24시간)*(자동차탁송|차량탁송|탁송)$/);
 if(!m)return null;
 let place=m[1];
 if(!Object.hasOwn(aliases,place)){
  const route=place.match(/^(.+?)(?:에서|출발)(.+?)(?:까지|행|방면|도착)?$/);
  if(!route||!resortRouteOrigins.has(route[1])||!resortRouteDestinations.has(route[2]))return null;
  place=route[1];
 }
 if(!Object.hasOwn(aliases,place))return null;
 const region=regions.get(aliases[place]);
 if(!region)return null;
 const kind=m[2].includes('탁송')?'taksong':'daeri',canonical=path(region,kind);
 return {region,kind,canonical,url:canonical,term:m[2]};
}
// The company filings identify four different Paradise locations. Do not
// assume a branch for a bare brand query or promote a gaming service.
const sites=[
 ['인천광역시 영종구','인천 파라다이스시티','영종해안남로321번길 186',['파라다이스시티','인천파라다이스','인천파라다이스시티','영종도파라다이스','영종파라다이스','인천파라다이스카지노'],'/incheon/yeongjong-gu/'],
 ['부산광역시 해운대구','부산 파라다이스호텔','해운대해변로 296',['부산파라다이스','부산파라다이스호텔','부산파라다이스카지노','해운대파라다이스','해운대파라다이스호텔'],'/busan/haeundae-gu/'],
 ['서울특별시 광진구','서울 워커힐 파라다이스','워커힐로 177',['서울파라다이스','서울파라다이스카지노','워커힐파라다이스','파라다이스워커힐','워커힐카지노','워커힐호텔'],'/seoul/gwangjin-gu/'],
 ['제주특별자치도 제주시','제주 파라다이스','노연로 80',['제주파라다이스','제주파라다이스카지노','파라다이스제주','제주메종글래드'],'/jeju/jeju-si/']
];
const source='https://kind.krx.co.kr/external/2026/05/15/001629/20260515003599/11013.htm';
const gangwonSource='https://reserve.high1.com/res/hb/HBIR100003.do';
const parse=q=>String(q||'').replace(/\s+/g,'').match(/^(.+?)(?:장거리|심야|새벽|야간|24시|24시간)*(자동차탁송|차량탁송|탁송|대리운전|대리)$/);
const kindFor=m=>m[2].includes('탁송')?'taksong':'daeri';
function paradise(q,regions,path){
 const m=parse(q);if(!m)return null;
 const site=sites.find(x=>x[3].includes(m[1]));if(!site)return null;
 const region=regions.get(site[0]);if(!region)return null;
 const kind=kindFor(m),canonical=path(region,kind);return {region,kind,canonical,url:canonical,term:m[2]};
}
function generic(q){const m=parse(q);return m&&['파라다이스','파라다이스카지노','파라다이스호텔'].includes(m[1])?kindFor(m):null;}
const label=k=>k==='daeri'?'대리운전':'자동차탁송';
const sabuk=P+' 정선군 사북읍',county=P+' 정선군',gohan=P+' 정선군 고한읍';
const link=(url,name)=>'<a href="'+url+'">'+name+'</a>';
const fare=(k,from)=>'/fare/?service='+k+'&amp;from='+encodeURIComponent(from);
const history=(k,slug)=>'/reviews/history/?kind='+k+'&amp;region='+encodeURIComponent(slug);
function actions(k,from,slug){return '<p>'+link(fare(k,from),label(k)+' 예상요금 조회')+' · '+link('/service/long-distance-'+k+'/', '전국 장거리'+label(k)+' 안내')+' · '+link(history(k,slug),'해당 행정구역 운행기록 확인')+'</p>';}
function hotelDirectory(name,k,esc){
 const chosen=facilities.filter(f=>name===county||name===P+' 정선군 '+f[1]);
 if(!chosen.length)return '';
 return '<h3>호텔·콘도별 '+label(k)+' 출발 위치</h3><ul>'+chosen.map(f=>'<li><strong>'+esc(f[0]+' '+label(k))+'</strong> · '+esc(f[1]+' '+f[3])+' · '+esc(f[5])+'. '+link(f[4],'시설 위치 참고')+' · '+link(fare(k,P+' 정선군 '+f[1]),'지역 예상요금 조회')+'</li>').join('')+'</ul><p>시설명은 차량 위치 확인을 위한 검색 기준이며 운영시간·주차 가능 여부와 배차는 별도 확인합니다. 호텔명으로 검색하더라도 실제 차량 보관 주소를 우선합니다.</p>';
}
function section(r,k,esc){
 if(!r||!['daeri','taksong'].includes(k))return '';
 const isT=k==='taksong',name=r.full_name,s=label(k);
 const site=sites.find(x=>x[0]===name);
 let title='',answer='',details='',reference='',near='';
 if(name===sabuk||name===county||name===gohan){
  const local=name===sabuk?'사북':name===county?'정선':'고한';
  title=local+(isT?'탁송':'대리운전')+' | '+(name===gohan?'고한·하이원 주변':'강원랜드·정선카지노')+' '+(isT?'장거리 차량회수':'심야·새벽 장거리 귀가');
  if(name===sabuk&&!isT)title='강원랜드대리운전·정선카지노대리운전 | 사북 심야·새벽 장거리 귀가';
  answer=isT?(name===sabuk?'강원랜드탁송은 사북읍 하이원길 일대에서 고객이 동승하지 않고 차량만 이동시키는 예약입니다. 실제 주차동·층·차량 위치, 차키 전달자와 정상 주행 여부를 확인합니다.':name===county?'정선탁송은 사북 강원랜드 주변, 고한 숙소 및 정선읍 차량의 실제 인수 주소를 구분합니다.':'고한읍 숙소 차량을 회수할 때는 사북 강원랜드와 실제 보관 장소를 구분해 주세요.'):(name===sabuk?'강원랜드대리운전·정선카지노대리운전·사북대리운전은 정선군 사북읍 차량의 주차동과 고객 합류 장소를 기준으로 접수합니다. 늦은 귀가라면 희망 출발 시각을 알려 주세요.':name===county?'정선카지노대리운전은 사북 강원랜드와 고한읍, 정선읍 중 실제 차량이 있는 주소를 먼저 확인합니다.':'고한대리운전은 고한역·하이원 주변 실제 차량 위치와 고객 합류 장소를 구분합니다.');
  details=isT?'서울·경기·원주·태백·영월 등 목적지까지 차량만 보내는 경우 수령인과 인계 시간을 정하고 통행료와 기사 복귀 조건을 상담하세요. 산간도로 결빙·통제와 정상 주행 가능 여부를 확인합니다.':'원주·태백·영월·서울·경기 등 장거리대리운전은 최종 하차 주소와 경유지, 동승 여부 및 기사 복귀 교통편에 따라 견적을 상담합니다. 산간도로 결빙·통제 여부도 출발 전 확인합니다.';
  reference='<p>위치 참고: '+link(gangwonSource,'하이원 공식 위치 안내(정선군 사북읍 하이원길 265)')+'. 시설 지정 기사나 제휴 서비스를 의미하지 않습니다.</p>';
  near='<p>'+link('/'+k+'/gangwon/jeongseon-gun/','정선'+s)+' · '+link('/'+k+'/gangwon/jeongseon-gun/sabuk-eup/','사북'+s)+' · '+link('/'+k+'/gangwon/jeongseon-gun/gohan-eup/','고한'+s)+'</p>';
  if(!isT){details+=' 신용카드·체크카드·법인카드 결제는 배차 전 가능 여부와 영수증 발급 조건을 확인하세요.';near+='<div id="gangwonland-card-booking-20261216"><h3>'+esc(local+' 야간·새벽 카드대리운전 예약')+'</h3><p>'+esc(name===sabuk?'강원랜드와 호텔 주차동·층, 고객 합류 지점을 먼저 지정하고 자정 이후 출발 날짜를 확인하세요.':name===gohan?'고한 숙소·스키하우스와 사북 강원랜드 중 실제 차량이 있는 장소를 먼저 구분하세요.':'정선읍·사북·고한 중 실제 출발지와 최종 하차지를 알려 주세요.')+' 신용카드·체크카드·법인카드 결제, 통행료·경유·대기 및 영수증 발급 가능 여부는 배차 전에 확인합니다. 카드번호·비밀번호·보안코드는 전달하지 마세요.</p><p>'+link('tel:18114294','야간 카드대리운전 전화예약 1811-4294')+' · '+link('/service/card-daeri/#card-night-booking-20261216','24시·심야 카드결제')+' · '+link('/service/card-daeri/#card-long-booking-20261216','장거리 카드대리운전')+' · '+link('/service/corporate/#corporate-card-daeri-20261210','법인카드 상담')+' · '+link(fare(k,name),'출발 지역 예상요금')+'</p></div>';}
 }else if(site){
  title=site[1]+s+' | '+(isT?'차량 인수·장거리탁송':'야간 귀가·장거리대리운전');
  const localAdvice={
   '인천광역시 영종구':isT?'공항 터미널 보관 차량인지 리조트 주차 차량인지 구분하고 영종도 교량 통행료와 목적지 인계 조건을 확인합니다.':'공항 터미널과 리조트 주차장을 혼동하지 말고 영종도에서 수도권으로 귀가하는 목적지 및 통행료 조건을 확인합니다.',
   '부산광역시 해운대구':isT?'해운대 호텔 주차 차량을 다른 시·도로 보낼 경우 주차 정산과 출고 승인, 수령 시각을 조율합니다.':'해운대에서 부산 시내 또는 울산·경남 방면으로 귀가할 때 실제 차량 주차동과 합류 시각, 최종 하차지를 전달하세요.',
   '서울특별시 광진구':isT?'광진구 호텔 보관 차량의 반출 허가와 열쇠 담당자를 확인하고 수도권 및 지방 인계 주소를 정합니다.':'워커힐로 호텔 방문 뒤 광진구 출발인지 다른 장소인지 확인하고 서울·경기 목적지 및 경유지 순서를 알려 주세요.',
   '제주특별자치도 제주시':isT?'제주시 내 이동과 제주 밖 선박 연계는 별도 상담합니다. 차량 반출 허가와 항만 인계 일정, 선적 가능 여부를 구분하세요.':'제주시 연동 주변 차량에서 출발하는지 확인하고 제주도 내 목적지와 기사 복귀 여건을 상담합니다.'
  }[name];
  answer=site[1]+' 주변 '+s+' 예약은 실제 차량이 있는 주차장과 출입구를 확인합니다. '+localAdvice;
  details=isT?'차종·정상 주행 여부, 열쇠 전달자와 도착지 수령 시간을 정한 뒤 예상요금을 조회하세요.':'고객 동승 여부, 희망 출발 시각과 최종 하차 주소를 알려주시면 예상요금과 배차 가능 여부를 상담합니다.';
  reference='<p>위치 참고: '+link(source,'파라다이스 사업장 공시')+' ('+site[2]+'). 해당 시설과의 제휴 또는 지정 운송을 의미하지 않습니다.</p>';
  near='<p>'+link('/'+k+'/#paradise-transport-'+k,'파라다이스 다른 지역 선택')+'</p>';
 }else return '';
 return '<section id="resort-transport-local-20261204"><h2>'+esc(title)+'</h2><p>'+esc(answer)+'</p><h3>장거리 요금과 예약 조건은?</h3><p>'+esc(details)+'</p>'+(name===sabuk&&!isT?"<section id=\"gangwonland-quick-dispatch-20261216\"><h3>강원랜드대리운전 빠른 배차 상담｜사북·고한·하이원</h3><p>출발 준비가 끝나기 전에 전화로 차량 주차동·층·구역, 고객 합류 장소, 최종 목적지와 희망 출발 시각을 알려주세요. 장거리·카드결제·경유가 필요하면 접수할 때 함께 전달하면 재확인 절차를 줄일 수 있습니다.</p><p>사북·고한 숙소 귀가는 숙소의 정확한 주차장과 합류 장소를, 원주·횡성·태백·영월 등 강원권 귀가는 최종 주소와 경유지를, 서울·경기·부산·대구·광주 등 다른 시·도로 이동하는 장거리 귀가는 출발 날짜·희망 하차 시간과 기사 복귀 조건을 함께 확인합니다. 기사 접근 가능 여부와 예상 대기 시간을 먼저 상담합니다. 실제 배차 시간은 당시 기사 수급·거리·기상에 따라 달라지며 즉시 배차를 보장하지 않습니다.</p><p><a href=\"tel:18114294\">강원랜드 빠른 배차 상담 1811-4294</a> · <a href=\"/service/card-daeri/\">신용카드·체크카드 결제 상담</a> · <a href=\"/service/long-distance-daeri/\">장거리대리운전 안내</a></p></section>":'')+reference+(name===sabuk&&!isT?verifiedSabukEvidence():'')+hotelDirectory(name,k,esc)+actions(k,name,r.slug)+near+'<p>현재 배차 가능 여부와 최종 요금은 상담으로 확인하며 상주 기사, 완료 운행 또는 고정요금을 보장하지 않습니다.</p></section>';
}
function resortRouteChoices(k){
 const targets=[['횡성','강원특별자치도 횡성군 횡성읍'],['원주','강원특별자치도 원주시'],['태백','강원특별자치도 태백시'],['영월','강원특별자치도 영월군'],['서울','서울특별시'],['부산','부산광역시'],['대구','대구광역시'],['광주','광주광역시']];
 return '<p>'+targets.map(([name,to])=>link(fare(k,sabuk)+'&amp;to='+encodeURIComponent(to),'사북 → '+name+' 예상요금')).join(' · ')+'</p><p>도착지는 견적 조회 예시이며 운행 실적이나 고정요금이 아닙니다. 실제 최종 주소로 변경하여 상담하세요.</p>';
}
function verifiedSabukEvidence(){return '<div id="gangwonland-verified-intercity-20270102"><h3>사북읍 출발 횡성읍 대리운전 실제 기록</h3><p>2026년 11월 14일 정선군 사북읍에서 횡성군 횡성읍으로 이동한 대리운전 기록의 당시 요금은 12만원, 기록거리 115.8km입니다. 특정 카지노 주차장에서 출발했는지 또는 실측 주행거리는 확인되지 않았으며, 현재 견적과 다를 수 있습니다. '+link('/reviews/verified/aaa44e03c3a1a40d/','해당 공개 운행기록 확인')+'</p></div>';}
function national(k){const s=label(k);const proof=k==='daeri'?verifiedSabukEvidence():'';return '<section id="gangwonland-'+k+'"><h2>강원랜드'+s+' · 정선카지노'+s+' · 사북 장거리 예약</h2><p>사북·고한·정선의 실제 차량 위치와 귀가 또는 차량 인수 시간을 구분해 주세요.</p><p>'+link('/'+k+'/gangwon/jeongseon-gun/sabuk-eup/','강원랜드'+s+' · 사북'+s)+' · '+link('/'+k+'/gangwon/jeongseon-gun/','정선'+s)+' · '+link('/'+k+'/gangwon/jeongseon-gun/gohan-eup/','고한·하이원'+s)+' · '+link('/'+k+'/gangwon/taebaek-si/','태백'+s)+' · '+link('/service/long-distance-'+k+'/','장거리'+s)+'</p><h3>강원랜드·사북 출발 지역별 장거리 견적</h3>'+resortRouteChoices(k)+proof+'</section><section id="paradise-transport-'+k+'"><h2>파라다이스'+s+' 지역 선택</h2><p>같은 명칭의 시설은 인천 영종·부산 해운대·서울 광진·제주에 있습니다. 실제 차량 위치에 맞는 지역을 선택하세요. 시설 제휴나 전담기사를 뜻하지 않습니다.</p><ul>'+sites.map(x=>'<li>'+link('/'+k+x[4],x[1]+s)+'</li>').join('')+'</ul><p>'+link(source,'사업장 위치 공시 참고')+' · '+link('/fare/?service='+k,'예상요금 조회')+' · '+link('tel:18114294','전화 예약 상담 1811-4294')+'</p></section>';}
module.exports={aliases,resolve,sites,facilities,paradise,generic,section,national};

