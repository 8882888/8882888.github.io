'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const cards=require('../lib/keyword-card-expansion');
const root=path.resolve(__dirname,'..');
const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
for(const kind of ['daeri','taksong'])test(kind+' long distance intent variants preserve one canonical and booking-first layout',()=>{
 const slug='long-'+kind,url='/service/long-distance-'+kind+'/',topic=cards.topics.find(t=>t.slug===slug);
 assert.ok(owners[url]);assert.equal(topic.url,url);
 for(const q of topic.terms){
  const match=cards.resolve(q);
  assert.equal(match?.slug,slug,q);
  assert.equal(cards.preview(match).url,url,q);
  assert.equal(match.kind,kind,q);
 }
 const html=fs.readFileSync(path.join(root,url,'index.html'),'utf8');
 const rendered=cards.enhance(html,url);
 const booking=rendered.indexOf('id="long-distance-direct-quote-20261207"'),visual=rendered.indexOf('id="keyword-intent-dynamic-image"');
 assert.ok(booking>=0&&visual>booking);
 assert.equal((rendered.match(/id="keyword-intent-dynamic-image"/g)||[]).length,1);
 assert.ok(rendered.includes('href="'+url+'"'));
 assert.ok(cards.svg(slug).includes('1811-4294'));
});
test('specific purpose terms and general service retain existing destinations',()=>{
 for(const [q,url] of [['호텔장거리대리운전','/daeri/activities/stay/'],['골프장장거리탁송','/taksong/activities/golf/'],['낙동강자전거길종주탁송','/route-taksong/courses/nakdonggang/'],['전국대리운전','/daeri/'],['전국자동차탁송','/taksong/']])assert.equal(cards.resolve(q)?.url,url,q);
});
