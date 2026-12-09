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
