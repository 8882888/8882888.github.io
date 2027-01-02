#!/usr/bin/env node
'use strict';
// Analyze an operator-provided Cloudtype log export locally; never upload or echo raw records.
// UA candidates are not authenticated Naver crawlers, and successful delivery is not indexing.
const fs=require('node:fs'),readline=require('node:readline');
const marker='SEO_YETI_UA ';
const identity='unverified-User-Agent';
const completionKinds=new Set(['finished','closed-before-finish']);
const robotsKinds=new Set(['contains-noindex','present-without-noindex','absent']);
function summarize(lines){
 const out={scope:'Yeti User-Agent candidates only; not verified crawler visits or official Naver indexing',records:0,invalidRecords:0,firstAt:null,lastAt:null,status:{},completion:{finished:0,'closed-before-finish':0,unknown:0},robotsHeader:{'contains-noindex':0,'present-without-noindex':0,absent:0,unknown:0},finished2xxWithoutHeaderNoindex:0,finished2xxUnknownHeader:0,latencyMs:{count:0,mean:null,max:null},families:{}};
 const finishedHtmlMs=[],finishedHtmlBytes=[];
 const indexability=out.finishedHtmlIndexability={noindexEither:0,noindexHeaderOnly:0,noindexMetaOnly:0,noindexBoth:0,noNoindexObserved:0,unknown:0,metaPolicy:{'contains-noindex':0,'present-without-noindex':0,absent:0,unknown:0},scope:'Completed HTML GET 200 observations; noindex absence is not indexing approval or Naver collection.'};
 const downloads=out.finishedHtmlDownloads={records:0,declaredSizeUnknown:0,latencyUnknown:0,gzip:0,identityOrOther:0,latencyMs:null,declaredBytes:null};
 let sum=0;
 for(const line of lines){
  const at=String(line).indexOf(marker);
  if(at<0)continue;
  let row;
  try{row=JSON.parse(String(line).slice(at+marker.length).trim());}catch{out.invalidRecords++;continue;}
  if(!row||row.identity!==identity||!Number.isInteger(row.status)||row.status<100||row.status>599){out.invalidRecords++;continue;}
  out.records++;
  const time=typeof row.at==='string'&&Number.isFinite(Date.parse(row.at))?new Date(row.at).toISOString():null;
  if(time){if(!out.firstAt||time<out.firstAt)out.firstAt=time;if(!out.lastAt||time>out.lastAt)out.lastAt=time;}
  const completion=completionKinds.has(row.completion)?row.completion:'unknown';
  const robots=robotsKinds.has(row.robotsHeaderPolicy)?row.robotsHeaderPolicy:'unknown';
  out.status[row.status]=(out.status[row.status]||0)+1;
  out.completion[completion]++;
  out.robotsHeader[robots]++;
  if(completion==='finished'&&row.status>=200&&row.status<300){
   if(robots==='absent'||robots==='present-without-noindex')out.finished2xxWithoutHeaderNoindex++;
   if(robots==='unknown')out.finished2xxUnknownHeader++;
  }
  if(typeof row.responseMs==='number'&&Number.isFinite(row.responseMs)&&row.responseMs>=0){
   sum+=row.responseMs;out.latencyMs.count++;out.latencyMs.max=Math.max(out.latencyMs.max??0,row.responseMs);
  }
  // Completed GET HTML 200s only: HEAD, XML, failures and interrupted requests
  // must not distort the page-download diagnostic.
  if(completion==='finished'&&row.method==='GET'&&row.status===200&&row.responseType==='text/html'){
   downloads.records++;
   const meta=robotsKinds.has(row.robotsMetaPolicy)?row.robotsMetaPolicy:'unknown';
   indexability.metaPolicy[meta]++;
   if(robots==='contains-noindex'||meta==='contains-noindex'){
    indexability.noindexEither++;
    if(robots==='contains-noindex'&&meta==='contains-noindex')indexability.noindexBoth++;
    else if(robots==='contains-noindex')indexability.noindexHeaderOnly++;
    else indexability.noindexMetaOnly++;
   }else if(robots==='unknown'||meta==='unknown')indexability.unknown++;
   else indexability.noNoindexObserved++;
   if(row.encoding==='gzip')downloads.gzip++;else downloads.identityOrOther++;
   if(typeof row.responseMs==='number'&&Number.isFinite(row.responseMs)&&row.responseMs>=0)finishedHtmlMs.push(row.responseMs);else downloads.latencyUnknown++;
   if(Number.isSafeInteger(row.declaredBytes)&&row.declaredBytes>=0)finishedHtmlBytes.push(row.declaredBytes);else downloads.declaredSizeUnknown++;
  }
  const p=typeof row.path==='string'?row.path:'';
  // Classify by fixed families only; never emit arbitrary paths or request data.
  const family=p==='/'?'home':p==='/robots.txt'?'robots':/^\/sitemap[^/]*\.xml$/.test(p)?'sitemap':/^\/(rss|feed)\.xml$/.test(p)?'feed':p==='/daeri/'?'daeri-hub':p==='/taksong/'?'taksong-hub':p.startsWith('/daeri/')?'daeri-region-or-route':p.startsWith('/taksong/')?'taksong-region-or-route':p.startsWith('/service/')||p.startsWith('/special/')?'service':p.startsWith('/reviews/')?'review':p.startsWith('/fare/')?'fare':'other';
  const g=out.families[family]??={records:0,finished:0,interrupted:0,unknownCompletion:0,http4xx5xx:0,noindexHeader:0};
  g.records++;if(completion==='finished')g.finished++;else if(completion==='closed-before-finish')g.interrupted++;else g.unknownCompletion++;
  if(row.status>=400)g.http4xx5xx++;if(robots==='contains-noindex')g.noindexHeader++;
 }
 if(out.latencyMs.count)out.latencyMs.mean=Math.round(sum/out.latencyMs.count);
 const distribution=values=>{
  if(!values.length)return null;
  values.sort((a,b)=>a-b);
  const pct=p=>values[Math.ceil(values.length*p)-1];
  return {count:values.length,p50:pct(0.5),p95:pct(0.95),max:values.at(-1)};
 };
 downloads.latencyMs=distribution(finishedHtmlMs);
 downloads.declaredBytes=distribution(finishedHtmlBytes);
 downloads.scope='Server-side completed HTML GET observations only; declared Content-Length is not measured network download size; not Naver official crawl metrics';
 return out;
}
if(require.main===module){
 const file=process.argv[2];
 if(!file){console.error('Usage: node scripts/summarize-yeti-logs.cjs <operator-log-export.txt>');process.exitCode=2;}
 else (async()=>{const lines=[];const input=readline.createInterface({input:fs.createReadStream(file,{encoding:'utf8'}),crlfDelay:Infinity});for await(const line of input)if(line.includes(marker))lines.push(line);console.log(JSON.stringify(summarize(lines),null,2));})().catch(()=>{console.error('Unable to read log export');process.exitCode=1;});
}
module.exports={summarize};
