#!/usr/bin/env node
'use strict';
// Checks Chromium mobile touch events and phone link wiring, NOT a real carrier phone call.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),base=(process.env.SMART24_AUDIT_BASE||'https://jeongukdaeri.kr').replace(/\/$/,'');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
async function checkRelease(){
 const expected={'server.js':hash('server.js'),'index.html':hash('index.html')};
 const res=await fetch(base+'/health/seo.json?mobile_cta='+Date.now(),{signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});
 assert.equal(res.status,200,'Production health must respond');
 const d=await res.json();
 for(const [file,digest] of Object.entries(expected))assert.equal(d.deployment_hashes?.[file],digest,'Stale deployment: '+file);
 // This asset can change without server.js or index.html changing. Check the actual public response.
 const asset='assets/region-card-preview.js';
 const script=await fetch(base+'/'+asset+'?mobile_cta_revision='+Date.now(),{signal:AbortSignal.timeout(15000),headers:{'cache-control':'no-cache'}});
 assert.equal(script.status,200,'Production card script must respond');
 assert.match(script.headers.get('content-type')||'',/(?:javascript|ecmascript)/i,'Production card script MIME');
 const digest=crypto.createHash('sha256').update(Buffer.from(await script.arrayBuffer())).digest('hex');
 assert.equal(digest,hash(asset),'Stale deployment: '+asset);
 console.log('CARD_SCRIPT_REVISION_PASS',digest);
}
async function callLinkCount(page){return page.locator('#regional-header-consult-20261203 a[href^="tel:"]').count();}
async function run(){
 await checkRelease();
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 let nightPass=0,viewportRoutePass=0,shortcutPass=0;
 try{
  const cases=[
   {route:'/taksong/busan/',service:'taksong',regional:true},
   {route:'/daeri/ulsan/',service:'daeri',regional:true},
   {route:'/daeri/gyeongnam/',service:'daeri',regional:true},
   {route:'/daeri/jeju/',service:'daeri',regional:true},
   {route:'/taksong/jeju/',service:'taksong',regional:true,phone:'tel:18775245'},
   {route:'/daeri/gangwon/gangreung-si/',service:'daeri',regional:true},
   {route:'/daeri/daegu/',service:'daeri',regional:true},
   {route:'/reviews/history/?kind=taksong',service:'taksong'},
   {route:'/reviews/history/excel-0011/',detail:true}
  ];
  for(const width of [360,390,430]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   const page=await context.newPage();
   await page.goto(base+'/',{waitUntil:'domcontentloaded'});
   const homeCall=page.locator('header .header-call');
   assert.equal(await homeCall.getAttribute('href'),'tel:18114294');
   const box=await homeCall.boundingBox();
   assert(box && box.y>=0 && box.y+box.height<=844 && box.height>=58,'Home phone must fit in first screen');
   await homeCall.evaluate(link=>link.addEventListener('click',event=>{
    event.preventDefault();
    link.dataset.touchReceived='yes';
   },{capture:true,once:true}));
   await homeCall.tap();
   assert.equal(await homeCall.getAttribute('data-touch-received'),'yes');
   viewportRoutePass++;
   console.log('HOME_CALL_PASS',width);
   for(const id of ['homepage-fare-top','nationwide-live-locality-20261107']){
    await page.locator('.home-task-links a[href="#'+id+'"]').tap();
    await page.waitForFunction(id=>{
     const section=document.getElementById(id);
     const rect=section.getBoundingClientRect();
     return location.hash==='#'+id && rect.top>=-1 && rect.top<innerHeight/2;
    },id,{timeout:5000});
    shortcutPass++;
    console.log('HOME_SHORTCUT_PASS',width,id);
   }
   for(const item of cases){
    const resp=await page.goto(base+item.route,{waitUntil:'domcontentloaded',timeout:40000});
    assert.equal(resp?.status(),200,item.route+' HTTP');
    const selector=item.regional?'.regional-mobile-consult':'.review-mobile-booking-bar';
    assert.equal(await page.locator(item.regional?'.review-mobile-booking-bar':'.regional-mobile-consult').count(),0,item.route+' no competing fixed call bar');
    const nav=page.locator(selector);
    assert.equal(await nav.count(),1,item.route+' one mobile action bar');
    assert(await nav.isVisible(),item.route+' mobile bar visible');
    const links=nav.locator('a');
    assert.equal(await links.count(),2);
    const fare=links.nth(0),call=links.nth(1);
    const fareHref=await fare.getAttribute('href');
    const telHref=await call.getAttribute('href');
    assert(fareHref?.startsWith('/fare/?'),'fare path missing');
    if(item.service)assert(fareHref.includes('service='+item.service),'wrong service selection');
    assert.equal(telHref,item.phone||'tel:18114294','Wrong consultation number');
    for(const link of [fare,call]){
     const rect=await link.boundingBox();
     assert(rect&&rect.width>=110&&rect.height>=44,'touch area too small '+item.route+' '+JSON.stringify(rect));
     assert(rect.y>=0&&rect.y+rect.height<=844,'fixed link not fully in viewport');
    }
    if(item.regional){
     const top=page.locator('#regional-header-consult-20261203 a[href^="tel:"]');
     assert.equal(await top.count(),1,item.route+' one top phone link');
     assert.equal(await top.getAttribute('href'),item.phone||'tel:18114294');
     const box=await top.boundingBox();
     assert(box&&box.y>=0&&box.y+box.height<=844&&box.height>=64,item.route+' first-screen top phone');
     await page.evaluate(()=>{
      window.__topPhoneTapCount=0;
      document.querySelector('#regional-header-consult-20261203 a[href^="tel:"]').addEventListener('click',e=>{window.__topPhoneTapCount++;e.preventDefault()},{capture:true});
     });
     await top.tap();
     assert.equal(await page.evaluate(()=>window.__topPhoneTapCount),1,item.route+' top touch reaches phone link');
    }
    // Prevent telephone OS launch, then verify an actual Chromium touch tap delivered the click.
    await page.evaluate(selector=>{
     window.__smart24PhoneTapCount=0;
     document.querySelector(selector+' a[href^="tel:"]').addEventListener('click',event=>{
      window.__smart24PhoneTapCount++;
      event.preventDefault();
     },{capture:true});
    },selector);
    await call.tap();
    assert.equal(await page.evaluate(()=>window.__smart24PhoneTapCount),1,'touch tap did not reach phone link');
    // Navigate via the fare button and confirm it enters the real fare page.
    await fare.tap();
    await page.waitForURL(/\/fare\//,{timeout:15000});
    assert(page.url().includes('/fare/'),'fare tap did not navigate');
    viewportRoutePass++;
    console.log('MOBILE_CTA_PASS',width,item.route,telHref,fareHref);
   }
   {
    const regions=[
     ['서울','seoul'],
     ['부산','busan'],
     ['대구','daegu'],
     ['인천','incheon'],
     ['광주광역시','gwangju'],
     ['대전','daejeon'],
     ['울산','ulsan'],
     ['세종','sejong'],
     ['경기도','gyeonggi'],
     ['강원','gangwon'],
     ['충북','chungbuk'],
     ['충남','chungnam'],
     ['전북','jeonbuk'],
     ['전남','jeonnam'],
     ['경북','gyeongbuk'],
     ['경남','gyeongnam'],
     ['제주','jeju'],
     ['강릉','gangwon/gangreung-si']
    ];
    for(const [place,slug] of regions){
     const route='/daeri/'+slug+'/';
     for(const intent of ['야간','심야']){
      const query=place+' '+intent+' 대리운전';
      await page.goto(base+'/',{waitUntil:'domcontentloaded'});
      const form=page.locator('form[data-card-preview-form]').first();
      await form.locator('input[name="q"]').fill(query);
      await form.locator('button[type="submit"]').tap();
      const card=page.locator('[data-card-preview-output] .smart24-card-panel').first();
      const destination=card.locator('a').filter({visible:true});
      await card.waitFor();
      console.log('NIGHT_CARD_LINKS',query,await destination.evaluateAll(links=>links.map(a=>a.getAttribute('href'))));
      await card.locator('a[href="'+route+'"]').first().tap({timeout:10000});
      await page.waitForURL(base+route);
      assert.equal(await callLinkCount(page),1,query+' unique first-screen call');
      const call=page.locator('#regional-header-consult-20261203 a[href="tel:18114294"]');
      const box=await call.boundingBox();
      assert(box && box.y>=0 && box.y+box.height<=844 && box.height>=64 && box.width>=110,query+' visible first-screen phone');
      await call.evaluate(a=>a.addEventListener('click',e=>{e.preventDefault();a.dataset.nightTap='yes'},{once:true,capture:true}));
      await call.tap();
      assert.equal(await call.getAttribute('data-night-tap'),'yes');
      nightPass++;
      console.log('NIGHT_JOURNEY_PASS',query,route,width);
     }
    }
   }
   await context.close();
  }
 }finally{await browser.close()}
 assert.equal(viewportRoutePass,30,'All homepage and representative CTA viewport cases must complete');
 assert.equal(shortcutPass,6,'All first-screen shortcut taps must complete');
 assert.equal(nightPass,108,'All 18 regions × 2 intents × 3 mobile widths must complete');
 console.log('PASS: '+viewportRoutePass+' viewport-route CTA checks, '+shortcutPass+' shortcuts, '+nightPass+' nighttime search-to-call journeys. Native phone dialer/carrier connectivity not tested.');
}
run().catch(e=>{console.error('MOBILE_CTA_FAIL',e.stack||e);process.exitCode=1});
