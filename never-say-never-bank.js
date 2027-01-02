/* Build a small quiz bank from the actual validated graph. */
const {validate}=require('./never-say-never');
const shared=/^(?:thebutcher|butcher|tigermask|blacktiger|sincara|doink|doinktheclown|suicide|laparka|thepatriot|patriot|thedestroyer|destroyer|mistico|reymysterio)$/;
const key=n=>n.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const preferred=[
 ['Hulk Hogan','Shawn Michaels'],['Hulk Hogan','Billy Kidman'],['Hulk Hogan','Kurt Angle'],['Hulk Hogan','Brock Lesnar'],['Hulk Hogan','John Cena'],
 ['The Undertaker','Hakushi'],['The Undertaker','Vader'],['The Undertaker','AJ Styles'],['The Undertaker','Sting'],['The Undertaker','Kenny Omega'],
 ['Bret Hart','Terry Funk'],['Bret Hart','Vince McMahon'],['Bret Hart','Samoa Joe'],['Bret Hart','Kurt Angle'],
 ['Eddie Guerrero','CM Punk'],['Eddie Guerrero','John Cena'],['Eddie Guerrero','AJ Styles'],['Eddie Guerrero','Samoa Joe'],
 ['CM Punk','Terry Funk'],['CM Punk','AJ Styles'],['CM Punk','MJF'],['CM Punk','The Rock'],
 ['Samoa Joe','Kenta Kobashi'],['Samoa Joe','Kurt Angle'],['Samoa Joe','Brock Lesnar'],['Samoa Joe','Ric Flair'],
 ['Kurt Angle','Brock Lesnar'],['Kurt Angle','Shinsuke Nakamura'],['Kurt Angle','Kenny Omega'],
 ['Sting','Rob Van Dam'],['Sting','Jeff Hardy'],['Sting','Darby Allin'],['Sting','Shawn Michaels'],
 ['AJ Styles','Minoru Suzuki'],['AJ Styles','Ric Flair'],['AJ Styles','John Cena'],
 ['Kenny Omega','Bryan Danielson'],['Kenny Omega','Chris Jericho'],['Kenny Omega','Seth Rollins'],
 ['Bryan Danielson','John Cena'],['Bryan Danielson','Kenta Kobashi'],['Bryan Danielson','Shawn Michaels'],
 ['Matt Hardy','Bobby Lashley'],['Jeff Hardy','Sabu'],['Chris Jericho','Nick Gage'],['Jon Moxley','Nick Gage'],
 ['Randy Savage','Diamond Dallas Page'],['Randy Savage','Steve Austin'],['Randy Savage','The Rock'],
 ['Charlotte Flair','Asuka'],['Asuka','Mercedes Martinez'],['Mercedes Mone','Mickie James'],['Becky Lynch','Natalya'],
 ['Trish Stratus','Lita'],['Mickie James','Trish Stratus'],['Gail Kim','Awesome Kong'],['Gail Kim','Charlotte Flair'],
 ['Nick Wayne','Darby Allin'],['Nick Wayne','Christian Cage'],['Nick Wayne','Chris Jericho'],
 // Showcases, crossover matches, former partners and plausible what-ifs.
 // The archive determines every answer; these preferences carry no result.
 ['Rhea Ripley','Toni Storm'],['Toni Storm','Io Shirai'],['Rhea Ripley','Raquel Rodriguez'],
 ['Bianca Belair','Mercedes Moné'],['Bayley','Toni Storm'],['Becky Lynch','Ronda Rousey'],
 ['Mickie James','Asuka'],['Mickie James','Deonna Purrazzo'],['Gail Kim','Mia Yim'],
 ['Trish Stratus','Becky Lynch'],['Lita','Natalya'],['Meiko Satomura','Toni Storm'],
 ['Will Ospreay','Ricochet'],['Will Ospreay','Katsuyori Shibata'],['Will Ospreay','Zack Sabre Jr.'],
 ['Kazuchika Okada','Bryan Danielson'],['Kazuchika Okada','Samoa Joe'],['Kazuchika Okada','CM Punk'],
 ['Hiroshi Tanahashi','Chris Jericho'],['Hiroshi Tanahashi','John Cena'],['Shinsuke Nakamura','Brock Lesnar'],
 ['KENTA','CM Punk'],['KENTA','Bryan Danielson'],['Minoru Suzuki','Bryan Danielson'],
 ['Minoru Suzuki','Samoa Joe'],['Minoru Suzuki','Darby Allin'],['Nick Gage','Matt Cardona'],
 ['Nick Gage','Sabu'],['Nick Wayne','Will Ospreay'],['Nick Wayne','Ricochet'],
 ['Kevin Owens','Sami Zayn'],['Kevin Owens','Bryan Danielson'],['Sami Zayn','Kenny Omega'],
 ['Eddie Guerrero','Rey Mysterio Jr.'],['Vader','Kenta Kobashi'],['Terry Funk','Sabu']
];
function buildBank(graph,groups,archiveHash){
 const byName=new Map();
 for(const group of groups){
  const resolved=[...new Set(group.map(n=>graph.resolve(n)).filter(Boolean))];
  if(resolved.length!==1)continue;
  for(const n of group)byName.set(n,resolved[0]);
 }
 const allowed=n=>typeof n==='string'&&!shared.test(key(n))&&!/\[Ringside \d+\]|[,;]/i.test(n);
 const resolve=n=>{const v=graph.resolve(n)||byName.get(n);return allowed(v)?v:null;};
 const names=[...new Set(groups.flatMap(g=>g.map(resolve)).filter(Boolean))].sort();
 const profiles=new Map(names.map(n=>[n,graph.profile(n)]));
 const neighbors=new Map(names.map(n=>[n,new Set(graph.neighbors(n))]));
 const chosen=new Set(),yes=[],no=[];
 function add(a,b,priority=false){
  if(!a||!b||a===b)return;
  const pair=[a,b].sort(),k=JSON.stringify(pair);if(chosen.has(k))return;chosen.add(k);
  const matches=graph.edges(...pair);
  if(matches.length){
   // Prefer a singles match when available; otherwise retain the actual sides.
   const m=matches.find(m=>m.sides.length===2&&m.sides.every(s=>s.length===1))||matches[0];
   yes.push({pair,documented:true,match:{id:m.id,event:m.event,date:m.date,promotion:m.promotion,kind:m.kind,url:m.url,sides:m.sides},priority});
  }else{
   const p=profiles.get(a)||graph.profile(a),q=profiles.get(b)||graph.profile(b);
   // Fallback negatives must have overlapping recorded activity and a common
   // opponent. This helps avoid trivial cross-century or arbitrary pairings.
   if(!priority){
    if(!p?.firstYear||!q?.firstYear||Math.max(p.firstYear,q.firstYear)>Math.min(p.lastYear,q.lastYear))return;
    if(![...(neighbors.get(a)||[])].some(n=>neighbors.get(b)?.has(n)))return;
   }
   no.push({pair,documented:false,priority});
  }
 }
 for(const [a,b] of preferred)add(resolve(a),resolve(b),true);
 for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++)add(names[i],names[j]);
 // Stable selection spread across names, rather than alphabetical truncation.
 function hash(q){let h=2166136261;for(const c of JSON.stringify(q.pair))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
 const limit=390;
 const select=qs=>qs.sort((a,b)=>Number(b.priority)-Number(a.priority)||hash(a)-hash(b)||JSON.stringify(a.pair).localeCompare(JSON.stringify(b.pair))).slice(0,limit).map(({priority,...q})=>q);
 const bank={version:1,archiveHash,rosterSize:graph.roster.length,questions:[...select(yes),...select(no)]};
 return validate(bank);
}
module.exports={buildBank};
