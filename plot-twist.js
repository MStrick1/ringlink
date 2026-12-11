/* Standalone reviewed storyline quiz. */
const PlotTwist=(()=>{
 const roundsPerGame=5;
 function shuffle(values,rng=Math.random){const out=[...values];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
 function validate(bank){
  if(!Array.isArray(bank)||bank.length<roundsPerGame)throw Error('Not enough reviewed questions');
  const ids=new Set();
  for(const q of bank){
   if(!q||typeof q.id!=='string'||ids.has(q.id)||!['face','heel'].includes(q.direction)||!/^\d{4}-\d{2}-\d{2}$/.test(q.date)||!q.show||!q.clue||!q.answer||!Array.isArray(q.choices)||q.choices.length!==4||q.choices.some(v=>typeof v!=='string'||!v.trim())||new Set(q.choices).size!==4||!q.choices.includes(q.answer)||!/^https:\/\/www\.wwe\.com\//.test(q.source))throw Error('Invalid reviewed question: '+q?.id);
   ids.add(q.id);
  }
  return bank;
 }
 function start(bank,rng=Math.random){validate(bank);return {rounds:shuffle(bank,rng).slice(0,roundsPerGame).map(q=>({...q,choices:shuffle(q.choices,rng)})),answers:[]};}
 function answer(state,choice){const q=state.rounds[state.answers.length];return !q||!q.choices.includes(choice)?state:{...state,answers:[...state.answers,choice]};}
 function score(state){return state.answers.reduce((n,a,i)=>n+Number(a===state.rounds[i].answer),0);}
 function result(state){if(state.answers.length!==state.rounds.length)return null;return 'RingLink · Plot Twist\n'+state.answers.map((a,i)=>a===state.rounds[i].answer?'🟩':'⬛').join('')+'\n'+score(state)+'/'+state.rounds.length;}
 return {roundsPerGame,validate,start,answer,score,result};
})();
if(typeof module!=='undefined')module.exports=PlotTwist;
