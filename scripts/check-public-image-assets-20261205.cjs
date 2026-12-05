'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {publicImages,handlePublicImage}=require('../lib/public-image-assets.cjs');
const {observeCrawlerRequest}=require('../lib/crawler-observability');
const root=path.resolve(__dirname,'..');
const headers={'user-agent':'Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)','x-smart24-monitor':'github-health-probe'};
async function inspect(base,url,asset){
 const expected=fs.readFileSync(path.join(root,asset.file));
 for(const method of ['GET','HEAD']){
  const r=await fetch(base+url,{method,headers,redirect:'manual',signal:AbortSignal.timeout(15000)});
  assert.equal(r.status,200,method+' '+url+' status; location='+r.headers.get('location'));
  assert.equal(r.headers.get('location'),null,url+' redirect');
  assert.equal(r.headers.get('content-type')?.split(';')[0].trim(),asset.type,url+' MIME');
  const cache=r.headers.get('cache-control')||'';
  assert.match(cache,/\bpublic\b/i,url+' cache public');
  assert.match(cache,/\bmax-age=[1-9]\d*\b/i,url+' cache age');
  assert.doesNotMatch(cache,/\b(?:no-store|private)\b/i,url+' cache restriction');
  const bytes=Buffer.from(await r.arrayBuffer());
  if(method==='GET')assert.deepEqual(bytes,expected,url+' file bytes');
  else assert.equal(bytes.length,0,url+' HEAD body');
 }
 return {url,status:'PASS',mime:asset.type};
}
async function main(){
 const live=process.argv.includes('--live');
 let server,base='https://jeongukdaeri.kr';
 const simulatedLogs=[];
 if(!live){
  server=http.createServer((req,res)=>{
   observeCrawlerRequest(req,res,msg=>simulatedLogs.push(msg));
   const pathname=new URL(req.url,'http://localhost').pathname;
   if(!handlePublicImage(req,res,pathname,root)){res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
 }
 let failures=0;
 try{
  for(const [url,asset] of publicImages){
   try{console.log(JSON.stringify(await inspect(base,url,asset)));}
   catch(e){failures++;console.error(JSON.stringify({url,status:'FAIL',error:e.message}));}
  }
  if(!live){
   const bad=await fetch(base+'/public-assets/not-approved.svg',{headers,redirect:'manual'});
   assert.equal(bad.status,404);
   assert.equal(simulatedLogs.length,0,'monitor probes must not pollute crawler observations');
   const unverified=await fetch(base+'/public-assets/favicon.ico',{headers:{'user-agent':'Yeti/1.1'}});
   assert.equal(unverified.status,200);await unverified.arrayBuffer();
   assert.equal(simulatedLogs.length,1);
   const record=JSON.parse(simulatedLogs[0].replace(/^SEO_YETI_UA /,''));
   assert.equal(record.path,'/public-assets/favicon.ico');assert.equal(record.status,200);
   assert.equal(record.identity,'unverified-User-Agent');
  }
  console.log(JSON.stringify({scope:live?'representative domain HTTP probes':'local route regression',total:publicImages.size,failures,naver_real_bot_verified:false}));
  if(failures)process.exitCode=1;
 }finally{if(server)server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
