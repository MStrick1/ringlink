const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {pack,unpack}=require('./archive-codec');
const {build}=require('./engine');
if(!process.env.ARCHIVE_FILE)require('./prepare-archive');
const archive=process.env.ARCHIVE_FILE||(process.env.RINGLINK_IMPORT_RINGSIDE==='1'?'generated/archive.json':'data.json');
const read=n=>fs.readFileSync(path.resolve(__dirname,n),'utf8');
const {render:renderChangelog}=require('./release-notes');
const packageVersion=JSON.parse(read('package.json')).version;
const releaseNotes=renderChangelog(JSON.parse(read('changelog.json')),packageVersion,process.env.CONTEXT);
const original=JSON.parse(read(archive));
// Career-only appearance records are not part of the downloadable connection archive.
const mysteryCareers=original.meta?.mysteryCareers||{};
if(original.meta&&Object.hasOwn(original.meta,'mysteryCareers'))delete original.meta.mysteryCareers;
const packed=pack(original);
assert.deepEqual(unpack(packed),original,'Archive packing must preserve all match records and aliases');
const graph=build(original);
if(!graph.valid)throw Error('Archive has no valid matches');
const watch=['Nick Jackson','Nicholas Jackson','Jeremy Buck','Nick Massie','Nicholas Massie','Matt Jackson','Matthew Jackson','Max Buck','Matt Massie','Matthew Massie','Dax Harwood','Scott Dawson','Cash Wheeler','Dash Wilder','Jimmy Uso','Jonathan Fatu','Jey Uso','Joshua Fatu'];
const candidates=new Set(watch.flatMap(name=>[graph.resolve(name),...graph.search(name,50)]).filter(Boolean));
console.log('RingLink final graph wrestler coverage:',JSON.stringify({archive,source:original.meta?.source||'starter or custom',roster:graph.roster.length,engineSkipped:graph.skipped,profiles:[...candidates].map(name=>{const p=graph.profile(name);return {...p,opponents:graph.opponents(name).map(x=>x.name)};})},null,2));
const {auditDaily,requireCoverage}=require('./release-audit');
const Challenges=require('./challenges');
const dailyCoverage=auditDaily(graph);
const bonusCoverage=auditDaily(graph,Challenges.bonus.pairs);
console.log('RingLink bonus connection audit:',JSON.stringify(bonusCoverage));
console.log('RingLink daily challenge audit:',JSON.stringify({archive,roster:graph.roster.length,...dailyCoverage},null,2));
if(dailyCoverage.unavailable.length)console.warn('Daily challenge coverage incomplete; review the audit before production release.');
if(process.env.RINGLINK_REQUIRE_DAILY_COVERAGE==='1'){requireCoverage(dailyCoverage);requireCoverage(bonusCoverage);}
const compact=Buffer.from(JSON.stringify(packed));
const compressed=zlib.gzipSync(compact,{level:9});
const hash=crypto.createHash('sha256').update(compact).digest('hex');
const folder=path.join(__dirname,'dist','archive');
fs.rmSync(folder,{recursive:true,force:true});
fs.mkdirSync(folder,{recursive:true});
const gzipFile='archive/'+hash+'.bin',jsonFile='archive/'+hash+'.json';
fs.writeFileSync(path.join(__dirname,'dist',gzipFile),compressed);
fs.writeFileSync(path.join(__dirname,'dist',jsonFile),compact);
const startedRankings=Date.now();
const rankings=require('./connection-rankings').compute(graph);
const rankingJSON=JSON.stringify({...rankings,archiveHash:hash});
const rankingHash=crypto.createHash('sha256').update(rankingJSON).digest('hex');
const rankingFile='archive/rankings-'+rankingHash+'.json';
fs.writeFileSync(path.join(__dirname,'dist',rankingFile),rankingJSON);
console.log('RingLink connection rankings:',JSON.stringify({roster:rankings.rosterSize,components:rankings.componentCount,largest:rankings.largestSize,diameter:rankings.diameter,topDirect:rankings.direct.slice(0,3),topCentral:rankings.central.slice(0,3),network:rankings.network,records:{globalDiameter:rankings.records.globalDiameter,bridge:rankings.records.bridge,mutual:rankings.records.mutual},bytes:Buffer.byteLength(rankingJSON),milliseconds:Date.now()-startedRankings},null,2));
const safeJSON=value=>JSON.stringify(value).replace(/</g,'\\u003c');
const gridBank=require('./ring-grid-bank').buildBank(graph,mysteryCareers,hash);
const gridJSON=Buffer.from(safeJSON(gridBank));
const gridHash=crypto.createHash('sha256').update(gridJSON).digest('hex');
const gridConfig={hash:gridHash,gzip:'archive/grid-'+gridHash+'.bin',json:'archive/grid-'+gridHash+'.json'};
const gridGzip=zlib.gzipSync(gridJSON,{level:9});
fs.writeFileSync(path.join(__dirname,'dist',gridConfig.gzip),gridGzip);
fs.writeFileSync(path.join(__dirname,'dist',gridConfig.json),gridJSON);
const config={gzip:gzipFile,json:jsonFile,bytes:compressed.length,hash,rankings:rankingFile,grid:gridConfig};
const base=(process.env.RINGLINK_API_BASE||'').trim().replace(/\/$/,'');
if(base&&!/^https?:\/\//i.test(base))throw Error('RINGLINK_API_BASE must be an HTTP(S) URL');
const page=file=>require('./arcade').decorate(read(file),path.basename(file,'.html').replace('template','index'),read);
function withProfile(q){
 const name=q.name||q.answer;
 const targets=new Set([name,...(q.aliases||[])].map(graph.resolve).filter(Boolean));
 const profile=graph.resolve(name)||(targets.size===1?[...targets][0]:null);
 return {...q,profile};
}
const html=page('frontend/template.html').replace('/*ENGINE*/',()=>read('engine.js')).replace('/*RING_GRID_CORE*/',()=>read('ring-grid.js')).replace('/*CODEC*/',()=>read('archive-codec.js')).replace('/*MATCH_LINKS*/',()=>read('match-links.js')).replace('/*GAME_PAIRS*/',()=>read('game-pairs.js')).replace('/*CHALLENGES*/',()=>read('challenges.js')).replace('/*PLAYER_RECORDS*/',()=>read('player-records.js')).replace('/*DATABASE_REPORTS*/',()=>read('database-reports.js')).replace('/*ARCHIVE_CONFIG*/',()=>JSON.stringify(config)).replace('<!--CHANGELOG-->',()=>releaseNotes);
fs.writeFileSync(path.join(__dirname,'dist/index.html'),html);
const timeline=require('./before-the-bell-events.json');
require('./before-the-bell').validate(timeline);
const bellPage=page('frontend/before-the-bell.html')
 .replace('/*BELL_CORE*/',()=>read('before-the-bell.js'))
 .replace('/*BELL_BANK*/',()=>safeJSON(timeline));
fs.writeFileSync(path.join(__dirname,'dist','before-the-bell.html'),bellPage);
const plotBank=require('./plot-twist-questions.json');
require('./plot-twist').validate(plotBank);
const plotPage=page('frontend/plot-twist.html').replace('/*PLOT_TWIST*/',()=>read('plot-twist.js')).replace('/*PLOT_TWIST_BANK*/',()=>JSON.stringify(plotBank.map(withProfile)).replace(/</g,'\\u003c'));
fs.writeFileSync(path.join(__dirname,'dist/plot-twist.html'),plotPage);
const neverBank=require('./never-say-never-bank').buildBank(graph,require('./game-pairs').names,hash);
const neverPage=page('frontend/never-say-never.html').replace('/*NEVER_SAY_NEVER*/',()=>read('never-say-never.js')).replace('/*MATCH_LINKS*/',()=>read('match-links.js')).replace('/*NEVER_SAY_NEVER_BANK*/',()=>JSON.stringify(neverBank).replace(/</g,'\\u003c'));
fs.writeFileSync(path.join(__dirname,'dist/never-say-never.html'),neverPage);
const lookupCareer=require('./career-catalog').mysteryLookup(gridBank);
const mysteryDailyAudit=[];
const mysteryDaily=require('./mystery-career-clues').enrichDaily(require('./mystery-wrestler-daily.json'),graph,mysteryCareers,original.meta?.mysteryDebutYears||{},mysteryDailyAudit,lookupCareer);
console.log('RingLink Mystery Wrestler daily career audit:',JSON.stringify(mysteryDailyAudit));
const MysteryWrestler=require('./mystery-wrestler');
MysteryWrestler.validate(mysteryDaily);
assert.equal(mysteryDaily.length,40,'Preserve the v1 daily schedule; do not reorder or append');
const mysteryBonus=[
 ...require('./mystery-wrestler-january-2027.json'),
 ...require('./mystery-wrestler-winter-2027.json'),
 ...require('./mystery-wrestler-late-winter-2027.json')
];
assert.equal(mysteryBonus.length,Challenges.bonus.pairs.length,'Daily bonus games must cover the same dates');
MysteryWrestler.validate([...mysteryDaily,...mysteryBonus]);
const mysteryRandom=require('./mystery-wrestler-bank').buildBank(graph,require('./game-pairs').names,{debutYears:original.meta?.mysteryDebutYears||{},careers:mysteryCareers,lookupCareer});
// Every shipped puzzle should resolve to exactly one reviewed career.
const {reviewFor}=require('./promotion-reviews');
const reviewedMysteries=new Set();
const portraits=require('./mystery-portraits.json');
const portraitDir=path.join(__dirname,'dist','portraits');
fs.rmSync(portraitDir,{recursive:true,force:true});
fs.mkdirSync(portraitDir,{recursive:true});
for(const puzzle of [...mysteryDaily,...mysteryBonus,...mysteryRandom]){
 const review=reviewFor(puzzle);
 assert.ok(review,'Missing or ambiguous career review: '+puzzle.name);
 assert.ok(puzzle.references?.some(r=>r.url===review.sources[0].url),'Missing career citation: '+puzzle.name);
 puzzle.profile=withProfile(puzzle).profile;
 puzzle.silhouette=review.silhouette;
 const photo=portraits[review.name];
 if(photo){
  puzzle.portrait=photo;
  if(!reviewedMysteries.has(review.name)){
   assert.match(photo.file,/^[a-z0-9-]+[.]webp$/);
   fs.copyFileSync(path.join(__dirname,'portraits',photo.file),path.join(portraitDir,photo.file));
  }
 }
 reviewedMysteries.add(review.name);
}
console.log('Reviewed Mystery Wrestler identities:',reviewedMysteries.size);
const mysteryPage=page('frontend/mystery-wrestler.html').replace('/*MYSTERY_CORE*/',()=>read('mystery-wrestler.js')).replace('/*MATCH_LINKS*/',()=>read('match-links.js')).replace('/*MYSTERY_DAILY*/',()=>safeJSON(mysteryDaily)).replace('/*MYSTERY_BONUS*/',()=>safeJSON({start:Challenges.bonus.start,puzzles:mysteryBonus})).replace('/*MYSTERY_RANDOM*/',()=>safeJSON(mysteryRandom));
fs.writeFileSync(path.join(__dirname,'dist/mystery-wrestler.html'),mysteryPage);
const ringNameBank=require('./ringname-questions.json');
require('./ringname').validate(ringNameBank);
const ringNameAudit=require('./ringname-audit').auditBank(graph,ringNameBank);
console.log('RingLink RingName alias audit:',JSON.stringify(ringNameAudit));
const ringNamePage=page('frontend/ringname.html').replace('/*RINGNAME_CORE*/',()=>read('ringname.js')).replace('/*RINGNAME_BANK*/',()=>safeJSON(ringNameBank.map(withProfile)));
fs.writeFileSync(path.join(__dirname,'dist/ringname.html'),ringNamePage);
const gridPage=page('frontend/ring-grid.html').replace('/*RING_GRID_CORE*/',()=>read('ring-grid.js')).replace('/*MATCH_LINKS*/',()=>read('match-links.js')).replace('/*RING_GRID_CONFIG*/',()=>safeJSON({...gridConfig,noProfile:gridBank.roster.flatMap(([name],id)=>graph.resolve(name)===name?[]:[id])}));
fs.writeFileSync(path.join(__dirname,'dist/ring-grid.html'),gridPage);
console.log('RingLink RingGrid bank:',JSON.stringify({boards:gridBank.boards.length,categories:gridBank.categories.length,roster:gridBank.roster.length,minimumChoices:gridBank.minimumChoices,bytes:gridJSON.length,gzipBytes:gridGzip.length}));
if(process.env.RINGLINK_REQUIRE_DAILY_COVERAGE==='1'&&!gridBank.boards.length)throw Error('RingGrid needs at least one solvable board for production');
console.log('RingLink Mystery Wrestler bank:',JSON.stringify({daily:mysteryDaily.length,bonus:mysteryBonus.length,random:mysteryRandom.length,epoch:MysteryWrestler.epoch,bytes:Buffer.byteLength(mysteryPage)}));
console.log('RingLink Never Say Never bank:',JSON.stringify({documented:neverBank.questions.filter(q=>q.documented).length,undocumented:neverBank.questions.filter(q=>!q.documented).length,bytes:Buffer.byteLength(neverPage)}));
fs.writeFileSync(path.join(__dirname,'dist/config.js'),'window.RINGLINK_API_BASE='+JSON.stringify(base)+';\n');
console.log('RingLink archive:',JSON.stringify({records:original.matches.length,originalJSONBytes:Buffer.byteLength(JSON.stringify(original)),originalGzipBytes:zlib.gzipSync(Buffer.from(JSON.stringify(original)),{level:9}).length,compactJSONBytes:compact.length,downloadBytes:compressed.length,homepageBytes:Buffer.byteLength(html),hash},null,2));

