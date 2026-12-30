'use strict';
const {identifier}=require('./published-case-feed');
const batch=require('../data/owner-completed-rides-20261230.json');
const ids=["068690fd09ae1212","502620d31f5e2f4c","e9d84a0fd81919d1","438fe6f52405bca7"];
const records=ids.map(id=>{const x=batch.records.find(r=>identifier(r)===id&&r.verified===true&&r.status==='completed');if(!x)throw Error('Missing verified ride intent source');return x;});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const quote=x=>'/fare/?'+new URLSearchParams({service:x.service,from:x.departure,to:x.destination}).toString();
const anchors=['강화도대리운전 요금 사례','분당 야탑동대리운전 비용 사례','청주·군산 1톤탁송 비용 사례','서울·부산 장거리탁송 비용 사례'];
function enhance(html,path){
 if(path!=='/fare/'||html.includes('id="verified-fare-intents-20261231"')||!html.includes('</main>'))return html;
 const list=records.map((x,i)=>'<li><strong><a href="/reviews/'+identifier(x)+'/">'+esc(anchors[i])+'</a></strong> — '+esc(x.departure)+' → '+esc(x.destination)+' · '+esc(x.date)+' 접수 · 당시 '+esc(x.fare)+' · 기록거리 '+esc(x.recordedDistanceKm)+'km'+(x.conditions?.includes('통행료 포함')?' · 통행료 포함 표기':'')+' · <a href="'+esc(quote(x))+'">이 구간 현재 예상요금 조회</a></li>').join('');
 const section='<section id="verified-fare-intents-20261231"><h2>지역별 대리비·자동차 탁송비용 실제 기록 비교</h2><p>최근 완료 자료에서 확인한 구간별 기록입니다. 현재 확정요금은 희망 시간, 출발·도착 위치, 차량 및 인수·인계 조건에 따라 달라집니다.</p><ul>'+list+'</ul><p><a href="/daeri/">전국 지역별 대리운전 안내</a> · <a href="/taksong/">전국 지역별 자동차탁송 안내</a> · 대리운전·탁송 전화번호 <a href="tel:18114294">1811-4294</a></p></section>';
 return html.replace('</main>',section+'</main>');
}
module.exports={enhance};
