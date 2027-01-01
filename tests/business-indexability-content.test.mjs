import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const categories=[
 ['used-car','used-car-practical-questions','중고차'],
 ['rental-car','rental-practical-questions','렌트카'],
 ['export-port','export-practical-questions','수출단지'],
 ['scrapyard','scrapyard-practical-questions','폐차장'],
 ['auction','auction-practical-questions','경매장']
];
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('keep the fully permissive robots.txt unchanged by business SEO work',()=>{
 const robots=read('robots.txt');
 assert.match(robots,/^User-agent: \*\s*\nAllow: \/\s*$/m);
 assert.doesNotMatch(robots,/^Disallow:/mi);
});
test('all five business detail guides have unique canonical and source-linked practical answers',()=>{
 const titles=new Set(),desc=new Set(),questions=new Set();
 for(const [slug,section,topic] of categories){
  const html=read('business/'+slug+'/index.html');
  const title=html.match(/<title>([^<]+)<\/title>/)?.[1]||'';
  const meta=html.match(/<meta name="description" content="([^"]+)"/)?.[1]||'';
  const can=html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]||'';
  assert.ok(title.includes(topic),'title describes '+slug);
  assert.ok(meta.length>55,'description substantive '+slug);
  assert.equal(can,'https://jeongukdaeri.kr/business/'+slug+'/');
  assert.ok(!titles.has(title),'unique title '+slug);titles.add(title);
  assert.ok(!desc.has(meta),'unique description '+slug);desc.add(meta);
  const content=html.match(new RegExp('<section id="'+section+'">([\\s\\S]*?)<\\/section>'))?.[1];
  assert.ok(content,'distinct guide exists '+slug);
  assert.equal((content.match(/<h3>/g)||[]).length,2,'two practical FAQ answers '+slug);
  assert.match(content,/href="tel:18114294"/,'real consultation action '+slug);
  assert.ok(!questions.has(content),'not duplicate guidance');questions.add(content);
  assert.match(html,/href="https:\/\/blog\.naver\.com\/wjdtnr4757\//,'source links preserved '+slug);
  assert.doesNotMatch(html,/name="robots" content="noindex/,'indexable content '+slug);
 }
});
test('source audit checks all final business URLs and reports live X-Robots-Tag and MIME',()=>{
 const audit=read('scripts/audit-naver-priority-live.mjs');
 for(const [slug] of categories)assert.ok(audit.includes("'/business/"+slug+"/'"));
 assert.match(audit,/requiredBusinessPaths/);
 assert.match(audit,/robotsContentType/);
 assert.match(audit,/xRobotsTag/);
});

test('all six business pages use unique concise descriptions, OG parity and factual schema',()=>{
 const slugs=['business',...categories.map(x=>x[0])], descriptions=new Set();
 for(const slug of slugs){
  const html=read(slug==='business'?'business/index.html':'business/'+slug+'/index.html');
  const route=slug==='business'?'/business/':'/business/'+slug+'/';
  const desc=html.match(/<meta name="description" content="([^"]+)"/)?.[1]||'';
  const og=html.match(/<meta property="og:description" content="([^"]+)"/)?.[1]||'';
  assert.ok([...desc].length>45&&[...desc].length<=80,route+' 80 characters');
  assert.equal(og,desc,route+' OG description parity');
  assert.ok(!descriptions.has(desc),route+' unique description');
  descriptions.add(desc);
  const docs=[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(x=>JSON.parse(x[1]));
  assert.ok(docs.length>0,route+' JSON-LD exists');
  if(slug==='business')continue;
  const graph=docs.flatMap(x=>Array.isArray(x['@graph'])?x['@graph']:Array.isArray(x)?x:[x]);
  const webpage=graph.find(x=>x['@type']==='WebPage');
  const breadcrumb=graph.find(x=>x['@type']==='BreadcrumbList');
  assert.equal(webpage?.url,'https://jeongukdaeri.kr'+route,route+' WebPage canonical');
  assert.equal(webpage?.description,desc,route+' WebPage description');
  assert.equal(breadcrumb?.itemListElement?.at(-1)?.item,webpage.url,route+' BreadcrumbList canonical');
 }
});

test('rental car quote and return intents directly discover owned business guide',()=>{
 const route='/business/rental-car/',detail=read('business/rental-car/index.html');
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 const purpose=read('service/taksong-purpose/index.html');
 const card=purpose.match(/<article class="card" id="rental">[\s\S]*?<\/article>/)?.[0]||'';
 assert.equal(owners[route],'/sitemap-priority.xml');
 assert.ok(card.includes('href="'+route+'">렌트카탁송·사고대차 반납 상세 안내</a>'));
 assert.ok(card.includes('href="/fare/?service=taksong"'));
 assert.ok(read('service/taksong/index.html').includes('href="'+route+'">렌트카탁송·보험대차·장기렌트 반납 안내</a>'));
 assert.ok(read('lib/homepage-v2.cjs').includes("['"+route+"','렌트카탁송·사고대차 회송']"));
 assert.ok(detail.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'));
 assert.ok(detail.includes('tel:18114294'));
 assert.ok(!/name="robots" content="noindex/i.test(detail.split('</head>')[0]));
});

test('used car, auction and export transport quote cards link to owned specialist pages',()=>{
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 const purpose=read('service/taksong-purpose/index.html'),service=read('service/taksong/index.html'),compact=read('lib/homepage-v2.cjs');
 for(const [slug,label,cardId] of [['used-car','중고차탁송·매매단지 인수 안내','used-car'],['auction','경매장탁송·차량 반출 안내','auction'],['export-port','수출차량탁송·항만 인계 안내','auction']]){
  const route='/business/'+slug+'/',detail=read('business/'+slug+'/index.html');
  const card=purpose.match(new RegExp('<article class="card" id="'+cardId+'">[\\s\\S]*?</article>'))?.[0]||'';
  assert.equal(owners[route],'/sitemap-priority.xml');
  assert.ok(card.includes('href="'+route+'">'+label+'</a>'),slug);
  assert.ok(card.includes('href="/fare/?service=taksong"'),slug);
  assert.ok(service.includes('href="'+route+'">'+label+'</a>'),slug);
  assert.ok(compact.includes("['"+route+"',"),slug);
  assert.ok(detail.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),slug);
  assert.ok(detail.includes('tel:18114294'),slug);
  assert.ok(!/name="robots" content="noindex/i.test(detail.split('</head>')[0]),slug);
 }
});

test('service-center intake checklist, manufacturer guide and booking form are connected',()=>{
 const owners=JSON.parse(read('data/sitemap-url-owners.json'));
 const purpose=read('service/taksong-purpose/index.html'),service=read('service/taksong/index.html'),guide=read('blog/guides/service-center-car-transfer/index.html');
 const card=purpose.match(/<article class="card" id="service-center">[\s\S]*?<\/article>/)?.[0]||'';
 for(const route of ['/service/taksong/','/taksong/types/']){
  assert.equal(owners[route],'/sitemap-priority.xml');
  assert.ok(card.includes('href="'+route+'"'),route);
  assert.ok(guide.includes('href="'+route+'"'),route);
 }
 assert.ok(card.includes('href="/fare/?service=taksong"'));
 assert.equal(owners['/blog/guides/service-center-car-transfer/'],'/sitemap-priority.xml');
 assert.ok(service.includes('href="/blog/guides/service-center-car-transfer/"'));
 assert.ok(guide.includes('rel="canonical" href="https://jeongukdaeri.kr/blog/guides/service-center-car-transfer/"'));
 assert.ok(guide.includes('tel:18114294'));
 assert.ok(purpose.includes('id="vehicle-inspection-tuning-20261215"'));
 assert.ok(purpose.includes('id="service-center-checklist"'));
});
