'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
test('card and overnight explicit query actions pass a same-tab quote marker, not silent page-load requests',()=>{
 for(const p of ['service/card-daeri/index.html','special/24-hour-service/index.html']){
  const h=fs.readFileSync(path.join(root,p),'utf8');
  const form=h.match(/<form action="\/fare\/" method="get"[^>]*>[\s\S]*?<\/form>/)?.[0];assert.ok(form,p);
  assert.ok(form.includes('name="auto" value="1" data-explicit-quote'),p);
  for(const field of ['name="from" required','name="to" required','name="service"','type="submit"'])assert.ok(form.includes(field),p+' '+field);
  assert.ok(h.includes('src="/assets/explicit-quote-submit.js"'),p);
 }
 const fare=fs.readFileSync(path.join(root,'fare/index.html'),'utf8');
 assert.ok(fare.includes('href="/service/heavy-truck-taksong/#truck-quote-preparation"'));
 assert.ok(fare.includes("preset.get('auto')==='1'&&stamp>0"));
 assert.ok(fare.includes("sessionStorage.removeItem('smart24_explicit_quote_submit')"));
});
test('trusted valid submit only; no marker on loading, synthetic events or invalid values',()=>{
 const writes=[];let listener,valid=true;const form={elements:{namedItem:()=>({})},checkValidity:()=>valid,addEventListener:(name,fn)=>{assert.equal(name,'submit');listener=fn}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'assets/explicit-quote-submit.js'),'utf8'),{document:{querySelectorAll:()=>[{form}]},sessionStorage:{setItem:(k,v)=>writes.push([k,v])},Date});
 assert.equal(writes.length,0);listener({isTrusted:false});assert.equal(writes.length,0);valid=false;listener({isTrusted:true});assert.equal(writes.length,0);valid=true;listener({isTrusted:true});assert.equal(writes.length,1);assert.equal(writes[0][0],'smart24_explicit_quote_submit');
});
