/* Verify the immutable daily schedule against the archive actually being built. */
const Challenges=require('./challenges'),GamePairs=require('./game-pairs');
function auditDaily(graph,pairs=Challenges.schedule){
 const unavailable=[],distribution=[0,0,0,0,0,0];let playable=0;
 for(let i=0;i<pairs.length;i++){
  const pair=pairs[i],resolved=Challenges.resolve(graph,pair,GamePairs.names);
  if(!resolved){unavailable.push({number:i+1,pair});continue;}
  playable++;distribution[resolved.best-1]++;
 }
 return {total:pairs.length,playable,unavailable,distribution};
}
function requireCoverage(report){
 if(report.unavailable.length)throw Error('Daily challenge coverage incomplete: '+report.playable+'/'+report.total+'. Review the unavailable pairs; do not silently reorder the schedule.');
}
module.exports={auditDaily,requireCoverage};
