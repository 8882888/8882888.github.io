// Read-only synthetic Yeti user-agent check of live crawlability.
// This is NOT evidence that Naver indexed a URL, or that the real Yeti crawler's IP was allowed.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {blockedXRobotsIndexAgents,blockedMetaIndexAgents,naverRobotsDisallowAll,naverRobotsPathDecision,missingCanonicalProvinceLinks,duplicateMetadataGroups} from './indexability-scope.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin=(process.env.LIVE_SITE_URL||'https://jeongukdaeri.kr').replace(/\/$/,'');
const userAgent='Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)';
const provinces=['seoul','busan','daegu','incheon','gwangju','daejeon','ulsan','sejong',
 'gyeonggi','gangwon','chungbuk','chungnam','jeonbuk','jeonnam','gyeongbuk','gyeongnam','jeju'];
const provincePages=provinces.flatMap(province=>['/daeri/'+province+'/','/taksong/'+province+'/']);
const paths=[...new Set([
 '/','/taksong/','/daeri/','/service/taksong/','/service/long-distance-taksong/',
 '/service/long-distance-daeri/','/service/corporate/','/service/golf/','/fare/',
 '/coverage/','/region/','/recruit/daeri/','/recruit/taksong/','/reviews/history/',
 '/reviews/taksong/','/reviews/ride-record-stories/','/daeri/tourist-spots/',
 '/business/','/business/used-car/','/business/rental-car/','/business/export-port/',
 '/business/scrapyard/','/business/auction/','/taksong/busan/','/daeri/busan/',
 '/taksong/daegu/','/daeri/daegu/','/taksong/busan/gijang-gun/',
 '/taksong/jeju/','/region/innovation-cities/','/special/cycling-trail-transport/',
 '/route-taksong/centers/',
 // Commercial and specialty search landings.
 '/service/card-daeri/',
 '/service/heavy-truck-taksong/',
 '/special/24-hour-service/',
 '/daeri/gangwon/jeongseon-gun/sabuk-eup/',
 '/daeri/gangwon/jeongseon-gun/gohan-eup/',
 '/설악산탁송/',
 '/지리산탁송/',
 '/route-taksong/courses/nakdonggang/',
 '/route-taksong/courses/seomjin/',
 '/route-taksong/courses/eastcoast/',
 '/special/national-cycling-tour/',
 // Explicitly protect the province hubs and four innovation-city search targets.
 ...provincePages,
 '/daeri/gangwon/wonju-si/','/taksong/gangwon/wonju-si/',
 '/daeri/gyeongnam/jinju-si/','/taksong/gyeongnam/jinju-si/',
 '/daeri/jeonnam/naju-si/','/taksong/jeonnam/naju-si/',
 '/daeri/gyeongbuk/gimcheon-si/','/taksong/gyeongbuk/gimcheon-si/'
])];
const sourceRobots=fs.readFileSync(path.join(root,'robots.txt'),'utf8');
const srcSitemaps=[...sourceRobots.matchAll(/^Sitemap:\s*(\S+)/gim)].map(m=>m[1]);
// Indexable, genuinely public business pages. Each must be a final 200 URL,
// with a self-referencing canonical and without noindex on the live response.
const requiredBusinessPaths=['/business/','/business/used-car/','/business/rental-car/',
 '/business/export-port/','/business/scrapyard/','/business/auction/'];
const videoSitemap=origin+'/generated/outdoor-clips/sitemap-video.xml';
const businessVideoSitemap=origin+'/generated/business-clips/sitemap-video.xml';
const result={generatedAt:new Date().toISOString(),origin,scope:'live public HTTP checks using a synthetic Yeti user agent; not Naver account data',naverIndexed:null,reportedNaverIndexed:null,sourceSitemaps:srcSitemaps,liveSitemaps:[],siteMapChecks:[],pageChecks:[],crawlerFindings:[],warnings:[]};
const xmlUnescape=s=>String(s||'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const locs=xml=>[...xml.matchAll(/<loc\b[^>]*>([^<]+)<\/loc>/gi)].map(m=>xmlUnescape(m[1].trim()));
const extract=(s,pattern)=>s.match(pattern)?.[1]?.replace(/\s+/g,' ').trim()||'';
const content=(s,needle)=>new RegExp('<meta\\s+[^>]*name=["\\x27]'+needle+'["\\x27][^>]*>','i').exec(s)?.[0]||'';
const htmlAttr=(tag,name)=>{
 const match=String(tag||'').match(new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));
 return match?(match[1]??match[2]??match[3]??''):'';
};
const metaValue=(tag)=>htmlAttr(tag,'content');
const namedMeta=(html,name)=>[...html.matchAll(/<meta\b[^>]*>/gi)]
 .map(m=>m[0]).find(tag=>htmlAttr(tag,'name').toLowerCase()===name)||'';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function read(route){
 const url=new URL(route,origin);
 const started=Date.now();
 // The live service has a small Cloudtype instance. Do not flood it with
 // parallel synthetic-crawler requests; retry a transient timeout once.
 let lastError;
 for(let attempt=0;attempt<2;attempt++){
  if(attempt)await sleep(1100);
  try{
   const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':userAgent,'Accept':'text/html,application/xml,text/plain,*/*','Cache-Control':'no-cache'}});
   const body=await response.text();
   return {status:response.status,contentType:response.headers.get('content-type')||'',location:response.headers.get('location')||'',xRobots:response.headers.get('x-robots-tag')||'',body,durationMs:Date.now()-started,attempts:attempt+1};
  }catch(error){
   lastError=error;
   if(!/timeout|aborted|fetch failed/i.test(String(error)))break;
  }
 }
 throw lastError;
}
function safeUrl(value){
 try{const u=new URL(value,origin);return u.origin===origin && !u.search && !u.hash && u.pathname.endsWith('/');}
 catch{return false}
}
let liveRobotsText=null;
async function checkRobots(){
 try{
  const r=await read('/robots.txt');
  result.robotsStatus=r.status;
  if(r.status===200)liveRobotsText=r.body;
  result.robotsContentType=r.contentType;
  result.robotsXRobotsTag=r.xRobots;
  if(!/^text\/plain(?:\s*;|$)/i.test(r.contentType))
   result.crawlerFindings.push('robots_wrong_content_type_'+r.contentType);
  result.liveSitemaps=[...r.body.matchAll(/^Sitemap:\s*(\S+)/gim)].map(m=>m[1]);
  if(r.status!==200)result.crawlerFindings.push('robots_http_'+r.status);
  if(naverRobotsDisallowAll(r.body))result.crawlerFindings.push('robots_yeti_disallow_all_manual_review');
  if(result.liveSitemaps.length!==10 || !result.liveSitemaps.includes(videoSitemap) || !result.liveSitemaps.includes(businessVideoSitemap) || new Set(result.liveSitemaps).size!==10)result.crawlerFindings.push('live_sitemaps_expected_8_core_plus_2_video');
  for(const source of srcSitemaps)if(!result.liveSitemaps.includes(source))result.crawlerFindings.push('missing_live_sitemap_declaration_'+source);
 }catch(e){result.crawlerFindings.push('robots_fetch_error_'+String(e).slice(0,130));}
}
async function checkSitemap(src){
 const p=new URL(src).pathname;
 const item={url:src,status:0,kind:'',entries:0,invalidUrls:0,duplicates:0,problems:[]};
 try{
  const r=await read(p);
  item.status=r.status;
  if(r.status!==200)item.problems.push('http_'+r.status);
  if(r.location)item.problems.push('redirect');
  const index=/<sitemapindex\b/i.test(r.body),urlset=/<urlset\b/i.test(r.body);
  item.kind=index?'sitemapindex':urlset?'urlset':'invalid';
  if(!index&&!urlset)item.problems.push('invalid_xml_root');
  const entries=locs(r.body);item.entries=entries.length;
  const seen=new Set();
  for(const loc of entries){
   try{
    const u=new URL(loc);
    if(u.origin!==origin||u.search||u.hash)item.invalidUrls++;
    else if(!index&&!(p==='/generated/outdoor-clips/sitemap-video.xml'?/^\/generated\/outdoor-clips\/(?:mountain|center)-\d+\.html$/.test(u.pathname):p==='/generated/business-clips/sitemap-video.xml'?/^\/generated\/business-clips\/(?:truck|export|golf)-\d+\.html$/.test(u.pathname):safeUrl(loc)))item.invalidUrls++;
   }catch{item.invalidUrls++;}
   if(seen.has(loc))item.duplicates++;seen.add(loc);
  }
  if(p==='/generated/business-clips/sitemap-video.xml'&&(entries.length!==10||!r.body.includes('xmlns:video=')))item.problems.push('invalid_business_video_inventory');
  if(p==='/generated/outdoor-clips/sitemap-video.xml'&&(entries.length!==97||!r.body.includes('xmlns:video=')))item.problems.push('invalid_video_inventory');
  if(item.invalidUrls)item.problems.push('off_host_query_or_noncanonical_path');
  if(item.duplicates)item.problems.push('duplicate_urls');
  // A sitemap is not proof that a page is indexable; verify each core
  // business target separately via checkPage() below.
  if(p==='/sitemap-priority.xml'){
   const listed=new Set(entries);
   const missing=requiredBusinessPaths.filter(route=>!listed.has(origin+route));
   if(missing.length)item.problems.push('missing_final_business_urls_'+missing.join(','));
  }
  if(Buffer.byteLength(r.body)>10_000_000)item.problems.push('over_10mb');
  if(entries.length>50000)item.problems.push('over_50000_entries');
  if(blockedXRobotsIndexAgents(r.xRobots).some(agent=>agent==='robots'||agent==='yeti'))item.problems.push('x_robots_noindex');
 }catch(e){item.problems.push('fetch_error_'+String(e).slice(0,110));}
 result.siteMapChecks.push(item);
}
async function checkPage(p){
 const item={url:new URL(p,origin).href,status:0,title:'',h1:'',canonical:'',visibleChars:0,problems:[]};
 try{
  const r=await read(p);item.status=r.status;item.durationMs=r.durationMs;item.attempts=r.attempts;
  item.contentType=r.contentType;
  item.xRobotsTag=r.xRobots;
  if(liveRobotsText!==null){
   item.robotsPathDecision=naverRobotsPathDecision(liveRobotsText,p);
   if(!item.robotsPathDecision.allowed)item.problems.push('collection_limited_robots_path_'+item.robotsPathDecision.rule);
  }
  // Persist the response headers used to classify a collection limitation.
  // A synthetic Yeti header check is not a Cloudtype request log from Naver.
  if(r.status!==200){item.problems.push(r.status>=300&&r.status<400?'collection_limited_redirect':'collection_limited_http_'+r.status);item.location=r.location;}
  if(!/text\/html/i.test(r.contentType))item.problems.push('not_html');
  if(blockedXRobotsIndexAgents(r.xRobots).some(agent=>agent==='robots'||agent==='yeti'))item.problems.push('index_excluded_x_robots');
  const html=r.body;
  item.title=extract(html,/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const descriptionTag=namedMeta(html,'description');
  item.description=metaValue(descriptionTag);
  const blocked=blockedMetaIndexAgents(html);
  if(blocked.some(agent=>agent==='robots'||agent==='yeti'))item.problems.push('index_excluded_meta_noindex');
  const metaRobots=metaValue(namedMeta(html,'robots'))+' '+metaValue(namedMeta(html,'yeti'));
  if(/\bnofollow\b/i.test(metaRobots))item.problems.push('crawl_links_blocked_nofollow');
  const canonicals=[...html.matchAll(/<link\b[^>]*>/gi)]
   .map(m=>m[0]).filter(tag=>htmlAttr(tag,'rel').toLowerCase().split(/\s+/).includes('canonical'));
  const href=canonicals.length===1?htmlAttr(canonicals[0],'href'):'';
  if(canonicals.length!==1)item.problems.push('index_excluded_canonical_count_'+canonicals.length);
  else {
   try{item.canonical=new URL(href,origin).href;}
   catch{item.problems.push('index_excluded_invalid_canonical');}
   if(item.canonical!==item.url)item.problems.push('index_excluded_canonical_mismatch');
  }
  // Confirm a route to consultation on sampled, canonical service pages.
  if(/^\/(?:daeri|taksong)\/(?:[a-z0-9-]+\/)+$/.test(p)){
   // Jeju vehicle transport intentionally has its own verified 1877-5245
   // consultation number; other regions use the national 1811-4294 line.
   const expectedPhone=p==='/taksong/jeju/'?'18775245':'18114294';
   item.hasCallAction=[...html.matchAll(/<a\b[^>]*>/gi)]
    .some(m=>htmlAttr(m[0],'href')==='tel:'+expectedPhone);
   item.hasFarePath=/href=["']\/fare\//i.test(html)||/action=["']\/fare\//i.test(html);
   if(!item.hasCallAction)item.problems.push('conversion_missing_phone_'+expectedPhone);
   if(!item.hasFarePath)item.problems.push('conversion_missing_fare_path');
  }
  // Specialist conversion paths are as important as regional phone actions.
  // Verify visible links/forms without executing a real phone call or quote.
  const specialistContracts={
   '/service/card-daeri/':['name="auto" value="1" data-explicit-quote','src="/assets/explicit-quote-submit.js"','action="/fare/"'],
   '/special/24-hour-service/':['name="auto" value="1" data-explicit-quote','src="/assets/explicit-quote-submit.js"','action="/fare/"'],
   '/service/heavy-truck-taksong/':['id="truck-quote-preparation"','id="truck-quote-prepare"','src="/assets/truck-quote-preparation.js"'],
   '/fare/':['href="/service/heavy-truck-taksong/#truck-quote-preparation"','href="/service/card-daeri/"']
  };
  if(Object.hasOwn(specialistContracts,p)){
   item.hasCallAction=[...html.matchAll(/<a\b[^>]*>/gi)].some(m=>htmlAttr(m[0],'href')==='tel:18114294');
   if(!item.hasCallAction)item.problems.push('deployment_drift_specialist_phone_missing');
   item.specialistActionsMissing=specialistContracts[p].filter(token=>!html.includes(token));
   if(item.specialistActionsMissing.length)item.problems.push('deployment_drift_specialist_action_missing');
  }
  if(!item.title)item.problems.push('seo_missing_title');
  if(!item.description)item.problems.push('seo_missing_description');
  const heads=[...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  item.h1=heads.length?heads[0][1].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim():'';
  if(heads.length!==1)item.problems.push('seo_h1_count_'+heads.length);
  const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  item.visibleChars=visible.length;
  // Diagnostic only: hash the article/main copy, excluding shared navigation,
  // scripts and styles. Never turn a similarity warning into a noindex rule.
  const mainHtml=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||'';
  const editorial=mainHtml.replace(/<(?:script|style|nav|footer|header)\b[^>]*>[\s\S]*?<\/(?:script|style|nav|footer|header)>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  item.editorialChars=editorial.length;
  item.editorialFingerprint=editorial.length>=300?createHash('sha256').update(editorial).digest('hex').slice(0,20):null;
  // Verify crawler-visible nationwide service links, not keyword-only text.
  if(p==='/coverage/'){
   const links=[...html.matchAll(/<a\b[^>]*>/gi)].map(m=>m[0]);
   const localHrefs=links.map(tag=>htmlAttr(tag,'href')).filter(h=>/^\/(?:daeri|taksong)\//.test(h));
   item.coverageServiceLinks=localHrefs.length;
   if(/<a\b[^>]*>\s*\(직할\)(?:탁송|대리운전)?\s*<\/a>/i.test(html))
    item.problems.push('quality_internal_placeholder_region_link');
   item.missingProvinceServicePaths=missingCanonicalProvinceLinks(html,provincePages,origin);
   if(item.missingProvinceServicePaths.length)item.problems.push('quality_missing_province_service_links_'+item.missingProvinceServicePaths.join(','));
   if(!html.includes('nationwide-seventeen-province-coverage'))
    item.problems.push('quality_missing_nationwide_coverage_section');
   // This directory was deliberately changed in main to distinct province copy.
   // A live page still using the old identical card text indicates stale Cloudtype
   // deployment, not necessarily a Naver crawler problem.
   const provinceRevisionProof=[
    '공항 주차장이나 항만 시설에서 인수한다면',
    '산행 차량 회수는 산행 시작 주차장',
    '제주도 안에서 차량을 이동하는 일정'
   ];
   item.provinceRevisionMatches=provinceRevisionProof.filter(needle=>html.includes(needle)).length;
   if(item.provinceRevisionMatches!==provinceRevisionProof.length)
    item.problems.push('deployment_drift_nationwide_province_guidance');

  }
  if(visible.length<250)item.problems.push('quality_thin_content_review');
  if(/<meta\b[^>]*http-equiv=["']refresh["']/i.test(html))item.problems.push('index_excluded_meta_refresh');
 }catch(e){item.problems.push('collection_limited_fetch_error_'+String(e).slice(0,120));}
 result.pageChecks.push(item);
}
await checkRobots();
if(srcSitemaps.length!==8)result.crawlerFindings.push('source_sitemaps_'+srcSitemaps.length+'_expected_8');
for(const sitemap of [...srcSitemaps,videoSitemap,businessVideoSitemap]){await checkSitemap(sitemap);await sleep(90);}
// Keep load low enough to distinguish server-side availability from auditor overload.
for(let i=0;i<paths.length;i+=2){
 await Promise.all(paths.slice(i,i+2).map(checkPage));
 await sleep(350);
}
const titles=new Map();
for(const p of result.pageChecks){if(!p.title)continue;const a=titles.get(p.title)||[];a.push(p);titles.set(p.title,a);}
for(const p of result.pageChecks)if(p.title&&titles.get(p.title).length>1)p.problems.push('quality_duplicate_title_in_sample');
result.duplicateDescriptionGroups=duplicateMetadataGroups(result.pageChecks,'description');
for(const p of result.pageChecks)if(result.duplicateDescriptionGroups.some(g=>g.includes(p.url)))p.problems.push('quality_duplicate_description_in_sample');
const editorialDuplicates=new Map();
for(const p of result.pageChecks){
 if(!p.editorialFingerprint)continue;
 const group=editorialDuplicates.get(p.editorialFingerprint)||[];
 group.push(p.url);editorialDuplicates.set(p.editorialFingerprint,group);
}
result.duplicateEditorialGroups=[...editorialDuplicates.values()].filter(g=>g.length>1);
for(const p of result.pageChecks)if(result.duplicateEditorialGroups.some(g=>g.includes(p.url)))p.problems.push('quality_identical_main_text_in_sample');
result.summary={
 expectedSitemaps:10,sourceSitemaps:srcSitemaps.length,liveSitemaps:result.liveSitemaps.length,
 checkedPages:result.pageChecks.length,provinceHubPages:provincePages.length,cleanPages:result.pageChecks.filter(p=>p.problems.length===0).length,
 identicalEditorialGroups:result.duplicateEditorialGroups.length,
 duplicateDescriptionGroups:result.duplicateDescriptionGroups.length,
 missingProvinceServicePaths:result.pageChecks.find(p=>p.url===origin+'/coverage/')?.missingProvinceServicePaths?.length??null,
 robotsPathBlockedPages:result.pageChecks.filter(p=>p.robotsPathDecision?.allowed===false).length,
 slowPagesOver8s:result.pageChecks.filter(p=>(p.durationMs||0)>8000).length,
 retriedPages:result.pageChecks.filter(p=>(p.attempts||0)>1).length,
 collectionLimitations:result.pageChecks.filter(p=>p.problems.some(x=>x.startsWith('collection_limited'))).length,
 excludedOrCanonical:result.pageChecks.filter(p=>p.problems.some(x=>x.startsWith('index_excluded'))).length,
 siteMapProblems:result.siteMapChecks.filter(p=>p.problems.length).length,
 sourceOrCrawlerProblems:result.crawlerFindings.length,
 missingBookingActions:result.pageChecks.filter(p=>p.problems.some(x=>x.startsWith('conversion_missing_'))).length,
 naverRealIndexed:null
};
const csv=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
fs.writeFileSync('seo-priority-live-report.json',JSON.stringify(result,null,2));
fs.writeFileSync('seo-priority-live-report.csv',[
 'url,status,content_type,x_robots_tag,title,description,h1,canonical,robots_path_rule,visible_chars,editorial_chars,duration_ms,attempts,problems',
 ...result.pageChecks.map(p=>[p.url,p.status,p.contentType??'',p.xRobotsTag??'',p.title,p.description??'',p.h1,p.canonical,p.robotsPathDecision?.rule??'',p.visibleChars,p.editorialChars??'',p.durationMs??'',p.attempts??'',p.problems.join(';')].map(csv).join(','))
].join('\n'));
const problems=[
 ...result.crawlerFindings.map(v=>'- robots / sitemap declaration: '+v),
 ...result.siteMapChecks.filter(x=>x.problems.length).map(x=>'- '+x.url+': '+x.problems.join(', ')),
 ...result.pageChecks.filter(x=>x.problems.length).map(x=>'- '+x.url+': '+x.problems.join(', '))
];
fs.writeFileSync('seo-priority-live-report.md',[
 '# Smart24 public crawlability: priority check','',
 'Generated: '+result.generatedAt,'',
 'This is **not Naver Search Advisor index data**. Real indexed count must be read from the authenticated dashboard.',
 'Synthetic Yeti user-agent requests do not prove that genuine Naver crawler IPs can access the site.','',
 '## Counts','',
 ...Object.entries(result.summary).map(([k,v])=>'- '+k+': '+String(v)),'',
 '## Findings','',...(problems.length?problems:['- No technical problems detected in this limited sample.']),'',
 'Distinct buckets: collection-limited HTTP/redirect/fetch; index-excluded meta/canonical; SEO/quality review.',
 'A 200 response or successful sitemap submission does not prove Naver indexing.'
].join('\n'));
console.log(JSON.stringify(result.summary,null,2));
// Surface actual slow URLs in the CI log, not only an artifact, so recurring
// latency can be localized without falsely treating it as an indexing count.
const slowest=result.pageChecks
 .filter(p=>Number.isFinite(p.durationMs))
 .sort((a,b)=>b.durationMs-a.durationMs)
 .slice(0,10);
if(slowest.length)console.log('Slowest sampled HTML routes (ms, attempts):\n'+
 slowest.map(p=>p.durationMs+'ms / '+p.attempts+' attempt(s) / '+p.url).join('\n'));
if(problems.length){console.log('Findings:',problems.slice(0,30).join('\n'));}
if(result.crawlerFindings.length||result.siteMapChecks.some(x=>x.problems.length)||result.pageChecks.some(x=>x.problems.some(y=>/^(collection_limited|index_excluded|deployment_drift|quality_missing_province_service_links)/.test(y))))process.exitCode=1;
