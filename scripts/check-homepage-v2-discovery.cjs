'use strict';
// Only loopback, read-only GETs; no external requests or search submission.
// Compare old and candidate on the same source tree before any rollout.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {provinces}=require('../lib/homepage-v2.cjs');
const owners=require('../data/sitemap-url-owners.json');
const origin='https://jeongukdaeri.kr';
const roots=['/','/daeri/','/taksong/'];
const priority=roots.concat(provinces.flatMap(([,slug])=>['/daeri/'+slug+'/','/taksong/'+slug+'/']));
const coreProtected=['/route-taksong/','/service/taksong/','/service/long-distance-taksong/','/service/long-distance-daeri/','/service/corporate/','/daeri/gangwon/gangreung-si/','/taksong/gangwon/gangreung-si/','/fare/','/reviews/history/'];
const attrs=tag=>Object.fromEntries([...tag.matchAll(/\s([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)].map(m=>[m[1].toLowerCase(),m[2]??m[3]??m[4]]));
function tags(html,tag){return [...html.matchAll(new RegExp('<'+tag+'\\b[^>]*>','gi'))].map(m=>attrs(m[0]));}
function links(html){
 const clean=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 return [...new Set(tags(clean,'a').flatMap(a=>{
  const href=a.href;if(!href||href.startsWith('#')||href.startsWith('//'))return [];
  if(!href.startsWith('/')&&!href.startsWith(origin+'/'))return [];
  try{const u=new URL(href.replace(/&amp;/g,'&'),origin);if(u.origin!==origin||u.search)return [];const p=decodeURIComponent(u.pathname);return Object.hasOwn(owners,p)?[p]:[]}catch{return []}
 }))];
}
function facts(html,header=''){
 const meta=tags(html,'meta'),link=tags(html,'link');
 const canonical=link.filter(a=>a.rel?.split(/\s+/).includes('canonical')).map(a=>a.href);
 const robots=meta.filter(a=>/^(robots|yeti)$/i.test(a.name||'')).map(a=>(a.name+':'+a.content).toLowerCase()).sort();
 const image=meta.filter(a=>a.property==='og:image').map(a=>a.content);
 const title=(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||'';
 const descriptions=meta.filter(a=>a.name==='description').map(a=>a.content);
 let invalidSchema=0;for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(attrs('<script '+m[1]+'>').type==='application/ld+json'){try{JSON.parse(m[2])}catch{invalidSchema++}}}
 return {canonical,robots,image,title,descriptions,xRobots:header.toLowerCase(),invalidSchema,h1:(html.match(/<h1\b/gi)||[]).length,links:links(html),bytes:Buffer.byteLength(html)};
}
async function request(port,p){
 assert.ok(Number.isInteger(port)&&port>=1024&&port<=65535);
 assert.ok(p.startsWith('/')&&!p.startsWith('//'));
 const u=new URL(p,'http://127.0.0.1:'+port);
 assert.equal(u.hostname,'127.0.0.1');
 const r=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(30000)});
 if(r.status!==200)throw Error(p+' HTTP '+r.status);
 const html=await r.text();return facts(html,r.headers.get('x-robots-tag')||'');
}
async function mapLimit(items,limit,fn){
 const result={};let next=0;
 await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{for(;;){const i=next++;if(i>=items.length)return;const p=items[i];result[p]=await fn(p);}}));
 return result;
}
const isBlocked=x=>[...x.robots,x.xRobots].some(v=>/\b(?:noindex|none)\b/.test(v));
function expectedCanonical(path){return origin+encodeURI(path)}
function canonicalMatches(x,path){try{return x.canonical.length===1&&decodeURI(x.canonical[0])===decodeURI(expectedCanonical(path))}catch{return false}}
async function main(){
 const [mode,portArg,file]=process.argv.slice(2),port=Number(portArg);
 if(!['baseline','candidate'].includes(mode)||!file)throw Error('usage: baseline|candidate PORT snapshot.json');
 const pages=await mapLimit(priority,3,p=>request(port,p));
 if(mode==='baseline'){fs.writeFileSync(file,JSON.stringify({pages}));console.log('BASELINE_CAPTURE '+JSON.stringify({pages:priority.length}));return;}
 const old=JSON.parse(fs.readFileSync(file,'utf8')).pages;
 const failures=[];
 for(const p of priority){
  const a=old[p],b=pages[p];if(!a){failures.push(p+' baseline missing');continue;}
  if(!canonicalMatches(b,p)||isBlocked(b)||b.invalidSchema||b.h1!==1||!b.title||b.descriptions.length!==1||!b.descriptions[0])failures.push(p+' canonical/robots/schema/heading/metadata regression');
  if(JSON.stringify(a.canonical)!==JSON.stringify(b.canonical)||JSON.stringify(a.robots)!==JSON.stringify(b.robots)||a.xRobots!==b.xRobots||JSON.stringify(a.image)!==JSON.stringify(b.image)||a.title!==b.title||JSON.stringify(a.descriptions)!==JSON.stringify(b.descriptions))failures.push(p+' legacy SEO metadata changed');
 }
 const before=new Set(roots.flatMap(p=>old[p].links));
 const direct=new Set(roots.flatMap(p=>pages[p].links));
 const crawl=[...direct].filter(p=>!roots.includes(p));
 // First-hop HTTP success matters, not merely presence of anchor strings.
 const checked=await mapLimit(crawl,3,async p=>{try{return {ok:true,...(pages[p]||await request(port,p))}}catch(e){return {ok:false,error:String(e.message)}}});
 const reached=new Set(roots);
 for(const p of crawl){const a=checked[p];if(!a.ok||!canonicalMatches(a,p)||isBlocked(a)){failures.push('first-hop owned URL not canonical/indexable: '+p);continue;}reached.add(p);for(const q of a.links)reached.add(q);}
 for(const p of coreProtected)if(!reached.has(p))failures.push('protected URL lost: '+p);
 const missing=[...before].filter(p=>!reached.has(p)).sort();
 const missingPriority=missing.filter(p=>owners[p]==='/sitemap-priority.xml');
 if(missingPriority.length)failures.push('priority owned legacy links no longer found within two link steps: '+missingPriority.length);
 if(missing.length)failures.push('existing sitemap-owned legacy links no longer found within two link steps: '+missing.length);
 // A link at depth two is a discovery signal, not proof of HTTP success or index.
 const report={metadataPages:priority.length,legacyDirectOwned:before.size,candidateDirectOwned:direct.size,firstHopChecked:crawl.length,oldOwnedMissingAtDepthTwo:missing,missingPriority,failures,naverIndexed:null};
 fs.writeFileSync('/tmp/homepage-v2-discovery-report.json',JSON.stringify(report,null,2));
 console.log('DISCOVERY_GATE '+JSON.stringify(report));
 if(failures.length)process.exitCode=1;
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={attrs,links,facts,isBlocked,canonicalMatches};
