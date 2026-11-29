'use strict';
const P='강원특별자치도';
const groups=[
  [
    "yeongseo-north",
    "영서북부권",
    [
      "춘천시",
      "홍천군",
      "화천군",
      "양구군"
    ],
    "춘천 닭갈비·홍천 화로구이·화천 산천어·양구 시래기",
    "춘천 시내 회식과 홍천강·화천·양구 외곽 숙소는 기사 접근 조건이 다릅니다. 서울·경기 귀가 시간과 차량 주차 위치를 확인하세요.",
    "춘천·홍천 도심 차량과 화천·양구 외곽 보관 차량의 인수 주소 및 기사 복귀 교통편을 구분하세요."
  ],
  [
    "yeongseo-wonju",
    "영서남부권",
    [
      "원주시",
      "횡성군",
      "영월군"
    ],
    "원주 혁신도시·횡성 한우·영월 동강",
    "원주 업무지구·횡성 한우 식당·영월 동강 숙소에서 출발할 경우 고객 합류 장소와 최종 하차 주소를 확인하세요.",
    "원주 정비센터 입출고와 횡성·영월 관광 차량 회수는 차키 전달자, 출차 허가, 목적지 인수 시각을 구분하세요."
  ],
  [
    "yeongseo-mountain",
    "영서산간권",
    [
      "평창군",
      "정선군",
      "태백시"
    ],
    "진부·대관령·봉평·사북·강원랜드·고한·하이원",
    "리조트·강원랜드 주변 심야 귀가와 태백 고지대 운행은 주차동, 출발시각, 도로 상황을 상담하세요.",
    "산간 차량 회수와 리조트 출발 장거리탁송은 실제 보관지, 차량 정상 주행 여부 및 기사 복귀편을 확인하세요."
  ],
  [
    "yeongseo-border",
    "영서북부 접경권",
    [
      "철원군",
      "인제군"
    ],
    "철원 한탄강·인제 원통·용대리 황태",
    "접경·산간 관광 일정 후 실제 차량이 있는 장소와 출입 제한 여부를 확인하세요. 철원과 인제는 서로 떨어져 있으므로 배차 권역은 구분합니다.",
    "철원과 인제의 차량은 각각 실제 출발 주소와 접근 가능한 도로를 확인하며 동일 기사 배차를 전제하지 않습니다."
  ],
  [
    "yeongdong-north",
    "영동북부권",
    [
      "고성군",
      "속초시",
      "양양군"
    ],
    "거진항·아야진항·대포항 회센터·곰치탕·남애항",
    "항구별 횟집과 해변 숙소의 차량 주차장을 구별하고 식사 후 심야 귀가나 수도권 장거리 이동은 미리 문의하세요.",
    "해안 숙소·렌터카·설악산 차량회수는 항구와 탐방로별 실제 차량 주차 위치 및 반출 조건을 확인하세요."
  ],
  [
    "yeongdong-south",
    "영동중남부권",
    [
      "강릉시",
      "동해시",
      "삼척시"
    ],
    "주문진항·초당순두부·묵호항·장호항·곰치국",
    "항구·카페거리·해수욕장·펜션의 실제 주차 위치를 기준으로 장거리 귀가와 야간 배차를 상담하세요.",
    "항구·해변 숙소의 자동차 회수와 정비센터 입출고는 차량 보관 위치와 도착지 수령 시간으로 구분하세요."
  ]
];
function create({regionByFullName,servicePath,esc}){
 const province=regionByFullName.get(P), cityGroup=new Map();
 const resolved=groups.map(([id,label,names,topics,d,t])=>({id,label,topics,d,t,regions:names.map(n=>regionByFullName.get(P+' '+n))}));
 if(!province||resolved.some(g=>g.regions.some(r=>!r)))return {section:()=>'',resolve:()=>null};
 for(const g of resolved)for(const r of g.regions){if(cityGroup.has(r.full_name))throw Error('Duplicate Gangwon zone '+r.full_name);cityGroup.set(r.full_name,g);}
 if(cityGroup.size!==18)throw Error('Gangwon zone coverage');
 const title=k=>k==='daeri'?'대리운전':'탁송';
 const list=(rs,k)=>'<ul>'+rs.map(r=>'<li><a href="'+esc(servicePath(r,k))+'">'+esc(r.name+title(k))+'</a></li>').join('')+'</ul>';
 const groupHtml=(g,k)=>'<section id="'+g.id+'"><h3>'+esc(g.label+' '+title(k))+'</h3><p>'+esc(g.topics)+' — '+esc(k==='daeri'?g.d:g.t)+'</p>'+list(g.regions,k)+'</section>';
 const anchor=(side,k)=>servicePath(province,k)+'#gangwon-'+side;
 function section(r,k){
  if(!r||!['daeri','taksong'].includes(k))return '';
  if(r.full_name===P)return '<section id="gangwon-zone-directory"><h2>강원도 영서·영동 '+title(k)+' 지역별 안내</h2><p>업무상 내륙과 해안으로 구분하며 태백은 내륙 산간권에 포함합니다. 별도 행정구역이나 기사 상주 지점은 아닙니다.</p><section id="gangwon-yeongseo"><h3>강원도 영서지역 '+title(k)+' (12개 시군)</h3>'+resolved.filter(g=>g.id.startsWith('yeongseo')).map(g=>groupHtml(g,k)).join('')+'</section><section id="gangwon-yeongdong"><h3>강원도 영동지역 '+title(k)+' (6개 시군)</h3>'+resolved.filter(g=>g.id.startsWith('yeongdong')).map(g=>groupHtml(g,k)).join('')+'</section><p><a href="/fare/?service='+k+'">예상요금 조회</a> · <a href="tel:18114294">예약 상담</a></p></section>';
  const g=cityGroup.get(r.full_name);if(!g)return '';
  const side=g.id.startsWith('yeongseo')?'yeongseo':'yeongdong';
  const bridge={'평창군':['강릉시'],'정선군':['동해시','삼척시'],'태백시':['삼척시'],'인제군':['속초시','양양군'],'강릉시':['평창군'],'동해시':['정선군'],'삼척시':['태백시','정선군'],'속초시':['인제군'],'양양군':['인제군']}[r.name]||[];
  const links=g.id==='yeongseo-border'?[]:g.regions.filter(x=>x.full_name!==r.full_name);
  const cross=bridge.map(n=>regionByFullName.get(P+' '+n)).filter(Boolean);
  return '<section id="gangwon-zone-local"><h2>'+esc(r.name+' '+g.label+' '+title(k)+' 연계 안내')+'</h2><p>'+esc(g.topics)+' 관련 출발지는 실제 주소로 확인하며 아래 링크는 이용 가능한 지역 안내이지 완료 운행을 의미하지 않습니다.</p>'+(links.length?list(links,k):'')+(cross.length?'<h3>영서·영동 연결 지역</h3>'+list(cross,k):'')+'<p><a href="'+esc(anchor(side,k))+'">'+(side==='yeongseo'?'영서':'영동')+'지역 '+title(k)+' 전체 보기</a></p></section>';
 }
 function resolve(q){
  const m=String(q||'').replace(/\s+/g,'').match(/^(?:강원도|강원특별자치도|강원)(영서|영동)(?:지역|권)?(?:장거리|심야|새벽)?(자동차탁송|차량탁송|탁송|대리운전|대리)$/);
  if(!m)return null;
  const kind=m[2].includes('탁송')?'taksong':'daeri',side=m[1]==='영서'?'yeongseo':'yeongdong',canonical=servicePath(province,kind);
  return {region:province,kind,canonical,url:anchor(side,kind),term:m[2]};
 }
 return {section,resolve};
}
module.exports={create,groups};
