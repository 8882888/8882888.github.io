'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:39876';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const width of [320,360,390,430,600,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});
  let historyCalls=0;
  await page.route('**/api/public-rides',route=>{historyCalls++;const today=new Date().toISOString().slice(0,10);return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(Array.from({length:90},(_,i)=>({date:today,departure:'테스트 출발 '+i,destination:'테스트 도착',fare:'10,000원'})).concat([{date:today,departure:'010-1234-5678',destination:'비공개 검증',fare:'10,000원'},{date:today,departure:'누락 요금 검증',destination:'테스트 도착',fare:''}]))});});
  const response=await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  assert.equal(response.status(),200);
  assert.equal(await page.locator('h1').count(),1);
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://jeongukdaeri.kr/');
  await page.waitForLoadState('load');
  const kakao=page.locator('.header-kakao-button');
  assert.equal(await kakao.getAttribute('href'),'https://open.kakao.com/o/sGV88r7h');
  assert.equal(await kakao.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0),true,'Kakao image must load');
  assert.ok((await kakao.boundingBox()).height>=44);
  assert.equal(await page.locator('#core-services-v2 .cards>a').count(),11);
  for(const href of ['/special/24-hour-service/','/service/heavy-truck-taksong/']){
   const card=page.locator('#core-services-v2 .cards>a[href="'+href+'"]');
   assert.equal(await card.count(),1);
   assert.equal(await card.isVisible(),true);
   assert.ok((await card.boundingBox()).height>=44);
  }
  const sticky=page.locator('.homepage-one-tap-call');
  assert.equal(await sticky.getAttribute('href'),'tel:18114294');
  assert.equal(await sticky.isVisible(),width<=767);
  if(width<=767){assert.equal(await sticky.evaluate(el=>getComputedStyle(el).position),'fixed');assert.ok((await sticky.boundingBox()).height>=60);}
  const cardService=page.locator('#core-services-v2 .cards>a[href="/service/card-daeri/"]');
  assert.equal(await cardService.count(),1);
  assert.equal(await cardService.isVisible(),true);
  assert.match(await cardService.innerText(),/신용카드·체크카드/);
  assert.ok((await cardService.boundingBox()).height>=44);
  assert.equal(await page.locator('#core-services-v2 .cards>a[href="/service/corporate/"]').count(),1);
  const layout=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,links:document.querySelectorAll('a').length,headings:document.querySelectorAll('h1,h2,h3').length}));
  assert.ok(layout.scroll<=layout.viewport+2,JSON.stringify(layout));
  console.log('MOBILE_LAYOUT '+JSON.stringify({width,...layout}));
  assert.equal(await page.locator('.mobile-consult-actions a[href="tel:18114294"]').isVisible(),true);
  const consultationLinks=page.locator('.mobile-consult-actions a');
  assert.equal(await consultationLinks.count(),2);
  for(let i=0;i<2;i++){const b=await consultationLinks.nth(i).boundingBox();assert.ok(b&&b.height>=44&&b.width>=110,'mobile touch target '+width+' '+JSON.stringify(b));}
  console.log('TOUCH_TARGETS_PASS '+width);
  assert.equal(await page.locator('#mobile-direct-image-priority img').count(),3);
  if(width<=767)assert.equal(await page.locator('.top-nav-inner').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(/\s+/).length),2);
  assert.equal(await page.locator('#ride-history-rows tr').count(),1);
  assert.equal(historyCalls,0,'history must not load at first paint');
  await page.locator('#ride-history').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.getElementById('ride-search-status')?.textContent.includes('검색 결과'));
  assert.equal(historyCalls,1);
  const disclosure=page.locator('#homepage-traffic-operator-details');
  assert.equal(await disclosure.evaluate(el=>el.open),false);
  await disclosure.locator('summary').click();
  assert.equal(await page.locator('#traffic-call-trigger').isVisible(),true);
  assert.ok((await page.locator('#traffic-call-trigger').innerText()).includes('전화클릭'));
  await disclosure.locator('summary').click();
  assert.equal(await page.locator('#traffic-call-trigger').isVisible(),false);
  assert.equal(await page.locator('#ride-history-rows tr').count(),80);
  assert.ok(!(await page.locator('#ride-history-rows').textContent()).includes('010-1234-5678'));
  await page.locator('#ride-search').fill('누락 요금 검증');
  assert.ok((await page.locator('#ride-history-rows').textContent()).includes('공개 가능한 완료 운행 기록이 없습니다.'));
  await page.locator('#ride-search').fill('테스트 출발 89');
  assert.equal(await page.locator('#ride-history-rows tr').count(),1);
  assert.ok((await page.locator('#ride-history-rows').textContent()).includes('테스트 출발 89'));
  await page.locator('#ride-search-clear').click();
  assert.equal(await page.locator('#ride-history-rows tr').count(),80);
  await page.screenshot({path:'/tmp/homepage-v2-'+width+'.png',fullPage:true});
  await page.locator('#homepage-fare-form [name=from]').fill('서울특별시');
  await page.locator('#homepage-fare-form [name=to]').fill('부산광역시');
  for(const service of ['daeri','taksong']){
   await page.locator('#homepage-fare-form [name=service]').selectOption(service);
   // Intercept navigation before external fare calculation; verify the actual submitted URL.
   await page.route('**/fare/?**',route=>route.fulfill({status:200,contentType:'text/html',body:'<html><body>local submission test</body></html>'}));
   await Promise.all([page.waitForURL(u=>u.pathname==='/fare/'&&u.searchParams.get('service')===service),page.locator('#homepage-fare-form button').click()]);
   const u=new URL(page.url());assert.equal(u.searchParams.get('from'),'서울특별시');assert.equal(u.searchParams.get('to'),'부산광역시');assert.equal(u.searchParams.get('auto'),'1');
   assert.ok(await page.evaluate(()=>sessionStorage.getItem('smart24_explicit_quote_submit')));
   await page.goto(base+'/',{waitUntil:'domcontentloaded'});
   await page.locator('#homepage-fare-form [name=from]').fill('서울특별시');
   await page.locator('#homepage-fare-form [name=to]').fill('부산광역시');
  }
  const locality=page.locator('#nationwide-live-query-20261107');
  await locality.fill('부산광역시 해운대구');
  const suggestions=page.locator('#nationwide-live-results-20261107 a');
  await suggestions.first().waitFor({timeout:15000});
  assert.ok(await suggestions.count()>0);
  console.log('REGION_SUGGEST '+JSON.stringify({width,count:await suggestions.count()}));
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
