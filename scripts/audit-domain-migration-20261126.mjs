// Read-only domain migration audit: never equate HTTP tests with Naver indexing.
import {resolve4,resolve6,resolveCname} from 'node:dns/promises';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const official='https://jeongukdaeri.kr';
const legacy='https://8882888.github.io';
const direct='https://port-0-smart24-taksong-backup-mviupa4l4c8a9dbf.sel3.cloudtype.app';
const www='https://www.jeongukdaeri.kr';
const http='http://jeongukdaeri.kr';
export const hosts=[{kind:'official',base:official},{kind:'http',base:http},{kind:'www',base:www},{kind:'legacy',base:legacy},{kind:'cloudtype-direct',base:direct},{kind:'old-custom',base:'https://smartdaeritaksong.kr'},{kind:'old-custom-http',base:'http://smartdaeritaksong.kr'},{kind:'old-custom-www',base:'https://www.smartdaeritaksong.kr'},{kind:'legacy-http',base:'http://8882888.github.io'}];
const paths=['/','/taksong/','/daeri/','/taksong/sejong/','/daeri/sejong/','/service/daeri/','/service/long-distance-daeri/','/service/corporate/','/daeri/gangwon/gangreung-si/','/region/','/robots.txt','/sitemap.xml'];
export const provinceHubPaths=['seoul','busan','daegu','incheon','gwangju','daejeon','ulsan','sejong','gyeonggi','gangwon','chungbuk','chungnam','jeonbuk','jeonnam','gyeongbuk','gyeongnam','jeju'].flatMap(p=>['/daeri/'+p+'/','/taksong/'+p+'/']);
const attr=(tag,k)=>tag.match(new RegExp('\\b'+k+'\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]','i'))?.[1]||'';
// Inspect actual navigation and canonical references, not plain text or GitHub source links.
export function legacyPageReferences(html,base=official){
 const links=new Set();
 const markup=String(html).replace(/<!--[^]*?-->/g,'').replace(/<script\b[^]*?<\/script\s*>/gi,'').replace(/<style\b[^]*?<\/style\s*>/gi,'');
 for(const match of markup.matchAll(/<(?:a|link)\b[^>]*>/gi)){
  const rawHref=match[0].match(/\s+href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const href=(rawHref?.[1]??rawHref?.[2]??rawHref?.[3]??'').trim().replace(/&amp;/g,'&');
  if(!href)continue;
  try{
   const url=new URL(href,base);
   if(['8882888.github.io','smartdaeritaksong.kr','www.smartdaeritaksong.kr',new URL(direct).hostname].includes(url.hostname)&&['http:','https:'].includes(url.protocol))links.add(url.origin+url.pathname+url.search);
  }catch{}
 }
 return [...links].sort();
}
export function classify({kind,status,location,url,canonical,robots,blockedHeader,body='',contentType='',targetOrigin=official}) {
 const p=new URL(url).pathname+new URL(url).search;
 const target=targetOrigin+p;
 if(kind==='official'){
  if(status!==200)return 'OFFICIAL_HTTP_ERROR';
  if(p==='/robots.txt')return /Disallow:\s*\/\s*(?:\r?\n|$)/i.test(body)?'OFFICIAL_ROBOTS_REVIEW':'OFFICIAL_ROBOTS_AVAILABLE';
  if(p==='/sitemap.xml')return /<(urlset|sitemapindex)\b/i.test(body)?'OFFICIAL_SITEMAP_AVAILABLE':'OFFICIAL_SITEMAP_INVALID';
  if(!/text\/html/i.test(contentType)||canonical!==target||/\b(noindex|none)\b/i.test(robots||'')||blockedHeader)return 'OFFICIAL_INDEX_SIGNAL_REVIEW';
  return 'OFFICIAL_SELF_CANONICAL';
 }
 if([301,308].includes(status)&&location===target)return 'PERMANENT_REDIRECT';
 if([302,307].includes(status)&&location===target)return 'TEMPORARY_REDIRECT_REVIEW';
 if([301,302,307,308].includes(status))return 'WRONG_REDIRECT_REVIEW';
 if([404,410].includes(status))return 'RETIRED_NO_CONTENT';
 if(status===200){
  if(p==='/robots.txt')return 'ALIAS_ROBOTS_SERVED';
  if(p==='/sitemap.xml')return 'ALIAS_SITEMAP_SERVED';
  if(kind.startsWith('old-custom'))return 'SEPARATE_OLD_HOST_200_REVIEW';
  return canonical===target?'DUPLICATE_200_CANONICAL_ONLY':'DUPLICATE_200_WRONG_OR_MISSING_CANONICAL';
 }
 return 'ALIAS_HTTP_REVIEW';
}
async function probe(h,p,agent='Smart24-Domain-Migration-ReadOnly/1.0'){
 const url=h.base+p;
 const started=performance.now();
 try{
  const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':agent,'X-Smart24-Monitor':'github-health-probe','Cache-Control':'no-cache'}});
  const ttfbMs=Math.round(performance.now()-started);
  const body=await res.text();
  const elapsedMs=Math.round(performance.now()-started);
  const visibleText=body.replace(/<(script|style|noscript)\b[^>]*>[^]*?<\/\1>/gi,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  const canonical=[...body.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attr(t,'rel').toLowerCase().split(/\s+/).includes('canonical')).map(t=>attr(t,'href'));
  const robots=[...body.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0]).filter(t=>/^(robots|yeti)$/i.test(attr(t,'name'))).map(t=>attr(t,'content')).join(',');
  const x=res.headers.get('x-robots-tag')||'';
  const blockedHeader=x.split(/,|\n/).some(t=>/^\s*(?:(?:yeti|robots):\s*)?(?:noindex|none)(?:\s|$)/i.test(t));
  const location=res.headers.get('location')?new URL(res.headers.get('location'),url).href:null;
  const raw={kind:h.kind,url,agent,targetOrigin:h.target||official,status:res.status,ttfbMs,elapsedMs,bytes:Buffer.byteLength(body),visibleTextHash:createHash('sha256').update(visibleText).digest('hex'),location,canonical:canonical.length===1?canonical[0]:null,robots,blockedHeader,contentType:res.headers.get('content-type')||''};
  return {...raw,result:classify({...raw,body}),legacyPageReferences:h.kind==='official'&&res.status===200&&/text\/html/i.test(raw.contentType)?legacyPageReferences(body,url):[],title:body.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]||null,ssrTextChars:p==='/'?body.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<style\b[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().length:null,sitemapLocCount:p==='/sitemap.xml'?[...body.matchAll(/<loc>([^<]+)<\/loc>/gi)].length:null,sitemapLocHosts:p==='/sitemap.xml'?[...new Set([...body.matchAll(/<loc>([^<]+)<\/loc>/gi)].map(m=>{try{return new URL(m[1].trim()).hostname}catch{return 'invalid'}}))].slice(0,20):null,...(p==='/robots.txt'?{robotsRules:body.split(/\r?\n/).filter(l=>/^(User-agent|Allow|Disallow|Sitemap):/i.test(l)).slice(0,30)}:{})};
 }catch(e){return {kind:h.kind,url,result:'UNREACHABLE_UNVERIFIED',elapsedMs:Math.round(performance.now()-started),error:String(e.message)}}
}
async function dns(host){
 const output={host};
 for(const [key,fn] of [['A',resolve4],['AAAA',resolve6],['CNAME',resolveCname]])try{output[key]=await fn(host)}catch(e){output[key]={error:e.code||e.message}}
 return output;
}

// Bounded same-origin sitemap traversal. Never follow an external host or redirect.
export async function collectSitemapPages(origin, read, {maxMaps=40,maxDepth=3,extraFeeds=[]}={}){
 const queue=[...new Set([origin+'/sitemap.xml',...extraFeeds.map(p=>new URL(p,origin).href)])].map(url=>({url,depth:0})),seen=new Set(),pages=new Set(),issues=[];
 while(queue.length&&seen.size<maxMaps){
  const {url,depth}=queue.shift();
  if(seen.has(url))continue;
  seen.add(url);
  try{
   const xml=await read(url);
   const index=/<sitemapindex\b/i.test(xml);
   if(!index&&!/<urlset\b/i.test(xml))throw Error('invalid sitemap root');
   const locs=[...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)];
   if(!locs.length)throw Error('empty sitemap');
   for(const m of locs){
    let u;try{u=new URL(m[1].trim().replace(/&amp;/g,'&'))}catch{issues.push('invalid loc in '+url);continue}
    if(u.origin!==origin||u.username||u.password||u.hash){issues.push('off-origin or invalid loc in '+url);continue}
    if(index){
     if(u.search){issues.push('unexpected sitemap query in '+url);continue}
     if(depth>=maxDepth){issues.push('depth limit at '+u.pathname);continue}
     if(!seen.has(u.href)&&!queue.some(x=>x.url===u.href))queue.push({url:u.href,depth:depth+1});
    }else if(u.pathname!=='/'&&!u.search&&!/^\/(?:api|orders)(?:\/|$)/.test(u.pathname))pages.add(u.pathname);
   }
  }catch(e){issues.push(url+': '+String(e.message))}
 }
 if(queue.length)issues.push('map limit reached; '+queue.length+' pending');
 return {mapsVisited:seen.size,pages:[...pages],issues};
}

// Follow only known migration hosts; retain each status, canonical and final URL.
export async function traceMigration(start, request, allowed=new Set(hosts.map(h=>new URL(h.base).hostname))){
 const chain=[],seen=new Set();let url=start;
 for(let i=0;i<6;i++){
  if(seen.has(url))return {start,chain,result:'REDIRECT_LOOP'};
  seen.add(url);const u=new URL(url);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!allowed.has(u.hostname))return {start,chain,result:'UNEXPECTED_REDIRECT_DESTINATION',destination:url};
  const row=await request(url);chain.push(row);
  if(![301,302,307,308].includes(row.status))return {start,chain,result:row.status===200?'FINAL_200':row.status===404||row.status===410?'FINAL_RETIRED_NO_CONTENT':'FINAL_UNVERIFIED'};
  if(!row.location)return {start,chain,result:'MISSING_LOCATION'};
  url=new URL(row.location,url).href;
 }
 return {start,chain,result:'REDIRECT_LIMIT'};
}
// The historic service alias intentionally redirects to the canonical driver hub.
export function expectedMigrationTarget(url){
 const u=new URL(url);
 return official+(u.pathname==='/service/daeri/'?'/daeri/':u.pathname)+u.search;
}
export function assessMigrationChain(trace){
 const final=trace.chain.at(-1),expected=expectedMigrationTarget(trace.start);
 if(trace.result==='FINAL_RETIRED_NO_CONTENT'&&final&&new URL(final.url).hostname==='8882888.github.io')return 'RETIRED_WITHOUT_TRANSFER';
 if(trace.result==='FINAL_200'&&final){
  if(final.url===expected&&trace.chain.length>1&&trace.chain.slice(0,-1).every(x=>[301,308].includes(x.status))&&['OFFICIAL_SELF_CANONICAL','OFFICIAL_ROBOTS_AVAILABLE','OFFICIAL_SITEMAP_AVAILABLE'].includes(final.result))return 'VERIFIED_PERMANENT_CANONICAL_TRANSFER';
  if(new URL(final.url).hostname==='smartdaeritaksong.kr')return 'SEPARATE_OLD_HOST_STILL_PUBLIC';
 }
 return 'CHAIN_REQUIRES_REVIEW';
}
// Keep independent-site observations and retired URLs visible without mistaking
// them for defects on the currently operating official host.
export function migrationFindingGroup(row, assessment){
 if(assessment==='VERIFIED_PERMANENT_CANONICAL_TRANSFER')return 'verified-transfer';
 if(assessment==='RETIRED_WITHOUT_TRANSFER'||(row.kind==='legacy'&&row.result==='RETIRED_NO_CONTENT'))return 'retired-without-transfer';
 if(assessment==='SEPARATE_OLD_HOST_STILL_PUBLIC'||(row.kind?.startsWith('old-custom')&&row.status===200))return 'independent-host';
 return 'technical-review';
}
async function main(){
 const records=[];
 for(const p of paths)records.push(...await Promise.all(hosts.map(h=>probe(h,p))));
 // Check every province/service pair on the official and retired hosts.
 // Small batches keep the read-only check bounded without flooding production.
 const extra=provinceHubPaths.filter(p=>!paths.includes(p));
 for(let i=0;i<extra.length;i+=4){
  records.push(...await Promise.all(extra.slice(i,i+4).flatMap(p=>hosts.filter(h=>h.kind==='official'||h.kind==='legacy').map(h=>probe(h,p)))));
 }
 // Verify each observed redirect, including the intentional service alias.
 // Reuse observed first hops rather than refetching the entire sample.
 const observed=new Map(records.map(row=>[row.url,row]));
 const chainStarts=[...new Set([...records.filter(row=>[301,302,307,308].includes(row.status)).map(row=>row.url),...hosts.filter(h=>h.kind!=='official').flatMap(h=>['/','/daeri/','/service/long-distance-daeri/'].map(p=>h.base+p))])];
 const redirectChains=[];
 for(let i=0;i<chainStarts.length;i+=4)redirectChains.push(...await Promise.all(chainStarts.slice(i,i+4).map(async start=>{
  const trace=await traceMigration(start,async url=>{if(observed.has(url))return observed.get(url);const u=new URL(url);const h=hosts.find(x=>x.base===u.origin);return probe(h||{kind:'alias',base:u.origin},u.pathname+u.search)});
  return {...trace,assessment:assessMigrationChain(trace)};
 })));
 const chainByStart=new Map(redirectChains.map(t=>[t.start,t]));
 const chainSummary={};for(const t of redirectChains)chainSummary[t.assessment]=(chainSummary[t.assessment]||0)+1;
 const verifiedAlias=records.filter(r=>r.kind==='official'&&r.url===official+'/service/daeri/'&&chainByStart.get(r.url)?.assessment==='VERIFIED_PERMANENT_CANONICAL_TRANSFER').map(r=>r.url);
 const unresolvedRecords=records.filter(r=>{
  if(verifiedAlias.includes(r.url))return false;
  if(r.result==='WRONG_REDIRECT_REVIEW'&&chainByStart.get(r.url)?.assessment==='VERIFIED_PERMANENT_CANONICAL_TRANSFER')return false;
  return /^(UNREACHABLE_UNVERIFIED|ALIAS_HTTP_REVIEW|OFFICIAL_.*(?:ERROR|REVIEW|INVALID)|DUPLICATE_200|SEPARATE_OLD_HOST_200_REVIEW|TEMPORARY_REDIRECT|WRONG_REDIRECT|ALIAS_SITEMAP_SERVED)/.test(r.result);
 });

 const findingsByGroup={};
 for(const row of records){
  const group=migrationFindingGroup(row,chainByStart.get(row.url)?.assessment);
  if(group==='technical-review'&&!unresolvedRecords.includes(row))continue;
  (findingsByGroup[group]??=[]).push({url:row.url,result:row.result,chainAssessment:chainByStart.get(row.url)?.assessment??null});
 }
 const owners=JSON.parse(readFileSync(new URL('../data/sitemap-url-owners.json',import.meta.url),'utf8'));
 const knownFeeds=[...new Set(Object.values(owners))];
 const sitemapInventory=await collectSitemapPages(official,async url=>{const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'X-Smart24-Monitor':'github-health-probe'}});if(res.status!==200)throw Error('HTTP '+res.status);return res.text()},{extraFeeds:knownFeeds});
 const expectedPages=Object.keys(owners).filter(p=>p!=='/');
 const listed=new Set(sitemapInventory.pages.map(p=>decodeURIComponent(p)));
 const missing=expectedPages.filter(p=>!listed.has(p));
 const unexpectedSitemapPages=[...listed].filter(p=>!Object.hasOwn(owners,p));
 const samples=records.filter(r=>r.kind==='official'&&r.status===200&&r.canonical&&Number.isFinite(r.elapsedMs));
 const percentile=(rows,key,q)=>{const sorted=rows.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b);return sorted.length?sorted[Math.max(0,Math.ceil(q*sorted.length)-1)]:null};
 const timing={scope:'External HTTP samples, not server CPU/RAM utilization or verified Yeti',samples:samples.length,p50TtfbMs:percentile(samples,'ttfbMs',.5),p95TtfbMs:percentile(samples,'ttfbMs',.95),p95TotalMs:percentile(samples,'elapsedMs',.95),maxTotalMs:percentile(samples,'elapsedMs',1),largestBytes:percentile(samples,'bytes',1),slowest:samples.slice().sort((a,b)=>b.elapsedMs-a.elapsedMs).slice(0,5).map(({url,ttfbMs,elapsedMs,bytes})=>({url,ttfbMs,elapsedMs,bytes}))};
 const crossHostComparisons=records.filter(r=>r.kind==='old-custom'&&r.status===200&&r.canonical).map(r=>{const other=records.find(x=>x.kind==='official'&&new URL(x.url).pathname===new URL(r.url).pathname);return {old:r.url,official:other?.url,oldCanonical:r.canonical,officialCanonical:other?.canonical,exactNormalizedTextMatch:other?.status===200?other.visibleTextHash===r.visibleTextHash:null}});
 const provinceRecords=records.filter(r=>provinceHubPaths.includes(new URL(r.url).pathname));
 const legacyReferences=records.filter(r=>r.legacyPageReferences?.length).map(r=>({url:r.url,links:r.legacyPageReferences}));
 const dnsRecords=await Promise.all([...new Set(hosts.map(h=>new URL(h.base).hostname))].map(dns));
 const totals={};for(const row of records)totals[row.result]=(totals[row.result]||0)+1;
 const report={at:new Date().toISOString(),scope:'HTTP/DNS public read-only; NOT Naver index count',totals,dns:dnsRecords,provinceHubCount:provinceHubPaths.length,provinceOfficialChecked:provinceRecords.filter(r=>r.kind==='official').length,provinceLegacyChecked:provinceRecords.filter(r=>r.kind==='legacy').length,legacyReferences,redirectChains,chainSummary,verifiedAlias,findingsByGroup,unresolvedRecords:unresolvedRecords.map(({url,result})=>({url,result})),timing,crossHostComparisons,sitemapInventory:{mapsVisited:sitemapInventory.mapsVisited,expectedFeeds:knownFeeds.length,uniqueNonRootPages:sitemapInventory.pages.length,missing,extra:unexpectedSitemapPages,issues:sitemapInventory.issues},records};
 console.log(JSON.stringify(report,null,2));
 // Explicitly distinguish open technical issues from an unavailable alias.
 if(sitemapInventory.issues.length||missing.length||unexpectedSitemapPages.length||legacyReferences.length||unresolvedRecords.length||redirectChains.some(t=>t.assessment==='CHAIN_REQUIRES_REVIEW'))process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e);process.exitCode=1});
