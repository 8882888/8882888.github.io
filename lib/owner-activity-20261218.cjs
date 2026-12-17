'use strict';
// Separate published activity from completed-only archive and fare statistics.
const label={completed:'운행 완료',inquiry:'상담 문의',reserved:'예약 기록'};
const kindLabel={daeri:'대리운전',taksong:'자동차탁송',unknown:'서비스 구분 미확인'};
const allowed=new Set(['date','status','kind','origin','destination','originRegion','destinationRegion','viaRegion','distanceKm','fareWon','tollIncluded','vehicle','payment','topic','mountain','count','body']);
const identifier='owner-activity-20261218';
function create({batch,regions,routeFor,owners,esc}){
 const rows=batch.records;
 const badText=s=>typeof s==='string'&&(/(?:01[016789][ -]?\d{3,4}[ -]?\d{4}|\d{6}[- ]?\d{7})/.test(s)||/[<>]/.test(s));
 for(const x of rows){
  if(Object.keys(x).some(k=>!allowed.has(k))||!Object.hasOwn(label,x.status)||!Object.hasOwn(kindLabel,x.kind)||
   !/^2026-12-(?:17|18|25|30)$/.test(x.date)||!regions.has(x.originRegion)||!x.origin||
   (x.destinationRegion!==null&&!regions.has(x.destinationRegion))||(x.viaRegion&&!regions.has(x.viaRegion))||
   (x.destination===null)!==(x.destinationRegion===null)||!Number.isSafeInteger(x.count)||x.count<1||
   !(x.distanceKm===null||Number.isFinite(x.distanceKm)&&x.distanceKm>0&&x.distanceKm<=10000)||
   !(x.fareWon===null||Number.isSafeInteger(x.fareWon)&&x.fareWon>0)||
   (x.kind==='unknown'&&(x.status!=='inquiry'||x.destination!==null||x.distanceKm!==null||x.fareWon!==null))||
   (x.status==='completed'&&(!x.destination||!x.fareWon||!x.distanceKm||x.kind==='unknown'||x.date>batch.publishedOn))||
   ![true,null].includes(x.tollIncluded)||(x.tollIncluded&&x.kind!=='taksong')||
   typeof x.mountain!=='boolean'||(x.mountain&&(x.kind!=='taksong'||x.status!=='inquiry'))||
   Object.values(x).some(badText))throw Error('Invalid sanitized activity record');
 }
 const count=(records,status)=>records.filter(x=>!status||x.status===status).reduce((n,x)=>n+x.count,0);
 for(const status of Object.keys(label))if(count(rows,status)!==batch.sourceCounts[status])throw Error('Activity status reconciliation failed');
 if(new Set(rows.map(x=>JSON.stringify([x.date,x.status,x.kind,x.origin,x.destination,x.fareWon,x.distanceKm,x.topic]))).size!==rows.length)throw Error('Duplicate public activity group');
 const general=rows.filter(x=>!x.mountain),mountain=rows.filter(x=>x.mountain);
 const sort=(a,b)=>Object.keys(label).indexOf(a.status)-Object.keys(label).indexOf(b.status)||b.date.localeCompare(a.date);
 const match=(name,region)=>name===region||name?.startsWith(region+' ');
 function regionalUrl(full,kind){
  if(!full||kind==='unknown')return '';
  for(let name=full;name;name=name.split(' ').slice(0,-1).join(' ')){
   const r=regions.get(name),url=r&&routeFor(r,kind);
   if(url&&owners[url])return url;
  }
  return '';
 }
 const regionLink=(name,full,kind)=>{
  const url=regionalUrl(full,kind);
  return url?'<a href="'+esc(url)+'">'+esc(name)+'</a>':esc(name);
 };
 const quote=(x,reverse=false)=>'/fare/?'+new URLSearchParams({service:x.kind,from:reverse?x.destination:x.origin,to:reverse?x.origin:x.destination}).toString();
 function item(x){
  const route=x.origin+(x.destination?' → '+x.destination:' 출발 지역 상담');
  const status=label[x.status],dateLabel=x.status==='completed'?'기록일':x.date>batch.publishedOn?'예정 날짜(기록상)':'기록상 날짜';
  const amount=x.fareWon===null?'요금 미확정':(x.status==='completed'?'당시 기록요금 ':'상담·예약 당시 기록금액 ')+x.fareWon.toLocaleString('ko-KR')+'원'+(x.count>1?' (건당)':'');
  const ton=x.vehicle&&x.vehicle.startsWith('1톤')?'1톤 수동 화물차 탁송':x.topic.replace(/ 문의$/,'');
  const title=x.kind==='unknown'?route+' (서비스 구분 미확인)':route+' '+ton+' '+status;
  const details=[dateLabel+' '+x.date,amount,x.distanceKm===null?'거리 미확인':'기록거리 '+x.distanceKm+'km',x.tollIncluded?'통행료 포함 표기':'',x.vehicle||'',x.payment||'',x.count>1?'동일 조건 '+x.count+'건':''].filter(Boolean).join(' · ');
  const links=x.kind!=='unknown'&&x.destination&&!x.mountain&&!x.viaRegion?'<p>'+regionLink(x.origin,x.originRegion,x.kind)+' → '+regionLink(x.destination,x.destinationRegion,x.kind)+' · <a href="'+esc(quote(x))+'">이 구간 현재 예상요금 문의</a> · <a href="'+esc(quote(x,true))+'">반대 방향 별도 견적</a></p>':'';
  return '<article data-activity-status="'+x.status+'" data-activity-count="'+x.count+'"><h4>'+esc(title)+'</h4><p><strong>'+esc(status)+'</strong> · '+esc(details)+'</p><p>'+esc(x.body)+'</p>'+links+'</article>';
 }
 function section(id,title,records,{limit=Infinity,more=true}={}){
  if(!records.length)return '';
  const groups=[];
  for(const status of Object.keys(label)){
   const subset=records.filter(x=>x.status===status).sort(sort);
   if(subset.length)groups.push('<section class="owner-activity-status"><h3>'+esc(label[status])+' '+count(subset)+'건</h3>'+subset.slice(0,limit).map(item).join('')+'</section>');
  }
  return '<section id="'+id+'"><h2>'+esc(title)+'</h2><p>2026년 12월 18일 정리 · 완료 '+count(records,'completed')+'건, 문의 '+count(records,'inquiry')+'건, 예약 '+count(records,'reserved')+'건. 문의·예약은 완료 운행이나 현재 확정요금이 아닙니다. 도착지·요금 미확인 기록은 확정하지 않습니다.</p>'+groups.join('')+'<p><a href="tel:18114294">전화 예약 상담 1811-4294</a>'+(more?' · <a href="/reviews/#'+identifier+'">운행·상담 후기 전체 보기</a>':'')+'</p></section>';
 }
 function index(){
  return section(identifier,'12월 17~18일 실제 완료·예약·상담 기록',general,{more:false})+
   '<section aria-label="운행·상담 기록 자주 묻는 질문"><h2>운행후기와 상담요금 확인</h2><h3>문의 기록의 요금이 확정 요금인가요?</h3><p>아닙니다. 완료 기록의 당시 요금과 문의·예약 당시 기록금액은 현재 견적과 다를 수 있습니다. 차량 종류, 이용 예정 시각, 출발·도착지 및 통행료 포함 여부를 확인해 주세요.</p><h3>반대 방향도 같은 요금인가요?</h3><p>반대 방향은 별도로 견적을 확인합니다. 역방향 완료 이력이 있다고 의미하지 않습니다.</p><p><a href="/지리산탁송/#'+identifier+'-mountain">지리산 종주 차량회수 상담 '+count(mountain)+'건 별도 보기</a></p></section>';
 }
 function regional(r,kind){
  const url=routeFor(r,kind);
  if(!owners[url]||!['taksong','daeri'].includes(kind))return '';
  const relevant=general.filter(x=>(x.kind===kind||x.kind==='unknown')&&[x.originRegion,x.destinationRegion,x.viaRegion].some(n=>match(n,r.full_name)));
  return section(identifier+'-region',r.full_name+' '+kindLabel[kind]+' 실제 운행·상담 기록',relevant,{limit:3});
 }
 function enhance(html,path){
  if(html.includes('id="'+identifier)||!html.includes('</main>'))return html;
  let records,title,limit=3,id=identifier+'-service';
  if(path==='/지리산탁송/'){records=mountain;title='지리산 성삼재·중산리·화엄사·대원사 탁송 상담 기록';id=identifier+'-mountain';}
  else if(path==='/taksong/'||path==='/daeri/'){const kind=path==='/taksong/'?'taksong':'daeri';records=general.filter(x=>x.kind===kind||x.kind==='unknown');title=kindLabel[kind]+' 최신 실제 운행·예약·상담 기록';}
  else if(path==='/service/long-distance-taksong/'||path==='/service/long-distance-daeri/'){const kind=path.includes('-taksong')?'taksong':'daeri';records=general.filter(x=>x.kind===kind&&x.distanceKm>=100);title='기록거리 100km 이상 '+kindLabel[kind]+' 운행·예약·상담';}
  else if(path==='/service/daily-driver/'){records=general.filter(x=>x.topic.startsWith('일일기사'));title='일일기사 예약 상담 기록';}
  else if(path==='/service/taksong/'||path==='/route-taksong/centers/'){records=general.filter(x=>x.topic.includes('서비스센터'));title='서비스센터 실제 차량탁송 기록';}
  else if(path==='/business/auction/'){records=general.filter(x=>x.topic.includes('경매장'));title='경매장 실제 차량탁송 기록';}
  else if(path==='/taksong/types/'){records=general.filter(x=>x.vehicle?.startsWith('1톤'));title='1톤 수동 화물차 실제 탁송 기록';}
  else return html;
  let block=section(id,title,records,{limit,more:id!==identifier+'-mountain'});
  // Mountain fare and route-guide H2 structure stays unchanged. The inquiry is a subsection.
  if(id===identifier+'-mountain')block=block.replace(/<(\/?)(h)([234])>/g,(_,slash,h,n)=>'<'+slash+h+(Number(n)+1)+'>');
  return html.replace('</main>',()=>block+'</main>');
 }
 return {index,regional,enhance,counts:{total:count(rows),general:count(general),mountain:count(mountain)}};
}
module.exports={create};
