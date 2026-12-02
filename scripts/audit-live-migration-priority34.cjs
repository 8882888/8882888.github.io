'use strict';
// Read-only production diagnosis. User-agent simulation is NOT verified Naver access or indexing.
const fs=require('node:fs');
const crypto=require('node:crypto');
const origin='https://jeongukdaeri.kr';
const provinces=['seoul','busan','daegu','incheon','gwangju','daejeon','ulsan','sejong','gyeonggi','gangwon','chungbuk','chungnam','jeonbuk','jeonnam','gyeongbuk','gyeongnam','jeju'];
const paths=provinces.flatMap(p=>['daeri','taksong'].map(k=>'/'+k+'/'+p+'/'));
const owners=require('../data/sitemap-url-owners.json');
if(paths.length!==34||paths.some(p=>owners[p]!=='/sitemap-priority.xml'))throw Error('34 priority ownership mismatch');
const ua={browser:'Mozilla/5.0 (compatible; Smart24ReadOnlyAudit/1.0)',yeti:'Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)'};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex').slice(0,16);
const tags=(s,t)=>[...s.matchAll(new RegExp('<'+t+'\\b[^>]*>','gi'))].map(x=>x[0]);
const attr=(s,k)=>{const m=s.match(new RegExp('\\b'+k+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));return m?(m[1]??m[2]??m[3]):''};
const tagText=(s,t)=>[...s.matchAll(new RegExp('<'+t+'\\b[^>]*>([\\s\\S]*?)<\\/'+t+'>','gi'))].map(m=>m[1].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim());
function htmlFacts(s){
 const canonical=tags(s,'link').filter(x=>attr(x,'rel').toLowerCase().split(/\s+/).includes('canonical')).map(x=>attr(x,'href'));
 const robots=tags(s,'meta').filter(x=>/^(robots|yeti)$/i.test(attr(x,'name'))).map(x=>({name:attr(x,'name'),content:attr(x,'content')}));
 const main=s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 const headings=['h1','h2','h3'].flatMap(t=>tagText(main,t).map(text=>({tag:t,text})));
 const links=tags(main,'a').map(x=>attr(x,'href')).filter(Boolean);
 const paragraphs=tagText(main,'p').filter(Boolean);
 return {canonical,robots,title:tagText(s,'title')[0]||'',h1:tagText(main,'h1'),headings:headings.length,links:links.length,uniqueLinks:new Set(links).size,paragraphs:paragraphs.length,exactRepeatedParagraphs:paragraphs.length-new Set(paragraphs).size,visibleTextApproxChars:main.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().length,bodyHash:sha(main)};
}
async function probe(url,agent='browser'){
 const start=Date.now();
 try{
  const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'User-Agent':ua[agent],'x-smart24-monitor':'github-health-probe','accept':'text/html,application/xml,text/plain,*/*'}});
  const s=await r.text(),ct=r.headers.get('content-type')||'';
  return {url,agent,status:r.status,ms:Date.now()-start,bytes:Buffer.byteLength(s),location:r.headers.get('location'),xRobots:r.headers.get('x-robots-tag'),contentType:ct,...(/html/i.test(ct)?htmlFacts(s):{}),...(/\/health$/.test(url)?{health:(()=>{try{const j=JSON.parse(s);return {release:j.release,nationalSeoRelease:j.nationalSeoRelease}}catch{return null}})()}:{}),...(/\/robots\.txt$/.test(url)?{robotsText:s.slice(0,3000)}:{}),...(/\/sitemap-priority\.xml$/.test(url)?{locs:[...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1])}: {})};
 }catch(e){return {url,agent,error:String(e),ms:Date.now()-start}}
}
async function main(){
 const expected='sha256-'+sha(fs.readFileSync(require.resolve('../server.js')));
 const health=await probe(origin+'/health'),robots=await probe(origin+'/robots.txt'),priority=await probe(origin+'/sitemap-priority.xml');
 const aliases=[];
 for(const host of ['http://jeongukdaeri.kr','https://www.jeongukdaeri.kr','https://8882888.github.io','https://port-0-smart24-taksong-backup-mviupa4l4c8a9dbf.sel3.cloudtype.app'])for(const path of ['/','/daeri/','/taksong/','/robots.txt'])aliases.push(await probe(host+path));
 const rows=[];
 for(const path of paths){
  const url=origin+path,browser=await probe(url),yeti=await probe(url,'yeti');
  const listed=(priority.locs||[]).filter(x=>x===url).length;
  const issues=[];
  for(const x of [browser,yeti]){
   if(x.status!==200)issues.push(x.agent+':HTTP '+(x.status||x.error));
   if(x.canonical?.length!==1||x.canonical?.[0]!==url)issues.push(x.agent+':canonical');
   if(/noindex/i.test([x.xRobots,...(x.robots||[]).map(t=>t.content)].join(' ')))issues.push(x.agent+':noindex');
   if(!x.h1?.length)issues.push(x.agent+':missing H1');
  }
  if(listed!==1)issues.push('priority sitemap occurrence '+listed);
  if(browser.title!==yeti.title||JSON.stringify(browser.h1)!==JSON.stringify(yeti.h1))issues.push('browser/Yeti title or H1 mismatch');
  rows.push({path,browser,yeti,listed,issues,naverIndexed:null});
  console.log('PRIORITY34 '+JSON.stringify({path,http:[browser.status,yeti.status],ms:[browser.ms,yeti.ms],bytes:[browser.bytes,yeti.bytes],canonical:yeti.canonical,listed,issues,naverIndexed:null}));
 }
 const comparison=[];
 for(const url of [origin+'/',origin+'/daeri/',origin+'/taksong/','https://kdaeri.co.kr/','https://k-daeri.com/'])comparison.push(await probe(url));
 const summary={scope:'Public read-only HTTP; simulated Yeti, never genuine Naver or actual index',expectedServerFingerprint:expected,liveServerFingerprint:health.health?.release||null,serverFingerprintMatch:health.health?.release===expected,priority34:rows.length,technicalIssues:rows.filter(x=>x.issues.length).length,naverIndexed:null,health,robots,priority:{status:priority.status,entries:priority.locs?.length||0},aliases,comparison};
 console.log('MIGRATION_SUMMARY '+JSON.stringify(summary));
 fs.writeFileSync('live-migration-priority34.json',JSON.stringify({summary,rows},null,2)+'\n');
}
main().catch(e=>{console.error(e);process.exitCode=1});
