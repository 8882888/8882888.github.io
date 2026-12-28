'use strict';
// Five indexable service-intent landing experiences; preserve existing data.
const paths=[
 {slug:'daeri',url:'/daeri/',label:'대리운전',title:'전국 대리운전',detail:'전국대리운전 전화 호출과 예약 안내입니다. 24시대리운전 상담은 야간·심야·새벽 출발 지역과 목적지, 희망 시각을 알려 주세요. 장거리대리운전이나 신용카드·체크카드·법인카드 결제가 필요한 경우 배차 전에 결제 가능 여부와 예상요금을 함께 확인하세요.',fare:'daeri',proof:'daeri'},
 {slug:'taksong',url:'/taksong/',label:'자동차탁송',title:'전국 자동차탁송',detail:'전국자동차탁송은 고객 차량의 인수·이동·인계를 상담하는 서비스입니다. 24시탁송 예약은 야간·새벽 희망 시각과 출발지·도착지, 차종, 키 전달 방법을 먼저 확인합니다. 자동차 탁송 비용 조회는 실제 차량 인수지와 인계지 주소를 기준으로 하며, 자정 이후 새벽 예약은 날짜와 희망 시각을 함께 알려 주세요.',fare:'taksong',proof:'taksong'},
 {slug:'golf',url:'/service/golf/',label:'골프대리운전',title:'골프장 대리운전·왕복기사',detail:'라운딩 후 편도 귀가와 왕복 일일기사를 구분합니다. 대기 시간·식대·기사 복귀 조건을 미리 상담합니다.',fare:'daeri',proof:'daeri'},
 {slug:'corporate',url:'/service/corporate/',label:'법인대리운전',title:'법인대리운전·기업 상담',detail:'직원 귀가·단체 일정·법인카드 이용을 상담합니다. 후불 정산은 계약 및 승인 후 가능 여부를 확인합니다.',fare:'daeri',proof:'daeri'},
 {slug:'long',url:'/service/long-distance-daeri/',label:'장거리대리운전',title:'장거리대리운전 예약·요금',detail:'시외·지역 간 대리운전은 거리뿐 아니라 기사 복귀 교통편, 경유·대기·통행료·이동 시간을 확인해야 합니다.',fare:'daeri',proof:'daeri'}
];
function nav(current){return '<nav id="smart24-five-intent-nav" aria-label="서비스별 홈페이지 선택" class="smart24-five-nav"><div class="smart24-five-grid">'+paths.map(x=>'<a href="'+x.url+'"'+(x.slug===current?' aria-current="page"':'')+'>'+x.label+'</a>').join('')+'</div></nav>'}
const css='<style id="smart24-five-intent-style">.smart24-five-nav{position:sticky;top:0;z-index:1150;background:#101d35;border-bottom:3px solid #f6cd40;padding:8px 3%;box-shadow:0 4px 14px #0013}.smart24-five-grid{max-width:1200px;margin:auto;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}.smart24-five-grid a{display:flex;justify-content:center;align-items:center;min-height:52px;padding:8px 5px;border:1px solid #395778;border-radius:9px;background:#253b5a;color:#fff!important;font-size:clamp(12px,1.65vw,17px);font-weight:900;text-decoration:none;text-align:center;line-height:1.25}.smart24-five-grid a[aria-current="page"]{background:#f6cd40!important;color:#10243d!important;border-color:#f6cd40}.smart24-five-grid a:focus-visible{outline:3px solid #fff;outline-offset:2px}.smart24-intent-intro{margin:0;background:linear-gradient(110deg,#10213c,#1a5276);padding:22px 4%;color:#fff}.smart24-intent-inner{max-width:1140px;margin:auto}.smart24-intent-intro h2{font-size:clamp(23px,3.4vw,38px);color:#fff;margin:0 0 8px;line-height:1.35}.smart24-intent-intro p{color:#e2effb;max-width:850px;margin:6px 0 13px;font-size:clamp(14px,1.5vw,17px);line-height:1.6}.smart24-intent-actions{display:flex;flex-wrap:wrap;gap:9px}.smart24-intent-actions a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 16px;border-radius:8px;background:#ffda52;color:#142438!important;font-weight:900;text-decoration:none}.smart24-intent-call-first{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:64px;box-sizing:border-box;padding:9px 12px;margin:0 0 10px;border-radius:10px;background:#ffe16b;color:#102544!important;text-decoration:none;text-align:center;font-weight:900;line-height:1.3;touch-action:manipulation}.smart24-intent-call-first strong{font-size:clamp(24px,6vw,32px)}.smart24-intent-call-first:focus-visible{outline:3px solid #fff;outline-offset:3px}.smart24-intent-actions a.alt{background:#fff;color:#15416a!important}@media(max-width:740px){.smart24-five-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}.smart24-five-grid a{min-height:44px;font-size:12px}.smart24-intent-intro{padding:16px 4%}.smart24-intent-actions a{flex:1 1 auto;font-size:14px}}html{scroll-padding-top:128px}</style>';
// Direct booking/discovery links after the existing immediate-call button.
function nationalDaeriBookingLinks(current){
 if(current!=='daeri')return '';
 return '<nav id="national-daeri-booking-intents-20261210" aria-label="전국대리운전 출발 지역과 이용 목적" style="margin:12px 0 0;line-height:1.7"><p><strong>전국 어디에서 출발하시나요?</strong> <a style="color:#fff" href="/daeri/seoul/">서울대리운전</a> · <a style="color:#fff" href="/daeri/seoul/gangnam-gu/">강남대리운전</a> · <a style="color:#fff" href="/daeri/gyeonggi/">경기대리운전</a> · <a style="color:#fff" href="/daeri/incheon/">인천대리운전</a> · <a style="color:#fff" href="/daeri/busan/">부산대리운전</a> · <a style="color:#fff" href="/daeri/daegu/">대구대리운전</a> · <a style="color:#fff" href="/daeri/gangwon/">강원도대리운전</a> · <a style="color:#fff" href="/daeri/daejeon/">대전대리운전</a> · <a style="color:#fff" href="/daeri/gwangju/">광주대리운전</a> · <a style="color:#fff" href="/daeri/ulsan/">울산대리운전</a> · <a style="color:#fff" href="/daeri/sejong/">세종대리운전</a> · <a style="color:#fff" href="/daeri/chungbuk/">충북대리운전</a> · <a style="color:#fff" href="/daeri/chungnam/">충남대리운전</a> · <a style="color:#fff" href="/daeri/jeonbuk/">전북대리운전</a> · <a style="color:#fff" href="/daeri/jeonnam/">전남대리운전</a> · <a style="color:#fff" href="/daeri/gyeongbuk/">경북대리운전</a> · <a style="color:#fff" href="/daeri/gyeongnam/">경남대리운전</a> · <a style="color:#fff" href="/daeri/jeju/">제주대리운전</a> · <a style="color:#fff" href="/region/?service=daeri">전국 시군구 대리운전 찾기</a></p><p><strong>이용 목적별 예약:</strong> <a style="color:#fff" href="/service/long-distance-daeri/">전국 장거리대리운전·시외대리</a> · <a style="color:#fff" href="#national-card-daeri-20261210">카드대리운전 결제 안내</a> · <a style="color:#fff" href="/service/card-daeri/">신용카드·체크카드 대리운전 예약</a> · <a style="color:#fff" href="/service/card-daeri/#card-night-booking-20261216">24시·야간 카드대리운전</a> · <a style="color:#fff" href="/service/card-daeri/#card-long-booking-20261216">장거리 카드대리운전</a> · <a style="color:#fff" href="/service/corporate/#corporate-card-daeri-20261210">법인카드대리운전</a> · <a style="color:#fff" href="/service/corporate/">법인·송년회 단체 대리운전</a> · <a style="color:#fff" href="/service/corporate/#corporate-year-end-booking-20261209">송년회·망년회 단체예약</a> · <a style="color:#fff" href="/special/24-hour-service/">심야·새벽·24시대리운전</a> · <a style="color:#fff" href="/special/24-hour-service/#overnight-route-quote-20261216">다음 날 자동차만 회수·24시탁송</a> · <a style="color:#fff" href="/설악산탁송/">설악산 종주 차량회수</a> · <a style="color:#fff" href="/지리산탁송/">지리산 종주 차량회수</a> · <a style="color:#fff" href="/route-taksong/#national-cycling-bidirectional-20261124">자전거길 종주 차량회수</a> · <a style="color:#fff" href="/service/golf/">골프장 대리운전</a> · <a style="color:#fff" href="/service/daily-driver/">왕복·일일기사</a></p></nav>';
}
function cardDaeriGuide(current){
 if(current!=='daeri')return '';
 return '<section id="national-card-daeri-20261210" aria-label="카드대리운전 결제 및 영수증 안내"><h2>전국 카드대리운전 · 카드결제대리운전 예약</h2><p>개인 신용카드·체크카드로 대리비를 결제하려면 배차 전 카드 결제 가능 여부와 결제 방법, 영수증 발급 여부를 확인해 주세요. 카드 승인과 기사 배정은 별개이며 모든 카드나 현장 카드단말기 사용을 보장하지 않습니다.</p><h3>개인카드와 법인카드 대리운전의 차이</h3><p>개인카드는 건별 결제 및 영수증 요청을, 법인카드는 회사 승인·정산 담당자와 증빙 필요 여부를 먼저 확인합니다. 후불·월말정산은 별도 계약 상담 사항입니다. 카드번호·유효기간·보안코드 등은 공개 게시판에 입력하지 마세요.</p><p><a href="tel:18114294">카드대리운전 예약 및 결제 문의 1811-4294</a> · <a href="/fare/?service=daeri">대리운전 예상요금</a> · <a href="/service/corporate/#corporate-card-daeri-20261210">법인카드대리운전 결제·증빙 안내</a></p></section>';
}
// Only the national driver hub receives this progressive-enhancement fare entry.
function nationalDaeriFareEntry(current){
 if(current!=='daeri')return '';
 return '<section id="national-daeri-route-quote-20261216" aria-labelledby="national-daeri-route-quote-title" style="margin:16px 0;padding:14px;background:#fff;color:#17253b;border-radius:10px"><h3 id="national-daeri-route-quote-title" style="margin:0 0 8px;color:#17253b">전국대리운전 출발·도착 예상요금 조회</h3><p style="color:#334155">출발 지역과 도착 지역을 입력하면 대리운전 요금조회 화면에 전달됩니다. 상세 주소, 전화번호 등 개인정보는 입력하지 않아도 됩니다.</p><form action="/fare/" method="get" style="display:grid;gap:10px"><input type="hidden" name="service" value="daeri"><label style="color:#17253b">출발 지역<input name="from" required maxlength="150" placeholder="예: 대구 수성구" style="display:block;width:100%;min-height:48px;box-sizing:border-box;font:inherit;color:#17253b;background:#fff;border:1px solid #64748b;border-radius:6px"></label><label style="color:#17253b">도착 지역<input name="to" required maxlength="150" placeholder="예: 경산시" style="display:block;width:100%;min-height:48px;box-sizing:border-box;font:inherit;color:#17253b;background:#fff;border:1px solid #64748b;border-radius:6px"></label><button type="submit" style="min-height:48px;background:#174b80;color:#fff;border:0;border-radius:8px;font:inherit;font-weight:800">대리운전 예상요금 입력 화면</button></form><p style="color:#334155">심야·장거리·경유·카드결제는 실제 출발 시간과 기사 배정 조건에 따라 상담합니다. <a href="tel:18114294" style="color:#174b80;font-weight:800">전화 예약 1811-4294</a></p></section>';
}
function intro(current){
 const x=paths.find(x=>x.slug===current);
 const national=current==='daeri'||current==='taksong';
 const direct=national?'<a id="national-service-primary-call-20261209" class="smart24-intent-call-first" href="tel:18114294" aria-label="'+x.label+' 바로 전화예약 1811-4294"><span>☎ '+(current==='daeri'?'지금 대리운전 전화 호출':x.label+' 바로 전화예약')+'</span><strong>1811-4294</strong><span>누르면 전화 연결 · 주소 입력 없이 상담</span></a>':'';
 return '<section id="smart24-intent-first-20261106" class="smart24-intent-intro" aria-label="'+x.label+' 전용 첫 화면"><div class="smart24-intent-inner"><h2>'+x.title+'</h2>'+direct+'<p>'+x.detail+'</p><div class="smart24-intent-actions">'+(national?'':'<a href="tel:18114294">☎ 상담 1811-4294</a>')+'<a class="alt" href="/fare/?service='+x.fare+'">출발·도착 예상요금</a><a class="alt" href="/reviews/history/?kind='+x.proof+'">실제 운행기록 확인</a>'+(current==='taksong'?'<a class="alt" href="/special/24-hour-service/">24시탁송·야간 차량 인계</a><a class="alt" href="/service/long-distance-taksong/">전국 장거리탁송 예약</a>':'')+'</div><p>참고요금과 공개 완료기록은 현재 확정 배차·요금을 의미하지 않습니다.</p>'+nationalDaeriFareEntry(current)+nationalDaeriBookingLinks(current)+'</div></section>';
}
// The short common Korean search term "대리" should lead to the existing
// canonical /daeri/ service, not a new competing /대리/ doorway page.
// This HTML is present without client-side JS and links only real services.
function searchLanguageGuide(current){
 if(current==='daeri')return '<section id="smart24-daeri-search-language" aria-label="전국 대리·대리운전 이용 안내">'+
  '<h2>전국대리운전 · 24시간대리운전 · 24시대리 · 새벽대리운전</h2>'+
  '<p>대리, 대리운전, 대리기사 요청은 모두 고객 차량을 목적지까지 운전할 기사를 찾는 이용 문의입니다. 24시간대리운전·24시대리운전은 심야·새벽에도 상담을 요청할 때 쓰는 검색어입니다. 실제 기사 배차 가능 여부는 지역과 시간대의 기사 수급에 따라 달라지며 연중무휴 즉시 배차를 보장하지 않습니다. 대리비·대리운전요금은 출발지와 목적지, 출발 시각·기사 복귀 여건에 따라 달라집니다. 상담 접수는 배차 확정이 아닙니다.</p>'+
  '<h3>새벽 장거리대리운전 예약과 요금 상담</h3><p>자정 이후 출발은 날짜가 바뀌므로 이용일과 출발 시각을 함께 전달하세요. 지방 외곽이나 장거리 편도 이동은 기사 접근·복귀 교통편, 경유·통행료·대기 조건에 따라 견적이 달라집니다. 카카오톡 안내 시간은 08:00~20:00이며 심야 전화 상담과 실제 기사 배정 가능 여부는 별도로 확인합니다.</p><h3>출퇴근대리운전·낮대리운전도 예약 상담합니다</h3><p>아침 출근, 저녁 퇴근, 주간 병원·업무 방문 등 고객 차량의 편도 이동과 일정 중 대기하는 일일기사 이용을 구분합니다. 정기 출퇴근은 이용 요일과 출발·도착 희망 시간, 차량 위치를 사전에 확인하며 반복 배차나 정액 요금을 보장하지 않습니다.</p><p><a href="/service/daily-driver/#daytime-commute-guide-20261129">출퇴근대리운전·낮대리운전 예약 준비</a> · <a href="/fare/?service=daeri">편도 예상요금 조회</a></p><h3>대리운전과 자동차탁송은 어떻게 다른가요?</h3><p>대리운전은 고객 차량의 귀가·이동을 위한 기사 운전 서비스이고, 자동차탁송은 차량 인수·이동·인계를 중심으로 하는 서비스입니다. 고객 동승 여부와 차량 인계 조건을 구분해 상담합니다.</p>'+
  '<p><a href="/fare/?service=daeri">전국대리운전 대리비 조회</a> · <a href="/service/long-distance-daeri/">새벽 장거리대리운전 예약</a> · <a href="/special/24-hour-service/">24시 대리운전·탁송 상담 안내</a> · <a href="/service/golf/">골프장 대리운전</a> · <a href="/service/corporate/">법인대리운전</a> · <a href="/taksong/">전국탁송 안내</a> · <a href="/region/">전국 지역별 대리 검색</a></p></section>';
 if(current==='taksong')return '<section id="smart24-taksong-search-language" aria-label="전국 탁송·자동차탁송 이용 안내">'+
  '<h2>전국탁송 · 자동차탁송 · 24시탁송</h2>'+
  '<p>전국탁송과 자동차탁송은 고객이 지정한 차량의 인수 장소에서 목적지 인계 장소까지 이동을 상담하는 서비스입니다. 24시탁송·야간탁송은 야간·심야 문의를 뜻하며, 즉시 기사 배정이나 전국 모든 장소에서의 출발을 보장하지 않습니다.</p>'+
  '<h3>탁송비와 장거리 차량 인계는 어떻게 확인하나요?</h3><p>정확한 주차장 위치, 차량 주행 가능 여부·차종, 인수·인계 담당자 및 희망 시간을 알려주세요. 도로거리와 기사 접근·복귀, 주차료·통행료·대기 비용을 확인한 뒤 실제 배차와 금액을 상담합니다.</p>'+
  '<p><a href="/fare/?service=taksong">전국탁송 요금조회</a> · <a href="/service/long-distance-taksong/">장거리탁송</a> · <a href="/special/24-hour-service/">24시탁송·새벽탁송</a> · <a href="/business/">법인 차량탁송</a> · <a href="/service/taksong/">국산차·수입차 서비스센터탁송</a> · <a href="/service/taksong/#service-center-brand-routes-20261102">블루핸즈·오토큐 등 브랜드별 정비센터탁송</a> · <a href="/service/taksong/#service-center-direct-quote-20261215">정비 입고·출고 탁송비 조회</a> · <a href="/service/taksong-purpose/">자동차검사대행·구조변경검사대행</a> · <a href="/service/heavy-truck-taksong/">전국 화물차탁송 비용·톤급별 별도견적</a> · <a href="/service/heavy-truck-taksong/#truck-b2b-logistics-20261221">법인 화물차·5톤 무진동 차량 탁송</a> · <a href="/taksong/types/">화물차·특수차 차종별 탁송</a> · <a href="/reviews/history/?kind=taksong">실제 차량탁송 기록</a> · <a href="/daeri/">전국대리운전·대리 안내</a> · <a href="/region/">지역별 탁송 검색</a></p></section>';
 return '';
}
function enhance(page,route){const current=paths.find(x=>x.url===route);if(!current||!page.includes('</head>')||page.includes('id="smart24-five-intent-nav"'))return page;
 let out=page.replace('</head>',css+'</head>');
 let ui=nav(current.slug)+intro(current.slug)+cardDaeriGuide(current.slug)+searchLanguageGuide(current.slug);
 // Compact hubs already expose all province links in their dedicated region grid.
 // Keep Gangnam and all specialist booking links in the first-screen navigation.
 if(current.slug==='daeri'&&page.includes('id="national-hub-v2"')){
  const provinces=require('./homepage-v2.cjs').provinces;
  for(const [,slug] of provinces){
   const href='/daeri/'+slug+'/';
   if(!page.includes('href="'+href+'"'))continue;
   const anchor='<a style="color:#fff" href="'+href+'">';
   const start=ui.indexOf(anchor);
   if(start<0)continue;
   const end=ui.indexOf('</a>',start)+4;
   if(end<start||ui.slice(end,end+3)!==' · ')continue;
   ui=ui.slice(0,start)+ui.slice(end+3);
  }
 }
 if(out.includes('</header>'))return out.replace('</header>','</header>'+ui);
 if(out.includes('<body>'))return out.replace('<body>','<body>'+ui);
 return out;
}
module.exports={paths,nav,intro,css,enhance};
