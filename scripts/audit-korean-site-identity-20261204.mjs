import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const NAME='전국대리운전';
const ROOT='https://jeongukdaeri.kr/';
const attr=(tag,key)=>{const m=tag.match(new RegExp('(?:^|\\s)'+key+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'));return m?.[1]??m?.[2]??m?.[3]??''};
function identity(html){
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]??'';
 const tags=head.match(/<meta\b[^>]*>/gi)??[];
 const meta=(key,value)=>tags.filter(t=>attr(t,key).toLowerCase()===value).map(t=>attr(t,'content'));
 const sites=[];
 for(const m of head.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{const data=JSON.parse(m[1]);const walk=x=>{if(!x||typeof x!=='object')return;if([x['@type']].flat().includes('WebSite'))sites.push({name:x.name??null,url:x.url??null,alternateName:x.alternateName??null});for(const v of Object.values(x))walk(v)};walk(data)}catch{}
 }
 return {title:head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]??'',ogSiteName:meta('property','og:site_name'),applicationName:meta('name','application-name'),canonical:(head.match(/<link\b[^>]*>/gi)??[]).filter(t=>attr(t,'rel')==='canonical').map(t=>attr(t,'href')),webSites:sites};
}
const local=readFileSync('index.html','utf8');
const x=identity(local);
assert.deepEqual(x.ogSiteName,[NAME]);assert.deepEqual(x.applicationName,[NAME]);assert.deepEqual(x.canonical,[ROOT]);
assert.deepEqual(x.webSites,[{name:NAME,url:ROOT,alternateName:null}]);
assert.ok(local.includes('>전국대리운전 공식 홈페이지</a>'));
assert.ok(local.includes('title="전국대리운전 실제 운행사례 새 글"'));
assert.ok(local.includes('href="tel:18114294"'));
console.log('KOREAN_IDENTITY_SOURCE_PASS',JSON.stringify(x));
if(process.argv.includes('--compare-live')){
 for(const url of [ROOT,'https://kdaeri.co.kr/','https://k-daeri.com/','https://goldtaksong.kr/','https://golddaeri.kr/','https://gosudaeri.kr/','https://gosudaeri.com/','https://gosutaksong.kr/','https://gosutaksong.com/','https://major.15881146.com/','https://matkimcar.com/']){
  try{const response=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'Mozilla/5.0 (compatible; public site metadata comparison)','Cache-Control':'no-cache'}});const html=await response.text();console.log('PUBLIC_SITE_IDENTITY',JSON.stringify({requested:url,status:response.status,finalUrl:response.url,...identity(html)}))}
  catch(e){console.log('PUBLIC_SITE_IDENTITY_UNAVAILABLE',JSON.stringify({requested:url,error:String(e.message)}))}
 }
 console.log('SCOPE: read-only public HTML, not actual Naver SERP display, crawl/index or traffic; production may precede this PR.');
}

// PRs inspect the current deployment, not a not-yet-deployed candidate.
// Only the observed retired root alias may be reported as pending before deployment.
function rootAliasStatus(webSites,predeploy){
 const target=[{name:NAME,url:ROOT,alternateName:null}];
 const previous=[{name:NAME,url:ROOT,alternateName:'스마트24'}];
 if(predeploy&&JSON.stringify(webSites)===JSON.stringify(previous))return 'pending-deployment';
 assert.deepEqual(webSites,target,'root WebSite identity');
 return 'current';
}
assert.equal(rootAliasStatus([{name:NAME,url:ROOT,alternateName:null}],false),'current');
assert.equal(rootAliasStatus([{name:NAME,url:ROOT,alternateName:'스마트24'}],true),'pending-deployment');
assert.throws(()=>rootAliasStatus([{name:NAME,url:ROOT,alternateName:'스마트24'}],false));
assert.throws(()=>rootAliasStatus([{name:NAME,url:ROOT,alternateName:'unknown'}],true));
assert.throws(()=>rootAliasStatus([{name:'unknown',url:ROOT,alternateName:'스마트24'}],true));
assert.throws(()=>rootAliasStatus([],true));
if(process.argv.includes('--audit-regions')){
 const predeploy=process.argv.includes('--predeploy');
 const owners=JSON.parse(readFileSync('data/sitemap-url-owners.json','utf8'));
 const provinces=['seoul','busan','daegu','incheon','gwangju','daejeon','ulsan','sejong','gyeonggi','gangwon','chungbuk','chungnam','jeonbuk','jeonnam','gyeongbuk','gyeongnam','jeju'];
 const hubs=['/','/daeri/','/taksong/','/coverage/','/service/long-distance-daeri/','/service/taksong/','/service/corporate/'];
 const regional=provinces.flatMap(p=>['/daeri/'+p+'/','/taksong/'+p+'/']);
 const recent=JSON.parse(readFileSync('data/owner-december-sitemap-20261204.json','utf8')).paths;
 const routes=[...hubs,...regional,...recent];
 assert.equal(routes.length,59);assert.equal(new Set(routes).size,59);
 for(const p of routes)assert.ok(owners[p],'missing sitemap ownership '+p);
 const modes=[['ordinary','Mozilla/5.0 (compatible; read-only site-identity audit/1.0)'],['yeti-simulation','Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)']];
 const results=[];
 for(const p of routes){
  const checks=[];
  for(const [mode,ua] of modes){
   try{
    const url=new URL(p,ROOT).href;
    const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':ua,'Cache-Control':'no-cache','Pragma':'no-cache'}});
    assert.equal(response.status,200,'HTTP status');
    const html=await response.text(),x=identity(html);
    assert.deepEqual(x.ogSiteName,[NAME],'og:site_name');
    assert.deepEqual(x.applicationName,[NAME],'application-name');
    assert.deepEqual(x.canonical,[url],'canonical');
    assert.ok(/[가-힣]/.test(x.title),'missing Korean title');
    const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]??'';
    const robots=(head.match(/<meta\b[^>]*>/gi)??[]).filter(t=>['robots','yeti'].includes(attr(t,'name').toLowerCase())).map(t=>attr(t,'content'));
    assert.ok(![...robots,response.headers.get('x-robots-tag')||''].some(t=>/\b(?:noindex|none)\b/i.test(t)),'index restriction');
    for(const w of x.webSites){assert.equal(w.name,NAME,'WebSite name');assert.equal(w.url,ROOT,'WebSite URL')}
    let aliasStatus='current';
    if(p==='/'){
     aliasStatus=rootAliasStatus(x.webSites,predeploy);
     assert.ok(html.includes('>전국대리운전 공식 홈페이지</a>'),'new homepage anchor not deployed');
     assert.ok(html.includes('title="전국대리운전 실제 운행사례 새 글"'),'new homepage RSS link label');
    }
    checks.push({mode,ok:true,title:x.title,aliasStatus});
   }catch(e){checks.push({mode,ok:false,error:String(e.message).slice(0,350)})}
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  const row={path:p,checks,ok:checks.every(c=>c.ok),sameTitle:checks.length===2&&checks.every(c=>c.ok)&&checks[0].title===checks[1].title};
  row.ok=row.ok&&row.sameTitle&&checks[0].aliasStatus===checks[1].aliasStatus;
  row.pendingDeployment=row.ok&&checks.some(c=>c.aliasStatus==='pending-deployment');
  results.push(row);console.log('KOREAN_LIVE_ROUTE '+JSON.stringify(row));
 }
 const report={phase:predeploy?'predeploy-baseline':'strict-production',checked:results.length,passed:results.filter(r=>r.ok&&!r.pendingDeployment).length,pendingDeployment:results.filter(r=>r.pendingDeployment).length,failed:results.filter(r=>!r.ok).length,requests:results.reduce((n,r)=>n+r.checks.length,0),hubs:hubs.length,provinceServiceRoutes:regional.length,recentLocalityRoutes:recent.length,scope:'Read-only production HTTP and simulated Yeti UA; not actual Naver crawl, index, displayed brand or traffic',naverIndexed:null,naverDisplayedBrand:null};
 console.log('KOREAN_LIVE_REGIONAL_IDENTITY '+JSON.stringify(report));
 if(report.pendingDeployment)console.log('PENDING_DEPLOYMENT: root still exposes retired alias; strict production verification is required after rollout.');
 if(report.failed||(!predeploy&&report.pendingDeployment))process.exitCode=1;
}
