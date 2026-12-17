/* Read-only alias review: do not trust all merged aliases as actual gimmicks. */
const {normalize,safe,validate}=require('./ringname');
function auditBank(graph,bank){
 validate(bank);
 const owners=new Map();
 for(const name of graph.roster)for(const alias of [name,...(graph.aliases.get(name)||[])]){
  const k=normalize(alias);if(!owners.has(k))owners.set(k,new Set());owners.get(k).add(name);
 }
 const reviewed=[],suggestions=[],known=new Set();
 for(const q of bank){
  const expected=new Set([q.name,...q.aliases,...q.clues].map(normalize));
  expected.forEach(k=>known.add(k));
  const answerOwners=new Set([q.name,...q.aliases].flatMap(n=>[...(owners.get(normalize(n))||[])]));
  const entries=q.clues.map(name=>{
   const claims=[...(owners.get(normalize(name))||[])];
   return {name,owners:claims,status:claims.length>1||answerOwners.size>1||(claims.length===1&&answerOwners.size===1&&!answerOwners.has(claims[0]))?'conflict':claims.length&&answerOwners.has(claims[0])?'corroborated':'not linked in archive'};
  });
  reviewed.push({id:q.id,entries});
 }
 for(const name of graph.roster){
  if(!safe(name))continue;
  const k=normalize(name);
  const aliases=(graph.aliases.get(name)||[]).filter(a=>safe(a)&&normalize(a)!==k&&owners.get(normalize(a))?.size===1&&!known.has(normalize(a))&&!normalize(a).includes(k)&&!k.includes(normalize(a)));
  if(aliases.length)suggestions.push({name,aliases:[...new Set(aliases)].slice(0,8),opponents:graph.neighbors(name).length});
 }
 suggestions.sort((a,b)=>b.opponents-a.opponents||a.name.localeCompare(b.name));
 return {reviewed,conflicts:reviewed.flatMap(q=>q.entries.filter(e=>e.status==='conflict').map(e=>({id:q.id,...e}))),suggestionCount:suggestions.length,suggestions:suggestions.slice(0,50)};
}
module.exports={auditBank};
