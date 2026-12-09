'use strict';
// Offline summary only. Input: Cloudtype execution log exported by the owner.
// Yeti UA candidates are not verified Naver robots, crawl totals or index counts.
const readline=require('node:readline');
const owners=require('../data/sitemap-url-owners.json');
const priority=['/','/daeri/','/taksong/','/route-taksong/','/route-taksong/courses/nakdonggang/','/taksong/gyeongbuk/uiseong-gun/','/taksong/gyeongnam/changnyeong-gun/','/daeri/gangwon/gangreung-si/','/taksong/gangwon/gangreung-si/','/service/corporate/','/service/long-distance-daeri/','/service/long-distance-taksong/','/special/24-hour-service/','/route-taksong/centers/','/robots.txt','/sitemap.xml','/sitemap-priority.xml'];
const known=new Set([...Object.keys(owners),...Object.values(owners),...priority,'/favicon.ico']);
function bucket(){return {requests:0,status200:0,redirects:0,http4xx:0,http5xx:0,otherStatus:0,statusCounts:{},html200Get:0,completedResponses:0,closedBeforeFinish:0,unknownCompletion:0,nominalHtml200Get:0,html200GetClosedBeforeFinish:0,html200GetUnknownCompletion:0,robotsHeaderNoindex:0,timingSamples:0,over1000ms:0,over3000ms:0,maxResponseMs:null};}
function counter(b,row){
 b.requests++;
 const s=row.status;
 b.statusCounts[s]=(b.statusCounts[s]||0)+1;
 if(s===200)b.status200++;else if(s>=300&&s<400)b.redirects++;else if(s>=400&&s<500)b.http4xx++;else if(s>=500&&s<600)b.http5xx++;else b.otherStatus++;
 const completed=row.completion==='finished',closed=row.completion==='closed-before-finish';
 if(completed)b.completedResponses++;else if(closed)b.closedBeforeFinish++;else b.unknownCompletion++;
 if(row.robotsHeaderPolicy==='contains-noindex')b.robotsHeaderNoindex++;
 if(s===200&&row.method==='GET'&&row.responseType==='text/html'){
  b.nominalHtml200Get++;
  if(completed)b.html200Get++;else if(closed)b.html200GetClosedBeforeFinish++;else b.html200GetUnknownCompletion++;
 }
 if(Number.isFinite(row.responseMs)&&row.responseMs>=0){b.timingSamples++;if(row.responseMs>1000)b.over1000ms++;if(row.responseMs>3000)b.over3000ms++;b.maxResponseMs=Math.max(b.maxResponseMs??0,row.responseMs);}
}
function createSummary(){
 const total=bucket(),other=bucket(),paths=new Map();
 let malformed=0,first=null,last=null;
 return {
  accept(line){
   const marker='SEO_YETI_UA ',i=line.indexOf(marker);if(i<0)return;
   let row;try{row=JSON.parse(line.slice(i+marker.length));}catch{malformed++;return;}
   if(!row||row.identity!=='unverified-User-Agent'||!Number.isInteger(row.status)||row.status<100||row.status>599||typeof row.path!=='string'||typeof row.at!=='string'||!Number.isFinite(Date.parse(row.at))){malformed++;return;}
   const at=new Date(row.at).toISOString();if(first===null||at<first)first=at;if(last===null||at>last)last=at;
   counter(total,row);
   // Do not emit arbitrary input paths, query strings, IPs or log text.
   if(!known.has(row.path)){counter(other,row);return;}
   if(!paths.has(row.path))paths.set(row.path,bucket());
   counter(paths.get(row.path),row);
  },
  report(){
   return {source:'owner-exported application logs',identity:'unverified Yeti User-Agent candidates only',officialIndexedCount:null,officialCrawlCount:null,firstObservedAt:first,lastObservedAt:last,malformedCandidateLines:malformed,total,unknownPathsAggregate:other,distinctKnownPaths:paths.size,priority:priority.map(path=>({path,observed:paths.has(path),...paths.get(path)||bucket()})),interruptedPaths:[...paths].filter(([,b])=>b.closedBeforeFinish>0).sort((a,b)=>b[1].closedBeforeFinish-a[1].closedBeforeFinish||a[0].localeCompare(b[0])).slice(0,50).map(([path,b])=>({path,...b})),errorPaths:[...paths].filter(([,b])=>b.http4xx+b.http5xx>0).sort((a,b)=>(b[1].http4xx+b[1].http5xx)-(a[1].http4xx+a[1].http5xx)||a[0].localeCompare(b[0])).slice(0,50).map(([path,b])=>({path,...b})),limitations:['No log line does not prove no crawl; export retention and coverage unknown.','No verified bot identity or official indexing inference.','Counts are log lines, not unique visits; duplicated exports inflate counts.','HTML 200 GET counts only responses explicitly finished by the application; this does not prove receipt or indexing. Legacy missing completion stays unknown.','Timing is app response time, not crawler download time.','Known path matching is exact; unknown paths are aggregated.']};
  }
 };
}
async function main(){const s=createSummary();for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity}))s.accept(line);console.log(JSON.stringify(s.report(),null,2));}
function selfTest(){const assert=require('node:assert/strict');const s=createSummary();const row={identity:'unverified-User-Agent',at:'2026-12-07T00:00:00Z',method:'GET',path:'/daeri/',status:200,responseType:'text/html',responseMs:1500,completion:'finished'};const add=x=>s.accept('prefix SEO_YETI_UA '+JSON.stringify(x));add(row);add({...row,path:'/taksong/',status:503,responseMs:4000});add({...row,path:'/private-secret?phone=123',status:403});s.accept('SEO_YETI_UA invalid');add({...row,identity:'verified'});const r=s.report();assert.equal(r.total.requests,3);assert.equal(r.total.html200Get,1);assert.equal(r.total.http5xx,1);assert.deepEqual(r.total.statusCounts,{200:1,403:1,503:1});assert.deepEqual(r.unknownPathsAggregate.statusCounts,{403:1});assert.equal(r.total.over3000ms,1);assert.equal(r.distinctKnownPaths,2);assert.equal(r.unknownPathsAggregate.requests,1);assert.equal(r.malformedCandidateLines,2);assert.equal(r.officialIndexedCount,null);assert.equal(r.priority.find(x=>x.path==='/daeri/').status200,1);assert.equal(r.priority.find(x=>x.path==='/robots.txt').observed,false);assert.equal(JSON.stringify(r).includes('private-secret'),false);assert.equal(createSummary().report().firstObservedAt,null);const errors=createSummary();for(const status of [403,404,429,500,503])errors.accept('SEO_YETI_UA '+JSON.stringify({...row,status}));const e=errors.report();assert.equal(e.total.http4xx,3);assert.equal(e.total.http5xx,2);assert.deepEqual(e.total.statusCounts,{403:1,404:1,429:1,500:1,503:1});assert.equal(e.errorPaths[0].path,'/daeri/');const delivery=createSummary();for(const candidate of [row,{...row,completion:'closed-before-finish',robotsHeaderPolicy:'contains-noindex'},{...row,completion:undefined},{...row,path:'/private-path?secret=1',completion:'closed-before-finish'}])delivery.accept('SEO_YETI_UA '+JSON.stringify(candidate));const d=delivery.report();assert.equal(d.total.status200,4);assert.equal(d.total.nominalHtml200Get,4);assert.equal(d.total.html200Get,1);assert.equal(d.total.completedResponses,1);assert.equal(d.total.closedBeforeFinish,2);assert.equal(d.total.unknownCompletion,1);assert.equal(d.total.html200GetClosedBeforeFinish,2);assert.equal(d.total.html200GetUnknownCompletion,1);assert.equal(d.total.robotsHeaderNoindex,1);assert.equal(d.interruptedPaths.length,1);assert.equal(d.interruptedPaths[0].path,'/daeri/');assert.equal(d.unknownPathsAggregate.closedBeforeFinish,1);assert(!JSON.stringify(d).includes('private-path'));assert.equal(d.officialIndexedCount,null);assert(d.priority.some(x=>x.path==='/special/24-hour-service/'));console.log('PASS offline Yeti log summary self-test');}
if(require.main===module){if(process.argv.includes('--self-test'))selfTest();else main().catch(e=>{console.error('Log summary failed:',e.code||e.name);process.exitCode=1;});}
module.exports={createSummary};
