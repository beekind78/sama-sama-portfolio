const REGION='[data-page-swipe]';
const CONTROL='button,a,summary,input,select,textarea,label,form,[contenteditable]:not([contenteditable=false]),[role=button]';
const NATIVE_SCROLL='.ols-pills,.home-carousel-track';
const EDGE=24;
const AXIS_DISTANCE=8;
const MIN_DISTANCE=48;
const CLICK_WINDOW=300;

export function mountPageSwipe(main,{win=window,doc=document,onSwipe,blocked=()=>false}){
 let active=null,ghost=null,pending=0;
 const unavailable=()=>blocked()||Math.abs((win.visualViewport?.scale||1)-1)>.05
  ||doc.getSelection?.()?.isCollapsed===false;
 const reset=()=>{
  active=null;ghost=null;
  if(pending){win.clearTimeout(pending);pending=0;}
 };
 const begin=(target,x,y,id,kind)=>{
  if(unavailable()||x<=EDGE||x>=win.innerWidth-EDGE)return;
  const region=target?.closest?.(REGION);
  if(!region?.dataset.pageSwipe||!main.contains(region)||target.closest(NATIVE_SCROLL))return;
  const control=target.closest(CONTROL);
  if(control&&!control.matches('button[data-swipe-tap]'))return;
  active={id,x,y,region,kind,horizontal:false};
 };
 const complete=(event,x,y)=>{
  const gesture=active;
  active=null;
  if(!main.contains(gesture.region)||unavailable())return;
  const {region,id,kind}=gesture;
  const dx=x-gesture.x,dy=Math.abs(y-gesture.y);
  const touch=kind==='touch';
  const longEnough=Math.abs(dx)>=MIN_DISTANCE;
  if(touch?!gesture.horizontal:!longEnough||Math.abs(dx)<dy*1.5)return;
  ghost={id:touch?null:id,x:gesture.x,y:gesture.y,endX:x,endY:y,time:event.timeStamp};
  if(!longEnough||(touch&&Math.abs(dx)<=dy))return;
  const commit=()=>{
   pending=0;
   if(main.contains(region)&&!unavailable())onSwipe(region.dataset.pageSwipe,dx<0?1:-1);
  };
  // Let the release reach its original node before touching the view.
  if(touch)pending=win.setTimeout(commit,0);
  else commit();
 };

 const pointerStart=event=>{
  if(event.pointerType==='touch')return;
  const alreadyActive=active!==null;
  reset();
  if(alreadyActive||!event.isPrimary||event.button!==0)return;
  begin(event.target,event.clientX,event.clientY,event.pointerId,'pointer');
 };
 const pointerMove=event=>{
  if(active?.kind!=='pointer'||active.id!==event.pointerId)return;
  const dx=Math.abs(event.clientX-active.x),dy=Math.abs(event.clientY-active.y);
  if(unavailable()||(event.pointerType==='mouse'&&event.buttons===0)||(dy>14&&dy>dx*1.15))active=null;
 };
 const cancelPointer=event=>{
  if(active?.kind==='pointer'&&active.id===event.pointerId)active=null;
 };
 const pointerEnd=event=>{
  if(active?.kind==='pointer'&&active.id===event.pointerId)complete(event,event.clientX,event.clientY);
 };
 const touchStart=event=>{
  reset();
  if(event.touches.length!==1)return;
  const point=event.touches[0];
  begin(event.target,point.clientX,point.clientY,point.identifier,'touch');
 };
 const touchMove=event=>{
  if(active?.kind!=='touch'||active.region!==event.currentTarget)return;
  const point=event.touches[0];
  if(event.touches.length!==1||point.identifier!==active.id||!event.cancelable||unavailable()){
   active=null;return;
  }
  if(!active.horizontal){
   const dx=Math.abs(point.clientX-active.x),dy=Math.abs(point.clientY-active.y);
   if(dy>=AXIS_DISTANCE&&dy>dx*1.15){active=null;return;}
   if(dx<AXIS_DISTANCE||dx<dy*1.35)return;
   active.horizontal=true;
  }
  event.preventDefault();
 };
 const touchEnd=event=>{
  if(active?.kind!=='touch'||event.touches.length!==0)return;
  const point=Array.from(event.changedTouches).find(point=>point.identifier===active.id);
  if(point)complete(event,point.clientX,point.clientY);
  else active=null;
 };
 const touchCancel=()=>{if(active?.kind==='touch')active=null;};
 const suppressClick=event=>{
  if(!ghost||!event.detail)return;
  if(event.timeStamp-ghost.time>CLICK_WINDOW){ghost=null;return;}
  const near=(x,y)=>Math.hypot(event.clientX-x,event.clientY-y)<=EDGE;
  const samePointer=ghost.id!==null&&event.pointerId>0?event.pointerId===ghost.id
   :(ghost.id!==null||event.sourceCapabilities?.firesTouchEvents!==false)
     &&(near(ghost.x,ghost.y)||near(ghost.endX,ghost.endY));
  if(!samePointer)return;
  ghost=null;
  event.preventDefault();event.stopImmediatePropagation();
 };

 // Only these panels put touchmove on the synchronous scrolling path. The app
 // replaces main's children at render, so observe those swaps rather than
 // listening non-passively across native tables, chat, and scrolling pills.
 let regions=new Set();
 const syncRegions=()=>{
  const next=new Set(main.querySelectorAll(REGION));
  for(const region of regions)if(!next.has(region))region.removeEventListener('touchmove',touchMove);
  for(const region of next)if(!regions.has(region))region.addEventListener('touchmove',touchMove,{passive:false});
  regions=next;
 };
 const observer=new win.MutationObserver(syncRegions);
 observer.observe(main,{childList:true});
 syncRegions();

 const listeners=[
  ['pointerdown',pointerStart],['pointermove',pointerMove],['pointerup',pointerEnd],
  ['pointercancel',cancelPointer],['lostpointercapture',cancelPointer],
  ['touchstart',touchStart],['touchend',touchEnd],['touchcancel',touchCancel],['contextmenu',reset]
 ];
 for(const [name,fn] of listeners)win.addEventListener(name,fn,{capture:true,passive:true});
 win.addEventListener('blur',reset);
 main.addEventListener('click',suppressClick,true);
 return {destroy(){
  reset();observer.disconnect();
  for(const region of regions)region.removeEventListener('touchmove',touchMove);
  regions.clear();
  for(const [name,fn] of listeners)win.removeEventListener(name,fn,true);
  win.removeEventListener('blur',reset);
  main.removeEventListener('click',suppressClick,true);
 }};
}
