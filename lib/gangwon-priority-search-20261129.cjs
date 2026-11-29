'use strict';
// Exact service intent only: never claim a facility is a branch or resolve bare tourism queries.
const P='강원특별자치도';
const aliases=Object.freeze({
 '강원도':P,'강원특별자치도':P,
 '평창':P+' 평창군','평창군':P+' 평창군',
 '영월':P+' 영월군','영월군':P+' 영월군',
 '정선':P+' 정선군','정선군':P+' 정선군',
 '진부':P+' 평창군 진부면','진부면':P+' 평창군 진부면','평창진부':P+' 평창군 진부면','진부역':P+' 평창군 진부면',
 '사북읍':P+' 정선군 사북읍','정선사북':P+' 정선군 사북읍','정선사북읍':P+' 정선군 사북읍','사북역':P+' 정선군 사북읍',
 '강원랜드':P+' 정선군 사북읍','정선강원랜드':P+' 정선군 사북읍','강원랜드카지노':P+' 정선군 사북읍','정선카지노':P+' 정선군 사북읍',
 '고한':P+' 정선군 고한읍','고한읍':P+' 정선군 고한읍','정선고한':P+' 정선군 고한읍','고한역':P+' 정선군 고한읍',
 '대관령면':P+' 평창군 대관령면','평창대관령':P+' 평창군 대관령면','횡계':P+' 평창군 대관령면'
});
function resolve(query,regions,path){
 const q=String(query||'').replace(/\s+/g,'');
 const m=q.match(/^(.+?)(?:장거리|심야|새벽)?(자동차탁송|차량탁송|탁송|대리운전|대리)$/);
 if(!m||!Object.hasOwn(aliases,m[1]))return null;
 const region=regions.get(aliases[m[1]]);
 if(!region)return null;
 const kind=m[2].includes('탁송')?'taksong':'daeri',canonical=path(region,kind);
 return {region,kind,canonical,url:canonical,term:m[2]};
}
module.exports={aliases,resolve};
