// Build-time career facts. An event establishes its promotion, never an
// opponent, a stipulation, or a date. Source IDs can be reused across careers.
const {normalize,profileFacts,prepare}=require('./ring-grid');
const {series}=require('./ring-grid-event-series.json');
const eventOwners=new Map(series.map(([p,label])=>[label,p]));
const {isMajorPromotion}=require('./mystery-career-clues');

function readCatalog({sources,wrestlers}){
 const seen=new Set(),entries=[];
 for(const [name,lists] of Object.entries(wrestlers)){
  const key=normalize(name);
  if(!key||seen.has(key))throw Error('Invalid or duplicate career: '+name);
  seen.add(key);
  const records=[];
  for(const field of ['promotions','events']){
   const ids=lists[field];
   if(!Array.isArray(ids)||new Set(ids).size!==ids.length)throw Error('Invalid career list: '+name);
   for(const id of ids){
    const s=Object.hasOwn(sources,id)&&sources[id];
    if(!s||!/^https:\/\/[^/\s]+\//.test(s.url)||!isMajorPromotion(s.promotion)||
      (field==='events'?eventOwners.get(s.event)!==s.promotion:s.event||!s.label)){
     throw Error('Invalid career source for '+name+': '+id);
    }
    records.push(s);
   }
  }
  entries.push({name,records});
 }
 return entries;
}

// Read back the same verified lists used for grid answers and Explorer.
// Only index the questions requested, not a second copy of the full archive.
function mysteryLookup(bank){
 const {reviewFor}=require('./promotion-reviews');
 const model=prepare(bank);
 return q=>{
  const ids=new Set([q.name,...q.aliases].map(model.resolve).filter(id=>id!==null));
  const review=reviewFor(q);
  const facts=ids.size===1?profileFacts(model,bank.roster[[...ids][0]][0]):null;
  return review?{...facts,review}:facts;
 };
}
module.exports={readCatalog,mysteryLookup};
