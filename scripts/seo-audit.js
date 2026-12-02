#!/usr/bin/env node
'use strict';
const config=require('../data/seo-pages.json');
const priority=require('../data/priority-regions.json').pages;
const sitemapOwners=require('../data/sitemap-url-owners.json');
const {approvedDescription:approvedSoutheastDescription}=require('../lib/southeast-five-city-seo.cjs');
const {approvedDescription:approvedLocalityDescription}=require('../lib/southeast-five-locality-seo.cjs');
const {fetchSeoWithRetry}=require('./seo-audit-retry');
const base=new URL(process.argv[2]||'http://localhost:3000/');
const routes=[...new Set([...config.pages.map(p=>p.path),'/taksongdaeri/','/favicon.ico','/sitemap.xml','/robots.txt'])];
const rules=new Map(config.pages.map(p=>[p.path,p]));
const priorityByPath=new Map();
function content(html,tag){return [...html.matchAll(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag+'>','gi'))].map(m=>m[1].replace(/<[^>]*>/g,' ').trim())}
function attrs(s){return Object.fromEntries([...s.matchAll(/([a-z][a-z0-9-]*)\s*=\s*(["'])(.*?)\2/gi)].map(m=>[m[1].toLowerCase(),m[3]]))}
function elements(html,tag){return [...html.matchAll(new RegExp('<'+tag+'\\b[^>]*>','gi'))].map(m=>attrs(m[0]))}
async function inspect(route){
 const url=new URL(route,base),issues=[],out={route,url:url.href};
 try{
  const response=await fetchSeoWithRetry(url,{headers:{'user-agent':'Smart24-SEO-Audit/1.1'}});
  out.status=response.status;out.finalUrl=response.url;
  out.cacheControl=response.headers.get('cache-control')||'';
  if(['/robots.txt','/sitemap.xml'].includes(route)&&!/no-cache|no-store|must-revalidate/i.test(out.cacheControl))issues.push('Crawler discovery response may be stale: missing cache revalidation header');
  out.xRobotsTag=response.headers.get('x-robots-tag')||'';
  if(/\bnoindex\b/i.test(out.xRobotsTag))issues.push('X-Robots-Tag noindex');
  if(new URL(response.url).pathname!==url.pathname)issues.push('Unexpected redirect');

  if(!response.ok)issues.push('HTTP '+response.status);
  if(route==='/favicon.ico'){
   out.contentType=response.headers.get('content-type')||'';
   const bytes=new Uint8Array(await response.arrayBuffer());
   out.sizeBytes=bytes.byteLength;
   if(!/^image\/(?:x-icon|vnd\.microsoft\.icon|png)(?:\s*;|$)/i.test(out.contentType))issues.push('Invalid favicon MIME: '+out.contentType);
   if(bytes.byteLength<100)issues.push('Empty or tiny favicon: '+bytes.byteLength+' bytes');
   out.issues=issues;out.passed=!issues.length;return out;
  }
  const html=await response.text();
  if(route==='/robots.txt'){if(!/User-agent:/i.test(html))issues.push('Missing User-agent');if(/Disallow:\s*\/\s*(?:\r?\n|$)/i.test(html))issues.push('Root blocked')}
  else if(route==='/sitemap.xml'){
   if(!/<(?:urlset|sitemapindex)\b/i.test(html))issues.push('Invalid sitemap');
   out.sizeBytes=Buffer.byteLength(html,'utf8');
   out.urlCount=(html.match(/<url>/g)||[]).length;
   out.sitemapIndexCount=(html.match(/<sitemap>/g)||[]).length;
   if(out.sizeBytes>=10*1024*1024)issues.push('Naver sitemap size limit exceeded (10MB): '+out.sizeBytes);
   if(out.urlCount>=50000)issues.push('Naver sitemap URL limit exceeded (50000): '+out.urlCount);
   if(out.urlCount>500)issues.push('Focused sitemap should remain under 500 high-priority URLs: '+out.urlCount);
  }
  else {
   const titles=content(html,'title'),h1=content(html,'h1'),metas=elements(html,'meta'),links=elements(html,'link');
   const desc=metas.filter(m=>m.name==='description').map(m=>m.content||'');
   const robots=metas.filter(m=>m.name==='robots').map(m=>m.content||'');
   const canon=links.filter(m=>m.rel==='canonical').map(m=>m.href||'');
   const ld=[...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
   Object.assign(out,{title:titles[0]||'',description:desc[0]||'',h1:h1[0]||'',canonical:canon[0]||'',jsonLdCount:ld.length});
   if(titles.length!==1||!titles[0])issues.push('Expected one title');
   if(desc.length!==1||!desc[0])issues.push('Expected one description');
   if(h1.length!==1||!h1[0])issues.push('Expected one H1');
   if(canon.length!==1)issues.push('Expected one canonical');
   else try{const c=new URL(canon[0]);if(c.origin!==new URL(config.site).origin||c.pathname!==url.pathname)issues.push('Canonical mismatch')}catch{issues.push('Invalid canonical')}
   if(robots.some(x=>/\bnoindex\b/i.test(x)))issues.push('noindex');
   if(!ld.length)issues.push('Missing JSON-LD');
   ld.forEach((x,i)=>{try{JSON.parse(x)}catch{issues.push('Invalid JSON-LD '+i)}});
   const rule=rules.get(route)||{};
   if(rule.title&&titles[0]!==rule.title)issues.push('Title config mismatch');
   if(rule.description&&desc[0]!==rule.description)issues.push('Description config mismatch');
   if(rule.titleContains&&!String(titles[0]||'').includes(rule.titleContains))issues.push('Title keyword missing');
   if(rule.descriptionContains&&!String(desc[0]||'').includes(rule.descriptionContains))issues.push('Description keyword missing');
   const focus=priorityByPath.get(route);
   if(focus){
    if(!html.includes('id="priority-region-guide"'))issues.push('Missing priority region guide');
    if(!html.includes(focus.topic))issues.push('Missing distinct priority topic');
    if(!html.includes(focus.detail))issues.push('Missing distinct priority details');
    const firstSentence=focus.detail.split(/[.!?。]/)[0].trim();
    const bespokeMeta=(route==='/taksong/busan/'||route==='/taksong/busan/gijang-gun/');
    const metaSummary=focus.region==='울산광역시'&&focus.kind==='taksong'
      ?'지역별 인수·인계 위치와 출고 시각'
      :firstSentence.slice(0,16);
    // Bespoke city/county summaries may use equivalent landmarks instead of
    // duplicating the first source-record sentence verbatim.
    const bespokeFive=rule.description||approvedSoutheastDescription(focus.region,focus.kind)||approvedLocalityDescription(focus.region,focus.kind);
    // Explicit route config has the same precedence as production rendering.
    // Verify exact approved source copy for these independently reviewed city
    // snippets instead of forcing the obsolete, repeated priority topic text.
    if(bespokeFive
      ? String(desc[0]||'')!==bespokeFive
      : !String(desc[0]||'').includes(focus.topic)||
        (!bespokeMeta&&!String(desc[0]||'').includes(metaSummary)))
      issues.push('Meta description missing unique region service context');
    if(String(desc[0]||'').length>170)issues.push('Priority meta description is too long: '+desc[0].length);
    if(!html.includes('href="tel:18114294"'))issues.push('Missing consultation phone link');
    if(/<(?:h2|h3)>[^<]+(?:차량탁송 이용 목적|대리운전 이용 목적)<\/(?:h2|h3)>/.test(html))
      issues.push('Priority region still contains repetitive intent keyword list');

   }

  }
 }catch(e){issues.push('Request failed: '+e.message)}
 out.issues=issues;out.passed=!issues.length;return out;
}

(async()=>{
 const pages=[];
 for(const route of routes)pages.push(await inspect(route));
 const found=new Set();
 for(const kind of ['daeri','taksong']){
  const expected=priority.filter(x=>x.kind===kind);
  const hubRoute='/'+kind+'/';
  const hub=await fetch(new URL(hubRoute,base),{signal:AbortSignal.timeout(15000)});
  const html=await hub.text();
  const match=html.match(/<section id="priority-regions">([\s\S]*?)<\/section>/);
  const links=match?[...match[1].matchAll(/<a href="([^"]+)" data-region="([^"]+)"/g)].map(m=>({href:m[1],region:m[2]})):[];
  const hubIssues=[];
  if(links.length!==expected.length)hubIssues.push('Priority hub links '+links.length+'/'+expected.length);
  const map= new Map(links.map(x=>[x.region,x.href]));
  if(map.size!==links.length)hubIssues.push('Duplicate priority region links');
  for(const info of expected){
   const href=map.get(info.region);
   if(!href||!href.startsWith('/'+kind+'/')){hubIssues.push('Missing priority '+info.region);continue}
   if(found.has(href))hubIssues.push('Duplicate priority URL '+href);
   found.add(href);
   priorityByPath.set(href,info);
  }
  if(hubIssues.length)pages.push({route:hubRoute+'#priority-regions',passed:false,issues:hubIssues});
 }
 if(found.size!==priority.length)pages.push({route:'priority-regions',passed:false,issues:['Expected '+priority.length+' unique URLs, got '+found.size]});
 const daeriDiscovery=await fetch(new URL('/sitemap-daeri.xml',base),{signal:AbortSignal.timeout(30000)});
 const daeriXml=await daeriDiscovery.text();
 const daeriUrls=[...daeriXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 const expectedDaeriRegions=new Set(priority.filter(x=>x.kind==='daeri').map(x=>x.region));
 const travelGuides=require('../lib/daeri-travel-guides');
 const expectedTravelUrls=travelGuides.destinations.map(x=>new URL(travelGuides.pathFor(x),new URL(config.site)).href);
 // Include both curated 50-page batches in discovery expectations. The
 // province hubs stay 17; only unique municipality pages count as additions.
 const localFocus=[...require('../data/naver-regional-focus-50.json').priority,...require('../data/naver-regional-focus-next-50.json').priority,...require('../data/naver-regional-focus-third-50.json').priority];
 const selectedDaeri=new Set([
  ...priority.filter(x=>x.kind==='daeri'&&x.region.includes(' ')).map(x=>x.region),
  ...localFocus.filter(x=>x.kind==='daeri'&&x.region.includes(' ')).map(x=>x.region)
 ]);
 const expectedDaeriCount=1+17+selectedDaeri.size+expectedTravelUrls.length;
 const daeriIssues=[];
 if(daeriDiscovery.status!==200)daeriIssues.push('Driver sitemap HTTP '+daeriDiscovery.status);
 if(daeriUrls.length<expectedDaeriCount||daeriUrls.length>500)daeriIssues.push('Driver discovery sitemap count '+daeriUrls.length+' / minimum '+expectedDaeriCount+', maximum 500');
 if(new Set(daeriUrls).size!==daeriUrls.length)daeriIssues.push('Duplicate driver discovery URL');
 for(const p of found)if(p.startsWith('/daeri/')){
  const url=new URL(p,new URL(config.site)).href;
  if(daeriUrls.includes(url)!==(sitemapOwners[p]==='/sitemap-daeri.xml'))daeriIssues.push('Driver URL does not match assigned sitemap owner '+p);
 }
 for(const place of travelGuides.destinations){
  const route=travelGuides.pathFor(place),url=new URL(route,new URL(config.site)).href;
  if(daeriUrls.includes(url)!==(sitemapOwners[route]==='/sitemap-daeri.xml'))daeriIssues.push('Tourism-driver URL does not match assigned sitemap owner '+route);
 }
 pages.push({route:'/sitemap-daeri.xml',status:daeriDiscovery.status,urlCount:daeriUrls.length,issues:daeriIssues,passed:daeriIssues.length===0});
 const priorityRoute='/sitemap-priority.xml';
 const priorityResponse=await fetch(new URL(priorityRoute,base),{signal:AbortSignal.timeout(15000)});
 const priorityXml=await priorityResponse.text();
 const priorityUrls=[...priorityXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>decodeURI(m[1]));
 const expectedPriorityUrls=['/','/daeri/','/taksong/','/route-taksong/','/설악산탁송/','/지리산탁송/','/special/cycling-trail-transport/','/service/long-distance-taksong/','/fare/','/reviews/history/','/reviews/taksong/','/reviews/ride-record-stories/','/reviews/verified/','/routes/reviewed/','/region/daegu-daeri-taksong/','/blog/','/route-taksong/centers/','/travel/food-map/','/taksong/jeju/','/recruit/daeri/','/recruit/taksong/',...found].map(p=>decodeURI(new URL(p,new URL(config.site)).href));
 const priorityIssues=[];
 if(priorityResponse.status!==200)priorityIssues.push('Priority sitemap HTTP '+priorityResponse.status);
 if(!String(priorityResponse.headers.get('content-type')).includes('application/xml'))priorityIssues.push('Wrong sitemap content-type');
 if(!priorityXml.includes('<urlset'))priorityIssues.push('Missing XML urlset');
 if(priorityUrls.length<expectedPriorityUrls.length||priorityUrls.length>5000)priorityIssues.push('Unexpected priority sitemap coverage '+priorityUrls.length+' / minimum '+expectedPriorityUrls.length+', maximum 5000');
 if(new Set(priorityUrls).size!==priorityUrls.length)priorityIssues.push('Duplicate priority sitemap URLs');
 for(const url of expectedPriorityUrls){if(!priorityUrls.includes(url))priorityIssues.push('Missing priority URL '+url)}
 const robotsResponse=await fetch(new URL('/robots.txt',base),{signal:AbortSignal.timeout(15000)});
 const robotsText=await robotsResponse.text();
 if(!robotsText.includes('Sitemap: '+config.site+priorityRoute))priorityIssues.push('Priority sitemap missing from robots.txt');
 if(!priorityXml||Buffer.byteLength(priorityXml)>10000000)priorityIssues.push('Invalid sitemap size');
 pages.push({route:priorityRoute,status:priorityResponse.status,url:priorityResponse.url,urlCount:priorityUrls.length,issues:priorityIssues,passed:priorityIssues.length===0});
 const reviewedRoute='/sitemap-reviewed-routes.xml';
 const reviewedIssues=[];
 try{
  const response=await fetch(new URL(reviewedRoute,base),{signal:AbortSignal.timeout(15000),headers:{'user-agent':'Smart24-SEO-Audit/1.1'}});
  const xml=await response.text();
  const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  if(!response.ok)reviewedIssues.push('HTTP '+response.status);
  if(!/<urlset\b/.test(xml))reviewedIssues.push('Invalid reviewed sitemap XML');
  for(const route of ['/reviews/taksong/','/reviews/verified/','/reviews/ride-record-stories/','/routes/reviewed/']){
   const owner=sitemapOwners[route],url=new URL(route,new URL(config.site)).href;
   if(!owner)reviewedIssues.push('Missing sitemap owner registry entry '+route);
   else if(urls.includes(url)!==(owner===reviewedRoute))reviewedIssues.push('Review hub does not match assigned sitemap owner '+route);
  }
  if(new Set(urls).size!==urls.length)reviewedIssues.push('Duplicate reviewed sitemap URLs');
  if(!robotsText.includes('Sitemap: '+config.site+reviewedRoute))reviewedIssues.push('Reviewed sitemap missing from robots.txt');
  pages.push({route:reviewedRoute,status:response.status,urlCount:urls.length,issues:reviewedIssues,passed:reviewedIssues.length===0});
 }catch(error){pages.push({route:reviewedRoute,passed:false,issues:[String(error)]})}
 // Reproduce the main Naver crawler's view of the most valuable landing pages.
 for(const route of ['/special/seoraksan-transport/','/special/jirisan-transport/','/special/cycling-trail-transport/','/reviews/taksong/','/region/daegu-daeri-taksong/']){
  const issues=[];
  try{
   const response=await fetch(new URL(route,base),{headers:{'User-Agent':'Yeti/1.1 (NHN Corp.; http://help.naver.com/robots/)','Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)});
   const html=await response.text();
   const titles=content(html,'title'),headings=content(html,'h1');
   const robots=elements(html,'meta').find(x=>x.name==='robots');
   if(!response.ok)issues.push('Naver crawler HTTP '+response.status);
   if(titles.length!==1)issues.push('Expected one page title');
   if(headings.length!==1)issues.push('Expected one H1');
   if(/noindex/i.test(robots?.content||''))issues.push('Page has noindex');
   if(route.startsWith('/special/')&&!/탁송/.test(headings[0]||''))issues.push('Taksong intent missing in H1');
   const expectedH1={
    '/special/seoraksan-transport/':'설악산탁송 요금·실제후기',
    '/special/jirisan-transport/':'지리산탁송 요금·실제후기',
    '/special/cycling-trail-transport/':'자전거길탁송 요금·실제후기'
   };
   if(expectedH1[route]&&!String(headings[0]||'').includes(expectedH1[route]))issues.push('Stale deployed H1: '+String(headings[0]||''));

   if(!html.includes('1811-4294'))issues.push('Service phone missing');
   pages.push({route:route+'#naver-yeti',status:response.status,issues,passed:issues.length===0});
  }catch(error){pages.push({route:route+'#naver-yeti',passed:false,issues:[String(error)]})}
 }
 const sitemapCache=new Map();
 for(const kind of ['daeri','taksong']){
  const route='/sitemap-'+kind+'.xml';
  const response=await fetch(new URL(route,base),{signal:AbortSignal.timeout(30000)});
  const xml=await response.text();
  sitemapCache.set(route,xml);
  const listedUrls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
  const regionalIssues=[];
  if(!response.ok)regionalIssues.push('HTTP '+response.status);
  if(!/<urlset\b/.test(xml))regionalIssues.push('Invalid regional sitemap');
  if(listedUrls.length>500)regionalIssues.push('Regional discovery sitemap too broad: '+listedUrls.length+' URLs');
  if(new Set(listedUrls).size!==listedUrls.length)regionalIssues.push('Duplicate regional sitemap URLs');
  if(/<image:image\b|<image:loc\b/.test(xml))regionalIssues.push('Regional sitemap still submits generated images for crawling');
  if(!robotsText.includes('Sitemap: '+config.site+route))regionalIssues.push('Regional sitemap missing from robots.txt');
  pages.push({route,urlCount:listedUrls.length,passed:regionalIssues.length===0,issues:regionalIssues});
 }
 for(const [route,info] of priorityByPath){
  const checked=await inspect(route);
  const expectedUrl=new URL(route,new URL(config.site));
  const owner=sitemapOwners[route];
  if(!owner)checked.issues.push('Missing sitemap owner registry entry');
  else{
   if(!sitemapCache.has(owner)){
    try{
     const response=await fetch(new URL(owner,base),{signal:AbortSignal.timeout(30000)});
     sitemapCache.set(owner,response.ok?await response.text():'');
    }catch{sitemapCache.set(owner,'')}
   }
   if(!sitemapCache.get(owner)?.includes('<loc>'+expectedUrl.href+'</loc>'))checked.issues.push('Missing URL from assigned sitemap '+owner);
  }
  checked.passed=checked.issues.length===0;
  pages.push(checked);
 }
 const descriptions=new Map();
 for(const page of pages){
  if(!priorityByPath.has(page.route)||!page.description)continue;
  // A configured priority route is inspected twice; only distinct URLs can duplicate each other.
  const firstRoute=descriptions.get(page.description);
  if(firstRoute&&firstRoute!==page.route)pages.push({route:page.route+'#description',passed:false,issues:['Duplicate priority meta description with '+firstRoute]});
  if(!firstRoute)descriptions.set(page.description,page.route);
 }
 const report={site:base.href,checkedAt:new Date().toISOString(),priorityCount:priorityByPath.size,passed:pages.every(p=>p.passed),pages};
 console.log(JSON.stringify(report,null,2));
 process.exitCode=report.passed?0:1;
})().catch(e=>{console.error(e);process.exitCode=1});
