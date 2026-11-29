// View snapshots stay in this document's memory. Browser history receives only a
// random session marker, an index and a public page hash: never drafts or records.
export function createNavigation({history,events,session,capture,restore,guard,blocked,unknown,changed=()=>{}}){
 const entries=new Map();let current=0,pending=null,prompting=false,disposed=false,queuedClose=null;
 const documentSession=session;let epoch=0;
 const previousRestoration=history.scrollRestoration;
 history.scrollRestoration='manual';
 const metadata=index=>({olsNavigation:{session,index}});
 const url=view=>'#'+view.page.toLowerCase();
 const write=(replace,index,entry)=>{entries.set(index,entry);history[replace?'replaceState':'pushState'](metadata(index),'',url(entry.view));};
 const remember=()=>{const entry=entries.get(current);if(entry)entry.view=capture();};
 write(true,0,{kind:'page',view:capture()});
 const locked=()=>!!pending||prompting;
 function ask(reason,proceed){
  if(reason==='saving'){blocked(reason,()=>{},()=>{});return;}
  prompting=true;changed();
  blocked(reason,()=>{if(disposed)return;prompting=false;proceed();changed();},()=>{prompting=false;changed();});
 }
 function go(target,force=false){
  if(disposed||locked()||target===current||!entries.has(target))return false;
  const reason=guard();if(reason&&!force){ask(reason,()=>go(target,true));return true;}
  remember();pending={kind:'go',target};history.go(target-current);changed();return true;
 }
 function dismiss(view){
  if(disposed||entries.get(current)?.kind!=='sheet')return false;
  if(pending){queuedClose=view;return true;}
  // A closed form must never return via Forward. Keep only its underlying view.
  entries.set(current,{kind:'page',view});
  const parent=entries.get(current-1)?.view;
  // Saving a new note/recipe/memory can open its detail. Reuse the form's entry so the
  // original list remains immediately behind it, without an asynchronous push.
  if(parent&&['restockScreen','restockTripId','page','noteId','recipeId','savingsGoalId','memoryId','memoryAlbum'].some(key=>parent[key]!==view[key])){
   write(true,current,{kind:'page',view});changed();return true;
  }
  if(!entries.has(current-1)){write(true,current,{kind:'page',view});return true;}
  pending={kind:'close',target:current-1,view};history.go(-1);changed();return true;
 }
 function onPop(event){
  if(disposed)return;
  const marker=event.state?.olsNavigation;
  if(marker?.session!==session||!entries.has(marker.index)){
   // Reload/sign-out boundaries invalidate all old private view snapshots.
   entries.clear();pending=null;prompting=false;queuedClose=null;current=0;
   session=`${documentSession}:${++epoch}`;
   unknown();write(true,0,{kind:'page',view:capture()});changed();return;
  }
  const target=marker.index;
  if(pending?.kind==='return'){
   if(target!==current){history.go(current-target);return;}
   const interrupted=pending;pending=null;
   if(queuedClose){const view=queuedClose;queuedClose=null;dismiss(view);return;}
   const reason=guard();if(reason&&!prompting)ask(reason,()=>go(interrupted.target,true));
   changed();return;
  }
  if(pending){
   const action=pending;pending=null;
   if(action.kind==='close')entries.set(target,{kind:'page',view:action.view});
  }else{
   if(target===current)return;
   const reason=guard();
   if(reason||prompting){
    pending={kind:'return',target};history.go(current-target);changed();return;
   }
   remember();
  }
  // Leaving any sheet expires it; do not recreate a form or stale confirmation.
  const leaving=entries.get(current);if(leaving?.kind==='sheet')leaving.kind='page';
  current=target;
  const entry=entries.get(current);entry.kind='page';
  restore(entry.view);write(true,current,entry);changed();
 }
 events.addEventListener('popstate',onPop);
 return {
  visit(change,force=false){
   if(disposed||locked())return false;
   const reason=guard();if(reason&&!force){ask(reason,()=>this.visit(change,true));return false;}
   remember();const replace=entries.get(current)?.kind==='sheet';
   change();
   if(!replace){for(const key of entries.keys())if(key>current)entries.delete(key);current++;}
   write(replace,current,{kind:'page',view:capture()});changed();return true;
  },
  openSheet(){
   if(disposed||locked())return false;
   remember();const replace=entries.get(current)?.kind==='sheet';
   if(!replace){for(const key of entries.keys())if(key>current)entries.delete(key);current++;}
   write(replace,current,{kind:'sheet',view:capture()});changed();return true;
  },
  dismiss,
  back(fallback){if(locked())return;if(!go(current-1))fallback?.();},
  previous:()=>entries.get(current-1)?.view,
  isLocked:locked,
  dispose(){disposed=true;events.removeEventListener('popstate',onPop);entries.clear();pending=null;queuedClose=null;prompting=false;history.scrollRestoration=previousRestoration;},
 };
}

export function formFingerprint(form){
 if(!form)return null;
 return JSON.stringify([...form.querySelectorAll('input,select,textarea')].map(el=>[el.name,el.type==='checkbox'||el.type==='radio'?el.checked:el.value]));
}

// Capture the action that opened a sheet, rather than Safari's previously focused
// input. Resolve a replaced list button by stable identity after a live update.
export function captureFocusReturn(element){
 if(!element||!['BUTTON','A','SUMMARY'].includes(element.tagName))return null;
 const identity=Object.entries(element.dataset||{}).filter(([key])=>!['value','revision','qaRenders'].includes(key));
 return {element,id:element.id||'',tag:element.tagName,identity};
}
export function restoreFocusReturn(record,scope,fallback){
 let target=record?.element;
 if(!target?.isConnected||target.disabled||target.closest?.('[hidden],[inert]')){
  target=record&&[...(scope?.querySelectorAll('button,a,summary')||[])].find(el=>!el.disabled&&!el.closest('[hidden],[inert]')&&el.tagName===record.tag&&(record.id?el.id===record.id:record.identity.length&&record.identity.every(([key,value])=>el.dataset[key]===value)));
 }
 (target||fallback)?.focus({preventScroll:true});
}
