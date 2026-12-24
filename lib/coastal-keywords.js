'use strict';
const fs=require('node:fs'),path=require('node:path');
const {shortName}=require('./keyword-aliases');
module.exports=function({root,regions,esc,layout,servicePath}){
 const doc=JSON.parse(fs.readFileSync(path.join(root,'data/coastal/places.json'),'utf8'));
 const bySlug=new Map(regions.map(r=>[r.slug,r]));
 const items=doc.items.filter(x=>x.regions.length===1&&bySlug.get(x.regions[0])?.full_name===x.regionFull);
 if(items.length!==doc.items.length)throw Error('Coastal region mapping changed; rebuild registry before publishing');
 const byId=new Map(items.map(x=>[x.id,x])),base='https://'+(process.env.PUBLIC_HOST||'jeongukdaeri.kr');
 const compact=s=>String(s).normalize('NFKC').replace(/\s+/g,'').toLowerCase();
 const label=k=>k==='daeri'?'대리운전':'탁송',brand=k=>'전국대리운전';
 const url=(x,k)=>'/'+k+'/coast/'+x.id+'/';
 const provinces=[...new Set(items.map(x=>x.regionFull.split(' ')[0]))];
 const listUrl=p=>'/coast/'+(p?encodeURIComponent(p)+'/':'');
 const regionalAliases={'강원특별자치도':['강원도','강원'], '강원특별자치도 고성군':['강원도고성','강원고성','고성']};
 function search(q){
  const needle=compact(q),kind=/탁송$/.test(needle)?'taksong':/대리(?:운전)?$/.test(needle)?'daeri':null;
  const term=needle.replace(/(?:대리운전|대리|탁송)$/,'');if(!term)return [];
  const out=[];
  for(const x of items){const variants=x.aliases.flatMap(a=>[a,x.regionFull+' '+a,x.regionFull.split(' ').slice(0,2).join(' ')+a]);if(!variants.some(a=>compact(a).includes(term)))continue;
   for(const k of kind?[kind]:['daeri','taksong'])out.push({term:x.term+' '+label(k)+' · '+x.regionFull,url:url(x,k)});
  }
  // Regional expressions reuse existing regional service pages, including short 읍/면 names.
  if(kind)for(const r of regions){const variants=[r.name,r.name.replace(/(?:특별자치도|특별자치시|특별시|광역시|도|시|군|구|읍|면)$/,''),r.full_name,...(regionalAliases[r.full_name]||[])];if(variants.some(a=>compact(a)===term))out.push({term:r.full_name+' '+label(kind),url:servicePath(r,kind)});}
  return out;
 }
 function regionLinks(r,kind){
  const matches=items.filter(x=>x.regionFull===r.full_name||x.regionFull.startsWith(r.full_name+' ')).slice(0,12);
  if(!matches.length)return '';
  return '<section><h2>'+esc(r.name)+' 해변·해수욕장·항구 '+label(kind)+'</h2><ul>'+matches.map(x=>'<li><a href="'+url(x,kind)+'">'+esc(x.term)+label(kind)+'</a></li>').join('')+'</ul><p><a href="'+listUrl(r.full_name.split(' ')[0])+'">해당 시·도 해변·항구 전체 안내</a></p></section>';
 }
 function directory(province){
  if(province&&!provinces.includes(province))return null;
  const places=province?items.filter(x=>x.regionFull.startsWith(province+' ')):[];
  const title=(province||'전국')+' 해수욕장·해변·항구 대리운전·탁송';
  const body='<nav><a href="/activities/">방문 장소별 안내</a> / <a href="/coast/">해변·항구</a></nav><section><h2>'+esc(title)+'</h2><p>방문 후 고객 차량으로 함께 귀가할 때는 대리운전, 차량만 다른 지역으로 이동하거나 회수할 때는 탁송을 선택하세요. 출발 주차장과 도착 주소로 예상요금을 확인할 수 있습니다.</p><p><a class="cta" href="tel:18114294">1811-4294 상담</a></p><ul>'+provinces.map(p=>'<li><a href="'+listUrl(p)+'">'+esc(p)+' 해변·항구</a></li>').join('')+'</ul></section>'+(places.length?'<section><h2>장소별 서비스 선택</h2><ul>'+places.map(x=>'<li><strong>'+esc(x.term)+'</strong> · '+esc(x.regionFull)+' · <a href="'+url(x,'daeri')+'">대리운전</a> · <a href="'+url(x,'taksong')+'">탁송</a></li>').join('')+'</ul></section>':'')+'<p>장소 명칭은 공공데이터의 과거 기준 목록과 확인한 통용명을 참고합니다. 운영·개장·출입 가능 여부는 방문 전 해당 관리기관에 확인해주세요.</p>';
  const description=province?province+' 해변·항구 등록 장소 '+places.length+'곳. 대리운전·탁송 선택과 요금상담 1811-4294.':'전국 해변·항구 방문 후 귀가·차량 회수 안내. 출발·도착 주소별 요금상담 1811-4294.';
  return layout(title,description,body,base+listUrl(province),base+'/assets/smart24-daeri-brand.png');
 }
 function page(x,kind){
  const short=shortName(x.term,x.aliases);
  const r=bySlug.get(x.regions[0]),service=label(kind),title=x.term+service+' | '+r.full_name+' | '+brand(kind);
  const image=base+'/card/'+r.slug+'-'+kind+'-brand.png',isBeach=/해수욕장|해변/.test(x.category),other=kind==='daeri'?'taksong':'daeri';
  const guidance=isBeach?'주차장 이름·구역과 차량이 있는 위치를 알려주세요. 해변 입구와 실제 주차장이 다르면 차량이 있는 곳을 기준으로 기사와 만날 장소를 정합니다.':'부두·포구 이름과 일반 차량이 출입할 수 있는 주차장 또는 도로 인계 지점을 알려주세요. 통제 구역 출입과 선적은 별도의 운영 조건을 확인해야 합니다.';
  const islandGuidance=x.id==='302819d23de3e6ffb046'?'보길 중리해수욕장과 통리해수욕장은 별개의 출발지입니다. 중리 쪽 실제 주차 위치를 확인하고 섬 밖으로 이동할 경우 차량 선박 이용 가능 여부와 비용을 별도로 상담하세요.':x.id==='24768d2c4b08c99a81a6'?'보길 통리해수욕장 출발 예약은 중리해수욕장과 구분해 주세요. 통리 쪽 차량 위치와 섬 안에서 이동할 목적지 또는 섬 밖 인계 장소를 먼저 정합니다.':'';
  const distinctPickupGuidance={"cb8a2f72aff0ec9545d4":"강원 고성군 공현진1리해수욕장 출발은 공현진1리 해변의 실제 주차 지점을 지정해 주세요. 해변 이름만으로 차량 인수 장소를 확정하지 않습니다.","e2665aaa949ac661cde0":"제주시 추자면 신양항 차량 이동은 섬 내부 이동인지 육지까지 이동인지 먼저 구분합니다. 육지 이동은 차량 선적 가능 여부와 운항 일정, 별도 비용을 확인해야 합니다.","fb0db908ae84741beda7":"강원 삼척시 원평해수욕장에 주차한 차량은 삼척시 소재 원평해변의 실제 주차 위치와 목적지를 전달해 주세요.","fb26da6bfd645511b4af":"부산 해운대구 송정해수욕장 예약은 다른 지역의 동명 해변과 구분합니다. 해운대구 송정의 차량 주차 위치와 인계 시간을 알려주세요.","a7a53a2e7d1baa4e7e4d":"거진11리해수욕장 예약은 거진1리해수욕장과 구분합니다. 11리 쪽 차량 위치를 지도에서 확인하고 기사에게 주차 지점을 전달해 주세요.","3d089a5bda4cc989af21":"거진1리해수욕장 출발은 거진11리와 다른 장소로 등록되어 있습니다. 예약 시 1리 해변의 실제 차량 위치를 지정해 주세요.","99bc91967a52def479a3":"대진1리해수욕장 출발 상담 시 대진5리와 혼동하지 않도록 1리 쪽 주차 위치와 목적지를 확인합니다.","c59a79985fdc6ac84bbe":"대진5리해수욕장 차량 이동은 대진1리와 구분하여 예약합니다. 5리 쪽 차량 인수 장소를 지도 위치로 전달해 주세요.","8b39854131da5aba1ee8":"삼포2리해수욕장은 삼포해수욕장과 별도로 등록된 장소입니다. 삼포2리 쪽 차량 위치를 기준으로 출발지를 확인합니다.","e6bd4095119d7c5bafed":"삼포해수욕장 예약 시 삼포2리해수욕장인지 먼저 구분해 주세요. 실제 차량이 있는 장소를 출발지로 지정합니다.","90c28782a97e085f1d8c":"송지호오토캠핑장 출발은 해수욕장 방문과 구분합니다. 캠핑 장비 적재 상태, 차량 종류, 캠핑장 출입 가능 시간과 인계 위치를 확인해 주세요.","944f73f1eb5676e5d118":"송지호해수욕장 출발은 오토캠핑장과 구분합니다. 해변 방문 후 실제 주차한 위치와 귀가 또는 차량 이동 목적지를 알려주세요.","b79fb1ad8af274a0da5a":"부산광역시 기장군 기장읍 신암항입니다. 울산 울주군 서생면 신암리의 동명 항구와 혼동하지 않도록 기장읍 주소를 확인해 주세요.","bfa0b3c298f3b935f777":"울산광역시 울주군 서생면 신암리 신암항입니다. 부산 기장읍 신암항이 아닌 서생면의 실제 차량 인계 위치를 지정해 주세요."}[x.id]||'';
  const purpose=kind==='daeri'?'식사·관광 후 고객 차량에 동승해 귀가하는 대리운전 상담입니다. 경유지, 동승 인원, 주차비 정산과 차키 보관 위치를 확인해주세요.':'고객 동승 없이 운행 가능한 차량을 이동·회수하는 탁송 상담입니다. 차종, 키 전달 방법, 인수·인계 담당자와 차량 상태 확인 방법을 정해주세요.';
  const breadcrumbs=[['홈','/'],['전국 '+service,'/'+kind+'/'],[r.full_name,servicePath(r,kind)],[x.term+service,url(x,kind)]];
  const schema={'@context':'https://schema.org','@type':'WebPage',name:title,url:base+url(x,kind),primaryImageOfPage:{'@type':'ImageObject',url:image,width:1200,height:800},breadcrumb:{'@type':'BreadcrumbList',itemListElement:breadcrumbs.map(([name,p],i)=>({'@type':'ListItem',position:i+1,name,item:base+p}))}};
  const body='<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script><nav>'+breadcrumbs.map(([n,p])=>'<a href="'+p+'">'+esc(n)+'</a>').join(' / ')+'</nav><section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:22px;align-items:center"><a href="tel:18114294"><img src="'+image+'" alt="'+esc(r.full_name+' '+brand(kind)+' 1811-4294 상담 명함')+'" width="1200" height="800" style="width:100%;height:auto;border-radius:12px"></a><div><h2>'+esc(x.term)+service+'</h2><p>'+esc(r.full_name)+' · '+esc(x.aliases.join(' · '))+'</p><p>'+purpose+'</p><a class="cta" href="tel:18114294">1811-4294 전화 상담</a></div></section><section><h2>'+esc(x.term)+' 출발·차량 인계 안내</h2><p>'+guidance+'</p>'+(islandGuidance?'<p>'+esc(islandGuidance)+'</p>':'')+(distinctPickupGuidance?'<p>'+esc(distinctPickupGuidance)+'</p>':'')+'<p>성수기·행사·야간에는 교통과 기사 이동 여건에 따라 배차 시간과 비용이 달라집니다. 실제 출발 시간과 주소로 가능 여부를 상담하세요.</p></section><section><h2>'+service+' 예상요금 계산</h2><form action="/fare/" method="get"><input type="hidden" name="service" value="'+kind+'"><input type="hidden" name="auto" value="1"><label>출발 장소·주소 <input name="from" required maxlength="150" value="'+esc(r.full_name+' '+x.term)+'" style="width:100%"></label><label>도착 주소 <input name="to" required maxlength="150" placeholder="도착할 건물명 또는 주소" style="width:100%"></label><button class="cta" type="submit">도로거리·예상요금 조회</button></form><p>조회 금액은 참고요금이며 확정 배차 금액이 아닙니다. 통행료·주차비·경유·대기와 기사 이동 조건을 확인해 최종 금액을 안내합니다.</p></section><section><h2>지역과 다른 서비스</h2><p>검색 시 사용하는 명칭: '+esc(short)+'대리 · '+esc(short)+'대리운전 · '+esc(short)+'탁송</p><p><a href="'+(kind==='daeri'?'/service/long-distance-daeri/':'/service/long-distance-taksong/')+'">'+(kind==='daeri'?'장거리 대리운전 예약 안내':'장거리 자동차탁송 예약 안내')+'</a></p><p><a href="'+servicePath(r,kind)+'">'+esc(r.full_name)+service+'</a> · <a href="'+url(x,other)+'">'+esc(x.term)+label(other)+'</a> · <a href="'+listUrl(r.full_name.split(' ')[0])+'">주변 해변·항구 안내</a></p></section>';
  const description=r.full_name+' '+x.term+' '+service+'. '+(kind==='daeri'?'관광 후 차량 동승 귀가':'차량 이동·회수')+' 요금상담 1811-4294.';
  return layout(title,description,body,base+url(x,kind),image);
 }
 return {items,byId,url,page,search,regionLinks,directory,provinces,listUrl,urls:['/coast/',...provinces.map(listUrl),...items.flatMap(x=>['daeri','taksong'].map(k=>url(x,k)))]};
};
