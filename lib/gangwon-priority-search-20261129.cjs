'use strict';
// Exact service intent only: never claim a facility is a branch or resolve bare tourism queries.
const P='강원특별자치도';
const aliases=Object.freeze({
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
function resolve(query,regions,path){
 const q=String(query||'').replace(/\s+/g,'');
 const m=q.match(/^(.+?)(?:장거리|심야|새벽|야간|24시|24시간)*(자동차탁송|차량탁송|탁송|대리운전|대리)$/);
 if(!m||!Object.hasOwn(aliases,m[1]))return null;
 const region=regions.get(aliases[m[1]]);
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
const gangwonSource='https://kind.krx.co.kr/external/2026/03/13/000517/20260313001565/00660.htm';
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
function section(r,k,esc){
 if(!r||!['daeri','taksong'].includes(k))return '';
 const isT=k==='taksong',name=r.full_name,s=label(k);
 const site=sites.find(x=>x[0]===name);
 let title='',answer='',details='',reference='',near='';
 if(name===sabuk||name===county||name===gohan){
  const local=name===sabuk?'사북':name===county?'정선':'고한';
  title=local+(isT?'탁송':'대리운전')+' | '+(name===gohan?'고한·하이원 주변':'강원랜드·정선카지노')+' '+(isT?'장거리 차량회수':'심야·새벽 장거리 귀가');
  answer=isT?(name===sabuk?'강원랜드탁송은 사북읍 하이원길 일대에서 고객이 동승하지 않고 차량만 이동시키는 예약입니다. 실제 주차동·층·차량 위치, 차키 전달자와 정상 주행 여부를 확인합니다.':name===county?'정선탁송은 사북 강원랜드 주변, 고한 숙소 및 정선읍 차량의 실제 인수 주소를 구분합니다.':'고한읍 숙소 차량을 회수할 때는 사북 강원랜드와 실제 보관 장소를 구분해 주세요.'):(name===sabuk?'강원랜드대리운전·정선카지노대리운전·사북대리운전은 정선군 사북읍 차량의 주차동과 고객 합류 장소를 기준으로 접수합니다. 늦은 귀가라면 희망 출발 시각을 알려 주세요.':name===county?'정선카지노대리운전은 사북 강원랜드와 고한읍, 정선읍 중 실제 차량이 있는 주소를 먼저 확인합니다.':'고한대리운전은 고한역·하이원 주변 실제 차량 위치와 고객 합류 장소를 구분합니다.');
  details=isT?'서울·경기·원주·태백·영월 등 목적지까지 차량만 보내는 경우 수령인과 인계 시간을 정하고 통행료와 기사 복귀 조건을 상담하세요. 산간도로 결빙·통제와 정상 주행 가능 여부를 확인합니다.':'원주·태백·영월·서울·경기 등 장거리대리운전은 최종 하차 주소와 경유지, 동승 여부 및 기사 복귀 교통편에 따라 견적을 상담합니다. 산간도로 결빙·통제 여부도 출발 전 확인합니다.';
  reference='<p>위치 참고: '+link(gangwonSource,'강원랜드 공시(정선군 사북읍 하이원길 265)')+'. 시설 지정 기사나 제휴 서비스를 의미하지 않습니다.</p>';
  near='<p>'+link('/'+k+'/gangwon/jeongseon-gun/','정선'+s)+' · '+link('/'+k+'/gangwon/jeongseon-gun/sabuk-eup/','사북'+s)+' · '+link('/'+k+'/gangwon/jeongseon-gun/gohan-eup/','고한'+s)+'</p>';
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
 return '<section id="resort-transport-local-20261204"><h2>'+esc(title)+'</h2><p>'+esc(answer)+'</p><h3>장거리 요금과 예약 조건은?</h3><p>'+esc(details)+'</p>'+reference+actions(k,name,r.slug)+near+'<p>현재 배차 가능 여부와 최종 요금은 상담으로 확인하며 상주 기사, 완료 운행 또는 고정요금을 보장하지 않습니다.</p></section>';
}
function national(k){const s=label(k);return '<section id="gangwonland-'+k+'"><h2>강원랜드'+s+' · 정선카지노'+s+' · 사북 장거리 예약</h2><p>사북·고한·정선의 실제 차량 위치와 귀가 또는 차량 인수 시간을 구분해 주세요.</p><p>'+link('/'+k+'/gangwon/jeongseon-gun/sabuk-eup/','강원랜드·사북'+s)+' · '+link('/'+k+'/gangwon/jeongseon-gun/','정선'+s)+' · '+link('/service/long-distance-'+k+'/','장거리'+s)+'</p></section><section id="paradise-transport-'+k+'"><h2>파라다이스'+s+' 지역 선택</h2><p>같은 명칭의 시설은 인천 영종·부산 해운대·서울 광진·제주에 있습니다. 실제 차량 위치에 맞는 지역을 선택하세요. 시설 제휴나 전담기사를 뜻하지 않습니다.</p><ul>'+sites.map(x=>'<li>'+link('/'+k+x[4],x[1]+s)+'</li>').join('')+'</ul><p>'+link(source,'사업장 위치 공시 참고')+' · '+link('/fare/?service='+k,'예상요금 조회')+' · '+link('tel:18114294','전화 예약 상담 1811-4294')+'</p></section>';}
module.exports={aliases,resolve,sites,paradise,generic,section,national};

