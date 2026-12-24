/* Five events, ten pairwise comparisons. ISO dates are unique card IDs. */
const BeforeTheBell=(()=>{
 const size=5,max=size*(size-1)/2;
 function validate(bank){
  if(!Array.isArray(bank)||bank.length<size)throw Error('Not enough timeline events');
  const dates=new Set(),titles=new Set();
  for(const q of bank){
   if(!q||!/^\d{4}-\d\d-\d\d$/.test(q.date)||!Number.isFinite(Date.parse(q.date))||
      new Date(q.date).toISOString().slice(0,10)!==q.date||!q.title?.trim()||!q.brand?.trim()||
      !/^https:\/\/[^/]+\//.test(q.source)||dates.has(q.date)||titles.has(q.title))
    throw Error('Invalid or duplicate timeline event '+q?.date);
   dates.add(q.date);titles.add(q.title);
  }
  return bank;
 }
 function shuffle(items,rng){
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){
   const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];
  }
  return a;
 }
 function deal(bank,history=[],rng=Math.random){
  const dates=new Set(validate(bank).map(q=>q.date));
  let seen=new Set(Array.isArray(history)?history.filter(d=>dates.has(d)):[]);
  const cards=shuffle(bank.filter(q=>!seen.has(q.date)),rng).slice(0,size);
  if(cards.length<size){
   const recent=new Set([...seen].slice(Math.max(0,seen.size-Math.min(size,bank.length-size))));
   const pool=bank.filter(q=>seen.has(q.date)&&!recent.has(q.date));
   seen=new Set();
   for(const q of shuffle(pool,rng).slice(0,size-cards.length)){cards.push(q);seen.add(q.date);}
  }else for(const q of cards)seen.add(q.date);
  const order=shuffle(cards,rng);
  if(score(order)===max)order.push(order.shift());
  return {order,history:[...seen]};
 }
 function move(order,from,to){
  if(![from,to].every(i=>Number.isInteger(i)&&i>=0&&i<order.length)||from===to)return order;
  const copy=order.slice();copy.splice(to,0,copy.splice(from,1)[0]);return copy;
 }
 function score(order){
  let points=0;
  for(let i=0;i<order.length;i++)for(let j=i+1;j<order.length;j++)if(order[i].date<order[j].date)points++;
  return points;
 }
 function finish(order){
  if(order.length!==size)throw Error('Incomplete timeline');
  const timeline=validate(order).slice().sort((a,b)=>a.date.localeCompare(b.date));
  return {points:score(order),timeline:timeline.map(q=>({...q,picked:order.indexOf(q)+1}))};
 }
 function share(result){
  if(!result)return null;
  return 'RingLink · Before the Bell\n'+result.points+'/'+max+' pairs in order\n'+result.timeline.filter((q,i)=>q.picked===i+1).length+'/'+size+' exact placements';
 }
 return {size,max,validate,deal,move,score,finish,share};
})();
if(typeof module!=='undefined')module.exports=BeforeTheBell;
