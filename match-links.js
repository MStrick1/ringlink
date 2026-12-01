/* Match references are resolved locally without changing the cached archive. */
const MatchLinks=(()=>{
 function clean(n){return String(n||'').replace(/\s+\[Ringside \d+\]$/,'').trim();}
 function search(query){return 'https://www.google.com/search?q='+encodeURIComponent(query);}
 function forMatch(match,from,to){
  const event=[match.promotion,match.event,match.date].filter(Boolean).join(' ');
  const names=[clean(from),clean(to)].filter(Boolean);
  const participants=names.length?names:match.sides.flat().map(clean);
  const matchSearch={label:'Find match results',url:search([event,...participants,'wrestling results'].join(' ')),direct:false};
  const eventSearch={label:'Find event results',url:search(event+' wrestling event results'),direct:false};
  let source;
  try{const u=new URL(match.url);if(['https:','http:'].includes(u.protocol))source=u;}catch(e){}
  const dataset=source&&source.hostname==='huggingface.co'&&source.pathname.startsWith('/datasets/datamatters24/ringside-analytics');
  if(!source||dataset)return [matchSearch,eventSearch];
  const cage=['www.cagematch.net','cagematch.net'].includes(source.hostname);
  let label='Original source';
  if(cage&&source.searchParams.get('id')==='1'&&/^\d+$/.test(source.searchParams.get('nr')||''))label='Cagematch event results';
  else if(cage&&source.searchParams.get('id')==='111'&&/^\d+$/.test(source.searchParams.get('nr')||''))label='Cagematch match';
  return [{label,url:source.href,direct:true},matchSearch];
 }
 return {forMatch};
})();
if(typeof module!=='undefined')module.exports=MatchLinks;
