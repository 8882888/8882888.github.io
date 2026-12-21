'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {render:renderCompact}=require('../lib/national-hub-v2.cjs');
const root=path.resolve(__dirname,'..');
const net=require('node:net');
async function availablePort(){const server=net.createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});const port=server.address().port;await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));return port;}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
test('two stable national hubs are rendered once per Node boot, not per request',()=>{
 const s=fs.readFileSync(path.join(root,'server.js'),'utf8');
 assert(s.includes("const cachedNationalServiceHubHtml=new Map(["));
 assert(s.includes("if(process.env.NATIONAL_HUB_LAYOUT_V2==='1'){"));
 assert(s.includes("cachedNationalServiceHubHtml.set(kind,render({legacy:cachedNationalServiceHubHtml.get(kind),kind,cases:publishedCaseEntries,rideFareUrl}))"));
 for(const kind of ['daeri','taksong']){
  assert(s.includes("['"+kind+"',applySeo(serviceHub('"+kind+"'),'/" +kind+"/')]"));
  assert(s.includes("if(pathname==='/" +kind+"/')return respond(res,200,cachedNationalServiceHubHtml.get('"+kind+"'));"));
 }
});
test('local pre-rendered national service pages retain distinct title, canonical, SEO and quote links',async()=>{
 const port=await availablePort(),base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_HOST:'jeongukdaeri.kr'},stdio:['ignore','pipe','pipe']});
 let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{output=(output+chunk.toString()).slice(-12000)});
 try{
  let ok=false;
  for(let i=0;i<100;i++){
   if(child.exitCode!==null)throw Error('server failed to start (exit '+child.exitCode+'): '+output);
   try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(900)})).ok){ok=true;break}}catch{}
   await delay(200);
  }
  assert(ok,'Node service pre-render boot: '+output);
  const homeResponse=await fetch(base+'/',{headers:{'user-agent':'Yeti/1.1','x-smart24-monitor':'github-health-probe'},signal:AbortSignal.timeout(15000)});
  assert.equal(homeResponse.status,200);
  const home=await homeResponse.text();
  assert(home.includes('<h1>전국대리운전 · 전국자동차탁송 '));
  const first=home.indexOf('id="national-daeri-completed-cases"'),second=home.indexOf('id="national-taksong-completed-cases"');
  assert(first>=0&&second>first,'Server-rendered completed designated-driver records precede transport records');
  const firstSection=home.slice(first,home.indexOf('</section>',first));
  assert(firstSection.includes('<time datetime=')&&firstSection.includes('당시 요금'),'Source-derived ride facts and prior fares are visible');
  assert(home.includes('href="/daeri/">전국대리운전 지역별 예약·요금 안내</a>'));
  assert(home.includes('href="https://jeongukdaeri.kr/"'),'Homepage canonical preserved');

  for(const kind of ['taksong','daeri']){
   for(let repeat=0;repeat<2;repeat++){
    const response=await fetch(base+'/'+kind+'/',{headers:{'user-agent':'Yeti/1.1'},signal:AbortSignal.timeout(5000)});
    assert.equal(response.status,200);
    const html=await response.text();
    assert(html.includes('rel="canonical" href="https://jeongukdaeri.kr/'+kind+'/"'));
    assert(html.includes('<meta property="og:site_name" content="전국대리운전">'));
    assert(html.includes('tel:18114294'));
    if(kind==='daeri'){
     assert.ok(html.includes('야간·심야·24시 대리운전은 현재 차량이 있는 출발 시·도를 선택'));
     const owners=JSON.parse(fs.readFileSync(path.join(root,'data/sitemap-url-owners.json'),'utf8'));
     const start=html.indexOf('id="national-service-provinces"'),end=html.indexOf('</section>',start);
     assert.ok(start>=0&&end>start);
     const section=html.slice(start,end);
     for(const province of ['seoul','busan','daegu','incheon','gwangju','daejeon','ulsan','sejong','gyeonggi','gangwon','chungbuk','chungnam','jeonbuk','jeonnam','gyeongbuk','gyeongnam','jeju']){
      const url='/daeri/'+province+'/';assert.ok(owners[url]&&section.includes('href="'+url+'"'),url);
     }
    }
    assert(html.includes('href="/region/')||html.includes('href="/fare/'));
    assert(!/<meta[^>]*name="robots"[^>]*noindex/i.test(html));
   }
  }
 }finally{child.kill()}
});

 test('compact nationwide daeri offers direct night call before the fare form, without changing taksong',()=>{
 const legacy='<html><head><title>test</title></head><body></body></html>';
 const daeri=renderCompact({legacy,kind:'daeri'}),taksong=renderCompact({legacy,kind:'taksong'});
 const call=daeri.indexOf('id="national-daeri-night-call-v2"'),form=daeri.indexOf('id="national-hub-fare-v2"');
 assert.ok(call>=0&&form>call);
 const block=daeri.slice(call,form);
 assert.ok(block.includes('href="tel:18114294"'));
 assert.ok(block.includes('야간·심야·24시 대리운전'));
 assert.ok(block.includes('즉시 배차를 보장하지 않습니다'));
 assert.ok(daeri.includes('min-height:56px'));
 assert.ok(!taksong.includes('id="national-daeri-night-call-v2"'));
 });
