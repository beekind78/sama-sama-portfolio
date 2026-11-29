import {captureFocusReturn,restoreFocusReturn} from './navigation.js';
import {icon} from './icons.js';
import {esc,dayKey,millis,friendlyError} from './core.js';
import {CHAT_PAGE,CHAT_LIMIT,chatText,chatOrder,chatMatches,chatIsRead,chatVisibleProgress,chatHighlight,chatPhoto,chatPreview,chatReply,chatReplyFrom,isChatReplyId} from './chat.js';

// Only a rightward drag starting in a message bubble can select a reply.
function mountReplySwipe(list,reply,blocked){
 let drag=null,ghost=null;
 const unavailable=()=>blocked()||Math.abs((window.visualViewport?.scale||1)-1)>.05||document.getSelection()?.isCollapsed===false;
 const clear=()=>{if(drag){drag.bubble.removeAttribute('data-reply-drag');drag.bubble.style.removeProperty('--reply-drag');drag=null;}};
 const begin=e=>{
  clear();ghost=null;
  if(unavailable()||e.touches.length!==1)return;
  const control=e.target.closest('button,a,input,textarea,select,[contenteditable]');
  if(control&&!control.matches('[data-chat-photo]'))return;
  const point=e.touches[0];
  if(point.clientX<=24||point.clientX>=window.innerWidth-24)return;
  const bubble=e.target.closest('[data-chat-reply-bubble]');
  if(bubble&&list.contains(bubble))drag={bubble,x:point.clientX,y:point.clientY,id:point.identifier,locked:false};
 };
 const move=e=>{
  if(!drag)return;
  const point=e.touches[0];
  if(unavailable()||!list.contains(drag.bubble)||e.touches.length!==1||point?.identifier!==drag.id||!e.cancelable){clear();return;}
  const dx=point.clientX-drag.x,dy=Math.abs(point.clientY-drag.y);
  if(!drag.locked){
   if(dx<=-8||dy>=8&&dy>dx){clear();return;}
   if(dx<9||dx<dy*1.35)return;
   drag.locked=true;drag.bubble.setAttribute('data-reply-drag','');
  }
  e.preventDefault();drag.bubble.style.setProperty('--reply-drag',Math.min(35,Math.max(0,dx*.55))+'px');
 };
 const end=e=>{
  if(!drag)return;
  const target=drag,point=Array.from(e.changedTouches).find(touch=>touch.identifier===target.id);
  clear();
  if(!target.locked||!point||e.touches.length||unavailable()||!list.contains(target.bubble))return;
  if(e.cancelable)e.preventDefault();ghost={x:target.x,y:target.y,endX:point.clientX,endY:point.clientY,time:e.timeStamp};
  const dx=point.clientX-target.x;
  if(dx>=46&&dx>=Math.abs(point.clientY-target.y)*1.35)reply(target.bubble.dataset.chatReplyBubble);
 };
 const pointer=e=>{if(e.pointerType!=='touch')ghost=null;};
 const click=e=>{
  if(!ghost||!e.detail||e.timeStamp-ghost.time>350||e.sourceCapabilities?.firesTouchEvents===false)return;
  const near=(x,y)=>Math.hypot(e.clientX-x,e.clientY-y)<=24;
  if(near(ghost.x,ghost.y)||near(ghost.endX,ghost.endY)){ghost=null;e.preventDefault();e.stopImmediatePropagation();}
 };
 list.addEventListener('touchstart',begin,{passive:true});list.addEventListener('touchmove',move,{passive:false});
 list.addEventListener('touchend',end,{passive:false});list.addEventListener('touchcancel',clear);list.addEventListener('contextmenu',clear);list.addEventListener('pointerdown',pointer,{passive:true});list.addEventListener('click',click,true);
 return ()=>{
  clear();list.removeEventListener('touchstart',begin);list.removeEventListener('touchmove',move);
  list.removeEventListener('touchend',end);list.removeEventListener('touchcancel',clear);list.removeEventListener('contextmenu',clear);list.removeEventListener('pointerdown',pointer);list.removeEventListener('click',click,true);
 };
}

// All conversation/draft state lives in memory and is disposed on account change.
export function createChatView({backend,context,onPreview=()=>{},onState=()=>{},onBack,onSearch,onPins,onJump=change=>change(),onDetail,onDiscard,onPhoto=()=>{},onAttach=()=>{},media=null,onHydrate=()=>{}}){
 let host=null,disposed=false,stop=null,stopPins=null,records=[],pins=[],fresh=false,loaded=false,error='',oldest=null,hasOlder=false,loadingOlder=false;
 let draft='',outbox=[],mode='conversation',search='',results=[],searching=false,searchDone=false,searchedTerm='',searchSerial=0,scroll=0,nearBottom=true,resizer=null,readTimer=null;
 let historyContext=null,contextFresh=false,stopContext=null,jumpTarget='',returnMode='',jumpSerial=0,jumping=false,newMessages=false;
 let replyDraft=null,stopReplySwipe=null;
 const viewSession={};
 const reading=new Set(),viewed=new Map();let stopScroll=null,renderedList='';
 const alive=()=>!disposed;
 const find=id=>historyContext?.rows.find(m=>m.id===id)||records.find(m=>m.id===id)||pins.find(m=>m.id===id)||results.find(m=>m.id===id);
 const replyName=r=>r.senderId===context().uid?'You':context().partnerName;
 const replyText=r=>r.photo?(r.text?'Photo · '+r.text:'Photo'):r.text;
 const byTime=t=>new Intl.DateTimeFormat('en-GB',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kuala_Lumpur'}).format(new Date(millis(t)));
 const day=t=>{const key=dayKey(new Date(millis(t)));return key===dayKey()?'Today':new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kuala_Lumpur'}).format(new Date(millis(t)));};
 function watch(bound=null){stop?.();stop=backend.watchChat((rows,isFresh)=>{
  if(!alive())return;
  const before=records.at(-1);
  if(loaded&&isFresh&&rows.at(-1)?.id!==before?.id&&rows.some(m=>m.senderId!==context().uid&&!chatIsRead(m)&&(!before||chatOrder(before,m)<0)))newMessages=true;
  records=rows;fresh=isFresh;loaded=true;error='';
  if(!oldest&&isFresh&&rows.length){oldest=rows[0];hasOlder=rows.length===CHAT_PAGE;queueMicrotask(()=>{if(alive())watch(oldest);});}
  outbox=outbox.filter(o=>{if(!rows.some(r=>r.id===o.id))return true;release(o);return false;});onPreview(rows.at(-1)||null);paint();onState();
 },e=>{if(alive()){fresh=false;error=friendlyError(e);paint();}} ,bound);}
 watch();stopPins=backend.watchChatPins(rows=>{if(alive()){pins=rows.sort(chatOrder);paint();}},e=>{if(alive()){error=friendlyError(e);paint();}});
 function shell(){const c=context();return `<section class="chat-screen" aria-label="Chat with my partner">
  <header class="chat-header">
   <button type="button" class="ols-small-icon" data-chat-back aria-label="Back"><span class="chat-back-icon">${icon('right')}</span><span class="chat-back-label" hidden>Chat</span></button>
   <span class="chat-partner">${c.avatar||''}</span><span id="chat-mode-icon" class="ols-icon-tile" hidden></span>
   <div class="chat-heading"><h1 tabindex="-1">${esc(c.partnerName)}</h1></div>
   <button type="button" class="ols-small-icon" data-chat-pins aria-label="Pinned messages">${icon('pin')}<span class="chat-pin-dot" aria-hidden="true" hidden></span></button>
   <button type="button" class="ols-small-icon" data-chat-search aria-label="Search chat">${icon('search')}</button>
  </header>
  <form id="chat-search-form" hidden><label class="ols-search">${icon('search')}<input id="chat-search" type="search" placeholder="Search messages" aria-label="Search chat messages" maxlength="160" value="${esc(search)}"></label><button class="ols-secondary" type="submit">Search</button></form>
  <div id="chat-status" class="quiet" role="status"></div>
  <div id="chat-list" class="chat-list" tabindex="0" aria-label="Messages"></div>
  <button id="chat-new" class="ols-secondary" type="button" hidden>New messages ↓</button>
  <form id="chat-compose">
   <div id="chat-reply-draft" class="chat-reply-draft" hidden><div class="chat-reply-copy" aria-live="polite"><strong></strong><span></span></div><button type="button" class="ols-small-icon" data-chat-clear-reply aria-label="Remove reply">${icon('close')}</button></div>
   <div class="chat-compose-row"><button class="ols-small-icon chat-attach" type="button" data-chat-attach aria-label="Add a photo" aria-expanded="false" aria-controls="chat-photo-sources">${icon('plus')}</button><label class="sr-only" for="chat-draft">Message</label><textarea id="chat-draft" aria-label="Message" placeholder="Message" rows="1" maxlength="${CHAT_LIMIT}">${esc(draft)}</textarea><button class="chat-send" type="submit" aria-label="Send message" disabled>${icon('up')}</button></div>
   <div id="chat-photo-sources" role="group" aria-label="Add a photo" hidden><button class="ols-secondary" type="button" data-chat-pick="photos">${icon('images')} Photos</button><button class="ols-secondary" type="button" data-chat-pick="camera">${icon('camera')} Camera</button></div>
  </form>
 </section>`;}
 function capture(){
  if(host){scroll=host.querySelector('#chat-list')?.scrollTop||0;draft=host.querySelector('#chat-draft')?.value??draft;}
  return {viewSession,mode,search,scroll,nearBottom,searchDone,searchedTerm,results:mode==='search'?results:undefined,historyContext,jumpTarget,returnMode};
 }
 function restore(view={}){
  if(!alive())return;
  searchSerial++;jumpSerial++;searching=jumping=false;
  if(view.viewSession!==viewSession)view={nearBottom:true};
  mode=view.mode||'conversation';search=view.search||'';scroll=view.scroll||0;nearBottom=view.nearBottom??false;
  jumpTarget=view.jumpTarget||'';returnMode=view.returnMode||'';setContext(view.historyContext||null);
  if(mode==='search'){results=view.results||[];searchedTerm=view.searchedTerm||'';searchDone=!!view.searchDone;}
  if(host){host.querySelector('#chat-search').value=search;paint();const list=host.querySelector('#chat-list');list.scrollTop=nearBottom&&mode==='conversation'&&!historyContext?list.scrollHeight:scroll;}
 }
 function detach(){capture();jumpSerial++;jumping=false;stopContext?.();stopContext=null;resizer?.disconnect();resizer=null;clearTimeout(readTimer);stopScroll?.();stopScroll=null;stopReplySwipe?.();stopReplySwipe=null;host=null;renderedList='';}
 function mount(element){if(host===element&&host.querySelector('.chat-screen')){paint();return;}detach();host=element;host.innerHTML=shell();
  const list=host.querySelector('#chat-list');let lastHeight=list.clientHeight;const changed=()=>{scroll=list.scrollTop;if(mode==='conversation'&&!historyContext&&list.clientHeight===lastHeight)nearBottom=isAtBottom(list);updateLatestControl();scheduleRead();};list.addEventListener('scroll',changed,{passive:true});stopScroll=()=>list.removeEventListener('scroll',changed);if(typeof ResizeObserver!=='undefined'){resizer=new ResizeObserver(()=>{lastHeight=list.clientHeight;if(nearBottom&&mode==='conversation'&&!historyContext)list.scrollTop=list.scrollHeight;sizeDraft();scheduleRead();});resizer.observe(list);}
  host.querySelector('[data-chat-back]').onclick=onBack;host.querySelector('[data-chat-search]').onclick=onSearch;
  host.querySelector('[data-chat-pins]').onclick=onPins;
  const picker=document.createElement('input');picker.type='file';picker.accept='image/jpeg,image/png,image/webp,image/heic,image/heif';picker.hidden=true;picker.setAttribute('aria-label','Choose a photo');picker.dataset.chatFile='';host.querySelector('#chat-compose').append(picker);
  host.querySelector('[data-chat-attach]').onclick=()=>showPhotoSources(host.querySelector('#chat-photo-sources').hidden);
  host.querySelectorAll('[data-chat-pick]').forEach(button=>button.onclick=()=>{
   showPhotoSources(false);picker.value='';
   if(button.dataset.chatPick==='camera')picker.setAttribute('capture','environment');else picker.removeAttribute('capture');
   try{picker.click();}catch{picker.hidden=false;error='Choose a photo using the file field.';paint();}
  });
  picker.onchange=()=>{const file=picker.files?.[0];picker.value='';if(file&&!disposed&&host?.contains(picker))onAttach(file);};
  picker.oncancel=()=>{if(host?.contains(picker))host.querySelector('[data-chat-attach]').focus({preventScroll:true});};
  host.querySelector('[data-chat-clear-reply]').onclick=()=>{replyDraft=null;paintReplyDraft();host.querySelector('#chat-draft').focus({preventScroll:true});onState();};
  host.querySelector('#chat-new').onclick=()=>{goLatest();list.focus({preventScroll:true});};
  host.querySelector('#chat-draft').onfocus=()=>showPhotoSources(false);
  host.querySelector('#chat-draft').oninput=e=>{draft=e.target.value;sizeDraft();onState();};
  host.querySelector('#chat-search').oninput=e=>{search=e.target.value;searchSerial++;jumpSerial++;searching=jumping=false;searchDone=false;results=[];searchedTerm='';paint();};
  host.querySelector('#chat-search-form').onsubmit=e=>{e.preventDefault();runSearch();};
  host.querySelector('#chat-compose').onsubmit=e=>{e.preventDefault();send();};
  list.onclick=e=>{showPhotoSources(false);const b=e.target.closest('button');if(!b)return;if(b.dataset.chatPhoto)onPhoto(find(b.dataset.chatPhoto));if(b.dataset.chatMessage)onDetail(find(b.dataset.chatMessage));if(b.dataset.chatJump)jump(b.dataset.chatJump);if(b.dataset.chatRetry)retry(b.dataset.chatRetry);if(b.dataset.chatDiscard)onDiscard(b.dataset.chatDiscard);if(b.hasAttribute('data-chat-older'))older();};
  stopReplySwipe=mountReplySwipe(list,replyTo,()=>mode!=='conversation'||list.closest('[inert]')||context().resetting);
  list.addEventListener('load',scheduleRead,true);
  subscribeContext();paint();list.scrollTop=nearBottom&&!historyContext?list.scrollHeight:scroll;sizeDraft();scheduleRead();
 }
 function showPhotoSources(open){
  if(!host)return;
  host.querySelector('#chat-photo-sources').hidden=!open;
  host.querySelector('[data-chat-attach]').setAttribute('aria-expanded',String(open));
 }
 function paintReplyDraft(){
  const tray=host?.querySelector('#chat-reply-draft');if(!tray)return;
  tray.hidden=!replyDraft;
  tray.querySelector('strong').textContent=replyDraft?`Replying to ${replyName(replyDraft)}`:'';
  tray.querySelector('.chat-reply-copy span').textContent=replyDraft?replyText(replyDraft):'';
 }
 function replyTo(id,focus=true){
  if(!host||mode!=='conversation'||context().resetting)return;
  const quote=chatReplyFrom(find(id));if(!quote)return;
  replyDraft=quote;showPhotoSources(false);paintReplyDraft();onState();
  if(focus)host.querySelector('#chat-draft').focus({preventScroll:true});
 }
 function quoteHtml(reply,clickable){
  if(!reply)return '';
  const content=`<strong>${esc(replyName(reply))}</strong><span>${esc(replyText(reply))}</span>`;
  return clickable?`<button type="button" class="chat-quote" data-chat-jump="${esc(reply.messageId)}" aria-label="Show original message from ${esc(replyName(reply))}">${content}</button>`:`<div class="chat-quote">${content}</div>`;
 }
 function sizeDraft(){const el=host?.querySelector('#chat-draft');if(el){const max=parseFloat(window.getComputedStyle(el).maxHeight)||110;el.style.height='auto';el.style.height=Math.min(el.scrollHeight+2,max)+'px';host.querySelector('.chat-send').disabled=!draft.trim()||!!context().resetting;}}
 function photoHtml(m){const p=chatPhoto(m);if(!p)return m.photo?'<span class="quiet">Photo unavailable</span>':'';return `<button class="chat-photo-button" data-chat-photo="${esc(m.id)}" aria-label="Open photo: ${esc(m.text?.slice(0,80)||'Photo message')}"><span class="private-photo chat-photo" style="aspect-ratio:${p.width}/${p.height}"><img data-photo="${esc(p.path)}" alt="Shared photo" width="${p.width}" height="${p.height}" hidden><span class="photo-fallback">${icon('images')}<span>Loading photo…</span></span></span></button>`;}
 function messageHtml(m,grouped){
  const own=m.senderId===context().uid,read=chatIsRead(m);
  const options=`<button type="button" class="chat-options" data-chat-message="${esc(m.id)}" aria-label="Options for ${esc(chatPreview(m).slice(0,80))}">${icon('ellipsis')}</button>`;
  return `<article class="chat-message ${own?'is-mine':'is-theirs'}${grouped?' is-grouped':''}${m.id===jumpTarget?' chat-jump-target':''}" data-chat-row="${esc(m.id)}" data-chat-revision="${m.revision}"><div class="chat-bubble${m.photo?' has-photo':''}" data-chat-reply-bubble="${esc(m.id)}">
   ${quoteHtml(chatReply(m),true)}${m.photo?photoHtml(m):''}${m.text?`<p class="chat-text">${esc(m.text)}</p>`:''}
   <div class="chat-meta">${m.pinned?`<span role="img" aria-label="Pinned">${icon('pin')}</span>`:''}${m.editedAt?'<span>Edited</span>':''}<time>${byTime(m.createdAt)}</time>${own?`<span role="img" aria-label="${read?'Read':'Sent'}" class="${read?'is-read':''}">${read?'✓✓':'✓'}</span>`:''}${options}</div>
  </div></article>`;
 }
 function cardHtml(m){const own=m.senderId===context().uid;return `<article class="chat-saved-card" data-chat-row="${esc(m.id)}" data-chat-revision="${m.revision}">${photoHtml(m)}<button data-chat-jump="${esc(m.id)}" aria-label="Show in chat: ${esc(chatPreview(m).slice(0,80))}"><span class="chat-saved-meta"><strong>${esc(own?'You':context().partnerName)}</strong><span>${esc(day(m.createdAt))} · ${byTime(m.createdAt)}</span></span><span class="chat-text">${mode==='search'&&m.text?chatHighlight(m.text,searchedTerm):esc(m.text||'Photo message')}</span><span class="chat-saved-footer">Show in chat ${icon('arrow')}</span></button></article>`;}
 function pendingHtml(o){return `<article class="chat-message is-mine"><div class="chat-bubble ${o.preview?'has-photo':''}">${quoteHtml(o.reply,false)}${o.preview?`<img class="chat-pending-photo" src="${esc(o.preview)}" alt="Photo waiting to send">`:''}<span class="chat-text">${esc(o.text)}</span><span class="chat-meta">${o.status==='sending'?(o.blob&&!o.photo?'Uploading photo…':'Sending…'):'Failed to send'}</span>${o.status==='failed'?`<p class="quiet">${esc(o.error)}</p><button class="chat-retry" data-chat-retry="${o.id}">Retry</button><button class="chat-retry" data-chat-discard="${o.id}">Clear draft</button>`:''}</div></article>`;}
 function release(item){if(item.preview)URL.revokeObjectURL(item.preview);item.preview=null;item.blob=null;}
 const isAtBottom=list=>list.scrollHeight-list.clientHeight-list.scrollTop<55;
 function updateLatestControl(){
  const button=host?.querySelector('#chat-new');if(!button)return;
  if(mode!=='conversation'){button.hidden=true;return;}
  if(nearBottom&&!historyContext)newMessages=false;
  button.hidden=!newMessages&&!historyContext&&(!jumpTarget||nearBottom);
  button.textContent=newMessages?'New messages ↓':'Latest messages ↓';
 }
 function goLatest(){
  setContext(null);jumpTarget='';nearBottom=true;newMessages=false;paint();
  const list=host?.querySelector('#chat-list');if(list&&mode==='conversation')list.scrollTop=list.scrollHeight;
 }
 function setContext(value){
  if(historyContext===value)return;
  stopContext?.();stopContext=null;
  historyContext=value;contextFresh=false;
  subscribeContext();
 }
 function subscribeContext(){
  const region=historyContext;
  if(!host||!region||stopContext||!backend.watchChatContext)return;
  stopContext=backend.watchChatContext((rows,isFresh)=>{
   if(!alive()||historyContext!==region)return;
   contextFresh=isFresh;
   if(isFresh)region.rows=rows;
   paint();
  },()=>{if(alive()&&historyContext===region){contextFresh=false;paint();}},region.first,region.last);
 }
 async function jump(id){
  if(!isChatReplyId(id)||jumping)return;
  const target=find(id)||{id},origin=mode;
  const serial=++jumpSerial;
  const sameView=()=>alive()&&host&&mode===origin&&serial===jumpSerial;
  let history=historyContext?.rows.some(message=>message.id===id)?historyContext:null;
  error='';
  if(!history&&!records.some(message=>message.id===id)){
   jumping=true;paint();
   try{
    const rows=await backend.chatContext(target);
    if(!sameView())return;
    if(!rows.some(message=>message.id===id)){
     error='This message is no longer available.';
     return;
    }
    history={rows,first:rows[0],last:rows.at(-1)};
   }catch(e){if(sameView())error=friendlyError(e);return;}
   finally{if(sameView()){jumping=false;paint();}}
  }
  onJump(()=>{
   if(!sameView())return;
   searchSerial++;searching=false;
   mode='conversation';if(origin!=='conversation')returnMode=origin;jumpTarget=id;nearBottom=false;
   setContext(history);paint();
   const list=host.querySelector('#chat-list');
   const row=[...list.querySelectorAll('[data-chat-row]')].find(el=>el.dataset.chatRow===id);
   if(row){
    const box=row.getBoundingClientRect(),view=list.getBoundingClientRect();
    list.scrollTop+=box.top-view.top-(list.clientHeight-box.height)/2;
    scroll=list.scrollTop;
    row.querySelector('.chat-options')?.focus({preventScroll:true});
   }
   updateLatestControl();transition();
  });
 }
 function enter(next){searchSerial++;jumpSerial++;searching=jumping=false;mode=next;nearBottom=false;scroll=0;jumpTarget='';returnMode='';setContext(null);showPhotoSources(false);host?.querySelector('#chat-draft')?.blur();paint();const list=host?.querySelector('#chat-list');if(list)list.scrollTop=0;host?.querySelector('.chat-header h1')?.focus({preventScroll:true});transition();}
 function transition(){if(!host||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;for(const el of [host.querySelector('.chat-header'),host.querySelector('#chat-list')]){el.getAnimations?.().forEach(a=>a.cancel());el.animate?.([{opacity:.55},{opacity:1}],{duration:160,easing:'ease-out'});}}
 function paint(){if(!host||disposed)return;
  const conversation=mode==='conversation',header=host.querySelector('.chat-header h1');
  const screen=host.querySelector('.chat-screen');
  screen.dataset.mode=mode;
  screen.dataset.context=String(!!historyContext);
  header.textContent=conversation?context().partnerName:mode==='pins'?'Pinned':'Search';
  host.querySelector('.chat-partner').hidden=!conversation;
  const emblem=host.querySelector('#chat-mode-icon');emblem.hidden=conversation;emblem.innerHTML=conversation?'':icon(mode==='pins'?'pin':'search');
  host.querySelector('.chat-back-label').hidden=conversation;
  host.querySelector('[data-chat-back]').setAttribute('aria-label',!conversation?'Back to Chat':returnMode==='pins'?'Back to Pinned':returnMode==='search'?'Back to Search':'Back');
  host.querySelector('[data-chat-search]').hidden=!conversation;
  host.querySelector('[data-chat-pins]').hidden=!conversation;
  host.querySelector('.chat-pin-dot').hidden=!pins.length;
  host.querySelector('#chat-search-form').hidden=mode!=='search';host.querySelector('#chat-compose').hidden=!conversation;
  const list=host.querySelector('#chat-list');const anchor=[...list.querySelectorAll('[data-chat-row]')].find(el=>el.getBoundingClientRect().bottom>list.getBoundingClientRect().top),offset=anchor?anchor.getBoundingClientRect().top-list.getBoundingClientRect().top:0,anchorId=anchor?.dataset.chatRow;
  const previousTop=list.scrollTop;const rows=mode==='search'?[...results].reverse():mode==='pins'?[...pins].reverse():historyContext?.rows||records;
  let lastDay='',lastSender=null,lastTime=0;
  const html=(conversation&&!historyContext&&hasOlder?`<button class="ols-text-btn chat-older" data-chat-older ${loadingOlder?'disabled':''}>${loadingOlder?'Loading…':'Load earlier messages'}</button>`:'')+rows.map(m=>{
   if(!conversation)return cardHtml(m);
   const label=day(m.createdAt),time=millis(m.createdAt),sameDay=label===lastDay;
   const grouped=sameDay&&m.senderId===lastSender&&time-lastTime<=5*60*1000;
   const separator=sameDay?'':`<p class="chat-day"><span>${esc(label)}</span></p>`;
   lastDay=label;lastSender=m.senderId;lastTime=time;
   return separator+messageHtml(m,grouped);
  }).join('')+(conversation&&!historyContext?outbox.map(pendingHtml).join(''):'');
  const content=html||`<div class="chat-empty"><h2>${mode==='search'?(searchDone?'No matching messages':'Search messages'):mode==='pins'?'No pinned messages':loaded?'No messages yet':'Loading our conversation…'}</h2></div>`;
  if(renderedList!==content){renderedList=content;const focus=list.contains(document.activeElement)?captureFocusReturn(document.activeElement):null;list.innerHTML=content;if(focus)restoreFocusReturn(focus,list,list);
   if(nearBottom&&conversation&&!historyContext)list.scrollTop=list.scrollHeight;else{const same=anchorId?[...list.querySelectorAll('[data-chat-row]')].find(el=>el.dataset.chatRow===anchorId):null;list.scrollTop=same?list.scrollTop+same.getBoundingClientRect().top-list.getBoundingClientRect().top-offset:previousTop;}
  }
  host.querySelector('#chat-status').textContent=context().resetting?'Reset in progress. Changes are paused. Resume from Settings → Reset data.':error||(jumping?'Finding the message…':searching?'Searching…':mode==='search'&&searchDone?`${results.length} ${results.length===1?'result':'results'} · Search again to refresh` : !fresh?'Connecting to the latest messages…':'');
  list.setAttribute('aria-label',mode==='pins'?'Pinned messages':mode==='search'?'Search results':'Messages');
  host.querySelector('.chat-send').disabled=!draft.trim()||!!context().resetting;
  paintReplyDraft();updateLatestControl();
  onHydrate();scheduleRead();
 }
 function scheduleRead(){clearTimeout(readTimer);readTimer=setTimeout(markVisible,500);}
 function markVisible(){if(!host||mode!=='conversation'||!(historyContext?contextFresh:fresh)||document.visibilityState!=='visible'||!context().active||disposed)return;
  const list=host.querySelector('#chat-list'),rect=list.getBoundingClientRect();
  for(const el of list.querySelectorAll('[data-chat-row]')){const r=el.getBoundingClientRect(),m=find(el.dataset.chatRow);if(!m||m.senderId===context().uid||chatIsRead(m))continue;if(m.photo){const img=el.querySelector('img[data-photo]');if(!img||img.hidden||!img.complete||!img.naturalWidth)continue;}const key=m.id+':'+m.revision,progress=chatVisibleProgress(r,rect,viewed.get(key));viewed.set(key,progress);if(!progress.top||!progress.bottom||reading.has(key))continue;reading.add(key);backend.readChat(m.id,m.revision).catch(()=>{}).finally(()=>reading.delete(key));}
 }
 async function send(){if(!draft.trim()||mode!=='conversation'||context().resetting)return;let text;try{text=chatText(draft);}catch(e){error=e.message;paint();return;}const item={id:backend.newChatId(),text,reply:replyDraft,status:'sending'};outbox.push(item);draft='';replyDraft=null;showPhotoSources(false);if(host){host.querySelector('#chat-draft').value='';sizeDraft();}goLatest();onState();await dispatch(item);}
 function sendPhoto(blob,text=''){
  if(disposed||!media)throw Object.assign(new Error('Open Chat again.'),{safe:true});
  if(!blob||!blob.size||blob.size>5*1024*1024||typeof text!=='string'||text.length>CHAT_LIMIT)throw Object.assign(new Error('Choose a photo and keep its caption within 4,000 characters.'),{safe:true});
  if(outbox.filter(o=>o.preview).length>=3)throw Object.assign(new Error('Finish sending or clear the pending photos first.'),{safe:true});
  const item={id:backend.newChatId(),text:text.trim(),blob,photo:null,preview:URL.createObjectURL(blob),reply:replyDraft,status:'sending'};outbox.push(item);replyDraft=null;goLatest();onState();dispatch(item);
 }
 async function dispatch(item){const uid=context().uid;try{if(item.blob&&!item.photo){item.photo=await media.upload(item.blob);if(!alive()||uid!==context().uid)return;item.blob=null;paint();}if(!alive()||uid!==context().uid)return;await backend.sendChat(item.id,item.text,item.photo||null,item.reply?.messageId??null);if(!alive())return;outbox=outbox.filter(o=>o.id!==item.id);release(item);error='';}catch(e){if(!alive())return;item.status='failed';item.error=friendlyError(e);}finally{if(alive()){paint();onState();}}}
 function retry(id){const item=outbox.find(o=>o.id===id);if(!item||item.status==='sending')return;item.status='sending';paint();onState();dispatch(item);}
 async function older(){if(!oldest||loadingOlder)return;loadingOlder=true;paint();try{const rows=await backend.olderChat(oldest);if(!alive())return;hasOlder=rows.length===CHAT_PAGE;if(rows.length){oldest=rows[0];records=[...new Map([...rows,...records].map(r=>[r.id,r])).values()].sort(chatOrder);watch(oldest);}}catch(e){if(alive())error=friendlyError(e);}finally{if(alive()){loadingOlder=false;paint();}}}
 async function runSearch(){const serial=++searchSerial;jumpSerial++;jumping=false;searching=true;searchDone=false;results=[];searchedTerm=search.trim();error='';paint();try{const text=search.trim();if(!text){results=[];return;}const all=await backend.allChat(()=>{if(disposed||serial!==searchSerial)throw new Error('Search closed.');});if(!alive()||serial!==searchSerial)return;results=all.filter(m=>chatMatches(m,text));searchDone=true;}catch(e){if(alive()&&serial===searchSerial)error=friendlyError(e);}finally{if(alive()&&serial===searchSerial){searching=false;paint();}}}
 const visibility=()=>scheduleRead();document.addEventListener('visibilitychange',visibility);window.addEventListener('focus',visibility);
 const hasUnread=()=>records.some(message=>message.senderId!==context().uid&&!chatIsRead(message));
 return {mount,detach,capture,restore,refresh:paint,find,sendPhoto,replyTo,hasUnread,discard(id){outbox=outbox.filter(o=>{if(o.id!==id||o.status==='sending')return true;release(o);return false;});paint();onState();},openPins(){enter('pins');},openSearch(){enter('search');},hasDraft:()=>!!draft.trim()||!!replyDraft||outbox.length>0,hasPending:()=>outbox.some(o=>o.status==='sending'),get replyDraft(){return replyDraft;},get latest(){return records.at(-1)||null;},dispose(){disposed=true;searchSerial++;stop?.();stopPins?.();detach();records=[];pins=[];results=[];historyContext=null;outbox.forEach(release);outbox=[];draft='';replyDraft=null;reading.clear();viewed.clear();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('focus',visibility);}};
}
