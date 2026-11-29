// Native touch scrolling, mouse/pen dragging, dot buttons and keyboard navigation.
// The caller owns the selected index so live shared-data renders can restore it.
export function mountCarousel(region,index=0,onChange=()=>{}) {
  if(!region)return null;
  const track=region.querySelector('.home-carousel-track');
  const slides=[...region.querySelectorAll('.home-slide')],dots=[...region.querySelectorAll('[data-slide]')];
  const clamp=i=>Math.max(0,Math.min(slides.length-1,i));
  let active=clamp(index),drag=null,frame=0,resizeFrame=0,suppressClick=false,disposed=false,width=track.clientWidth;
  const availability=()=>slides.forEach((s,n)=>{
    // Never hide an element from assistive technology while it still owns focus.
    const visible=n===active||s.contains?.(region.ownerDocument?.activeElement);
    s.setAttribute('aria-hidden',String(!visible));s.inert=!visible;
  });
  const select=(i,force=false)=>{
    i=clamp(i);if(i===active&&!force)return;
    active=i;availability();
    dots.forEach((d,n)=>d.setAttribute('aria-pressed',String(n===active)));
    onChange(active);
  };
  const sync=()=>{if(!disposed&&track.clientWidth)select(Math.round(track.scrollLeft/track.clientWidth));};
  const go=(i,smooth=true)=>{
    track.scrollTo({left:clamp(i)*track.clientWidth,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
    sync();
  };
  // Dots follow the most visible card on the next paint, including momentum/drag.
  const scroll=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(()=>{frame=0;sync();availability();});};
  const down=e=>{
    if(e.pointerType==='touch'||e.button!==0)return;
    suppressClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:track.scrollLeft,index:active,moved:false};
  };
  const move=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&(Math.abs(dx)<6||Math.abs(dy)>Math.abs(dx)))return;
    if(!drag.moved)track.setPointerCapture(e.pointerId);
    drag.moved=true;track.classList.add('is-dragging');e.preventDefault();track.scrollLeft=drag.left-dx;
  };
  const end=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const old=drag,dx=e.clientX-old.x;drag=null;
    track.classList.remove('is-dragging');
    if(track.hasPointerCapture(e.pointerId))track.releasePointerCapture(e.pointerId);
    if(old.moved){suppressClick=true;go(old.index+(e.type!=='pointercancel'&&Math.abs(dx)>28?(dx<0?1:-1):0));}
  };
  const leave=()=>{if(drag&&!drag.moved)drag=null;};
  const click=e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}};
  const press=e=>{
    const d=e.target.closest('[data-slide]');if(!d)return;
    let next=Number(d.dataset.slide);
    if(e.key==='ArrowRight')next++;else if(e.key==='ArrowLeft')next--;else if(e.key==='Home')next=0;else if(e.key==='End')next=slides.length-1;else return;
    e.preventDefault();go(next);dots[clamp(next)].focus({preventScroll:true});
  };
  const dotClick=e=>{const dot=e.target.closest('[data-slide]');if(dot)go(Number(dot.dataset.slide));};
  track.addEventListener('scroll',scroll,{passive:true});
  track.addEventListener('pointerdown',down);track.addEventListener('pointermove',move);
  track.addEventListener('pointerup',end);track.addEventListener('pointercancel',end);
  track.addEventListener('pointerleave',leave);
  track.addEventListener('click',click,true);
  region.addEventListener('click',dotClick);region.addEventListener('keydown',press);
  region.addEventListener('focusout',scroll);
  const resize=new ResizeObserver(()=>{
    if(track.clientWidth===width)return; // A keyboard/height change must not stop a swipe.
    width=track.clientWidth;
    if(!drag){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(!disposed)go(active,false);});}
  });
  select(active,true);resize.observe(track);go(active,false);
  return {getIndex:()=>{sync();return active;},destroy(){disposed=true;cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);resize.disconnect();
    track.removeEventListener('scroll',scroll);track.removeEventListener('pointerdown',down);track.removeEventListener('pointermove',move);
    track.removeEventListener('pointerup',end);track.removeEventListener('pointercancel',end);track.removeEventListener('click',click,true);
    track.removeEventListener('pointerleave',leave);
    region.removeEventListener('click',dotClick);region.removeEventListener('keydown',press);
    region.removeEventListener('focusout',scroll);
  }};
}
