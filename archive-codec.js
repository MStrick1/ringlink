/* Lossless dictionary encoding for repeated match metadata and wrestler names. */
const ArchiveCodec=(()=>{
 const fields=['id','event','date','promotion','kind','url'];
 function pack(archive){
  const strings=[],ids=new Map();
  function intern(s){if(typeof s!=='string')throw Error('Expected string');if(!ids.has(s)){ids.set(s,strings.length);strings.push(s);}return ids.get(s);}
  const matches=archive.matches.map(m=>{
   const values=fields.map(k=>typeof m[k]==='string'?intern(m[k]):null);
   const extras=Object.fromEntries(Object.entries(m).filter(([k,v])=>k!=='sides'&&(!fields.includes(k)||typeof v!=='string')));
   return [...values,m.sides.map(s=>s.map(intern)),extras];
  });
  const aliases=Object.entries(archive.aliases||{}).map(([n,a])=>[intern(n),a.map(intern)]);
  const other=Object.fromEntries(Object.entries(archive).filter(([k])=>k!=='matches'&&k!=='aliases'));
  return {version:1,strings,matches,aliases,hasAliases:Object.hasOwn(archive,'aliases'),other};
 }
 function unpack(p){
  if(p.version!==1||!Array.isArray(p.strings)||!Array.isArray(p.matches)||!Array.isArray(p.aliases))throw Error('Unsupported archive format');
  function get(i){if(!Number.isInteger(i)||typeof p.strings[i]!=='string')throw Error('Invalid archive string ID');return p.strings[i];}
  const matches=p.matches.map(row=>{
   const m={...row[7]};
   fields.forEach((k,i)=>{if(row[i]!==null)m[k]=get(row[i]);});
   m.sides=row[6].map(s=>s.map(get));return m;
  });
  return {...p.other,matches,...(p.hasAliases?{aliases:Object.fromEntries(p.aliases.map(([i,a])=>[get(i),a.map(get)]))}:{})};
 }
 return {pack,unpack};
})();
if(typeof module!=='undefined')module.exports=ArchiveCodec;
