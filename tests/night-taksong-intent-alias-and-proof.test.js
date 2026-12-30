'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=x=>fs.readFileSync(path.join(root,x),'utf8');
const keyword=require('../lib/keyword-card-expansion');
const night=read('special/24-hour-service/index.html');
const home=read('index.html');
const seo=JSON.parse(read('data/seo-pages.json'));
for(const term of ['24시탁송','24시탁소','전국24시탁소','24시간탁소','전국24시탁송','24탁송']){
 const hit=keyword.resolve(term);
 assert(hit&&hit.url==='/special/24-hour-service/','24-hour typo/keyword must reach relevant transport page: '+term);
}
assert(night.includes('24시탁송·전국24시탁송'),'Night page has specific search title and copy');
assert(night.includes('id="night-taksong-review-discovery-20261106"'),'Visible evidence-first night transport section missing');
assert(night.includes('href="/reviews/history/?kind=taksong"'),'Night page needs real completed-transport evidence link');
assert(night.includes('href="/fare/?service=taksong"'),'Night page needs matching estimated fare');
assert(night.includes('24시·야간 운행을 완료했다는 증거가 아니며'),'Do not imply every historical taksong case was completed at night');
assert(night.includes('<link rel="canonical" href="https://jeongukdaeri.kr/special/24-hour-service/"'),'Original canonical must remain');
assert(home.includes('href="/special/24-hour-service/"'),'Home needs navigable 24-hour link');
const driver=seo.pages.find(x=>x.path==='/daeri/');
assert(driver?.title.startsWith('전국대리운전 비용 조회·전화예약')&&driver.description.includes('출발·도착지별 예상요금')&&[...driver.description].length<=80,'National driver page prioritizes regional fare and booking intent');
console.log('PASS: nationwide 24-hour taksong, typo alias, evidence-first route and canonical');

const nationalBooking=require('../lib/national-24h-booking-20261216.cjs');
const owners=JSON.parse(read('data/sitemap-url-owners.json'));
for(const [term,[kind,target]] of Object.entries(nationalBooking.terms)){assert.equal(nationalBooking.resolve(term),target);assert.equal(nationalBooking.resolve(term,kind==='daeri'?'taksong':'daeri'),null);assert.ok(owners[target.split(/[?#]/)[0]],target);}
for(const term of ['대구24시탁송','강원랜드대리운전','영산강자전거길종주탁송','24시탁송기사모집','24시탁송법령'])assert.equal(nationalBooking.resolve(term),null);
const section=night.match(/<section id="overnight-route-quote-20261216"[^]*?<\/section>/)?.[0];assert.ok(section);
for(const term of ['action="/fare/"','method="get"','name="service"','value="taksong"','value="daeri"','name="from" required','name="to" required','min-height:48px','href="#overnight-national-regions-20261129"','href="#overnight-booking-choice-20261209"','href="/service/card-daeri/"','href="tel:18114294"'])assert.ok(section.includes(term),term);
// Only an explicitly submitted, valid form may start a quote automatically.
assert.equal((section.match(/name="auto"/g)||[]).length,1);
assert.ok(section.includes('<input type="hidden" name="auto" value="1" data-explicit-quote>'));
assert.ok(section.includes('<button type="submit"'));
assert.ok(night.includes('<script src="/assets/explicit-quote-submit.js" defer>'));
const vm=require('node:vm');
const explicitSubmitScript=read('assets/explicit-quote-submit.js');
let submitHandler, valid=true, stored='';
const optInForm={elements:{namedItem:()=>({})},checkValidity:()=>valid,addEventListener:(name,fn)=>{assert.equal(name,'submit');submitHandler=fn;}};
vm.runInNewContext(explicitSubmitScript,{
 document:{querySelectorAll:selector=>{assert.equal(selector,'form[action="/fare/"] input[data-explicit-quote][name="auto"][value="1"]');return [{form:optInForm}];}},
 sessionStorage:{setItem:(key,value)=>{assert.equal(key,'smart24_explicit_quote_submit');stored=value;}},
 Date:{now:()=>1000000}
});
assert.equal(stored,'','Navigation must not create a submit marker');
submitHandler({isTrusted:false});assert.equal(stored,'','Synthetic submits must not create a marker');
valid=false;submitHandler({isTrusted:true});assert.equal(stored,'','Invalid submits must not create a marker');
valid=true;submitHandler({isTrusted:true});assert.equal(stored,'1000000','Valid trusted submit creates the marker');
const farePage=read('fare/index.html');
const autoGuard=farePage.match(/try\{\s*const stamp=Number\(sessionStorage\.getItem\('smart24_explicit_quote_submit'\)[\s\S]*?\}catch\(_\)\{\/\* Storage-disabled browsers keep the normal manual quote button\. \*\/\}/)?.[0];
assert.ok(autoGuard,'Fare page must retain the explicit-submit guard');
function autoQuoteCase(marker,auto='1',from='서울',to='부산'){
 let submits=0,removed=false;
 vm.runInNewContext(autoGuard,{
  sessionStorage:{getItem:()=>marker,removeItem:key=>{assert.equal(key,'smart24_explicit_quote_submit');removed=true;}},
  preset:{get:key=>key==='auto'?auto:null},Date:{now:()=>1000000},
  document:{getElementById:id=>({value:id==='from'?from:to})},form:{requestSubmit:()=>{submits++;}}
 });
 assert.ok(removed,'Submit marker must be consumed');
 return submits;
}
assert.equal(autoQuoteCase(null),0,'Copied auto URL must only prefill');
assert.equal(autoQuoteCase('879999'),0,'Expired marker must not submit');
assert.equal(autoQuoteCase('1000001'),0,'Future marker must not submit');
assert.equal(autoQuoteCase('1000000','0'),0,'Ordinary link must only prefill');
assert.equal(autoQuoteCase('1000000','1',''),0,'Missing route must not submit');
assert.equal(autoQuoteCase('1000000','1','서울',' '),0,'Blank destination must not submit');
assert.equal(autoQuoteCase('1000000'),1,'Explicit fresh route submit starts one quote');
assert.ok(night.indexOf('id="overnight-direct-booking-20261212"')<night.indexOf(section));
console.log('PASS exact national booking aliases and explicit 24-hour route fare form');

// National driver hub: direct fare entry and complete province discovery, without new URLs.
const entry=require('../lib/service-keyword-entry.js');
const shell='<html><head></head><body><header></header><main>existing</main></body></html>';
const hub=entry.enhance(shell,'/daeri/');
const quote=hub.match(/<section id="national-daeri-route-quote-20261216"[^]*?<\/section>/)?.[0];
assert.ok(quote,'National driver fare form');
for(const token of ['action="/fare/"','method="get"','name="service" value="daeri"','name="from" required','name="to" required','min-height:48px','href="tel:18114294"','개인정보는 입력하지 않아도 됩니다'])assert.ok(quote.includes(token),token);
assert.ok(!quote.includes('name="auto"'));
assert.ok(hub.indexOf('id="national-service-primary-call-20261209"')<hub.indexOf(quote));
const provincePaths=["/daeri/seoul/","/daeri/busan/","/daeri/daegu/","/daeri/incheon/","/daeri/gwangju/","/daeri/daejeon/","/daeri/ulsan/","/daeri/sejong/","/daeri/gyeonggi/","/daeri/gangwon/","/daeri/chungbuk/","/daeri/chungnam/","/daeri/jeonbuk/","/daeri/jeonnam/","/daeri/gyeongbuk/","/daeri/gyeongnam/","/daeri/jeju/"];
assert.equal(new Set(provincePaths).size,17);
for(const url of provincePaths){assert.ok(owners[url],url);assert.ok(hub.includes('href="'+url+'"'),url);}
assert.ok(hub.includes('href="/service/card-daeri/"'));
assert.equal(entry.enhance(hub,'/daeri/'),hub,'Enhancement is idempotent');
for(const url of ['/taksong/','/service/golf/','/service/corporate/','/service/long-distance-daeri/','/daeri/daegu/'])assert.ok(!entry.enhance(shell,url).includes('id="national-daeri-route-quote-20261216"'),url);
console.log('PASS national driver direct fare entry and 17 province links');

// Outdoor directional variants and visible handover procedure, existing URLs only.
const outdoor=require('../lib/outdoor-course-booking-20261216.cjs');
assert.equal(Object.keys(outdoor.directionAliases).length,796);
for(const [q,url] of Object.entries(outdoor.directionAliases)){assert.equal(outdoor.resolve(q,'taksong'),url,q);assert.equal(outdoor.resolve(q,'daeri'),null,q);const [p,fragment]=url.split('#');assert.ok(owners[p],p);assert.ok(read(decodeURI(p).slice(1)+'index.html').includes('id="'+fragment+'"'),url);}
for(const q of ['대구탁송','설악산대리운전','자전거길탁송기사모집','지리산탁송법령'])assert.equal(outdoor.resolve(q),null,q);
for(const p of ["설악산탁송/index.html","지리산탁송/index.html","route-taksong/index.html","route-taksong/courses/yeongsan/index.html","route-taksong/courses/seomjin/index.html","route-taksong/courses/eastcoast/index.html","route-taksong/courses/nakdonggang/index.html","route-taksong/courses/geumgang/index.html","route-taksong/courses/ocheon/index.html"]){const html=read(p);for(const token of ['id="outdoor-direction-handover-20261216"','외관 총 8컷','계기판','열쇠','역방향','href="tel:18114294"','/special/24-hour-service/','/daeri/'])assert.ok(html.includes(token),p+' '+token);}
console.log('PASS outdoor directional aliases and handover guides');

// Center-stage exact matching with visible fragment and direction-specific fare links.
assert.equal(Object.keys(outdoor.partialAliases).length,1080);
for(const [q,url] of Object.entries(outdoor.partialAliases)){assert.equal(outdoor.resolve(q,'taksong'),url,q);assert.equal(outdoor.resolve(q,'daeri'),null,q);const [p,fragment]=url.split('#');assert.ok(owners[p],p);assert.ok(read(decodeURI(p).slice(1)+'index.html').includes('id="'+fragment+'"'),url);}
for(const q of ['중삼종주탁송','승촌보탁송','성중종주기사모집'])assert.ok(!Object.hasOwn(outdoor.partialAliases,q),q);
console.log('PASS exact partial cycling and Jirisan directional aliases');

// Parking and road-riding exact booking intents.
assert.equal(Object.keys(outdoor.parkingAliases).length,188);
for(const [q,url] of Object.entries(outdoor.parkingAliases)){assert.equal(outdoor.resolve(q,'taksong'),url,q);assert.equal(outdoor.resolve(q,'daeri'),null,q);const [p,id]=url.split('#');assert.ok(owners[p],p);assert.ok(read(decodeURI(p).slice(1)+'index.html').includes('id="'+id+'"'),url);}
for(const q of ['오색공영주차장대리운전','백두대간자전거길기사모집','백두대간자전거길법령'])assert.ok(!Object.hasOwn(outdoor.parkingAliases,q),q);
console.log('PASS exact parking and Baekdu road-riding aliases');

// Preserve the existing concise mountain heading budget and fare-first order.
const seorakParkingHtml=read('설악산탁송/index.html');
assert.ok((seorakParkingHtml.match(/<h2\b/g)||[]).length<=12);
assert.ok(seorakParkingHtml.indexOf('id="mountain-route-fare-table-202611"')<seorakParkingHtml.indexOf('id="seorak-parking-guide-20261216"'));
assert.ok(seorakParkingHtml.includes('<div id="seorak-parking-guide-20261216"><h3>'));

// Card booking intent is exact; never collect card credentials or assume completed payment.
assert.equal(Object.keys(nationalBooking.cardTerms).length,150);
for(const [q,[kind,target]] of Object.entries(nationalBooking.cardTerms)){assert.equal(kind,'daeri');assert.equal(nationalBooking.resolve(q,'daeri'),target,q);assert.equal(nationalBooking.resolve(q,'taksong'),null,q);const [p,id]=target.split('#');assert.ok(owners[p],p);assert.ok(read(p.slice(1)+'index.html').includes('id="'+id+'"'),target);}
for(const q of ['대구카드대리운전','광주카드대리운전','카드대리운전기사모집','카드대리운전법령'])assert.ok(!Object.hasOwn(nationalBooking.cardTerms,q));
const cardGuideHtml=read('service/card-daeri/index.html');assert.ok(cardGuideHtml.includes('id="card-first-screen-call-20261215"'));assert.ok(cardGuideHtml.includes('카드번호 전체, 비밀번호 또는 보안코드'));assert.equal((cardGuideHtml.match(/<form\b/g)||[]).length,1);
console.log('PASS card booking exact aliases and privacy-safe phone guidance');

// Local card booking remains within the existing regional resolver and canonical.
const gwCardLocal=require('../lib/gangwon-priority-search-20261129.cjs');
const ghCardLocal=require('../lib/ganghwa-local-intent-20261129.cjs');
const localCardRegions=new Map([['강원특별자치도 정선군','/daeri/gangwon/jeongseon-gun/'],['강원특별자치도 정선군 사북읍','/daeri/gangwon/jeongseon-gun/sabuk-eup/'],['강원특별자치도 정선군 고한읍','/daeri/gangwon/jeongseon-gun/gohan-eup/'],['인천광역시 강화군','/daeri/incheon/ganghwa-gun/'],['인천광역시 강화군 교동면','/daeri/incheon/ganghwa-gun/gyodong-myeon/'],['인천광역시 강화군 길상면','/daeri/incheon/ganghwa-gun/gilsang-myeon/'],['인천광역시 강화군 내가면','/daeri/incheon/ganghwa-gun/naega-myeon/']].map(([full_name,url])=>[full_name,{full_name,url,slug:'test'}]));
const cardLocalPath=(r,k)=>r.url.replace('/daeri/','/'+k+'/');const ghCardTest=ghCardLocal.create({regionByFullName:localCardRegions,servicePath:cardLocalPath,esc:String});
for(const [q,url,id] of [["강원랜드심야신용카드대리운전예약","/daeri/gangwon/jeongseon-gun/sabuk-eup/","gangwonland-card-booking-20261216"],["고한24시체크카드대리운전전화예약","/daeri/gangwon/jeongseon-gun/gohan-eup/","gangwonland-card-booking-20261216"],["정선장거리법인카드대리운전요금조회","/daeri/gangwon/jeongseon-gun/","gangwonland-card-booking-20261216"],["강화도야간카드대리운전예약","/daeri/incheon/ganghwa-gun/","ganghwa-card-booking-20261216"],["교동도심야신용카드대리운전전화예약","/daeri/incheon/ganghwa-gun/gyodong-myeon/","ganghwa-card-booking-20261216"],["동검도새벽체크카드대리운전예약","/daeri/incheon/ganghwa-gun/gilsang-myeon/","ganghwa-card-booking-20261216"],["외포리야간법인카드대리운전요금조회","/daeri/incheon/ganghwa-gun/naega-myeon/","ganghwa-card-booking-20261216"]]){const gw=id.startsWith('gangwonland');const got=gw?gwCardLocal.resolve(q,localCardRegions,cardLocalPath)?.url:ghCardTest.resolve(q);assert.equal(got,url,q);const r=[...localCardRegions.values()].find(r=>r.url===url);const html=gw?gwCardLocal.section(r,'daeri',String):ghCardTest.section(r,'daeri');assert.ok(html.includes('id="'+id+'"'),q);assert.ok(html.includes('href="tel:18114294"'),q);assert.ok(html.includes('/service/card-daeri/#card-night-booking-20261216'),q);assert.ok(!(gw?gwCardLocal.section(r,'taksong',String):ghCardTest.section(r,'taksong')).includes('id="'+id+'"'),q);}
for(const q of ['강원랜드','강원랜드카드대리운전기사모집','강화도','강화도카드대리운전법령']){assert.ok(!gwCardLocal.resolve(q,localCardRegions,cardLocalPath));assert.ok(!ghCardTest.resolve(q));}
console.log('PASS local night card booking and canonical routing');

// Explicit center booking aliases must preserve the original three canonical families.
const centerBookingData=JSON.parse(read('data/service-center-keywords-20261117.json'));
const centerBooking=require('../lib/service-center-taksong.cjs').createServiceCenterTaksong({data:centerBookingData,vehicleTopicMap:new Map(),vehicleTopicPath:()=>{throw Error('unexpected brand path')},esc:String,compact:s=>String(s).replace(/\s+/g,'')});
assert.equal(centerBooking.bookingKeywordCount,190);
for(const [q,to] of [["국산차서비스센터입고탁송","국산차서비스센터탁송"],["국산차서비스센터출고탁송","국산차서비스센터탁송"],["국산차서비스센터수리완료탁송","국산차서비스센터탁송"],["국산차서비스센터탁송예약","국산차서비스센터탁송"],["국산차서비스센터탁송요금조회","국산차서비스센터탁송"],["현대서비스센터입고탁송","현대서비스센터탁송"],["현대서비스센터출고탁송","현대서비스센터탁송"],["현대서비스센터수리완료탁송","현대서비스센터탁송"],["현대서비스센터탁송예약","현대서비스센터탁송"],["현대서비스센터탁송요금조회","현대서비스센터탁송"],["현대블루핸즈입고탁송","현대블루핸즈탁송"],["현대블루핸즈출고탁송","현대블루핸즈탁송"],["현대블루핸즈수리완료탁송","현대블루핸즈탁송"],["현대블루핸즈탁송예약","현대블루핸즈탁송"],["현대블루핸즈탁송요금조회","현대블루핸즈탁송"],["기아서비스센터입고탁송","기아서비스센터탁송"],["기아서비스센터출고탁송","기아서비스센터탁송"],["기아서비스센터수리완료탁송","기아서비스센터탁송"],["기아서비스센터탁송예약","기아서비스센터탁송"],["기아서비스센터탁송요금조회","기아서비스센터탁송"],["기아오토큐입고탁송","기아오토큐탁송"],["기아오토큐출고탁송","기아오토큐탁송"],["기아오토큐수리완료탁송","기아오토큐탁송"],["기아오토큐탁송예약","기아오토큐탁송"],["기아오토큐탁송요금조회","기아오토큐탁송"],["제네시스서비스센터입고탁송","제네시스서비스센터탁송"],["제네시스서비스센터출고탁송","제네시스서비스센터탁송"],["제네시스서비스센터수리완료탁송","제네시스서비스센터탁송"],["제네시스서비스센터탁송예약","제네시스서비스센터탁송"],["제네시스서비스센터탁송요금조회","제네시스서비스센터탁송"],["르노코리아서비스센터입고탁송","르노코리아서비스센터탁송"],["르노코리아서비스센터출고탁송","르노코리아서비스센터탁송"],["르노코리아서비스센터수리완료탁송","르노코리아서비스센터탁송"],["르노코리아서비스센터탁송예약","르노코리아서비스센터탁송"],["르노코리아서비스센터탁송요금조회","르노코리아서비스센터탁송"],["KG모빌리티서비스센터입고탁송","KG모빌리티서비스센터탁송"],["KG모빌리티서비스센터출고탁송","KG모빌리티서비스센터탁송"],["KG모빌리티서비스센터수리완료탁송","KG모빌리티서비스센터탁송"],["KG모빌리티서비스센터탁송예약","KG모빌리티서비스센터탁송"],["KG모빌리티서비스센터탁송요금조회","KG모빌리티서비스센터탁송"],["쉐보레서비스센터입고탁송","쉐보레서비스센터탁송"],["쉐보레서비스센터출고탁송","쉐보레서비스센터탁송"],["쉐보레서비스센터수리완료탁송","쉐보레서비스센터탁송"],["쉐보레서비스센터탁송예약","쉐보레서비스센터탁송"],["쉐보레서비스센터탁송요금조회","쉐보레서비스센터탁송"],["수입차서비스센터입고탁송","수입차서비스센터탁송"],["수입차서비스센터출고탁송","수입차서비스센터탁송"],["수입차서비스센터수리완료탁송","수입차서비스센터탁송"],["수입차서비스센터탁송예약","수입차서비스센터탁송"],["수입차서비스센터탁송요금조회","수입차서비스센터탁송"],["벤츠서비스센터입고탁송","벤츠서비스센터탁송"],["벤츠서비스센터출고탁송","벤츠서비스센터탁송"],["벤츠서비스센터수리완료탁송","벤츠서비스센터탁송"],["벤츠서비스센터탁송예약","벤츠서비스센터탁송"],["벤츠서비스센터탁송요금조회","벤츠서비스센터탁송"],["BMW서비스센터입고탁송","BMW서비스센터탁송"],["BMW서비스센터출고탁송","BMW서비스센터탁송"],["BMW서비스센터수리완료탁송","BMW서비스센터탁송"],["BMW서비스센터탁송예약","BMW서비스센터탁송"],["BMW서비스센터탁송요금조회","BMW서비스센터탁송"],["볼보서비스센터입고탁송","볼보서비스센터탁송"],["볼보서비스센터출고탁송","볼보서비스센터탁송"],["볼보서비스센터수리완료탁송","볼보서비스센터탁송"],["볼보서비스센터탁송예약","볼보서비스센터탁송"],["볼보서비스센터탁송요금조회","볼보서비스센터탁송"],["아우디서비스센터입고탁송","아우디서비스센터탁송"],["아우디서비스센터출고탁송","아우디서비스센터탁송"],["아우디서비스센터수리완료탁송","아우디서비스센터탁송"],["아우디서비스센터탁송예약","아우디서비스센터탁송"],["아우디서비스센터탁송요금조회","아우디서비스센터탁송"],["포르쉐서비스센터입고탁송","포르쉐서비스센터탁송"],["포르쉐서비스센터출고탁송","포르쉐서비스센터탁송"],["포르쉐서비스센터수리완료탁송","포르쉐서비스센터탁송"],["포르쉐서비스센터탁송예약","포르쉐서비스센터탁송"],["포르쉐서비스센터탁송요금조회","포르쉐서비스센터탁송"],["폭스바겐서비스센터입고탁송","폭스바겐서비스센터탁송"],["폭스바겐서비스센터출고탁송","폭스바겐서비스센터탁송"],["폭스바겐서비스센터수리완료탁송","폭스바겐서비스센터탁송"],["폭스바겐서비스센터탁송예약","폭스바겐서비스센터탁송"],["폭스바겐서비스센터탁송요금조회","폭스바겐서비스센터탁송"],["렉서스서비스센터입고탁송","렉서스서비스센터탁송"],["렉서스서비스센터출고탁송","렉서스서비스센터탁송"],["렉서스서비스센터수리완료탁송","렉서스서비스센터탁송"],["렉서스서비스센터탁송예약","렉서스서비스센터탁송"],["렉서스서비스센터탁송요금조회","렉서스서비스센터탁송"],["토요타서비스센터입고탁송","토요타서비스센터탁송"],["토요타서비스센터출고탁송","토요타서비스센터탁송"],["토요타서비스센터수리완료탁송","토요타서비스센터탁송"],["토요타서비스센터탁송예약","토요타서비스센터탁송"],["토요타서비스센터탁송요금조회","토요타서비스센터탁송"],["테슬라서비스센터입고탁송","테슬라서비스센터탁송"],["테슬라서비스센터출고탁송","테슬라서비스센터탁송"],["테슬라서비스센터수리완료탁송","테슬라서비스센터탁송"],["테슬라서비스센터탁송예약","테슬라서비스센터탁송"],["테슬라서비스센터탁송요금조회","테슬라서비스센터탁송"],["랜드로버서비스센터입고탁송","랜드로버서비스센터탁송"],["랜드로버서비스센터출고탁송","랜드로버서비스센터탁송"],["랜드로버서비스센터수리완료탁송","랜드로버서비스센터탁송"],["랜드로버서비스센터탁송예약","랜드로버서비스센터탁송"],["랜드로버서비스센터탁송요금조회","랜드로버서비스센터탁송"],["롤스로이스서비스센터입고탁송","롤스로이스서비스센터탁송"],["롤스로이스서비스센터출고탁송","롤스로이스서비스센터탁송"],["롤스로이스서비스센터수리완료탁송","롤스로이스서비스센터탁송"],["롤스로이스서비스센터탁송예약","롤스로이스서비스센터탁송"],["롤스로이스서비스센터탁송요금조회","롤스로이스서비스센터탁송"],["대형트럭서비스센터입고탁송","대형트럭서비스센터탁송"],["대형트럭서비스센터출고탁송","대형트럭서비스센터탁송"],["대형트럭서비스센터수리완료탁송","대형트럭서비스센터탁송"],["대형트럭서비스센터탁송예약","대형트럭서비스센터탁송"],["대형트럭서비스센터탁송요금조회","대형트럭서비스센터탁송"],["상용차서비스센터입고탁송","상용차서비스센터탁송"],["상용차서비스센터출고탁송","상용차서비스센터탁송"],["상용차서비스센터수리완료탁송","상용차서비스센터탁송"],["상용차서비스센터탁송예약","상용차서비스센터탁송"],["상용차서비스센터탁송요금조회","상용차서비스센터탁송"],["화물차서비스센터입고탁송","화물차서비스센터탁송"],["화물차서비스센터출고탁송","화물차서비스센터탁송"],["화물차서비스센터수리완료탁송","화물차서비스센터탁송"],["화물차서비스센터탁송예약","화물차서비스센터탁송"],["화물차서비스센터탁송요금조회","화물차서비스센터탁송"],["대형화물차서비스센터입고탁송","대형화물차서비스센터탁송"],["대형화물차서비스센터출고탁송","대형화물차서비스센터탁송"],["대형화물차서비스센터수리완료탁송","대형화물차서비스센터탁송"],["대형화물차서비스센터탁송예약","대형화물차서비스센터탁송"],["대형화물차서비스센터탁송요금조회","대형화물차서비스센터탁송"],["현대상용차서비스센터입고탁송","현대상용차서비스센터탁송"],["현대상용차서비스센터출고탁송","현대상용차서비스센터탁송"],["현대상용차서비스센터수리완료탁송","현대상용차서비스센터탁송"],["현대상용차서비스센터탁송예약","현대상용차서비스센터탁송"],["현대상용차서비스센터탁송요금조회","현대상용차서비스센터탁송"],["현대트럭서비스센터입고탁송","현대트럭서비스센터탁송"],["현대트럭서비스센터출고탁송","현대트럭서비스센터탁송"],["현대트럭서비스센터수리완료탁송","현대트럭서비스센터탁송"],["현대트럭서비스센터탁송예약","현대트럭서비스센터탁송"],["현대트럭서비스센터탁송요금조회","현대트럭서비스센터탁송"],["현대엑시언트서비스센터입고탁송","현대엑시언트서비스센터탁송"],["현대엑시언트서비스센터출고탁송","현대엑시언트서비스센터탁송"],["현대엑시언트서비스센터수리완료탁송","현대엑시언트서비스센터탁송"],["현대엑시언트서비스센터탁송예약","현대엑시언트서비스센터탁송"],["현대엑시언트서비스센터탁송요금조회","현대엑시언트서비스센터탁송"],["현대파비스서비스센터입고탁송","현대파비스서비스센터탁송"],["현대파비스서비스센터출고탁송","현대파비스서비스센터탁송"],["현대파비스서비스센터수리완료탁송","현대파비스서비스센터탁송"],["현대파비스서비스센터탁송예약","현대파비스서비스센터탁송"],["현대파비스서비스센터탁송요금조회","현대파비스서비스센터탁송"],["타타대우서비스센터입고탁송","타타대우서비스센터탁송"],["타타대우서비스센터출고탁송","타타대우서비스센터탁송"],["타타대우서비스센터수리완료탁송","타타대우서비스센터탁송"],["타타대우서비스센터탁송예약","타타대우서비스센터탁송"],["타타대우서비스센터탁송요금조회","타타대우서비스센터탁송"],["타타대우모빌리티서비스센터입고탁송","타타대우모빌리티서비스센터탁송"],["타타대우모빌리티서비스센터출고탁송","타타대우모빌리티서비스센터탁송"],["타타대우모빌리티서비스센터수리완료탁송","타타대우모빌리티서비스센터탁송"],["타타대우모빌리티서비스센터탁송예약","타타대우모빌리티서비스센터탁송"],["타타대우모빌리티서비스센터탁송요금조회","타타대우모빌리티서비스센터탁송"],["대우트럭서비스센터입고탁송","대우트럭서비스센터탁송"],["대우트럭서비스센터출고탁송","대우트럭서비스센터탁송"],["대우트럭서비스센터수리완료탁송","대우트럭서비스센터탁송"],["대우트럭서비스센터탁송예약","대우트럭서비스센터탁송"],["대우트럭서비스센터탁송요금조회","대우트럭서비스센터탁송"],["볼보트럭서비스센터입고탁송","볼보트럭서비스센터탁송"],["볼보트럭서비스센터출고탁송","볼보트럭서비스센터탁송"],["볼보트럭서비스센터수리완료탁송","볼보트럭서비스센터탁송"],["볼보트럭서비스센터탁송예약","볼보트럭서비스센터탁송"],["볼보트럭서비스센터탁송요금조회","볼보트럭서비스센터탁송"],["벤츠트럭서비스센터입고탁송","벤츠트럭서비스센터탁송"],["벤츠트럭서비스센터출고탁송","벤츠트럭서비스센터탁송"],["벤츠트럭서비스센터수리완료탁송","벤츠트럭서비스센터탁송"],["벤츠트럭서비스센터탁송예약","벤츠트럭서비스센터탁송"],["벤츠트럭서비스센터탁송요금조회","벤츠트럭서비스센터탁송"],["스카니아서비스센터입고탁송","스카니아서비스센터탁송"],["스카니아서비스센터출고탁송","스카니아서비스센터탁송"],["스카니아서비스센터수리완료탁송","스카니아서비스센터탁송"],["스카니아서비스센터탁송예약","스카니아서비스센터탁송"],["스카니아서비스센터탁송요금조회","스카니아서비스센터탁송"],["만트럭서비스센터입고탁송","만트럭서비스센터탁송"],["만트럭서비스센터출고탁송","만트럭서비스센터탁송"],["만트럭서비스센터수리완료탁송","만트럭서비스센터탁송"],["만트럭서비스센터탁송예약","만트럭서비스센터탁송"],["만트럭서비스센터탁송요금조회","만트럭서비스센터탁송"],["이베코서비스센터입고탁송","이베코서비스센터탁송"],["이베코서비스센터출고탁송","이베코서비스센터탁송"],["이베코서비스센터수리완료탁송","이베코서비스센터탁송"],["이베코서비스센터탁송예약","이베코서비스센터탁송"],["이베코서비스센터탁송요금조회","이베코서비스센터탁송"],["대형버스서비스센터입고탁송","대형버스서비스센터탁송"],["대형버스서비스센터출고탁송","대형버스서비스센터탁송"],["대형버스서비스센터수리완료탁송","대형버스서비스센터탁송"],["대형버스서비스센터탁송예약","대형버스서비스센터탁송"],["대형버스서비스센터탁송요금조회","대형버스서비스센터탁송"]]){assert.ok(centerBooking.find(to),to);assert.equal(centerBooking.find(q),centerBooking.find(to),q);}
for(const q of ['서울BMW서비스센터출고탁송','BMW서비스센터기사모집','현대블루핸즈정비방법'])assert.equal(centerBooking.find(q),null,q);
assert.ok(centerBooking.brandBooking('BMW서비스센터탁송','수입차').includes('id="center-brand-handover-20261216"'));
assert.ok(read('service/taksong/index.html').includes('id="center-io-handover-20261216"'));
console.log('PASS service center exact booking aliases and handover');

// Bounded nationwide grammar: source-region representative checks and all rules at 17 provinces.
const combinedFiles=fs.readdirSync(path.join(root,'data/legal-regions')).filter(n=>/^\d{2}\.json$/.test(n));assert.equal(combinedFiles.length,17);
const combinedDocs=combinedFiles.map(n=>JSON.parse(read('data/legal-regions/'+n)));
const combinedRows=combinedDocs.flatMap(d=>d.full_names).filter(n=>!n.endsWith('(직할)')).map((full_name,i)=>({full_name,name:full_name.split(' ').at(-1),level:full_name.includes(' ')?full_name.slice(-1):'시도',slug:'combined-'+i})).filter(r=>['시도','시','군','구','읍','면','동','리'].includes(r.level));
const combinedEngine=require('../lib/nationwide-locality-explorer.js').createNationwideLocalityExplorer({regions:combinedRows,servicePath:(r,k)=>'/'+k+'/'+r.slug+'/'});
assert.equal(combinedEngine.combinedBookingActionCount,8);
const combinedTerms=[["카드대리운전","daeri"],["신용카드대리운전","daeri"],["체크카드대리운전","daeri"],["카드결제대리운전","daeri"],["법인카드대리운전","daeri"],["24시카드대리운전","daeri"],["24시신용카드대리운전","daeri"],["24시체크카드대리운전","daeri"],["24시카드결제대리운전","daeri"],["24시법인카드대리운전","daeri"],["24시간카드대리운전","daeri"],["24시간신용카드대리운전","daeri"],["24시간체크카드대리운전","daeri"],["24시간카드결제대리운전","daeri"],["24시간법인카드대리운전","daeri"],["야간카드대리운전","daeri"],["야간신용카드대리운전","daeri"],["야간체크카드대리운전","daeri"],["야간카드결제대리운전","daeri"],["야간법인카드대리운전","daeri"],["심야카드대리운전","daeri"],["심야신용카드대리운전","daeri"],["심야체크카드대리운전","daeri"],["심야카드결제대리운전","daeri"],["심야법인카드대리운전","daeri"],["새벽카드대리운전","daeri"],["새벽신용카드대리운전","daeri"],["새벽체크카드대리운전","daeri"],["새벽카드결제대리운전","daeri"],["새벽법인카드대리운전","daeri"],["장거리카드대리운전","daeri"],["장거리신용카드대리운전","daeri"],["장거리체크카드대리운전","daeri"],["장거리카드결제대리운전","daeri"],["장거리법인카드대리운전","daeri"],["골프장대리운전","daeri"],["골프장왕복대리운전","daeri"],["골프장일일기사","daeri"],["법인대리운전","daeri"],["단체대리운전","daeri"],["프리미엄대리운전","daeri"],["고급대리운전","daeri"],["수행기사","daeri"],["일일기사","daeri"],["출퇴근일일기사","daeri"],["호텔대리운전","daeri"],["리조트대리운전","daeri"],["펜션대리운전","daeri"],["음식점대리운전","daeri"],["서비스센터입고탁송","taksong"],["서비스센터출고탁송","taksong"],["정비소입고탁송","taksong"],["수리완료탁송","taksong"],["블루핸즈입고탁송","taksong"],["블루핸즈출고탁송","taksong"],["오토큐입고탁송","taksong"],["오토큐출고탁송","taksong"],["국산차탁송","taksong"],["수입차탁송","taksong"],["전기차탁송","taksong"],["중고차탁송","taksong"],["매매단지탁송","taksong"],["경매장탁송","taksong"],["수출차량탁송","taksong"],["렌터카탁송","taksong"],["렌트카탁송","taksong"],["사고대차탁송","taksong"],["렌터카회수탁송","taksong"],["캐피탈반납차탁송","taksong"],["공항탁송","taksong"],["화물차탁송","taksong"],["대형트럭탁송","taksong"],["특수차탁송","taksong"],["특장차탁송","taksong"],["윙바디탁송","taksong"],["냉동탑차탁송","taksong"],["탱크로리탁송","taksong"],["덤프트럭탁송","taksong"],["고소작업차탁송","taksong"],["캠핑카탁송","taksong"],["자동차검사소탁송","taksong"],["구조변경검사탁송","taksong"],["1톤화물차탁송","taksong"],["2점5톤화물차탁송","taksong"],["3점5톤화물차탁송","taksong"],["5톤화물차탁송","taksong"],["8톤화물차탁송","taksong"],["11톤화물차탁송","taksong"],["25톤화물차탁송","taksong"]],combinedActions=[["전화예약",false],["예약",false],["요금조회",true],["비용조회",true],["전화번호",false],["연락처",false],["금액",true],["금액조회",true]];

// Explicit expected tourism and business phrases; deduplicate overlapping legacy terms
// while exercising all distinct supported expressions in all 17 real provinces.
const expectedCombined=new Map(combinedTerms);
const activityPlaces=["숙박시설","관광호텔","호텔","모텔","리조트","콘도","풀빌라","팬션","펜션","음식점","맛집","횟집","장어집","카페","계곡","관광지","항구","골프장","캠핑장","오토캠핑장","글램핑장","글램핑","야영지","해수욕장","축제"];
const businessPlaces=["산업단지","공단","물류센터","복합물류센터","자동차경매장","중고차경매장","경매장","중고차매매단지","매매단지","매매상사","자동차매매상사","수출단지","중고차수출단지","수출업체","항만","폐차장","자동차폐차장","폐차업체","정비소","공업사","자동차서비스센터","서비스센터","정비센터","렌터카","렌트카","리스반납","장기렌터카반납"];
for(const category of activityPlaces)for(const [term,kind] of [['대리운전','daeri'],['대리','daeri'],['자동차탁송','taksong'],['차량탁송','taksong'],['탁송','taksong']])expectedCombined.set(category+term,kind);
for(const category of businessPlaces)for(const term of ['자동차탁송','차량탁송','탁송'])expectedCombined.set(category+term,'taksong');
assert.equal(expectedCombined.size,286);
assert.equal(combinedEngine.combinedBookingTermCount,expectedCombined.size);
combinedTerms.splice(0,combinedTerms.length,...expectedCombined);
let regionalChecks=0;for(const region of combinedRows){for(const [term,kind,quote] of [['야간신용카드대리운전전화예약','daeri',false],['서비스센터출고탁송비용조회','taksong',true]]){const hit=combinedEngine.resolveCombinedBooking(region.full_name+term);assert.ok(hit,region.full_name+term);assert.equal(hit.region.full_name,region.full_name);assert.equal(hit.kind,kind);assert.equal(hit.quote,quote);regionalChecks++;}}
for(const doc of combinedDocs){for(const [term,kind] of combinedTerms)for(const [action,quote] of combinedActions){const hit=combinedEngine.resolve(doc.province+term+action);assert.ok(hit,doc.province+term+action);assert.equal(hit.region.full_name,doc.province);assert.equal(hit.kind,kind);assert.equal(hit.quote,quote);assert.equal(hit.url,quote?combinedEngine.estimateUrl(hit.region,kind):hit.canonical+(['전화번호','연락처'].includes(action)?'#regional-contact-price-20261230':'#local-service-booking'));}}
for(const q of ['광주야간신용카드대리운전전화예약','중구서비스센터출고탁송비용조회','없는지역서비스센터출고탁송비용조회','서울특별시 야간카드대리운전기사모집','전국야간카드대리운전전화예약'])assert.equal(combinedEngine.resolveCombinedBooking(q),null,q);
console.log('PASS nationwide combined booking grammar: '+regionalChecks+' representative locality checks, '+(combinedDocs.length*combinedTerms.length*combinedActions.length)+' province grammar checks');

// The generic combined matcher must not activate the legacy long-distance rewrite.
const combinedGuard=combinedEngine.resolve('강원특별자치도 정선군 장거리법인카드대리운전요금조회');
assert.equal(combinedGuard.combinedBooking,true);
assert.equal(combinedGuard.quote,true);
const ordinaryLongGuard=combinedEngine.resolve('강원특별자치도 정선군 장거리대리운전요금');
assert.ok(ordinaryLongGuard&&!ordinaryLongGuard.combinedBooking);
assert.ok(read('server.js').includes('!exactAdministrativeIntent.combinedBooking&&/^(?:장거리|시외|지역)/'));

// Ambiguous combined booking keeps the original intent until an exact locality is chosen.
for(const [q,kind,term] of [['광주야간신용카드대리운전전화예약','daeri','야간신용카드대리운전전화예약'],['중구서비스센터출고탁송비용조회','taksong','서비스센터출고탁송비용조회']]){const hit=combinedEngine.combinedBookingChoices(q);assert.ok(hit&&hit.candidates.length>=2,q);assert.equal(hit.kind,kind);assert.equal(hit.term,term);for(const candidate of hit.candidates){assert.ok(candidate.query.endsWith(term));const exact=combinedEngine.resolveCombinedBooking(candidate.query);assert.equal(exact.region.full_name,candidate.name);assert.equal(exact.kind,kind);}}
assert.equal(combinedEngine.combinedBookingChoices('서울특별시 강남구 야간신용카드대리운전전화예약'),null);
for(const [input,term] of [['2.5','2점5'],['3.5','3점5'],['25','25']]){const hit=combinedEngine.resolveCombinedBooking('서울특별시 '+input+'톤화물차탁송예약');assert.equal(hit.term,term+'톤화물차탁송예약');}
console.log('PASS combined locality disambiguation and decimal tonnage preservation');

// Core booking actions extend the existing regional resolver without replacing legacy reservations.
assert.equal(combinedEngine.coreBookingTermCount,59);assert.equal(combinedEngine.coreBookingActionCount,7);
for(const doc of combinedDocs){for(const [term,kind] of [['대리운전','daeri'],['24시간대리운전','daeri'],['새벽장거리대리운전','daeri'],['출퇴근대리운전','daeri'],['자동차탁송','taksong'],['24시자동차탁송','taksong'],['야간장거리탁송','taksong']])for(const [action,quote] of [['전화예약',false],['요금조회',true],['비용조회',true],['전화번호',false],['연락처',false],['금액',true],['금액조회',true]]){const hit=combinedEngine.resolveCombinedBooking(doc.province+term+action);assert.ok(hit,doc.province+term+action);assert.equal(hit.region.full_name,doc.province);assert.equal(hit.kind,kind);assert.equal(hit.quote,quote);}}
assert.equal(combinedEngine.resolveCombinedBooking('서울특별시 24시탁송예약'),null);
assert.equal(combinedEngine.resolve('서울특별시 24시탁송예약').url,combinedEngine.resolve('서울특별시 24시탁송').url);
const coreChoice=combinedEngine.combinedBookingChoices('중구24시대리운전전화예약');assert.ok(coreChoice.candidates.length>=2);assert.ok(coreChoice.candidates.every(c=>c.query.endsWith('24시대리운전전화예약')));
console.log('PASS core regional booking actions across all provinces');

// Fare-first mountain page and actual visible cycling vehicle illustrations.
const mountainFirst=read('설악산탁송/index.html');assert.ok(mountainFirst.indexOf('id="original-mountain-fare-visual"')<mountainFirst.indexOf('id="mountain-route-fare-table-202611"'));assert.ok(mountainFirst.indexOf('id="mountain-route-fare-table-202611"')<mountainFirst.indexOf('id="seoraksan-booking-20261214"'));
const outdoorVisualAssets=["/assets/cycling-routes/visual-national-20261217.svg","/assets/cycling-routes/visual-hangang-20261217.svg","/assets/cycling-routes/visual-namhangang-20261217.svg","/assets/cycling-routes/visual-saejae-20261217.svg","/assets/cycling-routes/visual-nakdonggang-20261217.svg","/assets/cycling-routes/visual-bukhangang-20261217.svg","/assets/cycling-routes/visual-geumgang-20261217.svg","/assets/cycling-routes/visual-ocheon-20261217.svg","/assets/cycling-routes/visual-yeongsan-20261217.svg","/assets/cycling-routes/visual-seomjin-20261217.svg","/assets/cycling-routes/visual-east-gangwon-20261217.svg","/assets/cycling-routes/visual-east-gyeongbuk-20261217.svg","/assets/cycling-routes/visual-jeju-20261217.svg","/assets/cycling-routes/visual-baekdu-20261217.svg","/assets/cycling-routes/vehicle-handover-20261217.svg"];const outdoorVisualPolicy=require('../lib/visual-policy.js');for(const asset of outdoorVisualAssets){assert.ok(outdoorVisualPolicy.isSafeVisual(asset),asset);assert.ok(read(asset.slice(1)).includes('<svg'),asset);}
for(const p of ["special/cycling-trail-transport/index.html","route-taksong/index.html"]){const page=read(p);for(const asset of outdoorVisualAssets)assert.ok(page.includes('src="'+asset+'"'),p+' '+asset);assert.ok(page.includes('id="cycling-vehicle-handover-visual-20261217"'));}
for(const p of ["special/national-cycling-tour/index.html","route-taksong/courses/eastcoast/index.html","route-taksong/courses/nakdonggang/index.html","route-taksong/courses/geumgang/index.html","route-taksong/courses/ocheon/index.html","route-taksong/courses/yeongsan/index.html","route-taksong/courses/seomjin/index.html"]){const page=read(p);assert.ok(page.includes('src="/assets/cycling-routes/vehicle-handover-20261217.svg"'),p);assert.ok(page.includes('실제 고객 차량 사진이 아닙니다'),p);}
console.log('PASS mountain fare first and 14 course-specific vehicle diagrams');

const jiriFareFirst=read('지리산탁송/index.html');assert.ok(jiriFareFirst.indexOf('id="original-mountain-fare-visual"')<jiriFareFirst.indexOf('id="mountain-route-fare-table-202611"'));assert.ok(jiriFareFirst.indexOf('id="mountain-route-fare-table-202611"')<jiriFareFirst.indexOf('id="jirisan-traverse-abbreviations-20261106"'));assert.ok(jiriFareFirst.indexOf('id="mountain-route-fare-table-202611"')<jiriFareFirst.indexOf('id="jirisan-booking-20261214"'));

// Exact river cycling queries share their dedicated fare-first landing page.
for(const [slug,name,id] of [["yeongsan","영산강","yeongsan-owner-fares-20261128"],["geumgang","금강","outdoor-course-fare-20261216"],["seomjin","섬진강","seomjin-owner-fares-20261128"]]){const page=read('route-taksong/courses/'+slug+'/index.html');const fare=page.indexOf('id="'+id+'"');assert.ok(fare>0&&fare<page.indexOf('id="smart24-course-menu-20261128"')&&fare<page.indexOf('id="outdoor-course-booking-20261216"'),name);assert.equal((page.match(/<h1\b/g)||[]).length,1,name);for(const tail of ['','탁송','탁송요금표','탁송예약']){const q=name+'길자전거종주'+tail;assert.equal(keyword.resolve(q).url,'/route-taksong/courses/'+slug+'/',q);}}

// Mobile outdoor fare images: retain original fares and use high contrast.
for(const [q,image] of [['설악산탁송요금표','/assets/seoraksan-taksong-fares.svg'],['지리산탁송요금표','/assets/jirisan-taksong-fares.svg'],['영산강길자전거종주','/assets/cycling-routes/yeongsan-taksong.svg'],['금강길자전거종주','/assets/cycling-routes/geumgang-taksong.svg'],['섬진강길자전거종주','/assets/cycling-routes/seomjin-taksong.svg']]){assert.equal(keyword.resolve(q).image,image,q);const svg=read(image.slice(1));assert.ok(svg.includes('1811-4294'));assert.ok(!/fill="#(?:ffdf57|fff04b|ffe474)"/i.test(svg));}
assert.ok(!read('lib/keyword-card-expansion.js').includes('fill="#fff04b"'));
