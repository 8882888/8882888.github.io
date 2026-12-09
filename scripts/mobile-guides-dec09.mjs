import {regionsFromLegal} from './dynamic-url-inventory.mjs';
import fs from 'node:fs';
import {chromium} from 'playwright';
const regions=new Map(regionsFromLegal().map(r=>[r.full_name,r]));
const guides=fs.readdirSync('data').filter(f=>/^naver-regional-focus-.*\.json$/.test(f)&&!f.includes('candidates')).sort().flatMap(f=>JSON.parse(fs.readFileSync('data/'+f)).priority).filter(x=>['daeri','taksong'].includes(x.kind));
if(guides.length!==2900)throw Error('Inventory changed: '+guides.length);
const shard=Number(process.argv[2]), queue=guides.filter((_,i)=>i%4===shard);
const base='http://127.0.0.1:3000', publicOrigin='https://jeongukdaeri.kr', results=[];
// Use emitted XML, not just the source owner map, to detect an actual sitemap/noindex conflict.
const owners=JSON.parse(fs.readFileSync('data/sitemap-url-owners.json','utf8'));
const visited=new Set(), submitted=new Set();
async function readSitemap(route){
 if(visited.has(route))return;
 visited.add(route);
 const res=await fetch(base+route,{signal:AbortSignal.timeout(45000),redirect:'error'});
 if(!res.ok)throw Error('Sitemap HTTP '+res.status+' '+route);
 const xml=await res.text();
 if(!/<(?:urlset|sitemapindex)\b/i.test(xml))throw Error('Invalid sitemap '+route);
 const isIndex=/<sitemapindex\b/i.test(xml);
 for(const [,raw] of xml.matchAll(/<loc\b[^>]*>([^<]+)<\/loc>/gi)){
  const url=new URL(raw.trim().replaceAll('&amp;','&'));
  if(url.origin!==publicOrigin||url.search||url.hash)throw Error('Unexpected sitemap loc '+url.href);
  if(isIndex)await readSitemap(url.pathname);else submitted.add(url.pathname);
 }
}
for(const root of ['/sitemap.xml','/sitemap-all.xml','/sitemap-priority.xml','/sitemap-reviewed-routes.xml','/sitemap-published.xml','/sitemap-taksong.xml','/sitemap-daeri.xml','/sitemap-history.xml'])await readSitemap(root);
if(!submitted.size)throw Error('No sitemap URLs found');
const browser=await chromium.launch();
try{
await Promise.all([0,1].map(async()=>{
 const page=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await page.route('**/*',route=>{const req=route.request();return req.url().startsWith(base+'/')&&['document','stylesheet','font','script','image'].includes(req.resourceType())&&req.method()==='GET'?route.continue():route.abort()});
 while(queue.length){
  const {region,kind}=queue.shift(), locality=regions.get(region),path=locality?.path,url='/'+kind+'/'+path+'/';
  let row={region,kind,url,level:locality?.level,sitemapOwner:owners[url]||null,submitted:submitted.has(url)};
  try{
   if(!path)throw Error('unmapped');
   const res=await page.goto(base+url,{waitUntil:'load',timeout:20000});
   row.status=res.status();
   row.xRobotsTag=await res.headerValue('x-robots-tag');
   row.finalPath=new URL(page.url()).pathname;
   row.screens={};
   for(const width of [360,320,390,430]){
   await page.setViewportSize({width,height:640});
   const screen=await page.evaluate(async()=>{
    await document.fonts.ready;
    const calls=[...document.querySelectorAll('a[href^="tel:"]')].map(a=>{
     const r=a.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
     return {number:a.getAttribute('href').replace(/\D/g,''),label:a.innerText.trim().slice(0,60),top:r.top,height:r.height,ok:r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.height>=44&&r.width>=44&&a.checkVisibility({opacityProperty:true,visibilityProperty:true})&&a.contains(document.elementFromPoint(x,y))};
    });
    return {calls:calls.filter(x=>x.ok),canonical:document.querySelector('link[rel=canonical]')?.href,h1:document.querySelectorAll('h1').length,title:document.title,description:document.querySelector('meta[name=description]')?.content,robots:document.querySelector('meta[name=robots]')?.content};
   });
   row.screens[width]=screen.calls;
   if(width===360)Object.assign(row,screen);
   }
   row.noindex=/\bnoindex\b/i.test([row.robots,row.xRobotsTag].filter(Boolean).join(','));
   row.indexPolicy=row.noindex?(row.submitted?'submitted_noindex_conflict':row.level==='리'?'village_noindex_review':'other_noindex_review'):'no_noindex_directive';
   row.expected=kind==='taksong'&&region.split(' ')[0]==='제주특별자치도'?'18775245':'18114294';
   row.pass=Boolean(row.description)&&! /^(확인된 해당 지역 운행완료 후기는|해당 지역에 확인된 완료 대리운전 후기가)/.test(row.description)&&row.status===200&&row.finalPath===url&&row.canonical===publicOrigin+url&&row.h1===1&&Boolean(row.title)&&
    [320,360,390,430].every(width=>row.screens[width].some(x=>x.number===row.expected && x.top<320));
  }catch(e){row.error=e.message.slice(0,160);row.pass=false}
  results.push(row);
 }
}));
}finally{await browser.close();fs.writeFileSync('mobile-'+shard+'.json',JSON.stringify(results))}
console.log(JSON.stringify({checked:results.length,pass:results.filter(x=>x.pass).length,unmapped:results.filter(x=>x.error==='unmapped').length,jeju:results.filter(x=>x.expected==='18775245').length,seo:{missingTitle:results.filter(x=>!x.title).length,missingDescription:results.filter(x=>!x.description).length,h1Issues:results.filter(x=>x.h1!==1).length,canonicalIssues:results.filter(x=>x.canonical!=='https://jeongukdaeri.kr'+x.url).length,noindex:results.filter(x=>/noindex/i.test(x.robots)).length},sample:results.filter(x=>!x.pass).slice(0,2)}));
const excluded=results.filter(x=>x.noindex);
console.log('REGIONAL_INDEX_POLICY '+JSON.stringify({shard,submitted:results.filter(x=>x.submitted).length,sitemapUrls:submitted.size,noindex:excluded.length,submittedConflict:excluded.filter(x=>x.submitted).length,sourceOwnerButExcluded:excluded.filter(x=>x.sitemapOwner&&!x.submitted).length,villageReview:excluded.filter(x=>x.indexPolicy==='village_noindex_review').length,otherReview:excluded.filter(x=>x.indexPolicy==='other_noindex_review').length,naverIndexed:null,rows:excluded.map(({region,kind,url,level,sitemapOwner,submitted,indexPolicy,robots,xRobotsTag})=>({region,kind,url,level,sitemapOwner,submitted,indexPolicy,robots,xRobotsTag}))}));
if(results.length!==725||results.some(x=>!x.pass||x.indexPolicy==='submitted_noindex_conflict'))process.exitCode=1;
