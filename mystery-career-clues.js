/* Positive appearance facts for trivia, not opposing-side edges or career totals. */
const {normalize}=require('./mystery-wrestler');
const majorGroups=[
 ['WWE','WWF','World Wrestling Entertainment','World Wrestling Federation','NXT','WWWF'],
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
 ['FCW','Florida Championship Wrestling'],['IWA Mid-South','IWA MS'],['DEFY','DEFY Wrestling']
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
// Keep the event's actual brand (NXT, WWF, etc.), rather than the
// normalized career-promotion label. Recognize existing leading branding
// at a word boundary so, for example, DEFY 50 doesn't become DEFY DEFY 50.
function eventClue(match){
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
function apply(q,career={},witnesses=q.evidence){
 const s=supplement(q),refs=[...(q.references||[]),...(s.references||[])],leaks=v=>[q.name,...q.aliases].map(normalize).some(k=>k.length>=4&&normalize(v).includes(k));
 const raw=[...witnesses.map(m=>m.promotion),...(career.promotions||[]),...(s.promotions||[])];
 const disputed=new Set(s.disputedPromotions||[]);
 const p=promotions(raw).filter(n=>!leaks(n)&&!disputed.has(n));
 const candidates=[...witnesses,...(career.stipulations||[])].map(m=>({label:special(m.kind),match:m})).filter(x=>x.label&&!leaks(x.label)&&!promotions([x.match.promotion]).some(p=>disputed.has(p)));
 candidates.sort((a,b)=>stipulations.findIndex(x=>x[0]===a.label)-stipulations.findIndex(x=>x[0]===b.label)||String(a.match.date).localeCompare(String(b.match.date)));
 const chosen=s.stipulation?{label:s.stipulation}:candidates[0];
 const clues=q.clues.map(c=>({...c}));
 clues[3]=eventClue(q.evidence[0]);
 if(s.debut)clues[0]={label:'Career debut',text:'I made my in-ring debut in '+s.debut+'.'};
 if(p.length)clues[1]={label:'Promotions',text:'I have wrestled for '+p.join(', ')+'.'};
 if(chosen){
  clues[2]={label:'Match stipulation',text:'I have competed in '+(/^[aeiou]/i.test(chosen.label)?'an ':'a ')+chosen.label+'.'};
  if(chosen.match?.url)refs.push({label:chosen.label+' · '+chosen.match.promotion+' · '+chosen.match.event+' ('+chosen.match.date+')',url:chosen.match.url});
 }else if(clues[2].label==='Match type'||clues[2].label==='Match stipulation'){
  clues[2]={label:'Match date',text:'One of my matches took place on '+q.evidence[0].date+'.'};
 }
 if(career.promotionReferences)for(const name of p){
  const ref=career.promotionReferences.find(x=>promotions([x.promotion]).includes(name));
  if(ref?.url)refs.push({label:name+' · '+ref.event+' ('+ref.date+')',url:ref.url});
 }
 const unique=[...new Map(refs.map(r=>[r.url+'|'+r.label,r])).values()];
 return {...q,clues,...(unique.length?{references:unique}:{})};
}
function enrichDaily(bank,graph,careers={}){
 return bank.map(q=>{
  const resolved=[...new Set([q.name,...q.aliases].map(n=>graph.resolve(n)).filter(Boolean))];
  const name=resolved.length===1?resolved[0]:null;
  return apply(q,name&&Object.hasOwn(careers,name)?careers[name]:{});
 });
}
module.exports={promotions,special,eventClue,apply,enrichDaily};
