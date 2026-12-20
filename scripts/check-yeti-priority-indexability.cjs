'use strict';
// Production Yeti User-Agent compatibility smoke test for real search landing pages.
// This does not simulate Naver's IP, indexing decision, or ranking.
const fs=require('node:fs');
const path=require('node:path');
const BASE='https://jeongukdaeri.kr';
const YETI='Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)';
const PROVINCE_DAERI_TARGETS=Object.freeze([
 '/daeri/seoul/','/daeri/busan/','/daeri/daegu/','/daeri/incheon/',
 '/daeri/gwangju/','/daeri/daejeon/','/daeri/ulsan/','/daeri/sejong/',
 '/daeri/gyeonggi/','/daeri/gangwon/','/daeri/chungbuk/','/daeri/chungnam/',
 '/daeri/jeonbuk/','/daeri/jeonnam/','/daeri/gyeongbuk/','/daeri/gyeongnam/',
 '/daeri/jeju/'
]);
const PROVINCE_TAKSONG_TARGETS=Object.freeze(PROVINCE_DAERI_TARGETS.map(route=>route.replace(/^\/daeri\//,'/taksong/')));
const TARGETS=[
 '/',
 '/daeri/','/taksong/',
 ...PROVINCE_DAERI_TARGETS,
 ...PROVINCE_TAKSONG_TARGETS,
 '/service/long-distance-daeri/',
 '/service/long-distance-taksong/',
 '/special/24-hour-service/',
 '/service/corporate/',
 '/service/card-daeri/',
 '/service/heavy-truck-taksong/',
 '/daeri/gangwon/jeongseon-gun/sabuk-eup/',
 '/daeri/gangwon/jeongseon-gun/gohan-eup/',
 '/지리산탁송/',
 '/route-taksong/courses/nakdonggang/',
 '/route-taksong/courses/seomjin/',
 '/route-taksong/courses/eastcoast/',
 '/special/national-cycling-tour/',
 '/fare/',
 '/daeri/gangwon/gangreung-si/',
 '/taksong/gangwon/gangreung-si/',
 '/route-taksong/centers/',
 '/taksong/busan/gijang-gun/',
 '/taksong/gangwon/wonju-si/',
 '/taksong/gyeongnam/jinju-si/',
 '/taksong/gyeongbuk/gimcheon-si/',
 '/taksong/jeonnam/naju-si/',
 '/taksong/busan/fare/',
 '/설악산탁송/'
];
function attribute(tag,name){
 const m=tag.match(new RegExp('(?:\\s|<)'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));
 return m?(m[1]??m[2]??m[3]??''):'';
}
function noindex(value){
 return /(?:^|[\s,;])(?:noindex|none)(?:$|[\s,;])/i.test(String(value||''));
}
function xRobotsIndexAgents(value){
 const out=new Set();
 for(const line of String(value||'').split(/\r?\n/)){
  let agent='robots';
  for(const part of line.split(',')){
   const text=part.trim();
   const scoped=text.match(/^([a-z][a-z0-9_-]*)\s*:\s*(.*)$/i);
   const directive=scoped?scoped[2]:text;
   if(scoped)agent=scoped[1].toLowerCase();
   if(noindex(directive))out.add(agent);
  }
 }
 return [...out];
}
function inspectHtml(html,expectedUrl,headers,options={}){
 const issues=[];
 // Exclude inert markup before counting actual document elements.
 html=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1]||'';
 const body=html.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1]||'';
 const visibleText=value=>value.replace(/<[^>]+>/g,'').replace(/&(?:nbsp|#160|#x[aA]0);/gi,' ').trim();
 const titles=[...head.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/gi)];
 const title=titles.length===1?visibleText(titles[0][1]):'';
 if(!title)issues.push('missing_title');
 if(titles.length>1)issues.push('multiple_titles');
 if(![...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi)].some(m=>visibleText(m[1])))issues.push('missing_server_rendered_h1');
 const tags=head.match(/<link\b[^>]*>/gi)||[];
 const canonicals=tags.filter(tag=>attribute(tag,'rel').toLowerCase().split(/\s+/).includes('canonical'));
 const target=canonicals.length===1?attribute(canonicals[0],'href'):'';
 if(canonicals.length!==1)issues.push('missing_or_multiple_canonical');
 else if(!target.trim())issues.push('empty_canonical');
 else {
  try{if(new URL(target,expectedUrl).href!==expectedUrl)issues.push('canonical_mismatch');}
  catch{issues.push('invalid_canonical')}
 }
 const robots=(html.match(/<meta\b[^>]*>/gi)||[]).filter(tag=>/^(robots|yeti)$/i.test(attribute(tag,'name')))
  .map(tag=>attribute(tag,'content'));
 if(robots.some(noindex))issues.push('html_noindex');
 // "Googlebot: noindex" does not block Naver Yeti. Header directives
 // without an agent or specifically scoped to Yeti do.
 if(xRobotsIndexAgents(headers.get('x-robots-tag')).some(agent=>agent==='robots'||agent==='yeti'))
  issues.push('header_noindex');
 const descriptionTags=(head.match(/<meta\b[^>]*>/gi)||[]).filter(tag=>attribute(tag,'name').toLowerCase()==='description');
 const description=descriptionTags.length===1?attribute(descriptionTags[0],'content').trim():'';
 if(!description)issues.push('missing_description');
 // GEO/AEO must be visible in the server response, not populated only by JavaScript.
 // Only the 17 province hubs and two national service hubs are required here;
 // sparse village pages retain their existing quality/noindex protections.
 if(options.provinceHub){
  if(!/<section\b[^>]*\bid=["']regional-direct-answer["']/i.test(html))issues.push('missing_regional_answer_first');
  if(!/<h2\b[^>]*\bid=["']regional-direct-question["']/i.test(html))issues.push('missing_regional_answer_question');
  if(!/href=["']\/fare\/\?service=(?:daeri|taksong)/i.test(html))issues.push('missing_regional_fare_lookup');
  if(!/href=["']\/reviews\/history\/\?region=/i.test(html))issues.push('missing_regional_history_lookup');
 }
 if(options.nationalService){
  const answerId='national-'+options.nationalService+'-direct-answer';
  if(!html.includes('id="'+answerId+'"'))issues.push('missing_national_answer_first');
 }
 return {title,description,canonical:target,issues};
}
async function checkOne(route,fetchImpl=fetch,base=BASE){
 const url=new URL(route,base).href;
 let response;
 try{
  response=await fetchImpl(url,{redirect:'manual',signal:AbortSignal.timeout(20000),
   headers:{'user-agent':YETI,'x-smart24-monitor':'github-health-probe','accept':'text/html,application/xhtml+xml'}});
 }catch(error){return {route,url,status:0,issues:['fetch_failure'],detail:String(error).slice(0,220)};}
 const issues=[],status=response.status,contentType=response.headers.get('content-type')||'';
 if(status!==200)issues.push('http_'+status);
 if(!/text\/html/i.test(contentType))issues.push('unexpected_content_type');
 let html='';
 try{html=await response.text()}catch(e){issues.push('response_body_failure')}
 let title='',description='',canonical='';
 if(!html.trim())issues.push('empty_response_body');
 if(html.trim()&&/text\/html/i.test(contentType)){
  const parsed=inspectHtml(html,url,response.headers,{
   provinceHub:PROVINCE_DAERI_TARGETS.includes(route)||PROVINCE_TAKSONG_TARGETS.includes(route),
   nationalService:route==='/daeri/'?'daeri':route==='/taksong/'?'taksong':null
  });
  title=parsed.title;description=parsed.description;canonical=parsed.canonical;issues.push(...parsed.issues);
 }
 return {route,url,status,contentType,title,description,canonical,issues:[...new Set(issues)]};
}
async function run(fetchImpl=fetch,base=BASE){
 const results=[];
 for(const route of TARGETS)results.push(await checkOne(route,fetchImpl,base));
 // Each provincial designated-driver landing should carry its own title.
 // Identical titles signal a major Naver deduplication risk despite HTTP 200.
 const provinceDaeri=results.filter(x=>PROVINCE_DAERI_TARGETS.includes(x.route));
 const provinceTaksong=results.filter(x=>PROVINCE_TAKSONG_TARGETS.includes(x.route));
 // Detect copied titles within the same service rather than cross-service labels.
 for(const provincial of [provinceDaeri,provinceTaksong]){
  const titleCounts=new Map();
  for(const item of provincial)if(item.status===200&&item.title)
   titleCounts.set(item.title,(titleCounts.get(item.title)||0)+1);
  for(const item of provincial)if(item.title&&titleCounts.get(item.title)>1)
   item.issues.push('duplicate_provincial_title');
 }
 const failures=results.filter(item=>item.issues.length);
 return {generatedAt:new Date().toISOString(),base,checked:results.length,passed:results.length-failures.length,
  failed:failures.length,provincialDaeriCount:provinceDaeri.length,
  provincialDaeriFailed:provinceDaeri.filter(item=>item.issues.length).length,
  provincialTaksongCount:provinceTaksong.length,
  provincialTaksongFailed:provinceTaksong.filter(item=>item.issues.length).length,
  userAgent:YETI,scope:'User-Agent compatibility; not verified Yeti IP or Naver indexing',
  results};
}
if(require.main===module){
 run().then(report=>{
  fs.mkdirSync(path.join(process.cwd(),'audit'),{recursive:true});
  fs.writeFileSync(path.join(process.cwd(),'audit','yeti-priority-indexability.json'),
   JSON.stringify(report,null,2)+'\n');
  for(const row of report.results)console.log((row.issues.length?'FAIL':'PASS')+' '+row.status+' '+row.route+' '+row.issues.join(','));
  console.log('Yeti User-Agent check:',report.passed,'/',report.checked,'passed. This is not a Naver indexing count.');
  if(report.failed)process.exitCode=1;
 }).catch(e=>{console.error(e);process.exitCode=1});
}
module.exports={TARGETS,PROVINCE_DAERI_TARGETS,PROVINCE_TAKSONG_TARGETS,YETI,attribute,noindex,xRobotsIndexAgents,inspectHtml,checkOne,run};
