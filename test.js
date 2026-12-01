const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {build}=require('./engine'),{handler}=require('./server');
const m={event:'Fixture',promotion:'Fixture',date:'2020-01-01',url:'https://example.com',kind:'Tag team'};
test('opponents only, no battle royals or Rumbles, aliases, multiway and shortest paths',()=>{
 const g=build({matches:[{...m,sides:[['A','B'],['C','D']]},{...m,kind:'Royal Rumble',sides:[['A'],['Z']]},{...m,kind:'Battle Royale',sides:[['B'],['Q']]},{...m,kind:'Triple threat',sides:[['C'],['E'],['F']]},{...m,kind:'Gauntlet',sides:[['D'],['G']]},{...m,sides:[['A'],['A']]}],aliases:{A:['Alias A']}});
 assert.equal(g.valid,2);assert.equal(g.skipped,4);assert.equal(g.edges('A','B').length,0);assert.equal(g.edges('A','C').length,1);assert.equal(g.edges('C','A').length,1);assert.equal(g.edges('E','F').length,1);assert.equal(g.resolve('Alias A'),'A');assert.deepEqual(g.path('A','E'),['A','C','E']);assert.equal(g.path('A','Z'),null);assert.deepEqual(g.path('A','A'),['A']);
});
test('starter archive rules',()=>{const g=build(require('./data.json'));assert.equal(g.resolve('Edge'),'Adam Copeland');assert.equal(g.edges('Jimmy Uso','Jey Uso').length,0);assert.equal(g.edges('Darby Allin','Sting').length,0);assert.ok(g.path('Nick Wayne','Ric Flair'));});
test('HTTP API returns evidence and rejects invalid names',async()=>{const s=http.createServer(handler);await new Promise(r=>s.listen(0,'127.0.0.1',r));try{const base='http://127.0.0.1:'+s.address().port;const h=await fetch(base+'/health');assert.equal(h.status,200);assert.equal((await h.json()).status,'ok');const p=await (await fetch(base+'/api/path?from=Nick%20Wayne&to=Ric%20Flair')).json();assert.ok(p.found);assert.equal(p.links.length,p.degrees);assert.ok(p.links.every(x=>x.matches.length));const e=await (await fetch(base+'/api/edge?from=Jimmy%20Uso&to=Jey%20Uso')).json();assert.equal(e.valid,false);assert.equal((await fetch(base+'/api/path?from=Unknown&to=Ric%20Flair')).status,400);}finally{await new Promise(r=>s.close(r));}});

const {pack,unpack}=require('./archive-codec'),zlib=require('node:zlib');
test('lossless compact archive, including aliases and all match evidence',()=>{
 const original=require('./data.json');const packed=pack(original);const zipped=zlib.gzipSync(JSON.stringify(packed));const restored=unpack(JSON.parse(zlib.gunzipSync(zipped)));
 assert.deepEqual(restored,original);const a=build(original),b=build(restored);assert.deepEqual(a.roster,b.roster);assert.equal(a.edgeCount,b.edgeCount);assert.equal(a.valid,b.valid);assert.deepEqual(a.path('Nick Wayne','Ric Flair'),b.path('Nick Wayne','Ric Flair'));
});
test('archive metadata and duplicate names remain distinct',()=>{const a={matches:[{...m,id:'x',sides:[['Same [1]'],['Same [2]']],extra:{source:1}}],aliases:{'Same [1]':['Alias'],'Same [2]':['Alias']},meta:{importReport:{qualifyingMatches:9}}};assert.deepEqual(unpack(pack(a)),a);assert.equal(build(unpack(pack(a))).resolve('Alias'),null);});
test('corrupt archive is rejected',()=>{assert.throws(()=>unpack({version:2}));});

const {forMatch}=require('./match-links');
test('generic dataset link becomes targeted match and event searches',()=>{const fixture={...m,promotion:'WWE',event:'WrestleMania XX',date:'2004-03-14',sides:[['A & B'],['C']],url:'https://huggingface.co/datasets/datamatters24/ringside-analytics/tree/61205b6'};const refs=forMatch(fixture,'A & B [Ringside 42]','C');assert.equal(refs.length,2);assert.equal(refs[0].direct,false);const q=new URL(refs[0].url).searchParams.get('q');assert.ok(q.includes('WrestleMania XX'));assert.ok(q.includes('2004-03-14'));assert.ok(q.includes('A & B'));assert.ok(!q.includes('[Ringside'));assert.ok(!refs.some(r=>r.url.includes('huggingface.co')));});
test('preserve original event and match links; label accurately',()=>{for(const [id,label] of [['1','Cagematch event results'],['111','Cagematch match']]){const url='https://www.cagematch.net/?id='+id+'&nr=123';const refs=forMatch({...m,url,sides:[['A'],['B']]},'A','B');assert.equal(refs[0].url,url);assert.equal(refs[0].label,label);assert.equal(refs[0].direct,true);assert.equal(refs[1].direct,false);}});
test('unsafe or missing source falls back to search',()=>{for(const url of ['javascript:alert(1)','',undefined])assert.equal(forMatch({...m,url,sides:[['A'],['B']]},'A','B')[0].direct,false);});
