/* Exact distance statistics on the validated undirected opponent graph.
 * Brandes betweenness uses floating-point shortest-path fractions. */
function compute(graph){
 const roster=graph.roster,n=roster.length,index=new Map(roster.map((name,i)=>[name,i]));
 const adj=roster.map(name=>Int32Array.from(graph.neighbors(name).map(other=>index.get(other))));
 const seen=new Uint8Array(n),queue=new Int32Array(n),components=[];
 for(let i=0;i<n;i++){
  if(seen[i])continue;let tail=1;queue[0]=i;seen[i]=1;
  for(let head=0;head<tail;head++)for(const v of adj[queue[head]])if(!seen[v]){seen[v]=1;queue[tail++]=v;}
  components.push(Array.from(queue.subarray(0,tail)));
 }
 components.sort((a,b)=>b.length-a.length||a[0]-b[0]);
 const largest=components[0]||[],distance=new Int32Array(n),stamps=new Int32Array(n),sums=new Map(),profiles=new Array(n);
 const sigma=new Float64Array(n),dependency=new Float64Array(n),bridge=new Float64Array(n);
 const distribution=[0,0,0,0,0,0,0]; // 1..6, 7+
 let diameter=null,globalDiameter=null,epoch=0,reachablePairs=0,totalDistance=0;
 const pairRecord=(current,a,b,d)=>!current||d>current.distance||(d===current.distance&&(a<current.a||(a===current.a&&b<current.b)))?{a,b,distance:d}:current;
 for(const component of components){
  const main=component===largest;
  reachablePairs+=component.length*(component.length-1)/2;
  for(const source of component){
   epoch++;let tail=1,sum=0,max=0;const bins=[0,0,0,0,0,0,0];
   queue[0]=source;distance[source]=0;stamps[source]=epoch;sigma[source]=1;dependency[source]=0;
   for(let head=0;head<tail;head++){
    const u=queue[head],d=distance[u]+1,neighbors=adj[u];
    for(let j=0;j<neighbors.length;j++){
     const v=neighbors[j];
     if(stamps[v]!==epoch){
      stamps[v]=epoch;distance[v]=d;sum+=d;max=Math.max(max,d);bins[Math.min(d,7)-1]++;queue[tail++]=v;
      sigma[v]=0;dependency[v]=0;
      if(source<v){
       distribution[Math.min(d,7)-1]++;totalDistance+=d;
       globalDiameter=pairRecord(globalDiameter,source,v,d);
       if(main)diameter=pairRecord(diameter,source,v,d);
      }
     }
     if(main&&distance[v]===d)sigma[v]+=sigma[u];
    }
   }
   if(tail!==component.length)throw Error('Statistics component traversal mismatch');
   if(main){
    for(let head=tail-1;head>=0;head--){
     const w=queue[head],prev=distance[w]-1,neighbors=adj[w];
     const factor=(1+dependency[w])/sigma[w];
     for(let j=0;j<neighbors.length;j++){const v=neighbors[j];if(distance[v]===prev)dependency[v]+=sigma[v]*factor;}
     if(w!==source)bridge[w]+=dependency[w];
    }
    sums.set(source,sum);
   }
   profiles[source]={name:roster[source],componentSize:component.length,distanceSum:sum,maxDistance:max,distribution:bins};
  }
 }
 function rank(rows,value,descending){
  rows.sort((a,b)=>(descending?value(b)-value(a):value(a)-value(b))||a.name.localeCompare(b.name));
  let previous=null,rank=0;
  return rows.map((row,i)=>{const v=value(row);if(i===0||v!==previous)rank=i+1;previous=v;return {...row,rank};});
 }
 const direct=rank(roster.map((name,i)=>({name,opponents:adj[i].length})),r=>r.opponents,true);
 const central=rank(largest.filter(()=>largest.length>1).map(i=>({name:roster[i],distanceSum:sums.get(i),opponents:adj[i].length})),r=>r.distanceSum,false);
 // Count common neighbors per source using one reusable array, not an N² matrix.
 const common=new Int32Array(n),touched=new Int32Array(n);let mutual=null;
 for(let i=0;i<n;i++){
  let count=0;
  for(const middle of adj[i])for(const j of adj[middle])if(j>i){if(!common[j])touched[count++]=j;common[j]++;}
  for(let k=0;k<count;k++){const j=touched[k],value=common[j];common[j]=0;
   if(!mutual||value>mutual.count||(value===mutual.count&&(i<mutual.a||(i===mutual.a&&j<mutual.b))))mutual={a:i,b:j,count:value};
  }
 }
 const totalPairs=n*(n-1)/2,withinSix=distribution.slice(0,6).reduce((a,b)=>a+b,0);
 const pair=p=>p?{pair:[roster[p.a],roster[p.b]],distance:p.distance}:null;
 const bestBridge=largest.length>2?largest.reduce((a,b)=>bridge[b]>bridge[a]||(bridge[b]===bridge[a]&&b<a)?b:a):null;
 const bridgeDenominator=(largest.length-1)*(largest.length-2);
 const maxSum=central.at(-1)?.distanceSum;
 const mostIsolated=central.filter(x=>x.distanceSum===maxSum);
 const directRank=new Map(direct.map(x=>[x.name,x.rank])),centralRank=new Map(central.map(x=>[x.name,x.rank]));
 for(const p of profiles){p.directRank=directRank.get(p.name);p.centralRank=centralRank.get(p.name)??null;}
 return {version:2,rosterSize:n,edgeCount:graph.edgeCount,componentCount:components.length,largestSize:largest.length,
  direct,central,diameter:pair(diameter),profiles,
  network:{totalPairs,reachablePairs,unreachablePairs:totalPairs-reachablePairs,withinSix,totalDistance,distribution,componentSizes:components.map(c=>c.length)},
  records:{globalDiameter:pair(globalDiameter),mostIsolated,
   bridge:bestBridge===null?null:{name:roster[bestBridge],score:bridge[bestBridge]/bridgeDenominator,raw:bridge[bestBridge]/2},
   mutual:mutual?{pair:[roster[mutual.a],roster[mutual.b]],count:mutual.count}:null}};
}
module.exports={compute};
