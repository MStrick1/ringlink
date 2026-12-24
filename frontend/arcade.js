const Arcade=(()=>{
 const el=(tag,cls,text)=>{
  const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
 };
 function closeMenu(e){
  const menu=document.querySelector('.arcade-menu[open]');
  if(!menu)return;
  if(e.type==='keydown'){
   if(e.key!=='Escape')return;
   menu.querySelector('summary').focus();
  }else if(menu.contains(e.target))return;
  menu.open=false;
 }
 document.addEventListener('click',closeMenu);
 document.addEventListener('keydown',closeMenu);
 document.addEventListener('focusin',closeMenu);
 function badge(name){return el('span','promotion-badge',name);}
 function eventTitle(root,promotion,title){
  root.replaceChildren();
  if(promotion)root.append(badge(promotion),' ');
  root.append(title);
 }
 function profiles(root,names){
  root.querySelector('.profile-links')?.remove();
  const links=el('div','profile-links','');
  for(const name of new Set(names.filter(Boolean))){
   const a=el('a','profile-link',name);
   a.href='/?mode=profile&name='+encodeURIComponent(name);
   a.setAttribute('aria-label','View profile for '+name);
   a.target='_blank';a.rel='noopener';links.append(a);
  }
  if(!links.childElementCount)return;
  links.prepend(el('span','profile-caption',links.childElementCount===1?'Wrestler profile':'Wrestler profiles'));
  root.append(links);
 }
 function result(root,marks,names){
  root.querySelector('.score-strip')?.remove();
  const strip=el('div','score-strip','');
  strip.setAttribute('aria-hidden','true');
  for(const mark of marks)strip.append(el('span',mark===null?'empty':mark?'hit':'miss',mark===null?'–':mark?'✓':'×'));
  root.querySelector('#finalScore, #answerName').after(strip);
  profiles(root,names);
 }
 function pulse(node,correct){
  if(!node)return;
  node.dataset.feedback=correct?'hit':'miss';
  if(!node.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  node.animate(correct?[{boxShadow:'inset 0 0 0 2px #81d6a1'},{boxShadow:'inset 0 0 0 2px transparent'}]:
   [0,-4,4,-2,2,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:correct?500:230});
 }
 function reveal(node){
  if(!node)return;
  node.classList.remove('revealing');
  void node.offsetWidth; // Restart the animation when a quiz reuses the same question element.
  node.classList.add('revealing');
  node.scrollIntoView({block:'nearest'});
 }
 const phone=()=>matchMedia('(max-width: 600px)').matches;
 function showClue(input,clue){
  // Keep focus for desktop keyboard play. Leave a phone keyboard closed after a skip.
  if(phone())input.blur();
  else input.focus();
  reveal(clue);
 }
 function showFeedback(next,feedback){
  next.focus({preventScroll:true});
  if(phone())feedback.scrollIntoView({block:feedback.offsetHeight>innerHeight?'start':'nearest'});
  else next.scrollIntoView({block:'nearest'});
 }
 // Only adjust the active field when the keyboard resizes the visible viewport.
 function fitKeyboard(){
  const viewport=window.visualViewport;
  if(!viewport||!phone())return;
  const style=document.documentElement.style;
  style.setProperty('--visible-height',Math.floor(viewport.height*.9)+'px');
  style.setProperty('--keyboard-space',Math.max(90,Math.floor(viewport.height*.45))+'px');
  const input=document.activeElement;
  if(!input?.matches('input,textarea'))return;
  const rect=input.getBoundingClientRect(),top=viewport.offsetTop;
  if(rect.top<top+8||rect.bottom>top+viewport.height-80)input.scrollIntoView({block:'center'});
 }
 window.visualViewport?.addEventListener('resize',fitKeyboard);
 function nativeShare(copy,status,getText){
  if(typeof navigator.share!=='function')return;
  const button=el('button','native-share','Share result');
  button.type='button';
  button.onclick=async()=>{
   const text=getText();
   if(!text)return;
   status.textContent='';
   try{await navigator.share({text});}
   catch(e){if(e.name!=='AbortError')status.textContent='Sharing unavailable. Use the copy button instead.';}
  };
  copy.before(button);
 }
 function resultActions(getText,label='Result'){
  const byId=id=>document.getElementById(id);
  const copy=byId('copy'),status=byId('copyStatus'),fallback=byId('copyFallback');
  nativeShare(copy,status,getText);
  copy.onclick=async()=>{
   const text=getText();
   if(!text)return;
   try{await navigator.clipboard.writeText(text);status.textContent=label+' copied.';fallback.hidden=true;}
   catch(e){fallback.hidden=false;fallback.value=text;fallback.focus();fallback.select();status.textContent='Select and copy your '+label.toLowerCase()+'.';}
  };
 }
 return {badge,eventTitle,profiles,result,pulse,reveal,phone,showClue,showFeedback,nativeShare,resultActions};
})();
