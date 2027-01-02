#!/usr/bin/env node
'use strict';
// Bounded read-only deployment check of the existing national service website.
// HTTP/HTML/sitemap eligibility is not evidence of Naver collection or ranking.
const ORIGIN='https://jeongukdaeri.kr';
const SITEMAP='/sitemap-priority.xml';
const TARGETS=[
 ['/daeri/','gangwonland-verified-intercity-20270102'],
 ['/daeri/gangwon/jeongseon-gun/sabuk-eup/','gangwonland-verified-intercity-20270102'],
 ...['yeongsan','seomjin','nakdonggang','eastcoast'].map(x=>['/route-taksong/courses/'+x+'/','contactless-car-handover-20270102']),
 ...['설악산탁송','지리산탁송'].map(x=>['/'+x+'/','nonface-mountain-handover-20270102']),
 ...['bureun-myeon/samdongam-ri','gilsang-myeon/onsu-ri','seonwon-myeon/naengjeong-ri'].flatMap(x=>['daeri','taksong'].map(k=>['/'+k+'/incheon/ganghwa-gun/'+x+'/','ganghwa-reviewed-village-20270102']))
];
const attr=(tag,name)=>tag.match(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'))?.slice(1).find(x=>x!==undefined)||'';
const noindex=s=>/(?:^|[\s,:])(?:noindex|none)(?:$|[\s,;])/i.test(s);
function samePublicUrl(url,path){
 try{const u=new URL(url);return u.origin===ORIGIN&&decodeURIComponent(u.pathname)===path&&!u.search&&!u.hash;}catch{return false;}
}
function sitemapCounts(xml){
 const counts=new Map();
 for(const m of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)){
  try{const u=new URL(m[1].replace(/&amp;/g,'&'));if(u.origin!==ORIGIN||u.search||u.hash)continue;const p=decodeURIComponent(u.pathname);counts.set(p,(counts.get(p)||0)+1);}catch{}
 }
 return counts;
}
function inspectPage({html,header,status,finalUrl,path,marker,counts}){
 const head=html.split(/<\/head\s*>/i,1)[0];
 const canon=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(t=>attr(t,'rel').split(/\s+/).includes('canonical'));
 const directives=[...head.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0]).filter(t=>/^(robots|yeti|naverbot)$/i.test(attr(t,'name'))).map(t=>attr(t,'content'));
 const idFound=[...html.matchAll(/<[a-z][^>]*>/gi)].some(m=>attr(m[0],'id')===marker);
 const row={path,status,exactUrl:samePublicUrl(finalUrl,path),canonical:canon.length===1&&samePublicUrl(attr(canon[0],'href'),path),headerNoindex:noindex(header),metaNoindex:directives.some(noindex),marker:idFound,sitemapCount:counts.get(path)||0};
 row.ok=row.status===200&&row.exactUrl&&row.canonical&&!row.headerNoindex&&!row.metaNoindex&&row.marker&&row.sitemapCount===1;
 return row;
}
async function audit(fetchFn=fetch){
 const request=path=>fetchFn(ORIGIN+path,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{accept:path.endsWith('.xml')?'application/xml,text/xml':'text/html'}});
 let counts=new Map(),sitemapStatus=null,sitemapOk=false;
 try{const r=await request(SITEMAP);sitemapStatus=r.status;const xml=await r.text();sitemapOk=r.status===200&&samePublicUrl(r.url,SITEMAP)&&/<urlset\b/i.test(xml);if(sitemapOk)counts=sitemapCounts(xml);}catch{}
 const pages=[];
 for(const [path,marker] of TARGETS){
  try{const r=await request(path);pages.push(inspectPage({html:await r.text(),header:r.headers.get('x-robots-tag')||'',status:r.status,finalUrl:r.url,path,marker,counts}));}
  catch{pages.push({path,ok:false,error:'request-failed'});}
 }
 return {scope:'Deployment verification only. Not official Naver collection, indexing, or ranking.',sitemapStatus,sitemapOk,total:pages.length,passed:pages.filter(x=>x.ok).length,ok:sitemapOk&&pages.every(x=>x.ok),pages};
}
if(require.main===module)audit().then(r=>{console.log(JSON.stringify(r,null,2));process.exitCode=r.ok?0:1;}).catch(()=>{console.error('Deployment audit failed');process.exitCode=1;});
module.exports={audit,inspectPage,sitemapCounts,TARGETS,ORIGIN,SITEMAP};
