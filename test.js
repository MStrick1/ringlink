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

// Run the real finder handlers with a tiny DOM fixture, without network or a browser.
test('random pairs hide all answer details until explicitly revealed',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function resetFinder('),end=html.indexOf('function updateGame()',start);
 assert.ok(start>=0&&end>start);
 const fixture="\nconst Arcade={phone:()=>false};const els=Object.fromEntries(['from','to','result','finderSubmit','finderForm','swap','random'].map(id=>[id,{value:'',textContent:'',hidden:false,children:[],replaceChildren(){this.children=[]},addEventListener(type,fn){this[type]=fn},nextElementSibling:{replaceChildren(){},classList:{add(){}}}}]));\nconst $=id=>els[id];let randomChallenge=false, pathCalls=0, rendered=0, msg='', chosen=['A','B'];\nconst graph={resolve:s=>s,path:(a,b)=>{pathCalls++;return [a,'X',b]}};\nconst pair=()=>chosen;\nconst message=(id,s)=>{msg=s};\nconst renderPath=(p,r)=>{rendered++;r.children=p};\n";
 const checks="\nfunction check(ok,label){if(!ok)throw Error(label)}\nels.from.value='Old';els.to.value='Pair';els.result.children=['old answer'];\nels.random.onclick();\ncheck(els.from.value==='A'&&els.to.value==='B','random fills names');\ncheck(els.result.hidden&&els.result.children.length===0&&pathCalls===0&&rendered===0,'no spoilers');\ncheck(els.finderSubmit.textContent==='Reveal answer','explicit reveal button');\nels.finderForm.onsubmit({preventDefault(){}});\ncheck(!els.result.hidden&&rendered===1&&pathCalls===1&&els.result.children.length===3,'reveal works');\nchosen=['C','D'];els.random.onclick();\ncheck(els.result.hidden&&els.result.children.length===0&&rendered===1,'new random hides old answer');\nels.swap.onclick();check(els.result.hidden&&els.from.value==='D'&&els.finderSubmit.textContent==='Reveal answer','swap keeps challenge hidden');\nels.from.input();check(els.result.hidden&&els.finderSubmit.textContent==='Find connection','manual edit restores normal lookup');\nels.finderForm.onsubmit({preventDefault(){}});check(rendered===2&&!els.result.hidden,'manual search works');\nreturn '7 finder interaction checks passed';\n";
 assert.equal(new Function(fixture+html.slice(start,end)+checks)(),'7 finder interaction checks passed');
});

const GamePairs=require('./game-pairs');
test('game endpoints are curated, alias-aware, distinct and connected; obscure guesses remain valid',()=>{const g=build({matches:[{...m,sides:[['Famous A'],['Obscure X']]},{...m,sides:[['Obscure X'],['Famous B']]},{...m,sides:[['Other'],['Obscure Y']]}],aliases:{'Famous A':['Alias A']}});const pool=GamePairs.pool(g,[['Alias A','Famous A'],['Famous A'],['Famous B'],['Missing']]);assert.deepEqual(pool,['Famous A','Famous B']);const p=GamePairs.choose(g,pool,()=>0);assert.equal(p.length,2);assert.equal(new Set(p).size,2);assert.ok(p.every(n=>pool.includes(n)));assert.equal(g.path(...p).length,3);assert.ok(g.edges('Famous A','Obscure X').length);assert.equal(GamePairs.choose(g,['Famous A','Other'],()=>0),null);assert.equal(GamePairs.choose(g,['Famous A'],()=>0),null);assert.equal(g.distancesFrom('Famous A',1).has('Famous B'),false);});
test('starter archive produces recognizable playable pairs',()=>{const g=build(require('./data.json')),pool=GamePairs.pool(g);assert.ok(pool.length>=10);for(let i=0;i<30;i++){const p=GamePairs.choose(g,pool);assert.ok(p&&p.every(n=>pool.includes(n)));assert.ok(g.path(...p).length<=7);}});

test('hint is one step on shortest available route, avoids used wrestlers, respects remaining moves',()=>{
 const g=build({matches:[['A','B'],['B','C'],['C','D'],['B','E'],['E','F'],['F','G'],['G','D']].map(s=>({...m,sides:s.map(n=>[n])}))});
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function nextHint('),end=html.indexOf('function updateGame()',start);
 const nextHint=new Function(html.slice(start,end)+';return nextHint')();
 assert.equal(nextHint(g,['A'],'D'),'B');
 assert.equal(nextHint(g,['A','B'],'D'),'C');
 assert.equal(nextHint(g,['C','B'],'D'),'E'); // Cannot go back to C.
 assert.equal(nextHint(g,['C','B'],'D',3),null); // Detour does not fit.
 assert.equal(nextHint(g,['D'],'D'),null);
 assert.deepEqual(g.path('A','D'),['A','B','C','D']);
});

test('autocomplete ignores artificial source ID suffixes but keeps disambiguation',()=>{
 const g=build({matches:[{...m,sides:[['Same Name [Ringside 4737]'],['Opponent']]},{...m,sides:[['Same Name [Ringside 123]'],['Ringside Wrestler']]}],aliases:{'Same Name [Ringside 4737]':['Same Name','Former Name']}});
 assert.deepEqual(g.search('Rings'),['Ringside Wrestler']);
 assert.deepEqual(g.search('Former Name'),['Same Name [Ringside 4737]']);
 assert.equal(g.search('Same Name').length,2);
 assert.equal(g.resolve('Same Name [Ringside 4737]'),'Same Name [Ringside 4737]');
});

const DatabaseReports=require('./database-reports');
test('duplicate report preserves exact source identities and cannot merge a wrestler with themself',()=>{
 const g=build({matches:[{...m,sides:[['AJ Styles [Ringside 498]'],['Opponent']]},{...m,sides:[['AJ Styles [Ringside 7618]'],['Opponent']]}],aliases:{'AJ Styles [Ringside 498]':['Alias']}});
 const fields={issue_type:'duplicate',wrestler:'Alias',merge_with:'AJ Styles [Ringside 7618]',details:''};
 const p=DatabaseReports.prepare(fields,g,{origin:'bundled',version:'archive/hash.bin',location:'autocomplete:from'});
 assert.equal(p.wrestler,'AJ Styles [Ringside 498]');
 assert.equal(p.wrestler_source_id,'498');assert.equal(p.merge_source_id,'7618');
 assert.equal(p.archive_version,'archive/hash.bin');
 assert.throws(()=>DatabaseReports.prepare({...fields,merge_with:'Alias'},g),/different/);
 assert.throws(()=>DatabaseReports.prepare({...fields,merge_with:'Missing'},g),/existing/);
 assert.equal(g.roster.length,3);
});
test('match and missing-match reports carry context without requiring existing names',()=>{
 const p=DatabaseReports.prepare({issue_type:'incorrect-match',wrestler:'A',details:'Wrong opponent'},null,{match:{...m,id:'ringside-7',sides:[['A'],['B']]},from:'A',to:'B'});
 assert.equal(p.match_id,'ringside-7');assert.equal(JSON.parse(p.match_context).to,'B');
 assert.throws(()=>DatabaseReports.prepare({issue_type:'missing-match',details:''},null),/describe/);
 assert.equal(DatabaseReports.prepare({issue_type:'missing-match',wrestler:'Not in archive',details:'Match on 2020-01-01'},null).wrestler,'Not in archive');
});
test('Netlify form is statically detectable and declares every submitted field',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const form=html.match(/<form id="reportForm"[\s\S]*?<\/form>/)[0];
 assert.match(form,/data-netlify="true"/);assert.match(form,/name="database-report"/);
 const payload=DatabaseReports.prepare({issue_type:'other',details:'Example'},null);
 for(const name of Object.keys(payload))assert.ok(form.includes('name="'+name+'"'),name);
});

const Challenges=require('./challenges');
test('fixed daily schedule: UTC dates, distinct pairs, valid starter graph paths',()=>{
 assert.equal(Challenges.today(new Date('2026-12-03T23:59:59Z')),'2026-12-03');
 assert.equal(Challenges.today(new Date('2026-12-04T00:00:00Z')),'2026-12-04');
 assert.equal(Challenges.daily('2026-12-03').number,1);
 assert.equal(Challenges.daily('2026-12-04').number,2);
 assert.equal(Challenges.daily('2026-02-30'),null);
 assert.equal(Challenges.daily('2026-12-02'),null);
 const g=build(require('./data.json')),seen=new Set();
 for(const pair of Challenges.schedule){assert.ok(Challenges.resolve(g,pair));const k=pair.slice().sort().join('|');assert.ok(!seen.has(k));seen.add(k);}
 assert.notDeepEqual(Challenges.daily('2026-12-03').pair,Challenges.daily('2026-12-04').pair);
});
test('challenge validation rejects missing, identical and over-six endpoints',()=>{
 const g=build({matches:Array.from({length:7},(_,i)=>({...m,sides:[[String(i)],[String(i+1)]]}))});
 assert.equal(Challenges.resolve(g,['0','7']),null);
 assert.equal(Challenges.resolve(g,['0','0']),null);
 assert.equal(Challenges.resolve(g,['0','Missing']),null);
 assert.equal(Challenges.resolve(g,['0','6']).best,6);
});
test('daily save validates chain and restores outcomes',()=>{
 const g=build({matches:[{...m,sides:[['A'],['B']]},{...m,sides:[['B'],['C']]}]});
 const state={chain:['A','B','C'],outcome:'solved',hints:1,best:2};
 assert.deepEqual(Challenges.validSave(state,g,['A','C']),{...state,hintEdges:[],hintHistoryComplete:false});
 assert.equal(Challenges.validSave({...state,chain:['A','C']},g,['A','C']),null);
 assert.equal(Challenges.validSave({...state,outcome:'playing'},g,['A','C']),null);
 assert.equal(Challenges.validSave({...state,hints:-1},g,['A','C']),null);
});
test('shared results are spoiler-free and distinguish reveals from solves',()=>{
 const c={mode:'daily',number:1,pair:['A','C']},link='https://example.com/?mode=daily&day=2026-12-03';
 const s=Challenges.resultText(c,{moves:2,outcome:'solved',hints:1,best:2},link);
 assert.match(s,/Daily #001/);assert.match(s,/Solved in 2 connections/);assert.match(s,/Hints used: 1/);
 assert.ok(s.endsWith(link));assert.ok(!s.includes('A → B → C'));
 assert.match(Challenges.resultText(c,{moves:0,outcome:'revealed',hints:0,best:2},link),/Solution revealed after 0 connections/);
});

test('chain motif has exactly one symbol per move plus separate outcome',()=>{
 assert.equal(Challenges.resultMotif({moves:3,outcome:'solved',best:3,hints:0}),'🔗—🔗—🔗  |  🏆');
 assert.equal(Challenges.resultMotif({moves:4,outcome:'solved',best:3,hints:1,assisted:[false,true,false,false]}),'🔗—💡—🔗—🔗  |  🏁');
 assert.equal(Challenges.resultMotif({moves:2,outcome:'solved',best:2,hints:1,assisted:[false,true]}),'🔗—💡  |  🏁');
 assert.equal(Challenges.resultMotif({moves:3,outcome:'solved',best:2,hints:0}),'🔗—🔗—🔗  |  🏁');
 assert.equal(Challenges.resultMotif({moves:6,outcome:'failed',best:3,hints:0}),'🔗—🔗—🔗—🔗—🔗—🔗  |  ❌');
 assert.equal(Challenges.resultMotif({moves:0,outcome:'revealed',best:3,hints:0}),'🏳️');
 assert.equal(Challenges.resultMotif({moves:2,outcome:'revealed',best:3,hints:1,assisted:[true,false]}),'💡—🔗  |  🏳️');
});
test('hint assistance is tied to exposed directed connections, not clicks or move positions',()=>{
 let history=Challenges.rememberHint([],'A','B');
 history=Challenges.rememberHint(history,'A','B'); // repeated request
 assert.deepEqual(history,[['A','B']]);
 assert.deepEqual(Challenges.hintedMoves(['A','D','B'],history),[false,false]); // different route
 assert.deepEqual(Challenges.hintedMoves(['A','B','C'],history),[true,false]);
 assert.deepEqual(Challenges.hintedMoves(['A'],history),[]); // undo
 assert.deepEqual(Challenges.hintedMoves(['A','B'],history),[true]); // re-add
 assert.deepEqual(Challenges.hintedMoves(['B','A'],history),[false]); // direction matters
});
test('saved daily hint history survives reload and legacy hints remain unknown',()=>{
 const g=build({matches:[{...m,sides:[['A'],['B']]},{...m,sides:[['B'],['C']]}]});
 const state={chain:['A','B','C'],outcome:'solved',hints:1,best:2,hintEdges:[['B','C']],hintHistoryComplete:true};
 assert.deepEqual(Challenges.validSave(state,g,['A','C']),state);
 const old=Challenges.validSave({chain:state.chain,outcome:state.outcome,hints:1,best:2},g,['A','C']);
 assert.equal(old.hintHistoryComplete,false);
 assert.equal(Challenges.resultMotif({moves:2,outcome:'solved',hints:1,best:2,hintHistoryComplete:false}),'❔—❔  |  🏁');
 const clean=Challenges.validSave({chain:state.chain,outcome:'solved',hints:0,best:2},g,['A','C']);
 assert.equal(clean.hintHistoryComplete,true);
 const bad=Challenges.validSave({...state,hintEdges:[['A','C']]},g,['A','C']);
 assert.equal(bad.hintHistoryComplete,false);assert.deepEqual(bad.hintEdges,[]);
});


const PlayerRecords=require('./player-records');
function memoryStorage(){
 const data=new Map();return {get length(){return data.size;},key:i=>[...data.keys()][i]??null,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))};
}
test('existing daily saves count once, incomplete and malformed saves do not count as completed',()=>{
 const store=memoryStorage(),d=PlayerRecords.DAILY;
 const save=(day,s)=>store.setItem(d+day,JSON.stringify(s));
 save('2026-12-03',{chain:['A','B','C'],outcome:'solved',best:2,hints:0});
 save('2026-12-04',{chain:['A'],outcome:'revealed',best:3,hints:0});
 save('2026-12-05',{chain:['A','B'],outcome:'playing',best:2,hints:1});
 save('2026-12-06',{chain:['A','B','C','D','E','F','G'],outcome:'failed',best:3,hints:0});
 save('2026-12-08',{chain:['A','B'],outcome:'solved',best:1,hints:0});
 store.setItem(d+'2026-12-07','bad json');
 const records=PlayerRecords.read(store,'2026-12-07','2026-12-03');
 assert.equal(records.daily.size,4);
 assert.deepEqual(PlayerRecords.summarize(records.daily.values()),{played:3,wins:1,winRate:33,perfect:1,average:2,distribution:[0,1,0,0,0,0],failed:1,revealed:1});
 assert.equal(PlayerRecords.status(records.daily.get('2026-12-05')).action,'Resume');
 assert.equal(PlayerRecords.status(records.daily.get('2026-12-07')).action,'Play');
});
test('daily streaks handle gaps, current day grace, losses and catch-up',()=>{
 const win={outcome:'solved'},loss={outcome:'failed'},d=new Map([['2026-12-03',win],['2026-12-04',win],['2026-12-06',win]]);
 assert.deepEqual(PlayerRecords.streaks(d,'2026-12-07'),{current:1,best:2});
 d.set('2026-12-05',win);
 assert.deepEqual(PlayerRecords.streaks(d,'2026-12-07'),{current:4,best:4});
 d.set('2026-12-07',loss);
 assert.deepEqual(PlayerRecords.streaks(d,'2026-12-07'),{current:0,best:4});
 assert.deepEqual(PlayerRecords.streaks(d,'2026-12-09'),{current:0,best:4});
});
test('random completion is idempotent and separate from daily records',()=>{
 const store=memoryStorage(),win={outcome:'solved',moves:3,best:3,hints:1};
 assert.equal(PlayerRecords.saveRandom(store,'a',win),true);
 assert.equal(PlayerRecords.saveRandom(store,'a',win),true);
 assert.equal(PlayerRecords.saveRandom(store,'b',{outcome:'playing',moves:2,best:3,hints:0}),false);
 assert.equal(PlayerRecords.saveRandom(store,'c',{outcome:'revealed',moves:0,best:2,hints:0}),true);
 const r=PlayerRecords.read(store,'2026-12-07','2026-12-03');
 assert.equal(r.daily.size,0);assert.equal(r.random.length,2);
 assert.equal(PlayerRecords.summarize(r.random).winRate,50);
 assert.equal(PlayerRecords.summarize(r.random).perfect,0);
 assert.equal(PlayerRecords.saveRandom(null,'d',win),false);
});
test('history pagination is newest first, bounded at epoch and never future',()=>{
 const first=PlayerRecords.historyPage('2026-12-20','2026-12-03');
 assert.equal(first.pages,2);assert.equal(first.days.length,14);assert.equal(first.days[0],'2026-12-20');
 const last=PlayerRecords.historyPage('2026-12-20','2026-12-03',99);
 assert.equal(last.page,1);assert.equal(last.days.at(-1),'2026-12-03');assert.equal(last.days.length,4);
 assert.deepEqual(PlayerRecords.historyPage('2026-12-02','2026-12-03').days,[]);
 assert.equal(PlayerRecords.shift('2027-01-01',-1),'2026-12-31');
});


test('random challenge settings validate and persist independently of daily saves',()=>{
 const store=memoryStorage();
 assert.deepEqual(GamePairs.settings(null),{tier:'fan',minimum:2});
 assert.deepEqual(GamePairs.settings({tier:'__proto__',minimum:7}),{tier:'fan',minimum:2});
 assert.deepEqual(GamePairs.saveSettings(store,{tier:'hardcore',minimum:4}),{tier:'hardcore',minimum:4});
 assert.deepEqual(GamePairs.loadSettings(store),{tier:'hardcore',minimum:4});
 assert.deepEqual(GamePairs.loadSettings(null),{tier:'fan',minimum:2});
});
test('curated pools use archive aliases and keep endpoint restrictions separate from allowed guesses',()=>{
 const g=build({matches:[['Steve Austin','Intermediate'],['Intermediate','John Cena'],['Intermediate','Nick Gage'],['Intermediate','Terry Funk'],['Intermediate','Unknown Person']].map(s=>({...m,sides:s.map(n=>[n])})),aliases:{'Steve Austin':['Stone Cold Steve Austin']}});
 assert.deepEqual(GamePairs.tierPool(g,'casual'),['Steve Austin','John Cena']);
 assert.ok(GamePairs.tierPool(g,'fan').includes('Terry Funk'));
 assert.ok(GamePairs.tierPool(g,'hardcore').includes('Nick Gage'));
 assert.ok(!GamePairs.tierPool(g,'hardcore').includes('John Cena'));
 assert.deepEqual(GamePairs.tierPool(g,'anything'),g.roster);
 const pair=GamePairs.chooseConfigured(g,GamePairs.tierPool(g,'casual'),2,()=>0);
 assert.ok(pair&&g.path(...pair).includes('Intermediate'));
 assert.equal(GamePairs.chooseConfigured(g,GamePairs.tierPool(g,'casual'),3,()=>0),null);
});
test('configured generator honors exact lower bound and six-move maximum, even on failure',()=>{
 const g=build({matches:Array.from({length:7},(_,i)=>({...m,sides:[[String(i)],[String(i+1)]]}))});
 for(const minimum of [1,2,3,4]){
  const pair=GamePairs.chooseConfigured(g,g.roster,minimum,()=>0);
  const distance=g.path(...pair).length-1;
  assert.ok(distance>=minimum&&distance<=6);
 }
 assert.equal(GamePairs.chooseConfigured(g,['0','1'],2,()=>0),null);
 assert.equal(GamePairs.chooseConfigured(g,['0','7'],1,()=>0),null);
 assert.equal(GamePairs.chooseConfigured(g,['0','4'],4,()=>0).length,2);
 let searches=0;const fake={distancesFrom(){searches++;return new Map();}};
 assert.equal(GamePairs.chooseConfigured(fake,g.roster,4,()=>0,3),null);
 assert.equal(searches,3);
});
test('starter archive supports default and both curated specialty modes without changing daily schedule',()=>{
 const g=build(require('./data.json'));
 for(const tier of ['casual','fan','hardcore','anything']){
  const roster=GamePairs.tierPool(g,tier);
  assert.ok(roster.length>=2);
  const pair=GamePairs.chooseConfigured(g,roster,2,()=>0,roster.length);
  assert.ok(pair&&pair.every(n=>roster.includes(n)));
  assert.ok(g.path(...pair).length>=3&&g.path(...pair).length<=7);
 }
 assert.equal(Challenges.daily('2026-12-03').number,1);
});


const ReleaseNotes=require('./release-notes');
test('changelog version matches package and entries are newest first',()=>{
 const notes=require('./changelog.json'),{version}=require('./package.json');
 assert.doesNotThrow(()=>ReleaseNotes.validate(notes,version));
 assert.throws(()=>ReleaseNotes.validate(notes,'9.9.9'),/match package/);
 assert.throws(()=>ReleaseNotes.validate([notes[0],notes[0]],version),/unique and newest/);
 assert.throws(()=>ReleaseNotes.validate([...notes].reverse(),version),/match package/);
});
test('changelog renders all milestones with escaped content and preview labels only on previews',()=>{
 const fixture=[{version:'0.5.0',title:'Title <script>',changes:[{type:'Added',text:'A & B <img>'}]}];
 const preview=ReleaseNotes.render(fixture,'0.5.0','branch-deploy');
 assert.match(preview,/v0\.5\.0/);assert.match(preview,/Development preview/);
 assert.match(preview,/&lt;script&gt;/);assert.match(preview,/A &amp; B &lt;img&gt;/);
 assert.doesNotMatch(preview,/<script>|<img>/);
 assert.doesNotMatch(ReleaseNotes.render(fixture,'0.5.0','production'),/Development preview/);
 const html=ReleaseNotes.render(require('./changelog.json'),require('./package.json').version);
 assert.match(html,/v0\.4\.0/);assert.match(html,/v0\.3\.0/);
});
test('static footer contains exactly one changelog injection point',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 assert.equal(html.match(/<!--CHANGELOG-->/g).length,1);
 assert.match(html,/<footer[\s\S]*?<!--CHANGELOG--><\/footer>/);
});


test('wrestler profiles count unique opponents and retained records without counting teammates or excluded matches',()=>{
 const g=build({matches:[{...m,date:'2001-01-01',sides:[['A','Teammate'],['B','C']]},{...m,date:'2005-06-02',sides:[['A'],['B']]},{...m,date:'2007-01-01',kind:'Royal Rumble',sides:[['A'],['Z']]}],aliases:{A:['Old A','Old A'],B:['Other B']}});
 assert.deepEqual(g.profile('Old A'),{name:'A',aliases:['Old A'],opponentCount:2,recordCount:2,firstYear:2001,lastYear:2005});
 assert.deepEqual(g.opponents('A'),[{name:'B',recordCount:2},{name:'C',recordCount:1}]);
 assert.deepEqual(g.opponents('A','Other B'),[{name:'B',recordCount:2}]);
 assert.equal(g.edges('A','Teammate').length,0);
 assert.equal(g.profile('Missing'),null);
 assert.deepEqual(g.opponents('Missing'),[]);
 assert.equal(g.profile(null),null);
});
test('profiles preserve disambiguated identities and handle unknown date formats',()=>{
 const g=build({matches:[{...m,date:'unknown',sides:[['Same [Ringside 1]'],['B']]},{...m,date:'2010-01-01',sides:[['Same [Ringside 2]'],['C']]}],aliases:{'Same [Ringside 1]':['Same'],'Same [Ringside 2]':['Same']}});
 assert.equal(g.profile('Same'),null);
 assert.equal(g.profile('Same [Ringside 1]').firstYear,null);
 assert.equal(g.profile('Same [Ringside 2]').firstYear,2010);
 assert.deepEqual(g.opponents('B','Same'),[{name:'Same [Ringside 1]',recordCount:1}]);
});
test('profile access is blocked inside unfinished game view but available in finder or after finish',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function profileAllowed()'),end=html.indexOf('function profileNameButton',start);
 const allowed=new Function('$','finished','target',html.slice(start,end)+';return profileAllowed()');
 const view=hidden=>()=>({classList:{contains:()=>hidden}});
 assert.equal(allowed(view(false),false,'B'),false);
 assert.equal(allowed(view(false),true,'B'),true);
 assert.equal(allowed(view(true),false,'B'),true);
 assert.equal(allowed(view(false),false,null),true);
});


const {auditDaily,requireCoverage}=require('./release-audit');
test('release audit verifies every scheduled starter matchup and reports unavailable pairs without changing schedule',()=>{
 const g=build(require('./data.json')),r=auditDaily(g);
 assert.equal(r.total,Challenges.schedule.length);assert.equal(r.playable,r.total);
 assert.equal(r.distribution.reduce((a,b)=>a+b,0),r.total);
 assert.doesNotThrow(()=>requireCoverage(r));
 const miss=auditDaily(g,[Challenges.schedule[0],['No such wrestler','Ric Flair']]);
 assert.equal(miss.playable,1);assert.deepEqual(miss.unavailable,[{number:2,pair:['No such wrestler','Ric Flair']}]);
 assert.throws(()=>requireCoverage(miss),/coverage incomplete/);
});
test('post-failure solution does not replace the recorded attempt or outcome',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf("$('showFailedRoute').onclick="),end=html.indexOf('function challengeLink(',start);
 const fixture="const els={showFailedRoute:{hidden:false},failedRouteResult:{hidden:true}};const $=id=>els[id];let gameOutcome='failed',gamePath=['A','B','C','D','E','F','G'],target='Z';const graph={path:()=>['A','X','Z']};const renderPath=(p,el)=>el.route=p;";
 const result=new Function(fixture+html.slice(start,end)+";els.showFailedRoute.onclick();return {outcome:gameOutcome,chain:gamePath,route:els.failedRouteResult.route,hidden:els.failedRouteResult.hidden};")();
 assert.deepEqual(result,{outcome:'failed',chain:['A','B','C','D','E','F','G'],route:['A','X','Z'],hidden:false});
});
test('random generation is deferred until first entry into game view and does not reset on tab switches',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function tab(game)'),end=html.indexOf("$('finderTab').onclick",start);
 const fixture="const $=()=>({classList:{toggle(){}}});const closeAllAutocomplete=()=>{};const graph={};let gameInitialized=false,calls=0;const newGame=()=>{calls++;gameInitialized=true;};";
 const n=new Function(fixture+html.slice(start,end)+";tab(false);if(calls!==0)throw Error('finder generated game');tab(true);tab(false);tab(true);return calls;")();
 assert.equal(n,1);
});


test('decluttered game actions follow current state and retain secondary features',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function syncGameActions()'),end=html.indexOf('function resetFailedRoute()',start);
 const run=new Function('archiveOrigin','target','finished',"const els=Object.fromEntries(['gameForm','challengeShare','shareResult','shareChallenge','reveal'].map(n=>[n,{}]));const $=id=>els[id];"+html.slice(start,end)+";syncGameActions();return Object.fromEntries(Object.entries(els).map(([k,v])=>[k,v.hidden]));");
 assert.deepEqual(run('bundled','B',false),{gameForm:false,challengeShare:true,shareResult:true,shareChallenge:false,reveal:false});
 assert.deepEqual(run('bundled','B',true),{gameForm:true,challengeShare:false,shareResult:false,shareChallenge:false,reveal:true});
 assert.deepEqual(run('custom','B',true),{gameForm:true,challengeShare:true,shareResult:true,shareChallenge:true,reveal:true});
 assert.deepEqual(run('bundled',null,true),{gameForm:true,challengeShare:true,shareResult:true,shareChallenge:true,reveal:true});
 const menu=html.match(/<details class="game-more"[\s\S]*?<\/details>/)[0];
 for(const id of ['openRecord','openHistory','newGame','shareChallenge','reveal'])assert.ok(menu.includes('id="'+id+'"'));
});
test('connection paths show compact evidence and retain match links on expansion',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function renderPath('),end=html.indexOf('function pair()',start);
 const fixture="const Arcade={badge:n=>make('span',n),eventTitle:(el,p,e)=>el.append(p,e)};const make=(tag,txt,cls)=>({tag,txt,cls,children:[],open:false,append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},addEventListener(k,f){this[k]=f}});const graph={edges:()=>Array.from({length:12},()=>({promotion:'P',event:'E',date:'2001-01-01',kind:'Singles',sides:[['A'],['B']]}))};const profileNameButton=n=>make('button',n);const reportButton=()=>make('button','flag');const finished=false;let links=0;const appendMatchLinks=()=>links++;";
 const result=new Function(fixture+html.slice(start,end)+";const root=make('div');renderPath(['A','B'],root,false);const d=root.children[1];if(d.tag!=='details'||d.open||links!==0)throw Error('not compact');d.open=true;d.toggle();if(links!==10)throw Error('missing evidence');const body=d.children[1];body.children.at(-1).remove=()=>body.children.pop();body.children.at(-1).onclick();if(links!==12)throw Error('missing remaining records');return root.children.length;")();
 assert.equal(result,3);
});


const {compute:computeRankings}=require('./connection-rankings');
test('exact rankings use unique opposing edges, largest component and competition ties',()=>{
 const g=build({matches:[['A','B'],['B','C'],['C','D'],['A','B'],['X','Y']].map((pair,i)=>({...m,id:String(i),sides:pair.map(x=>[x])}))});
 const r=computeRankings(g);
 assert.equal(r.rosterSize,6);assert.equal(r.largestSize,4);assert.equal(r.componentCount,2);
 assert.deepEqual(r.direct.map(x=>[x.name,x.opponents,x.rank]),[['B',2,1],['C',2,1],['A',1,3],['D',1,3],['X',1,3],['Y',1,3]]);
 assert.deepEqual(r.central.map(x=>[x.name,x.distanceSum,x.rank]),[['B',4,1],['C',4,1],['A',6,3],['D',6,3]]);
 assert.deepEqual(r.diameter,{pair:['A','D'],distance:3});
});
test('rankings use unbounded distances, exclude teammates and battle royals',()=>{
 const g=build({matches:[...Array.from({length:8},(_,i)=>({...m,sides:[[String(i)],[String(i+1)]]})),{...m,sides:[['T','U'],['0','1']]},{...m,kind:'Royal Rumble',sides:[['0'],['8']]}]});
 const r=computeRankings(g);assert.equal(r.diameter.distance,8);assert.equal(g.neighbors('T').includes('U'),false);
 assert.equal(r.direct.find(x=>x.name==='T').opponents,2);
 assert.ok(r.central.every(x=>x.distanceSum===[...g.distancesFrom(x.name,Infinity).values()].reduce((a,b)=>a+b,0)));
});
test('rankings handle empty graphs and equal-size components',()=>{
 const empty=computeRankings(build({matches:[]}));assert.equal(empty.diameter,null);assert.deepEqual(empty.central,[]);
 const r=computeRankings(build({matches:[{...m,sides:[['C'],['D']]},{...m,sides:[['A'],['B']]}]}));
 assert.deepEqual(r.central.map(x=>x.name),['A','B']);assert.deepEqual(r.diameter,{pair:['A','B'],distance:1});
});
test('ranking UI verifies archive identity and lazy loading',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function validRankings('),end=html.indexOf('async function loadRankings()',start);
 const check=new Function('ARCHIVE','graph','r',html.slice(start,end)+';return !!validRankings(r)');
 const r={version:2,archiveHash:'abc',rosterSize:2,edgeCount:1,largestSize:2,direct:[{},{}],central:[{},{}],profiles:[{},{}],network:{distribution:[1,0,0,0,0,0,0]},records:{}};
 assert.equal(check({hash:'abc'},{roster:{length:2},edgeCount:1},r),true);
 assert.equal(check({hash:'xyz'},{roster:{length:2},edgeCount:1},r),false);
 assert.match(html,/fetch\(new URL\(ARCHIVE\.rankings,document\.baseURI\)/);
 assert.match(html,/id="openRankings"/);
});


test('network stats count unordered pairs across components and include unreachable pairs',()=>{
 const g=build({matches:[['A','B'],['B','C'],['C','D'],['X','Y']].map(pair=>({...m,sides:pair.map(x=>[x])}))});
 const r=computeRankings(g);
 assert.deepEqual(r.network,{totalPairs:15,reachablePairs:7,unreachablePairs:8,withinSix:7,totalDistance:11,distribution:[4,2,1,0,0,0,0],componentSizes:[4,2]});
 assert.deepEqual(r.records.globalDiameter,{pair:['A','D'],distance:3});
 assert.deepEqual(r.records.mostIsolated.map(x=>x.name),['A','D']);
 assert.deepEqual(r.profiles.find(p=>p.name==='A'),{name:'A',componentSize:4,distanceSum:6,maxDistance:3,distribution:[1,1,1,0,0,0,0],directRank:3,centralRank:3});
 assert.equal(r.profiles.find(p=>p.name==='X').centralRank,null);
 assert.equal(r.records.bridge.name,'B');assert.equal(r.records.bridge.raw,2);
 assert.ok(Math.abs(r.records.bridge.score-2/3)<1e-12);
 assert.deepEqual(r.records.mutual,{pair:['A','C'],count:1});
});
test('bridge splits credit among equally short paths, mutual opponents count distinct neighbors',()=>{
 const g=build({matches:[['A','B'],['B','C'],['C','D'],['D','A'],['A','B']].map(pair=>({...m,sides:pair.map(x=>[x])}))});
 const r=computeRankings(g);
 assert.equal(r.records.bridge.raw,0.5);assert.equal(r.records.bridge.name,'A');
 assert.deepEqual(r.records.mutual,{pair:['A','C'],count:2});
 assert.deepEqual(r.network.distribution,[4,2,0,0,0,0,0]);
});
test('distance distributions agree with independent BFS, including seven-plus distances',()=>{
 const g=build({matches:[...Array.from({length:8},(_,i)=>({...m,sides:[[String(i)],[String(i+1)]]})),{...m,sides:[['X'],['Y']]}]});
 const r=computeRankings(g),bins=Array(7).fill(0);let sum=0;
 for(const [i,name] of g.roster.entries()){
  const distances=g.distancesFrom(name,Infinity),p=r.profiles.find(p=>p.name===name);
  assert.equal(p.componentSize,distances.size);
  assert.equal(p.distanceSum,[...distances.values()].reduce((a,b)=>a+b,0));
  for(const [other,d] of distances)if(g.roster.indexOf(other)>i){bins[Math.min(d,7)-1]++;sum+=d;}
 }
 assert.deepEqual(r.network.distribution,bins);assert.equal(r.network.totalDistance,sum);assert.equal(r.network.withinSix,34);
 assert.equal(r.records.globalDiameter.distance,8);
});
test('statistics dashboard keeps rankings secondary and profiles load on expansion',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 assert.match(html,/id="rankingDrilldown"><summary>Explore full rankings/);
 assert.match(html,/id="profileNetwork" hidden/);
 assert.match(html,/profileNetwork'\)\.addEventListener\('toggle'/);
 assert.match(html,/if\(name!==selectedProfile\|\|archiveOrigin!==/);
});


test('statistics record pairs contain distinct clickable names and semantic separators',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 const start=html.indexOf('function recordNames('),end=html.indexOf('function renderNetwork(',start);
 const run=new Function('names','separator',"const make=(tag,text,cls)=>({tag,text,cls,children:[],append(...nodes){this.children.push(...nodes);}});const networkProfileButton=name=>make('button',name);"+html.slice(start,end)+";return recordNames(names,separator).children.map(n=>[n.tag,n.text]);");
 assert.deepEqual(run(['Aerial Monroe','Bobby Hunt'],'→'),[['button','Aerial Monroe'],['span','→'],['button','Bobby Hunt']]);
 assert.deepEqual(run(['Jeff Hardy','Matt Hardy'],'&'),[['button','Jeff Hardy'],['span','&'],['button','Matt Hardy']]);
 assert.deepEqual(run(['Matt Hardy']),[['button','Matt Hardy']]);
 assert.ok(html.includes("diameter.pair,'→'"));assert.ok(html.includes("mutual.pair,'&'"));
});
test('statistics and explorer dialogs retain persistent close controls and rankings shortcut',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 assert.match(html,/#rankingsDialog>\.record-heading,#profileDialog>\.record-heading\{position:sticky;top:0/);
 assert.match(html,/id="jumpRankings"/);assert.match(html,/rankingDrilldown'\)\.open=true/);
 assert.match(html,/rankingsDialog'\)\.scrollTop=0/);
 assert.match(html,/profileDialog'\)\.scrollTop=0/);
 assert.match(html,/id="profileSearchToggle" class="utility" hidden/);
});


test('incorrectly merged wrestler report identifies existing combined profile and requires a description',()=>{
 const g=build({matches:[{...m,sides:[['Tiger Mask [Ringside 42]'],['Opponent']]}],aliases:{'Tiger Mask [Ringside 42]':['Tiger Mask']}});
 const fields={issue_type:'incorrectly-merged',wrestler:'Tiger Mask',merge_with:'Opponent',details:'Two performers under one mask; compare 1982 and 2022 matches.'};
 const p=DatabaseReports.prepare(fields,g,{origin:'bundled',version:'archive/hash.bin',location:'wrestler-profile',match:{...m,id:'ringside-7'}});
 assert.equal(p.wrestler,'Tiger Mask [Ringside 42]');assert.equal(p.wrestler_source_id,'42');
 assert.equal(p.issue_type,'incorrectly-merged');assert.equal(p.merge_with,'');assert.equal(p.merge_source_id,'');
 assert.equal(p.match_id,'ringside-7');assert.equal(p.archive_version,'archive/hash.bin');
 assert.throws(()=>DatabaseReports.prepare({...fields,details:''},g),/describe/);
 assert.throws(()=>DatabaseReports.prepare({...fields,wrestler:'Missing'},g),/combined wrestler/);
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/template.html'),'utf8');
 assert.match(html,/<option value="incorrectly-merged">Incorrectly merged wrestlers/);
 assert.match(html,/Which people were incorrectly combined/);
});


const PlotTwist=require('./plot-twist'),plotBank=require('./plot-twist-questions.json');
test('Plot Twist uses reviewed questions, distinct choices and five unique rounds',()=>{
 assert.ok(PlotTwist.validate(plotBank).length>=162);
 const original=JSON.stringify(plotBank),s=PlotTwist.start(plotBank,()=>0.37);
 assert.equal(s.rounds.length,5);assert.equal(new Set(s.rounds.map(q=>q.id)).size,5);
 assert.ok(s.rounds.every(q=>q.choices.length===4&&new Set(q.choices).size===4&&q.choices.includes(q.answer)));
 assert.equal(JSON.stringify(plotBank),original);
});
test('Plot Twist rotates unseen questions across games and avoids back-to-back repeats',()=>{
 const all=new Set(),rng=()=>0.37;let history=[],previous=[];
 const wholeGames=Math.floor(plotBank.length/5);
 for(let i=0;i<wholeGames+4;i++){
  const state=PlotTwist.start(plotBank,rng,history);
  const ids=state.rounds.map(q=>q.id);
  assert.equal(ids.length,5);assert.equal(new Set(ids).size,5);
  assert.ok(ids.every(id=>!previous.includes(id)));
  if(i<wholeGames)assert.ok(ids.every(id=>!all.has(id)));
  if(i===wholeGames){
   const remaining=plotBank.filter(q=>!all.has(q.id)).map(q=>q.id);
   assert.deepEqual(new Set(ids.slice(0,remaining.length)),new Set(remaining));
   assert.equal(state.seenIds.length,5);
  }
  for(const id of ids)all.add(id);
  previous=ids;history=state.seenIds;
 }
 assert.equal(all.size,plotBank.length);
});
test('Plot Twist handles saved history, outdated IDs and small bank boundaries',()=>{
 const rng=()=>0.37,small=plotBank.slice(0,8);
 const first=PlotTwist.start(small,rng);
 const input=['deleted-question',...first.seenIds,first.seenIds[0],null];
 const second=PlotTwist.start(small,rng,input);
 assert.ok(small.filter(q=>!first.seenIds.includes(q.id)).every(q=>second.rounds.some(r=>r.id===q.id)));
 assert.equal(new Set(second.rounds.map(q=>q.id)).size,5);
 assert.equal(second.seenIds.length,5);
 assert.equal(input.length,8);
 assert.deepEqual(PlotTwist.start(small,rng,{}),first);
 assert.equal(PlotTwist.start(small.slice(0,5),rng,first.seenIds).rounds.length,5);
});
test('Plot Twist keeps history in local browser storage with a safe fallback',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'frontend/plot-twist.html'),'utf8');
 assert.match(html,/localStorage.getItem\(historyKey\)/);
 assert.match(html,/PlotTwist.start\(BANK,Math.random,seenIds\)/);
 assert.match(html,/localStorage.setItem\(historyKey,JSON.stringify\(seenIds\)\)/);
});
test('Plot Twist score and spoiler-free result handle wrong answers and completion',()=>{
 let s=PlotTwist.start(plotBank,()=>0.37);assert.equal(PlotTwist.result(s),null);
 assert.equal(PlotTwist.answer(s,'not a choice'),s);
 for(const [i,q] of s.rounds.entries())s=PlotTwist.answer(s,i===1?q.choices.find(a=>a!==q.answer):q.answer);
 assert.equal(PlotTwist.score(s),4);assert.equal(PlotTwist.answer(s,'extra'),s);
 assert.equal(PlotTwist.result(s),'RingLink · Plot Twist\n🟩⬛🟩🟩🟩\n4/5');
 assert.ok(!s.rounds.some(q=>PlotTwist.result(s).includes(q.answer)));
});
test('Plot Twist rejects duplicate or invalid question data',()=>{
 assert.throws(()=>PlotTwist.validate([...plotBank,plotBank[0]]),/Invalid reviewed question/);
 assert.throws(()=>PlotTwist.validate(plotBank.slice(0,4)),/Not enough/);
 assert.throws(()=>PlotTwist.validate([{...plotBank[0],choices:['a','b','c','d']},...plotBank.slice(1)]),/Invalid reviewed question/);
 for(const source of ['https://www.wwe.com.evil.example/article','http://www.wwe.com/article','https://user@www.wwe.com/article','https://www.wwe.com/','javascript:alert(1)','not a url']){
  assert.throws(()=>PlotTwist.validate([{...plotBank[0],source},...plotBank.slice(1)]),/Invalid reviewed question/);
 }
 assert.ok(plotBank.some(q=>q.source.startsWith('https://www.allelitewrestling.com/')));
 assert.equal(new Set(plotBank.map(q=>q.clue.toLowerCase())).size,plotBank.length);
 assert.ok(plotBank.every(q=>!q.clue.toLowerCase().includes(q.answer.toLowerCase())));

});


const NeverSayNever=require('./never-say-never'),{buildBank:neverBank}=require('./never-say-never-bank');
test('Never Say Never bank uses only valid direct opposing-side edges as positives',()=>{
 const g=build({matches:[{...m,sides:[['Alpha','Beta'],['Gamma','Delta']]},{...m,sides:[['Alpha'],['Epsilon']]},{...m,sides:[['Beta'],['Epsilon']]},{...m,kind:'Royal Rumble',sides:[['Gamma'],['Delta']]}]});
 const names=g.roster.map(n=>[n]),bank=neverBank(g,names,'fixture');
 assert.equal(bank.archiveHash,'fixture');assert.ok(bank.questions.some(q=>q.documented));assert.ok(bank.questions.some(q=>!q.documented));
 for(const q of bank.questions)assert.equal(q.documented,g.edges(...q.pair).length>0);
 assert.equal(bank.questions.find(q=>q.pair.join('/')==='Alpha/Beta').documented,false);
 assert.equal(bank.questions.find(q=>q.pair.join('/')==='Delta/Gamma').documented,false);
 assert.deepEqual(neverBank(g,names,'fixture'),bank);
});
test('Never Say Never rounds are unique, mixed and score only valid answers',()=>{
 const g=build(require('./data.json')),bank=neverBank(g,require('./game-pairs').names,'starter');
 let s=NeverSayNever.start(bank,()=>0.43);
 assert.equal(s.rounds.length,10);assert.equal(new Set(s.rounds.map(q=>JSON.stringify(q.pair))).size,10);
 assert.ok(s.rounds.some(q=>q.documented)&&s.rounds.some(q=>!q.documented));
 assert.equal(NeverSayNever.answer(s,'yes'),s);assert.equal(NeverSayNever.result(s),null);
 for(const [i,q] of s.rounds.entries())s=NeverSayNever.answer(s,i===2?!q.documented:q.documented);
 assert.equal(NeverSayNever.score(s),9);assert.equal(NeverSayNever.answer(s,true),s);assert.match(NeverSayNever.result(s),/9\/10$/);
 assert.equal(NeverSayNever.start({questions:bank.questions.filter(q=>q.documented)}),null);
});
test('Never Say Never refuses false evidence and duplicate reversed pairs',()=>{
 const q={pair:['A','B'],documented:true,match:{...m,sides:[['A'],['B']]}};
 assert.throws(()=>NeverSayNever.validate({questions:[{...q,match:{...m,sides:[['A','B'],['C']]}}]}),/opposing-side evidence/);
 assert.throws(()=>NeverSayNever.validate({questions:[q,{...q,pair:['B','A']}]}),/Duplicate matchup/);
});


const MysteryWrestler=require('./mystery-wrestler'),mysteryDaily=require('./mystery-wrestler-daily.json'),{buildBank:buildMysteryBank}=require('./mystery-wrestler-bank');
test('Mystery Wrestler daily schedule is fixed, UTC dated and does not expose future puzzles',()=>{
 assert.equal(MysteryWrestler.validate(mysteryDaily).length,40);
 assert.equal(MysteryWrestler.today(new Date('2026-12-10T23:59:59Z')),'2026-12-10');
 assert.equal(MysteryWrestler.today(new Date('2026-12-11T00:00:00Z')),'2026-12-11');
 const day=MysteryWrestler.daily(mysteryDaily,'2026-12-10','2026-12-11');
 assert.equal(day.number,1);assert.equal(day.puzzle.id,'daily-v1-jeyuso');
 assert.equal(MysteryWrestler.daily(mysteryDaily,'2026-12-11','2026-12-11').number,2);
 assert.equal(MysteryWrestler.daily(mysteryDaily,'2026-12-12','2026-12-11'),null);
 assert.equal(MysteryWrestler.daily(mysteryDaily,'2026-12-09','2026-12-11'),null);
 assert.equal(MysteryWrestler.dayNumber('2026-12-32'),null);
 assert.equal(MysteryWrestler.daily(mysteryDaily,'2027-01-19','2027-01-19').puzzle.id,day.puzzle.id);
});
test('Mystery Wrestler accepts aliases and ignores repeated or empty guesses; skips consume attempts',()=>{
 const p=mysteryDaily.find(q=>q.aliases.length>0),c={mode:'daily',day:'2026-12-10',number:1,puzzle:p};
 let s=MysteryWrestler.initial(c);
 assert.equal(MysteryWrestler.move(s,' '),s);
 s=MysteryWrestler.move(s,'Wrong Person');assert.equal(s.moves.length,1);
 assert.equal(MysteryWrestler.move(s,'wrong-person'),s);
 s=MysteryWrestler.move(s,null);assert.equal(s.moves.length,2);
 s=MysteryWrestler.move(s,p.aliases[0].toUpperCase());assert.equal(s.outcome,'solved');
 assert.equal(MysteryWrestler.move(s,null),s);
 const share=MysteryWrestler.share(s,'https://example.com');assert.match(share,/⬛⬜🟩/);assert.match(share,/3\/5/);assert.ok(!share.includes(p.name));
 let failed=MysteryWrestler.initial(c);for(let i=0;i<5;i++)failed=MysteryWrestler.move(failed,null);
 assert.equal(failed.outcome,'failed');assert.match(MysteryWrestler.share(failed),/X\/5/);
});
test('Mystery Wrestler restores daily progress without letting random attempts overwrite it',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const c=MysteryWrestler.daily(mysteryDaily,'2026-12-10','2026-12-10');
 const s=MysteryWrestler.move(MysteryWrestler.initial(c),null);MysteryWrestler.save(storage,s);
 const random=MysteryWrestler.random(mysteryDaily,[c.puzzle],()=>0);
 assert.ok(random&&random.puzzle.id!==c.puzzle.id);
 MysteryWrestler.save(storage,MysteryWrestler.move(MysteryWrestler.initial(random),null));
 assert.deepEqual(MysteryWrestler.restore(storage,c),s);
 const win=MysteryWrestler.move(s,c.puzzle.name);MysteryWrestler.save(storage,win);
 assert.equal(MysteryWrestler.restore(storage,c).outcome,'solved');
 values.set(MysteryWrestler.key(c),JSON.stringify({id:c.puzzle.id,moves:[c.puzzle.name,null]}));
 assert.equal(MysteryWrestler.restore(storage,c).moves.length,0);
});
test('Mystery Wrestler generated clues use opposing matches and refuse shared ambiguous aliases',()=>{
 const fixture={matches:[{...m,id:'1',date:'2020-01-01',sides:[['Alpha','Beta'],['Gamma']]},{...m,id:'2',date:'2021-02-01',sides:[['Alpha'],['Delta']]}],aliases:{Alpha:['Shared Name','Old Alpha'],Beta:['Shared Name']}};
 const g=build(fixture),bank=buildMysteryBank(g,[['Alpha','Old Alpha'],['Beta'],['Gamma'],['Delta']]);
 const a=bank.find(q=>q.name==='Alpha');assert.ok(a);assert.ok(a.aliases.includes('Old Alpha'));assert.ok(!a.aliases.includes('Shared Name'));
 assert.equal(a.clues.length,5);
 for(const q of bank)for(const evidence of q.evidence)assert.ok(evidence.sides.some(side=>side.includes(q.name)));
 assert.ok(bank.every(q=>!q.aliases.includes('Shared Name')));
 assert.deepEqual(buildMysteryBank(g,[['Alpha','Old Alpha'],['Beta'],['Gamma'],['Delta']]),bank);
});
test('Mystery Wrestler fixed bank contains no exact answer in its clue text',()=>{
 for(const q of mysteryDaily)for(const c of q.clues){
  const text=MysteryWrestler.normalize(c.text);
  for(const name of [q.name,...q.aliases]){const key=MysteryWrestler.normalize(name);if(key.length>=4)assert.ok(!text.includes(key),'Answer leaked: '+q.id);}
 }
});


test('Mystery Wrestler never presents witness years as a career span or debut',()=>{
 const g=build({matches:[{...m,id:'1',date:'2020-02-29',sides:[['Alpha'],['Beta']]},{...m,id:'2',date:'2024-01-01',sides:[['Alpha'],['Gamma']]}]});
 const groups=[['Alpha'],['Beta'],['Gamma']];
 const get=years=>buildMysteryBank(g,groups,{debutYears:years}).find(q=>q.name==='Alpha').clues[0];
 assert.deepEqual(get({Alpha:2008}),{label:'Career debut',text:'My listed in-ring debut year is 2008.'});
 assert.deepEqual(get({}),{label:'Match history',text:'I was already wrestling by 2020.'});
 assert.deepEqual(get({Alpha:2025}),get({}));
 assert.deepEqual(get({Alpha:'2008'}),get({}));
 for(const q of mysteryDaily){assert.ok(q.clues.every(c=>c.label!=='Recorded era'&&!/retained records span|retained match record for me/i.test(c.text)));}
 const page=mysteryDaily.find(q=>q.id==='daily-v1-hangmanadampage');
 assert.equal(page.clues[0].text,'I made my in-ring debut in 2008.');
 assert.match(page.clues[1].text,/ROH/);
 assert.ok(page.references.length>=2);
 assert.equal(MysteryWrestler.daily(mysteryDaily,'2026-12-11','2026-12-11').puzzle.id,page.id);
});


const MysteryCareerClues=require('./mystery-career-clues');
test('Mystery Wrestler includes all known major promotions, normalizing aliases and never truncating to three',()=>{
 assert.deepEqual(MysteryCareerClues.promotions(['WWF','WWE','NXT','AEW','ROH','New Japan Pro Wrestling','PWG','Impact Wrestling','local indy']),['WWE','AEW','ROH','NJPW','TNA','PWG']);
 const q=mysteryDaily.find(q=>q.id==='daily-v1-hangmanadampage');
 assert.match(q.clues[1].text,/NJPW/);assert.match(q.clues[1].text,/PWG/);assert.match(q.clues[1].text,/ROH/);
 assert.equal(q.clues[2].label,'Match stipulation');assert.match(q.clues[2].text,/Texas Death Match/);
});
test('Mystery Wrestler excludes routine match formats and recognizes special stipulation spelling variants',()=>{
 for(const k of ['singles','tag team','six man tag','triple threat','no dq','hardcore','handicap'])assert.equal(MysteryCareerClues.special(k),null);
 for(const [k,v] of [['singles (Texas Deathmatch)','Texas Death Match'],['elimination_chamber','Elimination Chamber'],['Blood and Guts','Blood & Guts'],['hell-in-a-cell','Hell in a Cell']])assert.equal(MysteryCareerClues.special(k),v);
 assert.ok(mysteryDaily.every(q=>q.clues[2].label!=='Match type'));
});
test('Mystery Wrestler enriches fixed and random clues from career-only appearances',()=>{
 const g=build({matches:[{...m,id:'1',date:'2020-01-01',promotion:'AEW',sides:[['Alpha'],['Beta']]}]});
 const careers={Alpha:{promotions:['NJPW','ROH','PWG','AEW'],stipulations:[{...m,event:'Special',kind:'Texas death match',promotion:'AEW'}]}};
 const q=buildMysteryBank(g,[['Alpha'],['Beta']],{careers}).find(q=>q.name==='Alpha');
 assert.match(q.clues[1].text,/AEW, ROH, NJPW, PWG/);assert.match(q.clues[2].text,/Texas Death Match/);
 assert.ok(q.references.some(r=>r.label.includes('Special')));
 const old=buildMysteryBank(g,[['Alpha'],['Beta']]).find(q=>q.name==='Alpha');
 assert.equal(old.clues[2].label,'Match date');
 const fixed=MysteryCareerClues.enrichDaily([old],g,careers)[0];assert.equal(fixed.id,old.id);assert.deepEqual(fixed.aliases,old.aliases);assert.deepEqual(fixed.clues[2],q.clues[2]);
});


test('Mystery Wrestler fixed daily uses reviewed split aliases without merging the graph or ambiguous names',()=>{
 const first={...m,id:'first',event:'First documented match',date:'2010-01-01',promotion:'WCW',sides:[['Old Alpha'],['Beta']]};
 const g=build({matches:[first,{...m,id:'later',event:'Later documented match',date:'2020-01-01',promotion:'WWE',sides:[['Alpha'],['Gamma']]},{...m,id:'unrelated',promotion:'AEW',sides:[['Unrelated'],['Gamma']]}],aliases:{Alpha:['Shared Alias'],Unrelated:['Shared Alias']}});
 const old=buildMysteryBank(g,[['Alpha']]).find(q=>q.name==='Alpha');
 const q={...old,aliases:['Old Alpha','Shared Alias']},audit=[];
 const fixed=MysteryCareerClues.enrichDaily([q],g,{'Old Alpha':{promotions:['NJPW']}},{},audit)[0];
 assert.equal(fixed.clues[0].text,'I was already wrestling by 2010.');
 assert.equal(fixed.clues[1].text,'I have wrestled for WWE, WCW, NJPW.');
 assert.ok(fixed.references.some(r=>r.label.includes('First documented match')));
 assert.deepEqual(audit[0].resolved,['Alpha','Old Alpha']);assert.deepEqual(audit[0].ambiguous,['Shared Alias']);
 assert.equal(fixed.id,q.id);assert.deepEqual(fixed.aliases,q.aliases);assert.deepEqual(fixed.evidence,q.evidence);
 assert.equal(g.resolve('Old Alpha'),'Old Alpha');assert.equal(g.resolve('Alpha'),'Alpha');
 assert.equal(MysteryCareerClues.enrichDaily([q],g,{}, {Alpha:2005,'Old Alpha':2005})[0].clues[0].text,'My listed in-ring debut year is 2005.');
 assert.equal(MysteryCareerClues.enrichDaily([q],g,{}, {Alpha:2005,'Old Alpha':2006})[0].clues[0].text,'I was already wrestling by 2010.');
});

test('Mystery Wrestler Hogan daily retains its answer and includes verified WCW history even in the starter archive',()=>{
 const q=MysteryWrestler.daily(mysteryDaily,'2026-12-17','2026-12-17').puzzle;
 const g=build({matches:q.evidence,aliases:{[q.name]:q.aliases}});
 const fixed=MysteryCareerClues.enrichDaily([q],g)[0];
 assert.equal(fixed.id,'daily-v1-hulkhogan');assert.deepEqual(fixed.aliases,q.aliases);
 assert.equal(fixed.clues[0].text,'I made my in-ring debut in 1977.');
 for(const p of ['WWE','WCW','NJPW','TNA','AWA'])assert.ok(fixed.clues[1].text.includes(p));
 assert.equal(fixed.clues[3].text,'I wrestled at WWF WrestleMania 8 (1992).');
 assert.deepEqual(fixed.evidence.map(m=>m.promotion),['WWF','WWF']);
 assert.ok(fixed.references.some(r=>r.url==='https://www.wwe.com/titlehistory/wcw-world-championship'));
 assert.ok(MysteryWrestler.isCorrect(fixed,'Hollywood Hogan'));
});

test('Mystery Wrestler Nakamura uses reviewed career history rather than disputed AEW metadata',()=>{
 const g=build({matches:[{...m,id:'1',date:'2016-04-02',promotion:'NXT',sides:[['Shinsuke Nakamura'],['Tye Dillinger']]}]});
 const careers={'Shinsuke Nakamura':{promotions:['WWE','AEW'],promotionReferences:[{...m,event:'WWE Friday Night SmackDown #1391',promotion:'AEW',date:'2026-04-17'}]}};
 const q=buildMysteryBank(g,[['Shinsuke Nakamura'],['Tye Dillinger']],{careers}).find(q=>q.name==='Shinsuke Nakamura');
 assert.equal(q.clues[0].text,'I made my in-ring debut in 2002.');
 assert.equal(q.clues[1].text,'I have wrestled for WWE, NJPW, NOAH, CMLL.');
 assert.ok(!q.references.some(r=>r.label.startsWith('AEW ·')));
 assert.ok(q.references.some(r=>r.url==='https://www.wwe.com/shows/smackdown/2026-04-17'));
});


test('Mystery Wrestler event clues include the actual promotion or brand, without duplicate prefixes',()=>{
 const clue=(promotion,event)=>MysteryCareerClues.eventClue({promotion,event,date:'2017-06-23'}).text;
 const historical=(promotion,event,date)=>MysteryCareerClues.historicalEvent({promotion,event,date});
 assert.deepEqual(historical('WWE','WWE WrestleMania 18','2002-03-17'),{promotion:'WWF',event:'WWF WrestleMania 18',date:'2002-03-17'});
 assert.equal(historical('WWE','Raw','2002-05-06').promotion,'WWE');
 assert.equal(historical('WWE','Raw','2002').promotion,'WWE');
 assert.equal(historical('WWE / NJPW','Joint Show','1992-01-01').promotion,'WWE / NJPW');
 assert.equal(clue('NXT','TV Taping #254'),'I wrestled at NXT TV Taping #254 (2017).');
 assert.equal(clue('AEW','Revolution'),'I wrestled at AEW Revolution (2017).');
 assert.equal(clue('AEW','AEW Dynamite #10'),'I wrestled at AEW Dynamite #10 (2017).');
 assert.equal(clue('NXT','WWE NXT #254'),'I wrestled at WWE NXT #254 (2017).');
 assert.equal(clue('DEFY','DEFY 50'),'I wrestled at DEFY 50 (2017).');
 assert.equal(clue('NJPW','New Japan Pro Wrestling G1 Climax'),'I wrestled at New Japan Pro Wrestling G1 Climax (2017).');
 assert.equal(clue('ROH','ROHhouse show'),'I wrestled at ROH ROHhouse show (2017).');
 assert.equal(clue('AEW / NJPW','Forbidden Door'),'I wrestled at AEW / NJPW Forbidden Door (2017).');
 const g=build({matches:[{...m,id:'1',date:'2017-06-23',promotion:'NXT',event:'TV Taping #254',sides:[['Bobby Fish'],['Aleister Black']]}]});
 const q=buildMysteryBank(g,[['Bobby Fish'],['Aleister Black']]).find(q=>q.name==='Bobby Fish');
 assert.equal(q.clues[3].text,'I wrestled at NXT TV Taping #254 (2017).');
 assert.equal(MysteryCareerClues.enrichDaily([q],g)[0].clues[3].text,q.clues[3].text);
 for(const fixed of mysteryDaily)assert.deepEqual(fixed.clues[3],MysteryCareerClues.eventClue(fixed.evidence[0]));
});


test('Mystery Wrestler Becky Lynch career clue rejects disputed AEW evidence and uses correct article',()=>{
 const q=mysteryDaily.find(q=>q.name==='Becky Lynch');
 const g=build({matches:q.evidence});
 const careers={'Becky Lynch':{promotions:['WWE','AEW'],promotionReferences:[{...m,promotion:'AEW',event:'WWE Elimination Chamber 2026',date:'2026-02-28'}],stipulations:[{...m,promotion:'WWE',kind:'elimination chamber',event:'Elimination Chamber: Perth',date:'2024-02-24'}]}};
 const updated=MysteryCareerClues.enrichDaily([q],g,careers)[0];
 assert.equal(updated.clues[0].text,'I made my in-ring debut in 2002.');
 assert.equal(updated.clues[1].text,'I have wrestled for WWE, SHIMMER.');
 assert.equal(updated.clues[2].text,'I have competed in an Elimination Chamber.');
 assert.ok(!updated.references.some(r=>r.label.startsWith('AEW ·')));
 assert.ok(updated.references.some(r=>r.url==='https://www.wwe.com/shows/eliminationchamber/2026/results'));
 assert.equal(updated.id,q.id);
});


const RingName=require('./ringname'),ringNameQuestions=require('./ringname-questions.json'),{auditBank: auditRingName}=require('./ringname-audit');
test('RingName reviewed questions exclude shared gimmicks, title markers and duplicate clue names',()=>{
 assert.ok(RingName.validate(ringNameQuestions).length>=260);
 const q=ringNameQuestions[0];
 assert.throws(()=>RingName.validate([{...q,clues:['Diesel',...q.clues.slice(1)]},...ringNameQuestions.slice(1)]),/Invalid/);
 assert.throws(()=>RingName.validate([{...q,clues:[q.name,...q.clues.slice(1)]},...ringNameQuestions.slice(1)]),/revealed answer/);
 assert.throws(()=>RingName.validate([{...q,clues:[ringNameQuestions[1].clues[0],...q.clues.slice(1)]},...ringNameQuestions.slice(1)]),/Shared ring name/);
});
test('RingName suggestions show one entry per wrestler and never map clues to answers',()=>{
 const names=RingName.suggestions(ringNameQuestions,'');
 assert.equal(names.length,ringNameQuestions.length);
 assert.ok(ringNameQuestions.every(q=>names.includes(q.name)));
 assert.deepEqual(RingName.suggestions(ringNameQuestions,'Razor Ramon'),['Razor Ramon']);
 assert.deepEqual(RingName.suggestions(ringNameQuestions,'Sexton Hardcastle'),[]);
 assert.deepEqual(RingName.suggestions(ringNameQuestions,'Steve Austin'),['Stone Cold Steve Austin']);
});
test('RingName requires multiple dated names and allows three tries on every card',()=>{
 const [q,...rest]=ringNameQuestions;
 assert.throws(()=>RingName.validate([{...q,clues:['Alone'],years:[2000]},...rest]),/Invalid/);
 assert.throws(()=>RingName.validate([{...q,years:[]},...rest]),/Invalid/);
 for(const card of ringNameQuestions){
  let s={rounds:[card],index:0,results:[],moves:[]};
  for(let i=0;i<3;i++){
   assert.equal(s.results.length,0);
   assert.equal(RingName.move(s,card.clues[0]),s);
   assert.equal(RingName.score(RingName.move(s,card.name)),3-i);
   s=RingName.move(s,null);
  }
  assert.equal(s.results[0].solved,false);
 }
 assert.equal(RingName.pattern('LA Knight'),'L• K•••••');
 assert.equal(RingName.pattern('R-Truth'),'R-T••••');
});
test('RingName exhausts the bank across games, reloads and partial refills',()=>{
 for(const bank of [ringNameQuestions,ringNameQuestions.slice(0,13),ringNameQuestions.slice(0,5)]){
  let history=[],previous=[];
  for(let i=0;i<bank.length;i++){
   const game=RingName.start(bank,()=>.51,JSON.parse(JSON.stringify(history)));
   const ids=game.rounds.map(q=>q.id);
   assert.equal(new Set(ids).size,5);
   if(bank.length>=10&&history.length===bank.length)assert.ok(ids.every(id=>!previous.includes(id)));
   for(const id of ids){
    if(history.length<bank.length)assert.ok(!history.includes(id));
    history=RingName.remember(history,id);
   }
   previous=ids;
  }
 }
 const id=ringNameQuestions[0].id;
 const partial=RingName.start(ringNameQuestions,()=>0,['removed',id,id]);
 assert.deepEqual(partial.seen,[id]);
 assert.equal(RingName.start(ringNameQuestions,Math.random,{}).seen.length,0);
});
test('RingName rejects revealed guesses, unlocks harder round clues and scores only distinct identities',()=>{
 const q=ringNameQuestions[0],s={rounds:[q],index:0,moves:[],results:[]};
 assert.equal(RingName.move(s,q.clues[0]),s);
 const wrong=RingName.move(s,'Wrong wrestler');
 assert.equal(RingName.revealed(wrong),2);
 assert.equal(RingName.move(wrong,'wrong-wrestler'),wrong);
 assert.equal(RingName.move(wrong,q.clues[1]),wrong);
 const solved=RingName.move(wrong,q.name.toUpperCase());assert.equal(RingName.score(solved),2);
 assert.equal(RingName.move(solved,null),solved);assert.match(RingName.share(solved),/2\/3 points · 1\/1 wrestlers$/);
 const alt=RingName.move(s,q.clues[1]);assert.equal(RingName.score(alt),3);
 let failed=s;for(let i=0;i<q.clues.length;i++)failed=RingName.move(failed,null);
 assert.equal(RingName.score(failed),0);assert.match(RingName.share(failed),/0\/3 points · 0\/1 wrestlers$/);
});
test('RingName samples five distinct wrestlers and avoids replaying previous set',()=>{
 let s=RingName.start(ringNameQuestions,()=>0.37);
 assert.equal(new Set(s.rounds.map(q=>q.id)).size,5);
 const first=s.rounds.map(q=>q.id);
 assert.ok(RingName.start(ringNameQuestions,()=>0.37,first).rounds.every(q=>!first.includes(q.id)));
 for(let i=0;i<5;i++){s=RingName.move(s,s.rounds[i].name);if(i<4)s=RingName.next(s);}
 assert.equal(RingName.score(s),15);assert.equal(RingName.share(s),'RingLink · RingName\n🟩🟩🟩🟩🟩\n15/15 points · 5/5 wrestlers');
});
test('RingName awards equal points after skips and misses and shares no answers',()=>{
 let s=RingName.start(ringNameQuestions,()=>.3);
 assert.equal(RingName.share(s),null);
 for(const [i,moves] of [[],[null],['Wrong'],[null,'Wrong'],[null,null,null]].entries()){
  for(const guess of moves)s=RingName.move(s,guess);
  if(i!==4)s=RingName.move(s,s.rounds[i].name);
  s=RingName.next(s);
 }
 assert.deepEqual(s.results.map(RingName.points),[3,2,2,1,0]);
 assert.equal(RingName.solvedCount(s),4);
 assert.equal(RingName.score(s),8);
 assert.equal(RingName.share(s),'RingLink · RingName\n🟩🟨🟨🟧🟥\n8/15 points · 4/5 wrestlers');
});
test('RingName accepts Stunning Steve Austin when The Ringmaster is revealed',()=>{
 const q=ringNameQuestions.find(q=>q.id==='austin'),s={rounds:[q],index:0,moves:[],results:[]};
 assert.equal(q.clues[0],'The Ringmaster');
 assert.equal(RingName.move(s,'The Ringmaster'),s);
 for(const guess of ['Stunning Steve Austin','“Stunning” Steve Austin','Stone Cold']){
  assert.deepEqual(RingName.move(s,guess).results,[{id:'austin',solved:true,attempts:1}]);
 }
});
test('RingName source audit flags conflicting identity claims without rewriting reviewed questions',()=>{
 const q=ringNameQuestions[0],g=build({matches:[{...m,sides:[[q.name],['Other Wrestler']]}],aliases:{'Other Wrestler':[q.clues[0]]}});
 const audit=auditRingName(g,ringNameQuestions);
 assert.ok(audit.conflicts.some(c=>c.id===q.id&&c.name===q.clues[0]));
 assert.equal(q.clues[0],'The Christmas Creature');
});


const RingGrid=require('./ring-grid'),{buildBank:buildGrid,promotionAndSeries}=require('./ring-grid-bank');
test('RingGrid generates only distinct, fully solvable 3×3 layouts from starter evidence',()=>{
 const bank=buildGrid(build(require('./data.json')),{},'fixture',{boardLimit:20});
 assert.equal(bank.boards.length,20);assert.equal(RingGrid.validate(bank),bank);
 assert.deepEqual(buildGrid(build(require('./data.json')),{},'fixture',{boardLimit:20}),bank);
 const model=RingGrid.prepare(bank);
 for(const b of bank.boards){
  const lists=Array.from({length:9},(_,i)=>RingGrid.choices(model,b,i)),solution=RingGrid.solution(lists);
  assert.equal(new Set(solution).size,9);
  for(const [i,id] of solution.entries())assert.ok(RingGrid.evidence(model,b,i,id).every(f=>f.record?.[0]));
 }
 assert.equal(RingGrid.solution(Array.from({length:9},()=>[0,1])),null);
 assert.throws(()=>RingGrid.validate({...bank,boards:[...bank.boards,{...bank.boards[0],id:'duplicate'}]}),/Duplicate grid layout/);
});
test('RingGrid accepts aliases and enforces distinct answers, Hardcore nine guesses and non-consuming invalid attempts',()=>{
 const bank=buildGrid(build(require('./data.json')),{},'fixture',{boardLimit:4}),model=RingGrid.prepare(bank),board=bank.boards[0];
 assert.equal(model.resolve('Edge'),model.resolve('Adam Copeland'));
 assert.equal(model.resolve('Adam Page'),model.resolve('Hangman Adam Page'));
 assert.notEqual(model.resolve('Adam Page'),null);
 assert.equal(model.resolve('Hollywood Hogan'),model.resolve('Hulk Hogan'));
 assert.equal(model.resolve('not a wrestler'),null);
 assert.ok(model.search('edge').includes(model.resolve('Adam Copeland')));
 let state=RingGrid.start(board,'hardcore');const solution=RingGrid.solution(Array.from({length:9},(_,i)=>RingGrid.choices(model,board,i)));
 assert.equal(RingGrid.guess(model,state,0,null).state,state);
 const wrong=bank.roster.findIndex((_,id)=>!RingGrid.choices(model,board,0).includes(id));
 let r=RingGrid.guess(model,state,0,wrong);assert.equal(r.status,'wrong');state=r.state;
 assert.equal(RingGrid.guess(model,state,0,wrong).status,'repeat');
 r=RingGrid.guess(model,state,0,solution[0]);assert.equal(r.status,'correct');state=r.state;
 assert.equal(RingGrid.guess(model,state,1,solution[0]).status,'used');
 assert.equal(RingGrid.guess(model,state,0,solution[1]).status,'filled');
 for(let i=1;i<8;i++)state=RingGrid.guess(model,state,i,solution[i]).state;
 assert.equal(RingGrid.done(state),true);assert.equal(RingGrid.score(state),8);assert.equal(state.attempts.length,9);
 assert.equal(RingGrid.guess(model,state,8,solution[8]).state,state);
 const share=RingGrid.share(state);assert.match(share,/8\/9 · 9\/9 guesses/);assert.ok(!share.includes(bank.roster[solution[0]][0]));
 const saved={boardId:board.id,mode:'hardcore',attempts:state.attempts.map(a=>({...a,correct:false})),ended:false};
 assert.deepEqual(RingGrid.restore(model,saved),state);
 assert.equal(RingGrid.restore(model,{...saved,attempts:[...state.attempts,{cell:8,id:solution[8]}]}),null);
 assert.equal(RingGrid.restore(model,{...saved,boardId:'missing'}),null);
 assert.ok(RingGrid.done(RingGrid.finish(RingGrid.start(board))));
});
test('RingGrid board rotation excludes used layouts until the pool is exhausted',()=>{
 const bank=buildGrid(build(require('./data.json')),{},'fixture',{boardLimit:5});
 let history=[],last=null;
 for(let i=0;i<6;i++){
  const pick=RingGrid.chooseBoard(bank,history,()=>0);
  assert.notEqual(pick.board.id,last);
  if(i<5)assert.ok(!history.includes(pick.board.id));
  history=pick.history;last=pick.board.id;
 }
 assert.equal(history.length,1);
 assert.equal(RingGrid.chooseBoard({...bank,boards:[]}),null);
});
test('RingGrid promotion facts require corroborated branding and use event rather than generic promotion labels',()=>{
 assert.deepEqual(promotionAndSeries({event:'AEW Dynamite',promotion:'AEW'}).promotions,['AEW']);
 assert.deepEqual(promotionAndSeries({event:'AEW Dynamite',promotion:'WWE'}).promotions,[]);
 assert.deepEqual(promotionAndSeries({event:'Unbranded TV Taping',promotion:'AEW'}).promotions,[]);
 assert.deepEqual(promotionAndSeries({event:'WWE NXT TV',promotion:'NXT'}).promotions,['WWE']);
 assert.deepEqual(promotionAndSeries({event:'WrestleMania 8',promotion:'WWE'}).series,['WrestleMania']);
 assert.deepEqual(promotionAndSeries({event:'WrestleMania Backlash 2022',promotion:'WWE'}).series,[]);
 assert.deepEqual(promotionAndSeries({event:'AEW x NJPW Forbidden Door',promotion:'AEW'}).promotions,[]);
 assert.deepEqual(promotionAndSeries({event:'Starrcade 1985',promotion:'WCW',date:'1985-11-28'}).promotions,[]);
});
test('RingGrid does not count teammates, Rumbles or known disputed promotion claims as opponent facts',()=>{
 const match={...m,event:'WWE WrestleMania 39',promotion:'WWE',kind:'tag team',sides:[['John Cena','Becky Lynch'],['Seth Rollins','Asuka']]};
 const g=build({matches:[match,{...match,event:'AEW Dynamite',promotion:'AEW',kind:'singles',sides:[['Becky Lynch'],['John Cena']]},{...match,event:'WWE Royal Rumble',kind:'Royal Rumble',sides:[['John Cena'],['Other Wrestler']]}]});
 // The bank can be empty on a tiny fixture, but graph evidence is still opposing-side only.
 assert.equal(g.edges('John Cena','Becky Lynch').length,1);assert.ok(g.edges('Seth Rollins','Asuka').length===0);
 assert.equal(g.resolve('Other Wrestler'),null);
 const bank=buildGrid(g,{},'tiny',{catalog:{sources:{},wrestlers:{}}});assert.equal(bank.boards.length,0);
});

test('RingGrid defaults to Standard, preserves difficulty and allows six/three/zero mistakes',()=>{
 const bank=buildGrid(build(require('./data.json')),{},'fixture',{boardLimit:3}),model=RingGrid.prepare(bank),board=bank.boards[0];
 assert.equal(RingGrid.start(board).mode,'standard');assert.equal(RingGrid.limit(RingGrid.start(board)),12);
 const solution=RingGrid.solution(Array.from({length:9},(_,i)=>RingGrid.choices(model,board,i)));
 const bad=bank.roster.map((_,i)=>i).filter(id=>!RingGrid.choices(model,board,0).includes(id)).slice(0,6);
 assert.equal(bad.length,6);
 for(const [mode,limit] of [['hardcore',9],['standard',12],['casual',15]]){
  let state=RingGrid.start(board,mode),mistakes=limit-9;
  assert.equal(RingGrid.limit(state),limit);
  for(const id of bad.slice(0,mistakes))state=RingGrid.guess(model,state,0,id).state;
  const saved={boardId:board.id,mode,attempts:state.attempts,ended:false};
  assert.deepEqual(RingGrid.restore(model,saved),state);
  assert.equal(RingGrid.restore(model,{...saved,mode:'invalid'}),null);
  for(let i=0;i<9;i++)state=RingGrid.guess(model,state,i,solution[i]).state;
  assert.equal(RingGrid.score(state),9);assert.equal(state.attempts.length,limit);assert.equal(RingGrid.done(state),true);
  assert.ok(RingGrid.share(state).includes(limit+'/'+limit+' guesses'));
  assert.ok(RingGrid.share(state).includes(RingGrid.modes[mode].label));
 }
 const legacy=RingGrid.restore(model,{boardId:board.id,attempts:[],ended:false});
 assert.equal(legacy.mode,'hardcore');assert.equal(RingGrid.limit(legacy),9);
});
test('RingGrid consumes grid-only rematch appearances and official Hangman Full Gear evidence',()=>{
 const g=build(require('./data.json'));
 const event={event:'AEW Full Gear 2023',date:'2023-11-18',promotion:'AEW',kind:'Singles',url:'https://example.com/rematch'};
 // Synthetic membership fixture ensures Full Gear can occur in a full 3×3
 // starter board; it is not production data.
 const names=g.roster.filter(n=>n!=='Adam Page'&&n!=='Hangman Adam Page'&&n!=='Kenny Omega');
 const careers=Object.fromEntries(names.map(n=>[n,{gridReferences:[event]}]));
 const count=g.edgeCount,bank=buildGrid(g,careers,'fixture'),model=RingGrid.prepare(bank);
 const category=model.categories.get('event-fullgear');assert.ok(category);
 const id=model.resolve('Hangman Adam Page');assert.notEqual(id,null);
 assert.equal(bank.witnesses[category.members.get(id)][4],'https://www.allelitewrestling.com/post/aew-full-gear-2021-results');
 assert.equal(bank.witnesses[category.members.get(model.resolve('Kenny Omega'))][1],'2021-11-13');
 const other=model.resolve(names[0]);assert.equal(bank.witnesses[category.members.get(other)][4],event.url);
 assert.equal(g.edgeCount,count);assert.ok(!g.edges(g.resolve('Hangman Adam Page'),g.resolve('Kenny Omega')).some(x=>x.event==='AEW Full Gear 2021'));
});
test('RingGrid profile facts expose the exact same category membership and source even for categories unused on boards',()=>{
 const bank=buildGrid(build(require('./data.json')),{},'fixture',{boardLimit:1}),model=RingGrid.prepare(bank);
 const p=RingGrid.profileFacts(model,'Hulk Hogan');assert.ok(p);
 for(const [family,list] of [['promotion',p.promotions],['event',p.events]]){
  const id=model.resolve('Hulk Hogan'),expected=[...model.categories.values()].filter(c=>c.family===family&&c.members.has(id));
  assert.equal(list.length,expected.length);for(const fact of list){const c=expected.find(c=>c.label===fact.label);assert.deepEqual(fact.record,bank.witnesses[c.members.get(id)]);}
 }
 assert.equal(RingGrid.profileFacts(model,'Hollywood Hogan'),null); // canonical graph profile is required
 assert.ok(bank.categories.some(c=>c.family==='promotion'&&!bank.boards.some(b=>[...b.rows,...b.cols].includes(c.id))));
});
test('Reviewed ROH and Full Gear appearances correct trivia/profile facts without inventing graph edges',()=>{
 const fixture={matches:[
  {...m,event:'WWE Raw',promotion:'WWE',kind:'Singles',sides:[['Kevin Owens'],['Sami Zayn']]},
  {...m,event:'WWE Raw',promotion:'WWE',kind:'Singles',sides:[['Cody Rhodes'],['Jay Lethal']]},
  {...m,event:'AEW Dynamite',promotion:'AEW',kind:'Singles',sides:[['Bandido'],['Brody King']]},
  {...m,event:'AEW Dynamite',promotion:'AEW',kind:'Singles',sides:[['Cash Wheeler'],['Dax Harwood']]}
 ],aliases:{'Kevin Owens':['Kevin Steen'],'Sami Zayn':['El Generico']}};
 const g=build(fixture),n=g.edgeCount,bank=buildGrid(g,{},'fixture',{boardLimit:1}),model=RingGrid.prepare(bank);
 for(const name of ['Kevin Owens','Sami Zayn','Cody Rhodes','Jay Lethal']){
  const facts=RingGrid.profileFacts(model,name);assert.ok(facts.promotions.some(f=>f.label==='ROH'));
 }
 const kevin=RingGrid.profileFacts(model,'Kevin Owens').promotions.find(f=>f.label==='ROH');assert.equal(kevin.record[1],'2008-11-08');
 assert.ok(kevin.record[5].includes('Kevin Steen'));
 const cody=RingGrid.profileFacts(model,'Cody Rhodes');assert.ok(cody.events.some(f=>f.label==='Final Battle'&&f.record[1]==='2016-12-02'));
 for(const name of ['Bandido','Brody King','Cash Wheeler','Dax Harwood']){
  const f=RingGrid.profileFacts(model,name).events.find(f=>f.label==='Full Gear');assert.equal(f.record[1],'2025-11-22');assert.match(f.record[4],/allelitewrestling\.com/);
 }
 assert.equal(g.edgeCount,n);assert.equal(g.edges('Bandido','Cash Wheeler').length,0);
 assert.equal(g.edges('Kevin Owens','Sami Zayn').length,1);
});
test('RingGrid separates WWE-era ECW brand from original ECW promotion',()=>{
 assert.deepEqual(promotionAndSeries({event:'ECW Taping',promotion:'ECW',date:'2008-11-17'}).promotions,['WWE']);
 assert.deepEqual(promotionAndSeries({event:'ECW Hardcore TV',promotion:'ECW',date:'1998-11-17'}).promotions,['ECW']);
});

const {readCatalog,mysteryLookup}=require('./career-catalog');
test('Career catalog covers each RingGrid series and rejects mismatched or unsourced facts',()=>{
 const rows=readCatalog(require('./wrestler-careers.json'));
 assert.deepEqual(new Set(rows.flatMap(r=>r.records.map(s=>s.event).filter(Boolean))),new Set(require('./ring-grid-event-series.json').series.map(s=>s[1])));
 const wrestlers={Alpha:{events:['show'],promotions:[]}};
 for(const show of [null,{promotion:'WWE',event:'All In',url:'https://example.com/a'},{promotion:'AEW',event:'All In'}]){
  assert.throws(()=>readCatalog({sources:{show},wrestlers}),/Invalid career source/);
 }
});
test('Career-only entrants work in RingGrid without creating opponents or leaking facts between identities',()=>{
 const g=build({matches:[{...m,sides:[['Kevin Steen'],['Alpha']]}]});
 const bank=buildGrid(g,{},'fixture',{boardLimit:1}),model=RingGrid.prepare(bank);
 assert.equal(model.resolve('Kevin Owens'),model.resolve('Kevin Steen'));
 assert.equal(g.resolve('Bandido'),null);
 const id=model.resolve('Bandido');
 assert.notEqual(id,null);
 assert.ok(model.categories.get('event-supercardofhonor').members.has(id));
 assert.ok(model.categories.get('promotion-roh').members.has(id));
 assert.equal(g.edgeCount,1);
 const split=build({matches:[{...m,sides:[['Kevin Steen'],['Kevin Owens']]}]});
 const divided=RingGrid.prepare(buildGrid(split,{},'fixture',{boardLimit:1}));
 for(const n of split.roster)assert.ok(!RingGrid.profileFacts(divided,n).events.some(f=>f.label==='Glory By Honor'));
});
test('Daily and random mysteries use source-only promotions and events without changing final match clues',()=>{
 const g=build({matches:[{...m,id:'1',event:'WWE Raw',promotion:'WWE',date:'2020-01-01',sides:[['Alpha'],['Beta']]}]});
 const catalog={sources:{p:{promotion:'PWG',label:'Career',url:'https://example.org/bio'},e:{promotion:'ROH',event:'Final Battle',url:'https://example.org/show'}},wrestlers:{Alpha:{promotions:['p'],events:['e']}}};
 const bank=buildGrid(g,{},'fixture',{catalog}),lookupCareer=mysteryLookup(bank);
 const original=buildMysteryBank(g,[['Alpha']])[0];
 for(const q of [buildMysteryBank(g,[['Alpha']],{lookupCareer})[0],MysteryCareerClues.enrichDaily([original],g,{}, {},[],lookupCareer)[0]]){
  assert.match(q.clues[1].text,/WWE, ROH, PWG.*Final Battle/);
  assert.deepEqual(q.clues[1].promotions,['WWE','ROH','PWG']);
  assert.deepEqual(q.clues[1].events,['Final Battle']);
  assert.deepEqual(q.clues.slice(3),original.clues.slice(3));
  assert.deepEqual(q.evidence,original.evidence);
  for(const s of Object.values(catalog.sources))assert.ok(q.references.some(r=>r.url===s.url));
 }
});

test('Carlito gets WCPBTW and WWE without spurious AEW, independent ECW or champion aliases',()=>{
 const card={...m,promotion:'AEW',event:'WCPBTW Fan Appreciation Night',date:'2026-04-10',sides:[['Carlito'],['Davey Boy Smith Jr.']]};
 const taping={...m,promotion:'ECW',event:'ECW Taping',date:'2008-03-25',sides:[['Carlito'],['Shelton Benjamin']]};
 const g=build({matches:[card,taping],aliases:{Carlito:['Carlito (c)','Carlito [C]','Carlito Caribbean Cool']}});
 const careers={Carlito:{promotions:['AEW','ECW'],promotionReferences:[card,taping]}};
 const bank=buildGrid(g,careers,'test',{boardLimit:1}),lookupCareer=mysteryLookup(bank);
 const q=buildMysteryBank(g,[['Carlito']],{careers,lookupCareer})[0];
 assert.deepEqual(q.aliases,['Carlito Caribbean Cool']);
 assert.deepEqual(lookupCareer(q).promotions.map(f=>f.label),['HOH','IGF','OVW','WCPBTW','WWC','WWF / WWE']);
 for(const item of [q,MysteryCareerClues.enrichDaily([q],g,careers,{},[],lookupCareer)[0]]){
  assert.equal(item.clues[1].text,'I have wrestled for WWE, WCPBTW, OVW, HOH, IGF, WWC.');
  assert.ok(item.references.some(r=>r.label.startsWith('WCPBTW · WCPBTW Fan Appreciation Night')));
  assert.ok(item.references.every(r=>!/^AEW|^ECW/.test(r.label)));
  assert.equal(item.evidence[0].promotion,'WWE');
 }
 const real={...card,event:'AEW Dynamite',date:'2025-01-01'};
 assert.equal(MysteryCareerClues.historicalEvent(real).promotion,'AEW');
});
test('Mick Foley qualifies for Faced Sting × ECW via his Cactus Jack career',()=>{
 // Synthetic opponents keep the category playable through grid compaction.
 const opponents=['Mick Foley','Ric Flair','Randy Savage','Hulk Hogan','Chris Jericho','Lex Luger'];
 const g=build({matches:opponents.map(name=>({...m,event:'WCW Fixture',promotion:'WCW',date:'1992-01-01',sides:[[name],['Sting']]}))});
 const model=RingGrid.prepare(buildGrid(g,{},'foley',{boardLimit:500}));
 const id=model.resolve('Mick Foley');
 assert.equal(model.resolve('Cactus Jack'),id);
 assert.ok(RingGrid.pair(model,'opponent-facedsting','promotion-ecw').includes(id));
 const credit=RingGrid.profileFacts(model,'Mick Foley').promotions.find(f=>f.label==='ECW');
 assert.match(credit.record[0],/Cactus Jack/);
 assert.equal(g.edgeCount,opponents.length);
});

test('Every daily and random candidate has a sourced promotion review with unambiguous group aliases',()=>{
 const {reviews,reviewFor}=require('./promotion-reviews');
 assert.equal(reviews.length,require('./game-pairs').names.length);
 for(const review of reviews)for(const name of review.group)assert.equal(reviewFor({name,aliases:[]}),review);
 for(const q of mysteryDaily)assert.ok(reviewFor(q),q.name);
 assert.equal(reviewFor({name:'The Great Muta',aliases:['Sting']}),null);
});
test('Muta keeps his Japanese career even in a WCW-only sample with a bad AEW credit',()=>{
 const g=build({matches:[{...m,kind:'Singles',event:'WCW Clash of the Champions',promotion:'WCW',date:'1991-06-12',sides:[['The Great Muta'],['Lex Luger']]}],aliases:{'The Great Muta':['The Great Nita']}});
 const careers={'The Great Muta':{promotions:['AEW'],promotionReferences:[{...m,event:'Local show',promotion:'AEW'}]}};
 const lookupCareer=mysteryLookup(buildGrid(g,careers,'muta',{boardLimit:1}));
 const q=buildMysteryBank(g,require('./game-pairs').names,{lookupCareer,careers}).find(q=>q.name==='The Great Muta');
 assert.equal(q.name,'The Great Muta');
 assert.ok(q.aliases.includes('Keiji Mutoh'));
 assert.ok(!q.aliases.includes('The Great Nita'));
 assert.match(q.clues[0].text,/1984/);
 for(const name of ['WCW','NJPW','AJPW','NOAH','WRESTLE-1','TNA','Wrestle Kingdom'])assert.ok(q.clues[1].text.includes(name),name);
 assert.doesNotMatch(q.clues[1].text,/AEW/);
 assert.ok(q.references.some(r=>r.url.endsWith('/the-great-muta')));
 assert.equal(g.edgeCount,1);
});
test('Split Foley gimmicks do not cost the canonical profile its ECW credit',()=>{
 const g=build({matches:[{...m,sides:[['Mick Foley'],['Sting']]},{...m,sides:[['Cactus Jack'],['Vader']]}]});
 const model=RingGrid.prepare(buildGrid(g,{},'split',{boardLimit:1}));
 assert.ok(RingGrid.profileFacts(model,'Mick Foley').promotions.some(f=>f.label==='ECW'));
 assert.notEqual(model.resolve('Mick Foley'),model.resolve('Cactus Jack'));
 assert.equal(g.edges('Mick Foley','Vader').length,0);
});

test('Mystery portraits cover all candidates and follow aliases in both modes',()=>{
 const {reviews,reviewFor}=require('./promotion-reviews');
 for(const r of reviews)assert.ok(['male','female'].includes(r.silhouette));
 for(const q of mysteryDaily)assert.ok(reviewFor(q).silhouette);
 for(const [name,type] of [['Keiji Muto','male'],['Trish Stratus','female'],['Mercedes Moné','female'],['Adam Page','male']]){
  assert.equal(reviewFor({name,aliases:[]}).silhouette,type);
 }
});

test('each game menu links to all seven games and marks the current page',()=>{
 const {decorate,games}=require('./arcade'), read=path=>require('node:fs').readFileSync(path,'utf8');
 for(const [id,[name]] of Object.entries(games)){
  const html=decorate(read('frontend/'+(id==='index'?'template':id)+'.html'),id,read);
  assert.ok(!/<!--(?:ARCADE|GAME_\w+|SCORE_LABEL)-->/.test(html),id);
  const menu=html.match(/<nav aria-label="Games">([\s\S]*?)<\/nav>/)[1];
  assert.equal(menu.match(/aria-current="page"/g).length,1);
  assert.equal(menu.match(/<a /g).length,7);
  assert.equal(menu.match(/aria-current="page"><svg.*?<\/svg>([^<]+)/)[1],name);
 }
});

test('Mystery Wrestler portraits have local WebP files, attribution and reviewed identities',()=>{
 const fs=require('node:fs'),photos=require('./mystery-portraits.json');
 const {reviews,reviewFor}=require('./promotion-reviews');
 assert.deepEqual(Object.keys(photos).sort(),reviews.map(r=>r.name).sort());
 const files=new Set();
 for(const [name,photo] of Object.entries(photos)){
  assert.match(photo.file,/^[a-z0-9-]+[.]webp$/);
  assert.ok(!files.has(photo.file),name);
  files.add(photo.file);
  const data=fs.readFileSync('portraits/'+photo.file);
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(data.readUInt32LE(4)+8,data.length);
  assert.ok(photo.credit.trim()&&photo.title.trim(),name);
  assert.match(photo.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  if(!photo.license.startsWith('Public domain')){
   const url=new URL(photo.terms);
   assert.equal(url.origin,'https://creativecommons.org');
   const expected=photo.license==='CC0'?'/publicdomain/zero/1.0':('/licenses/'+photo.license.slice(3).toLowerCase().replace(' ','/'));
   assert.ok(url.pathname.startsWith(expected),name);
  }
 }
 assert.deepEqual([...files].sort(),fs.readdirSync('portraits').filter(f=>f.endsWith('.webp')).sort());
 for(const q of mysteryDaily)assert.ok(photos[reviewFor(q).name],q.name);
});

test('native result sharing reads the current score, handles cancellation and keeps copy available',async()=>{
 const source=require('node:fs').readFileSync('frontend/arcade.js','utf8');
 const document={addEventListener(){},createElement(){return {}}};
 const navigator={},arcade=new Function('document','window','navigator',source+';return Arcade;')(document,{},navigator);
 let button,text='first round',shared;
 const copy={before(b){button=b;}},status={};
 arcade.nativeShare(copy,status,()=>text);
 assert.equal(button,undefined);
 navigator.share=async data=>{shared=data;};
 arcade.nativeShare(copy,status,()=>text);
 text='next round';
 await button.onclick();
 assert.deepEqual(shared,{text});
 navigator.share=async()=>{throw {name:'AbortError'};};
 await button.onclick();
 assert.equal(status.textContent,'');
 navigator.share=async()=>{throw Error('unsupported');};
 await button.onclick();
 assert.match(status.textContent,/copy button/);
});

test('skipping a clue does not summon the mobile keyboard',()=>{
 const source=require('node:fs').readFileSync('frontend/arcade.js','utf8');
 let mobile=true,focused=true;
 const arcade=new Function('document','window','matchMedia',source+';return Arcade;')({addEventListener(){}},{},()=>({matches:mobile}));
 const field={focus(){focused=true;},blur(){focused=false;}};
 arcade.showClue(field,null);
 assert.equal(focused,false);
 mobile=false;
 arcade.showClue(field,null);
 assert.equal(focused,true);
});

const Bell=require('./before-the-bell'),bellBank=require('./before-the-bell-events.json');
test('Before the Bell has a dated, sourced, unique bank',()=>{
 assert.ok(Bell.validate(bellBank).length>=330);
 const dates=bellBank.map(q=>q.date);
 assert.deepEqual(dates,dates.slice().sort()); // The coverage label uses the first and last events.
 const first=bellBank[0];
 for(const patch of [{date:'2025-02-29'},{date:bellBank[1].date},{title:bellBank[1].title},{brand:''},{source:''}]){
  assert.throws(()=>Bell.validate([{...first,...patch},...bellBank.slice(1)]));
 }
});
test('Before the Bell deals a full cycle without repeats or solved puzzles',()=>{
 let history=['retired'],previous=[];
 const rounds=Math.floor(bellBank.length/Bell.size);
 const cycle=bellBank.slice(0,rounds*Bell.size);
 for(let i=0;i<=rounds;i++){
  const round=Bell.deal(cycle,history,()=>0.99999);
  const dates=round.order.map(q=>q.date);
  assert.equal(new Set(dates).size,5);
  assert.ok(dates.every(d=>!previous.includes(d)));
  if(i<rounds)assert.ok(dates.every(d=>!history.includes(d)));
  assert.ok(Bell.score(round.order)<10);
  history=round.history;previous=dates;
  assert.equal(history.length,(i%rounds+1)*Bell.size);
 }
 const partial=Bell.deal(bellBank.slice(0,12),history,()=>0);
 const next=Bell.deal(bellBank.slice(0,12),partial.history,()=>0);
 assert.equal(new Set([...partial.order,...next.order]).size,10);
});
test('Before the Bell scores all 120 permutations and preserves picks in the reveal',()=>{
 const sorted=bellBank.slice(0,5).sort((a,b)=>a.date.localeCompare(b.date));
 let count=0;
 function check(picks,remaining){
  if(remaining.length){
   for(const q of remaining)check([...picks,q],remaining.filter(x=>x!==q));
   return;
  }
  count++;
  const positions=sorted.map(q=>picks.indexOf(q)+1);
  const missed=positions.reduce((n,p,i)=>n+positions.slice(i+1).filter(x=>x<p).length,0);
  const result=Bell.finish(Object.freeze(picks));
  assert.equal(result.points,10-missed);
  assert.deepEqual(result.timeline,sorted.map((q,i)=>({...q,picked:positions[i]})));
 }
 check([],sorted);
 assert.equal(count,120);
 assert.throws(()=>Bell.finish(sorted.slice(1)));
 assert.equal(Bell.move(sorted,0,-1),sorted);
 const swap=Bell.move(Object.freeze(sorted),0,1);
 assert.deepEqual(Bell.move(swap,1,0),sorted);
 assert.equal(Bell.share(null),null);
 assert.equal(Bell.share(Bell.finish(swap)),'RingLink · Before the Bell\n9/10 pairs in order\n3/5 exact placements');
});

const firstRun=require('./mystery-wrestler-january-2027.json');
const winterRun=require('./mystery-wrestler-winter-2027.json');
const lateWinterRun=require('./mystery-wrestler-late-winter-2027.json');
const winterGames=[...winterRun,...lateWinterRun];
const bonusMystery=[...firstRun,...winterGames];
test('both daily games cover 60 distinct UTC dates and preserve daily numbering',()=>{
 assert.equal(firstRun.length,20);assert.equal(winterRun.length,20);assert.equal(lateWinterRun.length,20);
 assert.equal(Challenges.bonus.start,'2027-01-05');
 assert.equal(Challenges.bonus.pairs.length,bonusMystery.length);
 const bonus={start:Challenges.bonus.start,puzzles:bonusMystery};
 const {reviewFor}=require('./promotion-reviews');
 const oldWrestlers=new Set(mysteryDaily.map(q=>reviewFor(q).name));
 const identities=bonusMystery.map(q=>reviewFor(q).name);
 assert.equal(new Set(identities).size,bonusMystery.length);
 assert.ok(identities.every(n=>!oldWrestlers.has(n)));
 MysteryWrestler.validate([...mysteryDaily,...bonusMystery]);
 const key=pair=>pair.slice().sort().join('|');
 const oldPairs=new Set(Challenges.schedule.map(key));
 assert.equal(new Set(Challenges.bonus.pairs.map(key)).size,bonusMystery.length);
 assert.ok(Challenges.bonus.pairs.every(p=>!oldPairs.has(key(p))));
 const g=build(require('./data.json'));
 for(let i=-1;i<=bonusMystery.length;i++){
  const day=new Date(Date.parse(bonus.start)+i*86400000).toISOString().slice(0,10);
  const c=Challenges.daily(day), m=MysteryWrestler.daily(mysteryDaily,day,day,bonus);
  assert.equal(Challenges.key(c),'ringlink-daily-v1-'+day);
  assert.equal(MysteryWrestler.key(m),'ringlink-mystery-v1-'+day);
  if(i<0||i>=bonusMystery.length){
   assert.deepEqual(c.pair,Challenges.schedule[(c.number-1)%Challenges.schedule.length]);
   const baseDay=i<0?day:PlayerRecords.shift(day,-bonusMystery.length);
   assert.equal(m.puzzle,MysteryWrestler.daily(mysteryDaily,baseDay,day).puzzle);
  }else{
   assert.deepEqual(c.pair,Challenges.bonus.pairs[i]);
   assert.ok(Challenges.resolve(g,c.pair,require('./game-pairs').names),day+': '+c.pair);
   assert.equal(m.puzzle,bonusMystery[i]);
   assert.ok(MysteryWrestler.isCorrect(m.puzzle,m.puzzle.name));
  }
 }
 assert.equal(MysteryWrestler.daily(mysteryDaily,bonus.start,'2027-01-04',bonus),null);
});

test('winter handoff: preserve the first two packs and resume the base games on March 6',()=>{
 const bonus={start:Challenges.bonus.start,puzzles:bonusMystery};
 for(const [day,number,puzzle,pair] of [
  ['2027-01-24',53,firstRun.at(-1),['AR Fox','Kevin Knight']],
  ['2027-01-25',54,winterRun[0],['Sting','Adam Copeland']],
  ['2027-02-13',73,winterRun.at(-1),['Ric Flair','Mike Bailey']],
  ['2027-02-14',74,lateWinterRun[0],['Sting','The Undertaker']],
  ['2027-03-05',93,lateWinterRun.at(-1),['Adam Copeland','Ricky Starks']],
  ['2027-03-06',94,mysteryDaily[26],Challenges.schedule[93]]
 ]){
  const d=Challenges.daily(day),m=MysteryWrestler.daily(mysteryDaily,day,day,bonus);
  assert.equal(d.number,number);assert.deepEqual(d.pair,pair);
  assert.equal(m.number,number-7);assert.equal(m.puzzle,puzzle);
  assert.equal(MysteryWrestler.daily(mysteryDaily,day,PlayerRecords.shift(day,-1),bonus),null);
 }
});

test('new connections need an intermediate opponent, avoid spoilers and support completed saves',()=>{
 const g=build(require('./data.json')),groups=require('./game-pairs').names;
 const lastSeen=new Map();
 for(let i=0;i<winterGames.length;i++){
  const day=PlayerRecords.shift('2027-01-25',i);
  const challenge=Challenges.daily(day),{pair,best}=Challenges.resolve(g,challenge.pair,groups);
  assert.ok(best>=2&&best<=6,day);
  for(const name of pair){
   assert.ok(!MysteryWrestler.isCorrect(winterGames[i],name),day);
   if(lastSeen.has(name))assert.ok(i-lastSeen.get(name)>=7,day+': '+name);
   lastSeen.set(name,i);
  }
  const chain=g.path(...pair),record={chain,outcome:'solved',hints:0,best};
  assert.equal(chain.length,best+1);
  assert.deepEqual(Challenges.validSave(record,g,pair).chain,chain);
 }
});

test('winter identities have sourced clues, accepted aliases, portraits and spoiler-free shares',()=>{
 const {reviewFor}=require('./promotion-reviews'),photos=require('./mystery-portraits.json');
 const bonus={start:Challenges.bonus.start,puzzles:bonusMystery};
 for(const [i,q] of winterGames.entries()){
  const review=reviewFor(q),day=PlayerRecords.shift('2027-01-25',i);
  const challenge=MysteryWrestler.daily(mysteryDaily,day,day,bonus);
  assert.ok(photos[review.name]);assert.ok(q.references.some(r=>r.url===review.sources[0].url));
  assert.ok(q.evidence.every(m=>q.references.some(r=>r.url===m.url)));
  assert.equal(new Set(q.clues.map(c=>c.text)).size,5);
  const store=new Map(),storage={getItem:key=>store.get(key),setItem:(key,val)=>store.set(key,val)};
  for(const alias of [q.name,...q.aliases,...review.group]){
   const state=MysteryWrestler.move(MysteryWrestler.initial(challenge),alias);
   assert.equal(state.outcome,'solved',alias);
   MysteryWrestler.save(storage,state);
   assert.equal(MysteryWrestler.restore(storage,challenge).outcome,'solved');
   assert.ok(!MysteryWrestler.share(state).includes(q.name));
  }
  let skipped=MysteryWrestler.initial(challenge);
  for(let j=0;j<5;j++)skipped=MysteryWrestler.move(skipped,null);
  assert.equal(skipped.outcome,'failed');
 }
});

test('first 100 Mystery Wrestler dates have no repeat identity before the base cycle wraps',()=>{
 const bonus={start:Challenges.bonus.start,puzzles:bonusMystery};
 const {reviewFor}=require('./promotion-reviews');
 const identity=day=>reviewFor(MysteryWrestler.daily(mysteryDaily,day,day,bonus).puzzle).name;
 const first100=Array.from({length:100},(_,i)=>identity(PlayerRecords.shift(MysteryWrestler.epoch,i)));
 assert.equal(new Set(first100).size,100);
 for(let i=0;i<14;i++){
  const date=PlayerRecords.shift('2027-03-06',i);
  assert.equal(MysteryWrestler.daily(mysteryDaily,date,date,bonus).puzzle,mysteryDaily[26+i]);
 }
 assert.equal(identity('2027-03-20'),first100[0]);
});
