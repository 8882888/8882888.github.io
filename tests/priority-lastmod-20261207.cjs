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
 assert.equal(Object.keys(entries).length,23);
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
  assert.equal((html.match(/<h1\\b/g)||[]).length,1,route);
  assert.ok(html.includes('href="tel:18114294"'),route);
  const nodes=[];const visit=x=>{if(Array.isArray(x)){x.forEach(visit);return}if(!x||typeof x!=='object')return;nodes.push(x);if(x['@graph'])visit(x['@graph'])};
  for(const m of html.matchAll(/<script\\b[^>]*type="application\\/ld\\+json"[^>]*>([\\s\\S]*?)<\\/script>/g))visit(JSON.parse(m[1]));
  const page=nodes.filter(x=>[x['@type']].flat().includes('WebPage')&&(x.url===canonical||x['@id']===canonical+'#webpage'));
  assert.equal(page.length,1,route+' WebPage identity');
  assert.equal(page[0].name,expected.title,route+' schema title');assert.equal(page[0].description,expected.description,route+' schema description');
  assert.ok(html.includes('id="gangnam-national-distance-booking-20261209"'),route+' content');
  assert.equal(entries[route].date,'2026-12-09',route+' real lastmod');
 }
 console.log('PASS 23 verified lastmod entries and three actual HTTP commercial SEO pages; canonical and WebPage metadata synchronized');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
