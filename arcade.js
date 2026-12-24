// Build shared navigation into the static pages. No extra client request.
const games={
 index:['Connections','#f4c653','M13 7l4-4a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7 0 M15 21l-4 4a5 5 0 0 1-7-7l5-5a5 5 0 0 1 7 0 M10 18l8-8'],
 'mystery-wrestler':['Mystery Wrestler','#c5a4ff','M3 25v-2q0-5 8-6l-1-3Q7 12 8 7a6 6 0 0 1 12 0q1 5-2 7l-1 3q8 1 8 6v2Z M12 7a2 2 0 1 1 3 2l-1 1v1 M14 14h.01'],
 'before-the-bell':['Before the Bell','#a6df77','M3 22h22v3H3z M6 20v-4a8 8 0 0 1 16 0v4 M12 8V5h4v3 M3 6l-1 4 M24 5l2 4 M10 16a4 4 0 0 1 3-4'],
 'ring-grid':['RingGrid','#5edac4','M3 3h22v22H3z M10 3v22 M18 3v22 M3 10h22 M3 18h22 M12.5 14l1 1 2-2'],
 ringname:['RingName','#ff8982','M4 10Q4 2 14 2t10 8v8l-4 6-6 2-6-2-4-6z M10 3l4 6 4-6 M7 10l5 3-1 2-4-1z M21 10l-5 3 1 2 4-1z M11 22v-3h6v3'],
 'plot-twist':['Plot Twist','#ffad66','M2 9h6l3-4h6l3 4h6v10h-6l-3 4h-6l-3-4H2z M8 9v10 M20 9v10 M14 10l2.5 4-2.5 4-2.5-4z'],
 'never-say-never':['Never Say Never','#87bcff','M3 4l6-2 3 7-6 2z M6 11l7 14 M11 9l2 4 M5 18l11-5 M7 17l-2 8 M25 4l-6-2-3 7 6 2z M22 11l-7 14 M17 9l-2 4 M23 18l-11-5 M21 17l2 8']
};
function icon(id){
 return '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+games[id][2]+'"/></svg>';
}
function links(active){
 return Object.entries(games).map(([id,[name,color]])=>'<a style="--ink:'+color+'" href="'+(id==='index'?'/':'/'+id+'.html')+'"'+(id===active?' aria-current="page"':'')+'>'+icon(id)+name+'</a>').join('');
}
function decorate(html,id,read){
 const home=id==='index', [name,color]=games[id];
 const menu='<details class="arcade-menu"><summary>Games</summary><nav aria-label="Games">'+links(id)+'</nav></details>';
 const mark='<span class="game-mark">'+icon(id)+'</span>';
 const header='<header><a class="logo" href="/">RING<span>LINK</span></a>'+(home?'<div class="archive-meta"><div id="stats" class="muted"></div><div id="archiveStatus" class="muted" role="status" aria-live="polite">Loading wrestling archive…</div></div>':'')+menu+'</header>';
 return html.replace('<!--GAME_HEADER-->',header).replace('<!--GAME_LINKS-->',()=>links(id))
  .replace('<!--GAME_MARK-->',mark)
  .replace('<!--SCORE_LABEL-->','<div class="score-label">'+icon(id)+name+' · Results</div>')
  .replace('<!--ARCADE-->','<style>:root{--ink:'+color+'}'+read('frontend/arcade.css')+'</style><script>'+read('frontend/arcade.js')+'</script>');
}
module.exports={decorate,games};
