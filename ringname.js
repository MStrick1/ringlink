/* RingName: reviewed ring-name quiz, independent of the opponent archive. */
const RingName=(()=>{
 const attempts=3;
 const normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const shared=new Set(['diesel','thebutcher','butcher','tigermask','blacktiger','sincara','doink','doinktheclown','suicide','laparka','thepatriot','patriot','thedestroyer','destroyer','mistico','reymysterio']);
 function safe(n){return typeof n==='string'&&normalize(n).length>=2&&!shared.has(normalize(n))&&!/\(c\)$|\[Ringside\s+\d+\]|[,;]/i.test(n);}
 function validate(bank){
  if(!Array.isArray(bank)||bank.length<5)throw Error('Not enough reviewed RingName puzzles');
  const ids=new Set(),owners=new Map();
  for(const q of bank){
   if(!q||!q.id||ids.has(q.id)||!safe(q.name)||!Array.isArray(q.clues)||q.clues.length<2||q.clues.length>attempts||!Array.isArray(q.years)||q.years.length!==q.clues.length||q.years.some(y=>!Number.isInteger(y)||y<1900||y>new Date().getUTCFullYear())||!Array.isArray(q.aliases)||!/^https:\/\//.test(q.source))throw Error('Invalid RingName puzzle: '+q?.id);
   ids.add(q.id);
   const names=[q.name,...q.aliases,...q.clues],own=new Set([q.name,...q.aliases].map(normalize)),clues=q.clues.map(normalize);
   if(names.some(n=>!safe(n))||new Set(clues).size!==clues.length||clues.some(n=>own.has(n)))throw Error('Invalid or revealed answer: '+q.id);
   for(const n of names){const k=normalize(n);if(owners.has(k)&&owners.get(k)!==q.id)throw Error('Shared ring name: '+n);owners.set(k,q.id);}
  }
  return bank;
 }
 function suggestions(bank,query){
  // Never turn a displayed clue into a lookup for its answer.
  const key=normalize(query),options=[];
  for(const q of bank){
   const match=[q.name,...q.aliases].find(n=>normalize(n).includes(key));
   if(match)options.push(match);
  }
  return options.sort((a,b)=>a.localeCompare(b));
 }
 function shuffle(a,rng){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
 function start(bank,rng=Math.random,history=[]){
  validate(bank);
  const ids=new Set(bank.map(q=>q.id));
  const seen=[...new Set(Array.isArray(history)?history:[])].filter(id=>ids.has(id));
  const blocked=new Set(seen);
  const rounds=shuffle(bank.filter(q=>!blocked.has(q.id)),rng).slice(0,5);
  if(rounds.length<5){
   // Deal the last unseen cards first. Keep the previous game out of the refill.
   const avoid=Math.min(5,bank.length-5);
   const recent=new Set(seen.slice(Math.max(0,seen.length-avoid)));
   const refill=bank.filter(q=>blocked.has(q.id)&&!recent.has(q.id));
   rounds.push(...shuffle(refill,rng).slice(0,5-rounds.length));
  }
  return {rounds,index:0,moves:[],results:[],seen};
 }
 // Record only the wrestler actually shown, including after a page refresh.
 function remember(seen,id){return seen.includes(id)?[id]:[...seen,id];}
 function pattern(name){
  return name.replace(/[\p{L}\p{N}]+/gu,word=>word[0]+'•'.repeat(word.length-1));
 }
 function revealed(s){return Math.min(s.moves.length+1,s.rounds[s.index].clues.length);}
 function correct(q,guess){return [q.name,...q.aliases,...q.clues].some(n=>normalize(n)===normalize(guess));}
 function move(s,guess){
  if(s.results.length>s.index||s.index>=s.rounds.length)return s;
  const q=s.rounds[s.index];
  if(guess!==null){
   if(typeof guess!=='string'||!normalize(guess)||guess.length>160)return s;
   const k=normalize(guess);
   if(q.clues.slice(0,revealed(s)).some(n=>normalize(n)===k)||s.moves.some(n=>n!==null&&normalize(n)===k))return s;
  }
  const moves=[...s.moves,guess===null?null:guess.trim()],solved=guess!==null&&correct(q,guess);
  const finished=solved||moves.length>=attempts;
  return {...s,moves,results:finished?[...s.results,{id:q.id,solved,attempts:moves.length}]:s.results};
 }
 function next(s){return s.results.length!==s.index+1||s.index+1>=s.rounds.length?s:{...s,index:s.index+1,moves:[]};}
 function points(result){return result.solved?attempts+1-result.attempts:0;}
 function score(s){return s.results.reduce((sum,r)=>sum+points(r),0);}
 function solvedCount(s){return s.results.filter(r=>r.solved).length;}
 function maxScore(s){return attempts*s.rounds.length;}
 function share(s){
  if(s.results.length!==s.rounds.length)return null;
  const marks=['🟥','🟧','🟨','🟩'];
  return ['RingLink · RingName',s.results.map(r=>marks[points(r)]).join(''),
   score(s)+'/'+maxScore(s)+' points · '+solvedCount(s)+'/'+s.rounds.length+' wrestlers'].join('\n');
 }
 return {attempts,pattern,remember,suggestions,normalize,safe,validate,start,revealed,move,next,points,score,solvedCount,maxScore,share,correct};
})();
if(typeof module!=='undefined')module.exports=RingName;
