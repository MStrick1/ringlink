'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {build,normalize}=require('./engine');
const archive=JSON.parse(fs.readFileSync(process.env.ARCHIVE_FILE||path.join(__dirname,process.env.RINGLINK_IMPORT_RINGSIDE==='1'?'generated/archive.json':'data.json'),'utf8'));
if(!Array.isArray(archive.matches))throw Error('Archive requires matches array');
const graph=build(archive);
if(!graph.valid)throw Error('No valid matches');
const stats={wrestlers:graph.roster.length,matches:graph.valid,excluded:graph.skipped,opponentPairs:graph.edgeCount,importReport:archive.meta?.importReport||null};
function handler(req,res){
 const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, OPTIONS','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 const send=(code,body)=>{res.writeHead(code,headers);res.end(JSON.stringify(body));};
 if(req.method==='OPTIONS'){res.writeHead(204,headers);return res.end();}
 if(req.method!=='GET')return send(405,{error:'GET only'});
 try {
 const url=new URL(req.url,'http://localhost'), q=url.searchParams;
 if(url.pathname==='/health'||url.pathname==='/api/health')return send(200,{status:'ok',...stats});
 if(url.pathname==='/api/archive')return send(200,archive);
 if(url.pathname==='/api/stats')return send(200,stats);
 if(url.pathname==='/api/wrestlers'){
 const term=normalize(q.get('q')||'');
 const matches=graph.roster.filter(n=>[n,...(graph.aliases.get(n)||[])].some(a=>normalize(a).includes(term))).slice(0,50);
 return send(200,{wrestlers:matches});
 }
 if(url.pathname==='/api/path'||url.pathname==='/api/edge'){
 const a=graph.resolve(q.get('from')||''),b=graph.resolve(q.get('to')||'');
 if(!a||!b)return send(400,{error:'Unknown or ambiguous wrestler name'});
 if(url.pathname==='/api/edge'){const matches=graph.edges(a,b);return send(200,{from:a,to:b,valid:matches.length>0,matches});}
 const chain=graph.path(a,b);
 return send(200,{from:a,to:b,found:!!chain,degrees:chain?chain.length-1:null,chain,links:chain?chain.slice(1).map((n,i)=>({from:chain[i],to:n,matches:graph.edges(chain[i],n)})):[]});
 }
 return send(404,{error:'Not found'});
 }catch(e){return send(500,{error:'Request failed'});}
}
if(require.main===module){http.createServer(handler).listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('RingLink API listening',stats));}
module.exports={handler,stats};
