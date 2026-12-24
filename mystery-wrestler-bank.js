/* Build source-grounded progressive clues; no claims of career completeness. */
const {validAlias,validAppearance}=require('./trivia-identities');
const {normalize,validate}=require('./mystery-wrestler');
const {apply,eventClue}=require('./mystery-career-clues');
const shared=/^(?:thebutcher|butcher|tigermask|blacktiger|sincara|doink|doinktheclown|suicide|laparka|thepatriot|patriot|thedestroyer|destroyer|mistico|reymysterio)$/;
const allowed=n=>typeof n==='string'&&!!normalize(n)&&!/(?:\(\s*c\s*\)|\[\s*c\s*\])$/i.test(n.trim())&&!shared.test(normalize(n))&&!/\[Ringside \d+\]|[,;]/i.test(n);
function buildBank(graph,groups,{limit=250,namespace='archive',excludeMatches=[],debutYears={},careers={},lookupCareer}={}){
 const owners=new Map(),claims=new Map();
 function claim(map,name,owner){const k=normalize(name);if(!k)return;if(!map.has(k))map.set(k,new Set());map.get(k).add(owner);}
 for(const n of graph.roster){claim(owners,n,n);for(const a of graph.aliases.get(n)||[])claim(owners,a,n);}
 const candidates=new Map();
 for(const group of groups){
  const resolved=[...new Set(group.flatMap(n=>[...(owners.get(normalize(n))||[])]))];
  if(resolved.length!==1||!allowed(resolved[0]))continue;
  const n=resolved[0];if(!candidates.has(n))candidates.set(n,new Set());
  for(const a of group){claim(claims,a,n);candidates.get(n).add(a);}
 }
 const excluded=new Set(excludeMatches.map(String)),questions=[];
 const order=(a,b)=>a<b?-1:a>b?1:0;
 const stableMatch=(a,b)=>order(String(a.date),String(b.date))||order(String(a.event),String(b.event))||order(String(a.id||''),String(b.id||''));
 function record(m){return {id:m.id,event:m.event,date:m.date,promotion:m.promotion,kind:m.kind,url:m.url,sides:m.sides};}
 for(const [name,extras] of candidates){
  const aliases=[...new Set([...(graph.aliases.get(name)||[]),...extras])].filter(a=>allowed(a)&&validAlias(name,a)&&normalize(a)!==normalize(name)&&(owners.get(normalize(a))||new Set([name])).size===1&&(!owners.has(normalize(a))||owners.get(normalize(a)).has(name))&&(!claims.has(normalize(a))||claims.get(normalize(a)).size===1)).sort(order);
  const ownKeys=[name,...aliases].map(normalize);
  const leaks=s=>ownKeys.some(k=>k.length>=4&&normalize(s).includes(k));
  const records=new Set();
  for(const n of graph.neighbors(name))for(const m of graph.edges(name,n))if(!excluded.has(String(m.id)))records.add(m);
  const matches=[...records].filter(m=>validAppearance(name,m)&&/^\d{4}(?:$|[-/.])/.test(m.date)&&!leaks(m.event)&&!leaks(m.promotion)&&!leaks(m.kind)).sort(stableMatch);
  if(!matches.length)continue;
  const years=matches.map(m=>Number(m.date.slice(0,4))),min=Math.min(...years);
  const promotions=[...new Set(matches.map(m=>m.promotion))].sort(order);
  // Prefer a match that narrows to a single performer, preferably singles.
  // The full opposing sides and teammates in the final clue identify one
  // exact participant even when multiple wrestlers share an event.
  const witness=matches.find(m=>m.sides.length===2&&m.sides.every(s=>s.length===1)&&m.sides.flat().every(n=>n===name||!leaks(n)))||
   matches.find(m=>m.sides.flat().every(n=>n===name||!leaks(n)));
  if(!witness)continue;
  const own=witness.sides.find(s=>s.includes(name)),opponents=witness.sides.filter(s=>s!==own).flat(),teammates=own.filter(n=>n!==name);
  const alternative=matches.find(m=>m!==witness&&m.sides.filter(s=>!s.includes(name)).flat().some(n=>!leaks(n)&&!opponents.includes(n)));
  const other=alternative?.sides.filter(s=>!s.includes(name)).flat().find(n=>!leaks(n)&&!opponents.includes(n));
  const debut=Object.hasOwn(debutYears,name)?debutYears[name]:null;
  const first=Number.isInteger(debut)&&debut>=1800&&debut<=min
   ?{label:'Career debut',text:'My listed in-ring debut year is '+debut+'.'}
   :{label:'Match history',text:'I was already wrestling by '+witness.date.slice(0,4)+'.'};
  const clues=[
   first,
   {label:'Promotion',text:'I have wrestled in '+promotions.slice(0,3).join(', ')+'.'},
   {label:other?'Another opponent':'Match type',text:other?'I have faced '+other+'.':'I competed in this type of match: '+witness.kind+'.'},
   eventClue(witness),
   {label:'Match opponents',text:'At that event I faced '+opponents.join(', ')+(teammates.length?'; '+(teammates.length===1?'my teammate was ':'my teammates were ')+teammates.join(', '):'')+'.'}
  ];
  questions.push(apply({id:namespace+'-'+normalize(name),name,aliases,clues,evidence:[record(witness),...(other?[record(alternative)]:[])]},Object.hasOwn(careers,name)?careers[name]:{},matches,lookupCareer));
 }
 // A final clue collision can occur with duplicate source identities. Drop
 // ambiguous questions instead of assigning one arbitrary correct answer.
 const signatures=new Map(),ids=new Map();
 for(const q of questions){const sig=normalize(q.clues[3].text+' '+q.clues[4].text);claim(signatures,sig,q.name);claim(ids,q.id,q.name);}
 const filtered=questions.filter(q=>signatures.get(normalize(q.clues[3].text+' '+q.clues[4].text)).size===1&&ids.get(normalize(q.id)).size===1);
 function hash(q){let h=2166136261;for(const c of q.id)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
 return validate(filtered.sort((a,b)=>hash(a)-hash(b)||order(a.name,b.name)).slice(0,limit));
}
module.exports={buildBank};
