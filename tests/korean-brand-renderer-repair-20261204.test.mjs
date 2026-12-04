import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const original=read('index.html');
const rendered=require('../lib/homepage-v2.cjs').render({original,publishedCases:[],rideFareUrl:()=>'/fare/',priorityLinks:'',completedLeads:''});
for(const html of [original,rendered]){
 assert.ok(html.includes('>전국대리운전 공식 홈페이지</a>'),'official Korean homepage anchor');
 assert.ok(html.includes('title="전국대리운전 실제 운행사례 새 글"'),'Korean RSS label');
 assert.ok(html.includes('href="tel:18114294"'),'phone preserved');
}
const long=read('service/long-distance-daeri/index.html');
const scripts=[...long.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m=>JSON.parse(m[1]));
const graph=scripts.flatMap(s=>s['@graph']??[s]);
const page=graph.find(x=>x['@type']==='WebPage');
const crumbs=graph.find(x=>x['@type']==='BreadcrumbList');
const service=graph.find(x=>x['@type']==='Service');
assert.equal(page.isPartOf.name,'전국대리운전');
assert.equal(page.isPartOf['@id'],'https://jeongukdaeri.kr/#website');
assert.equal(crumbs.itemListElement[0].name,'전국대리운전');
assert.equal(service.provider.name,'전국대리운전');
assert.equal(service.provider['@id'],'https://jeongukdaeri.kr/#organization');
assert.equal(service.provider.telephone,'1811-4294');
assert.ok(long.includes('id="long-distance-evidence-149"'));
console.log('KOREAN_BRAND_RENDERER_REPAIR_PASS');
