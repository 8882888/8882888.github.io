'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalizeSeoHead,briefDescription,MAX}=require('../lib/seo-head-guard.cjs');
const prefix='서울특별시 강남구 역삼동 자동차탁송';
const long=prefix+' 출발과 도착 정확한 인수 위치 확인, 예상요금, 기사 복귀 동선과 시간대, 예약일자, 서비스센터 출고 담당자 안내를 상세하게 제공합니다. 요금과 배차는 상담 후 결정됩니다.';
const html=(robots='index,follow',ld='',description=long,path='/taksong/seoul/gangnam-gu/yeoksam-dong/')=>'<html><head><title>역삼동탁송 | 스마트24</title><link rel="canonical" href="https://jeongukdaeri.kr'+path+'"><meta name="robots" content="'+robots+'"><meta name="description" content="'+description+'"><meta property="og:description" content="'+description+'">'+ld+'</head><body><p>본문은 변경 금지</p></body></html>';
const meta=(html,k)=>html.match(new RegExp('<meta[^>]*'+k+'[^>]*>','i'))?.[0]||'';
test('80 chars, OG parity, canonical and visible body remain',()=>{
 const result=normalizeSeoHead(html()),m=meta(result,'name="description"'),o=meta(result,'property="og:description"');
 const content=x=>x.match(/content="([^"]*)"/)?.[1]||'';
 assert.ok([...content(m)].length<=MAX);assert.equal(content(m),content(o));assert.match(m,/역삼동 자동차탁송/);
 assert.match(result,/canonical" href="https:\/\/jeongukdaeri.kr\/taksong\/seoul\/gangnam-gu\/yeoksam-dong\//);
 assert.match(result,/본문은 변경 금지/);
});
test('WebPage schema added only for indexable pages and without duplicates',()=>{
 const first=normalizeSeoHead(html()),second=normalizeSeoHead(first);
 assert.equal((first.match(/"@type":"WebPage"/g)||[]).length,1);
 assert.equal((second.match(/"@type":"WebPage"/g)||[]).length,1);
 assert.match(first,/"@id":"https:\/\/jeongukdaeri.kr\/taksong\/seoul\/gangnam-gu\/yeoksam-dong\/#webpage"/);
});
test('intentional noindex remains and receives no page schema',()=>{
 const value=normalizeSeoHead(html('noindex,follow','','','/routes/daeri/area-1/'));
 assert.match(value,/noindex,follow/);assert.doesNotMatch(value,/"@type":"WebPage"/);
 assert.doesNotMatch(normalizeSeoHead(html(),{xRobotsTag:'noindex'}),/"@type":"WebPage"/);
});
test('existing WebPage stays, ImageObject gets companion only if indexable',()=>{
 const page='<script type="application/ld+json">{"@type":"WebPage"}</script>';
 const picture='<script type="application/ld+json">{"@type":"ImageObject"}</script>';
 assert.equal(normalizeSeoHead(html('index,follow',page,'짧은 메타 설명')),html('index,follow',page,'짧은 메타 설명'));
 assert.equal((normalizeSeoHead(html('index,follow',picture)).match(/"@type":"WebPage"/g)||[]).length,1);
 assert.doesNotMatch(normalizeSeoHead(html('noindex,follow',picture)),/"@type":"WebPage"/);
});
test('safe Unicode and HTML entity counting',()=>{
 assert.ok([...briefDescription(('경기도 성남시 분당구 자동차탁송 예약 ').repeat(10)+'&amp;')].length<=80);
});

test('important regional hotline survives shortening without breaking 80 chars',()=>{
 const value='강원특별자치도 대리운전과 장거리대리운전, 외곽 골프장 이동은 출발지 주소, 기사 복귀, 운행 일정과 요금조건, 인수 위치를 확인합니다. 전화 1811-4294';
 const text=briefDescription(value);
 assert.ok([...text].length<=80);assert.match(text,/강원특별자치도/);assert.match(text,/1811-4294/);
});

test('source-reviewed priority topic and 16-char locality context survive shortening',()=>{
 const topic='신서혁신도시 공공기관·동대구역 자동차탁송·입출고 상담';
 const detail='대구 동구 신서혁신도시 공공';
 const preferred='대구광역시 동구 · '+topic+'. '+detail+' 상담 1811-4294';
 const result=normalizeSeoHead(html('index,follow','',long),{preferredDescription:preferred});
 const tag=meta(result,'name="description"'),og=meta(result,'property="og:description"');
 assert.ok([...preferred].length<=80);assert.match(tag,/신서혁신도시 공공기관/);
 assert.match(tag,/대구 동구 신서혁신도시 공공/);
 assert.match(tag,/1811-4294/);
 assert.equal(tag.match(/content="([^"]*)"/)?.[1],og.match(/content="([^"]*)"/)?.[1]);
});

test('845-million possible route pairs are never bulk-promoted with generic schema',()=>{
 const value=normalizeSeoHead(html('index,follow','',long,'/routes/taksong/area-1/area-2/'));
 assert.doesNotMatch(value,/"@type":"WebPage"/);
 assert.match(value,/index,follow/);
});

test('existing verified WebPage JSON-LD description equals final 80-char meta',()=>{
 const sourceDesc='대구광역시 동구탁송 · 신서혁신도시 공공기관·동대구역 자동차탁송·입출고 상담. 대구 동구 신서혁신도시 공공시설에서 탁송 차량의 실제 주차 위치와 인계 시간을 확인합니다. 문의 1811-4294';
 const pageSchema={ '@context':'https://schema.org','@graph':[
  {'@type':'WebPage',name:'신서혁신도시 탁송',url:'https://jeongukdaeri.kr/taksong/daegu/dong-gu/',description:sourceDesc},
  {'@type':'Service',name:'자동차탁송',description:'기존 서비스 설명 유지'}
 ]};
 const ld='<script type="application/ld+json">'+JSON.stringify(pageSchema)+'</script>';
 const preferred='대구광역시 동구 · 신서혁신도시 공공기관·동대구역 자동차탁송·입출고 상담. 대구 동구 신서혁신도시 공공 상담 1811-4294';
 const page=html('index,follow',ld,sourceDesc,'/taksong/daegu/dong-gu/');
 const out=normalizeSeoHead(page,{preferredDescription:preferred});
 const finalDesc=meta(out,'name="description"').match(/content="([^"]*)"/)[1];
 const graph=JSON.parse(out.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
 assert.ok([...finalDesc].length<=80);
 assert.equal(graph[0].description,finalDesc);
 assert.equal(graph[1].description,'기존 서비스 설명 유지');
 assert.equal(normalizeSeoHead(out,{preferredDescription:preferred}),out);
});
test('unrelated BreadcrumbList and Service JSON-LD remain unmodified',()=>{
 const ld='<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'Service',description:'unchanged original service'})+'</script>';
 const out=normalizeSeoHead(html('noindex,follow',ld,long));
 assert.match(out,/unchanged original service/);
 assert.match(out,/noindex,follow/);
});

test('only verified route-pair paths can receive a factual WebPage JSON-LD',()=>{
 const path='/routes/taksong/area-1175/area-2468/';
 const unverified=normalizeSeoHead(html('index,follow','',long,path));
 assert.doesNotMatch(unverified,/"@type":"WebPage"/);
 const verified=normalizeSeoHead(html('index,follow','',long,path),{allowVerifiedRoute:true});
 assert.equal((verified.match(/"@type":"WebPage"/g)||[]).length,1);
 assert.match(verified,/"url":"https:\/\/jeongukdaeri.kr\/routes\/taksong\/area-1175\/area-2468\/"/);
 assert.equal(normalizeSeoHead(verified,{allowVerifiedRoute:true}),verified);
});
test('even a verified route must respect noindex and never override robots',()=>{
 const out=normalizeSeoHead(html('noindex,follow','',long,'/routes/daeri/area-1/area-2/'),{allowVerifiedRoute:true});
 assert.match(out,/noindex,follow/); assert.doesNotMatch(out,/"@type":"WebPage"/);
});
test('airport and other arbitrary route combinations are excluded without exact evidence',()=>{
 const result=normalizeSeoHead(html('index,follow','',long,'/routes/taksong/airport-gimhae/area-2/'));
 assert.doesNotMatch(result,/"@type":"WebPage"/);
});

test('opted-in bulk WebPage JSON-LD annotates intentional noindex without removing it',()=>{
 const original=html('noindex,follow','',long,'/routes/daeri/area-1/');
 const once=normalizeSeoHead(original,{includeExcludedWebPage:true,includeUnverifiedRouteWebPage:true});
 assert.match(once,/name="robots" content="noindex,follow"/);
 assert.equal((once.match(/"@type":"WebPage"/g)||[]).length,1);
 const schema=JSON.parse(once.split('<script type="application/ld+json">')[1].split('</script>')[0]);
 assert.equal(schema.url,'https://jeongukdaeri.kr/routes/daeri/area-1/');
 assert.ok([...schema.description].length<=80);
 assert.equal(normalizeSeoHead(once,{includeExcludedWebPage:true,includeUnverifiedRouteWebPage:true}),once);
});
test('opted-in bulk schema describes unverified route WITHOUT fabricating a Service or Review',()=>{
 const pathname='/routes/taksong/area-1/area-2/';
 const once=normalizeSeoHead(html('index,follow','',long,pathname),{includeExcludedWebPage:true,includeUnverifiedRouteWebPage:true});
 const schema=JSON.parse(once.split('<script type="application/ld+json">')[1].split('</script>')[0]);
 assert.equal(schema['@type'],'WebPage');
 assert.equal(schema.url,'https://jeongukdaeri.kr'+pathname);
 assert.equal(schema['@id'],schema.url+'#webpage');
 assert.equal(once.match(/"@type":"WebPage"/g)?.length,1);
 assert.doesNotMatch(once,/"@type":"(?:Service|Review|AggregateRating)"/);
});
test('existing Article or CollectionPage is not duplicated in bulk schema mode',()=>{
 for(const type of ['Article','CollectionPage']){
  const existing='<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':type,name:'Original'})+'</script>';
  const result=normalizeSeoHead(html('noindex,follow',existing,long),{includeExcludedWebPage:true,includeUnverifiedRouteWebPage:true});
  assert.equal(result.split('<script type="application/ld+json">').length-1,1);
  assert.doesNotMatch(result,/"@type":"WebPage"/);
 }
});
test('opted-in bulk schema preserves noindex from an HTTP header',()=>{
 const result=normalizeSeoHead(html('index,follow','',long),{xRobotsTag:'noindex,follow',includeExcludedWebPage:true,includeUnverifiedRouteWebPage:true});
 assert.equal((result.match(/"@type":"WebPage"/g)||[]).length,1);
});

test('canonical regional WebPage joins existing Korean root WebSite without duplicate identity',()=>{
 const canonical='https://jeongukdaeri.kr/taksong/seoul/gangnam-gu/yeoksam-dong/';
 const graph={'@context':'https://schema.org','@graph':[
  {'@type':'WebPage','@id':canonical,url:canonical,name:'역삼동탁송'},
  {'@type':'ImageObject',url:canonical+'card.png'},
  {'@type':'WebPage',url:'https://other.example/page/'},
  {'@type':'Service',name:'자동차탁송'}]};
 const ld='<script type="application/ld+json">'+JSON.stringify(graph)+'</script>';
 const original=html('index,follow',ld,'짧은 설명');
 const out=normalizeSeoHead(original);
 const nodes=JSON.parse(out.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
 assert.deepEqual(nodes[0].isPartOf,{'@id':'https://jeongukdaeri.kr/#website'});
 assert.deepEqual(nodes.slice(1),graph['@graph'].slice(1));
 assert.equal(normalizeSeoHead(out),out);
 assert.equal(normalizeSeoHead(html('noindex,follow',ld,'짧은 설명')),html('noindex,follow',ld,'짧은 설명'));
 assert.equal(normalizeSeoHead(original,{xRobotsTag:'noindex'}),original);
 assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
 graph['@graph'][0].isPartOf={'@id':'https://jeongukdaeri.kr/#existing'};
 const existing=html('index,follow','<script type="application/ld+json">'+JSON.stringify(graph)+'</script>','짧은 설명');
 assert.equal(normalizeSeoHead(existing),existing);
});

test('nationwide owned regional pages get contact intent while original titles and body stay intact',()=>{
 const make=(path,keyword,phone='1811-4294',robots='index,follow')=>html(robots,'',keyword+' 현장 차량 인수·인계와 출발·도착 주소 확인. 상담 '+phone,path).replace('</body>','<p id="regional-contact-price-20261230"><strong>'+keyword+' 전화번호</strong> <a href="tel:'+phone.replaceAll('-','')+'">'+phone+'</a></p></body>');
 for(const [kind,keyword,fee] of [['taksong','역삼동탁송','비용'],['daeri','역삼동대리운전','대리비']]){
  const path='/'+kind+'/seoul/gangnam-gu/yeoksam-dong/',original=make(path,keyword);
  const out=normalizeSeoHead(original),m=meta(out,'name="description"');
  assert.ok(m.includes(keyword+' '+fee+'·전화번호 1811-4294'));
  assert.ok(m.includes('현장 차량 인수'));
  assert.ok([...m.match(/content="([^"]*)"/)[1]].length<=MAX);
  assert.equal(out.match(/<title>.*?<\/title>/)[0],original.match(/<title>.*?<\/title>/)[0]);
  assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
  assert.equal(normalizeSeoHead(out),out);
 }
 for(const [path,keyword,robots] of [
  ['/taksong/gyeongnam/changwon-si/','창원탁송','index,follow'],
  ['/taksong/seoul/unknown-fake-region/','미확인지역탁송','index,follow'],
  ['/taksong/seoul/gangnam-gu/yeoksam-dong/','역삼동탁송','noindex,follow']
 ])assert.doesNotMatch(meta(normalizeSeoHead(make(path,keyword,'1811-4294',robots)),'name="description"'),/비용·전화번호/);
 const priority=make('/taksong/seoul/gangnam-gu/yeoksam-dong/','역삼동탁송');
 assert.doesNotMatch(meta(normalizeSeoHead(priority,{preferredDescription:'지역 검수 설명'}),'name="description"'),/비용·전화번호/);
});

test('owned coastal destinations gain fee and explicit phone intent without changing title or body',()=>{
 for(const [kind,service,context,fee] of [['daeri','대리운전','관광 후 차량 동승 귀가','대리비'],['taksong','탁송','차량 이동·회수','비용']]){
  const path='/'+kind+'/coast/00620f562c3b64ed2a03/';
  const make=(p=path,robots='index,follow',phone='18114294')=>html(robots,'','강원특별자치도 고성군 공현진2리해수욕장 '+service+'. '+context+' 요금상담 1811-4294.',p).replace('역삼동탁송 | 스마트24','공현진2리해수욕장'+service+' | 강원특별자치도 고성군 | 전국대리운전').replace('</body>','<a href="tel:'+phone+'">상담</a></body>');
  const original=make(),out=normalizeSeoHead(original);
  assert.ok(meta(out,'name="description"').includes('공현진2리해수욕장'+service+' '+fee+'·전화번호 1811-4294.'));
  assert.ok(meta(out,'property="og:description"').includes(fee+'·전화번호'));
  assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
  assert.equal(normalizeSeoHead(out),out);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'noindex,follow')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'index,follow','18775245')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make('/'+kind+'/coast/00000000000000000000/')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make(),{preferredDescription:'검수된 설명'}),'name="description"'),/·전화번호/);
 }
});

test('all 34 audited place and purpose hubs receive reviewed contact snippets on exact owned URLs only',()=>{
 const cases={"/daeri/activities/beach/":["해수욕장·해변·바닷가 대리운전 이용·예상요금 | 전국대리운전","해수욕장·해변·바닷가 대리운전 대리비·전화번호 1811-4294. 해변 상권·공영주차장 차량 위치, 성수기 귀가 상담."],"/daeri/activities/cafe/":["카페 대리운전 이용·예상요금 | 전국대리운전","카페 대리운전 대리비·전화번호 1811-4294. 카페 주차 위치·귀가 목적지·출발 시각 상담."],"/daeri/activities/camping/":["캠핑장·오토캠핑장·야영장·글램핑장 대리운전 이용·예상요금 | 전국대리운전","캠핑장·오토캠핑장·야영장·글램핑장 대리운전 대리비·전화번호 1811-4294. 캠핑 사이트·차량 주차장·관리실 출차 확인."],"/daeri/activities/cycling/":["자전거길 대리운전 이용·예상요금 | 전국대리운전","자전거길 대리운전 대리비·전화번호 1811-4294. 인증센터·주차장·라이딩 종료 장소 상담."],"/daeri/activities/festival/":["축제 대리운전 이용·예상요금 | 전국대리운전","축제 대리운전 대리비·전화번호 1811-4294. 행사장·주차장 출구·귀가 목적지 확인."],"/daeri/activities/food/":["맛집·음식점·횟집·장어집·회식 대리운전 이용·예상요금 | 전국대리운전","맛집·음식점·횟집·장어집·회식 대리운전 대리비·전화번호 1811-4294. 회식 후 단체 귀가·장거리·법인카드 상담."],"/daeri/activities/golf/":["골프장 대리운전 이용·예상요금 | 전국대리운전","골프장 대리운전 대리비·전화번호 1811-4294. 라운딩 종료 시각·클럽하우스 픽업 상담."],"/daeri/activities/harbor/":["항구·항만·여객선터미널 대리운전 이용·예상요금 | 전국대리운전","항구·항만·여객선터미널 대리운전 대리비·전화번호 1811-4294. 입항 예정 시각·터미널·차량 주차 위치 상담."],"/daeri/activities/hiking/":["산행 대리운전 이용·예상요금 | 전국대리운전","산행 대리운전 대리비·전화번호 1811-4294. 산행 출발 주차장·하산 후 차량 수령지 상담."],"/daeri/activities/leisure/":["유원지·관광지·관광명소 대리운전 이용·예상요금 | 전국대리운전","유원지·관광지·관광명소 대리운전 대리비·전화번호 1811-4294. 유원지 주차장·매표소 출구·숙소 경유 상담."],"/daeri/activities/port/":["포구·어항 대리운전 이용·예상요금 | 전국대리운전","포구·어항 대리운전 대리비·전화번호 1811-4294. 포구·회센터·식당 주차 위치와 귀가 목적지 상담."],"/daeri/activities/stay/":["호텔·모텔·리조트·콘도·펜션·풀빌라 대리운전 이용·예상요금 | 전국대리운전","호텔·모텔·리조트·콘도·펜션·풀빌라 대리운전 대리비·전화번호 1811-4294. 숙소 출발 심야 귀가·장거리·단체 예약 상담."],"/daeri/activities/valley/":["계곡·계곡유원지 대리운전 이용·예상요금 | 전국대리운전","계곡·계곡유원지 대리운전 대리비·전화번호 1811-4294. 계곡 입구·식당 주차장 차량 위치 상담."],"/taksong/activities/beach/":["해수욕장·해변·바닷가 자동차탁송 이용·예상요금 | 전국대리운전","해수욕장·해변·바닷가 자동차탁송 비용·전화번호 1811-4294. 주차장 출차 시간·키 전달·차량 수령지 상담."],"/taksong/activities/cafe/":["카페 탁송 이용·예상요금 | 전국대리운전","카페 탁송 비용·전화번호 1811-4294. 카페 주차 차량 인수·목적지·출발 시각 상담."],"/taksong/activities/camping/":["캠핑장·오토캠핑장·야영장·글램핑장 자동차탁송 이용·예상요금 | 전국대리운전","캠핑장·오토캠핑장·야영장·글램핑장 자동차탁송 비용·전화번호 1811-4294. 캠핑 장비 적재·차량 제원·키 인계 상담."],"/taksong/activities/cycling/":["자전거길 탁송 이용·예상요금 | 전국대리운전","자전거길 탁송 비용·전화번호 1811-4294. 인증센터 출발 차량 회수·도착 장소 상담."],"/taksong/activities/festival/":["축제 탁송 이용·예상요금 | 전국대리운전","축제 탁송 비용·전화번호 1811-4294. 행사장 주차 차량 인수·출차 장소 확인."],"/taksong/activities/food/":["맛집·음식점·횟집·장어집·회식 자동차탁송 이용·예상요금 | 전국대리운전","맛집·음식점·횟집·장어집·회식 자동차탁송 비용·전화번호 1811-4294. 발렛 출차 승인·주차 차량 회수·목적지 인계."],"/taksong/activities/golf/":["골프장 탁송 이용·예상요금 | 전국대리운전","골프장 탁송 비용·전화번호 1811-4294. 골프장 주차 위치·차량 인수 시각 상담."],"/taksong/activities/harbor/":["항구·항만·여객선터미널 자동차탁송 이용·예상요금 | 전국대리운전","항구·항만·여객선터미널 자동차탁송 비용·전화번호 1811-4294. 반출 가능 위치·차량 키 담당자·도착지 확인."],"/taksong/activities/hiking/":["산행 탁송 이용·예상요금 | 전국대리운전","산행 탁송 비용·전화번호 1811-4294. 산행 시작 주차장·하산 지점 차량 회수 상담."],"/taksong/activities/leisure/":["유원지·관광지·관광명소 자동차탁송 이용·예상요금 | 전국대리운전","유원지·관광지·관광명소 자동차탁송 비용·전화번호 1811-4294. 관광지 운영 종료 후 출차·차량 인수 확인."],"/taksong/activities/port/":["포구·어항 자동차탁송 이용·예상요금 | 전국대리운전","포구·어항 자동차탁송 비용·전화번호 1811-4294. 어항 작업구역과 차량 주차장 구분·키 인계."],"/taksong/activities/stay/":["호텔·모텔·리조트·콘도·펜션·풀빌라 자동차탁송 이용·예상요금 | 전국대리운전","호텔·모텔·리조트·콘도·펜션·풀빌라 자동차탁송 비용·전화번호 1811-4294. 체크아웃 후 주차 차량 회수·목적지 인계."],"/taksong/activities/valley/":["계곡·계곡유원지 자동차탁송 이용·예상요금 | 전국대리운전","계곡·계곡유원지 자동차탁송 비용·전화번호 1811-4294. 산길·주차장 출차 여건·도로 통제 확인."],"/places/병원/":["병원대리운전 | 대학병원·종합병원 퇴원 귀가·차량회수 | 전국대리운전","병원대리운전·병원탁송 대리비·탁송비용·전화번호 1811-4294. 진료·검진·퇴원 후 귀가, 주차 차량 회수 상담."],"/places/캠핑장/":["캠핑장·글램핑장 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전","캠핑장·글램핑장 대리운전·탁송 비용·전화번호 1811-4294. 산간 진입로·주차장·기사 복귀 동선 확인."],"/places/펜션/":["펜션·풀빌라·리조트 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전","펜션·풀빌라·리조트 대리운전·탁송 비용·전화번호 1811-4294. 숙소 출입구·주차 위치·야간 예약 상담."],"/places/골프장/":["골프장 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전","골프장 대리운전·탁송 비용·전화번호 1811-4294. 라운딩 종료 시각·클럽하우스 픽업 위치 상담."],"/places/관광지/":["유원지·관광지·계곡 대리운전·탁송 | 장소별 예약 상담 | 전국대리운전","유원지·관광지·계곡 대리운전·탁송 비용·전화번호 1811-4294. 주차장·교통통제·차량 인수 장소 확인."],"/business/auction/":["경매장탁송 | 중고차딜러·폐차장·중고차수출업체 낙찰차 출고","경매장탁송. 중고차딜러·폐차장·중고차수출업체 낙찰차 출고. 탁송비용·전화번호 1811-4294·카카오 상담. 전자세금계산서 발행."],"/business/export-port/":["중고차수출단지탁송 | 송도·경매장 출고·수출업체 반입","중고차수출단지탁송·수출업체탁송. 송도·평택항 인계·다대수 출고. 탁송비용·전화번호·카카오 오픈채팅·1811-4294 상담. 전자세금계산서 발행."],"/business/used-car/":["전국 중고차매매단지탁송 | 단지 현장 인수·일반고객·딜러","전국 중고차매매단지탁송. 엠파크·도이치오토월드·엠월드, 일반고객·딜러 예약. 비용·전화번호·카카오 상담 1811-4294. 전자세금계산서 발행."]};
 for(const [path,[title,description]] of Object.entries(cases)){
  const make=(p=path,robots='index,follow',phone='18114294',actualTitle=title)=>html(robots,'','기존 장소별 차량 인수 상담 1811-4294.',p).replace('역삼동탁송 | 스마트24',actualTitle).replace('</body>','<a href="tel:'+phone+'">상담</a></body>');
  const original=make(),out=normalizeSeoHead(original);
  assert.ok(meta(out,'name="description"').includes(description),path);
  assert.ok(meta(out,'property="og:description"').includes(description),path);
  assert.ok([...description].length<=MAX,path);
  assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
  assert.equal(normalizeSeoHead(out),out,path);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'noindex,follow')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'index,follow','18775245')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'index,follow','18114294','다른 제목')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path),{preferredDescription:'검수된 설명'}),'name="description"'),/·전화번호/);
 }
});

test('vehicle-type owned paths preserve visible content, insurance checks, and canonical metadata',()=>{
 const owners=require('../data/sitemap-url-owners.json');
 const paths=Object.keys(owners).filter(p=>/^\/taksong\/type\/[a-f0-9]+\/$/.test(p));
 assert.ok(paths.length>=93);
 const live=[{"path":"/taksong/type/31ed86a4ed8381ec86a1/","title":"1톤탁송 | 차량 톤급별 탁송 예약 상담 | 전국대리운전","desc":"1톤탁송 예약 상담. 차량 톤급별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/3235ed86a4ed8381ec86a1/","title":"25톤탁송 | 차량 톤급별 탁송 예약 상담 | 전국대리운전","desc":"25톤탁송 예약 상담. 차량 톤급별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/35ed86a4ec9c99ebb094eb9494ed8381ec86a1/","title":"5톤윙바디탁송 | 윙바디 톤급별 탁송 예약 상담 | 전국대리운전","desc":"5톤윙바디탁송 예약 상담. 윙바디 톤급별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/424d57ec849cebb984ec8aa4ec84bced84b0ed8381ec86a1/","title":"BMW서비스센터탁송 | 수입차 서비스센터 탁송 예약 상담 | 전국대리운전","desc":"BMW서비스센터탁송 예약 상담. 수입차 서비스센터 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 · 상담 1811-4294"},{"path":"/taksong/type/eab8b0ec9584ec98a4ed86a0ed8190ed8381ec86a1/","title":"기아오토큐탁송 | 기아 오토큐 탁송 예약 상담 | 전국대리운전","desc":"기아오토큐탁송 예약 상담. 기아 오토큐 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/eb8389eb8f99ed8391ecb0a8ed8381ec86a1/","title":"냉동탑차탁송 | 화물차 형태별 탁송 예약 상담 | 전국대리운전","desc":"냉동탑차탁송 예약 상담. 화물차 형태별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/eb8da4ed9484ed8ab8eb9faded8381ec86a1/","title":"덤프트럭탁송 | 화물차 형태별 탁송 예약 상담 | 전국대리운전","desc":"덤프트럭탁송 예약 상담. 화물차 형태별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/ebb2a4ecb8a0ed8381ec86a1/","title":"벤츠탁송 | 수입차 브랜드 탁송 예약 상담 | 전국대리운전","desc":"벤츠탁송 예약 상담. 수입차 브랜드 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/ebb894eba3a8ed95b8eca688ed8381ec86a1/","title":"블루핸즈탁송 | 현대 블루핸즈 탁송 예약 상담 | 전국대리운전","desc":"블루핸즈탁송 예약 상담. 현대 블루핸즈 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/eca084eab8b0ecb0a8ed8381ec86a1/","title":"전기차탁송 | 전기차 탁송 예약 상담 | 전국대리운전","desc":"전기차탁송 예약 상담. 전기차 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/ecb694eba088eb9dbced97a4eb939ced8381ec86a1/","title":"추레라헤드탁송 | 화물차 형태별 탁송 예약 상담 | 전국대리운전","desc":"추레라헤드탁송 예약 상담. 화물차 형태별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/ed8ab9ec9ea5ecb0a8ed8381ec86a1/","title":"특장차탁송 | 화물차 형태별 탁송 예약 상담 | 전국대리운전","desc":"특장차탁송 예약 상담. 화물차 형태별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"},{"path":"/taksong/type/ed9994ebacbcecb0a8ed8381ec86a1/","title":"화물차탁송 | 화물차 탁송 예약 상담 | 전국대리운전","desc":"화물차탁송 예약 상담. 화물차 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294"}];
 const observed=new Map(live.map(x=>[x.path,x]));
 for(const path of paths){
  const keyword=Buffer.from(path.split('/')[3],'hex').toString('utf8');
  const title=observed.get(path)?.title||keyword+' | 차량 톤급별 탁송 예약 상담 | 전국대리운전';
  const desc=observed.get(path)?.desc||keyword+' 예약 상담. 차량 톤급별 탁송 관련 차량 조건과 출발지·도착지, 기사 배차 및 보험 적용 여부를 확인합니다. 1811-4294';
  const make=(p=path,robots='index,follow',phone='18114294',actualTitle=title)=>html(robots,'',desc,p).replace('역삼동탁송 | 스마트24',actualTitle).replace('</body>','<a href="tel:'+phone+'">상담</a></body>');
  const original=make(),out=normalizeSeoHead(original),m=meta(out,'name="description"');
  assert.ok(m.includes(keyword+' 비용·전화번호 1811-4294.'),path);
  assert.ok(m.includes('보험 적용 여부 확인'),path);
  assert.ok(meta(out,'property="og:description"').includes('비용·전화번호'),path);
  assert.ok([...m.match(/content="([^"]*)"/)[1]].length<=MAX,path);
  assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
  assert.equal(normalizeSeoHead(out),out,path);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'noindex,follow')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'index,follow','18775245')),'name="description"'),/·전화번호/);
  assert.doesNotMatch(meta(normalizeSeoHead(make(path,'index,follow','18114294','다른 제목')),'name="description"'),/·전화번호/);
 }
});

test('historical completed-record metadata retains exact date and fare despite visible contact marker',()=>{
 // Synthetic test data only, shaped like owner.searchMeta output.
 for(const [kind,service,keyword] of [['daeri','대리운전','역삼동대리운전'],['taksong','탁송','역삼동탁송']]){
  const path='/'+kind+'/seoul/gangnam-gu/yeoksam-dong/';
  const description='서울특별시 강남구 역삼동 '+service+' · 2026-10-31 접수일 운행완료 기록, 당시 35,000원. 예상요금 조회.';
  const original=html('index,follow','',description,path).replace('역삼동탁송 | 스마트24','서울특별시 강남구 역삼동 '+service+' | 실제 완료기록·예상요금').replace('</body>','<p id="regional-contact-price-20261230"><strong>'+keyword+' 전화번호</strong> <a href="tel:18114294">1811-4294</a></p></body>');
  const out=normalizeSeoHead(original);
  assert.ok(meta(out,'name="description"').includes(description),kind);
  assert.ok(meta(out,'property="og:description"').includes(description),kind);
  assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
  assert.equal(normalizeSeoHead(out),out);
 }
});

test('approved southeast city and locality search descriptions retain source wording and visible contact',()=>{
 const city=require('../lib/southeast-five-city-seo.cjs');
 const locality=require('../lib/southeast-five-locality-seo.cjs');
 for(const [source,marker,region,suffix,keyword] of [
  ...[
   ['부산광역시','busan/','부산'],
   ['울산광역시','ulsan/','울산'],
   ['경상남도 창원시','gyeongnam/changwon-si/','창원'],
   ['경상남도 양산시','gyeongnam/yangsan-si/','양산'],
   ['부산광역시 기장군','busan/gijang-gun/','기장군']
  ].map(x=>[city,'southeast-five-intent-seo-20261123',...x]),
  ...[
   ['부산광역시 해운대구','busan/haeundae-gu/','해운대구'],
   ['울산광역시 남구','ulsan/nam-gu/','울산남구'],
   ['경상남도 창원시 성산구','gyeongnam/changwon-si/seongsan-gu/','창원성산구'],
   ['경상남도 양산시 물금읍','gyeongnam/yangsan-si/mulgeum-eup/','양산물금'],
   ['부산광역시 기장군 정관읍','busan/gijang-gun/jeonggwan-eup/','정관읍']
  ].map(x=>[locality,'southeast-five-locality-seo-20261123',...x])
 ]){
  for(const [kind,service] of [['daeri','대리운전'],['taksong','탁송']]){
   const description=source.approvedDescription(region,kind);
   assert.ok(description&&[...description].length<=MAX);
   const original=html('index,follow','',description,'/'+kind+'/'+suffix).replace('</body>','<section id="'+marker+'">검수 지역정보</section><p id="regional-contact-price-20261230"><strong>'+keyword+service+' 전화번호</strong> <a href="tel:18114294">1811-4294</a></p></body>');
   const out=normalizeSeoHead(original);
   assert.ok(meta(out,'name="description"').includes(description),region+' '+kind);
   assert.ok(meta(out,'property="og:description"').includes(description));
   assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
   assert.equal(normalizeSeoHead(out),out);
  }
 }
});

test('all reviewed locality search snippets are protected by the real regional answer renderer',()=>{
 const fs=require('node:fs');
 const path=require('node:path');
 const {render}=require('../lib/regional-answer-v2.cjs');
 const source=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
 const start=source.indexOf('const reviewedLocalSearchMeta=new Map(');
 assert.ok(start>=0);
 const end=source.indexOf(']);',start);
 const rows=JSON.parse(source.slice(start+'const reviewedLocalSearchMeta=new Map('.length,end+1));
 assert.ok(rows.length>=136);
 for(const [key,record] of rows){
  const [kind,region]=key.split('|'),service=kind==='daeri'?'대리운전':'탁송';
  const keyword=region.split(' ').at(-1)+service;
  const args={r:{full_name:region,level:'동'},kind,keyword,name:region,priorityByKey:new Map(),focus50Info:null,localityEvidenceGuide:{},bookingPlace:()=>'',pickupAnswer:()=>'',pickupAnswerId:'pickup',esc:x=>String(x??''),publicEvidence:[],rideFareUrl:()=>'',reviewedLocalMeta:record,regionalPrimaryQuoteForm:()=>''};
  const body=render(args);
  assert.ok(body.includes('data-reviewed-search="true"'),key);
  assert.ok(body.includes('id="regional-contact-price-20261230"'),key);
  const original=html('index,follow','',record.description,'/'+kind+'/seoul/gangnam-gu/yeoksam-dong/').replace('</body>',body+'</body>');
  const out=normalizeSeoHead(original);
  assert.ok(meta(out,'name="description"').includes(record.description),key);
  assert.ok(meta(out,'property="og:description"').includes(record.description),key);
  assert.equal(out.split('</head>')[1],original.split('</head>')[1]);
  assert.equal(normalizeSeoHead(out),out);
  assert.ok(!render({...args,reviewedLocalMeta:null}).includes('data-reviewed-search="true"'));
 }
});

test('six municipal-source dining guides retain existing sitemap ownership and directory links',()=>{
 const {renderSuburbanDiningGuide,renderSuburbanDiningDirectory}=require('../lib/regional-answer-v2.cjs');
 const owners=require('../data/sitemap-url-owners.json');
 const rows=[
 [
  "경기도 파주시",
  "파주 맛고을·헤이리 주변 식사 후 대리운전",
  "https://ggtour.or.kr/travel-info/tourism-info/725f8f70-746a-11ee-b910-0242ac120002",
  "/daeri/gyeonggi/paju-si/",
  "시"
 ],
 [
  "경기도 파주시 탄현면",
  "탄현면대리운전 · 파주 맛고을 음식문화거리",
  "https://ggtour.or.kr/travel-info/tourism-info/725f8f70-746a-11ee-b910-0242ac120002",
  "/daeri/gyeonggi/paju-si/tanhyeon-myeon/",
  "면"
 ],
 [
  "충청남도 부여군",
  "부여 구드래 음식특화거리·나루터로 대리운전",
  "https://www.buyeo.go.kr/html/tour/info/info_010402.html",
  "/daeri/chungnam/buyeo-gun/",
  "군"
 ],
 [
  "경기도 광주시",
  "남한산성대리운전 · 산성리 전통 음식마을",
  "https://www.gjcity.go.kr/gjvision/apps/webzine/view/436",
  "/daeri/gyeonggi/gwangju-si/",
  "시"
 ],
 [
  "경기도 남양주시",
  "남양주 북한강 카페거리·외곽 식사 후 대리운전",
  "https://www.nyj.go.kr/culture/viewTnResrceU.do?cpn=7&key=309&resrceNo=1124",
  "/daeri/gyeonggi/namyangju-si/",
  "시"
 ],
 [
  "경상남도 김해시",
  "김해 장유 대청계곡 식당·카페 대리운전",
  "https://gimhae.go.kr/00001.web?amode=view&cno=26289&sno=1082",
  "/daeri/gyeongnam/gimhae-si/",
  "시"
 ]
];
 const esc=x=>String(x??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const regions=rows.map(([full_name,title,source,href,level])=>({full_name,href,level}));
 const directory=renderSuburbanDiningDirectory({regions,servicePath:r=>r.href,esc});
 assert.match(directory,/수도권 \(4개 지역\)/);
 assert.match(directory,/충청권 \(1개 지역\)/);
 assert.match(directory,/영남권 \(1개 지역\)/);
 for(const [full_name,title,source,href,level] of rows){
  assert.ok(owners[href],href);
  const r={full_name,level};
  const guide=renderSuburbanDiningGuide({r,kind:'daeri',esc});
  assert.ok(guide.includes('<h3>'+esc(title)+'</h3>'),full_name);
  assert.ok(guide.includes('href="'+esc(source)+'" rel="noopener noreferrer">공식 지역 안내'),full_name);
  assert.ok(guide.includes('주차')&&guide.includes('대리비'),full_name);
  assert.equal(renderSuburbanDiningGuide({r,kind:'taksong',esc}),'',full_name);
  assert.equal(directory.split('href="'+href+'"').length,2,href);
  assert.ok(directory.includes(esc(title)),href);
 }
 assert.ok(!directory.includes('https://'));
 const old=renderSuburbanDiningGuide({r:{full_name:'경기도 용인시 수지구 고기동',level:'동'},kind:'daeri',esc});
 assert.match(old,/고기리대리운전/);assert.doesNotMatch(old,/공식 지역 안내/);
});

test('priority contextual discovery links only connect existing canonical pages',()=>{
 const {enhance,guides,marker}=require('../lib/priority-contextual-search-links-20261231.cjs');
 const owners=require('../data/sitemap-url-owners.json');
 const make=(route,robots='index,follow')=>'<html><head><link rel="canonical" href="https://jeongukdaeri.kr'+route+'"><meta name="robots" content="'+robots+'"><title>기존 제목</title></head><body><main><h1>기존 본문</h1><form id="quote"></form></main></body></html>';
 assert.equal(guides.size,28);
 let count=0;
 for(const [route,g] of guides){
  assert.ok(owners[route],route);
  const original=make(route),out=enhance(original,route);
  assert.ok(out.includes('id="'+marker+'"'),route);
  assert.equal(out.split('</head>')[0],original.split('</head>')[0],route);
  assert.ok(out.includes('<form id="quote"></form>'),route);
  assert.equal(enhance(out,route),out);
  assert.equal(enhance(make('/alias/'),route),make('/alias/'));
  assert.equal(enhance(make(route,'noindex,follow'),route),make(route,'noindex,follow'));
  for(const [href,label] of g.items){
   assert.ok(owners[href],href);assert.notEqual(route,href);
   assert.ok(out.includes('href="'+href+'">'+label+'</a>'),label);count++;
  }
 }
 // Preserve the 65 original non-calculator links, seven new Incheon
 // discovery links, two new truck discovery links, and one canonical fare link in each of nine contexts.
 const costContexts=['/service/taksong/','/service/taksong-purpose/','/business/auction/','/business/used-car/','/business/export-port/','/taksong/types/','/blog/guides/service-center-car-transfer/'];
 assert.equal(count,83);
 let calculatorCount=0;
 for(const [route,g] of guides){
  const directFare=g.items.filter(([href])=>href==='/fare/');
  if(costContexts.includes(route)){
   assert.equal(directFare.length,1,route);
   assert.ok(/비용|요금/.test(directFare[0][1]),route);
   assert.ok(g.items.some(([href,label])=>href==='/taksong/'&&/예약|상담/.test(label)),route);
  }else if(['/daeri/','/taksong/'].includes(route)){
   assert.equal(directFare.length,1,route);
   assert.ok(/비용 조회/.test(directFare[0][1]),route);
   assert.ok(/선택/.test(directFare[0][2]),route);
  }else assert.equal(directFare.length,0,route);
  calculatorCount+=directFare.length;
 }
 assert.equal(calculatorCount,9);assert.equal(count-calculatorCount,74);
 // New Incheon links must use their own sitemap-owned canonical, not a neighboring dong.
 const gyeongseoDaeri='/daeri/incheon/seohae-gu/gyeongseo-dong/',gyeongseoTaksong='/taksong/incheon/seohae-gu/gyeongseo-dong/';
 const expectedIncheonEdges=[
  ['/daeri/incheon/',gyeongseoDaeri],
  ['/service/corporate/',gyeongseoDaeri],
  ['/daeri/incheon/seohae-gu/',gyeongseoDaeri],
  ['/daeri/incheon/seohae-gu/','/daeri/incheon/seohae-gu/wonchang-dong/'],
  ['/taksong/incheon/',gyeongseoTaksong],
  ['/taksong/incheon/seohae-gu/',gyeongseoTaksong],
  ['/taksong/incheon/seohae-gu/','/taksong/incheon/seohae-gu/wonchang-dong/']
 ];
 for(const [source,target] of expectedIncheonEdges){
  assert.equal(guides.get(source).items.filter(([href])=>href===target).length,1,source+' -> '+target);
  assert.ok(owners[source]&&owners[target],target);
 }
 const truckTarget='/service/heavy-truck-taksong/';
 for(const source of ['/taksong/gyeonggi/gunpo-si/','/service/long-distance-taksong/']){
  assert.equal(guides.get(source).items.filter(([href,label])=>href===truckTarget&&/비용/.test(label)).length,1,source);
  assert.ok(owners[source]&&owners[truckTarget],source);
 }
 assert.equal(enhance(make('/unrelated/'),'/unrelated/'),make('/unrelated/'));
 for(const [source,target] of [['/service/long-distance-daeri/','/special/24-hour-service/'],['/service/taksong/','/business/export-port/']]){
  assert.ok(guides.get(source).items.some(([href])=>href===target),source+' -> '+target);
  assert.ok(owners[target],target);
 }

});
