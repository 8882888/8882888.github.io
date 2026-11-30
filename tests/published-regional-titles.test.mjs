import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { regionsFromLegal } from '../scripts/dynamic-url-inventory.mjs';

test('Published titles and canonical addresses in initial regional HTML', {timeout:480000}, async()=>{
 const base='http://127.0.0.1:39877';
 const server=spawn(process.execPath,['server.js'],{
  env:{...process.env,PORT:'39877',PUBLIC_HOST:'jeongukdaeri.kr'},stdio:'ignore'
 });
 try{
  let ready=false;
  for(let i=0;i<120;i++){
   if(server.exitCode!==null)throw Error('Regional test server exited');
   try{if((await fetch(base+'/health')).ok){ready=true;break;}}catch{}
   await delay(250);
  }
  assert.ok(ready);
  const regions=new Map(regionsFromLegal().map(r=>[r.full_name,r.path]));
  const files=fs.readdirSync('data').filter(f=>/^naver-regional-focus-.*\.json$/.test(f)&&!f.includes('candidates'));
  const counts={checked:0,matching:0,daeri:0,taksong:0,otherTitles:0};
  const examples=[];
  for(const file of files){
   const {priority}=JSON.parse(fs.readFileSync('data/'+file,'utf8'));
   for(const row of priority.filter(x=>x.bookingBody)){
    const path='/'+row.kind+'/'+regions.get(row.region)+'/';
    const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(15000)});
    assert.equal(response.status,200,path);
    const html=await response.text(),head=html.split('</head>')[0];
    assert.ok(head.includes('rel="canonical" href="https://jeongukdaeri.kr'+path+'"'),path);
    const title=row.bookingBody.topic.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    assert.ok(html.includes('<h2>'+title+'</h2>'),path);
    counts.checked++;
    if(head.includes('<title>'+title+' | ')){
     counts.matching++;counts[row.kind]++;
     if(examples.length<5)examples.push({path,title:row.bookingBody.topic});
    }else counts.otherTitles++;
   }
  }
  console.log('REGIONAL_PUBLISHED_TITLE_HTTP',JSON.stringify({counts,examples}));
  assert.ok(counts.checked>=1626);
  assert.ok(counts.daeri>0&&counts.taksong>0);
 }finally{server.kill();}
});