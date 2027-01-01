'use strict';
// Keep the exact historical selection rules while avoiding per-page sorting.
// Source rows are immutable for the running release; only public-place-qualified
// matches belonging to the requested service can appear in the result.
function createRegionalEvidenceLookup({rides,regions,matchingHistoryRegion,maxEntries=4096}){
 if(!Number.isInteger(maxEntries)||maxEntries<1)throw Error('Invalid regional evidence cache limit');
 const byKind=new Map(['daeri','taksong'].map(kind=>[kind,rides.filter(ride=>
  ride.service===kind&&ride.departure&&ride.destination&&
  ride.departure!=='지역 비공개'&&ride.destination!=='지역 비공개'
 ).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))]));
 const cache=new Map();
 function get(region,kind){
  const source=byKind.get(kind);
  if(!source||!region?.full_name)return [];
  const key=kind+'|'+region.full_name;
  if(cache.has(key)){
   const value=cache.get(key);cache.delete(key);cache.set(key,value);return value;
  }
  const matches=[];
  for(const ride of source){
   if(!matchingHistoryRegion(ride,region,regions))continue;
   // Match before deduplication: identical displayed trip summaries can have
   // distinct raw locality evidence. Never promote one to another locality.
   if(matches.some(x=>x.date===ride.date&&x.departure===ride.departure&&x.destination===ride.destination&&x.fare===ride.fare))continue;
   matches.push(ride);
   if(matches.length===6)break;
  }
  cache.set(key,matches);
  if(cache.size>maxEntries)cache.delete(cache.keys().next().value);
  return matches;
 }
 return {get,stats:()=>({entries:cache.size,maxEntries})};
}
module.exports={createRegionalEvidenceLookup};
