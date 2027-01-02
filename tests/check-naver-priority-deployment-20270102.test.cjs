'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {audit,inspectPage,sitemapCounts,TARGETS,ORIGIN,SITEMAP}=require('../scripts/check-naver-priority-deployment-20270102.cjs');
const markup=(path,marker)=>'<html><head><link rel="canonical" href="'+new URL(path,ORIGIN).href+'"><meta name="robots" content="index,follow"></head><body><section id="'+marker+'"></section></body></html>';
const xml=paths=>'<urlset>'+paths.map(p=>'<url><loc>'+new URL(p,ORIGIN).href+'</loc></url>').join('')+'</urlset>';
test('14 owned paths: exact URL, canonical, content marker, index directives and single sitemap entry',async()=>{
 const routes=new Map(TARGETS);
 const req=async u=>{const p=decodeURIComponent(new URL(u).pathname);return {url:new URL(u).href,status:200,headers:new Headers(),text:async()=>p===SITEMAP?xml([...routes.keys()]):markup(p,routes.get(p))};};
 const r=await audit(req);assert.equal(r.total,14);assert.equal(r.passed,14);assert.equal(r.ok,true);
});
test('noindex, missing marker, wrong canonical, duplicate sitemap entry and redirects fail',()=>{
 const [path,marker]=TARGETS[0],html=markup(path,marker);
 const common={html,header:'',status:200,finalUrl:ORIGIN+path,path,marker,counts:sitemapCounts(xml([path]))};
 assert.equal(inspectPage(common).ok,true);
 for(const bad of [{header:'Yeti: noindex'},{html:html.replace('index,follow','noindex,follow')},{html:html.replace(marker,'old-version')},{html:html.replace(ORIGIN+path,ORIGIN+'/')},{counts:sitemapCounts(xml([path,path]))},{status:302},{finalUrl:ORIGIN+'/'}])assert.equal(inspectPage({...common,...bad}).ok,false);
});
