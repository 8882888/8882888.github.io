'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../service/heavy-truck-taksong/index.html'),'utf8');
const script=fs.readFileSync(path.join(__dirname,'../assets/truck-quote-preparation.js'),'utf8');
test('quote preparation uses local inputs and phone, not fake automatic pricing or booking',()=>{
 const section=html.match(/<section id="truck-quote-preparation"[\s\S]*?<\/section>/)?.[0];assert.ok(section);
 for(const id of ['from','to','vehicle','purpose','time','payment','prepare','copy','summary','feedback'])assert.ok(section.includes('id="truck-quote-'+id+'"'),id);
 assert.ok(section.includes('예약이 자동 접수되지 않습니다'));assert.ok(section.includes('tel:18114294'));assert.ok(html.includes('src="/assets/truck-quote-preparation.js"'));
 assert.doesNotMatch(script,/fetch\(|localStorage|sessionStorage|XMLHttpRequest|innerHTML/);
});
test('required values, safe text summary, copy and changing inputs',async()=>{
 const nodes={};let copied='';
 for(const id of ['from','to','vehicle','purpose','time','payment','prepare','copy','summary','feedback'])nodes[id]={value:'',textContent:'',disabled:true,callbacks:{},addEventListener(k,fn){this.callbacks[k]=fn},focus(){},select(){}};
 vm.runInNewContext(script,{document:{getElementById:id=>nodes[id.replace('truck-quote-','')]},navigator:{clipboard:{writeText:async v=>{copied=v}}}});
 nodes.prepare.callbacks.click();assert.match(nodes.feedback.textContent,/입력/);assert.equal(nodes.copy.disabled,true);
 nodes.from.value='군포';nodes.to.value='부산';nodes.vehicle.value='5톤 윙바디 <예시>';nodes.payment.value='전자세금계산서 발행 요청';
 nodes.prepare.callbacks.click();assert.match(nodes.summary.value,/5톤 윙바디 <예시>/);assert.match(nodes.feedback.textContent,/아직 접수되지/);assert.equal(nodes.copy.disabled,false);
 await nodes.copy.callbacks.click();assert.equal(copied,nodes.summary.value);nodes.from.callbacks.input();assert.equal(nodes.summary.value,'');assert.equal(nodes.copy.disabled,true);
});
