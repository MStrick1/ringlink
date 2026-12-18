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
 return {badge,eventTitle,profiles,result,pulse,reveal};
})();
