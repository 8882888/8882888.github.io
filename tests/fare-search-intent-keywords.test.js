'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('index.html'),fare=read('fare/index.html'),server=read('server.js');
const keywords=require('../lib/keyword-card-expansion');
const seo=JSON.parse(read('data/seo-pages.json'));
const rows=[
 ['대리비','daeri'],['대리비견적','daeri'],
 ['탁송비','taksong'],['탁송견적','taksong'],['탁송비견적','taksong']
];
const quote=home.indexOf('id="homepage-fare-form"');
const services=home.indexOf('id="keyword-service-navigation-20261106"');
assert(!home.includes('id="homepage-primary-services-20261106"'),'Duplicate sticky service navigation must remain removed');
assert(quote>0&&services>quote,'Existing mobile fare form must precede category browsing without changing the approved homepage top');
assert(home.includes('action="/fare/" method="get" id="homepage-fare-form"'),'Homepage fare form must open the canonical calculator');
const form=home.match(/<form\b[^>]*id="homepage-fare-form"[^>]*>[\s\S]*?<\/form>/)?.[0];
assert(form,'Homepage quote form must exist');
assert.match(form,/<select name="service" required[^>]*><option value="" selected disabled>/,'Require explicit service selection');
assert(form.includes('<option value="taksong">자동차탁송 (차량만 이동)</option>')&&form.includes('<option value="daeri">대리운전 (고객 동승)</option>'),'Homepage must offer both real service types with clear labels');
assert.equal((form.match(/<option[^>]*\bselected\b/g)||[]).length,1,'Neither paid service may be preselected');
assert(home.includes('href="tel:18114294"'),'Homepage phone consultation must remain available');
assert(fare.indexOf('id="fare-cost-quote-keywords-20261107"')>fare.indexOf('id="quote-form"'),
 'Keep the mobile calculator above search guidance');
assert(fare.indexOf('id="fare-cost-quote-keywords-20261107"')<fare.indexOf('id="regional-route-keyword-search"'),
 'Fare search guide must not be buried below unrelated regional content');
assert(fare.includes('현재 확정')||fare.includes('상담으로 확정'),'Do not imply reference prices are guaranteed');
for(const [term,service] of rows){
 const resolved=keywords.resolve(term);
 assert(resolved,'Keyword not recognized: '+term);
 assert.equal(resolved.kind,service,term+' must identify the correct service');
 assert.equal(resolved.url,'/fare/?service='+service,term+' must open the calculator');
 // Search-intent aliases resolve to the calculator; the approved homepage top does not require five redundant chips.
 assert(fare.includes('<strong>'+term+'</strong>'),term+' must have an honest explanation on the canonical fare page');
 assert(server.includes("'"+term+"':'/fare/?service="+service+"'"),term+' missing from direct keyword routing');
}
const homeDescription=seo.pages.find(p=>p.path==='/').description;
assert(homeDescription.includes('예상요금'),'Homepage short metadata must retain the quote intent');
assert(Array.from(homeDescription).length<=80,'Do not force five repeated quote aliases into Naver homepage metadata');
assert(server.includes("card.displayKeyword=query+' · 예상 참고요금 조회'"),
 'Cost estimates should not be incorrectly labelled mountain or cycling courses');
for(const route of ['/daeri/','/taksong/']){
 const description=seo.pages.find(p=>p.path===route).description;
 assert(/대리비|탁송비|예상요금/.test(description),'Main service SEO metadata must retain an understandable fare intent');
 if(route==='/taksong/')assert(Array.from(description).length<=80,'National taksong description must meet the same concise guidance');
}
console.log('PASS five quote keywords route to canonical fare page, visible mobile links and correct services');
