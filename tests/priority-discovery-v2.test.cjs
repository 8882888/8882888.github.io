'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {groups,render}=require('../lib/priority-discovery-v2.cjs');
const owners=require('../data/sitemap-url-owners.json');
const {render:home}=require('../lib/homepage-v2.cjs');
test('priority discovery links point only to unique existing owned canonicals',()=>{
 const paths=groups.flatMap(g=>g.links.map(x=>x[0]));
 assert.equal(paths.length,new Set(paths).size);
 for(const p of paths)assert.ok(owners[p],p);
 assert.ok(!render([paths[0]]).includes('href="'+paths[0]+'"'));
 const original=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const out=home({original,publishedCases:[]});
 for(const p of paths)assert.ok(out.includes('href="'+p+'"'),p);
 assert.ok((out.match(/<a\b/g)||[]).length<300);
});
