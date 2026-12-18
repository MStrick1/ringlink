/* Reports are suggestions only; they never mutate the archive or graph. */
const DatabaseReports=(()=>{
 const types=['duplicate','incorrectly-merged','incorrect-name','missing-alias','incorrect-match','invalid-connection','missing-match','other'];
 function sourceId(name){return String(name||'').match(/\[Ringside (\d+)\]$/i)?.[1]||'';}
 function prepare(fields,graph,context={}){
  const type=String(fields.issue_type||'');
  if(!types.includes(type))throw Error('Choose an issue type.');
  const input=String(fields.wrestler||'').trim(),other=String(fields.merge_with||'').trim();
  const notes=String(fields.details||'').trim();
  const wrestler=graph?.resolve(input)||input;
  const target=graph?.resolve(other)||'';
  if(type==='duplicate'){
   if(!graph?.resolve(input)||!target)throw Error('Select both existing wrestlers from the suggestions.');
   if(wrestler===target)throw Error('Choose two different wrestler entries.');
  }
  if(type==='incorrectly-merged'&&!graph?.resolve(input))throw Error('Select the existing combined wrestler profile from the suggestions.');
  if(['incorrect-name','missing-alias'].includes(type)&&!wrestler)throw Error('Enter the wrestler being reported.');
  if(type!=='duplicate'&&!notes)throw Error('Please describe what needs to be corrected.');
  if(input.length>200||other.length>200||notes.length>1500)throw Error('Please shorten your report.');
  const m=context.match;
  return {
   'form-name':'database-report',
   'bot-field':String(fields['bot-field']||''),
   issue_type:type,
   wrestler:wrestler,
   wrestler_source_id:sourceId(wrestler),
   merge_with:type==='duplicate'?target:'',
   merge_source_id:type==='duplicate'?sourceId(target):'',
   details:notes,
   archive_version:String(context.version||'unknown'),
   archive_origin:String(context.origin||'unknown'),
   report_location:String(context.location||'general'),
   match_id:String(m?.id||''),
   match_context:m?JSON.stringify({promotion:m.promotion,event:m.event,date:m.date,kind:m.kind,sides:m.sides,url:m.url,from:context.from,to:context.to}):'',
   deploy_host:String(context.host||'')
  };
 }
 return {types,prepare,sourceId};
})();
if(typeof module!=='undefined')module.exports=DatabaseReports;
