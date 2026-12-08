import {regionsFromLegal} from './dynamic-url-inventory.mjs';
import fs from 'node:fs';
import {chromium} from 'playwright';
const regions=new Map(regionsFromLegal().map(r=>[r.full_name,r.path]));
const guides=fs.readdirSync('data').filter(f=>/^naver-regional-focus-.*\.json$/.test(f)&&!f.includes('candidates')).sort().flatMap(f=>JSON.parse(fs.readFileSync('data/'+f)).priority).filter(x=>['daeri','taksong'].includes(x.kind));
if(guides.length!==2900)throw Error('Inventory changed: '+guides.length);
const shard=Number(process.argv[2]), queue=guides.filter((_,i)=>i%4===shard);
const browser=await chromium.launch();
const base='http://127.0.0.1:3000', results=[];
try{
await Promise.all([0,1].map(async()=>{
 const page=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await page.route('**/*',route=>{const req=route.request();return req.url().startsWith(base+'/')&&['document','stylesheet','font','script','image'].includes(req.resourceType())&&req.method()==='GET'?route.continue():route.abort()});
 while(queue.length){
  const {region,kind}=queue.shift(), path=regions.get(region),url='/'+kind+'/'+path+'/';
  let row={region,kind,url};
  try{
   if(!path)throw Error('unmapped');
   const res=await page.goto(base+url,{waitUntil:'load',timeout:20000});
   row.status=res.status();
   row.finalPath=new URL(page.url()).pathname;
   Object.assign(row,await page.evaluate(async()=>{
    await document.fonts.ready;
    const calls=[...document.querySelectorAll('a[href^="tel:"]')].map(a=>{
     const r=a.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
     return {number:a.getAttribute('href').replace(/\D/g,''),label:a.innerText.trim().slice(0,60),top:r.top,height:r.height,ok:r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.height>=44&&r.width>=44&&a.checkVisibility({opacityProperty:true,visibilityProperty:true})&&a.contains(document.elementFromPoint(x,y))};
    });
    return {calls:calls.filter(x=>x.ok),canonical:document.querySelector('link[rel=canonical]')?.href,h1:document.querySelectorAll('h1').length,title:document.title,description:document.querySelector('meta[name=description]')?.content,robots:document.querySelector('meta[name=robots]')?.content};
   }));
   row.expected=kind==='taksong'&&region.split(' ')[0]==='제주특별자치도'?'18775245':'18114294';
   row.pass=Boolean(row.description)&&! /^(확인된 해당 지역 운행완료 후기는|해당 지역에 확인된 완료 대리운전 후기가)/.test(row.description)&&row.status===200&&row.finalPath===url&&row.calls.some(x=>x.number===row.expected && x.top<320);
  }catch(e){row.error=e.message.slice(0,160);row.pass=false}
  results.push(row);
 }
}));
}finally{await browser.close();fs.writeFileSync('mobile-'+shard+'.json',JSON.stringify(results))}
console.log(JSON.stringify({checked:results.length,pass:results.filter(x=>x.pass).length,unmapped:results.filter(x=>x.error==='unmapped').length,jeju:results.filter(x=>x.expected==='18775245').length,seo:{missingTitle:results.filter(x=>!x.title).length,missingDescription:results.filter(x=>!x.description).length,h1Issues:results.filter(x=>x.h1!==1).length,canonicalIssues:results.filter(x=>x.canonical!=='https://jeongukdaeri.kr'+x.url).length,noindex:results.filter(x=>/noindex/i.test(x.robots)).length},sample:results.filter(x=>!x.pass).slice(0,2)}));
if(results.length!==725||results.some(x=>!x.pass))process.exitCode=1;
