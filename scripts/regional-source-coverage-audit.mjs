// Source-declared booking evidence coverage; no new HTTP requests or index inference.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {regionsFromLegal} from './dynamic-url-inventory.mjs';
const require=createRequire(import.meta.url);
const {bookingPlace}=require('../lib/locality-source-evidence.cjs');
const load=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url),'utf8'));
const decode=s=>String(s??'').replace(/&(#(?:x[\da-f]+|\d+)|amp|lt|gt|quot|apos|nbsp);/gi,(whole,k)=>{
 if(k[0]==='#'){const n=/^#x/i.test(k)?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):whole}
 return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[k.toLowerCase()]||whole;
});
const attr=(tag,key)=>decode(tag.match(new RegExp('(?:\\s|<)'+key+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'))?.slice(1).find(x=>x!==undefined)||'');
export function sourceCoverageTargets(){
 const refs=load('sitemap-owned-location-references.json'),owners=load('sitemap-url-owners.json');
 const paths=new Map(regionsFromLegal().map(r=>[r.full_name,r.path]));
 const targets=new Map();
 for(const [key,item] of Object.entries(refs)){
  const [kind,region]=key.split('|');
  if(!['daeri','taksong'].includes(kind)||!item.name||!/^https:\/\//.test(item.source)||bookingPlace(region))continue;
  const route='/'+kind+'/'+paths.get(region)+'/';
  if(!paths.has(region)||!Object.hasOwn(owners,route)||targets.has(route))throw Error('Missing or duplicate source coverage owner: '+key);
  targets.set(route,{kind,region,province:region.split(' ')[0],name:item.name,source:item.source,address:item.address||'',date:item.date||''});
 }
 return targets;
}
export function observeSourceCoverage(html,target){
 if(!target)return null;
 const clean=html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 const panels=[...clean.matchAll(/<div\b[^>]*>/gi)].filter(m=>attr(m[0],'id')==='locality-pickup-answer');
 if(panels.length!==1)return {state:panels.length?'duplicate_answer':'missing_answer'};
 const panel=clean.slice(panels[0].index).split(/<\/div>/i)[0];
 const text=decode(panel.replace(/<[^>]*>/g,'')).replace(/\s+/g,' ');
 const anchors=[...panel.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map(m=>({href:attr(m[0].match(/^<a\b[^>]*>/i)?.[0]||'','href'),text:decode(m[0].replace(/<[^>]*>/g,''))}));
 const checks={name:anchors.some(a=>a.text===target.name),source:anchors.some(a=>a.href===target.source&&a.text==='보관된 지역 위치 자료'),
  address:!target.address||text.includes(target.address),date:!target.date||text.includes(target.date),scope:text.includes('기존 위치 자료의 기준점')&&text.includes('현재 운영·주차·배차 여부를 보장하지 않습니다'),
  service:text.includes(target.kind==='taksong'?'열쇠 전달자':'고객이 기다릴 장소')};
 return {state:Object.values(checks).every(Boolean)?'visible':'mismatch',checks};
}
export function summarizeSourceCoverage(targets,inventoryUrls,results,origin){
 const rows=new Map(results.map(r=>[r.url,r]));
 const listed=[...targets.keys()].filter(route=>inventoryUrls.has(origin+route));
 const states={visible:0,missing_answer:0,duplicate_answer:0,mismatch:0,unreadable:0,not_checked:0};
 const issues=[];
 for(const route of listed){
  const row=rows.get(origin+route),state=!row?'not_checked':row.locationSourceCoverage?.state||'unreadable';
  states[state]++;
  if(state!=='visible'&&state!=='not_checked')issues.push({route,state,checks:row?.locationSourceCoverage?.checks||null});
 }
 return {scope:'existing stored locality evidence in inspected HTML only; no fresh source verification, rankings or index claims',
  expected:targets.size,listed:listed.length,missingFromSitemap:[...targets.keys()].filter(route=>!inventoryUrls.has(origin+route)),
  states,issues};
}
