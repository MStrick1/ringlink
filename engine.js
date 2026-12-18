const RingLink = (()=>{
 const excluded = /battle[\s_-]*royal(?:e)?|royal[\s-]*rumble|casino[\s-]*gauntlet|gauntlet|aztec[\s-]*warfare|reverse[\s-]*battle|rumble|royal[\s-]*rampage/i;
 const normalize = s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const searchName = s=>normalize(s.replace(/\s*\[Ringside \d+\]$/i,''));
 function build(data){
  const adj=new Map(), names=new Map(), aliases=new Map(); let valid=0, skipped=0;
  function register(n){if(!adj.has(n)){adj.set(n,new Map());const k=normalize(n);if(!names.has(k))names.set(k,new Set());names.get(k).add(n);}}
  for(const m of data.matches){
   if(!m || typeof m.kind!=='string'||!m.kind.trim()||excluded.test(m.kind)||!Array.isArray(m.sides)||m.sides.length<2||!m.sides.every(s=>Array.isArray(s)&&s.length&&s.every(n=>typeof n==='string'&&n.trim()))||new Set(m.sides.flat()).size!==m.sides.flat().length||!m.event||!m.date||!m.promotion||typeof m.url!=='string'||!/^https?:\/\//i.test(m.url)){skipped++;continue;}
   valid++;m.sides.flat().forEach(register);
   for(let i=0;i<m.sides.length;i++)for(let j=i+1;j<m.sides.length;j++)for(const a of m.sides[i])for(const b of m.sides[j]){
    for(const [x,y] of [[a,b],[b,a]]){const neighbors=adj.get(x);if(!neighbors.has(y))neighbors.set(y,[]);neighbors.get(y).push(m);}
   }
  }
  for(const [n,as] of Object.entries(data.aliases||{})){if(!adj.has(n)||!Array.isArray(as))continue;for(const a of as){if(typeof a!=='string')continue;const k=normalize(a);if(!names.has(k))names.set(k,new Set());names.get(k).add(n);if(!aliases.has(n))aliases.set(n,[]);aliases.get(n).push(a);}}
  const roster=[...adj.keys()].sort((a,b)=>a.localeCompare(b));
  const resolve=s=>{if(adj.has(s))return s;const set=names.get(normalize(s));return set?.size===1?[...set][0]:null;};
  const searchEntries=roster.map(n=>({n,keys:[...new Set([n,...(aliases.get(n)||[])].map(searchName).filter(Boolean))]}));
  function search(q,limit=12){
   const term=searchName(q);if(!term)return [];
   return searchEntries.map(({n,keys})=>({n,rank:keys.some(k=>k===term)?0:keys.some(k=>k.startsWith(term))?1:keys.some(k=>k.includes(term))?2:3})).filter(x=>x.rank<3).sort((a,b)=>a.rank-b.rank||a.n.localeCompare(b.n)).slice(0,limit).map(x=>x.n);
  }
  const edges=(a,b)=>adj.get(a)?.get(b)||[];
  // Read-only profile views reuse the same validated opposing-side graph.
  function profile(input){
   if(typeof input!=='string')return null;
   const name=resolve(input);if(!name)return null;
   const neighbors=adj.get(name),matches=new Set();
   for(const records of neighbors.values())for(const m of records)matches.add(m);
   let firstYear=null,lastYear=null;
   for(const m of matches){
    const year=String(m.date).match(/^(\d{4})(?:$|[-/.])/);
    if(!year)continue;
    const y=Number(year[1]);if(y<1800||y>9999)continue;
    firstYear=firstYear===null?y:Math.min(firstYear,y);
    lastYear=lastYear===null?y:Math.max(lastYear,y);
   }
   return {name,aliases:[...new Set(aliases.get(name)||[])].filter(a=>a!==name).sort((a,b)=>a.localeCompare(b)),opponentCount:neighbors.size,recordCount:matches.size,firstYear,lastYear};
  }
  function opponents(input,query=''){
   if(typeof input!=='string')return [];
   const name=resolve(input);if(!name)return [];
   const term=searchName(String(query||''));
   return [...adj.get(name)].filter(([n])=>!term||[n,...(aliases.get(n)||[])].some(a=>searchName(a).includes(term)))
    .map(([name,records])=>({name,recordCount:records.length})).sort((a,b)=>a.name.localeCompare(b.name));
  }
  function path(a,b,blocked=[]){if(!adj.has(a)||!adj.has(b))return null;const avoid=new Set(blocked);avoid.delete(a);if(avoid.has(b))return null;const q=[a],prev=new Map([[a,null]]);for(let i=0;i<q.length;i++){const x=q[i];if(x===b){let chain=[];for(let y=b;y!==null;y=prev.get(y))chain.push(y);return chain.reverse();}for(const y of adj.get(x).keys())if(!prev.has(y)&&!avoid.has(y)){prev.set(y,x);q.push(y);}}return null;}
  function distancesFrom(a,maxDepth=6){
   const distances=new Map();if(!adj.has(a))return distances;
   distances.set(a,0);const q=[a];
   for(let i=0;i<q.length;i++){const x=q[i],d=distances.get(x);if(d>=maxDepth)continue;for(const y of adj.get(x).keys())if(!distances.has(y)){distances.set(y,d+1);q.push(y);}}
   return distances;
  }
  return {roster,resolve,search,edges,profile,opponents,path,distancesFrom,neighbors:n=>[...(adj.get(n)?.keys()||[])],aliases,valid,skipped,edgeCount:[...adj.values()].reduce((s,m)=>s+m.size,0)/2};
 }
 return {build,normalize};
})();
if(typeof module!=='undefined')module.exports=RingLink;
