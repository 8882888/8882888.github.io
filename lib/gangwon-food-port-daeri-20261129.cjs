'use strict';
const P='강원특별자치도 ';
const rows=[
  [
    "춘천시",
    [
      "춘천닭갈비",
      "춘천막국수",
      "춘천명동닭갈비거리",
      "강촌식당",
      "춘천숯불닭갈비"
    ],
    "명동 닭갈비 식당가와 강촌 관광지의 출발 위치가 다릅니다. 식사 후 주차장 출구와 서울·남양주 방면 목적지를 알려 주세요."
  ],
  [
    "원주시",
    [
      "원주추어탕",
      "원주복숭아불고기",
      "원주뽕잎황태밥",
      "원주중앙시장",
      "원주단계동맛집"
    ],
    "추어탕 식당 또는 단계동 모임 장소에서 실제 차량이 있는 건물과 최종 하차 주소를 확인하세요."
  ],
  [
    "강릉시",
    [
      "강릉초당순두부",
      "강릉장칼국수",
      "강릉감자옹심이",
      "주문진항횟집",
      "주문진회센터",
      "강릉중앙시장",
      "안목카페거리"
    ],
    "강릉에서 밤늦게 대리운전을 부르려면 어디에서 기사님을 만나나요? 주문진항 횟집에서 식사하고 차는 항구 주차장에 뒀다면 주차장 이름과 가까운 출입구를 알려 주세요. 안목이나 경포에서 숙소로 돌아갈 때는 숙소 이름과 주소를, 양양·속초까지 이동할 때는 목적지와 희망 출발 시각을 알려 주시면 심야 배차 가능 여부와 요금을 확인해 드립니다."
  ],
  [
    "동해시",
    [
      "동해생선찜",
      "묵호항횟집",
      "묵호항회센터",
      "묵호시장",
      "망상해변맛집"
    ],
    "묵호항 수산시장 방문 후 식사한 상가와 차량 주차 구역을 확인하고 망상 숙소 또는 시외 목적지를 지정하세요."
  ],
  [
    "태백시",
    [
      "태백한우",
      "태백한우연탄구이",
      "태백실비구이",
      "황지시장",
      "태백시내맛집"
    ],
    "황지동 식사 후 사북·고한·영월로 이동하려면 야간 고지대 도로와 기사 복귀 조건을 먼저 상담하세요."
  ],
  [
    "속초시",
    [
      "속초곰치탕",
      "속초곰치국",
      "속초아바이순대",
      "속초오징어순대",
      "속초닭강정",
      "속초물회",
      "대포항회센터",
      "대포항회센타",
      "대포항횟집",
      "동명항회센터",
      "외옹치항횟집",
      "장사항횟집",
      "속초관광수산시장",
      "속초대포항회센터"
    ],
    "곰치탕이나 순대 식당에서 식사한 뒤 대포항 회센터, 동명항, 외옹치항 등으로 이동했다면 마지막 차량 주차 위치를 기준으로 예약하세요."
  ],
  [
    "삼척시",
    [
      "삼척복어국",
      "삼척곰치국",
      "삼척곰치탕",
      "삼척중앙시장",
      "장호항횟집",
      "삼척항횟집"
    ],
    "삼척 시내 식당과 장호항·근덕 해안 숙소는 출발 조건이 다르므로 항구 주차장과 펜션 진입로를 구분하세요."
  ],
  [
    "홍천군",
    [
      "홍천화로구이",
      "홍천화로숯불구이",
      "양지말화로구이",
      "홍천양지말화로구이",
      "홍천막국수",
      "홍천홍총떡",
      "홍천읍맛집"
    ],
    "홍천읍 양지말 화로구이 먹거리촌에서 식사 후 차량 주차 위치를 확인하고 춘천·서울 등 장거리 귀가는 미리 상담하세요."
  ],
  [
    "횡성군",
    [
      "횡성한우",
      "횡성한우구이",
      "횡성한우맛집",
      "횡성더덕",
      "안흥찐빵",
      "둔내맛집"
    ],
    "한우 식당 방문 후 둔내 리조트나 원주로 이동하는 경우 식사 종료 시간과 실제 차량 주차 주소를 알려 주세요."
  ],
  [
    "영월군",
    [
      "영월메밀전병",
      "영월곤드레밥",
      "영월서부시장",
      "영월막국수",
      "동강식당"
    ],
    "서부시장 식사와 동강 계곡 여행 후 귀가를 구분하고 제천·원주 등 목적지와 외곽 기사 접근 조건을 확인하세요."
  ],
  [
    "평창군",
    [
      "평창메밀막국수",
      "봉평메밀",
      "봉평막국수",
      "봉평메밀국수",
      "평창황태구이",
      "진부맛집",
      "대관령황태"
    ],
    "봉평 메밀 식당, 진부면 식사 장소와 대관령 리조트 주차장을 구분하고 겨울철 결빙 가능성을 확인하세요."
  ],
  [
    "정선군",
    [
      "정선곤드레밥",
      "정선콧등치기국수",
      "정선아리랑시장",
      "정선5일장",
      "사북맛집",
      "강원랜드주변식당",
      "고한맛집"
    ],
    "정선읍 시장과 사북읍 강원랜드 주변 식당, 고한읍 숙소의 차량 위치를 구분해 심야·새벽 귀가를 상담하세요."
  ],
  [
    "철원군",
    [
      "철원돼지갈비",
      "철원막국수",
      "철원민물매운탕",
      "철원오대쌀밥",
      "동송맛집"
    ],
    "동송읍 식사 후 고석정 관광지 주차장에 차를 두었다면 실제 인수 위치와 포천·의정부 방면 하차지를 확인하세요."
  ],
  [
    "화천군",
    [
      "화천산천어",
      "화천산천어음식",
      "화천산천어돌솥밥",
      "화천시장",
      "화천읍맛집"
    ],
    "화천읍 식사나 산천어 행사 방문 후 차량을 세운 장소와 춘천 방면 귀가 예정 시각을 확인하세요."
  ],
  [
    "양구군",
    [
      "양구시래기",
      "양구시래기정식",
      "펀치볼시래기",
      "양구중앙시장",
      "양구읍맛집"
    ],
    "해안면 펀치볼 방문지와 양구읍 식당 출발을 구별하고 외곽 주차 주소와 기사 복귀 조건을 확인하세요."
  ],
  [
    "인제군",
    [
      "인제황태",
      "인제황태구이",
      "인제황태찜",
      "용대리황태",
      "원통맛집",
      "인제읍맛집"
    ],
    "용대리 황태 식당, 원통 생활권, 인제읍 차량 주차지는 서로 다르므로 정확한 출발 주소를 전달하세요."
  ],
  [
    "고성군",
    [
      "강원고성막국수",
      "강원고성생태탕",
      "강원고성횟집",
      "거진항",
      "대진항",
      "공현진항",
      "가진항",
      "오호항",
      "문암항",
      "문암1항",
      "문암2항",
      "백도항",
      "교암항",
      "아야진항",
      "천진항",
      "봉포항",
      "초도항",
      "반암항",
      "거진항횟집",
      "대진항회센터",
      "공현진항횟집",
      "가진항횟집",
      "아야진항회센터",
      "봉포항횟집"
    ],
    "거진·대진 등 북부 항구와 공현진·가진·오호, 문암·교암·아야진·천진·봉포 등 남쪽 해안권은 서로 다른 출발지입니다. 횟집 이름과 실제 항구 주차장을 확인하고 속초·양양·서울 방면 귀가는 미리 상담하세요."
  ],
  [
    "양양군",
    [
      "양양송이밥",
      "양양송이버섯전골",
      "양양메밀국수",
      "양양막국수",
      "남애항횟집",
      "물치항횟집",
      "인구해변맛집",
      "양리단길맛집"
    ],
    "양양읍 식당과 남애항·물치항, 인구해변 식사 장소는 차량 접근 조건이 다릅니다. 숙소 주차장과 마지막 출발지를 확인하세요."
  ]
];
const key=s=>String(s||'').replace(/\s+/g,'');
function create({regionByFullName,servicePath,esc}){
 const byRegion=new Map(),byPhrase=new Map();
 for(const [city,terms,advice] of rows){
  const region=regionByFullName.get(P+city);
  if(!region||byRegion.has(region.full_name))throw Error('Invalid Gangwon food region: '+city);
  byRegion.set(region.full_name,{region,terms,advice});
  for(const term of terms){const k=key(term);if(byPhrase.has(k))throw Error('Duplicate food alias '+k);byPhrase.set(k,region);}
 }
 function resolve(q){
  const m=key(q).match(/^(.+?)(?:장거리|심야|새벽)?(?:대리운전|대리)$/);
  if(!m)return null;
  // Bare 대진항 and 문암항 can refer to another region; require 강원고성/고성군.
  const raw=m[1],prefix=raw.match(/^(?:강원도?고성군?|강원특별자치도고성군|고성군)/);
  const term=prefix?raw.slice(prefix[0].length):raw;
  let region=byPhrase.get(raw)||byPhrase.get(raw.replace(/(?:식당|맛집|횟집|회센터|회센타)$/,''));
  if(prefix) {
   const base=term.replace(/(?:횟집|회센터|회센타|맛집)$/,'');
   const candidate=byPhrase.get(term)||byPhrase.get(base);
   if(candidate?.full_name===P+'고성군')region=candidate;
  }
  if(!prefix&&/^(?:대진항|문암항)(?:횟집|회센터|회센타|맛집)?$/.test(raw))return null;
  if(!region)return null;
  const canonical=servicePath(region,'daeri');
  return {region,kind:'daeri',canonical,url:canonical,term:raw};
 }
 function section(r,kind){
  if(kind!=='daeri')return '';
  if(r?.full_name===P.trim())return '<section id="gangwon-food-port-directory"><h2>강원도 지역별 먹거리·횟집·항구 대리운전</h2><ul>'+[...byRegion.values()].map(x=>'<li><a href="'+esc(servicePath(x.region,'daeri'))+'">'+esc(x.region.name+' '+x.terms.slice(0,3).join('·')+' 대리운전')+'</a></li>').join('')+'</ul></section>';
  const item=byRegion.get(r?.full_name);
  if(!item)return '';
  return '<section id="gangwon-food-port-guide"><h2>'+esc(r.name+' 맛집·회식·항구 대리운전')+'</h2><p>'+esc(item.advice)+'</p><p>검색하시는 음식이나 장소에 따라 실제 차량 위치를 확인합니다: '+item.terms.map(t=>esc(t)).join(' · ')+'.</p><p>특정 식당과의 제휴, 상주기사, 영업시간 또는 완료 운행을 뜻하지 않습니다. <a href="/fare/?service=daeri&amp;from='+encodeURIComponent(r.full_name)+'">예상요금 조회</a> · <a href="/service/long-distance-daeri/">장거리대리운전</a> · <a href="tel:18114294">예약 상담</a></p><p>지역 음식 참고: <a href="https://wikigw.gwe.go.kr/wikiw/3">강원 지역 대표 음식</a>'+ (r.name==='홍천군'?' · <a href="https://www.hongcheon.go.kr/tour/contents.do?key=1930">홍천군 화로구이 안내</a>':r.name==='속초시'?' · <a href="https://www.sokcho.go.kr/ct/tour/attraction/experience?contentSeq=104">속초시 대포항 안내</a>':r.name==='고성군'?' · <a href="https://gwcouncil.gwgs.go.kr/user_assembly/user_minutes_iframe?ccm_idx=2560">강원 고성군 항포구 자료</a>':'')+'</p></section>';
 }
 return {resolve,section,count:byPhrase.size};
}
module.exports={create,rows};
