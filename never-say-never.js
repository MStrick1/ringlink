/* Never Say Never: archive-backed matchup quiz. No claim that an absent edge
   proves a match never happened. Shared teammates are not direct opponents. */
const NeverSayNever=(()=>{
 const roundCount=10;
 function shuffle(items,rng=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function validate(bank){
  if(!bank||!Array.isArray(bank.questions))throw Error('Invalid matchup bank');
  const seen=new Set();
  for(const q of bank.questions){
   if(!q||!Array.isArray(q.pair)||q.pair.length!==2||q.pair.some(n=>typeof n!=='string'||!n.trim())||q.pair[0]===q.pair[1]||typeof q.documented!=='boolean')throw Error('Invalid matchup');
   const key=JSON.stringify([...q.pair].sort());if(seen.has(key))throw Error('Duplicate matchup');seen.add(key);
   if(q.documented){
    const m=q.match;if(!m||!m.event||!m.date||!m.promotion||!m.kind||!Array.isArray(m.sides)||!m.sides.every(s=>Array.isArray(s)&&s.every(n=>typeof n==='string'))||!/^https?:\/\//i.test(m.url)||!q.pair.every(n=>m.sides.flat().includes(n))||m.sides.findIndex(s=>s.includes(q.pair[0]))===m.sides.findIndex(s=>s.includes(q.pair[1])))throw Error('Missing opposing-side evidence');
   }else if(q.match)throw Error('Undocumented pair has match evidence');
  }
  return bank;
 }
 const pairKey=q=>JSON.stringify([...q.pair].sort());
 function start(bank,rng=Math.random,history={}){
  // Accept only known IDs after an archive change or an invalid storage value.
  const parse=ids=>new Set(Array.isArray(ids)?ids:[]);
  const seen=parse(history?.seen),last=parse(history?.last);
  validate(bank);
  const yes=shuffle(bank.questions.filter(q=>q.documented),rng),no=shuffle(bank.questions.filter(q=>!q.documented),rng);
  const count=Math.min(roundCount,yes.length+no.length);
  if(count<2||!yes.length||!no.length)return null;
  // Vary the ratio rather than letting players deduce the last answer from a fixed quota.
  const target=Math.floor(count*(0.35+rng()*0.3));
  const y=Math.max(1,count-no.length,Math.min(yes.length,count-1,target));
  const nextSeen=new Set();
  function deal(pool,n){
   const fresh=pool.filter(q=>!seen.has(pairKey(q)));
   const leftovers=pool.filter(q=>seen.has(pairKey(q)));
   // Restart only the exhausted answer pool. Deal its last fresh matchups
   // first, and avoid repeating the preceding game when alternatives exist.
   const options=fresh.length>=n?fresh:[...fresh,...leftovers.filter(q=>!last.has(pairKey(q))),...leftovers.filter(q=>last.has(pairKey(q)))];
   if(fresh.length>=n)for(const q of leftovers)nextSeen.add(pairKey(q));
   const chosen=options.slice(0,n);
   for(const q of chosen)nextSeen.add(pairKey(q));
   return chosen;
  }
  const rounds=shuffle([...deal(yes,y),...deal(no,count-y)],rng);
  return {rounds,answers:[],history:{seen:[...nextSeen],last:rounds.map(pairKey)}};
 }
 function answer(state,choice){if(typeof choice!=='boolean'||state.answers.length>=state.rounds.length)return state;return {...state,answers:[...state.answers,choice]};}
 function score(state){return state.answers.reduce((n,a,i)=>n+Number(a===state.rounds[i].documented),0);}
 function result(state){if(state.answers.length!==state.rounds.length)return null;return 'RingLink · Never Say Never\n'+state.answers.map((a,i)=>a===state.rounds[i].documented?'🟩':'⬛').join('')+'\n'+score(state)+'/'+state.rounds.length;}
 return {roundCount,validate,start,answer,score,result};
})();
if(typeof module!=='undefined')module.exports=NeverSayNever;
