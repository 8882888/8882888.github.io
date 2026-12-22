'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const manifest=require('../data/blog-hashtags-priority.json');
assert.equal(manifest.articles.length,30);
const slugs=new Set(),titles=new Set();
const directory=fs.readFileSync('blog/daeri-regions/index.html','utf8');
for(const item of manifest.articles){
 assert(!slugs.has(item.slug),'duplicate slug: '+item.slug);slugs.add(item.slug);
 assert.equal(item.tags.length,30,item.slug+' must have exactly 30 hashtags');
 assert.equal(new Set(item.tags).size,30,item.slug+' repeats hashtags');
 for(const tag of item.tags)assert(/^#[가-힣A-Za-z0-9_]+$/.test(tag),'malformed tag: '+tag);
 const route='/blog/daeri-regions/'+item.slug+'/';
 assert(directory.includes('href="'+route+'"'),'blog directory missing '+route);
 const html=fs.readFileSync('blog/daeri-regions/'+item.slug+'/index.html','utf8');
 assert(html.includes('rel="canonical" href="https://jeongukdaeri.kr'+route+'"'),'canonical wrong: '+route);
 assert(!/name="robots" content="[^"]*noindex/i.test(html),'accidental noindex: '+route);
 assert.equal((html.match(/<h1\b/gi)||[]).length,1,'one H1: '+route);
 const title=(html.match(/<title>(.*?)<\/title>/i)||[])[1];
 assert(title&&!titles.has(title),'unique title required: '+route);titles.add(title);
 const begins=[...html.matchAll(/id="blog-local-hashtags-30"/g)];
 assert.equal(begins.length,1,'one end-of-article tag group: '+route);
 const tail=html.slice(begins[0].index),match=tail.match(/<p class="tags"[^>]*>([\s\S]*?)<\/p>/);
 assert(match,'visible tags missing: '+route);
 assert.deepEqual(match[1].trim().split(/\s+/),item.tags,'tag list mismatch: '+route);
 const contact=html.slice(0,begins[0].index);
 if(item.slug==='daejeon-daeri'){
  assert(contact.includes('tel:18114294'),'current representative phone before tags: '+route);
  assert(!/tel:(?:18773015|01040721577|18110963)/.test(contact),'obsolete booking contact: '+route);
 }else{
  assert(contact.includes('01040721577'),'legacy direct phone before tags: '+route);
  assert(/tel:(?:18773015|18110963)/.test(contact),'legacy representative phone before tags: '+route);
 }
 assert(/<\/p><\/section><\/(?:article|main)>/.test(tail),'hashtags must be last article section: '+route);
 if(item.slug!=='daejeon-daeri')assert(html.includes('전 직원 100% 보험가입 안전운행'),'legacy safety sentence missing: '+route);
}
const nextTen=manifest.articles.slice(-10);
for(const item of nextTen){
 const html=fs.readFileSync('blog/daeri-regions/'+item.slug+'/index.html','utf8');
 assert(html.length>4000,'new local guide is too thin: '+item.slug);
 assert((html.match(/<h2>/g)||[]).length>=6,'new local guide needs useful distinct sections: '+item.slug);
 assert(html.includes('https://blog.naver.com/wjdtnr4757'),'preserve source navigation: '+item.slug);
}
console.log('PASS: thirty published regional articles; exact 30 unique hashtags after contact; canonical, blog directory, current Daejeon booking contact and legacy article checks intact');
