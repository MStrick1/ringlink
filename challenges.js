/* Immutable v1 schedule. Do not reorder after release. */
const Challenges=(()=>{
 const epoch='2026-12-03',version='v1',DAY=86400000;
 const schedule=[["Nick Wayne","Adam Copeland"],["Swerve Strickland","Shawn Michaels"],["Claudio Castagnoli","Shelton Benjamin"],["CM Punk","Matt Jackson"],["Nick Jackson","Chris Jericho"],["Shawn Michaels","Nick Wayne"],["Adam Copeland","Jack Perry"],["Austin Theory","Hulk Hogan"],["Lita","Trish Stratus"],["Nick Wayne","Claudio Castagnoli"],["Jake Roberts","Adam Copeland"],["Kenny Omega","Jack Perry"],["Darby Allin","Sting"],["Nick Wayne","CM Punk"],["Adam Copeland","The Undertaker"],["Claudio Castagnoli","Jack Perry"],["IYO SKY","Bayley"],["Bobby Lashley","Shelton Benjamin"],["Adam Copeland","Matt Jackson"],["Jack Perry","CM Punk"],["Shawn Michaels","Claudio Castagnoli"],["Swerve Strickland","Bobby Lashley"],["Chris Jericho","The Undertaker"],["Adam Copeland","CM Punk"],["Jack Perry","Shelton Benjamin"],["Sid Justice","AJ Styles"],["The Undertaker","Bobby Lashley"],["Triple H","Adam Copeland"],["Chris Jericho","Hangman Adam Page"],["Hulk Hogan","AJ Styles"],["Matt Jackson","Nick Wayne"],["Kenny Omega","Shelton Benjamin"],["Bobby Lashley","Adam Copeland"],["Ric Flair","CM Punk"],["Hangman Adam Page","Nick Wayne"],["Kenny Omega","Chris Jericho"],["Bobby Lashley","Shawn Michaels"],["Austin Theory","The Rock"],["Randy Savage","Triple H"],["Darby Allin","Kenny Omega"],["Jack Perry","Shawn Michaels"],["The Undertaker","Ric Flair"],["The Rock","Sid Justice"],["Matt Jackson","Nick Jackson"],["Randy Savage","Shawn Michaels"],["The Undertaker","CM Punk"],["Jack Perry","Sting"],["Sid Justice","John Cena"],["Darby Allin","Shawn Michaels"],["Randy Savage","The Undertaker"],["Sting","Chris Jericho"],["Jack Perry","Bobby Lashley"],["Swerve Strickland","Hangman Adam Page"],["Randy Savage","CM Punk"],["Nick Wayne","Chris Jericho"],["Bobby Lashley","Sting"],["Shelton Benjamin","Ric Flair"],["CM Punk","Triple H"],["Nick Wayne","Kenny Omega"],["Swerve Strickland","Sting"],["Bobby Lashley","Ric Flair"],["Christian Cage","CM Punk"],["Shawn Michaels","Triple H"],["Sting","Kenny Omega"],["Bobby Lashley","Matt Jackson"],["Chris Jericho","Ric Flair"],["Claudio Castagnoli","Christian Cage"],["Sting","Shelton Benjamin"],["Jack Perry","Nick Wayne"],["CM Punk","Jake Roberts"],["Christian Cage","Kenny Omega"],["Shelton Benjamin","The Undertaker"],["Jey Uso","Jimmy Uso"],["Becky Lynch","Trish Stratus"],["Swerve Strickland","Kenny Omega"],["Chris Jericho","Bobby Lashley"],["Shelton Benjamin","Darby Allin"],["Sting","Hangman Adam Page"],["The Rock","AJ Styles"],["Christian Cage","Shawn Michaels"],["Darby Allin","Bobby Lashley"],["Claudio Castagnoli","Matt Jackson"],["Nick Jackson","Swerve Strickland"],["CM Punk","Shawn Michaels"],["Hangman Adam Page","Bobby Lashley"],["Adam Copeland","Claudio Castagnoli"],["Austin Theory","Sid Justice"],["The Undertaker","Christian Cage"],["Nick Jackson","Bobby Lashley"],["Claudio Castagnoli","Hangman Adam Page"],["Matt Jackson","Swerve Strickland"],["Sting","Christian Cage"],["Nick Jackson","Shelton Benjamin"],["Jack Perry","Hangman Adam Page"],["CM Punk","Swerve Strickland"],["Nick Wayne","Christian Cage"],["Becky Lynch","Lita"],["Hangman Adam Page","Kenny Omega"],["Nick Jackson","CM Punk"],["Christian Cage","Ric Flair"],["Jack Perry","Chris Jericho"],["Shelton Benjamin","Matt Jackson"],["Nick Jackson","Shawn Michaels"],["Christian Cage","Jake Roberts"],["Bobby Lashley","Kenny Omega"],["Swerve Strickland","Claudio Castagnoli"],["Shelton Benjamin","Adam Copeland"],["Ric Flair","Jake Roberts"],["Hangman Adam Page","Darby Allin"],["Jack Perry","Swerve Strickland"],["Christian Cage","Adam Copeland"],["Jake Roberts","Shawn Michaels"],["Austin Theory","AJ Styles"],["Swerve Strickland","Shelton Benjamin"],["Ric Flair","Adam Copeland"],["Darby Allin","The Undertaker"],["Nick Wayne","Nick Jackson"],["Chris Jericho","Triple H"],["Shawn Michaels","Adam Copeland"],["Christian Cage","Swerve Strickland"],["Nick Wayne","Sting"],["Randy Savage","Chris Jericho"],["Darby Allin","Adam Copeland"],["Shawn Michaels","Matt Jackson"],["Hangman Adam Page","Shelton Benjamin"],["Triple H","Jake Roberts"],["Randy Savage","Christian Cage"],["Darby Allin","CM Punk"],["Shawn Michaels","Shelton Benjamin"],["Chris Jericho","Jake Roberts"],["Jack Perry","Nick Jackson"],["CM Punk","Claudio Castagnoli"],["Christian Cage","Hangman Adam Page"],["John Cena","Hulk Hogan"],["Matt Jackson","Jack Perry"],["Claudio Castagnoli","Nick Jackson"],["Bobby Lashley","CM Punk"],["Darby Allin","Chris Jericho"],["Matt Jackson","Christian Cage"],["Claudio Castagnoli","Kenny Omega"],["Adam Copeland","Nick Jackson"],["Shelton Benjamin","CM Punk"],["Swerve Strickland","Chris Jericho"],["Claudio Castagnoli","Sting"],["Triple H","Christian Cage"],["Randy Savage","Adam Copeland"],["Shelton Benjamin","Chris Jericho"],["Claudio Castagnoli","Bobby Lashley"],["Nick Jackson","Christian Cage"],["Swerve Strickland","Adam Copeland"],["Matt Jackson","Chris Jericho"],["Ric Flair","Triple H"],["Christian Cage","Jack Perry"],["Jake Roberts","Randy Savage"],["Chris Jericho","Claudio Castagnoli"],["Darby Allin","Ric Flair"]];
 // A bounded bonus block: leave the base cycle and existing saves intact.
 const bonus={start:"2027-01-05",pairs:[
  // January 5–24. Entries are positional; only append to the end.
  ["AR Fox","The Undertaker"],
  ["Dakota Kai","IYO SKY"],
  ["Ricky Starks","Shelton Benjamin"],
  ["Kevin Knight","Ric Flair"],
  ["Bayley","Lita"],
  ["Brody King","Bobby Lashley"],
  ["Big Bill","Jake Roberts"],
  ["Trish Stratus","Dakota Kai"],
  ["Sami Zayn","Jimmy Uso"],
  ["AR Fox","Randy Savage"],
  ["Becky Lynch","IYO SKY"],
  ["Brody King","Chris Jericho"],
  ["Ricky Starks","Ric Flair"],
  ["Dakota Kai","Lita"],
  ["Big Bill","Nick Wayne"],
  ["Kevin Owens","Jey Uso"],
  ["Brody King","Mike Bailey"],
  ["Trish Stratus","IYO SKY"],
  ["Ricky Starks","Kenny Omega"],
  ["AR Fox","Kevin Knight"],
  // January 25–February 13 (UTC).
  ["Sting","Adam Copeland"],
  ["Darby Allin","Randy Savage"],
  ["The Undertaker","Mike Bailey"],
  ["Ricky Starks","Christian Cage"],
  ["Bobby Lashley","AR Fox"],
  ["Jake Roberts","Nick Wayne"],
  ["Hangman Adam Page","Shawn Michaels"],
  ["Kenny Omega","CM Punk"],
  ["Kevin Knight","Triple H"],
  ["Big Bill","Shelton Benjamin"],
  ["Jack Perry","The Undertaker"],
  ["Ric Flair","Claudio Castagnoli"],
  ["Nick Jackson","Ricky Starks"],
  ["Jake Roberts","Matt Jackson"],
  ["Brody King","Shawn Michaels"],
  ["Triple H","AR Fox"],
  ["Kevin Knight","Randy Savage"],
  ["Adam Copeland","Hangman Adam Page"],
  ["Swerve Strickland","Big Bill"],
  ["Ric Flair","Mike Bailey"],
  // February 14–March 5 (UTC).
  ["Sting","The Undertaker"],
  ["Claudio Castagnoli","Jake Roberts"],
  ["AR Fox","Christian Cage"],
  ["Bobby Lashley","Randy Savage"],
  ["Chris Jericho","Kevin Knight"],
  ["Adam Copeland","Kenny Omega"],
  ["Mike Bailey","Triple H"],
  ["Brody King","Nick Wayne"],
  ["CM Punk","Sting"],
  ["Darby Allin","Jake Roberts"],
  ["Bobby Lashley","Ricky Starks"],
  ["Kevin Knight","Shawn Michaels"],
  ["Hangman Adam Page","Ric Flair"],
  ["Nick Jackson","Triple H"],
  ["Mike Bailey","Swerve Strickland"],
  ["AR Fox","Sting"],
  ["Randy Savage","Shelton Benjamin"],
  ["Big Bill","Matt Jackson"],
  ["Kevin Knight","The Undertaker"],
  ["Adam Copeland","Ricky Starks"]
 ]};
 function today(now=new Date()){return now.toISOString().slice(0,10);}
 function daily(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
  const t=Date.parse(day+'T00:00:00Z');
  if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==day)return null;
  const n=(t-Date.parse(epoch+'T00:00:00Z'))/DAY+1;
  const offset=(t-Date.parse(bonus.start))/DAY;
  const pair=bonus.pairs[offset]||schedule[(n-1)%schedule.length];
  return n>=1?{mode:'daily',day,number:n,version,pair:pair.slice()}:null;
 }
 function resolve(graph,pair,groups=[]){
  if(!Array.isArray(pair)||pair.length!==2||pair.some(n=>typeof n!=='string'||!n.trim()||n.length>200))return null;
  function lookup(n){
   const exact=graph.resolve(n);if(exact)return exact;
   const group=groups.find(g=>g.some(a=>a.toLowerCase()===n.toLowerCase()));
   if(!group)return null;
   const found=[...new Set(group.map(a=>graph.resolve(a)).filter(Boolean))];
   return found.length===1?found[0]:null;
  }
  const a=lookup(pair[0]),b=lookup(pair[1]);if(!a||!b||a===b)return null;
  const route=graph.path(a,b);return route&&route.length>=2&&route.length<=7?{pair:[a,b],best:route.length-1}:null;
 }
 function key(c){return 'ringlink-daily-'+c.version+'-'+c.day;}
 // Record the directed connection exposed by a hint, not just the current move.
 // Retain this history even after undo: re-adding a known connection is still assisted.
 function rememberHint(history,from,to){
  return history.some(([a,b])=>a===from&&b===to)?history:[...history,[from,to]];
 }
 function hintedMoves(chain,history=[]){
  return chain.slice(1).map((n,i)=>history.some(([a,b])=>a===chain[i]&&b===n));
 }
 function validSave(s,graph,pair){
  if(!s||!Array.isArray(s.chain)||s.chain.length<1||s.chain.length>7||!['playing','solved','failed','revealed'].includes(s.outcome)||!Number.isSafeInteger(s.hints)||s.hints<0)return null;
  if(s.chain.some(n=>typeof n!=='string'||!graph.resolve(n)))return null;
  const chain=s.chain.map(n=>graph.resolve(n));
  if(chain[0]!==pair[0]||new Set(chain).size!==chain.length||!chain.slice(1).every((n,i)=>graph.edges(chain[i],n).length))return null;
  if((s.outcome==='solved')!==(chain.at(-1)===pair[1])||(s.outcome==='failed'&&chain.length!==7)||(s.outcome==='playing'&&chain.length===7))return null;
  let hintEdges=[],hintHistoryComplete=s.hintHistoryComplete!==false&&(Array.isArray(s.hintEdges)||s.hints===0);
  if(Array.isArray(s.hintEdges)){
   if(s.hintEdges.length>s.hints)hintHistoryComplete=false;
   else for(const edge of s.hintEdges){
    if(!Array.isArray(edge)||edge.length!==2||edge.some(n=>typeof n!=='string')){hintHistoryComplete=false;continue;}
    const [a,b]=edge.map(n=>graph.resolve(n));
    if(!a||!b||!graph.edges(a,b).length){hintHistoryComplete=false;continue;}
    hintEdges=rememberHint(hintEdges,a,b);
   }
  }
  if(s.hints>0&&!hintEdges.length)hintHistoryComplete=false;
  return {chain,outcome:s.outcome,hints:s.hints,best:Number.isInteger(s.best)&&s.best>=1&&s.best<=6?s.best:null,hintEdges,hintHistoryComplete};
 }
 // One symbol per accepted connection; the terminal symbol is not a move.
 function resultMotif(s){
  const links=Array.from({length:s.moves},(_,i)=>s.assisted?.[i]?'💡':s.hintHistoryComplete===false&&s.hints>0?'❔':'🔗');
  const finish=s.outcome==='solved'?(s.moves===s.best&&s.hints===0?'🏆':'🏁'):s.outcome==='failed'?'❌':s.outcome==='revealed'?'🏳️':'';
  return [links.join('—'),finish].filter(Boolean).join('  |  ');
 }
 function resultText(c,s,link){
  const title=c.mode==='daily'?'RingLink Daily #'+String(c.number).padStart(3,'0'):'RingLink Challenge';
  const motif=resultMotif(s);
  return [title,c.pair.join(' → '),motif,s.outcome==='solved'?'Solved in '+s.moves+' '+(s.moves===1?'connection':'connections'):s.outcome==='revealed'?'Solution revealed after '+s.moves+' connections':'Not solved in six connections','Archive best: '+s.best,'Hints used: '+s.hints,s.hintHistoryComplete===false&&s.hints>0?'Some earlier hint locations are unknown.':'',link].filter(Boolean).join('\n');
 }
 return {epoch,version,schedule,bonus,today,daily,resolve,key,rememberHint,hintedMoves,validSave,resultMotif,resultText};
})();
if(typeof module!=='undefined')module.exports=Challenges;
