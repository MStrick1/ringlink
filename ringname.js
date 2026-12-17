/* RingName: reviewed ring-name quiz, independent of the opponent archive. */
const RingName=(()=>{
 const normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const shared=new Set(['diesel','thebutcher','butcher','tigermask','blacktiger','sincara','doink','doinktheclown','suicide','laparka','thepatriot','patriot','thedestroyer','destroyer','mistico','reymysterio']);
 function safe(n){return typeof n==='string'&&normalize(n).length>=2&&!shared.has(normalize(n))&&!/\(c\)$|\[Ringside\s+\d+\]|[,;]/i.test(n);}
 function validate(bank){
  if(!Array.isArray(bank)||bank.length<5)throw Error('Not enough reviewed RingName puzzles');
  const ids=new Set(),owners=new Map();
  for(const q of bank){
   if(!q||!q.id||ids.has(q.id)||!safe(q.name)||!Array.isArray(q.clues)||!q.clues.length||q.clues.length>3||!Array.isArray(q.aliases)||!/^https:\/\//.test(q.source))throw Error('Invalid RingName puzzle: '+q?.id);
   ids.add(q.id);
   const names=[q.name,...q.aliases,...q.clues],own=new Set([q.name,...q.aliases].map(normalize)),clues=q.clues.map(normalize);
   if(names.some(n=>!safe(n))||new Set(clues).size!==clues.length||clues.some(n=>own.has(n)))throw Error('Invalid or revealed answer: '+q.id);
   for(const n of names){const k=normalize(n);if(owners.has(k)&&owners.get(k)!==q.id)throw Error('Shared ring name: '+n);owners.set(k,q.id);}
  }
  return bank;
 }
 function shuffle(a,rng){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
 function start(bank,rng=Math.random,exclude=[]){
  validate(bank);const blocked=new Set(exclude),fresh=bank.filter(q=>!blocked.has(q.id));
  const rounds=shuffle(fresh.length>=5?fresh:bank,rng).slice(0,5);
  return {rounds,index:0,moves:[],results:[]};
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
  const finished=solved||moves.length>=q.clues.length;
  return {...s,moves,results:finished?[...s.results,{id:q.id,solved,attempts:moves.length}]:s.results};
 }
 function next(s){return s.results.length!==s.index+1||s.index+1>=s.rounds.length?s:{...s,index:s.index+1,moves:[]};}
 function score(s){return s.results.filter(r=>r.solved).length;}
 function share(s){return s.results.length!==s.rounds.length?null:'RingLink · RingName\n'+s.results.map(r=>r.solved?'🟩':'⬛').join('')+'\n'+score(s)+'/'+s.rounds.length;}
 return {normalize,safe,validate,start,revealed,move,next,score,share,correct};
})();
if(typeof module!=='undefined')module.exports=RingName;
