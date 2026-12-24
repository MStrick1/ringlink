// Keys are the first name of each curated random puzzle group. Daily puzzles
// can use another member of the group. Never infer a match from a credit.
const {normalize}=require('./mystery-wrestler');
const {isMajorPromotion}=require('./mystery-career-clues');
const data=require('./mystery-promotions.json');
const portraits=new Map();
for(const [type,names] of Object.entries(require('./mystery-silhouettes.json'))){
 if(!['male','female'].includes(type))throw Error('Unknown silhouette: '+type);
 for(const name of names){
  if(!Object.hasOwn(data,name)||portraits.has(name))throw Error('Invalid silhouette assignment: '+name);
  portraits.set(name,type);
 }
}
const index=new Map();
const reviews=require('./game-pairs').names.map(group=>{
 const name=group[0],row=data[name];
 if(!row||!/^[-a-z0-9]+$/.test(row.profile))throw Error('Missing promotion review: '+name);
 const sources=[{url:'https://www.thesmackdownhotel.com/wrestlers/'+row.profile,promotions:row.promotions}];
 sources.push(...(row.other||[]));
 const silhouette=portraits.get(name);
 if(!silhouette)throw Error('Missing silhouette: '+name);
 const review={name,group,sources,debut:row.debut,silhouette};
 for(const source of sources){
  const ps=source.promotions;
  if(!/^https:\/\//.test(source.url)||!ps.length||new Set(ps).size!==ps.length||!ps.every(isMajorPromotion))throw Error('Invalid promotion review: '+name);
 }
 for(const alias of group){
  const key=normalize(alias);
  if(index.has(key)&&index.get(key)!==review)throw Error('Ambiguous reviewed name: '+alias);
  index.set(key,review);
 }
 return review;
});
function reviewFor(q){
 const matches=new Set([q.name,...q.aliases].map(n=>index.get(normalize(n))).filter(Boolean));
 return matches.size===1?[...matches][0]:null;
}
module.exports={reviews,reviewFor};
