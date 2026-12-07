/* Local-only records. Existing daily saves remain the source of truth. */
const PlayerRecords=(()=>{
 const DAILY='ringlink-daily-v1-',RANDOM='ringlink-random-result-v1-',DAY=86400000;
 const outcomes=['playing','solved','failed','revealed'];
 function shift(day,delta){return new Date(Date.parse(day+'T00:00:00Z')+delta*DAY).toISOString().slice(0,10);}
 function validDay(day){return typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&shift(day,0)===day;}
 function summary(s){
  if(!s||!outcomes.includes(s.outcome)||!Number.isSafeInteger(s.hints)||s.hints<0)return null;
  const moves=s.moves??(Array.isArray(s.chain)&&s.chain.length>=1&&s.chain.every(n=>typeof n==='string'&&n.trim())&&new Set(s.chain).size===s.chain.length?s.chain.length-1:null);
  if(!Number.isInteger(moves)||moves<0||moves>6||(s.outcome==='solved'&&moves===0)||(s.outcome==='failed'&&moves!==6)||(s.outcome==='playing'&&moves===6)||(s.outcome==='revealed'&&moves===6))return null;
  const best=Number.isInteger(s.best)&&s.best>=1&&s.best<=6?s.best:null;
  return {outcome:s.outcome,moves,hints:s.hints,best};
 }
 function read(storage,today,epoch){
  const daily=new Map(),random=[];
  if(!storage)return {daily,random,available:false};
  try{
   for(let i=0;i<storage.length;i++){
    const key=storage.key(i);if(!key)continue;
    const isDaily=key.startsWith(DAILY),isRandom=key.startsWith(RANDOM);if(!isDaily&&!isRandom)continue;
    let value;try{value=JSON.parse(storage.getItem(key));}catch(e){continue;}
    const record=summary(value);if(!record)continue;
    if(isDaily){const day=key.slice(DAILY.length);if(validDay(day)&&day>=epoch&&day<=today)daily.set(day,record);}
    else if(record.outcome!=='playing')random.push(record);
   }
   return {daily,random,available:true};
  }catch(e){return {daily,random,available:false};}
 }
 function saveRandom(storage,id,s){
  const record=summary(s);if(!storage||!id||!record||record.outcome==='playing')return false;
  try{const key=RANDOM+id;if(storage.getItem(key)===null)storage.setItem(key,JSON.stringify(record));return true;}catch(e){return false;}
 }
 function perfect(r){return r.outcome==='solved'&&r.best!==null&&r.moves===r.best&&r.hints===0;}
 function summarize(records){
  const completed=Array.from(records).filter(r=>r.outcome!=='playing'),wins=completed.filter(r=>r.outcome==='solved'),distribution=[0,0,0,0,0,0];
  for(const r of wins)distribution[r.moves-1]++;
  return {played:completed.length,wins:wins.length,winRate:completed.length?Math.round(wins.length/completed.length*100):null,perfect:wins.filter(perfect).length,average:wins.length?wins.reduce((n,r)=>n+r.moves,0)/wins.length:null,distribution,failed:completed.filter(r=>r.outcome==='failed').length,revealed:completed.filter(r=>r.outcome==='revealed').length};
 }
 function streaks(daily,today){
  const wins=[...daily].filter(([day,r])=>day<=today&&r.outcome==='solved').map(([day])=>day).sort();
  let best=0,run=0,previous=null;
  for(const day of wins){run=previous&&shift(previous,1)===day?run+1:1;best=Math.max(best,run);previous=day;}
  // Today's unfinished or unplayed challenge has not broken yesterday's streak.
  // A finished loss/reveal today breaks it immediately.
  const current=previous===today||(previous===shift(today,-1)&&(!daily.has(today)||daily.get(today).outcome==='playing'))?run:0;
  return {current,best};
 }
 function historyPage(today,epoch,page=0,size=14){
  if(!validDay(today)||!validDay(epoch)||today<epoch||!Number.isInteger(size)||size<1)return {days:[],page:0,pages:0};
  const total=Math.floor((Date.parse(today)-Date.parse(epoch))/DAY)+1,pages=Math.ceil(total/size);
  page=Math.min(pages-1,Math.max(0,Number.isInteger(page)?page:0));
  const days=[];for(let i=page*size;i<Math.min(total,(page+1)*size);i++)days.push(shift(today,-i));
  return {days,page,pages};
 }
 function status(r){
  if(!r)return {label:'Not played',symbol:'○',action:'Play'};
  if(r.outcome==='playing')return r.moves||r.hints?{label:'In progress',symbol:'…',action:'Resume'}:{label:'Not played',symbol:'○',action:'Play'};
  if(r.outcome==='solved')return perfect(r)?{label:'Perfect solve',symbol:'🏆',action:'View'}:{label:'Solved',symbol:'🏁',action:'View'};
  return r.outcome==='failed'?{label:'Not solved',symbol:'❌',action:'View'}:{label:'Solution revealed',symbol:'🏳️',action:'View'};
 }
 return {DAILY,RANDOM,shift,validDay,summary,read,saveRandom,perfect,summarize,streaks,historyPage,status};
})();
if(typeof module!=='undefined')module.exports=PlayerRecords;
