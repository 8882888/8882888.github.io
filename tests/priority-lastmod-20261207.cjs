'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'..'),entries=require('../data/verified-priority-lastmod.json').entries,owners=require('../data/sitemap-url-owners.json');
const port=39875,base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','ignore','inherit']});
(async()=>{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready);
 const res=await fetch(base+'/sitemap-priority.xml');assert.equal(res.status,200);
 const xml=await res.text(),rows=[...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)];
 assert.ok(Object.keys(entries).length>=25,'retain historical verified entries and both new canonical URLs');
 for(const [route,sourcePr] of Object.entries({'/':1206,'/route-taksong/':1206,'/daeri/':1205,'/taksong/':1205})){
  assert.deepEqual(entries[route],{date:'2026-12-17',sourcePr},route+' verified substantive release');
 }
 for(const [route,entry] of Object.entries(entries)){
  assert.match(entry.date,/^\d{4}-\d{2}-\d{2}$/,route);
  assert.ok(Number.isSafeInteger(entry.sourcePr)&&entry.sourcePr>0,route+' source PR required');
 }
 const seen=new Set();for(const [,loc,tail] of rows){const p=decodeURIComponent(new URL(loc).pathname);assert.ok(!seen.has(p),p);seen.add(p);assert.equal(owners[p],'/sitemap-priority.xml',p);
 const stamp=[...tail.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)];if(entries[p]){assert.equal(stamp.length,1,p);assert.equal(stamp[0][1],entries[p].date,p)}else assert.equal(stamp.length,0,p);
 }
 for(const p of Object.keys(entries))assert.ok(seen.has(p),p);
 const again=await fetch(base+'/sitemap-priority.xml');assert.equal(await again.text(),xml);
 const rules=require('../data/seo-pages.json').pages;
 for(const route of ['/daeri/seoul/gangnam-gu/','/service/long-distance-daeri/','/service/long-distance-taksong/']){
  const expected=rules.find(x=>x.path===route),response=await fetch(base+route);
  assert.equal(response.status,200,route);assert.doesNotMatch(response.headers.get('x-robots-tag')||'',/noindex/i,route);
  const html=await response.text(),canonical='https://jeongukdaeri.kr'+route;
  assert.equal((html.match(/<title>/g)||[]).length,1,route);
  assert.ok(html.includes('<title>'+expected.title+'</title>'),route+' title');
  assert.ok(html.includes('<meta name="description" content="'+expected.description+'">'),route+' description');
  assert.ok(html.includes('<meta property="og:title" content="'+expected.title+'">'),route+' OG');
  assert.equal((html.match(/rel="canonical"/g)||[]).length,1,route);
  assert.ok(html.includes('rel="canonical" href="'+canonical+'"'),route);
  assert.equal((html.match(/<h1\b/g)||[]).length,1,route);
  assert.ok(html.includes('href="tel:18114294"'),route);
  const nodes=[];const visit=x=>{if(Array.isArray(x)){x.forEach(visit);return}if(!x||typeof x!=='object')return;nodes.push(x);if(x['@graph'])visit(x['@graph'])};
  for(const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g))visit(JSON.parse(m[1]));
  const page=nodes.filter(x=>[x['@type']].flat().includes('WebPage')&&(x.url===canonical||x['@id']===canonical+'#webpage'));
  assert.equal(page.length,1,route+' WebPage identity');
  assert.equal(page[0].name,expected.title,route+' schema title');assert.equal(page[0].description,expected.description,route+' schema description');
  assert.ok(html.includes('id="gangnam-national-distance-booking-20261209"'),route+' content');
  assert.equal(entries[route].date,'2026-12-09',route+' real lastmod');
 }
 const national=await fetch(base+'/daeri/'),nationalHtml=await national.text(),nationalRule=rules.find(x=>x.path==='/daeri/');
 assert.equal(national.status,200);
 assert.ok(nationalHtml.includes('<title>'+nationalRule.title+'</title>'));
 assert.ok(nationalHtml.includes('<meta name="description" content="'+nationalRule.description+'">'));
 assert.equal(nationalHtml.split('id="national-daeri-booking-intents-20261210"').length,2);
 assert.ok(nationalHtml.indexOf('id="national-service-primary-call-20261209"')<nationalHtml.indexOf('id="national-daeri-booking-intents-20261210"'));
 assert.ok(nationalHtml.includes('href="/service/long-distance-daeri/"'));
 assert.ok(nationalHtml.includes('href="/daeri/seoul/gangnam-gu/"'));
 const intent=require('../lib/service-keyword-entry');
 const shell='<html><head></head><body><header></header><main></main></body></html>';
 const driver=intent.enhance(shell,'/daeri/');
 for(const url of ['/설악산탁송/','/지리산탁송/','/route-taksong/#national-cycling-bidirectional-20261124','/service/card-daeri/'])assert.ok(driver.includes('href="'+url+'"'),url);
 assert.ok(!driver.includes('산행·자전거길 종주 차량회수 안내'));
 const transport=intent.enhance(shell,'/taksong/');
 for(const url of ['/service/taksong/','/service/taksong/#service-center-brand-routes-20261102','/service/taksong/#service-center-direct-quote-20261215','/service/taksong-purpose/','/taksong/types/']){
  assert.ok(transport.includes('href="'+url+'"'),url);
  assert.ok(owners[url.split('#')[0]],url+' canonical sitemap owner');
  const target=await fetch(base+url.split('#')[0]);
  assert.equal(target.status,200,url);
  if(url.includes('#'))assert.ok((await target.text()).includes('id="'+url.split('#')[1]+'"'),url+' anchor');
 }
 // Check rendered regional HTML, not just the national navigation source.
 for(const [route,id,links] of [
  ['/daeri/seoul/gangnam-gu/','regional-card-booking-link',['/service/card-daeri/','/service/card-daeri/#card-night-booking-20261216','/service/card-daeri/#card-long-booking-20261216','/service/corporate/#corporate-card-daeri-20261210']],
  ['/taksong/daegu/','regional-service-center-booking-link',['/service/taksong/#service-center-direct-quote-20261215','/service/taksong/#service-center-brand-routes-20261102','/taksong/types/','/service/heavy-truck-taksong/#truck-service-center-booking-20261215']]
 ]){
  const response=await fetch(base+route);assert.equal(response.status,200,route);
  const html=await response.text(),start=html.indexOf('id="'+id+'"');
  assert.ok(start>=0,route+' eligible specialist booking links');
  const block=html.slice(start,html.indexOf('</p>',start));
  for(const url of links){
   assert.ok(block.includes('href="'+url+'"'),route+' '+url);
   const [target,anchor]=url.split('#');assert.ok(owners[target],url+' canonical sitemap owner');
   const dest=await fetch(base+target);assert.equal(dest.status,200,url);
   if(anchor)assert.ok((await dest.text()).includes('id="'+anchor+'"'),url+' anchor');
  }
 }
 // All exact national card intents share their booking URL with the dynamic keyword image.
 const cards=require('../lib/national-24h-booking-20261216.cjs'),expansion=require('../lib/keyword-card-expansion');
 for(const [term,[kind,url]] of Object.entries(cards.cardTerms)){
  const topic=expansion.resolve(term);
  assert.equal(topic?.kind,kind,term);
  assert.equal(topic.url,url,term+' preview and booking destination agree');
  assert.equal(topic.slug,url.startsWith('/service/corporate/')?'corporate-card-daeri':'personal-card-daeri',term);
 }
 for(const term of ['카드대리운전','전국카드대리운전','신용카드대리운전','체크카드대리운전','카드결제대리운전']){
  assert.equal(expansion.resolve(term)?.url,'/service/card-daeri/',term);
 }
 for(const term of ['설악산탁송','지리산탁송'])assert.equal(expansion.resolve(term)?.url,'/'+term+'/',term);
 assert.equal(expansion.resolve('부산카드대리운전')?.slug,'personal-card-daeri');
 console.log('PASS '+Object.keys(entries).length+' verified lastmod entries, three commercial SEO pages and national daeri booking discovery');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
