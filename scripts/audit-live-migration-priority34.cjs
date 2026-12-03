'use strict';
// Read-only production diagnosis. User-agent simulation is NOT verified Naver access or indexing.
const fs=require('node:fs');
const crypto=require('node:crypto');
const origin='https://jeongukdaeri.kr';
const provinces=['seoul','busan','daegu','incheon','gwangju','daejeon','ulsan','sejong','gyeonggi','gangwon','chungbuk','chungnam','jeonbuk','jeonnam','gyeongbuk','gyeongnam','jeju'];
const paths=provinces.flatMap(p=>['daeri','taksong'].map(k=>'/'+k+'/'+p+'/'));
// Include existing, sitemap-owned regional competitors' key markets, never create new pages.
const focusMarkets=['busan/haeundae-gu','busan/gijang-gun','busan/busanjin-gu','busan/suyeong-gu','ulsan/nam-gu','ulsan/jung-gu','ulsan/ulju-gun','gyeongnam/changwon-si','gyeongnam/gimhae-si','gyeongnam/yangsan-si','gyeongnam/jinju-si','gyeongnam/geoje-si','gyeongnam/tongyeong-si','gyeongnam/milyang-si','gyeongnam/sacheon-si'];
const owners=require('../data/sitemap-url-owners.json');
if(paths.length!==34||paths.some(p=>owners[p]!=='/sitemap-priority.xml'))throw Error('34 priority ownership mismatch');
const focusPaths=focusMarkets.flatMap(p=>['daeri','taksong'].map(k=>'/'+k+'/'+p+'/')).filter(p=>owners[p]);
const addedMarkets=["seoul/gangnam-gu","seoul/seocho-gu","seoul/songpa-gu","seoul/yeongdeungpo-gu","incheon/yeonsu-gu","incheon/namdong-gu","gyeonggi/suwon-si","gyeonggi/yongin-si","gyeonggi/seongnam-si","gyeonggi/hwaseong-si","gyeonggi/pyeongtaek-si","gyeonggi/goyang-si","gangwon/gangreung-si","gangwon/sokcho-si","gangwon/wonju-si","gangwon/chuncheon-si","chungbuk/cheongju-si","chungbuk/chungju-si","chungbuk/jecheon-si","chungnam/cheonan-si","chungnam/asan-si","chungnam/dangjin-si","chungnam/seosan-si","jeonbuk/jeonju-si","jeonbuk/iksan-si","jeonbuk/gunsan-si","jeonbuk/namwon-si","jeonnam/mokpo-si","jeonnam/suncheon-si","jeonnam/yeosu-si","jeonnam/gwangyang-si","jeonnam/naju-si","jeju/jeju-si","jeju/seogwipo-si"];
const nationalServices=["/service/long-distance-daeri/","/service/long-distance-taksong/","/daeri/","/taksong/","/service/corporate/","/service/taksong/"];
const addedPaths=addedMarkets.flatMap(p=>['daeri','taksong'].map(k=>'/'+k+'/'+p+'/'));
if([...addedPaths,...nationalServices].some(p=>!owners[p]))throw Error('expanded market canonical ownership mismatch');
const allPaths=[...new Set([...paths,...focusPaths,...addedPaths,...nationalServices])];
const ownerFeeds=[...new Set(allPaths.map(p=>owners[p]))];
const ua={browser:'Mozilla/5.0 (compatible; Smart24ReadOnlyAudit/1.0)',yeti:'Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)'};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex').slice(0,16);
const tags=(s,t)=>[...s.matchAll(new RegExp('<'+t+'\\b[^>]*>','gi'))].map(x=>x[0]);
const attr=(s,k)=>{const m=s.match(new RegExp('\\b'+k+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));return m?(m[1]??m[2]??m[3]):''};
const tagText=(s,t)=>[...s.matchAll(new RegExp('<'+t+'\\b[^>]*>([\\s\\S]*?)<\\/'+t+'>','gi'))].map(m=>m[1].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim());
// Analyze only server-rendered links to known canonicals. Do not infer Google/Naver index status.
function internalOwnedLinks(html){
 const clean=String(html).replace(/<!--[^]*?-->/g,'').replace(/<(script|style|noscript)\b[^>]*>[^]*?<\/\1>/gi,'');
 return [...new Set(tags(clean,'a').flatMap(a=>{
  if(/\bnofollow\b/i.test(attr(a,'rel')))return [];
  const href=attr(a,'href');if(!href||href.startsWith('//')||(!href.startsWith('/')&&!href.startsWith(origin+'/')))return [];
  try{const u=new URL(href.replace(/&amp;/g,'&'),origin);if(u.origin!==origin||u.search)return [];const p=decodeURIComponent(u.pathname);return Object.hasOwn(owners,p)?[p]:[]}catch{return []}
 }))];
}
function aiMetadata(html){
 const descriptions=tags(html,'meta').filter(x=>attr(x,'name').toLowerCase()==='description').map(x=>attr(x,'content'));
 const og=tags(html,'meta').filter(x=>attr(x,'property').toLowerCase()==='og:description').map(x=>attr(x,'content'));
 let invalidJsonLd=0;const types=new Set(),topLevelTypes=new Set(),services=[];
 // Regional WebPage.about legitimately embeds a Service; do not duplicate it.
 const visit=(x,topLevel=false)=>{if(Array.isArray(x)){x.forEach(v=>visit(v,topLevel));return}if(!x||typeof x!=='object')return;const nodeTypes=[x['@type']].flat().filter(t=>typeof t==='string');for(const t of nodeTypes){types.add(t);if(topLevel)topLevelTypes.add(t)}if(nodeTypes.includes('Service'))services.push({serviceType:x.serviceType||null,areaServed:!!x.areaServed,provider:!!x.provider});for(const [key,value] of Object.entries(x)){if(key!=='@context')visit(value,key==='@graph'&&topLevel)}};
 for(const m of html.matchAll(/<script\b([^>]*)>([^]*?)<\/script>/gi)){if(attr('<script '+m[1]+'>','type').toLowerCase()!=='application/ld+json')continue;try{visit(JSON.parse(m[2]),true)}catch{invalidJsonLd++}}
 return {descriptionCount:descriptions.length,descriptionChars:[...(descriptions[0]||'')].length,description:descriptions[0]||'',ogMatches:descriptions.length===1&&og.length===1&&descriptions[0]===og[0],invalidJsonLd,types:[...types].sort(),topLevelTypes:[...topLevelTypes].sort(),services};
}
function discoveryReport(home,rows){
 // Only traverse audited, canonical, HTTP-200 pages. Other paths may still be reachable.
 const valid=row=>row.browser?.status===200&&row.browser?.canonical?.length===1&&row.browser.canonical[0]===origin+row.path&&!/noindex|nofollow/i.test([row.browser.xRobots,...(row.browser.robots||[]).map(t=>t.content)].join(' '));
 const graph=new Map(rows.filter(valid).map(r=>[r.path,r.browser.ownedLinks||[]]));
 if(home.status===200&&home.canonical?.length===1&&home.canonical[0]===origin+'/'&&!/noindex|nofollow/i.test([home.xRobots,...(home.robots||[]).map(t=>t.content)].join(' ')))graph.set('/',home.ownedLinks||[]);
 const via=new Map(),depth=new Map();const queue=graph.has('/')?['/']:[];if(queue.length)depth.set('/',0);
 for(let i=0;i<queue.length;i++){const from=queue[i];for(const to of graph.get(from)||[]){if(!graph.has(to)||depth.has(to))continue;depth.set(to,depth.get(from)+1);via.set(to,from);queue.push(to);}}
 const entries=rows.map(r=>({path:r.path,depth:depth.get(r.path)??null,via:via.get(r.path)??null}));
 return {scope:'Audited canonical subset only; missing path is not proof of orphan or index status',homeDirect:entries.filter(r=>r.depth===1).length,withinTwo:entries.filter(r=>r.depth!==null&&r.depth<=2).length,withinThree:entries.filter(r=>r.depth!==null&&r.depth<=3).length,notReachedInSample:entries.filter(r=>r.depth===null).map(r=>r.path),entries};
}
function htmlFacts(s){
 const canonical=tags(s,'link').filter(x=>attr(x,'rel').toLowerCase().split(/\s+/).includes('canonical')).map(x=>attr(x,'href'));
 const robots=tags(s,'meta').filter(x=>/^(robots|yeti)$/i.test(attr(x,'name'))).map(x=>({name:attr(x,'name'),content:attr(x,'content')}));
 const main=s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 const headings=['h1','h2','h3'].flatMap(t=>tagText(main,t).map(text=>({tag:t,text})));
 const links=tags(main,'a').map(x=>attr(x,'href')).filter(Boolean);
 const paragraphs=tagText(main,'p').filter(Boolean);
 return {canonical,robots,title:tagText(s,'title')[0]||'',h1:tagText(main,'h1'),headings:headings.length,links:links.length,uniqueLinks:new Set(links).size,paragraphs:paragraphs.length,exactRepeatedParagraphs:paragraphs.length-new Set(paragraphs).size,visibleTextApproxChars:main.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().length,bodyHash:sha(main)};
}
async function probeOnce(url,agent='browser'){
 const start=Date.now();
 try{
  const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'User-Agent':ua[agent],'x-smart24-monitor':'github-health-probe','accept':'text/html,application/xml,text/plain,*/*'}});
  const s=await r.text(),ct=r.headers.get('content-type')||'';
  return {url,agent,status:r.status,ms:Date.now()-start,bytes:Buffer.byteLength(s),location:r.headers.get('location'),xRobots:r.headers.get('x-robots-tag'),contentType:ct,...(/html/i.test(ct)?{...htmlFacts(s),...(new URL(url).origin===origin?{ownedLinks:internalOwnedLinks(s),metadata:aiMetadata(s)}:{})}:{}),...(/\/health$/.test(url)?{health:(()=>{try{const j=JSON.parse(s);return {release:j.release,nationalSeoRelease:j.nationalSeoRelease}}catch{return null}})()}:{}),...(/\/robots\.txt$/.test(url)?{robotsText:s.slice(0,3000)}:{}),...(/\/sitemap-priority\.xml$/.test(url)?{locs:[...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1])}: {})};
 }catch(e){return {url,agent,error:String(e),ms:Date.now()-start}}
}
// Preserve transient failures in the report; retry only network errors or 5xx/429 once.
async function probe(url,agent='browser'){
 const first=await probeOnce(url,agent);
 if(!first.error&&first.status!==429&&!(first.status>=500))return first;
 await new Promise(r=>setTimeout(r,900));
 const second=await probeOnce(url,agent);
 return {...second,firstAttempt:{status:first.status??null,error:first.error??null,ms:first.ms},attempts:2};
}
async function main(){
 const expected='sha256-'+sha(fs.readFileSync(require.resolve('../server.js')));
 const expectedNationalSeo=require('../lib/national-seo-release-proof.cjs').seoRelease(require('node:path').resolve(__dirname,'..'));
 const health=await probe(origin+'/health'),robots=await probe(origin+'/robots.txt'),priority=await probe(origin+'/sitemap-priority.xml');
 const aliases=[];
 for(const host of ['http://jeongukdaeri.kr','https://www.jeongukdaeri.kr','https://8882888.github.io','https://port-0-smart24-taksong-backup-mviupa4l4c8a9dbf.sel3.cloudtype.app'])for(const path of ['/','/daeri/','/taksong/','/robots.txt'])aliases.push(await probe(host+path));
 const feeds=new Map([['/sitemap-priority.xml',priority]]);
 for(const feed of ownerFeeds){if(!feeds.has(feed)){const r=await fetch(origin+feed,{signal:AbortSignal.timeout(15000)});const xml=await r.text();feeds.set(feed,{status:r.status,locs:[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1])});}}
 const rows=[];
 for(const path of allPaths){
  const url=origin+path,browser=await probe(url),yeti=await probe(url,'yeti');
  const feed=owners[path];
  const listed=(feeds.get(feed)?.locs||[]).filter(x=>x===url).length;
  const issues=[];
  for(const x of [browser,yeti]){
   if(x.status!==200)issues.push(x.agent+':HTTP '+(x.status||x.error));
   if(x.canonical?.length!==1||x.canonical?.[0]!==url)issues.push(x.agent+':canonical');
   if(/noindex/i.test([x.xRobots,...(x.robots||[]).map(t=>t.content)].join(' ')))issues.push(x.agent+':noindex');
   if(x.h1?.length!==1)issues.push(x.agent+':H1 count '+(x.h1?.length??0));
   if(!x.title)issues.push(x.agent+':missing title');
  }
  if(listed!==1)issues.push('priority sitemap occurrence '+listed);
  if(browser.title!==yeti.title||JSON.stringify(browser.h1)!==JSON.stringify(yeti.h1))issues.push('browser/Yeti title or H1 mismatch');
  rows.push({path,feed,browser,yeti,listed,issues,naverIndexed:null});
  console.log('PRIORITY34 '+JSON.stringify({path,http:[browser.status,yeti.status],ms:[browser.ms,yeti.ms],bytes:[browser.bytes,yeti.bytes],canonical:yeti.canonical,listed,issues,naverIndexed:null}));
 }
 const home=await probe(origin+'/');
 const discovery=discoveryReport(home,rows);
 const metaReview=rows.map(r=>({path:r.path,browser:r.browser.metadata||null,yeti:r.yeti.metadata||null}));
 const metaSummary={missingDescription:metaReview.filter(r=>!r.browser?.description||r.browser.descriptionCount!==1).map(r=>r.path),over80Chars:metaReview.filter(r=>r.browser?.descriptionChars>80).map(r=>r.path),ogMismatch:metaReview.filter(r=>r.browser&&!r.browser.ogMatches).map(r=>r.path),invalidJsonLd:metaReview.filter(r=>r.browser?.invalidJsonLd||r.yeti?.invalidJsonLd).map(r=>r.path),webPage:metaReview.filter(r=>r.browser?.types.includes('WebPage')).length,service:metaReview.filter(r=>r.browser?.types.includes('Service')).length,topLevelService:metaReview.filter(r=>r.browser?.topLevelTypes.includes('Service')).length,serviceWithAreaAndProvider:metaReview.filter(r=>r.browser?.services.some(s=>s.serviceType&&s.areaServed&&s.provider)).length,regionalServiceMissing:metaReview.filter(r=>/^\/(daeri|taksong)\/[^/]+\//.test(r.path)&&!r.browser?.services.some(s=>s.serviceType&&s.areaServed&&s.provider)).map(r=>r.path),breadcrumb:metaReview.filter(r=>r.browser?.types.includes('BreadcrumbList')).length};
 console.log('PRIORITY_DISCOVERY '+JSON.stringify({...discovery,entries:undefined,naverIndexed:null}));
 console.log('PRIORITY_AI_METADATA '+JSON.stringify(metaSummary));
 const comparison=[];
 for(const url of [origin+'/',origin+'/daeri/',origin+'/taksong/','https://kdaeri.co.kr/','https://k-daeri.com/'])comparison.push(url===origin+'/'?home:await probe(url));
 const summary={scope:'Public read-only HTTP; simulated Yeti, never genuine Naver or actual index',expectedServerFingerprint:expected,liveServerFingerprint:health.health?.release||null,serverFingerprintMatch:health.health?.release===expected,nationalSeoFingerprintMatch:require('../lib/national-seo-release-proof.cjs').matches(expectedNationalSeo,health.health?.nationalSeoRelease),priority34:paths.length,focusMarkets:focusPaths.length,additionalRegionalURLs:addedPaths.length,nationalServiceURLs:nationalServices.length,totalAudited:rows.length,focusMarketMissingOwnership:focusMarkets.flatMap(p=>['daeri','taksong'].map(k=>'/'+k+'/'+p+'/')).filter(p=>!owners[p]),technicalIssues:rows.filter(x=>x.issues.length).length,transientRetries:rows.flatMap(x=>[x.browser,x.yeti]).filter(x=>x.attempts===2).length,naverIndexed:null,health,robots,priority:{status:priority.status,entries:priority.locs?.length||0},aliases,comparison};
 console.log('MIGRATION_SUMMARY '+JSON.stringify(summary));
 fs.writeFileSync('live-migration-priority34.json',JSON.stringify({summary,rows,discovery,metaSummary,metaReview},null,2)+'\n');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={internalOwnedLinks,aiMetadata,discoveryReport};
