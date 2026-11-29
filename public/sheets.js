// Sheet gestures stay local to the modal. Edge Back, text selection, native
// controls and pinch zoom retain their browser behavior.
export function mountSheet(section,{win=window,doc=document,onDismiss,blocked=()=>false}={}){
 const grip=section.querySelector('.sheet-header');let drag=null,touch=null,timer=0,disposed=false;
 const zoomed=()=>Math.abs((win.visualViewport?.scale||1)-1)>.05;
 const edge=x=>x<24||x>win.innerWidth-24;
 const reset=(animate=true)=>{
  const previous=drag;drag=null;
  if(previous)try{grip.releasePointerCapture(previous.id);}catch{}
  win.clearTimeout(timer);section.classList.remove('sheet-dragging');
  section.style.transition=animate&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches?'transform 160ms ease-out':'none';
  section.style.transform='';timer=win.setTimeout(()=>{if(!disposed)section.style.removeProperty('transition');},180);
 };
 const start=e=>{
  if(drag&&e.pointerId!==drag.id){reset();return;}
  if(disposed||blocked()||zoomed()||!e.isPrimary||e.button!==0||edge(e.clientX)||e.target.closest('button,a,input,select,textarea'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastY:e.clientY,time:e.timeStamp,velocity:0,distance:0,active:false};
 };
 const move=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(blocked()||zoomed()){reset();return;}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.active){
   if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
   if(dy<=0||Math.abs(dx)>dy){reset(false);return;}
   drag.active=true;try{grip.setPointerCapture?.(e.pointerId);}catch{}section.classList.add('sheet-dragging');section.style.transition='none';
  }
  e.preventDefault();const elapsed=e.timeStamp-drag.time;
  if(elapsed>0)drag.velocity=(e.clientY-drag.lastY)/elapsed;
  drag.time=e.timeStamp;drag.lastY=e.clientY;drag.distance=Math.max(0,dy);
  section.style.transform=`translateY(${Math.min(drag.distance,section.getBoundingClientRect().height)}px)`;
 };
 const end=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const threshold=Math.min(120,Math.max(64,section.getBoundingClientRect().height*.22));
  const dismiss=drag.active&&!blocked()&&!zoomed()&&(drag.distance>=threshold||(drag.distance>=40&&drag.velocity>.65&&e.timeStamp-drag.time<120));
  reset();if(dismiss)onDismiss();
 };
 const cancel=e=>{if(drag&&e.pointerId===drag.id)reset();};
 const second=e=>{if(drag&&e.pointerId!==drag.id)reset();};
 const touchStart=e=>{
  touch=null;if(e.touches.length!==1||zoomed()||edge(e.touches[0].clientX)||e.target.closest('.sheet-header,input,textarea,select,[contenteditable],.ols-pills,.home-carousel-track'))return;
  touch={x:e.touches[0].clientX,y:e.touches[0].clientY};
 };
 const touchMove=e=>{
  if(!touch)return;
  if(e.touches.length!==1||zoomed()||doc.getSelection?.()?.isCollapsed===false){touch=null;return;}
  const dx=Math.abs(e.touches[0].clientX-touch.x),dy=Math.abs(e.touches[0].clientY-touch.y);
  if(dy>8&&dy>=dx){touch=null;return;}
  if(dx>8&&dx>dy)e.preventDefault();
 };
 const touchEnd=()=>{touch=null;};
 grip.addEventListener('pointerdown',start);grip.addEventListener('pointermove',move);
 grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',cancel);grip.addEventListener('lostpointercapture',cancel);
 section.addEventListener('pointerdown',second);section.addEventListener('touchstart',touchStart,{passive:true});
 section.addEventListener('touchmove',touchMove,{passive:false});section.addEventListener('touchend',touchEnd);section.addEventListener('touchcancel',touchEnd);
 return {destroy(){disposed=true;reset(false);win.clearTimeout(timer);grip.removeEventListener('pointerdown',start);grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',end);grip.removeEventListener('pointercancel',cancel);grip.removeEventListener('lostpointercapture',cancel);section.removeEventListener('pointerdown',second);section.removeEventListener('touchstart',touchStart);section.removeEventListener('touchmove',touchMove);section.removeEventListener('touchend',touchEnd);section.removeEventListener('touchcancel',touchEnd);}};
}

export function beginSheetSave(section){
 const controls=[...section.querySelectorAll('button,input,select,textarea')],disabled=controls.map(c=>c.disabled);
 const button=section.querySelector('[type=submit]'),label=button?.textContent,status=section.querySelector('.sheet-save-status');
 controls.forEach(c=>c.disabled=true);section.setAttribute('aria-busy','true');
 if(button)button.textContent=label==='Send'?'Sending…':'Saving…';
 if(status)status.textContent=button?.textContent||'Saving…';
 return ()=>{controls.forEach((c,i)=>c.disabled=disabled[i]);section.removeAttribute('aria-busy');if(button)button.textContent=label;if(status)status.textContent='';};
}
