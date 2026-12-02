'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:39876';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const width of [360,390,1280]){
  const page=await browser.newPage({viewport:{width,height:844}});
  const response=await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  assert.equal(response.status(),200);
  assert.equal(await page.locator('h1').count(),1);
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://jeongukdaeri.kr/');
  const layout=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,links:document.querySelectorAll('a').length,headings:document.querySelectorAll('h1,h2,h3').length}));
  assert.ok(layout.scroll<=layout.viewport+2,JSON.stringify(layout));
  console.log('MOBILE_LAYOUT '+JSON.stringify({width,...layout}));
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
