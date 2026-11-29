// Match both the size and origin of the visible mobile viewport. iOS can pan it
// after focusing an input without another resize (notably after dismissing a sheet).
// A focus alone (hardware keyboard), browser toolbar or pinch zoom is not a keyboard.
export function mountViewport({win,doc,root}){
 const viewport=win.visualViewport,media=win.matchMedia('(max-width:599px), (pointer:coarse)');
 let frame=0,open=false,disposed=false,reveal=false;
 const typing=()=>{
  const el=doc.activeElement;
  return !!el&&(el.isContentEditable||el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&!['button','checkbox','radio','range','file','color','hidden','submit','reset','image'].includes(el.type));
 };
 const update=()=>{
  frame=0;if(disposed)return;
  const layout=Math.max(win.innerHeight||0,doc.documentElement.clientHeight||0);
  const scale=viewport?.scale||1,zoomed=Math.abs(scale-1)>.05;
  const height=viewport?.height||layout,gap=layout-height*scale;
  // The lower close threshold keeps the nav hidden through the closing animation.
  open=!!(media.matches&&(typing()||open)&&gap>(open?100:140));
  root.classList.toggle('keyboard-open',open);
  if(media.matches)doc.documentElement.style.setProperty('--app-height',`${zoomed&&!open?layout:height}px`);
  else doc.documentElement.style.removeProperty('--app-height');
  if(media.matches)doc.documentElement.style.setProperty('--app-top',`${zoomed&&!open?0:Math.max(0,viewport?.offsetTop||0)}px`);
  else doc.documentElement.style.removeProperty('--app-top');
  if(reveal&&media.matches)revealField(doc.activeElement,viewport,root);reveal=false;
 };
 const schedule=()=>{if(!frame&&!disposed)frame=win.requestAnimationFrame(update);};
 const resize=()=>{reveal=true;schedule();};
 viewport?.addEventListener('resize',resize);
 viewport?.addEventListener('scroll',schedule);
 win.addEventListener('scroll',schedule,{passive:true});
 win.addEventListener('resize',resize);media.addEventListener('change',resize);
 doc.addEventListener('focusin',resize);doc.addEventListener('focusout',schedule);
 update();
 return {destroy(){disposed=true;win.cancelAnimationFrame(frame);viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',schedule);win.removeEventListener('resize',resize);win.removeEventListener('scroll',schedule);media.removeEventListener('change',resize);doc.removeEventListener('focusin',resize);doc.removeEventListener('focusout',schedule);root.classList.remove('keyboard-open');doc.documentElement.style.removeProperty('--app-height');doc.documentElement.style.removeProperty('--app-top');}};
}

// Scroll only the form/page containing the focused field, never the document or
// Chat's composer. Ordinary manual scrolling must not keep snapping back to it.
export function revealField(field,viewport,root){
 if(!field?.matches?.('input:not([type=file]),textarea,select,[contenteditable=true]')||!root.contains(field)||field.id==='chat-draft')return;
 const scroll=field.closest('.sheet-body,.ols-main');if(!scroll)return;
 const box=scroll.getBoundingClientRect(),rect=field.getBoundingClientRect();
 const top=Math.max(box.top,viewport?.offsetTop||0)+12;
 const bottom=Math.min(box.bottom,(viewport?.offsetTop||0)+(viewport?.height||box.bottom))-12;
 if(bottom<=top)return;
 const delta=rect.top<top?rect.top-top:rect.bottom>bottom?Math.min(rect.bottom-bottom,rect.top-top):0;
 if(Math.abs(delta)>1)scroll.scrollTop+=delta;
}
