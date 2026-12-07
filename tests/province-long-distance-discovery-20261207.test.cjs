'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'server.js'),'utf8');
const start=source.indexOf('const overnightProvinceNames='),end=source.indexOf('let homepageGzip;',start);
assert.ok(start>=0&&end>start);
const {overnightDiscovery,names}=vm.runInNewContext(source.slice(start,end)+';({overnightDiscovery,names:overnightProvinceNames})',{esc:String});
const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
const html='<html><body><main><h1>Service</h1></main></body></html>';
test('34 existing province canonicals link to their corresponding long distance service',()=>{
 assert.equal(Object.keys(names).length,17);
 for(const [slug,name] of Object.entries(names))for(const kind of ['daeri','taksong']){
  const route='/'+kind+'/'+slug+'/',target='/service/long-distance-'+kind+'/';
  assert.equal(owners[route],'/sitemap-priority.xml');
  assert.equal(owners[target],'/sitemap-priority.xml');
  const out=overnightDiscovery(html,route);
  assert.ok(out.includes('href="'+target+'"'),route);
  assert.ok(out.includes(name+' 새벽·심야 장거리 이동 예약'),route);
  assert.equal(overnightDiscovery(out,route),out,'idempotence '+route);
  assert.ok(out.includes('href="/special/24-hour-service/"'),route);
 }
});
test('homepage includes both existing service destinations; locality and other pages unchanged',()=>{
 const home=overnightDiscovery(html,'/');
 for(const kind of ['daeri','taksong'])assert.ok(home.includes('href="/service/long-distance-'+kind+'/"'));
 for(const route of ['/fare/','/daeri/','/taksong/','/taksong/jeju/jeju-si/','/service/long-distance-taksong/'])assert.equal(overnightDiscovery(html,route),html,route);
});
