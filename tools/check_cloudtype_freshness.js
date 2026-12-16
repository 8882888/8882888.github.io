'use strict';
// Compare the official Cloudtype release with the exact GitHub checkout.
// Unlike a Pages backup deployment, this confirms the running Node server.
const fs=require('node:fs');
const crypto=require('node:crypto');
const path=require('node:path');
const {fingerprintCuratedRegionSources}=require('../lib/curated-region-sources-fingerprint');
const curatedFingerprint=fingerprintCuratedRegionSources(path.join(__dirname,'..'));
const base=(process.env.LIVE_SITE_URL||'https://jeongukdaeri.kr').replace(/\/$/,'');
const sha=name=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',name))).digest('hex');
const serverHash=sha('server.js'),homeHash=sha('index.html'),businessHash=sha('business/index.html'),seoPagesPath='data/seo-pages.json',seoPagesHash=sha(seoPagesPath),regionalGuidePath='data/naver-regional-focus-twelfth-taksong-100.json',regionalGuideHash=sha(regionalGuidePath),priorityGuidesPath='data/priority-regions.json',priorityGuidesHash=sha(priorityGuidesPath),serviceKeywordPath='lib/service-keyword-entry.js',serviceKeywordHash=sha(serviceKeywordPath);
const seoPages=JSON.parse(fs.readFileSync(path.join(__dirname,'..',seoPagesPath),'utf8'));
const taksongSeo=seoPages.pages.find(page=>page.path==='/taksong/');
if(!taksongSeo?.title||!taksongSeo?.description)throw Error('Cannot determine the expected /taksong/ title and description from data/seo-pages.json');
const serverSource=fs.readFileSync(path.join(__dirname,'..','server.js'),'utf8');
const guardCounts=[...serverSource.matchAll(/naverFocus(\d+)\.length!==(\d+)/g)]
 .filter(match=>match[1]===match[2])
 .map(match=>Number(match[1]));
const expectedCount=Math.max(...guardCounts);
if(!Number.isInteger(expectedCount)||expectedCount<500)throw Error('Cannot determine complete curated guide count from source');
const specialistPaths=["route-taksong/index.html","설악산탁송/index.html","지리산탁송/index.html","special/24-hour-service/index.html","special/cycling-trail-transport/index.html","special/national-cycling-tour/index.html"];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function check(){
 const u=base+'/health/seo.json?deploy_check='+serverHash.slice(0,14);
 const resp=await fetch(u,{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json','Cache-Control':'no-cache'},redirect:'error'});
 if(!resp.ok)throw Error('Cloudtype SEO health HTTP '+resp.status);
 const raw=await resp.text();
 let data;try{data=JSON.parse(raw)}catch{throw Error('Cloudtype returned non-JSON health content')};
 const hashes=data.deployment_hashes||{};
 const actualCount=Number(data.naver_focus_region_count);
 const mismatches=[];
 if(hashes[seoPagesPath]!==seoPagesHash)mismatches.push('data/seo-pages.json fingerprint does not match GitHub; core page title/description metadata not verified live');
 if(data.seo_meta?.taksong?.title!==taksongSeo.title)mismatches.push('/taksong/ SEO title in live health metadata does not match data/seo-pages.json');
 if(data.seo_meta?.taksong?.description!==taksongSeo.description)mismatches.push('/taksong/ SEO description in live health metadata does not match data/seo-pages.json');
 if(hashes['server.js']!==serverHash)mismatches.push('server.js fingerprint does not match GitHub');
 if(hashes['index.html']!==homeHash)mismatches.push('index.html fingerprint does not match GitHub');
 if(hashes['business/index.html']!==businessHash)mismatches.push('business/index.html source fingerprint does not match GitHub');
 if(hashes[regionalGuidePath]!==regionalGuideHash)mismatches.push(regionalGuidePath+' fingerprint does not match GitHub; latest regional text edits not verified live');
 if(hashes['data/naver-regional-focus-*.json']!==curatedFingerprint.sha256)mismatches.push('Combined curated region sources fingerprint mismatches: some of the published regional guidance files are stale');
 if(Number(data.curated_region_file_count)!==curatedFingerprint.count)mismatches.push('Curated regional source file count mismatch: live '+data.curated_region_file_count+' vs GitHub '+curatedFingerprint.count);
 if(hashes[priorityGuidesPath]!==priorityGuidesHash)mismatches.push(priorityGuidesPath+' fingerprint does not match GitHub; source-backed priority locality edits not verified live');
 if(hashes[serviceKeywordPath]!==serviceKeywordHash)mismatches.push(serviceKeywordPath+' fingerprint does not match GitHub; 전국탁송·대리운전·대리 keyword updates not verified live');
 if(actualCount!==expectedCount)mismatches.push('curated guide count: live '+actualCount+' / source '+expectedCount);
 if(!String(resp.headers.get('cache-control')||'').includes('no-store'))mismatches.push('health endpoint not marked no-store');
 if(mismatches.length)throw Error(mismatches.join('; '));

 // Verify the exact original files and their actual rendered titles after rollout.
 // This is deployment verification, never a claim of search engine indexing.
 const specialistPages=[];
 for(const file of specialistPaths){
  if(hashes[file]!==sha(file))throw Error(file+' source fingerprint does not match GitHub');
  const local=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const route='/'+file.slice(0,-'index.html'.length);
  const title=local.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
  if(!title)throw Error(file+' missing source title');
  const canonical='https://jeongukdaeri.kr'+route;
  const url=base+route.split('/').map(encodeURIComponent).join('/')+'?deploy_check='+sha(file).slice(0,16);
  const response=await fetch(url,{signal:AbortSignal.timeout(15000),headers:{Accept:'text/html','Cache-Control':'no-cache'},redirect:'error'});
  if(!response.ok)throw Error(route+' HTTP '+response.status);
  const live=await response.text(),head=live.split(/<\/head>/i)[0];
  const liveTitle=head.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
  const ogTitles=[...head.matchAll(/<meta\s+property="og:title"\s+content="([^"]*)"[^>]*>/gi)].map(m=>m[1]);
  if(liveTitle!==title||ogTitles.length!==1||ogTitles[0]!==title)throw Error(route+' rendered title or OG title differs from source: '+liveTitle);
  if(!head.includes('rel="canonical" href="'+canonical+'"'))throw Error(route+' canonical missing or changed');
  if(/noindex/i.test(response.headers.get('x-robots-tag')||'')||/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(head))throw Error(route+' unexpected noindex');
  if(!live.includes('href="tel:18114294"'))throw Error(route+' missing representative booking phone');
  const oldBrand=/스마트전국대리운전 스마트24탁송|스마트24탁송 홈|스마트24 차량회수 상담|스마트24 전국대리운전·탁송/;
  if(oldBrand.test(live))throw Error(route+' retired public identity remains');
  specialistPages.push(route);
 }

 // Verify the live rendered title and description, not only the health JSON.
 const taksongRes=await fetch(base+'/taksong/',{
  signal:AbortSignal.timeout(15000),
  headers:{Accept:'text/html','Cache-Control':'no-cache'},redirect:'error'
 });
 if(!taksongRes.ok)throw Error('Live /taksong/ HTML HTTP '+taksongRes.status);
 const taksongHtml=await taksongRes.text();
 const liveTaksongTitle=taksongHtml.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim()||'';
 const liveTaksongDescription=taksongHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1]||'';
 if(liveTaksongTitle!==taksongSeo.title)throw Error('Live /taksong/ title differs from data/seo-pages.json');
 if(liveTaksongDescription!==taksongSeo.description)throw Error('Live /taksong/ description differs from data/seo-pages.json');

 // A matching release hash alone does not prove the newly published tourism
 // landing page or its crawl entry is present on the real Cloudtype server.
 const touristPath='/daeri/tourist-spots/';
 const touristRes=await fetch(base+touristPath,{
  signal:AbortSignal.timeout(15000),
  headers:{Accept:'text/html','Cache-Control':'no-cache'},redirect:'error'
 });
 if(!touristRes.ok)throw Error('Live tourism daeri HTML HTTP '+touristRes.status);
 const touristHtml=await touristRes.text();
 const expectedTouristHtml=[
  '<h1>전국 유명 관광지·전통시장 대리운전·대리 검색</h1>',
  '속초관광시장대리운전',
  '인천광역시 제물포구',
  '인천광역시 영종구',
  'rel="canonical" href="'+base+touristPath+'"'
 ];
 for(const marker of expectedTouristHtml){
  if(!touristHtml.includes(marker))throw Error('Live tourism daeri page missing marker: '+marker);
 }
 if(/noindex/i.test(touristRes.headers.get('x-robots-tag')||'')||
    /<meta[^>]+name=["']robots["'][^>]+noindex/i.test(touristHtml)){
  throw Error('Live canonical tourism guide is incorrectly noindex');
 }
 const priorityRes=await fetch(base+'/sitemap-priority.xml',{
  signal:AbortSignal.timeout(15000),
  headers:{Accept:'application/xml','Cache-Control':'no-cache'},redirect:'error'
 });
 if(!priorityRes.ok)throw Error('Live priority sitemap HTTP '+priorityRes.status);
 const priorityXml=await priorityRes.text();
 const touristLoc='<loc>'+base+touristPath+'</loc>';
 if(priorityXml.split(touristLoc).length!==2){
  throw Error('Live priority sitemap must include exactly one canonical tourism guide URL');
 }
 const queryRes=await fetch(base+touristPath+'?q='+encodeURIComponent('속초관광시장대리운전'),{
  signal:AbortSignal.timeout(15000),
  headers:{Accept:'text/html','Cache-Control':'no-cache'},redirect:'error'
 });
 if(!queryRes.ok)throw Error('Live tourism search HTTP '+queryRes.status);
 if(!/noindex/i.test(queryRes.headers.get('x-robots-tag')||'')){
  throw Error('Live tourism search-result variation must carry X-Robots-Tag noindex');
 }

 // Source identity for static B2B portal is checked separately from server.js
 // because a Cloudtype partial release can serve an updated Node bundle but old HTML.
 const businessPath='/business/';
 const b2bRes=await fetch(base+businessPath,{
  signal:AbortSignal.timeout(15000),
  headers:{Accept:'text/html','Cache-Control':'no-cache'},redirect:'error'
 });
 if(!b2bRes.ok)throw Error('Live business portal HTTP '+b2bRes.status);
 // Server-side SEO, analytics and keyword enhancers legitimately change HTML.
 // Compare the deployed original file SHA via /health/seo.json instead of
 // comparing rendered live bytes with the unmodified repository HTML.
 const liveBusiness=await b2bRes.text();
 if(!/<html[\s>]/i.test(liveBusiness)||!/<title>[\s\S]*?<\/title>/i.test(liveBusiness)||
    !/<h1[\s>]/i.test(liveBusiness)){
  throw Error('Live business portal HTML lacks essential HTML/title/H1 structure');
 }
 if(/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(liveBusiness)){
  throw Error('Live canonical business portal has unexpected noindex meta');
 }
 if(!liveBusiness.includes('https://jeongukdaeri.kr/business/')){
  throw Error('Live business portal lacks expected canonical URL reference');
 }
 if(/noindex/i.test(b2bRes.headers.get('x-robots-tag')||'')){
  throw Error('Live canonical business portal has unexpected noindex header');
 }
 const tradePaths=['/business/','/business/used-car/','/business/rental-car/','/business/export-port/','/business/scrapyard/','/business/auction/'];
 for(const tradePath of tradePaths){
  const loc='<loc>'+base+tradePath+'</loc>';
  if(priorityXml.split(loc).length!==2)throw Error('Live priority sitemap trade URL missing or duplicated: '+tradePath);
 }
 return {release:serverHash.slice(0,16),guideCount:expectedCount,homepageSha:homeHash.slice(0,16),seoPagesSha:seoPagesHash.slice(0,16),taksongTitle:liveTaksongTitle,regionalGuideSha:regionalGuideHash.slice(0,16),curatedRegionalSourcesSha:curatedFingerprint.sha256.slice(0,16),curatedRegionalFiles:curatedFingerprint.count,priorityGuidesSha:priorityGuidesHash.slice(0,16),serviceKeywordSha:serviceKeywordHash.slice(0,16),specialistPages,tourismGuide:'verified',businessPortal:'source-hash+priority-sitemap verified'};
}
async function main(){
 const attempts=Math.min(6,Math.max(1,Number(process.env.DEPLOY_CHECK_ATTEMPTS)||4));
 let last;
 for(let i=1;i<=attempts;i++){
  try{
   const passed=await check();
   console.log('PASS Cloudtype official release equals GitHub main:',JSON.stringify(passed));
   if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### Cloudtype deployment freshness: PASS\n\n'+
    '- Server SHA256: `'+passed.release+'`\n- Homepage SHA256: `'+passed.homepageSha+'`\n- Curated guide count: **'+passed.guideCount+'**\n');
   return;
  }catch(err){
   last=err;
   console.error('Cloudtype release check '+i+'/'+attempts+': '+err.message);
   if(i<attempts)await sleep(20000);
  }
 }
 const message='Cloudtype is not verified as the latest GitHub release: '+(last&&last.message||'unknown');
 console.error('::error::'+message);
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### Cloudtype deployment freshness: NOT VERIFIED\n\n'+
  message.replace(/[<>]/g,'')+'\n\nInspect the Cloudtype deployment associated with GitHub `main` (GitHub Pages is only a noindex backup).\n');
 process.exitCode=1;
}
main().catch(err=>{console.error('::error::Cloudtype verification crashed: '+err.message);process.exitCode=1});
