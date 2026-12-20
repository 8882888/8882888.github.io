(function(){
 'use strict';
 const fields=[['from','출발지'],['to','도착지'],['vehicle','등록 톤수·차종'],['purpose','이용 목적'],['time','희망 시간'],['payment','결제·증빙']];
 const get=id=>document.getElementById('truck-quote-'+id);
 const prepare=get('prepare'),copy=get('copy'),summary=get('summary'),feedback=get('feedback');
 if(!prepare||!copy||!summary||!feedback||fields.some(([id])=>!get(id)))return;
 function invalidate(){summary.value='';copy.disabled=true;feedback.textContent='';}
 fields.forEach(([id])=>{get(id).addEventListener('input',invalidate);get(id).addEventListener('change',invalidate);});
 prepare.addEventListener('click',()=>{
  const values=fields.map(([id,label])=>({label,value:get(id).value.trim()}));
  if(values.slice(0,3).some(x=>!x.value)){invalidate();feedback.textContent='출발지·도착지·등록 톤수 및 차종을 입력해 주세요.';get(fields[values.slice(0,3).findIndex(x=>!x.value)][0]).focus();return;}
  summary.value=['화물차탁송 견적 전화 상담',...values.map(x=>x.label+': '+(x.value||'상담 시 확인')),'최종 비용과 배차는 상담으로 확인'].join('\n');
  copy.disabled=false;feedback.textContent='상담용 메모를 정리했습니다. 예약은 아직 접수되지 않았습니다.';
 });
 copy.addEventListener('click',async()=>{
  if(!summary.value)return;
  try{if(!navigator.clipboard?.writeText)throw Error('clipboard unavailable');await navigator.clipboard.writeText(summary.value);feedback.textContent='메모를 복사했습니다. 전화 상담 시 확인해 주세요.';}
  catch{summary.focus();summary.select();feedback.textContent='메모를 선택했습니다. 기기의 복사 기능을 사용해 주세요.';}
 });
})();
