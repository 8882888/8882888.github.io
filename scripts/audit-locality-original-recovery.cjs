'use strict';
// Read-only recovery. No active content or historical snapshot is overwritten.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),dir=path.join(root,'data');
const {reviewTargets}=require('../lib/locality-evidence-guide-20261127.cjs');
// PR #630 base: exact source immediately before the 1,626 bookingBody publication.
const baseline='8a33414224a636f952b42531ceeaaefc9092f6d1';
const files=fs.readdirSync(dir).filter(f=>/^naver-regional-focus-.*\.json$/.test(f)&&!f.includes('candidates'));
const rows=files.flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f))).priority);
const test=fs.readFileSync(path.join(root,'tests/locality-evidence-guide-20261127.test.cjs'),'utf8');
const archiveNames=[...new Set(test.match(/locality-remediation-baseline-[a-z0-9-]+\.json/g))];
const key=x=>x.kind+'|'+x.region;
const archives=archiveNames.flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f))));
const archived=new Map(archives.map(row=>[key(row),row]));
assert.equal(archived.size,archives.length);
const currentTargets=reviewTargets(rows);
// Pending entries already retain the original source in their top-level fields.
// Recover only improved entries that no longer appear in the current backlog.
const missing=rows.filter(x=>x.bookingBody&&!currentTargets.has(key(x))&&!archived.has(key(x)));
const historic=files.flatMap(f=>JSON.parse(execFileSync('git',['show',baseline+':data/'+f],{cwd:root,encoding:'utf8',maxBuffer:4*1024*1024})).priority);
const prior=new Map(historic.map(row=>[key(row),row]));
const recovered=missing.map(x=>prior.get(key(x))).filter(Boolean);
const map=new Map(recovered.map(row=>[key(row),row]));
const oldRows=rows.map(row=>archived.get(key(row))||map.get(key(row))||row);
const oldTargets=reviewTargets(oldRows);
const revised=rows.filter(row=>row.bookingBody);
const absent=revised.filter(row=>!currentTargets.has(key(row))&&!archived.has(key(row))&&!map.has(key(row)));
const notOriginal=recovered.filter(row=>row.bookingBody||!oldTargets.has(key(row))||currentTargets.has(key(row)));
const publishedIssues=reviewTargets(rows.map(row=>row.bookingBody?{...row,...row.bookingBody}:row));
const targetParity=JSON.stringify([...currentTargets.keys()].sort())===JSON.stringify([...oldTargets.keys()].filter(k=>!archived.has(k)&&!map.has(k)).sort());
const report={baseline,currentRows:rows.length,missing:missing.length,recovered:recovered.length,oldTargets:oldTargets.size,currentTargets:currentTargets.size,publishedIssues:publishedIssues.size,notOriginal:notOriginal.length,absent:absent.length,targetParity};
console.log('RECOVERY_AUDIT '+JSON.stringify(report));
assert.equal(rows.length,2900);assert.equal(revised.length,1626);
assert.equal(prior.size,2900);assert.equal(map.size,missing.length);assert.equal(oldTargets.size,1626);assert.equal(absent.length,0);assert.equal(notOriginal.length,0);assert.equal(publishedIssues.size,0);assert.ok(targetParity);
const output=JSON.stringify(recovered);
fs.writeFileSync('/tmp/recovered-locality-originals.json',JSON.stringify({report,recovered},null,2));
const encoded=Buffer.from(output).toString('base64');
// Chunked output enables a reviewer to verify and recover the exact git-derived data.
for(let i=0;i<encoded.length;i+=6000)console.log('RECOVERY_DATA '+(i/6000)+' '+encoded.slice(i,i+6000));
