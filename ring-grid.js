/* Pure game rules for the archive-backed RingGrid. */
const RingGrid=(()=>{
 const size=3,defaultMode='standard',modes=Object.freeze({casual:{label:'Casual',limit:15},standard:{label:'Standard',limit:12},hardcore:{label:'Hardcore',limit:9}});
 const mode=value=>typeof value==='string'&&Object.hasOwn(modes,value)?value:defaultMode;
 const limit=state=>modes[mode(state.mode)].limit;
 const normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 function prepare(bank){
  const categories=new Map(bank.categories.map(c=>[c.id,{...c,members:new Map(c.members)}]));
  const owners=new Map(),exact=new Map(),entries=[];
  for(const [id,names] of bank.roster.entries()){
   const keys=[...new Set(names.map(normalize).filter(Boolean))];entries.push({id,keys});
   exact.set(names[0],id);
   for(const key of keys){if(!owners.has(key))owners.set(key,new Set());owners.get(key).add(id);}
  }
  function resolve(value){
   const raw=String(value||'').trim(),key=normalize(raw),matches=owners.get(key);
   if(matches?.size===1)return [...matches][0];
   // A canonical disambiguated spelling is selectable even if an alias collides.
   if(raw&&exact.has(raw))return exact.get(raw);
   return null;
  }
  function search(value,limit=12){
   const key=normalize(value);if(!key)return [];
   return entries.map(e=>({id:e.id,rank:e.keys.some(k=>k===key)?0:e.keys.some(k=>k.startsWith(key))?1:e.keys.some(k=>k.includes(key))?2:3}))
    .filter(e=>e.rank<3).sort((a,b)=>a.rank-b.rank||bank.roster[a.id][0].localeCompare(bank.roster[b.id][0])).slice(0,limit).map(e=>e.id);
  }
  return {bank,categories,resolve,search};
 }
 // Profile facts use exactly the category membership and witness that the
 // game uses. Resolve only the canonical profile identity, never a shared alias.
 function profileFacts(model,name){
  const id=model.resolve(name);
  if(id===null||model.bank.roster[id]?.[0]!==name)return null;
  const out={promotions:[],events:[]};
  for(const c of model.categories.values()){
   if(c.family!=='promotion'&&c.family!=='event')continue;
   const w=c.members.get(id);if(w===undefined)continue;
   out[c.family==='promotion'?'promotions':'events'].push({label:c.label,record:model.bank.witnesses[w]});
  }
  for(const list of Object.values(out))list.sort((a,b)=>a.label.localeCompare(b.label));
  return out;
 }
 function pair(model,a,b){
  const x=model.categories.get(a)?.members,y=model.categories.get(b)?.members;
  if(!x||!y)return [];
  const [small,big]=x.size<=y.size?[x,y]:[y,x];
  return [...small.keys()].filter(id=>big.has(id));
 }
 function categoriesAt(board,cell){return [board.rows[Math.floor(cell/size)],board.cols[cell%size]];}
 function choices(model,board,cell){return pair(model,...categoriesAt(board,cell));}
 // Bipartite matching: not just a nonempty intersection, but a unique wrestler for every square.
 function solution(lists){
  if(lists.length!==9)return null;
  const assigned=new Map(),result=Array(9).fill(null);
  function assign(cell,visited){
   for(const id of lists[cell]){
    if(visited.has(id))continue;visited.add(id);
    if(!assigned.has(id)||assign(assigned.get(id),visited)){
     assigned.set(id,cell);result[cell]=id;return true;
    }
   }
   return false;
  }
  for(const cell of lists.map((_,i)=>i).sort((a,b)=>lists[a].length-lists[b].length||a-b))
   if(!assign(cell,new Set()))return null;
  return result;
 }
 function validate(bank){
  if(!bank||bank.version!==1||!Array.isArray(bank.roster)||!Array.isArray(bank.categories)||!Array.isArray(bank.witnesses)||!Array.isArray(bank.boards))throw Error('Invalid grid bank');
  if(bank.roster.some(n=>!Array.isArray(n)||!n.length||n.some(s=>typeof s!=='string'||!s.trim()))||new Set(bank.roster.map(n=>n[0])).size!==bank.roster.length)throw Error('Invalid grid roster');
  const ids=new Set();
  for(const c of bank.categories){
   if(typeof c.id!=='string'||!c.label||!c.family||ids.has(c.id)||!Array.isArray(c.members))throw Error('Invalid grid category');ids.add(c.id);
   const members=new Set();for(const [id,w] of c.members){
    if(!Number.isInteger(id)||!bank.roster[id]||members.has(id)||!Number.isInteger(w)||!bank.witnesses[w])throw Error('Invalid grid evidence');members.add(id);
   }
  }
  for(const w of bank.witnesses){
   if(!Array.isArray(w)||w.length!==6||w.some(v=>typeof v!=='string')||!w[0]||!/^https:\/\//i.test(w[4]))throw Error('Invalid grid witness');
  }
  const model=prepare(bank),boards=new Set(),layouts=new Set();
  for(const b of bank.boards){
   if(!b.id||boards.has(b.id)||!Array.isArray(b.rows)||!Array.isArray(b.cols)||b.rows.length!==size||b.cols.length!==size||new Set([...b.rows,...b.cols]).size!==6||[...b.rows,...b.cols].some(id=>!ids.has(id)))throw Error('Invalid grid board');
   boards.add(b.id);const key=[b.rows.slice().sort().join('|'),b.cols.slice().sort().join('|')].sort().join('::');
   if(layouts.has(key))throw Error('Duplicate grid layout');layouts.add(key);
   const lists=Array.from({length:9},(_,i)=>choices(model,b,i));
   if(lists.some(l=>l.length<(bank.minimumChoices||1))||!solution(lists))throw Error('Unsolvable grid board: '+b.id);
  }
  return bank;
 }
 function start(board,difficulty=defaultMode){return {board,mode:mode(difficulty),attempts:[],ended:false};}
 function filled(state){const out=Array(9).fill(null);for(const a of state.attempts)if(a.correct)out[a.cell]=a.id;return out;}
 function score(state){return state.attempts.filter(a=>a.correct).length;}
 function done(state){return state.ended||state.attempts.length>=limit(state)||score(state)===9;}
 function guess(model,state,cell,id){
  if(done(state)||!Number.isInteger(cell)||cell<0||cell>=9||!Number.isInteger(id)||!model.bank.roster[id])return {state,status:'invalid'};
  if(filled(state)[cell]!==null)return {state,status:'filled'};
  if(state.attempts.some(a=>a.correct&&a.id===id))return {state,status:'used'};
  if(state.attempts.some(a=>a.cell===cell&&a.id===id))return {state,status:'repeat'};
  const correct=categoriesAt(state.board,cell).every(c=>model.categories.get(c)?.members.has(id));
  return {state:{...state,attempts:[...state.attempts,{cell,id,correct}]},status:correct?'correct':'wrong'};
 }
 function finish(state){return done(state)?state:{...state,ended:true};}
 function evidence(model,board,cell,id){
  return categoriesAt(board,cell).map(c=>{
   const category=model.categories.get(c),w=category?.members.get(id);
   return {label:category?.label,record:model.bank.witnesses[w]||null};
  });
 }
 function restore(model,saved){
  if(!saved||typeof saved!=='object'||!Array.isArray(saved.attempts))return null;
  // Old saved games had a fixed nine-guess budget. Preserve that budget;
  // a new game defaults to Standard.
  const difficulty=saved.mode===undefined?'hardcore':saved.mode;
  if(typeof difficulty!=='string'||!Object.hasOwn(modes,difficulty)||saved.attempts.length>modes[difficulty].limit)return null;
  const b=model.bank.boards.find(b=>b.id===saved.boardId);if(!b)return null;
  let s=start(b,difficulty);
  for(const a of saved.attempts){if(!a)return null;const r=guess(model,s,a.cell,a.id);if(r.state===s)return null;s=r.state;}
  return saved.ended===true?finish(s):s;
 }
 function chooseBoard(bank,history=[],rng=Math.random){
  const known=new Set(bank.boards.map(b=>b.id)),seen=[...new Set((Array.isArray(history)?history:[]).filter(id=>known.has(id)))];
  let options=bank.boards.filter(b=>!seen.includes(b.id)),next=seen;
  if(!options.length){options=bank.boards.filter(b=>b.id!==seen.at(-1));if(!options.length)options=bank.boards;next=[];}
  if(!options.length)return null;
  const board=options[Math.floor(rng()*options.length)];return {board,history:[...next,board.id]};
 }
 function share(state){if(!done(state))return null;const cells=filled(state).map((id,i)=>id!==null?'🟩':state.attempts.some(a=>a.cell===i)?'🟥':'⬛');
  return 'RingLink · RingGrid · '+modes[mode(state.mode)].label+'\n'+[0,3,6].map(i=>cells.slice(i,i+3).join('')).join('\n')+'\n'+score(state)+'/9 · '+state.attempts.length+'/'+limit(state)+' guesses';
 }
 return {size,modes,defaultMode,mode,limit,normalize,prepare,profileFacts,validate,pair,categoriesAt,choices,solution,start,filled,score,done,guess,finish,evidence,restore,chooseBoard,share};
})();
if(typeof module!=='undefined')module.exports=RingGrid;
