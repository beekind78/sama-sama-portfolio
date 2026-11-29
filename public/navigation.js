const FINANCE_SECTIONS=new Set(['Income','Expenses','Bills','Savings']);

// The browser's immediate Back entry is the feature's parent. Real visited
// ancestors keep their snapshots; a shortcut can supply an unvisited parent.
export function featureTrail(view,active=[]){
 const {page,chat}=view;
 const entry=(key,patch)=>({key,kind:'page',view:patch?{...view,scroll:0,...patch}:view});
 const searchingHome=page==='Home'&&(view.homeSearchOpen||!!view.query);
 const home=entry('Home',page==='Home'&&!searchingHome?null:{page:'Home',query:'',homeSearchOpen:false});
 if(page==='Home')return searchingHome?[home,entry('Home:search')]:[home];
 const detail={Notes:'noteId',Recipes:'recipeId',Savings:'savingsGoalId',Memories:'memoryId'}[page];
 if(detail&&view[detail]&&active[1]?.key==='Home:search')return [home,active[1],entry(`${page}:${view[detail]}`)];
 const trail=[home];
 if(FINANCE_SECTIONS.has(page)||view.financePaidOpen&&page==='Finance'){
  trail.push(entry('Finance',{page:'Finance',financePaidOpen:false,financeDetailMonth:null}));
  if(page==='Finance')return [...trail,entry('Finance:paid')];
 }
 if(page==='Notes')trail.push(entry('Tasks',{page:'Tasks'}));
 if(page==='Baby'&&view.babyTab&&view.babyTab!=='daily'){
  trail.push(entry('Baby',{babyTab:'daily'}));
  return [...trail,entry(`Baby:${view.babyTab}`)];
 }
 if(page==='Restock'&&view.restockScreen&&view.restockScreen!=='overview'){
  trail.push(entry('Restock',{restockScreen:'overview',restockTripId:null,restockQuery:''}));
  if(view.restockScreen==='trip'&&active.some(item=>item.key==='Restock:kitchen'))trail.push(entry('Restock:kitchen',{restockScreen:'kitchen',restockTripId:null,restockQuery:''}));
  const key=`Restock:${view.restockScreen}`;
  return [...trail,entry(view.restockTripId?`${key}:${view.restockTripId}`:key)];
 }
 if(page==='Chat'&&chat){
  const inList=chat.mode==='pins'||chat.mode==='search';
  const inContext=chat.mode==='conversation'&&!!chat.returnMode;
  if(inList||inContext){
   const conversation={...chat,mode:'conversation',historyContext:null,jumpTarget:'',returnMode:'',scroll:0,nearBottom:true};
   trail.push(entry('Chat',{chat:conversation}));
   if(inContext&&chat.returnMode!=='conversation')trail.push(entry(`Chat:${chat.returnMode}`,{chat:{...conversation,mode:chat.returnMode}}));
   return [...trail,entry(`Chat:${inList?chat.mode:'context'}`)];
  }
 }
 if(page==='Memories'&&active.some(item=>item.key==='Baby:albums')){
  trail.push(entry('Baby',{page:'Baby',babyTab:'daily'}),entry('Baby:albums',{page:'Baby',babyTab:'albums'}));
 }
 if(detail&&view[detail]){
  trail.push(entry(page,{[detail]:null}));
  return [...trail,entry(`${page}:${view[detail]}`)];
 }
 return [...trail,entry(page)];
}

// View snapshots stay in this document's memory. Browser history receives only a
// random session marker, an index and a public page hash: never drafts or records.
export function createNavigation({history,events,session,capture,restore,guard,blocked,unknown,changed=()=>{},hierarchy}){
 const entries=new Map();let current=0,pending=null,prompting=false,disposed=false,queuedClose=null;
 const documentSession=session;let epoch=0;
 const previousRestoration=history.scrollRestoration;
 history.scrollRestoration='manual';
 const metadata=index=>({olsNavigation:{session,index}});
 const url=view=>'#'+view.page.toLowerCase();
 const write=(replace,index,entry)=>{entries.set(index,entry);history[replace?'replaceState':'pushState'](metadata(index),'',url(entry.view));};
 const remember=()=>{const entry=entries.get(current);if(entry)entry.view=capture();};
 const activeTrail=()=>Array.from({length:current+1},(_,index)=>entries.get(index));
 const initial=capture(),initialTrail=hierarchy?hierarchy(initial):[{kind:'page',view:initial}];
 for(let index=0;index<initialTrail.length;index++)write(index===0,index,initialTrail[index]);
 current=initialTrail.length-1;
 const locked=()=>!!pending||prompting;
 function applyTrail(trail,anchor,shared){
  current=anchor;
  if(anchor>shared||anchor===trail.length-1)write(true,anchor,trail[anchor]);
  if(anchor<trail.length-1){
   for(const index of entries.keys())if(index>anchor)entries.delete(index);
   for(let index=anchor+1;index<trail.length;index++)write(false,index,trail[index]);
   current=trail.length-1;
  }
  changed();
 }
 function visitTrail(view){
  const trail=hierarchy(view,activeTrail());let shared=-1;
  for(let index=0;index<=current&&index<trail.length;index++){
   const entry=entries.get(index);
   if(entry.kind!=='page'||entry.key!==trail[index].key)break;
   shared=index;
  }
  const anchor=Math.max(0,shared);
  if(anchor===current){applyTrail(trail,anchor,shared);return;}
  // Reuse a sibling's entry to avoid re-recording Home with the incoming tab.
  // If there is a Forward entry, the normal branch push must still discard it.
  if(current===1&&shared===0&&trail.length===2&&entries.get(current).kind==='page'&&!entries.has(current+1)){
   write(true,current,trail[current]);changed();return;
  }
  pending={kind:'branch',anchor,shared,trail};history.go(anchor-current);changed();
 }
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
  const leaf=hierarchy?.(view,activeTrail()).at(-1);
  const replacement=leaf||{kind:'page',view};
  const parentEntry=entries.get(current-1);
  if(leaf&&parentEntry?.key!==leaf.key){visitTrail(view);return true;}
  entries.set(current,replacement);
  const parent=parentEntry?.view;
  // Saving a new note/recipe/memory can open its detail. Reuse the form's entry so the
  // original list remains immediately behind it, without an asynchronous push.
  if(parent&&['restockScreen','restockTripId','page','noteId','recipeId','savingsGoalId','memoryId','memoryAlbum'].some(key=>parent[key]!==view[key])){
   write(true,current,replacement);changed();return true;
  }
  if(!entries.has(current-1)){write(true,current,replacement);return true;}
  pending={kind:'close',target:current-1,view};history.go(-1);changed();return true;
 }
 function onPop(event){
  if(disposed)return;
  const marker=event.state?.olsNavigation;
  if(marker?.session!==session||!entries.has(marker.index)){
   // Reload/sign-out boundaries invalidate all old private view snapshots.
   entries.clear();pending=null;prompting=false;queuedClose=null;current=0;
   session=`${documentSession}:${++epoch}`;
   unknown();
   const view=capture();
   // Crossing an older document's history must not create new entries and
   // bounce the user back into the current branch.
   write(true,0,hierarchy?.(view).at(-1)||{kind:'page',view});changed();return;
  }
  const target=marker.index;
  if(pending?.kind==='branch'){
   const {anchor,shared,trail}=pending;
   if(target!==anchor){history.go(anchor-target);return;}
   pending=null;applyTrail(trail,anchor,shared);return;
  }
  if(pending?.kind==='return'){
   if(target!==current){history.go(current-target);return;}
   const interrupted=pending;pending=null;
   if(queuedClose){const view=queuedClose;queuedClose=null;dismiss(view);return;}
   const reason=guard();if(reason&&!prompting)ask(reason,()=>go(interrupted.target,true));
   changed();return;
  }
  if(pending){
   const action=pending;pending=null;
   if(action.kind==='close')entries.set(target,{...entries.get(target),kind:'page',view:action.view});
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
   if(hierarchy){visitTrail(capture());return true;}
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
  previous:()=>pending?.kind==='branch'?pending.trail.at(-2)?.view:entries.get(current-1)?.view,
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
