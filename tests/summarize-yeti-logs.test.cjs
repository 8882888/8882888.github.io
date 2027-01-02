'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {summarize}=require('../scripts/summarize-yeti-logs.cjs');
const event=(extra={})=>'prefix SEO_YETI_UA '+JSON.stringify({at:'2026-12-09T00:00:00Z',identity:'unverified-User-Agent',path:'/daeri/',status:200,responseMs:12,completion:'finished',robotsHeaderPolicy:'absent',...extra});
test('summarize completion, status and robots separately; never treat old logs as completed',()=>{
 const old=event({completion:undefined,robotsHeaderPolicy:undefined,path:'/robots.txt',responseMs:8});
 const x=summarize([event(),event({path:'/taksong/',completion:'closed-before-finish',responseMs:30}),event({path:'/reviews/secret-token/',status:200,robotsHeaderPolicy:'contains-noindex',responseMs:20}),event({path:'/service/long-distance-daeri/',status:503,responseMs:50}),old,'SEO_YETI_UA broken','unrelated private log',event({identity:'other'})]);
 assert.equal(x.records,5);assert.equal(x.invalidRecords,2);
 assert.equal(x.completion.finished,3);assert.equal(x.completion['closed-before-finish'],1);assert.equal(x.completion.unknown,1);
 assert.equal(x.robotsHeader['contains-noindex'],1);assert.equal(x.robotsHeader.unknown,1);
 assert.equal(x.finished2xxWithoutHeaderNoindex,1);assert.equal(x.finished2xxUnknownHeader,0);
 assert.equal(x.status[503],1);assert.equal(x.families.service.http4xx5xx,1);
 assert.equal(x.latencyMs.mean,24);assert.equal(x.latencyMs.max,50);
 assert.doesNotMatch(JSON.stringify(x),/secret-token|private log/);
});
test('no data stays unknown, not successful crawl or index',()=>{
 const x=summarize(['ordinary log']);assert.equal(x.records,0);assert.equal(x.latencyMs.mean,null);assert.equal(x.firstAt,null);assert.match(x.scope,/not verified crawler visits/);
});


test('HTML download distributions exclude HEAD XML errors and interrupted requests',()=>{
 const base={method:'GET',responseType:'text/html',encoding:'gzip',declaredBytes:2000};
 const x=summarize([
  event({...base,responseMs:10}),
  event({...base,responseMs:90,declaredBytes:9000}),
  event({...base,responseMs:20,declaredBytes:null,encoding:'other-or-identity'}),
  event({...base,method:'HEAD',responseMs:9999}),
  event({...base,responseType:'application/xml',responseMs:9999}),
  event({...base,status:503,responseMs:9999}),
  event({...base,completion:'closed-before-finish',responseMs:9999}),
  event({...base,responseMs:null,declaredBytes:0,path:'/private-example/'}),
 ]);
 const d=x.finishedHtmlDownloads;
 assert.equal(d.records,4);assert.equal(d.gzip,3);assert.equal(d.identityOrOther,1);
 assert.equal(d.declaredSizeUnknown,1);assert.equal(d.latencyUnknown,1);
 assert.deepEqual(d.latencyMs,{count:3,p50:20,p95:90,max:90});
 assert.deepEqual(d.declaredBytes,{count:3,p50:2000,p95:9000,max:9000});
 assert.doesNotMatch(JSON.stringify(x),/private-example/);
 assert.match(d.scope,/not Naver official/);
});
test('No completed HTML GET data stays unknown',()=>{
 const d=summarize([event({method:'HEAD',responseType:'text/html'})]).finishedHtmlDownloads;
 assert.equal(d.records,0);assert.equal(d.declaredBytes,null);assert.equal(d.latencyMs,null);
});

test('distinguish HTML meta and headers, keep legacy observations unknown',()=>{
 const base={method:'GET',responseType:'text/html',status:200,completion:'finished'};
 const e=extra=>event({...base,...extra});
 const x=summarize([e({robotsMetaPolicy:'contains-noindex'}),e({robotsHeaderPolicy:'contains-noindex',robotsMetaPolicy:'absent'}),e({robotsHeaderPolicy:'contains-noindex',robotsMetaPolicy:'contains-noindex'}),e({robotsMetaPolicy:'present-without-noindex'}),e({}),e({robotsMetaPolicy:'contains-noindex',status:503}),e({robotsMetaPolicy:'contains-noindex',method:'HEAD'}),e({robotsMetaPolicy:'contains-noindex',completion:'closed-before-finish'})]);
 const a=x.finishedHtmlIndexability;
 assert.equal(a.noindexEither,3);assert.equal(a.noindexMetaOnly,1);assert.equal(a.noindexHeaderOnly,1);assert.equal(a.noindexBoth,1);assert.equal(a.noNoindexObserved,1);assert.equal(a.unknown,1);
 assert.equal(a.metaPolicy['contains-noindex'],2);assert.equal(x.finishedHtmlDownloads.records,5);
});
