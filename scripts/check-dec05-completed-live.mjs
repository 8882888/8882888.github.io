import assert from 'node:assert/strict';
import fs from 'node:fs';
import {identifier} from '../lib/published-case-feed.js';
import {regionsFromLegal} from './dynamic-url-inventory.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const host='https://jeongukdaeri.kr';
const batch=read('data/owner-completed-rides-20261205.json'),records=batch.records;
const prior=read('data/owner-completed-rides-20261204.json');
const expected=read('data/owner-completed-rides-20261129.json').eligible+prior.eligible+batch.eligible;
const owners=read('data/sitemap-url-owners.json');
const regions=new Map(regionsFromLegal().map(r=>[r.full_name,r]));
const decode=s=>s.replace(/&amp;/g,'&');
async function get(path){
 const response=await fetch(host+path,{redirect:'manual',signal:AbortSignal.timeout(30000),headers:{'x-smart24-monitor':'github-health-probe'}});
 assert.equal(response.status,200,path);
 assert.match(response.headers.get('content-type')||'',/text\/html/i,path);
 return {html:await response.text(),response};
}
const root=await get('/reviews/?owner=20261129');
assert.ok(root.html.includes(expected+'건'),'combined record count');
assert.match(root.response.headers.get('x-robots-tag')||'',/noindex/i);
assert.equal(records.length,20);
assert.equal(new Set(records.map(identifier)).size,20);
const scopes=new Map();let passed=0;
for(const x of records){
 const id=identifier(x),path='/reviews/'+id+'/';
 assert.ok(root.html.includes(path),path+' recent list');
 const {html,response}=await get(path);
 const article=html.match(/<article id="owner-completed-record">[\s\S]*?<\/article>/)?.[0]||'';
 assert.ok(article,path+' article');
 for(const value of [x.date,x.departure,x.destination,x.fare])assert.ok(article.includes(value),path+' recorded fact');
 assert.equal(article.includes('<dt>기록거리</dt>'),x.recordedDistanceKm!==undefined,path+' distance presence');
 if(x.recordedDistanceKm!==undefined)assert.ok(article.includes(x.recordedDistanceKm+'km'),path+' distance');
 assert.equal(article.includes('<dt>통행료</dt>'),x.service==='taksong',path+' toll');
 assert.match(response.headers.get('x-robots-tag')||'',/noindex/i,path);
 assert.ok(article.includes('href="tel:18114294"'),path+' phone link');
 const quote=decode(article.match(/href="(\/fare\/\?[^"]+)"/)?.[1]||'');
 const params=new URL(quote,host).searchParams;
 for(const [key,val] of [['service',x.service],['from',x.departure],['to',x.destination]])assert.equal(params.get(key),val,path+' quote '+key);
 for(const endpoint of [x.departure,x.destination]){
  const parts=endpoint.split(' ');
  for(let n=parts.length;n>=1;n--){
   const r=regions.get(parts.slice(0,n).join(' '));
   if(!r)continue;
   const target='/'+x.service+'/'+r.path+'/';
   if(!owners[target])continue;
   if(!scopes.has(target))scopes.set(target,{region:r.full_name,kind:x.service,ids:new Set()});
   scopes.get(target).ids.add(id);break;
  }
 }
 passed++;
 console.log(JSON.stringify({record:id,status:'PASS',service:x.service}));
}
for(const [path,scope] of scopes){
 const {html,response}=await get(path);
 assert.ok(html.includes('rel="canonical" href="'+host+path+'"'),path+' canonical');
 assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''),path+' indexability');
 const section=html.match(/<section id="owner-completed-reviews-20261129">[\s\S]*?<\/section>/)?.[0]||'';
 assert.ok(section,path+' completed section');
 const query='/reviews/?'+new URLSearchParams({owner:'20261129',kind:scope.kind,region:scope.region});
 assert.ok(decode(section).includes(query),path+' regional list link');
 const list=await get(query);
 for(const id of scope.ids)assert.ok(list.html.includes('/reviews/'+id+'/'),path+' exact regional list record '+id);
}
console.log('LIVE_DEC05_COMPLETED_RECORDS '+JSON.stringify({records:passed,combined:expected,regionalScopes:scopes.size,phoneHrefChecked:passed,quoteParamsChecked:passed,naverIndexed:null,actualCalls:null,verifiedYeti:null}));
