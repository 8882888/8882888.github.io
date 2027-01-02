'use strict';
// Shared SEO metadata guard; canonical, robots/noindex and visible content are unchanged.
const MAX=80;
const attribute=(tag,key)=>{const m=String(tag).match(new RegExp('(?:\\s|<)'+key+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));return m?(m[1]??m[2]??m[3]??''):''};
const decode=s=>String(s||'').replace(/&(#(?:x[0-9a-f]+|\d+)|amp|lt|gt|quot|apos|nbsp);/gi,(w,k)=>{if(k[0]==='#'){const n=/^#x/i.test(k)?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):w}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[k.toLowerCase()]||w});
const encode=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function briefDescription(value){
 const valueClean=decode(value).replace(/\s+/g,' ').trim();
 if([...valueClean].length<=MAX)return valueClean;
 const hotline=valueClean.match(/\b(?:1811-4294|1877-5245)\b/)?.[0]||'';
 const suffix=hotline?' · 상담 '+hotline:'';
 const budget=MAX-[...suffix].length;
 let text='';
 for(const word of valueClean.split(' ')){const next=text?text+' '+word:word;if([...next].length>budget)break;text=next}
 const prefix=(text||[...valueClean].slice(0,budget).join('')).replace(/[,:;·\s]+$/u,'').trim();
 return hotline&&!prefix.includes(hotline)?prefix+suffix:prefix;
}
function withContent(tag,value){
 const replacement='"'+encode(value)+'"';
 return /\bcontent\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i.test(tag)
  ?tag.replace(/(\bcontent\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s>]+)/i,(_,prefix)=>prefix+replacement)
  :tag.replace(/\/?>$/,x=>' content='+replacement+x);
}

// Apply the contact/price intent only to existing canonical regional pages
// which already render the matching phone and quote in their visible HTML.
// Never generate a second page, change canonical/noindex, or overwrite reviewed snippets.
let regionalContactRegistry;
function regionalContactDescription(head,tail,description,preferredDescription){
 if(preferredDescription||!description)return null;
 // Source-backed completed-record snippets carry the exact intake date and
 // historical fare. Adding generic contact copy must never truncate that evidence.
 if(/\b20\d{2}-\d{2}-\d{2} 접수일 운행완료 기록, 당시\s/u.test(description))return null;
 // These exact source-authored editorial sections have approved localized snippets.
 // Preserve the reviewed search copy, while keeping the visible contact block.
 if(/<section\b[^>]*\bid=["']southeast-five-(?:locality|intent)-seo-20261123["']/i.test(tail))return null;
 // The regional answer renderer marks exact manually reviewed locality metadata.
 if(/<section\b[^>]*\bid=["']regional-direct-answer["'][^>]*\bdata-reviewed-search=["']true["']/i.test(tail))return null;
 const marker=tail.match(/<p\b[^>]*\bid="regional-contact-price-20261230"[^>]*>\s*<strong>([^<]+)\s+전화번호<\/strong>\s*<a\b[^>]*\bhref="tel:(18114294|18775245)"[^>]*>([^<]+)<\/a>/i);
 if(!marker)return null;
 const keyword=decode(marker[1]).trim(),phone=marker[2]==='18775245'?'1877-5245':'1811-4294';
 if(decode(marker[3]).trim()!==phone||!/(탁송|대리운전)$/.test(keyword))return null;
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(links.length!==1)return null;
 let url;try{url=new URL(decode(attribute(links[0],'href')))}catch{return null}
 if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash||!/^\/(?:daeri|taksong)\/(?:seoul|busan|daegu|incheon|gwangju|daejeon|ulsan|sejong|gyeonggi|gangwon|chungbuk|chungnam|jeonbuk|jeonnam|gyeongbuk|gyeongnam|jeju)\/(?:[a-z0-9-]+\/)*$/.test(url.pathname))return null;
 if(!regionalContactRegistry){
  regionalContactRegistry={owners:require('../data/sitemap-url-owners.json'),protected:new Set([...require('../data/seo-pages.json').pages,...require('../data/naver-priority-meta-80-20261116.json').pages].map(x=>x.path))};
 }
 if(!Object.hasOwn(regionalContactRegistry.owners,url.pathname)||regionalContactRegistry.protected.has(url.pathname))return null;
 const kind=url.pathname.startsWith('/taksong/')?'taksong':'daeri';
 if((kind==='taksong'&&!keyword.endsWith('탁송'))||(kind==='daeri'&&!keyword.endsWith('대리운전')))return null;
 if(description.includes('전화번호')&&description.includes(phone)&&/(비용|대리비|요금|금액)/.test(description))return null;
 if((description.includes('1811-4294')&&phone!=='1811-4294')||(description.includes('1877-5245')&&phone!=='1877-5245'))return null;
 const prefix=keyword+' '+(kind==='taksong'?'비용':'대리비')+'·전화번호 '+phone+'. ';
 if([...prefix].length>MAX-12)return null;
 // Keep useful local wording from the original; only remove the duplicated
 // initial keyword and national phone boilerplate, then shorten at word boundaries.
 let context=description.trim();
 if(context.startsWith(keyword))context=context.slice(keyword.length).replace(/^[\s·:|.]+/,'');
 context=context.replace(/(?:예약\s*상담|전화\s*상담|상담|전화|문의)?\s*(?:1811-4294|1877-5245)\.?\s*$/,'').trim().replace(/[·,;:\s]+$/,'');
 if(!context)return null;
 const budget=MAX-[...prefix].length;
 let local='';for(const word of context.split(/\s+/)){const next=local?local+' '+word:word;if([...next].length>budget)break;local=next;}
 if(local.length<8)return null;
 return (prefix+local.replace(/[·,;:\s]+$/,'')).trim();
}

function coastalContactDescription(head,tail,description,preferredDescription){
 if(preferredDescription||!description)return null;
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(links.length!==1)return null;
 let url;try{url=new URL(decode(attribute(links[0],'href')))}catch{return null}
 const path=url.pathname,match=path.match(/^\/(daeri|taksong)\/coast\/[a-f0-9]{20}\/$/);
 if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash||!match)return null;
 if(!regionalContactRegistry)regionalContactRegistry={owners:require('../data/sitemap-url-owners.json'),protected:new Set([...require('../data/seo-pages.json').pages,...require('../data/naver-priority-meta-80-20261116.json').pages].map(x=>x.path))};
 if(!Object.hasOwn(regionalContactRegistry.owners,path)||regionalContactRegistry.protected.has(path))return null;
 // Match only the existing coastline renderer's generic snippet, not reviewed/local custom copy.
 const daeri=match[1]==='daeri',service=daeri?'대리운전':'탁송';
 const originalSuffix=daeri?' 대리운전. 관광 후 차량 동승 귀가 요금상담 1811-4294.':' 탁송. 차량 이동·회수 요금상담 1811-4294.';
 if(!description.endsWith(originalSuffix)||!/<a\b[^>]*\bhref=["']tel:18114294["']/i.test(tail))return null;
 const location=description.slice(0,-originalSuffix.length).trim();
 const title=decode(head.match(/<title\b[^>]*>([^<]+)<\/title>/i)?.[1]||'');
 const titleMatch=title.match(/^(.+?)\s+\|\s+(.+?)\s+\|\s+전국대리운전$/);
 if(!titleMatch||!titleMatch[1].endsWith(service)||location!==titleMatch[2]+' '+titleMatch[1].slice(0,-service.length))return null;
 const prefix=location+service+' '+(daeri?'대리비':'비용')+'·전화번호 1811-4294.';
 const detail=daeri?' 관광 후 차량 동승 귀가 요금상담.':' 차량 이동·회수 요금상담.';
 return [...prefix+detail].length<=MAX?prefix+detail:[...prefix].length<=MAX?prefix:null;
}

const placeContactRules=Object.freeze({
 "/daeri/activities/beach/": [
  "해수욕장·해변·바닷가 대리운전 이용·예상요금 | 전국대리운전",
  "해수욕장·해변·바닷가 대리운전 대리비·전화번호 1811-4294. 해변 상권·공영주차장 차량 위치, 성수기 귀가 상담."
 ],
 "/daeri/activities/cafe/": [
  "카페 대리운전 이용·예상요금 | 전국대리운전",
  "카페 대리운전 대리비·전화번호 1811-4294. 카페 주차 위치·귀가 목적지·출발 시각 상담."
 ],
 "/daeri/activities/camping/": [
  "캠핑장·오토캠핑장·야영장·글램핑장 대리운전 이용·예상요금 | 전국대리운전",
  "캠핑장·오토캠핑장·야영장·글램핑장 대리운전 대리비·전화번호 1811-4294. 캠핑 사이트·차량 주차장·관리실 출차 확인."
 ],
 "/daeri/activities/cycling/": [
  "자전거길 대리운전 이용·예상요금 | 전국대리운전",
  "자전거길 대리운전 대리비·전화번호 1811-4294. 인증센터·주차장·라이딩 종료 장소 상담."
 ],
 "/daeri/activities/festival/": [
  "축제 대리운전 이용·예상요금 | 전국대리운전",
  "축제 대리운전 대리비·전화번호 1811-4294. 행사장·주차장 출구·귀가 목적지 확인."
 ],
 "/daeri/activities/food/": [
  "맛집·음식점·횟집·장어집·회식 대리운전 이용·예상요금 | 전국대리운전",
  "맛집·음식점·횟집·장어집·회식 대리운전 대리비·전화번호 1811-4294. 회식 후 단체 귀가·장거리·법인카드 상담."
 ],
 "/daeri/activities/golf/": [
  "골프장 대리운전 이용·예상요금 | 전국대리운전",
  "골프장 대리운전 대리비·전화번호 1811-4294. 라운딩 종료 시각·클럽하우스 픽업 상담."
 ],
 "/daeri/activities/harbor/": [
  "항구·항만·여객선터미널 대리운전 이용·예상요금 | 전국대리운전",
  "항구·항만·여객선터미널 대리운전 대리비·전화번호 1811-4294. 입항 예정 시각·터미널·차량 주차 위치 상담."
 ],
 "/daeri/activities/hiking/": [
  "산행 대리운전 이용·예상요금 | 전국대리운전",
  "산행 대리운전 대리비·전화번호 1811-4294. 산행 출발 주차장·하산 후 차량 수령지 상담."
 ],
 "/daeri/activities/leisure/": [
  "유원지·관광지·관광명소 대리운전 이용·예상요금 | 전국대리운전",
  "유원지·관광지·관광명소 대리운전 대리비·전화번호 1811-4294. 유원지 주차장·매표소 출구·숙소 경유 상담."
 ],
 "/daeri/activities/port/": [
  "포구·어항 대리운전 이용·예상요금 | 전국대리운전",
  "포구·어항 대리운전 대리비·전화번호 1811-4294. 포구·회센터·식당 주차 위치와 귀가 목적지 상담."
 ],
 "/daeri/activities/stay/": [
  "호텔·모텔·리조트·콘도·펜션·풀빌라 대리운전 이용·예상요금 | 전국대리운전",
  "호텔·모텔·리조트·콘도·펜션·풀빌라 대리운전 대리비·전화번호 1811-4294. 숙소 출발 심야 귀가·장거리·단체 예약 상담."
 ],
 "/daeri/activities/valley/": [
  "계곡·계곡유원지 대리운전 이용·예상요금 | 전국대리운전",
  "계곡·계곡유원지 대리운전 대리비·전화번호 1811-4294. 계곡 입구·식당 주차장 차량 위치 상담."
 ],
 "/taksong/activities/beach/": [
  "해수욕장·해변·바닷가 자동차탁송 이용·예상요금 | 전국대리운전",
  "해수욕장·해변·바닷가 자동차탁송 비용·전화번호 1811-4294. 주차장 출차 시간·키 전달·차량 수령지 상담."
 ],
 "/taksong/activities/cafe/": [
  "카페 탁송 이용·예상요금 | 전국대리운전",
  "카페 탁송 비용·전화번호 1811-4294. 카페 주차 차량 인수·목적지·출발 시각 상담."
 ],
 "/taksong/activities/camping/": [
  "캠핑장·오토캠핑장·야영장·글램핑장 자동차탁송 이용·예상요금 | 전국대리운전",
  "캠핑장·오토캠핑장·야영장·글램핑장 자동차탁송 비용·전화번호 1811-4294. 캠핑 장비 적재·차량 제원·키 인계 상담."
 ],
 "/taksong/activities/cycling/": [
  "자전거길 탁송 이용·예상요금 | 전국대리운전",
  "자전거길 탁송 비용·전화번호 1811-4294. 인증센터 출발 차량 회수·도착 장소 상담."
 ],
 "/taksong/activities/festival/": [
  "축제 탁송 이용·예상요금 | 전국대리운전",
  "축제 탁송 비용·전화번호 1811-4294. 행사장 주차 차량 인수·출차 장소 확인."
 ],
 "/taksong/activities/food/": [
  "맛집·음식점·횟집·장어집·회식 자동차탁송 이용·예상요금 | 전국대리운전",
  "맛집·음식점·횟집·장어집·회식 자동차탁송 비용·전화번호 1811-4294. 발렛 출차 승인·주차 차량 회수·목적지 인계."
 ],
 "/taksong/activities/golf/": [
  "골프장 탁송 이용·예상요금 | 전국대리운전",
  "골프장 탁송 비용·전화번호 1811-4294. 골프장 주차 위치·차량 인수 시각 상담."
 ],
 "/taksong/activities/harbor/": [
  "항구·항만·여객선터미널 자동차탁송 이용·예상요금 | 전국대리운전",
  "항구·항만·여객선터미널 자동차탁송 비용·전화번호 1811-4294. 반출 가능 위치·차량 키 담당자·도착지 확인."
 ],
 "/taksong/activities/hiking/": [
  "산행 탁송 이용·예상요금 | 전국대리운전",
  "산행 탁송 비용·전화번호 1811-4294. 산행 시작 주차장·하산 지점 차량 회수 상담."
 ],
 "/taksong/activities/leisure/": [
  "유원지·관광지·관광명소 자동차탁송 이용·예상요금 | 전국대리운전",
  "유원지·관광지·관광명소 자동차탁송 비용·전화번호 1811-4294. 관광지 운영 종료 후 출차·차량 인수 확인."
 ],
 "/taksong/activities/port/": [
  "포구·어항 자동차탁송 이용·예상요금 | 전국대리운전",
  "포구·어항 자동차탁송 비용·전화번호 1811-4294. 어항 작업구역과 차량 주차장 구분·키 인계."
 ],
 "/taksong/activities/stay/": [
  "호텔·모텔·리조트·콘도·펜션·풀빌라 자동차탁송 이용·예상요금 | 전국대리운전",
  "호텔·모텔·리조트·콘도·펜션·풀빌라 자동차탁송 비용·전화번호 1811-4294. 체크아웃 후 주차 차량 회수·목적지 인계."
 ],
 "/taksong/activities/valley/": [
  "계곡·계곡유원지 자동차탁송 이용·예상요금 | 전국대리운전",
  "계곡·계곡유원지 자동차탁송 비용·전화번호 1811-4294. 산길·주차장 출차 여건·도로 통제 확인."
 ],
 "/places/병원/": [
  "병원대리운전 | 대학병원·종합병원 퇴원 귀가·차량회수 | 전국대리운전",
  "병원대리운전·병원탁송 대리비·탁송비용·전화번호 1811-4294. 진료·검진·퇴원 후 귀가, 주차 차량 회수 상담."
 ],
 "/places/캠핑장/": [
  "캠핑장·글램핑장 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전",
  "캠핑장·글램핑장 대리운전·탁송 비용·전화번호 1811-4294. 산간 진입로·주차장·기사 복귀 동선 확인."
 ],
 "/places/펜션/": [
  "펜션·풀빌라·리조트 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전",
  "펜션·풀빌라·리조트 대리운전·탁송 비용·전화번호 1811-4294. 숙소 출입구·주차 위치·야간 예약 상담."
 ],
 "/places/골프장/": [
  "골프장 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전",
  "골프장 대리운전·탁송 비용·전화번호 1811-4294. 라운딩 종료 시각·클럽하우스 픽업 위치 상담."
 ],
 "/places/관광지/": [
  "유원지·관광지·계곡 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전",
  "유원지·관광지·계곡 대리운전·탁송 비용·전화번호 1811-4294. 주차장·교통통제·차량 인수 장소 확인."
 ],
 "/business/auction/": [
  "경매장탁송 | 중고차딜러·폐차장·중고차수출업체 낙찰차 출고",
  "경매장탁송. 중고차딜러·폐차장·중고차수출업체 낙찰차 출고. 탁송비용·전화번호 1811-4294·카카오 상담. 전자세금계산서 발행."
 ],
 "/business/export-port/": [
  "중고차수출단지탁송 | 송도·경매장 출고·수출업체 반입",
  "중고차수출단지탁송·수출업체탁송. 송도·평택항 인계·다대수 출고. 탁송비용·전화번호·카카오 오픈채팅·1811-4294 상담. 전자세금계산서 발행."
 ],
 "/business/used-car/": [
  "전국 중고차매매단지탁송 | 단지 현장 인수·일반고객·딜러",
  "전국 중고차매매단지탁송. 엠파크·도이치오토월드·엠월드, 일반고객·딜러 예약. 비용·전화번호·카카오 상담 1811-4294. 전자세금계산서 발행."
 ]
});
function placeContactDescription(head,tail,description,preferredDescription){
 if(preferredDescription||!description)return null;
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(links.length!==1)return null;
 let url,path;try{url=new URL(decode(attribute(links[0],'href')));path=decodeURIComponent(url.pathname)}catch{return null}
 if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash||!Object.hasOwn(placeContactRules,path))return null;
 if(!regionalContactRegistry)regionalContactRegistry={owners:require('../data/sitemap-url-owners.json'),protected:new Set([...require('../data/seo-pages.json').pages,...require('../data/naver-priority-meta-80-20261116.json').pages].map(x=>x.path))};
 if(!Object.hasOwn(regionalContactRegistry.owners,path)||regionalContactRegistry.protected.has(path))return null;
 const [expectedTitle,reviewed]=placeContactRules[path];
 const title=decode(head.match(/<title\b[^>]*>([^<]+)<\/title>/i)?.[1]||'');
 if(title!==expectedTitle||!/<a\b[^>]*\bhref=["']tel:18114294["']/i.test(tail)||description.includes('1877-5245')||[...reviewed].length>MAX)return null;
 return reviewed;
}

function vehicleContactDescription(head,tail,description,preferredDescription){
 if(preferredDescription||!description)return null;
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(links.length!==1)return null;
 let url;try{url=new URL(decode(attribute(links[0],'href')))}catch{return null}
 const path=url.pathname,match=path.match(/^\/taksong\/type\/((?:[a-f0-9]{2})+)\/$/);
 if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash||!match)return null;
 if(!regionalContactRegistry)regionalContactRegistry={owners:require('../data/sitemap-url-owners.json'),protected:new Set([...require('../data/seo-pages.json').pages,...require('../data/naver-priority-meta-80-20261116.json').pages].map(x=>x.path))};
 if(!Object.hasOwn(regionalContactRegistry.owners,path)||regionalContactRegistry.protected.has(path))return null;
 const keyword=Buffer.from(match[1],'hex').toString('utf8');
 if(!keyword.endsWith('탁송')||Buffer.from(keyword,'utf8').toString('hex')!==match[1])return null;
 const title=decode(head.match(/<title\b[^>]*>([^<]+)<\/title>/i)?.[1]||'');
 const t=title.match(/^(.+?) \| (.+? 탁송) 예약 상담 \| 전국대리운전$/);
 if(!t||t[1]!==keyword||!description.startsWith(keyword+' 예약 상담. '+t[2]+' 관련 차량 조건과 출발지·도착지,')||!description.includes('1811-4294')||description.includes('1877-5245')||!/<a\b[^>]*\bhref=["']tel:18114294["']/i.test(tail))return null;
 // A quote is conditional; never imply insurance or dispatch is guaranteed.
 const detail=/서비스센터|오토큐|블루핸즈/.test(keyword)?'센터 입고·출고 위치와 차량 상태, 배차·보험 적용 여부 확인.':/톤|화물차|윙바디|탑차|트럭|특장차|견인차|렉카|추레라|카고|암롤|집게차|크레인/.test(keyword)?'톤급·차량 제원·출발지·도착지, 기사 배차·보험 적용 여부 확인.':'차량 조건·출발지·도착지, 기사 배차·보험 적용 여부 확인.';
 const revised=keyword+' 비용·전화번호 1811-4294. '+detail;
 return [...revised].length<=MAX?revised:null;
}

// Narrow, audit-confirmed corrections; preserve newer editorial snippets and the 80-character limit.
const auditedRegionalDescriptions = new Map([
  [
    "https://jeongukdaeri.kr/daeri/seoul/",
    [
      "서울특별시 · 도심 모임·업무 일정에서의 차량 위치 확인. 서울 시내 업무시설이나 상가에 상담 1811-4294",
      "서울대리운전 예상요금·심야·장거리 예약. 서울 시내 업무시설·상가·모임 장소의 차량 위치와 출발 시각, 귀가 목적지 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/daeri/seoul/gangbuk-gu/beon-dong/",
    [
      "서울 강북구 번동 심야대리운전. 번동햇살주차장 등 실제 주차 구역·출차 시간·기사 합류와 복귀 조건 상담 1811-4294.",
      "서울 강북구 번동 심야·새벽 대리운전. 번동햇살주차장 등 주차 구역·출차 시간·기사 합류와 복귀 조건, 예상요금 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/daeri/seoul/gangbuk-gu/ui-dong/",
    [
      "서울 강북구 우이동 출퇴근대리운전. 업무차량 주차 위치·사용 승인·희망 도착 시각과 편도 예상요금 상담 1811-4294.",
      "서울 강북구 우이동 출퇴근·업무차량 대리운전. 주차 위치·사용 승인·희망 도착 시각과 편도 예상요금, 예약 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/daeri/seoul/gangseo-gu/",
    [
      "서울특별시 강서구 · 마곡·김포공항 인근 출발지 구분. 강서구 안에서도 마곡 업무시설 상담 1811-4294",
      "서울 강서구대리운전 예상요금·심야·장거리 예약. 마곡 업무시설·김포공항 인근 출발 위치와 차량 주차장, 귀가 목적지 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/daeri/gyeonggi/gapyeong-gun/buk-myeon/",
    [
      "가평 북면 기업대리운전. 도대리·적목리 등 실제 차량 위치·업무 종료 시각·외곽 기사 접근과 정산 상담 1811-4294.",
      "가평 북면 기업대리운전 예약. 도대리·적목리 등 실제 차량 위치·업무 종료 시각·외곽 기사 접근과 결제·정산 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/daeri/gyeonggi/goyang-si/deokyang-gu/hyangdong-dong/",
    [
      "고양 덕양구 향동동 법인카드 대리운전. 실제 주차 위치·업무 종료·회사 카드 승인 및 영수증 상담 1811-4294.",
      "고양 덕양구 향동동 법인카드 대리운전 예약. 실제 주차 위치·업무 종료 시각·회사 카드 승인 및 영수증 발급 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/daeri/gyeonggi/goyang-si/ilsandong-gu/madu-dong/",
    [
      "고양 일산동구 마두동 법인대리운전. 회식 종료 시각·직원별 주차 위치·순차 배차와 결제 증빙 상담 1811-4294.",
      "고양 일산동구 마두동 법인대리운전 예약. 회식 종료 시각·직원별 차량 주차 위치·순차 배차와 결제 증빙 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/daeri/gyeonggi/yongin-si/",
    [
      "경기도 용인시 · 용인 골프장 종료 시각과 왕복 여부. 용인 지역 골프장 출발 대리운 상담 1811-4294",
      "용인대리운전 예상요금·예약. 용인 골프장 라운딩 종료 시각과 차량 위치, 편도 귀가·왕복 일일기사 및 장거리 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/gyeonggi/gapyeong-gun/buk-myeon/",
    [
      "가평 북면 렌터카탁송. 도대리·적목리 등 실제 보관지·이동 승인·반납 기한 및 외곽 기사 복귀 상담 1811-4294.",
      "가평 북면 렌터카탁송 예약. 도대리·적목리 등 실제 차량 보관지·이동 승인·반납 기한 및 외곽 기사 복귀 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/gyeonggi/goyang-si/",
    [
      "경기도 고양시 · 일산·덕양권 차량 회수 및 골프장 이동. 고양시에서 차량을 맡기거나 회 상담 1811-4294",
      "고양 자동차탁송 비용·예약. 일산·덕양권 차량 회수와 골프장 차량 이동, 출발지·도착지별 인수 및 예상요금 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/gyeonggi/goyang-si/deokyang-gu/hyangdong-dong/",
    [
      "고양 덕양구 향동동 렌터카탁송. 실제 보관지·계약상 반납 장소·업체 승인·검수 가능 시간 상담 1811-4294.",
      "고양 덕양구 향동동 렌터카탁송 예약. 실제 차량 보관지·계약상 반납 장소·업체 승인·반납 검수 가능 시간 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/gyeonggi/goyang-si/ilsandong-gu/madu-dong/",
    [
      "고양 일산동구 마두동 중고차탁송. 매도인 차량 보관 주소·차키 전달 승인·매수인 수령 시간 상담 1811-4294.",
      "고양 일산동구 마두동 중고차탁송 예약. 매도인 차량 보관 주소·차키 전달 승인·매수인 차량 수령 시간 상담 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/gyeonggi/suwon-si/",
    [
      "수원탁송 비용·전화번호 1811-4294. 영통·권선 차량 인수, 수원→용인 실제 운행기록과 출발·도착 예상요금 조회.",
      "수원 자동차탁송 비용·전화번호 1811-4294. 영통·권선 차량 인수, 수원→용인 실제 운행기록과 출발·도착 예상요금 조회."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/seoul/",
    [
      "서울탁송 비용·전화번호 1811-4294. 수입차 서비스센터·중고차 차량 인계, 오산→서울 실제 운행기록과 예상요금 조회.",
      "서울 자동차탁송 비용·전화번호 1811-4294. 수입차 서비스센터 입출고·중고차 인계, 오산→서울 실제 운행기록과 예상요금 조회."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/seoul/gangbuk-gu/beon-dong/",
    [
      "서울 강북구 번동 법인차량탁송. 부서별 반출 승인·차량 보관지·차키 담당자와 반복 이동 일정 상담 1811-4294.",
      "서울 강북구 번동 법인차량탁송·정기 회송 상담. 부서별 반출 승인·차량 보관지·차키 담당자와 반복 이동 일정 확인 1811-4294."
    ]
  ],
  [
    "https://jeongukdaeri.kr/taksong/seoul/gangdong-gu/amsa-dong/",
    [
      "서울 강동구 암사동 렌터카탁송. 계약상 반납 주소·업체 이동 승인·검수 담당자 및 반납 시한 상담 1811-4294.",
      "서울 강동구 암사동 렌터카탁송·반납 예약. 계약상 반납 주소·업체 이동 승인·검수 담당자 및 반납 시한 상담 1811-4294."
    ]
  ]
]);
function auditedRegionalDescription(head,short){
 const canonical=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(canonical.length!==1)return null;
 const rule=auditedRegionalDescriptions.get(decode(attribute(canonical[0],'href')));
 return rule&&short===rule[0]&&[...rule[1]].length<=MAX?rule[1]:null;
}

function normalizeSeoHead(html,{xRobotsTag='',preferredDescription='',allowVerifiedRoute=false,includeExcludedWebPage=false,includeUnverifiedRouteWebPage=false}={}){
 if(typeof html!=='string')return html;
 const close=html.search(/<\/head\s*>/i);if(close<0)return html;
 let head=html.slice(0,close),tail=html.slice(close);
 const metas=[...head.matchAll(/<meta\b[^>]*>/gi)].map(x=>x[0]);
 const descriptions=metas.filter(x=>attribute(x,'name').toLowerCase()==='description');
 const ogs=metas.filter(x=>attribute(x,'property').toLowerCase()==='og:description');
 const original=decode(attribute(descriptions[0]||'','content')),og=decode(attribute(ogs[0]||'','content'));
 const over=[...original].length>MAX,ogOver=[...og].length>MAX;
 let short=over?briefDescription(preferredDescription||original):original;
 if(over||ogOver)head=head.replace(/<meta\b[^>]*>/gi,tag=>{
  if(over&&attribute(tag,'name').toLowerCase()==='description')return withContent(tag,short);
  if((over||ogOver)&&attribute(tag,'property').toLowerCase()==='og:description')return withContent(tag,short||briefDescription(og));
  return tag;
 });
 const excluded=/\bnoindex\b/i.test(String(xRobotsTag))||[...head.matchAll(/<meta\b[^>]*>/gi)].some(m=>
  ['robots','yeti'].includes(attribute(m[0],'name').toLowerCase())&&/\bnoindex\b/i.test(attribute(m[0],'content')));
 // The visible contact marker is already on every ordinary regional service page.
 if(!excluded){
  const contact=auditedRegionalDescription(head,short)||regionalContactDescription(head,tail,original,preferredDescription)||coastalContactDescription(head,tail,original,preferredDescription)||placeContactDescription(head,tail,original,preferredDescription)||vehicleContactDescription(head,tail,original,preferredDescription);
  if(contact){short=contact;head=head.replace(/<meta\b[^>]*>/gi,tag=>attribute(tag,'name').toLowerCase()==='description'||attribute(tag,'property').toLowerCase()==='og:description'?withContent(tag,short):tag);}
 }
 const pageTypes=new Set(['WebPage','CollectionPage','Article','BlogPosting','ItemPage','ProfilePage','FAQPage']);
 let hasPageSchema=false;
 function visit(node){if(Array.isArray(node)){node.forEach(visit);return}if(!node||typeof node!=='object')return;
  if([node['@type']].flat().some(t=>pageTypes.has(t)))hasPageSchema=true;
  if(node['@graph'])visit(node['@graph']);
 }
 for(const script of (head+tail).matchAll(/<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi)){
  try{visit(JSON.parse(script[1]))}catch{ /* preserve malformed source for audit */ }
 }
 // The opted-in WebPage annotation is descriptive only. It never changes robots,
 // canonical, sitemap inclusion, or whether a route has a verified ride.
 if((!excluded||includeExcludedWebPage)&&!hasPageSchema){
  const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical'));
  const address=links.length===1?decode(attribute(links[0],'href')):'';
  const title=decode((head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||'').trim();
  try{const url=new URL(address);
   if(url.protocol==='https:'&&url.hostname==='jeongukdaeri.kr'&&!url.search&&!url.hash&&title
     && (!/^\/routes\/(?:daeri|taksong)\/[^/]+\/[^/]+\/$/.test(url.pathname) || allowVerifiedRoute || includeUnverifiedRouteWebPage)){
    // Never promote unverified route combinations; allow only actual completed-ride paths.
    // Keep combinatorial route pairs out of blanket schema promotion.
    const schema={'@context':'https://schema.org','@type':'WebPage','@id':url.href+'#webpage',url:url.href,name:title,description:briefDescription(original||og||title),isPartOf:{'@id':'https://jeongukdaeri.kr/#website'}};
    head+='<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>';
   }
  }catch{ /* invalid or noncanonical page: no synthetic schema */ }
 }
 // Keep the existing source-backed WebPage JSON-LD consistent with the final
 // visible meta description, without touching Service, BreadcrumbList or the
 // page body. This is required after shortening a long regional snippet.
 const result=synchronizeWebPageDescription(head+tail,short);
 // Link existing canonical WebPage nodes to the one Korean root WebSite.
 // Preserve explicit relationships, off-site nodes, noindex and all visible text.
 if(excluded)return result;
 const canonicalLinks=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(tag=>attribute(tag,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 if(canonicalLinks.length!==1)return result;
 const address=decode(attribute(canonicalLinks[0],'href'));
 try{
  const url=new URL(address);
  if(url.origin!=='https://jeongukdaeri.kr'||url.search||url.hash)return result;
  return connectCanonicalWebSite(result,url.href);
 }catch{return result;}
}
function connectCanonicalWebSite(html,canonical){
 return html.replace(/(<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>)([\s\S]*?)(<\/script>)/gi,(whole,open,source,close)=>{
  try{
   const parsed=JSON.parse(source);let changed=false;
   const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node!=='object')return;
    const types=[node['@type']].flat();
    const matches=node.url===canonical||(!node.url&&(node['@id']===canonical||node['@id']===canonical+'#webpage'));
    if(types.includes('WebPage')&&matches&&!Object.prototype.hasOwnProperty.call(node,'isPartOf')){
     node.isPartOf={'@id':'https://jeongukdaeri.kr/#website'};changed=true;
    }
    if(node['@graph'])visit(node['@graph']);
   };
   visit(parsed);
   return changed?open+JSON.stringify(parsed).replace(/</g,'\\u003c')+close:whole;
  }catch{return whole;}
 });
}
function synchronizeWebPageDescription(html,description){
 if(!description)return html;
 return html.replace(/(<script\b(?=[^>]*\btype\s*=\s*["']application\/ld\+json["'])[^>]*>)([\s\S]*?)(<\/script>)/gi,
 (whole,open,source,close)=>{
  try{
   const parsed=JSON.parse(source);let changed=false;
   const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node!=='object')return;
    if([node['@type']].flat().includes('WebPage') && Object.prototype.hasOwnProperty.call(node,'description') && node.description!==description){
     node.description=description;changed=true;
    }
    if(node['@graph'])visit(node['@graph']);
   };
   visit(parsed);
   return changed?open+JSON.stringify(parsed).replace(/</g,'\\u003c')+close:whole;
  }catch{ return whole; }
 });
}

// Final reviewed snippet is applied only to the exact canonical document.
// Neither aliases, robots directives, nor the visible page body are rewritten.
function applyReviewedSearchSnippet(html,rule){
 if(typeof html!=='string'||!rule?.path||!rule.title||!rule.description||[...rule.description].length>MAX)return html;
 const close=html.search(/<\/head\s*>/i);if(close<0)return html;
 let head=html.slice(0,close),tail=html.slice(close);
 const links=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(tag=>attribute(tag,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 const canonical='https://jeongukdaeri.kr'+rule.path;
 if(links.length!==1||decode(attribute(links[0],'href'))!==canonical)return html;
 const title='<title>'+encode(rule.title)+'</title>';
 let titleSeen=false;
 head=head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,()=>{if(titleSeen)return '';titleSeen=true;return title;});
 if(!titleSeen)head+=title;
 const fields=[
  ['name','description',rule.description],
  ['property','og:title',rule.title],
  ['property','og:description',rule.description]
 ];
 for(const [attr,key,value] of fields){
  let seen=false;const tag='<meta '+attr+'="'+key+'" content="'+encode(value)+'">';
  head=head.replace(/<meta\b[^>]*>/gi,original=>{
   if(attribute(original,attr).toLowerCase()!==key)return original;
   if(seen)return '';seen=true;return tag;
  });
  if(!seen)head+=tag;
 }
 const result=head+tail;
 return result.replace(/(<script\b(?=[^>]*\btype=["']application\/ld\+json["'])[^>]*>)([\s\S]*?)(<\/script>)/gi,(whole,open,source,end)=>{
  try{const doc=JSON.parse(source);let changed=false;
   const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node!=='object')return;
    const own=node.url===canonical||(!node.url&&(node['@id']===canonical||node['@id']===canonical+'#webpage'));
    if(own&&[node['@type']].flat().includes('WebPage')&&(node.name!==rule.title||node.description!==rule.description)){
     node.name=rule.title;node.description=rule.description;changed=true;
    }
    if(node['@graph'])visit(node['@graph']);
   };visit(doc);
   return changed?open+JSON.stringify(doc).replace(/</g,'\\u003c')+end:whole;
  }catch{return whole;}
 });
}
module.exports={normalizeSeoHead,briefDescription,MAX,applyReviewedSearchSnippet};
