'use strict';
// Read-only historical dispatch marker audit. No raw records, identifiers,
// addresses, fare strings or free-text notes are emitted or written.
const fs=require('node:fs');
const path=require('node:path');
function markers(record){
 const dep=String(record?.departure??''),dest=String(record?.destination??'');
 const mixed=/탁송\s*\+\s*대리|대리\s*\+\s*탁송/.test(dep);
 const legacy=/(?:^|\/)\s*탁(?:\/|송|$)/.test(dep)||/톨포/.test(dest);
 const ton=dep.match(/^\s*(?:탁(?:송)?\s*[/\- ]\s*)?(\d{1,2}(?:\.\d+)?)\s*(?:톤|[tT](?=\s|\/|$))/);
 const tonnes=ton&&Number(ton[1])>0&&Number(ton[1])<=25?Number(ton[1]):null;
 const toll=/(?:톨포|톨비)\s*$/.test(dest);
 return {mixed,legacy,tonnes,toll,additionalCandidate:!mixed&&!legacy&&(tonnes!==null||toll)};
}
function summarize(rows){
 if(!Array.isArray(rows))throw Error('Expected array of historical records');
 const result={scope:'aggregate marker audit only; no reclassification, completed-status or publication permission inferred',total:rows.length,existingTaksong:0,mixed:0,tonPrefix:0,tollSuffix:0,additionalCandidates:0,phoneLikeInAddressFields:0,rrnLikeInAddressFields:0,tonCounts:{}};
 for(const row of rows){
  const x=markers(row);
  if(x.mixed)result.mixed++;else if(x.legacy)result.existingTaksong++;
  if(x.tonnes!==null){result.tonPrefix++;result.tonCounts[x.tonnes]=(result.tonCounts[x.tonnes]||0)+1;}
  if(x.toll)result.tollSuffix++;
  if(x.additionalCandidate)result.additionalCandidates++;
  const v=String(row?.departure??'')+' '+String(row?.destination??'');
  if(/01[016789][ -]?\d{3,4}[ -]?\d{4}/.test(v))result.phoneLikeInAddressFields++;
  if(/\d{6}[- ]?[1-8]\d{6}/.test(v))result.rrnLikeInAddressFields++;
 }
 return result;
}
module.exports={markers,summarize};
if(require.main===module){
 const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/ride-history.json'),'utf8'));
 process.stdout.write(JSON.stringify(summarize(rows),null,2)+'\n');
}
