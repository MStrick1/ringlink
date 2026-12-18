/* Positive appearance facts for trivia, not opposing-side edges or career totals. */
const {validAppearance}=require('./trivia-identities');
const {normalize}=require('./mystery-wrestler');
const majorGroups=[
 ['WWE','WWF','World Wrestling Entertainment','World Wrestling Federation','NXT','WWWF'],
 ['WCPBTW','WCP BTW','World Classic Professional Big Time Wrestling'],
 ['AEW','All Elite Wrestling'],['WCW','World Championship Wrestling'],
 ['ECW','Extreme Championship Wrestling'],['ROH','Ring of Honor'],
 ['NJPW','New Japan Pro Wrestling'],['TNA','Impact Wrestling','TNA Wrestling','Total Nonstop Action Wrestling','Impact'],
 ['AJPW','All Japan Pro Wrestling'],['NOAH','Pro Wrestling NOAH'],['CMLL','Consejo Mundial de Lucha Libre'],
 ['AAA','Lucha Libre AAA Worldwide','Asistencia Asesoria y Administracion'],
 ['PWG','Pro Wrestling Guerrilla'],['GCW','Game Changer Wrestling'],['NWA','National Wrestling Alliance'],
 ['MLW','Major League Wrestling'],['STARDOM','World Wonder Ring Stardom'],['TJPW','Tokyo Joshi Pro Wrestling'],
 ['DDT','DDT Pro Wrestling'],['Dragon Gate','Dragongate'],['RevPro','Revolution Pro Wrestling'],
 ['EVOLVE','Evolve Wrestling'],['CHIKARA'],['CZW','Combat Zone Wrestling'],['wXw','Westside Xtreme Wrestling'],
 ['PROGRESS','PROGRESS Wrestling'],['AWA','American Wrestling Association'],['SMW','Smoky Mountain Wrestling'],
 ['USWA','United States Wrestling Association'],['WCCW','World Class Championship Wrestling'],
 ['SHIMMER','Shimmer Women Athletes'],['SHINE','Shine Wrestling'],['OVW','Ohio Valley Wrestling'],
 ['FCW','Florida Championship Wrestling'],['IWA Mid-South','IWA MS'],['DEFY','DEFY Wrestling'],
 ...["Beyond Wrestling", "FSW", "IWC", "Michinoku Pro", "Riot City Wrestling", "AJW", "BJW", "CWA (Austria)", "CWF", "DGUSA", "DSW", "FMW", "GAEA", "GFW", "Georgia Championship Wrestling", "HOH", "HUSTLE", "HWA", "IGF", "IWA Japan", "IWE", "JCP", "JWA", "JWP", "LLPW", "Lucha Underground", "Marigold", "NEO", "NWF", "PWFG", "SWS", "Stampede Wrestling", "UPW", "UWA", "WAR", "WRESTLE-1", "WSU", "WWC", "ZERO1"].map(p=>[p])
];
const aliases=new Map(majorGroups.flatMap(g=>g.map(n=>[normalize(n),g[0]])));
const order=new Map(majorGroups.map((g,i)=>[g[0],i]));
function promotions(values){
 const all=new Map();for(const raw of values){
  if(typeof raw!=='string'||!raw.trim())continue;
  // Explicit co-promotions only; never split an ordinary full promotion name on "and".
  for(const piece of raw.split(/\s+(?:x|&|\+|\/)\s+|[,;/]/i)){
   const p=piece.trim(),k=normalize(p);if(k)all.set(aliases.get(k)||p,aliases.has(k));
  }
 }
 const majors=[...all].filter(([,big])=>big).map(([p])=>p).sort((a,b)=>order.get(a)-order.get(b));
 return majors.length?majors:[...all.keys()].sort();
}
const stipulations=[
 ['Texas Death Match',/\btexas\s+death\s*match\b|\btexas\s+death\b/i],
 ['Elimination Chamber',/\belimination\s+chamber\b/i],['Blood & Guts',/\bblood\s*(?:and|&)\s*guts\b/i],
 ['Hell in a Cell',/\bhell\s+in\s+a\s+cell\b/i],['WarGames',/\bwar\s*games\b/i],
 ['Royal Rumble',/\broyal\s+rumble\b/i],['Money in the Bank ladder match',/\bmoney\s+in\s+the\s+bank\b/i],
 ['Tables, Ladders & Chairs',/\btables?\s*,?\s*ladders?\s*(?:and|&|,)\s*chairs?\b|\btlc\b/i],
 ['Dog Collar Match',/\bdog\s+collar\b/i],['Coffin/Casket Match',/\b(?:coffin|casket)\b/i],
 ['Buried Alive Match',/\bburied\s+alive\b/i],['Inferno Match',/\binferno\b/i],
 ['Iron Man Match',/\biron\s+(?:man|woman)\b/i],['Last Man Standing',/\blast\s+(?:man|woman)\s+standing\b/i],
 ['I Quit Match',/\bi\s+quit\b/i],['Lights Out Match',/\blights\s+out\b/i],
 ['Barbed Wire Match',/\bbarbed\s+wire\b/i],['Deathmatch',/\bdeath\s*match\b/i],
 ['Steel Cage Match',/\bsteel\s+cage\b/i],['Ladder Match',/\bladder\b/i],
 ['Tables Match',/\btables?\s+match\b/i],['Strap Match',/\bstrap\s+match\b/i],
 ['First Blood Match',/\bfirst\s+blood\b/i],['Falls Count Anywhere',/\bfalls\s+count\s+anywhere\b/i],
 ['Street Fight',/\bstreet\s+fight\b/i]
];
function special(value){
 const v=String(value||'').replace(/[_-]/g,' ');
 return stipulations.find(([,re])=>re.test(v))?.[0]||null;
}
const supplements={
 hulkhogan:{
  promotions:['WWE','WCW','NJPW','TNA','AWA'],
  debut:1977,
  references:[
   {label:'Hulk Hogan: 1977 debut and AWA, WWF, WCW, NJPW and TNA career',url:'https://wrestlingdb.org/wrestlers/hulk-hogan/'},
   {label:'WCW World Championship history',url:'https://www.wwe.com/titlehistory/wcw-world-championship'},
   {label:'Hulk Hogan career and promotion history',url:'https://www.thesmackdownhotel.com/wrestlers/hulk-hogan'}
  ]
 },
 beckylynch:{
  promotions:['WWE','SHIMMER'],
  debut:2002,
  disputedPromotions:['AEW'],
  references:[
   {label:'Rebecca Knox: 2002 debut and SHIMMER career',url:'https://www.thesmackdownhotel.com/wrestlers/becky-lynch'},
   {label:'WWE: February 28, 2026 Elimination Chamber results',url:'https://www.wwe.com/shows/eliminationchamber/2026/results'}
  ]
 },
 shinsukenakamura:{
  promotions:['WWE','NJPW','NOAH','CMLL'],
  debut:2002,
  // The reported AEW reference was a mislabeled WWE TV event. Withhold
  // any remaining unreviewed AEW claims for this identity pending evidence.
  disputedPromotions:['AEW'],
  references:[
   {label:'WWE: NJPW career beginning in 2002',url:'https://www.wwe.com/shows/wwenxt/article/shinsuke-nakamura-signs-wwe-nxt'},
   {label:'NOAH: Great Muta match (2023)',url:'https://www.cagematch.net/?id=111&nr=65866'},
   {label:'CMLL: June 2013 match results',url:'https://luchadb.com/events/201306cmll.php'},
   {label:'WWE: April 17, 2026 SmackDown results',url:'https://www.wwe.com/shows/smackdown/2026-04-17'}
  ]
 },
 hangmanadampage:{
  promotions:['AEW','ROH','NJPW','PWG','EVOLVE'],
  stipulation:'Texas Death Match',
  references:[
   {label:'AEW: Texas Death Match career history',url:'https://www.allelitewrestling.com/post/aew-collision-maximum-carnage-preview'},
   {label:'NJPW G1 Climax 2018',url:'https://www.prowrestlinghistory.com/supercards/japan/newjapan/climax.html'},
   {label:'PWG All Star Weekend 14 results',url:'https://wrestlingrecaps.com/2018/06/15/pwg-all-star-weekend-14-night-one-4-20-2018/'},
   {label:'Career appearances including ROH and EVOLVE',url:'https://www.onlineworldofwrestling.com/profile/adam-page/'}
  ]
 }
};
// WWE relaunched ECW as a brand in June 2006, not the original independent
// promotion: https://corporate.wwe.com/about/news/2006/05-25-2006
// Its last show was 2010-02-16: https://www.wwe.com/shows/ecw/archive/02162010/mainarticle
function wweEcw(m){
 return /^\d{4}-\d{2}-\d{2}$/.test(String(m.date))&&m.date>='2006-06-11'&&m.date<='2010-02-16'&&/^(?:WWE\s+)?ECW(?=$|[\s:#-])/i.test(String(m.event).trim())&&promotions([m.promotion]).some(p=>p==='ECW'||p==='WWE');
}
function correctCard(match){
 // Also correct previously built archives. The importer handles new ones.
 // https://www.cagematch.net/?id=1&nr=450848
 if(match.date==='2026-04-10'&&/^WCP\s?BTW Fan Appreciation Night$/i.test(String(match.event).trim())&&normalize(match.promotion)==='aew')return {...match,promotion:'WCPBTW'};
 return match;
}
// Keep the event's actual brand (NXT, WWF, etc.), rather than the
// normalized career-promotion label. Recognize existing leading branding
// at a word boundary so, for example, DEFY 50 doesn't become DEFY DEFY 50.
// Preserve the canonical promotion family in the graph, but display the
// name in use at the time of a documented event. Do not infer branding for
// incomplete dates at the 1979/2002 transition, or change NXT/joint events.
// https://corporate.wwe.com/about/news/2002/05-06-2002
function historicalEvent(match){
 match=correctCard(match);
 const promotion=String(match.promotion||'').trim(),event=String(match.event||'').trim(),date=String(match.date||'');
 if(wweEcw(match))return {...match,promotion:'WWE'};
 if(!/^(?:wwe|wwf|worldwrestlingentertainment|worldwrestlingfederation)$/i.test(normalize(promotion)))return match;
 const year=Number(date.slice(0,4));
 if(!/^\d{4}(?:$|[-/.])/.test(date)||year<1980||year>2002)return match;
 if(year===2002&&!/^2002-\d{2}-\d{2}$/.test(date))return match;
 if(year===2002&&date>='2002-05-06')return match;
 return {...match,promotion:'WWF',event:event.replace(/^(?:World Wrestling Entertainment|WWE)(?=$|[\s:#/+-])/i,'WWF')};
}
function eventClue(match){
 match=historicalEvent(match);
 const promotion=String(match.promotion||'').trim(),event=String(match.event||'').trim();
 const tokens=value=>String(value).normalize('NFKD').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const prefix=(a,b)=>a.length>0&&a.every((v,i)=>v===b[i]);
 const titleTokens=tokens(event);
 const brandTokens=tokens(promotion),brands=[brandTokens];
 if(normalize(promotion)==='nxt')brands.push(tokens('WWE NXT'));
 // Only accept alternate spellings from the same promotion family.
 // Do not collapse NXT into WWE for an individual event.
 const group=majorGroups.find(g=>g.some(n=>normalize(n)===normalize(promotion)));
 if(group&&group[0]!=='WWE')for(const n of group)brands.push(tokens(n));
 if(group?.[0]==='WWE'&&normalize(promotion)!=='nxt'){
  for(const n of group.filter(n=>normalize(n)!=='nxt'))brands.push(tokens(n));
  brands.push(tokens('WWE NXT'));
 }
 const title=promotion&&!brands.some(b=>prefix(b,titleTokens))?promotion+' '+event:event;
 return {label:'Event',text:'I wrestled at '+title+' ('+String(match.date).slice(0,4)+').'};
}
function supplement(q){return [q.name,...q.aliases].map(normalize).map(k=>supplements[k]).find(Boolean)||{};}
function apply(q,career={},witnesses=q.evidence,lookupCareer){
 const s=supplement(q),refs=[...(q.references||[]),...(s.references||[])],leaks=v=>[q.name,...q.aliases].map(normalize).some(k=>k.length>=4&&normalize(v).includes(k));
 const profile=lookupCareer?.(q);
 const verified=profile?.promotions||[];
 const review=profile?.review;
 const reviewed=review?.sources.flatMap(source=>source.promotions)||[];
 for(const source of review?.sources||[])refs.push({label:source===review.sources[0]?'Career history · '+review.name:source.promotions.join(', ')+' · '+review.name,url:source.url});
 // A cached summary may still contain the original mislabeled promotion.
 // Rebuild backed credits from the corrected records, keeping independent ones.
 const original=career.promotionReferences||[];
 const backed=new Set(original.map(m=>normalize(m.promotion)));
 const independent=(career.promotions||[]).filter(p=>!backed.has(normalize(p)));
 const corrected=original.map(historicalEvent);
 witnesses=witnesses.map(historicalEvent);
 const evidence=q.evidence.map(historicalEvent);
 // The production import maps thousands of unrelated cards to the same
 // promotion IDs. Use reviewed careers and corroborated grid facts for
 // audited people. Keep the legacy evidence path for other question banks.
 const raw=[...reviewed,...verified.map(f=>f.label),...(s.promotions||[])];
 if(!review)raw.push(...evidence.map(m=>m.promotion),...witnesses.map(m=>m.promotion),...corrected.map(m=>m.promotion),...independent);
 const disputed=new Set(s.disputedPromotions||[]);
 const p=promotions(raw).filter(n=>!leaks(n)&&!disputed.has(n));
 const supported=m=>!review||validAppearance(q.name,m)&&promotions([historicalEvent(m).promotion]).some(n=>p.includes(n));
 const candidates=[...witnesses,...(career.stipulations||[])].filter(supported).map(m=>({label:special(m.kind),match:m})).filter(x=>x.label&&!leaks(x.label)&&!promotions([x.match.promotion]).some(p=>disputed.has(p)));
 candidates.sort((a,b)=>stipulations.findIndex(x=>x[0]===a.label)-stipulations.findIndex(x=>x[0]===b.label)||String(a.match.date).localeCompare(String(b.match.date)));
 const chosen=s.stipulation?{label:s.stipulation}:candidates[0];
 const clues=q.clues.map(c=>({...c}));
 clues[3]=eventClue(evidence[0]);
 const appearances=[...evidence,...witnesses,...corrected].filter(supported).filter(m=>/^\d{4}(?:$|[-/.])/.test(String(m.date))&&!promotions([m.promotion]).some(p=>disputed.has(p))).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const earliest=appearances[0],year=Number(String(earliest?.date||'').slice(0,4));
 const debut=review?.debut||s.debut;
 if(debut)clues[0]={label:'Career debut',text:'I made my in-ring debut in '+debut+'.'};
 else if(Number.isInteger(career.debut)&&career.debut>=1800&&career.debut<=year)clues[0]={label:'Career debut',text:'My listed in-ring debut year is '+career.debut+'.'};
 else if(clues[0].label==='Match history'&&year>=1800&&year<=2100){
  clues[0]={label:'Match history',text:'I was already wrestling by '+year+'.'};
  if(earliest.url&&!q.evidence.some(m=>m.url===earliest.url&&m.date===earliest.date))refs.push({label:'Early documented appearance · '+earliest.event+' ('+earliest.date+')',url:earliest.url});
 }
 if(p.length)clues[1]={label:'Promotions',text:'I have wrestled for '+p.join(', ')+'.'};
 if(chosen){
  clues[2]={label:'Match stipulation',text:'I have competed in '+(/^[aeiou]/i.test(chosen.label)?'an ':'a ')+chosen.label+'.'};
  if(chosen.match?.url){const m=historicalEvent(chosen.match);refs.push({label:chosen.label+' · '+m.promotion+' · '+m.event+' ('+m.date+')',url:m.url});}
 }else if(clues[2].label==='Match type'||clues[2].label==='Match stipulation'){
  clues[2]={label:'Match date',text:'One of my matches took place on '+q.evidence[0].date+'.'};
 }
 // The last two clues describe one specific match. Keep the independent
 // event history separate so it never implies a different opponent.
 const events=(profile?.events||[]).filter(f=>!leaks(f.label)&&!normalize(clues[3].text).includes(normalize(f.label))).slice(0,3);
 if(events.length){
  clues[1].text+=' I also competed at '+events.map(f=>f.label).join(', ')+'.';
  for(const f of events)refs.push({label:f.record[0],url:f.record[4]});
 }
 for(const name of p){
  if(review&&reviewed.includes(name))continue;
  const ref=review?null:[...corrected,...witnesses].find(x=>promotions([x.promotion]).includes(name));
  const fact=verified.find(f=>promotions([f.label]).includes(name));
  if(!ref?.url&&fact&&!refs.some(r=>r.url===fact.record[4]))refs.push({label:name+' · '+fact.record[0],url:fact.record[4]});
  if(ref?.url){const m=historicalEvent(ref);refs.push({label:m.promotion+' · '+m.event+' ('+m.date+')',url:m.url});}
 }
 if(p.length){clues[1].promotions=p;clues[1].events=events.map(f=>f.label);}
 const unique=[...new Map(refs.map(r=>[r.url+'|'+r.label,r])).values()];
 return {...q,clues,evidence,...(unique.length?{references:unique}:{})};
}
// The fixed daily bank already contains reviewed alternative answers. Use
// their distinct, uniquely owned source identities for positive trivia facts
// only; never treat them as new graph edges or auto-merge arbitrary aliases.
function enrichDaily(bank,graph,careers={},debutYears={},audit=[],lookupCareer){
 const owners=new Map();
 for(const name of graph.roster)for(const alias of [name,...(graph.aliases.get(name)||[])]){
  const key=normalize(alias);if(!owners.has(key))owners.set(key,new Set());owners.get(key).add(name);
 }
 return bank.map(q=>{
  const names=[q.name,...q.aliases],resolved=new Set(),ambiguous=[];
  for(const alias of names){
   const matches=owners.get(normalize(alias));
   if(matches?.size===1)resolved.add([...matches][0]);
   else if(matches?.size>1)ambiguous.push(alias);
  }
  const witnesses=new Set(q.evidence),career={promotions:[],promotionReferences:[],stipulations:[]},years=new Set();
  for(const name of resolved){
   for(const opponent of graph.neighbors(name))for(const match of graph.edges(name,opponent))witnesses.add(match);
   const source=Object.hasOwn(careers,name)?careers[name]:{};
   for(const field of Object.keys(career))career[field].push(...(source[field]||[]));
   if(Object.hasOwn(debutYears,name)&&Number.isInteger(debutYears[name]))years.add(debutYears[name]);
  }
  if(years.size===1)career.debut=[...years][0];
  const updated=apply(q,career,[...witnesses],lookupCareer);
  audit.push({id:q.id,name:q.name,resolved:[...resolved],ambiguous,careerMetadata:[...resolved].filter(n=>Object.hasOwn(careers,n)),promotionClue:updated.clues[1].text});
  return updated;
 });
}
module.exports={correctCard,wweEcw,isMajorPromotion:p=>order.has(p),promotions,special,eventClue,historicalEvent,apply,enrichDaily};
