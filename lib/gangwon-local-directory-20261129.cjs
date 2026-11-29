'use strict';
// Existing legal region registry only. No new URL, sitemap or indexing policy.
const P='강원특별자치도';
const tourism=require('../data/gangwon-tourism-daeri-18-20261122.json');
const tourismByCounty=new Map(tourism.items.map(x=>[x.region,x]));
const F=Object.freeze({
 '영월군 영월읍':['영월역·영월서부시장','식사 후 역으로 이동했더라도 차가 있는 주차장으로 기사 합류 장소를 지정','시장 방문 차량과 역 주변 보관 차량의 실제 주소 및 키 전달자 구분'],
 '영월군 상동읍':['상동읍 산간 생활권','야간 산간도로 이동 시 출발 시간과 영월·태백 방면 목적지 확인','산간 보관지 출차 가능 여부와 도착지 인수시간 협의'],
 '영월군 산솔면':['산솔면 산간 마을','마을명과 도로명 주소를 함께 전달하고 심야 기사 복귀편 확인','외곽 차량 진입로와 열쇠 인계 담당자를 사전에 확인'],
 '영월군 김삿갓면':['김삿갓면·계곡 숙소','숙소 이름과 계곡 방문지 주차장을 구별하고 귀가 시간 확인','계곡 숙소에서 차량만 회수할 때 보관 허용 시각과 키 수령 방법 협의'],
 '영월군 북면':['영월 북면','다른 지역 북면과 혼동하지 않도록 영월군 및 실제 차량 주소 전달','영월 북면 차량의 수령지와 접근 가능한 주차구역 확인'],
 '영월군 남면':['영월 남면','영월읍 이동인지 제천 방면 장거리 귀가인지 목적지를 구분','영월 남면 출발 차량의 정확한 리·주차 위치와 반출 승인 확인'],
 '영월군 한반도면':['한반도지형 주변','전망 방문지와 실제 주차장 출구를 구분하고 귀가 시간을 예약','관광 후 남겨 둔 자동차의 주차 위치와 도착지 수령자 확인'],
 '영월군 주천면':['주천면 생활권','식당 모임 종료 시간과 원주·제천 방면 하차지 확인','주천면 출발 차량과 영월읍 출발 차량을 구분해 인계 시간 협의'],
 '영월군 무릉도원면':['무릉도원면 숙소·계곡','펜션 진입로 및 고객 합류 위치를 확인하고 늦은 출발은 사전 문의','계곡 숙박 후 회수할 차량의 도로 접근 및 보관 조건 확인'],
 '평창군 평창읍':['평창읍 생활권','평창역과 평창읍 차량 주차 장소를 혼동하지 말고 실제 주소 확인','평창읍 업무·정비 차량의 출고 담당자 및 수령 시각 확인'],
 '평창군 미탄면':['미탄면 산간·동강 방면','관광 종료 장소와 차량 주차지를 나누고 기사 복귀 조건 확인','산간 차량회수 시 도로 접근 및 주차장 출입 여부 확인'],
 '평창군 방림면':['방림면 생활권','리 단위 출발 주소와 횡성·원주 방면 최종 하차지 확인','방림면 차량의 실제 보관 위치와 차종별 운행 가능 상태 확인'],
 '평창군 대화면':['대화면 생활권','모임 장소에서 차량까지 이동이 필요하면 기사 합류 지점 지정','대화면에서 다른 시군으로 보내는 차량의 키 전달 및 출차 시간 확인'],
 '평창군 봉평면':['봉평 메밀음식점·효석문화마을','축제·식사 장소와 차량이 있는 주차장을 구분하고 혼잡 시간 고려','숙소 체크아웃 후 차량만 이동할 때 주차장 출구와 수령지 확인'],
 '평창군 용평면':['용평면·평창역','평창역 주변과 대관령의 용평리조트를 혼동하지 말고 실제 주소 전달','용평면 보관 차량의 역 주변 인수 위치와 장거리 도착지 확인'],
 '평창군 진부면':['진부역·오대산 월정사','오대산 산행·진부면 식사 후 귀가 시 주차장과 진부역 고객 합류 위치 구분','월정사 방면 산행 차량회수는 탐방 종료 지점과 실제 차량 주차장·차키 구분'],
 '평창군 대관령면':['횡계리·용산리 리조트','리조트 건물·골프장 라운딩 후 출발 시각과 결빙 여부 확인','스키 여행 후 회수할 차량의 주차동·출입 조건 및 정상 주행 상태 확인'],
 '정선군 정선읍':['정선아리랑시장·정선역','시장 식사 후 차량 주차장과 고객 합류 장소를 구분','정선읍 출고 차량의 보관 주소와 영월·원주 방면 인수 일정 확인'],
 '정선군 고한읍':['고한역·하이원 주변','골프장 종료 후 호텔이나 식당으로 이동했다면 마지막 차량 위치 확인','리조트 보관 차량과 고한역 인근 차량을 구분해 출차 허가 확인'],
 '정선군 사북읍':['강원랜드·사북역·하이원 주변','강원랜드 방문 후 심야·새벽 귀가 시 건물명, 주차층, 출구와 도착지 확인','강원랜드 주변 차량만 회송하는 경우 실제 주차동, 키 보관자 및 수령 시간 확인'],
 '정선군 신동읍':['신동읍·예미','신동읍 내 차량 위치와 영월 또는 정선 방면 하차지 확인','예미 주변 차량 인수 시 주차 주소와 장거리 도착지 담당자 확인'],
 '정선군 남면':['민둥산 주변','산행 종료 후 차량 위치와 식사 장소를 구별해 기사 합류 지점 지정','민둥산 산행 차량회수는 주차장과 하산 지점, 키 전달 방법 확인'],
 '정선군 북평면':['정선 북평면','동해시 북평동과 구분하고 산간 귀가 예정 시간을 확인','정선군 북평면 차량의 주차 위치와 정비·회송 목적지 확인'],
 '정선군 임계면':['임계면 생활권','강릉 방면 고갯길과 심야 출발 시 기사 복귀 조건 상담','임계면 출발 차량의 산간도로 통제 및 정상 주행 가능 여부 확인'],
 '정선군 화암면':['화암동굴 주변','관광지 방문 후 숙소와 주차장 출입구를 구분','관광 후 차량만 회수할 때 주차장 접근 가능 시각과 키 담당자 확인'],
 '정선군 여량면':['아우라지 주변','여량면 식사·숙소 출발 장소와 고객 합류 지점 확인','아우라지 관광 후 실제 차량 보관지와 도착지 수령자 확인']
});
const C=Object.freeze({
 '영월군':['영월읍·주천·상동·김삿갓면','동강 관광·숙박 후 원주·제천 등 시외 귀가 시 차량 합류지와 기사 복귀편을 확인하세요.','별마로천문대·동강 주변 차량회수 및 정비 입출고는 주차 위치, 정상 주행 상태와 인수자를 확인하세요.'],
 '평창군':['진부·대관령·봉평·용평','리조트·스키·골프 일정 종료 시 주차동과 고객 탑승 장소, 야간 결빙 여부를 확인하세요.','오대산 산행 및 리조트 차량회수는 자동차 보관 위치와 도착지 키 인계 일정을 구분하세요.'],
 '정선군':['사북·고한·강원랜드·하이원','사북읍 강원랜드 주변 심야 귀가와 정선읍 출발을 구분하고 태백·영월 방면 목적지를 확인하세요.','강원랜드 주변 숙소와 고한읍 리조트 차량은 주차 위치 및 반출 조건을 구분하여 장거리 탁송을 상담하세요.']
});
function create({regionByFullName,servicePath,esc}){
 const all=[...regionByFullName.values()].filter(r=>r.full_name===P||r.full_name.startsWith(P+' '));
 const byName=new Map(all.map(r=>[r.full_name,r]));
 const cities=all.filter(r=>['시','군'].includes(r.level)&&r.full_name.split(' ').length===2);
 const children=new Map();
 for(const r of all){const parent=r.full_name.split(' ').slice(0,-1).join(' ');if(!children.has(parent))children.set(parent,[]);children.get(parent).push(r);}
 const link=(r,k,label)=>'<a href="'+esc(servicePath(r,k))+'">'+esc(label||r.name+(k==='daeri'?'대리운전':'탁송'))+'</a>';
 const list=(rows,k)=>'<ul>'+rows.map(r=>'<li>'+link(r,k,r.full_name.slice(P.length+1)+(k==='daeri'?'대리운전':'탁송'))+'</li>').join('')+'</ul>';
 function section(r,k){
  if(!r||!['daeri','taksong'].includes(k)||cities.length!==18||!byName.has(r.full_name))return '';
  const local=r.full_name.slice(P.length+1), isT=k==='taksong', s=isT?'탁송':'대리운전', other=isT?'daeri':'taksong', row=F[local], county=C[local];
  let body='';
  if(r.full_name===P)body='<h2>강원도'+s+' 18개 시·군 지역별 예약</h2><p>강원특별자치도 시·군에서 읍·면·동·리까지 기존 지역 안내에서 실제 차량 위치를 확인합니다.</p>'+list(cities,k);
  else if(county)body='<h2>'+esc(r.name+s+' | '+county[0])+'</h2><p>'+esc(county[isT?2:1])+'</p>'+list(children.get(r.full_name)||[],k);
  else if(row)body='<h2>'+esc(r.name+s+' | '+row[0])+'</h2><p>'+esc(row[isT?2:1])+'.</p><p>출발 주소·도착지·희망 시각을 확인하고 '+esc(isT?'차량만 이동하는 자동차탁송':'고객이 동승하는 장거리대리운전')+'으로 예약합니다.</p>'+((children.get(r.full_name)||[]).length?'<h3>기존 리별 지역 안내</h3>'+list(children.get(r.full_name),k):'');
  else if(cities.some(x=>x.full_name===r.full_name)){
   const t=tourismByCounty.get(r.full_name);
   body='<h2>'+esc(r.name+s+' 읍·면·동 지역 안내')+'</h2>';
   if(t)body+='<p>'+esc(isT?'시·군 내 '+t.attractions.slice(0,3).join('·')+' 등 관광 일정과 차량 회수 상담은 실제 차량 보관 주소, 차키 담당자, 도착지 수령 시간을 먼저 확인합니다. '+t.pickup:t.pickup+' '+t.longDistance+' 이동은 최종 하차지와 출발 시각을 함께 상담하세요.')+'</p>';
   body+=list(children.get(r.full_name)||[],k);
  }else{
   // Hierarchy navigation, not a claim of original source evidence or a local office.
   const parts=r.full_name.split(' '), parent=byName.get(parts.slice(0,-1).join(' ')), countyRegion=byName.get(parts.slice(0,2).join(' ')), sub=children.get(r.full_name)||[];
   const own=parts.slice(1).join(' ');
   const details=isT?{읍:'차량이 있는 주차장·차키 인계자·수령 시간을 확인하세요.',면:'면 소재지와 실제 차량이 있는 마을을 구분하고 출차·도로 접근 조건을 확인하세요.',동:'건물별 주차 위치와 차량 반출 승인·키 전달자를 확인하세요.',리:'마을 이름이 같아도 주소가 다를 수 있습니다. 정확한 도로명 주소와 차량 접근 가능 위치를 확인하세요.',구:'실제 차량 보관 건물과 목적지 인수 시각을 확인하세요.'}:{읍:'고객 탑승 장소와 차량 위치, 최종 하차지를 확인하세요.',면:'면 소재지와 외곽 마을의 기사 접근·복귀 조건을 구분하세요.',동:'식당·주거지·업무 건물과 실제 주차 위치를 구별하세요.',리:'동일한 마을 이름이 있는 경우 상위 읍·면과 차량 주차 주소를 함께 전달하고 기사 합류 장소를 지정하세요.',구:'고객 합류 장소와 차량 주차 위치, 경유지를 확인하세요.'};
   body='<h2>'+esc(own+s+' 지역 선택·예약 안내')+'</h2><p>'+esc(details[r.level]||'실제 출발지와 도착지를 확인하세요.')+'</p>';
   if(sub.length)body+='<h3>하위 행정구역별 '+s+'</h3>'+list(sub,k);
   if(r.level==='리'&&parent){
    const nearby=(children.get(parent.full_name)||[]).filter(x=>x.full_name!==r.full_name).slice(0,6);
    if(nearby.length)body+='<h3>같은 읍·면의 다른 마을 선택</h3>'+list(nearby,k);
   }
  }
  const parent=byName.get(r.full_name.split(' ').slice(0,-1).join(' '));
  const municipality=byName.get(r.full_name.split(' ').slice(0,2).join(' '));
  if(parent)body+='<nav aria-label="상위 지역 안내">'+link(parent,k,parent.full_name+' '+s)+(municipality&&municipality!==parent&&municipality!==r?' · '+link(municipality,k,municipality.full_name+' '+s):'')+(parent.full_name!==P?' · '+link(byName.get(P),k,'강원도'+s):'')+'</nav>';
  return '<section id="gangwon-local-directory-20261129">'+body+'<p>'+link(r,other,'같은 지역 '+(isT?'대리운전':'탁송'))+' · <a href="/fare/?service='+k+'&amp;from='+encodeURIComponent(r.full_name)+'">예상요금 조회</a> · <a href="tel:18114294">예약 상담</a></p><p>지역 안내는 완료 운행후기와 구분하며 실제 요금과 배차는 상담으로 확인합니다.</p></section>';
 }
 function meta(r,k){
  if(!['daeri','taksong'].includes(k))return null;
  const local=r?.full_name?.slice(P.length+1), s=k==='taksong'?'탁송':'대리운전';
  if(r?.full_name===P&&k==='taksong')return {title:'강원도탁송 | 18개 시군 자동차탁송·장거리 차량회수',description:'강원도 자동차탁송은 원주·춘천 도심과 강릉·속초·원주·춘천 정비센터와 장거리 차량 이동, 평창·영월·정선 차량회수 상담.'};
  if(!['영월군','평창군 진부면'].includes(local))return null;
  const name=local==='영월군'?'영월군':'진부면', detail=local==='영월군'?'동강·주천·상동':'진부역·오대산 월정사';
  return {title:name+s+' | '+detail+' 장거리 예약',description:name+s+'·'+(local==='영월군'?'영월':'진부')+s+'. '+detail+' 주변 '+(k==='taksong'?'자동차 회수·인수인계':'숙소·식당 출발 및 시외 귀가')+' 상담.'};
 }
 return {section,meta};
}
module.exports={create,F,C};
