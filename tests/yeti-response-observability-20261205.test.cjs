'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {observeCrawlerRequest}=require('../lib/crawler-observability');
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
