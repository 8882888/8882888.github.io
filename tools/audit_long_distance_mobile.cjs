'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMART24_AUDIT_BASE||'https://jeongukdaeri.kr').replace(/\/$/,'');
const from='서울 강남구',to='부산 해운대구';
async function run(){
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 let passed=0;
 try{
  for(const width of [360,390,430]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,extraHTTPHeaders:{'x-smart24-monitor':'github-health-probe'}});
   try{
    const page=await context.newPage();
    // Never submit analytics writes or real booking/quote requests from synthetic tests.
    await page.route('**/rest/v1/rpc/**',r=>r.abort());
    for(const kind of ['daeri','taksong']){
     const route='/service/long-distance-'+kind+'/';
     const response=await page.goto(base+route+'?internal=1',{waitUntil:'domcontentloaded',timeout:40000});
     assert.equal(response?.status(),200,route+' HTTP');
     const call=page.locator('#long-distance-first-call-20261207');
     assert.equal(await call.count(),1);
     assert.equal(await call.getAttribute('href'),'tel:18114294');
     const box=await call.boundingBox();
     assert.ok(box&&box.x>=0&&box.x+box.width<=width+1&&box.y>=0&&box.y+box.height<=844&&box.height>=64,route+' first-screen phone '+JSON.stringify(box));
     await call.evaluate(a=>a.addEventListener('click',e=>{e.preventDefault();a.dataset.auditTap='yes'},{capture:true,once:true}));
     await call.tap();
     assert.equal(await call.getAttribute('data-audit-tap'),'yes');
     const card=page.locator('#keyword-intent-dynamic-image');
     if(kind==='taksong')assert.equal(await card.count(),1,'Original keyword image remains available');
     if(await card.count())assert.ok(await page.evaluate(()=>Boolean(document.querySelector('#long-distance-direct-quote-20261207').compareDocumentPosition(document.querySelector('#keyword-intent-dynamic-image'))&Node.DOCUMENT_POSITION_FOLLOWING)),'Keyword card must follow direct booking section');
     const form=page.locator('#long-distance-direct-quote-20261207 form');
     assert.equal(await form.locator('input[name=service]').getAttribute('value'),kind);
     await form.locator('input[name=from]').fill(from);
     await form.locator('input[name=to]').fill(to);
     await Promise.all([page.waitForURL(u=>u.pathname==='/fare/',{waitUntil:'domcontentloaded',timeout:30000}),form.locator('button[type=submit]').tap()]);
     const url=new URL(page.url());
     for(const [key,value] of Object.entries({service:kind,from,to}))assert.equal(url.searchParams.get(key),value);
     assert.equal(await page.locator('#service').inputValue(),kind);
     assert.equal(await page.locator('#from').inputValue(),from);
     assert.equal(await page.locator('#to').inputValue(),to);
     assert.equal(await page.locator('#result').isVisible(),false,'No automatic road quote on prefill-only navigation');
     console.log('LONG_DISTANCE_MOBILE_PASS',kind,width,'first screen phone, touch, quote route and prefills');
     passed++;
    }
   }finally{await context.close()}
  }
 }finally{await browser.close()}
 assert.equal(passed,6);
 console.log('PASS 6 long distance mobile journeys; no actual carrier calls or distance API quotes');
}
run().catch(e=>{console.error(e);process.exitCode=1});
