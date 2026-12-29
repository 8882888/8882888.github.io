'use strict';
// Guard the mobile homepage against redundant navigation while retaining service discovery.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const home=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const server=fs.readFileSync(path.join(__dirname,'..','server.js'),'utf8');
const items=[['대리운전','/daeri/'],['자동차탁송','/taksong/'],['법인대리운전','/service/corporate/'],['골프대리운전','/service/golf/'],['장거리대리운전','/service/long-distance-daeri/']];
assert(!/<nav\b[^>]*\bid="homepage-primary-services-20261106"/i.test(home),'Duplicate fixed menu must not return');
for(const [label,url] of items)assert(home.includes('href="'+url+'"'),'Service discovery missing: '+label);
assert(home.includes('id="homepage-fare-top"'),'Fare lookup required');
assert(home.includes('id="header-kakao-consult"'),'Kakao consultation required');
assert(home.includes('id="nationwide-live-locality-form-20261107"'),'Current nationwide locality discovery search must exist');
for(const url of ['/taksong/busan/','/taksong/daegu/','/taksong/ulsan/','/taksong/gangwon/sokcho-si/','/taksong/jeju/','/taksong/sejong/']){
 assert(home.includes(url),'Regional discovery link missing: '+url);
}
assert(server.includes("'/service/long-distance-daeri/'"),'Server fallback must check the fifth service too');
assert(home.includes('href="tel:18114294"'),'Real customer telephone CTA required');
console.log('PASS: five service destinations + no duplicate navigation + regional access + contact');
