/* Exact build-time rankings on the validated opposing-side graph. */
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
 const largest=components[0]||[],distance=new Int32Array(n),stamps=new Int32Array(n),sums=new Map();
 let diameter=null,epoch=0;
 for(const source of largest){
  epoch++;let tail=1,sum=0;queue[0]=source;distance[source]=0;stamps[source]=epoch;
  for(let head=0;head<tail;head++){
   const u=queue[head],d=distance[u]+1,neighbors=adj[u];
   for(let j=0;j<neighbors.length;j++){
    const v=neighbors[j];if(stamps[v]===epoch)continue;
    stamps[v]=epoch;distance[v]=d;sum+=d;queue[tail++]=v;
    const a=Math.min(source,v),b=Math.max(source,v);
    if(!diameter||d>diameter.distance||(d===diameter.distance&&(a<diameter.a||(a===diameter.a&&b<diameter.b))))diameter={a,b,distance:d};
   }
  }
  if(tail!==largest.length)throw Error('Ranking component traversal mismatch');
  sums.set(source,sum);
 }
 function rank(rows,value,descending){
  rows.sort((a,b)=>(descending?value(b)-value(a):value(a)-value(b))||a.name.localeCompare(b.name));
  let previous=null,rank=0;
  return rows.map((row,i)=>{const v=value(row);if(i===0||v!==previous)rank=i+1;previous=v;return {...row,rank};});
 }
 const direct=rank(roster.map((name,i)=>({name,opponents:adj[i].length})),r=>r.opponents,true);
 const central=rank(largest.filter(()=>largest.length>1).map(i=>({name:roster[i],distanceSum:sums.get(i)})),r=>r.distanceSum,false);
 return {version:1,rosterSize:n,edgeCount:graph.edgeCount,componentCount:components.length,largestSize:largest.length,direct,central,diameter:diameter?{pair:[roster[diameter.a],roster[diameter.b]],distance:diameter.distance}:null};
}
module.exports={compute};
