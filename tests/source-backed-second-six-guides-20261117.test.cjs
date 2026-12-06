'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {createSourceBackedContext}=require('../lib/source-backed-local-context.cjs');
const root=path.resolve(__dirname,'..');
const load=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const sources=load('data/verified-archive-local-context-second-six-20261117.json').items;
const first=load('data/verified-archive-local-context-20261117.json').items;
const raw=load('data/ride-history.json');
const archived=Array.from({length:9},(_,i)=>
 load('data/regional-review-links-batch-'+String(i+1).padStart(3,'0')+'-'+(i===8?'191':'300')+'.json')).flatMap(x=>x.items);
const legal=fs.readdirSync(path.join(root,'data/legal-regions')).filter(x=>/^\d{2}\.json$/.test(x))
 .flatMap(x=>load('data/legal-regions/'+x).full_names);
const regionMap=new Map(legal.map(full_name=>[full_name,{full_name}]));
const kw={
 '인천광역시 강화군':'강화대리운전','경기도 화성시':'화성탁송',
 '충청북도 음성군':'음성탁송','대구광역시 달서구':'대구달서구탁송',
 '전라남도 광양시':'광양탁송','강원특별자치도 양양군':'양양탁송'
};
const safety=/배차완료|운행완료|공식\s*제휴|상시\s*상주|확정\s*요금/;
test('second curated set matches exact original archives without fabricated claims',()=>{
 assert.equal(sources.length,6);
 assert.equal(sources.reduce((n,item)=>n+item.evidenceIds.length,0),17);
 assert.equal(new Set(sources.map(x=>x.kind+'|'+x.region)).size,6);
 assert.equal(new Set(first.map(x=>x.kind+'|'+x.region).concat(sources.map(x=>x.kind+'|'+x.region))).size,12);
 assert.equal(raw.length,2591);
 const result=createSourceBackedContext(sources,archived,raw,regionMap);
 assert.equal(result.size,6);
 for(const item of sources){
  assert(item.heading.length>=15&&item.context.length>=75&&item.preparation.length>=75,item.region+' meaningful specific guidance');
  assert(!safety.test(item.context+' '+item.preparation),item.region+' prohibited unsupported claims');
  assert(new Set(item.evidenceIds).size===item.evidenceIds.length,item.region+' duplicate archive references');
  assert(kw[item.region],item.region+' explicit query');
 }
 const badDate=structuredClone(sources);
 badDate[0].evidenceDates[0]='2020-01-01';
 assert.throws(()=>createSourceBackedContext(badDate,archived,raw,regionMap),/date mismatch/);
 const badOrigin=structuredClone(sources);
 badOrigin[1].requiredTokens[0]='존재하지않는출발원문';
 assert.throws(()=>createSourceBackedContext(badOrigin,archived,raw,regionMap),/cue mismatch/);
});
test('six EXISTING canonical pages put dated original customer preparation before generic guidance',async()=>{
 const PORT=39882,host='http://127.0.0.1:'+PORT;
 const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(PORT),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-12000)});
 try{
  let ready=false;
  for(let i=0;i<110;i++){
   if(child.exitCode!==null)throw Error('server crashed '+child.exitCode+'\n'+stderr);
   try{if((await fetch(host+'/health',{signal:AbortSignal.timeout(1100)})).ok){ready=true;break}}catch{}
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  assert(ready,'source server ready');
  const fareDirectory=await fetch(host+'/fare/routes/',{signal:AbortSignal.timeout(24000)});
  assert.equal(fareDirectory.status,200);
  const fareHtml=await fareDirectory.text();
  assert(fareHtml.includes('id="fare-directory-primary-call"')&&fareHtml.includes('href="tel:18114294"'),'directory call CTA');
  assert(fareHtml.includes('<link rel="canonical" href="https://jeongukdaeri.kr/fare/routes/">'),'directory canonical');
  assert(!/noindex/i.test(fareDirectory.headers.get('x-robots-tag')||''));
  const sitemap=await fetch(host+'/sitemap-priority.xml');assert.equal(sitemap.status,200);
  assert.equal((await sitemap.text()).split('<loc>https://jeongukdaeri.kr/fare/routes/</loc>').length-1,1,'single priority directory entry');
  assert.equal(load('data/sitemap-url-owners.json')['/fare/routes/'],'/sitemap-priority.xml');
  const discovery=fareHtml.match(/<section id="fare-route-completed-discovery">([\s\S]*?)<\/section>/);
  assert(discovery,'Completed fare route discovery exists in server HTML');
  const linkPattern=/<a href="(\/fare\/route\/[^"]+)">/g;
  const selected=[...discovery[1].matchAll(linkPattern)].map(m=>m[1]);
  const all=[...fareHtml.replace(discovery[0],'').matchAll(linkPattern)].map(m=>m[1]);
  assert.equal(new Set(all).size,1000,'All existing route paths preserved');
  assert(selected.length>0&&selected.length<=1000);
  assert.equal(new Set(selected).size,selected.length);
  assert(selected.every(p=>all.includes(p)),'No invented route paths');
  assert(discovery[1].includes('기존 '+selected.length+'개 구간'));
  assert(discovery[1].includes('대표 역·시청 도착을 뜻하지 않으며'));
  assert(discovery[1].includes('당시 기록요금과 현재 예상요금은 다릅니다'));
  console.log('FARE_DISCOVERY_COVERAGE '+JSON.stringify({total:new Set(all).size,selected:selected.length}));
  // Technical eligibility is necessary but not sufficient for sitemap admission.
  // Local HTTP only; do not infer real search engine indexing.
  const eligibility={checked:0,passed:0,issues:[]};
  for(const route of selected){
   try{
    const response=await fetch(host+route,{redirect:'manual',signal:AbortSignal.timeout(24000)});
    const html=await response.text(),head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||'';
    const problems=[];
    if(response.status!==200)problems.push('HTTP '+response.status);
    if(!/text\/html/i.test(response.headers.get('content-type')||''))problems.push('non-html');
    const canonical=[...head.matchAll(/<link\s+rel="canonical"\s+href="([^"]+)"/gi)].map(m=>m[1]);
    if(canonical.length!==1||canonical[0]!=='https://jeongukdaeri.kr'+route)problems.push('canonical');
    const desc=[...head.matchAll(/<meta\s+name="description"\s+content="([^"]*)"/gi)].map(m=>m[1]);
    if(desc.length!==1||!desc[0]||[...desc[0]].length>80)problems.push('description');
    if(/noindex/i.test(response.headers.get('x-robots-tag')||'')||/<meta\b[^>]*name="(?:robots|yeti)"[^>]*content="[^"]*noindex/i.test(head))problems.push('noindex');
    const blocks=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    if(!blocks.length)problems.push('missing JSON-LD');
    for(const b of blocks){try{JSON.parse(b[1])}catch{problems.push('invalid JSON-LD')}}
    const evidence=html.match(/<section><h2>관련 실제 운행기록<\/h2>([\s\S]*?)<\/section>/);
    if(!evidence||!/<a href="\/reviews\/(?:verified\/)?[a-f0-9]{16}\/"/.test(evidence[1])||!evidence[1].includes('당시 기록요금'))problems.push('missing actual evidence');
    if(!html.includes('id="fare-route-primary-call"')||!html.includes('href="tel:18114294"'))problems.push('call link');
    const answer=html.match(/<section id="fare-route-record-summary">([\s\S]*?)<\/section>/);
    if(!answer||!answer[1].includes('대리운전')||!answer[1].includes('자동차탁송')||!answer[1].includes('최신 공개 완료 기록 최대 8건')||!answer[1].includes('현재 예상요금이나 확정요금이 아닙니다'))problems.push('missing service-specific evidence answer');
    if(answer&&html.indexOf('id="fare-route-record-summary"')>html.indexOf('<h2>대리운전 부르는 방법</h2>'))problems.push('evidence answer after generic guidance');
    if(answer&&evidence){
     const detailFacts=[...evidence[1].matchAll(/당시 기록요금 ([\d,]+원)(?: · 기록거리 ([\d.]+km))?(?: · (통행료 포함 표기))?/g)].map(m=>m.slice(1).filter(Boolean).join('|'));
     const summaryFacts=[...answer[1].matchAll(/당시 기록요금 ([\d,]+원)(?: · 기록거리 ([\d.]+km))?(?: · (통행료 포함 표기))?/g)].map(m=>m.slice(1).filter(Boolean).join('|'));
     if(!summaryFacts.length||summaryFacts.some(f=>!detailFacts.includes(f)))problems.push('summary facts not grounded in visible records');
    }

    if(problems.length)eligibility.issues.push({route,problems});else eligibility.passed++;
   }catch(e){eligibility.issues.push({route,problems:[String(e).slice(0,150)]})}
   eligibility.checked++;
  }
  console.log('FARE_EVIDENCE_ELIGIBILITY '+JSON.stringify(eligibility));
  assert.equal(eligibility.checked,selected.length);
  assert.equal(eligibility.issues.length,0,'Candidate technical eligibility: '+JSON.stringify(eligibility.issues));


  for(const item of sources){
   const keyword=kw[item.region];
   const lookup=await fetch(host+'/?q='+encodeURIComponent(keyword),{redirect:'manual',signal:AbortSignal.timeout(12000)});
   assert.equal(lookup.status,302,item.region+' query redirects');
   const location=lookup.headers.get('location')||'';
   assert(location.startsWith('/'+item.kind+'/'),item.region+' existing service canonical');
   assert(!location.includes('?'),item.region+' canonical not a query URL');
   const page=await fetch(host+location,{signal:AbortSignal.timeout(24000)});
   assert.equal(page.status,200,item.region+' canonical HTTP 200');
   const html=await page.text(), id='id="source-backed-local-journey-20261117"';
   assert.equal(html.split(id).length-1,1,item.region+' exactly one source section');
   assert(html.includes(item.heading)&&html.includes(item.context)&&html.includes(item.preparation),item.region+' original paragraphs in server HTML');
   const beforeGeneric=html.indexOf(id),generic=html.indexOf('id="regional-taksong-quick-start"');
   if(generic!==-1)assert(beforeGeneric>=0&&beforeGeneric<generic,item.region+' source evidence appears first');
   for(const id of item.evidenceIds)assert(html.includes('href="/reviews/history/'+id+'/"'),item.region+' original '+id);
   assert(html.includes('<link rel="canonical" href="https://jeongukdaeri.kr'+location+'">'),item.region+' self canonical');
   assert(!/noindex/i.test(page.headers.get('x-robots-tag')||''),item.region+' index header');
   assert(html.includes('href="tel:18114294"'),'phone preserved');
   assert(html.includes('href="/fare/?service='+item.kind+'&amp;from='),'quote preserved');
  }
 }finally{child.kill()}
});
