'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {observeCrawlerRequest,captureCrawlerHtmlPolicy}=require('../lib/crawler-observability');
function response(headers={}){const r=new EventEmitter();r.statusCode=200;r.getHeader=k=>headers[k];return r;}
test('non-monitor Yeti candidate logs status and response timing, not verified identity or request secrets',()=>{
 const r=response({'content-type':'text/html; charset=utf-8','content-encoding':'gzip','content-length':'12345'});
 const logs=[];
 assert.equal(observeCrawlerRequest({method:'GET',url:'/daeri/?private=do-not-log',headers:{'user-agent':'Yeti/1.1','cookie':'secret-value'}},r,x=>logs.push(x)),true);
 r.emit('finish');
 assert.equal(logs.length,1);
 const row=JSON.parse(logs[0].slice('SEO_YETI_UA '.length));
 assert.equal(row.identity,'unverified-User-Agent');
 assert.equal(row.path,'/daeri/');
 assert.equal(row.status,200);
 assert.equal(row.completion,'finished');
 assert.equal(row.robotsHeaderPolicy,'absent');
 assert.ok(Number.isFinite(row.responseMs)&&row.responseMs>=0);
 assert.equal(row.declaredBytes,12345);
 assert.equal(row.encoding,'gzip');
 assert.equal(row.responseType,'text/html');
 assert.doesNotMatch(logs[0],/private=|do-not-log|secret-value/);
});
test('exclude synthetic monitor requests and ordinary visitors',()=>{
 const r=response();const logs=[];
 for(const headers of [{'user-agent':'Yeti/1.1','x-smart24-monitor':'github-health-probe'},{'user-agent':'Mozilla/5.0'}]){
  assert.equal(observeCrawlerRequest({headers,url:'/daeri/'},r,x=>logs.push(x)),false);
 }
 r.emit('finish');assert.deepEqual(logs,[]);
});
test('missing declared size is unknown, not zero',()=>{
 const r=response();let row;
 observeCrawlerRequest({headers:{'user-agent':'Yeti/1.1'},method:'HEAD',url:'/robots.txt'},r,x=>row=JSON.parse(x.slice('SEO_YETI_UA '.length)));
 r.emit('finish');assert.equal(row.declaredBytes,null);assert.equal(row.method,'HEAD');
});

test('Yeti close before finish is reported once and not mistaken for a successful response',()=>{
 const r=response({'x-robots-tag':'noindex, follow','content-type':'text/html'});
 const logs=[];
 observeCrawlerRequest({method:'GET',url:'/taksong/',headers:{'user-agent':'Yeti/1.1'}},r,x=>logs.push(x));
 r.emit('close');r.emit('finish');
 assert.equal(logs.length,1);
 const row=JSON.parse(logs[0].slice('SEO_YETI_UA '.length));
 assert.equal(row.completion,'closed-before-finish');
 assert.equal(row.robotsHeaderPolicy,'contains-noindex');
 assert.equal(row.status,200,'nominal status alone does not prove delivery');
});
test('finish followed by close does not duplicate crawler observations',()=>{
 const r=response({'x-robots-tag':'index, follow, private-marker'});
 const logs=[];
 observeCrawlerRequest({method:'GET',url:'/daeri/',headers:{'user-agent':'Yeti/1.1'}},r,x=>logs.push(x));
 r.writableFinished=true;
 r.emit('finish');r.emit('close');
 assert.equal(logs.length,1);
 const row=JSON.parse(logs[0].slice('SEO_YETI_UA '.length));
 assert.equal(row.completion,'finished');
 assert.equal(row.robotsHeaderPolicy,'present-without-noindex');
 assert.doesNotMatch(logs[0],/private-marker/);
});
test('Yeti close with writableFinished true records a completed response',()=>{
 const r=response();const logs=[];
 r.writableFinished=true;
 observeCrawlerRequest({headers:{'user-agent':'Yeti/1.1'},method:'HEAD',url:'/sitemap.xml'},r,x=>logs.push(x));
 r.emit('close');
 assert.equal(JSON.parse(logs[0].slice('SEO_YETI_UA '.length)).completion,'finished');
});

test('capture final robots meta only for Yeti candidates and never log body content',()=>{
 const r=response({'content-type':'text/html'});let row;
 observeCrawlerRequest({method:'GET',url:'/daeri/',headers:{'user-agent':'Yeti/1.1'}},r,x=>row=JSON.parse(x.slice('SEO_YETI_UA '.length)));
 captureCrawlerHtmlPolicy(r,'<head><meta content="noindex,follow" name="robots"></head><body>private-body</body>');r.emit('finish');
 assert.equal(row.robotsMetaPolicy,'contains-noindex');assert.doesNotMatch(JSON.stringify(row),/private-body/);
 const ordinary=response();captureCrawlerHtmlPolicy(ordinary,'<head><meta name="robots" content="noindex"></head>');assert.equal(ordinary._crawlerMetaPolicy,undefined);
});
