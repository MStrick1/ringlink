'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Never=require('./never-say-never');
const Grid=require('./ring-grid');
const {build}=require('./engine');
const {buildBank:neverBank}=require('./never-say-never-bank');
const {buildBank:gridBank}=require('./ring-grid-bank');
const {names}=require('./game-pairs');
const fixture=require('./data.json');
const record={event:'Fixture',date:'2020-01-01',promotion:'Fixture',kind:'Singles',url:'https://example.com/event'};
const q=(name,documented)=>({pair:['A',name],documented,...(documented?{match:{...record,sides:[['A'],[name]]}}:{})});
const ids=s=>s.rounds.map(q=>JSON.stringify(q.pair));
test('Never Say Never deals 20 ten-question rounds before repeats, including saved history',()=>{
 const bank={questions:[...Array.from({length:140},(_,i)=>q('B'+i,true)),...Array.from({length:140},(_,i)=>q('C'+i,false))]};
 let history={seen:['invalid-previous-archive-id'],last:[]};const played=new Set();
 for(let i=0;i<20;i++){
  const round=Never.start(bank,()=>i%2?0.999:0,history);history=JSON.parse(JSON.stringify(round.history));
  assert.equal(round.rounds.length,10);assert.ok(round.rounds.some(q=>q.documented)&&round.rounds.some(q=>!q.documented));
  for(const id of ids(round)){assert.ok(!played.has(id),id);played.add(id);}
 }
 assert.equal(played.size,200);assert.ok(!history.seen.includes('invalid-previous-archive-id'));
});
test('Never Say Never consumes remaining fresh matchups before recycling a small pool',()=>{
 const bank={questions:[...Array.from({length:8},(_,i)=>q('B'+i,true)),...Array.from({length:7},(_,i)=>q('C'+i,false))]};
 const first=Never.start(bank,()=>0.5),second=Never.start(bank,()=>0.5,first.history);
 assert.equal(new Set(ids(second)).size,10);
 assert.equal(new Set([...ids(first),...ids(second)]).size,15);
});
test('All matchup answers match the actual game engine',()=>{
 const graph=build(fixture),bank=neverBank(graph,names,'starter');
 assert.ok(bank.questions.some(q=>q.documented)&&bank.questions.some(q=>!q.documented));
 for(const q of bank.questions)assert.equal(q.documented,graph.edges(...q.pair).length>0);
});
test('RingGrid adds 20 unique solvable boards without changing the first 100',()=>{
 const graph=build(fixture);
 const oldBank=gridBank(graph,{},'starter',{boardLimit:100}),bank=gridBank(graph,{},'starter');
 assert.equal(bank.boards.length,120);assert.deepEqual(bank.boards.slice(0,100),oldBank.boards);
 const model=Grid.prepare(bank);let history=[];
 for(let i=0;i<20;i++){
  const picked=Grid.chooseBoard(bank,history,()=>0);history=picked.history;
  const solution=Grid.solution(Array.from({length:9},(_,cell)=>Grid.choices(model,picked.board,cell)));
  assert.equal(new Set(solution).size,9);
 }
 assert.equal(new Set(history).size,20);
});
