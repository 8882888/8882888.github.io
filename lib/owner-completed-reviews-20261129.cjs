'use strict';
// Public completed-record narratives from the privacy-cleaned owner export.
// No private fields, inferred departure/arrival timestamps or customer quotes.
const {identifier}=require('./published-case-feed');
const label=k=>k==='taksong'?'자동차탁송':'대리운전';
// Derive only non-identifying classification fields from owner workbook cells.
// Never retain or publish raw pickup/destination strings.
const validVehicleType=s=>typeof s==='string'&&/^(?:0\.[1-9]\d?|[1-9]\d{0,2}(?:\.\d{1,2})?)톤 화물차$/.test(s);
function classifySourceMarkers(departure,destination){
 const from=String(departure??''),to=String(destination??'');
 const toll=to.includes('톨포'),service=from.includes('탁')||toll?'taksong':'daeri';
 const weight=from.match(/^\s*(?:탁(?:송)?\s*[/,:-]?\s*)?(\d+(?:\.\d{1,2})?)\s*톤/)?.[1];
 const vehicleType=weight?Number(weight)+'톤 화물차':null;
 return {service,...(toll?{conditions:['통행료 포함']}:{}),...(service==='taksong'&&validVehicleType(vehicleType)?{vehicleType}:{})};
}
const rideLabel=x=>x.vehicleType?x.vehicleType+' 탁송':label(x.service);
function create({queue,summary,latestBatch=null,additionalBatch=null,currentBatch=null,dec08Batch=null,dec09Batch=null,dec10Batch=null,dec12Batch=null,dec13Batch=null,dec17Batch=null,regions,routeFor,owners,published,esc}){
 const allowedKeys=new Set(['date','service','departure','destination','fare','status','verified','conditions','ownerExport20261129','recordedDistanceKm']);
 const legacyRows=queue.filter(x=>x.ownerExport20261129===true).map(x=>{
  if(Object.keys(x).some(k=>!allowedKeys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-(?:10|11)-\d{2}$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare))throw Error('Invalid public completed record in owner export');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:typeof x.recordedDistanceKm==='number'&&Number.isFinite(x.recordedDistanceKm)&&x.recordedDistanceKm>=0&&x.recordedDistanceKm<=10000?x.recordedDistanceKm:null,toll:x.service==='taksong'&&Array.isArray(x.conditions)&&x.conditions.includes('통행료 포함')};
 }).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 if(new Set(legacyRows.map(x=>x.id)).size!==legacyRows.length||legacyRows.length!==summary.eligible||legacyRows.filter(x=>x.service==='taksong').length!==summary.eligibleTaksong||legacyRows.filter(x=>x.service==='daeri').length!==summary.eligibleDaeri)throw Error('Owner export reconciliation failed');
 const latestKeys=new Set(['date','service','departure','destination','fare','status','verified','conditions','recordedDistanceKm']);
 const latestRows=latestBatch?latestBatch.records.map(x=>{
  if(Object.keys(x).some(k=>!latestKeys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-0[234]$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000||(x.service==='taksong'?JSON.stringify(x.conditions)!=='["통행료 포함"]':x.conditions!==undefined))throw Error('Invalid latest public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm,toll:x.service==='taksong'};
 }):[];
 if(latestBatch&&(latestRows.length!==latestBatch.eligible||latestRows.filter(x=>x.service==='daeri').length!==latestBatch.eligibleDaeri||latestRows.filter(x=>x.service==='taksong').length!==latestBatch.eligibleTaksong||latestBatch.completed!==latestBatch.eligible+latestBatch.duplicatePublicSummary||latestBatch.input!==latestBatch.completed+latestBatch.excludedNonCompleted))throw Error('Latest owner export reconciliation failed');
 const additionalRows=additionalBatch?additionalBatch.records.map(x=>{
  if(Object.keys(x).some(k=>!latestKeys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-0[45]$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||(x.recordedDistanceKm!==undefined&&(!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000))||(x.service==='taksong'?JSON.stringify(x.conditions)!=='["통행료 포함"]':x.conditions!==undefined))throw Error('Invalid additional public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm??null,toll:x.service==='taksong'};
 }):[];
 if(additionalBatch&&(additionalRows.length!==additionalBatch.eligible||additionalRows.filter(x=>x.service==='daeri').length!==additionalBatch.eligibleDaeri||additionalRows.filter(x=>x.service==='taksong').length!==additionalBatch.eligibleTaksong||additionalBatch.completed!==additionalBatch.eligible+additionalBatch.duplicatePublicSummary||additionalBatch.input!==additionalBatch.completed+additionalBatch.excludedNonCompleted))throw Error('Additional owner export reconciliation failed');
 const currentRows=currentBatch?currentBatch.records.map(x=>{
  if(Object.keys(x).some(k=>!latestKeys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-0[56]$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||(x.recordedDistanceKm!==undefined&&(!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000))||(x.service==='taksong'?JSON.stringify(x.conditions)!=='["통행료 포함"]':x.conditions!==undefined))throw Error('Invalid current public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm??null,toll:x.service==='taksong'};
 }):[];
 if(currentBatch&&(currentRows.length!==currentBatch.eligible||currentRows.filter(x=>x.service==='daeri').length!==currentBatch.eligibleDaeri||currentRows.filter(x=>x.service==='taksong').length!==currentBatch.eligibleTaksong||currentBatch.completed!==currentBatch.eligible+currentBatch.duplicatePublicSummary||currentBatch.input!==currentBatch.completed+currentBatch.excludedNonCompleted))throw Error('Current owner export reconciliation failed');
 const dec08Keys=new Set([...latestKeys,'vehicleType']);
 const dec08Rows=dec08Batch?dec08Batch.records.map(x=>{
  if(Object.keys(x).some(k=>!dec08Keys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-0[78]$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000||(x.service==='taksong'?JSON.stringify(x.conditions)!=='["통행료 포함"]':x.conditions!==undefined)||(x.vehicleType!==undefined&&(x.service!=='taksong'||!validVehicleType(x.vehicleType))))throw Error('Invalid Dec 8 public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm,toll:x.service==='taksong',vehicleType:x.vehicleType||null};
 }):[];
 if(dec08Batch&&(dec08Rows.length!==dec08Batch.eligible||dec08Rows.filter(x=>x.service==='daeri').length!==dec08Batch.eligibleDaeri||dec08Rows.filter(x=>x.service==='taksong').length!==dec08Batch.eligibleTaksong||dec08Batch.completed!==dec08Batch.eligible+dec08Batch.duplicatePublicSummary||dec08Batch.input!==dec08Batch.completed+dec08Batch.excludedNonCompleted||dec08Batch.selected!==dec08Batch.completed+dec08Batch.nonCompleted.records.length||dec08Batch.input!==dec08Batch.selected+dec08Batch.excludedCancelled+dec08Batch.excludedDispatched||dec08Batch.nonCompleted.records.filter(x=>x.status==='reserved').length!==dec08Batch.nonCompleted.reserved||dec08Batch.nonCompleted.records.filter(x=>x.status==='inquiry').length!==dec08Batch.nonCompleted.inquiry))throw Error('Dec 8 owner export reconciliation failed');
 const dec09Rows=dec09Batch?dec09Batch.records.map(x=>{
  if(Object.keys(x).some(k=>!dec08Keys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-0[89]$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000||(x.conditions!==undefined&&(x.service!=='taksong'||JSON.stringify(x.conditions)!=='["통행료 포함"]'))||(x.vehicleType!==undefined&&(x.service!=='taksong'||!validVehicleType(x.vehicleType))))throw Error('Invalid Dec 9 public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm,toll:x.service==='taksong'&&Array.isArray(x.conditions)&&x.conditions.includes('통행료 포함'),vehicleType:x.vehicleType||null};
 }):[];
 if(dec09Batch&&(dec09Rows.length!==dec09Batch.eligible||dec09Rows.filter(x=>x.service==='daeri').length!==dec09Batch.eligibleDaeri||dec09Rows.filter(x=>x.service==='taksong').length!==dec09Batch.eligibleTaksong||dec09Batch.completed!==dec09Batch.eligible+dec09Batch.duplicatePublicSummary||dec09Batch.input!==dec09Batch.completed+dec09Batch.excludedNonCompleted||dec09Batch.selected!==dec09Batch.completed+(dec09Batch.nonCompleted.reserved+dec09Batch.nonCompleted.inquiry)||dec09Batch.input!==dec09Batch.selected+dec09Batch.excludedCancelled+dec09Batch.excludedDispatched||!Number.isSafeInteger(dec09Batch.nonCompleted.reserved)||!Number.isSafeInteger(dec09Batch.nonCompleted.inquiry)||dec09Batch.nonCompleted.reserved<0||dec09Batch.nonCompleted.inquiry<0))throw Error('Dec 9 owner export reconciliation failed');
 const dec10Rows=dec10Batch?dec10Batch.records.map(x=>{
  if(Object.keys(x).some(k=>!dec08Keys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-(?:09|10)$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000||(x.conditions!==undefined&&(x.service!=='taksong'||JSON.stringify(x.conditions)!=='["통행료 포함"]'))||(x.vehicleType!==undefined&&(x.service!=='taksong'||!validVehicleType(x.vehicleType))))throw Error('Invalid Dec 10 public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm,toll:x.service==='taksong'&&Array.isArray(x.conditions)&&x.conditions.includes('통행료 포함'),vehicleType:x.vehicleType||null,tonnageFirst:true};
 }):[];
 if(dec10Batch&&(dec10Rows.length!==dec10Batch.eligible||dec10Rows.filter(x=>x.service==='daeri').length!==dec10Batch.eligibleDaeri||dec10Rows.filter(x=>x.service==='taksong').length!==dec10Batch.eligibleTaksong||dec10Batch.completed!==dec10Batch.eligible+dec10Batch.duplicatePublicSummary+dec10Batch.excludedUnresolvedRegion||dec10Batch.input!==dec10Batch.completed+dec10Batch.excludedNonCompleted))throw Error('Dec 10 owner export reconciliation failed');
 const dec12Keys=new Set([...dec08Keys,'paymentType']);
 const dec12Rows=dec12Batch?dec12Batch.records.map(x=>{
  if(Object.keys(x).some(k=>!dec12Keys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-1[12]$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000||(x.conditions!==undefined&&(x.service!=='taksong'||JSON.stringify(x.conditions)!=='["통행료 포함"]'))||(x.vehicleType!==undefined&&(x.service!=='taksong'||!validVehicleType(x.vehicleType)))||(x.paymentType!==undefined&&(x.service!=='daeri'||x.paymentType!=='법인카드')))throw Error('Invalid Dec 12 public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm,toll:x.service==='taksong'&&Array.isArray(x.conditions)&&x.conditions.includes('통행료 포함'),vehicleType:x.vehicleType||null,paymentType:x.paymentType||null,tonnageFirst:true};
 }):[];
 if(dec12Batch&&(dec12Rows.length!==dec12Batch.eligible||dec12Rows.filter(x=>x.service==='daeri').length!==dec12Batch.eligibleDaeri||dec12Rows.filter(x=>x.service==='taksong').length!==dec12Batch.eligibleTaksong||dec12Batch.completed!==dec12Batch.eligible+dec12Batch.duplicatePublicSummary+dec12Batch.excludedUnresolvedRegion||dec12Batch.input!==dec12Batch.completed+dec12Batch.excludedNonCompleted))throw Error('Dec 12 owner export reconciliation failed');
 const dec13Rows=dec13Batch?dec13Batch.records.map(x=>{
  if(Object.keys(x).some(k=>!dec12Keys.has(k))||x.status!=='completed'||x.verified!==true||!['daeri','taksong'].includes(x.service)||!/^2026-12-1[23]$/.test(x.date)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000||(x.conditions!==undefined&&(x.service!=='taksong'||JSON.stringify(x.conditions)!=='["통행료 포함"]'))||(x.vehicleType!==undefined&&(x.service!=='taksong'||!(validVehicleType(x.vehicleType)||x.vehicleType==='1톤 사다리차')))||(x.paymentType!==undefined&&(x.service!=='daeri'||x.paymentType!=='법인카드')))throw Error('Invalid Dec 13 public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm,toll:x.service==='taksong'&&Array.isArray(x.conditions)&&x.conditions.includes('통행료 포함'),vehicleType:x.vehicleType||null,paymentType:x.paymentType||null,tonnageFirst:true};
 }):[];
 if(dec13Batch&&(dec13Rows.length!==dec13Batch.eligible||dec13Rows.filter(x=>x.service==='daeri').length!==dec13Batch.eligibleDaeri||dec13Rows.filter(x=>x.service==='taksong').length!==dec13Batch.eligibleTaksong||dec13Batch.completed!==dec13Batch.eligible+dec13Batch.duplicatePublicSummary+dec13Batch.excludedUnresolvedRegion||dec13Batch.input!==dec13Batch.completed+dec13Batch.excludedNonCompleted))throw Error('Dec 13 owner export reconciliation failed');
 const dec17Rows=dec17Batch?dec17Batch.records.map(x=>{
  if(Object.keys(x).some(k=>!dec12Keys.has(k))||x.status!=='completed'||x.verified!==true||!/^2026-12-1[67]$/.test(x.date)||!['daeri','taksong'].includes(x.service)||!regions.has(x.departure)||!regions.has(x.destination)||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||(x.recordedDistanceKm!==undefined&&(!Number.isFinite(x.recordedDistanceKm)||x.recordedDistanceKm<0||x.recordedDistanceKm>10000))||(x.conditions!==undefined&&(x.service!=='taksong'||JSON.stringify(x.conditions)!=='["통행료 포함"]'))||x.paymentType!==undefined||x.vehicleType!==undefined)throw Error('Invalid Dec 17 public completed record');
  return {date:x.date,service:x.service,departure:x.departure,destination:x.destination,fare:x.fare,id:identifier(x),distance:x.recordedDistanceKm??null,toll:x.service==='taksong'&&Array.isArray(x.conditions)&&x.conditions.includes('통행료 포함')};
 }):[];
 const requestKeys=new Set(['status','service','departure','destination','fare','count','conditions']);
 const dec17Requests=dec17Batch?dec17Batch.nonCompleted.records.map(x=>{
  const area=n=>regions.has(n)&&['시도','시','군','구'].includes(regions.get(n).level);
  if(Object.keys(x).some(k=>!requestKeys.has(k))||!['inquiry','reserved','dispatched'].includes(x.status)||!['daeri','taksong'].includes(x.service)||!area(x.departure)||(x.destination!==null&&!area(x.destination))||!/^\d{1,3}(?:,\d{3})*원$/.test(x.fare)||!Number.isSafeInteger(x.count)||x.count<1||(x.conditions!==undefined&&(x.service!=='taksong'||JSON.stringify(x.conditions)!=='["통행료 포함"]')))throw Error('Invalid Dec 17 public noncompleted request');
  return x;
 }):[];
 if(dec17Batch&&(dec17Rows.length!==dec17Batch.eligible||dec17Rows.filter(x=>x.service==='daeri').length!==dec17Batch.eligibleDaeri||dec17Rows.filter(x=>x.service==='taksong').length!==dec17Batch.eligibleTaksong||dec17Batch.completed!==dec17Batch.eligible+dec17Batch.duplicatePublicSummary+dec17Batch.excludedUnresolvedRegion||dec17Batch.input!==dec17Batch.completed+dec17Batch.excludedNonCompleted||dec17Batch.excludedNonCompleted!==dec17Batch.excludedCancelled+dec17Requests.reduce((n,x)=>n+x.count,0)||['inquiry','reserved','dispatched'].some(status=>dec17Requests.filter(x=>x.status===status).reduce((n,x)=>n+x.count,0)!==dec17Batch.nonCompleted[status])))throw Error('Dec 17 owner export reconciliation failed');
 // Noncompleted requests stay outside the completed-review index and individual review URLs.

 const rows=[...legacyRows,...latestRows,...additionalRows,...currentRows,...dec08Rows,...dec09Rows,...dec10Rows,...dec12Rows,...dec13Rows,...dec17Rows].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 const byId=new Map(rows.map(x=>[x.id,x]));
 if(byId.size!==rows.length)throw Error('Duplicate combined completed record');
 const dateNotice=dec17Batch?'2026년 10월 6일~12월 17일 접수 기록':dec13Batch?'2026년 10월 6일~12월 13일 접수 기록':dec12Batch?'2026년 10월 6일~12월 12일 접수 기록':dec10Batch?'2026년 10월 6일~12월 10일 접수 기록':dec09Batch?'2026년 10월 6일~12월 9일 접수 기록':dec08Batch?'2026년 10월 6일~12월 8일 접수 기록':currentBatch?'2026년 10월 6일~12월 6일 접수 기록':additionalBatch?'2026년 10월 6일~12월 5일 접수 기록':latestBatch?'2026년 10월 6일~12월 4일 접수 기록':'2026년 10월 6일~11월 20일 접수 기록';
 const yearNotice=(latestBatch||additionalBatch||currentBatch||dec08Batch||dec09Batch||dec10Batch||dec12Batch||dec13Batch||dec17Batch)?' 최신 12월 자료는 원본 월·일에 업로드 연도 2026년을 적용했습니다.':'';
 const pub=new Map(published.map(x=>[x.id,x.path]));
 const path=x=>pub.get(x.id)||'/reviews/'+x.id+'/';
 const index=new Map();
 function ancestors(full){
  const parts=full.split(' '),out=[];
  for(let i=parts.length;i>=1;i--){const name=parts.slice(0,i).join(' ');if(regions.has(name))out.push(name);}
  return out;
 }
 for(const x of rows){
  const matches=new Set([...ancestors(x.departure),...ancestors(x.destination)]);
  for(const name of matches){const key=x.service+'|'+name;if(!index.has(key))index.set(key,[]);index.get(key).push(x);}
 }
 const query=(kind='',region='',page=1)=>'/reviews/?'+new URLSearchParams({owner:'20261129',...(kind?{kind}:{}),...(region?{region}:{}),...(page>1?{page:String(page)}:{})}).toString();
 const quote=x=>'/fare/?'+new URLSearchParams({service:x.service,from:x.departure,to:x.destination}).toString();
 const facts=x=>esc(x.date)+' · 당시 기록요금 '+esc(x.fare)+(x.distance!==null?' · 기록거리 '+esc(x.distance)+'km':'')+(x.toll?' · 통행료 포함 표기':'')+(x.vehicleType?' · '+esc(x.vehicleType):'')+(x.paymentType?' · '+esc(x.paymentType)+' 표기':'');
 function reviewTitle(x){return x.paymentType==='법인카드'?'법인카드대리운전 후기 | '+x.departure+' → '+x.destination:x.tonnageFirst&&x.vehicleType?x.vehicleType.replace(' 화물차','')+'탁송 후기 | '+x.departure+' → '+x.destination:x.departure+' → '+x.destination+' '+rideLabel(x);}
 function item(x){
  return '<li><a href="'+esc(path(x))+'">'+esc(reviewTitle(x))+'</a><br>'+facts(x)+' · <a href="'+esc(quote(x))+'">현재 예상요금 조회</a></li>';
 }
 // Exact completed records are the only source for cross-region discovery.
 // Link existing sitemap-owned service pages; never create a new landing or promote noindex routes.
 function relatedRegions(r,kind,list){
  const within=n=>n===r.full_name||n.startsWith(r.full_name+' ');
  const links=new Map(),current=routeFor(r,kind);
  for(const x of list){
   const sides=[];
   if(within(x.departure))sides.push([x.departure,'출발'],[x.destination,'도착']);
   if(within(x.destination))sides.push([x.destination,'도착'],[x.departure,'출발']);
   for(const [endpoint,direction] of sides){
    for(const name of ancestors(endpoint)){
     const p=routeFor(regions.get(name),kind);
     if(!owners[p]||p===current)continue;
     if(!links.has(p))links.set(p,{name,path:p,roles:new Set(),ids:new Set(),date:x.date});
     const item=links.get(p);item.roles.add(direction);item.ids.add(x.id);
     break;
    }
   }
  }
  const result=[...links.values()].sort((a,b)=>b.ids.size-a.ids.size||b.date.localeCompare(a.date)||a.path.localeCompare(b.path)).slice(0,8);
  if(!result.length)return '';
  return '<nav aria-label="완료 운행기록으로 연결된 지역" class="owner-evidence-region-links"><h3>실제 완료 운행과 연결되는 지역별 '+label(kind)+'</h3><p>아래는 이 지역 완료 기록의 출발 또는 도착 주소를 포함하는 기존 지역 안내입니다. 다른 구간의 운행 실적이나 현재 배차를 보장하지 않습니다.</p><ul>'+result.map(x=>'<li><a href="'+esc(x.path)+'">'+esc(x.name+' '+label(kind))+'</a> · '+esc([...x.roles].join('·'))+' 지역 포함 '+x.ids.size+'건</li>').join('')+'</ul></nav>';
 }
 // Snippets use only an exact endpoint from the same service and the actual recorded fare.
 function searchMeta(r,kind){
  if(!r||!['daeri','taksong'].includes(kind)||!owners[routeFor(r,kind)])return null;
  const x=(index.get(kind+'|'+r.full_name)||[]).find(x=>x.departure===r.full_name||x.destination===r.full_name);
  if(!x)return null;
  const name=r.full_name+' '+label(kind);
  const prefix=name+' · '+x.date+' 접수일 운행완료 기록, 당시 '+x.fare+'.';
  const suffix=' 예상요금·예약 1811-4294.';
  const description=[...prefix+suffix].length<=80?prefix+suffix:[...prefix+' 예상요금 조회.'].length<=80?prefix+' 예상요금 조회.':prefix;
  if([...description].length>80)return null;
  return {title:name+' | 실제 완료기록·예상요금',description};
 }
 // The regional completed section may contain records beyond legacy archive lookups.
 // A bounded pilot: exact completed endpoint, never infer an image depicts a ride.
 function cardContext(r,kind){
  if(!r||!['daeri','taksong'].includes(kind)||!owners[routeFor(r,kind)])return '';
  const x=(index.get(kind+'|'+r.full_name)||[]).find(x=>x.departure===r.full_name||x.destination===r.full_name);
  if(!x)return '';
  return '<span class="regional-card-evidence-context" style="display:block;font-size:14px">지역 서비스 안내 이미지(실제 운행사진 아님). <a href="'+esc(path(x))+'">'+esc(x.departure+' → '+x.destination+' '+label(kind)+' 완료 기록')+'</a> · '+esc(x.date)+' 접수 기록일 · 당시 '+esc(x.fare)+' · <a href="#owner-completed-reviews-20261129">이 지역 완료사례</a></span>';
 }
 function reference(r,kind){
  if(!r||!['daeri','taksong'].includes(kind)||!owners[routeFor(r,kind)])return '';
  const list=index.get(kind+'|'+r.full_name)||[];
  if(!list.length)return '';
  return '<p class="owner-completed-reference">이 지역의 출발 또는 도착으로 확인된 완료 기록 '+list.length+'건은 <a href="#owner-completed-reviews-20261129">이 페이지 실제 완료 운행사례</a>와 <a href="'+esc(query(kind,r.full_name))+'">지역별 완료 기록 전체</a>에서 확인할 수 있습니다. 당시 기록요금은 현재 확정 견적이 아닙니다.</p>';
 }
 function requests(r=null,kind=''){
  if(r&&(!['시도','시','군','구'].includes(r.level)||!owners[routeFor(r,kind)]))return '';
  const within=n=>n&&(!r||n===r.full_name||n.startsWith(r.full_name+' '));
  const list=dec17Requests.filter(x=>(!kind||x.service===kind)&&(!r||within(x.departure)||within(x.destination)));
  if(!list.length)return '';
  const states={inquiry:'문의',reserved:'예약',dispatched:'배차'};
  const count=list.reduce((n,x)=>n+x.count,0);
  const item=x=>{
   const title=x.departure+' → '+(x.destination||'도착지 미확인')+' '+label(x.service);
   const quoteUrl='/fare/?'+new URLSearchParams({service:x.service,from:x.departure,...(x.destination?{to:x.destination}:{})});
   return '<li><strong>'+esc(title)+'</strong> · '+states[x.status]+' 기록 '+x.count+'건 · 기록금액 '+esc(x.fare)+(x.conditions?' · 통행료 포함 표기':'')+' · <a href="'+esc(quoteUrl)+'">현재 예상요금 조회</a></li>';
  };
  return '<section id="owner-request-examples-20261217"><h2>'+esc((r?r.full_name+' ':'')+(kind?label(kind)+' ':'')+'지역별 문의·예약·배차 사례')+'</h2><p>최근 제공된 접수 자료 중 완료되지 않은 '+count+'건입니다. 운행완료 후기나 현재 확정요금이 아닙니다. 개인정보 보호를 위해 예정일과 세부 주소는 표시하지 않으며 같은 지역·금액·상태의 기록은 묶어 표시합니다.</p><ul>'+list.slice(0,r?5:14).map(item).join('')+'</ul><p>'+ (r?'<a href="/reviews/ride-record-stories/#owner-request-examples-20261217">다른 지역 문의·예약 사례</a> · ':'')+'<a href="tel:18114294">예약 상담 1811-4294</a></p></section>';
 }
 function regional(r,kind){
  if(!r||!['daeri','taksong'].includes(kind)||!owners[routeFor(r,kind)])return '';
  const list=index.get(kind+'|'+r.full_name)||[];
  if(!list.length)return '';
  return '<section id="owner-completed-reviews-20261129"><h2>'+esc(r.full_name+' '+label(kind)+' 실제 완료 운행사례')+'</h2><p>'+esc(dateNotice)+'의 종료 기록에서 이 행정구역이 출발 또는 도착으로 확인된 '+list.length+'건입니다. 날짜는 접수 기록일이며 거리와 금액은 원본 기록값입니다.'+esc(yearNotice)+'</p><ul>'+list.slice(0,5).map(item).join('')+'</ul>'+relatedRegions(r,kind,list)+'<p><a href="'+esc(query(kind,r.full_name))+'">이 지역 완료 기록 '+list.length+'건 보기</a> · <a href="tel:18114294">예약 상담</a></p></section>';
 }
 // A distance filter selects examples only. It is not a tariff boundary.
 function serviceExamples(html,route){
  const freight=route==='/taksong/types/';
  const corporate=route==='/service/corporate/';
  const kind=route==='/service/long-distance-daeri/'||corporate?'daeri':
   route==='/service/long-distance-taksong/'||freight?'taksong':'';
  if(!kind||html.includes('id="service-completed-examples"'))return html;
  const selected=rows.filter(x=>x.service===kind&&Number.isFinite(x.distance)&&
   (corporate?x.paymentType==='법인카드':freight?(validVehicleType(x.vehicleType)||x.vehicleType==='1톤 사다리차'):x.distance>=100)).slice(0,freight?4:3);
  if(!selected.length)return html;
  const title=corporate?'법인카드 표기가 확인된 대리운전 완료 기록':freight?'톤수가 확인된 화물차 탁송 기록':'기록거리 100km 이상 '+label(kind)+' 사례';
  const block='<section id="service-completed-examples"><h2>'+title+'</h2><p>접수일 기준 운행완료 기록입니다. 기록거리는 실측 주행거리와 다를 수 있으며 당시 요금은 현재 견적이 아닙니다.</p><ul>'+selected.map(item).join('')+'</ul><a href="'+esc(query(kind))+'">다른 완료 구간과 당시 요금 보기</a></section>';
  return html.replace(/<\/main>|<\/body>/i,end=>block+end);
 }
 function national(kind=''){
  const list=rows.filter(x=>!kind||x.service===kind);
  return '<section id="owner-completed-'+(kind||'all')+'-20261129"><h2>'+esc((kind?label(kind):'자동차탁송·대리운전')+' 실제 완료 운행 기록 '+list.length+'건')+'</h2><p>'+esc(dateNotice)+' 중 완료·개인정보 제거·중복 검토를 마친 구간입니다. 기존 공개 후기는 같은 주소로 연결합니다.'+esc(yearNotice)+'</p><ul>'+list.slice(0,kind?4:8).map(item).join('')+'</ul><p><a href="'+esc(query(kind))+'">전체 '+list.length+'건 지역·요금별 기록 보기</a></p></section>';
 }
 function list(params){
  const kind=['daeri','taksong'].includes(params.get('kind'))?params.get('kind'):'';
  const requested=params.get('region')||'';
  if(requested&&!regions.has(requested))return null;
  const list=requested?(kind?index.get(kind+'|'+requested)||[]:[...(index.get('daeri|'+requested)||[]),...(index.get('taksong|'+requested)||[])].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))):rows.filter(x=>!kind||x.service===kind);
  const pages=Math.max(1,Math.ceil(list.length/40)),page=Math.max(1,Math.min(pages,Math.floor(Number(params.get('page'))||1)));
  const title=(requested?requested+' ':'')+(kind?label(kind):'자동차탁송·대리운전')+' 실제 완료 운행사례 '+list.length+'건';
  const nav=['','taksong','daeri'].map(k=>'<a href="'+esc(query(k,requested))+'">'+(k?label(k):'전체')+'</a>').join(' · ');
  const prev=page>1?'<a href="'+esc(query(kind,requested,page-1))+'">이전</a>':'';
  const next=page<pages?'<a href="'+esc(query(kind,requested,page+1))+'">다음</a>':'';
  return {title,body:'<section id="owner-completed-record-list"><h1>'+esc(title)+'</h1><p>종료 상태의 접수 기록일·행정구역·당시 요금·기록거리만 표시합니다. 현재 요금은 별도 상담입니다. 통행료는 포함 표기가 있는 경우만 표시합니다.'+esc(yearNotice)+'</p><nav>'+nav+' · <a href="/reviews/">전체 후기 홈</a></nav><ol>'+list.slice((page-1)*40,page*40).map(item).join('')+'</ol><p>'+prev+' '+page+' / '+pages+' '+next+'</p></section>'};
 }
 function detail(id){
  const x=byId.get(id);if(!x)return null;
  const canonical=pub.get(id);if(canonical)return {redirect:canonical};
  const service=label(x.service),title=reviewTitle(x)+' 완료 기록';
  const paths=new Map();
  for(const endpoint of [x.departure,x.destination]){
   for(const name of ancestors(endpoint)){const p=routeFor(regions.get(name),x.service);if(owners[p]){paths.set(p,name);break;}}
  }
  const related=[...paths].map(([p,name])=>'<a href="'+esc(p)+'">'+esc(name+' '+service)+'</a>').join(' · ');
  const distance=x.distance!==null?'<dt>기록거리</dt><dd>'+esc(x.distance)+'km</dd>':'';
  const toll=x.toll?'<dt>통행료</dt><dd>포함 표기</dd>':'';
  const vehicle=x.vehicleType?'<dt>차종</dt><dd>'+esc(x.vehicleType)+'</dd>':'';
  const payment=x.paymentType?'<dt>결제 방식</dt><dd>'+esc(x.paymentType)+' 표기</dd>':'';
  const more='<a href="/service/long-distance-'+x.service+'/">장거리 '+service+' 예약 조건</a>'+(x.vehicleType?' · <a href="/taksong/types/">화물차 탁송 안내</a>':'');
  const body='<article id="owner-completed-record"><h1>'+esc(title)+'</h1><p>'+esc(x.date)+' 접수 기록에서 '+esc(service)+' 운행완료로 확인된 사례입니다. 고객·기사 개인정보 및 상세주소는 공개하지 않습니다.'+esc(x.date.startsWith('2026-12-')?yearNotice:'')+'</p><dl><dt>접수 기록일</dt><dd>'+esc(x.date)+'</dd><dt>출발지</dt><dd>'+esc(x.departure)+'</dd><dt>도착지</dt><dd>'+esc(x.destination)+'</dd><dt>당시 기록요금</dt><dd>'+esc(x.fare)+'</dd>'+distance+toll+vehicle+payment+'</dl><h2>같은 구간 이용 안내</h2><p>'+(x.service==='taksong'?'차량 인수 장소, 차종·운행 가능 상태와 인계 시간을 확인해 예약합니다.':'탑승 위치, 도착지, 희망 시각 및 경유 여부를 확인해 예약합니다.')+' 원본에 없는 배차 시각·차종·운행 과정은 작성하지 않습니다. 당시 기록값은 현재 확정 요금이나 실측 주행거리와 동일하다고 보장하지 않습니다.</p><p><a href="'+esc(quote(x))+'">현재 예상요금 조회</a> · <a href="tel:18114294">예약 상담 1811-4294</a></p><p>'+related+'</p><p>'+more+'</p><p><a href="'+esc(query(x.service))+'">같은 서비스 완료 운행기록 전체 보기</a></p></article>';
  return {title,desc:'개인정보를 제외한 '+service+' 완료 기록 · '+x.date+' · 당시 '+x.fare,body};
 }
 function publishedFacts(id){
  const x=byId.get(id);if(!x||!pub.has(id))return '';
  const links=new Map();
  for(const endpoint of [x.departure,x.destination])for(const name of ancestors(endpoint)){
   const p=routeFor(regions.get(name),x.service);if(owners[p]){links.set(p,name);break;}
  }
  return '<section id="owner-published-facts-20261129"><h2>추가 확인된 실제 완료 기록</h2><p>접수 기록일 '+facts(x)+'. 원본 기록값이며 실제 완료 시각·실측 거리·현재 확정요금을 뜻하지 않습니다.</p><p>'+[...links].map(([p,n])=>'<a href="'+esc(p)+'">'+esc(n+' '+label(x.service))+'</a>').join(' · ')+' · <a href="'+esc(quote(x))+'">현재 예상요금 조회</a> · <a href="'+esc(query(x.service))+'">같은 서비스의 완료 기록 전체 보기</a></p></section>';
 }
 function routeEvidence(origin,destination){
  const cities={'서울역':'서울특별시','인천시청':'인천광역시','대전역':'대전광역시','대구역':'대구광역시','부산역':'부산광역시'};
  const city=cities[destination];
  if(!city||!regions.has(origin))return [];
  const within=(full,parent)=>full===parent||full.startsWith(parent+' ');
  return rows.filter(x=>within(x.departure,origin)&&within(x.destination,city)).slice(0,8).map(x=>({url:path(x),date:x.date,from:x.departure,to:x.destination,service:x.service,fare:x.fare,distance:x.distance,toll:x.toll}));
 }
 return {requests,serviceExamples,routeEvidence,regional,reference,cardContext,national,list,detail,publishedFacts,searchMeta,rows:rows.length,alreadyPublished:rows.filter(x=>pub.has(x.id)).length};
}
module.exports={create,classifySourceMarkers};
