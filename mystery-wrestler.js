/* Mystery Wrestler: fixed daily schedule, independent random games and local progress. */
const MysteryWrestler=(()=>{
 const epoch='2026-12-10',version=1,attemptLimit=5,ms=86400000;
 const normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const today=(now=new Date())=>now.toISOString().slice(0,10);
 function dayNumber(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
  const d=new Date(day+'T00:00:00Z');
  if(!Number.isFinite(+d)||today(d)!==day)return null;
  const n=(+d-Date.parse(epoch))/ms;return Number.isInteger(n)&&n>=0?n:null;
 }
 function validate(bank){
  if(!Array.isArray(bank))throw Error('Invalid mystery wrestler bank');
  const ids=new Set();
  for(const q of bank){
   if(!q||typeof q.id!=='string'||!q.id||ids.has(q.id)||typeof q.name!=='string'||!normalize(q.name)||!Array.isArray(q.aliases)||q.aliases.some(a=>typeof a!=='string'||!normalize(a))||!Array.isArray(q.clues)||q.clues.length!==attemptLimit||q.clues.some(c=>!c||typeof c.label!=='string'||!c.label||typeof c.text!=='string'||!c.text)||!Array.isArray(q.evidence)||!q.evidence.length)throw Error('Invalid mystery puzzle: '+q?.id);
   for(const m of q.evidence){
    if(!m||!m.event||!m.promotion||!m.date||!m.kind||!/^https?:\/\//i.test(m.url)||!Array.isArray(m.sides)||!m.sides.every(s=>Array.isArray(s)&&s.every(n=>typeof n==='string'))||m.sides.length<2||m.sides.flat().filter(n=>n===q.name).length!==1)throw Error('Invalid mystery evidence: '+q.id);
   }
   if(q.references!==undefined&&(!Array.isArray(q.references)||q.references.some(r=>!r||typeof r.label!=='string'||!r.label||typeof r.url!=='string'||!/^https:\/\//i.test(r.url))))throw Error('Invalid mystery career reference: '+q.id);
   ids.add(q.id);
  }
  return bank;
 }
 function daily(bank,day,now=today(),bonus){
  const n=dayNumber(day),max=dayNumber(now);
  if(n===null||max===null||n>max||!bank.length)return null;
  const index=bonus?n-dayNumber(bonus.start):-1;
  // Pause the base rotation during bonus dates so a partial cycle never skips unseen identities.
  const paused=bonus&&index>=bonus.puzzles.length?bonus.puzzles.length:0;
  const puzzle=bonus?.puzzles[index]||bank[(n-paused)%bank.length];
  return {mode:'daily',day,number:n+1,puzzle};
 }
 function isCorrect(puzzle,guess){const k=normalize(guess);return !!k&&[puzzle.name,...puzzle.aliases].some(a=>normalize(a)===k);}
 function outcome(puzzle,moves){
  if(moves.some(g=>g!==null&&isCorrect(puzzle,g)))return 'solved';
  return moves.length>=attemptLimit?'failed':'playing';
 }
 function initial(challenge){return {challenge,moves:[],outcome:'playing'};}
 function move(state,guess){
  if(state.outcome!=='playing'||(guess!==null&&(typeof guess!=='string'||guess.length>160||!normalize(guess))))return state;
  if(guess!==null&&state.moves.some(g=>g!==null&&normalize(g)===normalize(guess)))return state;
  const moves=[...state.moves,guess===null?null:guess.trim()];return {...state,moves,outcome:outcome(state.challenge.puzzle,moves)};
 }
 function key(challenge){return 'ringlink-mystery-v'+version+'-'+challenge.day;}
 function save(storage,state){if(state.challenge.mode!=='daily')return;try{storage?.setItem(key(state.challenge),JSON.stringify({id:state.challenge.puzzle.id,moves:state.moves}));}catch(e){}}
 function restore(storage,challenge){
  let state=initial(challenge);
  if(challenge.mode!=='daily')return state;
  try{
   const raw=JSON.parse(storage?.getItem(key(challenge))||'null');
   if(!raw||raw.id!==challenge.puzzle.id||!Array.isArray(raw.moves)||raw.moves.length>attemptLimit)return state;
   for(const guess of raw.moves){const next=move(state,guess);if(next===state)return initial(challenge);state=next;}
  }catch(e){return initial(challenge);}
  return state;
 }
 function random(bank,exclude=[],rng=Math.random){
  const blocked=new Set(exclude.flatMap(q=>[q.name,...q.aliases]).map(normalize));
  const pool=bank.filter(q=>![q.name,...q.aliases].some(a=>blocked.has(normalize(a))));
  if(!pool.length)return null;return {mode:'random',puzzle:pool[Math.floor(rng()*pool.length)]};
 }
 function share(state,url=''){
  if(state.outcome==='playing')return null;
  const c=state.challenge,p=c.puzzle;
  const title=c.mode==='daily'?'RingLink · Mystery Wrestler #'+String(c.number).padStart(3,'0'):'RingLink · Mystery Wrestler';
  const marks=state.moves.map(g=>g===null?'⬜':isCorrect(p,g)?'🟩':'⬛').join('');
  return [title,c.mode==='daily'?c.day:'',marks,state.outcome==='solved'?state.moves.length+'/'+attemptLimit:'X/'+attemptLimit,url].filter(Boolean).join('\n');
 }
 return {epoch,version,attemptLimit,normalize,today,dayNumber,validate,daily,isCorrect,initial,move,key,save,restore,random,share};
})();
if(typeof module!=='undefined')module.exports=MysteryWrestler;
