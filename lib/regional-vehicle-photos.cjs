'use strict';
// Only locally stored, rights-cleared, privacy-reviewed complete photo sets.
// No external hotlinks or invented ride-to-photo associations.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const angles=['front','rear','left','right','front-left','front-right','rear-left','rear-right','dashboard'];
const labels=['정면','후면','좌측면','우측면','좌측 앞 모서리','우측 앞 모서리','좌측 뒤 모서리','우측 뒤 모서리','계기판'];
const categories=['sedan','suv','import','electric','light-truck','medium-truck','heavy-truck','wingbody','refrigerated','ladder','aerial','tanker','camper','special'];
const manifest=require('../data/regional-vehicle-photos.json');
const assets=new Map(),sets=[];
for(const entry of manifest.sets){
 if(!entry||! /^[a-z0-9-]{1,64}$/.test(entry.id)||!categories.includes(entry.category)||entry.rightsApproved!==true||entry.privacyReviewed!==true||typeof entry.label!=='string'||!entry.label.trim()||!Array.isArray(entry.services)||!entry.services.length||!entry.services.every(k=>['daeri','taksong'].includes(k))||!Array.isArray(entry.regions)||!entry.regions.every(x=>typeof x==='string'&&x.trim())||!Array.isArray(entry.photos)||entry.photos.length!==9)continue;
 const photos=angles.map((angle,i)=>{
  const p=entry.photos.find(x=>x.angle===angle);
  if(!p||!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.width>4096||p.height>4096)return null;
  const file='assets/vehicle-photos/'+entry.id+'/'+angle+'.webp';
  try{const bytes=fs.readFileSync(path.join(root,file));if(bytes.length<16||bytes.length>500000||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')return null;}catch{return null;}
  return {file,url:'/public-assets/vehicle-photos/'+entry.id+'/'+angle+'.webp',width:p.width,height:p.height,label:labels[i]};
 });
 if(photos.some(p=>!p)||sets.some(s=>s.id===entry.id))continue;
 photos.forEach(p=>assets.set(p.url,{file:p.file,type:'image/webp'}));
 sets.push({...entry,photos});
}
function render(r,kind,esc){
 const eligible=sets.filter(s=>s.services.includes(kind)&&(!s.regions.length||s.regions.includes(r.full_name)));
 if(!eligible.length)return '';
 const specific=eligible.filter(s=>s.regions.includes(r.full_name));
 const choices=specific.length?specific:eligible;
 const hash=Array.from(r.full_name).reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))>>>0,0);
 const s=choices[hash%choices.length];
 return '<section id="regional-vehicle-photo-gallery" aria-label="차량 촬영 안내"><h2>'+esc(s.label)+' 차량 외관 8컷 및 계기판 촬영 예시</h2><p>차량 종류와 촬영 방향을 보여주는 참고 사진입니다. 이 지역의 실제 완료 운행 사진이라는 뜻은 아닙니다.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">'+s.photos.map(p=>'<figure style="margin:0"><img src="'+p.url+'" alt="'+esc(s.label+' '+p.label+' 촬영 예시')+'" width="'+p.width+'" height="'+p.height+'" loading="lazy" decoding="async" style="width:100%;height:auto"><figcaption>'+p.label+'</figcaption></figure>').join('')+'</div></section>';
}
module.exports={render,assets};
