// Image-only transforms, independent of browser page zoom.
export function fitPhoto(width,height,boxWidth,boxHeight){
 const ratio=Math.min(boxWidth/width,boxHeight/height,1);
 return {width:Math.max(1,width*ratio),height:Math.max(1,height*ratio)};
}
export function boundPhoto(state,fit,box){
 const scale=Math.max(1,Math.min(4,Number(state.scale)||1));
 const limitX=Math.max(0,(fit.width*scale-box.width)/2),limitY=Math.max(0,(fit.height*scale-box.height)/2);
 return {scale,x:Math.max(-limitX,Math.min(limitX,Number(state.x)||0))||0,y:Math.max(-limitY,Math.min(limitY,Number(state.y)||0))||0};
}
export function zoomPhoto(state,scale,from,to=from){
 scale=Math.max(1,Math.min(4,scale));const ratio=scale/state.scale;
 return {scale,x:to.x-(from.x-state.x)*ratio,y:to.y-(from.y-state.y)*ratio};
}
export function mountPhotoViewer(host,photo,client){
 const stage=host.querySelector('[data-photo-stage]'),img=stage.querySelector('img'),status=host.querySelector('[data-viewer-status]');
 const controls=[...host.querySelectorAll('[data-zoom]')],retry=host.querySelector('[data-viewer-retry]');
 let disposed=false,serial=0,url=null,ready=false,state={scale:1,x:0,y:0},fit={width:1,height:1},box={width:1,height:1};
 let pointers=new Map(),gesture=null,tap=null,lastTap=null,ignoreMouseUntil=0;const listeners=[];
 const on=(el,name,fn,options)=>{el.addEventListener(name,fn,options);listeners.push(()=>el.removeEventListener(name,fn,options));};
 const point=e=>{const r=stage.getBoundingClientRect();return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};};
 const pair=()=>{const [a,b]=[...pointers.values()];return {mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};};
 function paint(){state=boundPhoto(state,fit,box);img.style.transform=`translate(${state.x}px,${state.y}px) scale(${state.scale})`;stage.dataset.zoomed=String(state.scale>1);host.querySelector('[data-zoom-level]').textContent=Math.round(state.scale*100)+'%';for(const b of controls)b.disabled=!ready;}
 function reset(){pointers.clear();gesture=tap=lastTap=null;state={scale:1,x:0,y:0};paint();}
 function resize(){const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;const changed=Math.abs(r.width-box.width)>1||Math.abs(r.height-box.height)>1;box={width:r.width,height:r.height};fit=fitPhoto(photo.width,photo.height,box.width,box.height);img.style.width=fit.width+'px';img.style.height=fit.height+'px';if(changed)reset();else paint();}
 function zoom(scale,at={x:0,y:0}){if(!ready)return;state=zoomPhoto(state,scale,at);paint();}
 function toggle(at){zoom(state.scale>1?1:2.5,at);}
 function start(){if(pointers.size===2){const p=pair();gesture={...p,state:{...state}};tap=lastTap=null;}else if(pointers.size===1)gesture={point:[...pointers.values()][0],state:{...state}};else gesture=null;}
 on(stage,'pointerdown',e=>{if(!ready||e.button>0||pointers.size>=2)return;if(e.pointerType==='touch')ignoreMouseUntil=Date.now()+700;pointers.set(e.pointerId,point(e));try{stage.setPointerCapture(e.pointerId);}catch{}tap=pointers.size===1?{time:Date.now(),point:point(e),moved:false}:null;start();});
 on(stage,'pointermove',e=>{if(!pointers.has(e.pointerId))return;const p=point(e);pointers.set(e.pointerId,p);if(tap&&Math.hypot(p.x-tap.point.x,p.y-tap.point.y)>8)tap.moved=true;
  if(pointers.size===2&&gesture?.mid){const now=pair();state=zoomPhoto(gesture.state,gesture.state.scale*now.distance/gesture.distance,gesture.mid,now.mid);}
  else if(gesture?.point&&state.scale>1)state={...state,x:gesture.state.x+p.x-gesture.point.x,y:gesture.state.y+p.y-gesture.point.y};paint();
 });
 function end(e,cancelled=false){if(!pointers.has(e.pointerId))return;
  if(!cancelled&&e.pointerType==='touch'&&pointers.size===1&&tap&&!tap.moved&&Date.now()-tap.time<300){const now=Date.now(),p=point(e);if(lastTap&&now-lastTap.time<320&&Math.hypot(p.x-lastTap.point.x,p.y-lastTap.point.y)<28){toggle(p);lastTap=null;}else lastTap={time:now,point:p};}else lastTap=null;
  pointers.delete(e.pointerId);tap=null;if(cancelled){pointers.clear();gesture=null;}else start();
 }
 on(stage,'pointerup',e=>end(e));on(stage,'pointercancel',e=>end(e,true));on(stage,'lostpointercapture',e=>end(e,true));
 on(stage,'dblclick',e=>{if(Date.now()<ignoreMouseUntil||e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)return;e.preventDefault();toggle(point(e));});
 on(stage,'contextmenu',e=>e.preventDefault());
 on(stage,'keydown',e=>{if(!ready)return;if(['+','=','-','0','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.key==='0')reset();else if(e.key==='+'||e.key==='=')zoom(state.scale*1.5);else if(e.key==='-')zoom(state.scale/1.5);else{state.x+=e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0;state.y+=e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0;paint();}}});
 for(const b of controls)on(b,'click',()=>b.dataset.zoom==='reset'?reset():zoom(state.scale*(b.dataset.zoom==='in'?1.5:1/1.5)));
 async function load(){const s=++serial;ready=false;img.hidden=true;retry.hidden=true;status.textContent='Loading private photo…';paint();if(url)URL.revokeObjectURL(url);url=null;
  try{const blob=await client.download(photo.path);if(disposed||s!==serial)return;url=URL.createObjectURL(blob);img.src=url;await img.decode();if(disposed||s!==serial)return;ready=true;img.hidden=false;status.textContent='Pinch to zoom · Double-tap to reset or zoom';resize();}
  catch{if(disposed||s!==serial)return;status.textContent='Photo unavailable. Check your connection and try again.';retry.hidden=false;}
 }
 on(retry,'click',load);const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;observer?.observe(stage);on(window,'resize',resize);on(window,'blur',()=>{pointers.clear();gesture=tap=lastTap=null;});resize();load();
 return {destroy(){disposed=true;serial++;observer?.disconnect();listeners.forEach(remove=>remove());pointers.clear();img.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;}};
}
