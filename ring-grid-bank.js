/* Build a compact positive-evidence grid index, separately from the connection archive. */
const {validAlias,validAppearance}=require('./trivia-identities');
const Grid=require('./ring-grid');
const {special,promotions,historicalEvent,correctCard,wweEcw}=require('./mystery-career-clues');
const {normalize}=Grid;
const {readCatalog}=require('./career-catalog');
const promoGroups={
 WWE:/^(?:WWE|WWF|WWWF|World Wrestling (?:Entertainment|Federation)|World Wide Wrestling Federation|NXT)(?=$|[\s:#/+–—-])/i,
 AEW:/^(?:AEW|All Elite Wrestling)(?=$|[\s:#/+–—-])/i,
 WCPBTW:/^(?:WCP\s?BTW|World Classic Professional Big Time Wrestling)(?=$|[\s:#/+–—-])/i,
 WCW:/^(?:WCW|World Championship Wrestling)(?=$|[\s:#/+–—-])/i,
 ECW:/^(?:ECW|Extreme Championship Wrestling)(?=$|[\s:#/+–—-])/i,
 ROH:/^(?:ROH|Ring of Honor)(?=$|[\s:#/+–—-])/i,
 NJPW:/^(?:NJPW|New Japan Pro Wrestling|New Japan)(?=$|[\s:#/+–—-])/i,
 TNA:/^(?:TNA|Impact Wrestling|Total Nonstop Action Wrestling)(?=$|[\s:#/+–—-])/i,
 CMLL:/^(?:CMLL|Consejo Mundial de Lucha Libre)(?=$|[\s:#/+–—-])/i,
 AAA:/^(?:AAA|Lucha Libre AAA)(?=$|[\s:#/+–—-])/i,
 GCW:/^(?:GCW|Game Changer Wrestling)(?=$|[\s:#/+–—-])/i,
 NOAH:/^(?:NOAH|Pro Wrestling NOAH)(?=$|[\s:#/+–—-])/i,
 PWG:/^(?:PWG|Pro Wrestling Guerrilla)(?=$|[\s:#/+–—-])/i,
 AJPW:/^(?:AJPW|All Japan Pro Wrestling)(?=$|[\s:#/+–—-])/i,
 DEFY:/^(?:DEFY|DEFY Wrestling)(?=$|[\s:#/+–—-])/i,
 EVOLVE:/^EVOLVE(?=$|[\s:#/+–—-])/i,
 TJPW:/^(?:TJPW|Tokyo Joshi Pro Wrestling)(?=$|[\s:#/+–—-])/i,
 DDT:/^(?:DDT|DDT Pro Wrestling)(?=$|[\s:#/+–—-])/i,
 RevPro:/^(?:RevPro|Revolution Pro Wrestling)(?=$|[\s:#/+–—-])/i,
 MLW:/^(?:MLW|Major League Wrestling)(?=$|[\s:#/+–—-])/i,
 OVW:/^(?:OVW|Ohio Valley Wrestling)(?=$|[\s:#/+–—-])/i,
 STARDOM:/^(?:STARDOM|World Wonder Ring Stardom)(?=$|[\s:#/+–—-])/i,
 CHIKARA:/^CHIKARA(?=$|[\s:#/+–—-])/i,
 CZW:/^(?:CZW|Combat Zone Wrestling)(?=$|[\s:#/+–—-])/i,
 NWA:/^(?:NWA|National Wrestling Alliance)(?=$|[\s:#/+–—-])/i,
 AWA:/^(?:AWA|American Wrestling Association)(?=$|[\s:#/+–—-])/i,
};
const eventSeries=require('./ring-grid-event-series.json');
const series=eventSeries.series.map(([p,label,pattern])=>[p,label,new RegExp(pattern,'i')]);
const seriesPrefix=new RegExp(eventSeries.prefix,'i');
const opponents=['John Cena','The Undertaker','Chris Jericho','Randy Orton','Triple H','Hulk Hogan','Ric Flair','Shawn Michaels','AJ Styles','CM Punk','Rey Mysterio','Sting','Kurt Angle','Seth Rollins','Roman Reigns','Bryan Danielson','Kenny Omega','Jon Moxley','Adam Copeland','Christian Cage','Samoa Joe','Jeff Hardy','The Rock','Becky Lynch','Charlotte Flair','Bayley','Asuka','Mercedes Moné','Natalya','Rhea Ripley'];
const shared=/^(?:butcher|thebutcher|tigermask|blacktiger|sincara|doink|doinktheclown|suicide|laparka|thepatriot|patriot|thedestroyer|destroyer|mistico)$/;
const eligible=n=>/\p{L}/u.test(n)&&!shared.test(normalize(n))&&!/[,;]/.test(n);
const disputed={
 shinsukenakamura:new Set(['AEW']),beckylynch:new Set(['AEW']),
 // Reused names (including sons or later performers) and a tribute card.
 daveyboysmith:new Set(['WCPBTW','AEW']),dynamitekid:new Set(['GCW']),
 awesomekong:new Set(['WCW']),mvp:new Set(['WCW']),brethart:new Set(['ECW']),
 christian:new Set(['OVW']),carlito:new Set(['AEW'])
};
// Only corroborated event branding or an unmistakable event family qualifies
// a promotion. A bare source promotion ID is not enough for a grid answer.
function promotionAndSeries(m){
 if(wweEcw(m))return {promotions:['WWE'],series:[]};
 m=correctCard(m);
 const event=String(m.event||'').trim(),raw=promotions([m.promotion]).filter(p=>Object.hasOwn(promoGroups,p));
 const branded=Object.entries(promoGroups).filter(([,re])=>re.test(event)).map(([p])=>p);
 const title=event.replace(seriesPrefix,'');
 const found=series.filter(([p,,re])=>re.test(title)&&!(p==='WCW'&&title.toLowerCase().startsWith('starrcade')&&Number(String(m.date).slice(0,4))<1988)&&(branded.includes(p)||raw.includes(p)||p==='WWE'&&['WrestleMania','SummerSlam','Survivor Series','Royal Rumble'].some(s=>title.toLowerCase().startsWith(s.toLowerCase()))));
 // Explicit leading brand must agree with corrected source label; uncertain
 // joint events are omitted from promotion categories rather than guessed.
 const joint=/^(?:WWE|WWF|AEW|WCP\s?BTW|WCW|ECW|ROH|NJPW|TNA|AAA|CMLL)\s*(?:x\s+|[&+/]\s*|vs\.?\s+)(?:WWE|WWF|AEW|WCP\s?BTW|WCW|ECW|ROH|NJPW|TNA|AAA|CMLL)\b/i.test(event);
 const verified=joint?[]:branded.length?branded.filter(p=>raw.includes(p)):found.map(([p])=>p).filter(p=>raw.includes(p));
 return {promotions:[...new Set(verified)],series:found.filter(([p])=>verified.includes(p)).map(([,label])=>label)};
}
function buildBank(graph,careers={},archiveHash='',{boardLimit=100,catalog=require('./wrestler-careers.json')}={}){
 const owners=new Map();
 for(const name of graph.roster)for(const a of [name,...(graph.aliases.get(name)||[])]){
  const key=normalize(a);if(!owners.has(key))owners.set(key,new Set());owners.get(key).add(name);
 }
 // Reuse RingLink's reviewed name groups without changing graph identities.
 // Only groups with one uniquely identified owner may contribute extra aliases.
 const reviewedGroups=[...require('./game-pairs').names,...require('./mystery-wrestler-daily.json').map(q=>[q.name,...q.aliases])];
 const entries=readCatalog(catalog);
 const groups=new Map();
 for(const group of reviewedGroups)for(const alias of group){
  const k=normalize(alias);
  if(!groups.has(k))groups.set(k,new Set());
  for(const n of group)groups.get(k).add(n);
 }
 const names=graph.roster.slice(),credits=new Map();
 for(const {name,records} of entries){
  const aliases=groups.get(normalize(name))||[name];
  const matches=new Set([...aliases].flatMap(a=>[...(owners.get(normalize(a))||[])]));
  if(matches.size>1||!eligible(name))continue;
  const owner=matches.size?[...matches][0]:name;
  if(!matches.size){
   names.push(name);
   owners.set(normalize(name),new Set([name]));
  }
  if(credits.has(owner))throw Error('Duplicate career identity: '+owner);
  credits.set(owner,records);
 }
 const extra=new Map(),claims=new Map();
 for(const group of reviewedGroups){
  const resolved=new Set(group.flatMap(n=>[...(owners.get(normalize(n))||[])]));
  if(resolved.size!==1)continue;
  const [name]=resolved;if(!extra.has(name))extra.set(name,new Set());
  for(const a of group){const k=normalize(a);if(!claims.has(k))claims.set(k,new Set());claims.get(k).add(name);extra.get(name).add(a);}
 }
 const roster=names.filter(eligible).map(n=>[n,...new Set([...(graph.aliases.get(n)||[]),...(extra.get(n)||[])])].filter((a,i)=>{
  if(i===0)return true;
  const k=normalize(a),source=owners.get(k),claim=claims.get(k);
  return typeof a==='string'&&a.trim()&&validAlias(n,a)&&k!==normalize(n)&&!shared.test(k)&&!/\(\s*c\s*\)$|\[\s*c\s*\]$/i.test(a)&&(!source||source.size===1&&source.has(n))&&(!claim||claim.size===1&&claim.has(n));
 }));
 const byName=new Map(roster.map((n,i)=>[n[0],i]));
 const facts=new Map(),witnesses=[],witnessIds=new Map();
 function witness(m){
  const display=historicalEvent(m);
  const w=[String(display.event||''),String(m.date||''),String(display.promotion||''),String(m.kind||''),String(m.url||''),Array.isArray(m.sides)?m.sides.map(s=>s.join(' + ')).join(' vs '):''];
  if(!w[0]||!/^https:\/\//i.test(w[4]))return null;
  const key=JSON.stringify(w);if(!witnessIds.has(key)){witnessIds.set(key,witnesses.length);witnesses.push(w);}return witnessIds.get(key);
 }
 function add(id,family,label,m){
  const w=witness(m);if(w===null)return;
  const key=family+'-'+normalize(label);
  if(!facts.has(key))facts.set(key,{id:key,family,label,members:new Map()});
  const c=facts.get(key);if(!c.members.has(id))c.members.set(id,w);
 }
 function appearance(id,m){
  if(m)m=correctCard(m);
  if(!m?.event||!m.date||!m.kind)return;
  const n=roster[id][0],blocked=disputed[normalize(n)]||new Set();
  if(!validAppearance(n,m)||promotions([m.promotion]).some(p=>blocked.has(p)))return;
  const y=Number(String(m.date).match(/^(\d{4})(?:$|[-/.])/)?.[1]);
  if(y>=1950&&y<=2029)add(id,'decade',Math.floor(y/10)*10+'s',m);
  const f=promotionAndSeries(m);
  for(const p of f.promotions)if(!blocked.has(p))add(id,'promotion',p==='WWE'?'WWF / WWE':p,wweEcw(m)?{...m,promotion:'WWE (ECW brand)'}:m);
  for(const label of f.series)add(id,'event',label,m);
  const stip=special(m.kind);if(stip&&stip!=='Royal Rumble')add(id,'match',stip,m);
  // Broad formats are useful on the small starter archive only.
  if(graph.roster.length<100){
   if(/^singles$/i.test(m.kind))add(id,'match','Singles match',m);
   if(/\btag\b/i.test(m.kind))add(id,'match','Tag team match',m);
  }
 }
 // Reviewed match appearances are positive trivia/profile evidence only.
 // Resolve each explicitly named participant to one unique graph identity.
 for(const m of require('./ring-grid-reviewed-matches.json')){
  const participants=m.sides.flat().map(names=>{
   const found=new Set(names.flatMap(n=>[...(owners.get(normalize(n))||[])]));
   return found.size===1?byName.get([...found][0]):undefined;
  });
  const record={...m,sides:m.sides.map(side=>side.map(names=>names[0]))};
  for(const id of participants)if(id!==undefined&&participants.filter(n=>n===id).length===1)appearance(id,record);
 }
 for(const [id,[name]] of roster.entries()){
  const matches=new Set();
  for(const opponent of graph.neighbors(name))for(const m of graph.edges(name,opponent))matches.add(m);
  for(const m of matches)appearance(id,m);
  const c=Object.hasOwn(careers,name)?careers[name]:null;
  for(const m of [...(c?.promotionReferences||[]),...(c?.stipulations||[]),...(c?.gridReferences||[])])appearance(id,m);
 }
 for(const input of opponents){
  const name=graph.resolve(input);if(!name||!byName.has(name))continue;
  for(const other of graph.neighbors(name)){
   const id=byName.get(other);if(id===undefined)continue;
   const m=graph.edges(name,other).find(m=>!promotions([m.promotion]).some(p=>disputed[normalize(other)]?.has(p)||disputed[normalize(name)]?.has(p)));
   if(m)add(id,'opponent','Faced '+name,m);
  }
 }
 // Keep a specific match as the preferred citation when one exists.
 for(const [name,records] of credits){
  const id=byName.get(name);
  if(id===undefined)continue;
  for(const {promotion:p,event,label,url} of records){
   if(disputed[normalize(name)]?.has(p))continue;
   const ref={event:label||event,date:'',promotion:p,kind:'Reviewed career reference',url};
   add(id,'promotion',p==='WWE'?'WWF / WWE':p,ref);
   if(event)add(id,'event',event,ref);
  }
 }
 // Attach reviewed promotion credits to a unique primary name even when
 // the archive keeps several gimmicks separate. Never merge graph nodes.
 if(catalog===require('./wrestler-careers.json')){
  for(const {name,group,sources} of require('./promotion-reviews').reviews){
   const exact=owners.get(normalize(name));
   const candidates=exact||new Set(group.flatMap(a=>[...(owners.get(normalize(a))||[])]));
   if(candidates.size!==1)continue;
   const owner=[...candidates][0],id=byName.get(owner);
   if(id===undefined)continue;
   for(const source of sources)for(const p of source.promotions){
    if(disputed[normalize(owner)]?.has(p))continue;
    add(id,'promotion',p==='WWE'?'WWF / WWE':p,{event:name+' career history',promotion:p,kind:'Reviewed career reference',url:source.url});
   }
  }
 }
 const minimumChoices=graph.roster.length>=100?9:1;
 const profileFamily=c=>c.family==='promotion'||c.family==='event';
 const categories=[...facts.values()].filter(c=>c.members.size>=minimumChoices||profileFamily(c)).map(c=>({...c,members:[...c.members]})).sort((a,b)=>a.id.localeCompare(b.id));
 const bank={version:1,archiveHash,minimumChoices,roster,categories,witnesses,boards:[]};
 bank.boards=generateBoards(bank,boardLimit);
 // Keep the full promotion/event catalog for profiles, including small categories.
 // Other facts are retained only if used in playable boards; re-index evidence.
 const usedCategories=new Set(bank.boards.flatMap(b=>[...b.rows,...b.cols])),usedWitness=new Map(),compact=[];
 bank.categories=bank.categories.filter(c=>usedCategories.has(c.id)||profileFamily(c)).map(c=>({...c,members:c.members.map(([id,w])=>{
  if(!usedWitness.has(w)){usedWitness.set(w,compact.length);compact.push(witnesses[w]);}
  return [id,usedWitness.get(w)];
 })}));
 bank.witnesses=compact;
 return Grid.validate(bank);
}
function generateBoards(bank,limit){
 const model=Grid.prepare(bank),ids=bank.categories.filter(c=>c.members.length>=bank.minimumChoices).map(c=>c.id),boards=[],seen=new Set(),cache=new Map();
 let seed=0x5e8c7fd1;for(const s of String(bank.archiveHash))seed=(Math.imul(seed,31)+s.charCodeAt(0))>>>0;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 function shuffle(list){const out=[...list];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
 function pair(a,b){const key=[a,b].sort().join('|');if(!cache.has(key))cache.set(key,Grid.pair(model,a,b));return cache.get(key);}
 function redundant(a,b){
  if(bank.minimumChoices===1)return false;
  const x=model.categories.get(a).members.size,y=model.categories.get(b).members.size;
  return pair(a,b).length/(x+y-pair(a,b).length)>.85;
 }
 function nested(a,b){
  if(bank.minimumChoices===1)return false;
  return pair(a,b).length/Math.min(model.categories.get(a).members.size,model.categories.get(b).members.size)>.97;
 }
 function select(list,count){
  const out=[];for(const id of shuffle(list)){if(out.every(q=>!redundant(q,id)))out.push(id);if(out.length===count)break;}return out;
 }
 // Try varied rows, then pick columns that actually intersect every row.
 for(let tries=0;tries<12000&&boards.length<limit;tries++){
  const rows=select(ids,3);if(rows.length!==3)continue;
  const possible=ids.filter(id=>!rows.includes(id)&&rows.every(r=>pair(r,id).length>=bank.minimumChoices&&!nested(r,id)));
  const cols=select(possible,3);if(cols.length!==3)continue;
  if(bank.minimumChoices>1&&new Set([...rows,...cols].map(id=>model.categories.get(id).family)).size<3)continue;
  const key=[rows.slice().sort().join('|'),cols.slice().sort().join('|')].sort().join('::');if(seen.has(key))continue;
  if(!Grid.solution(rows.flatMap(r=>cols.map(c=>pair(r,c)))))continue;
  seen.add(key);boards.push({id:'grid-'+(boards.length+1),rows,cols});
 }
 return boards;
}
module.exports={buildBank,promotionAndSeries,generateBoards};
