import {createBackend,resetDemoStorage} from './demo-backend.js';
import {createResetView} from './reset-view.js';
import {createChatView} from './chat-view.js';
import {chatText,chatContent,chatPreview,chatIsRead} from './chat.js';
import {DOCUMENT_CATEGORIES,DOCUMENT_WARNING,validateDocument,documentMatch,sortedDocuments,documentCopyText} from './baby-documents.js';
import {MILESTONE_GROUPS,MILESTONE_IDEAS,MILESTONE_SOURCES,LEAP_SOURCE,leapGuide,milestoneGroup,milestoneMonths,milestoneWhen,milestoneMatch,sortedMilestones} from './milestones.js';
import {VACCINE_SOURCE,vaccineTemplate,validateVaccine,vaccineGroup,vaccineTitle,sortedVaccines,vaccineMatch,vaccinesInRange,nextSharedAppointment} from './vaccines.js';
import {GROWTH_METRICS,growthMetric,growthNumber,validateGrowth,sortedGrowth,latestGrowth,growthMatch,growthGroups,growthChartData} from './growth.js';
import {FEED_TYPES,DIAPER_TYPES,BABY_KINDS,PUMP_SIDES,babySideText,babyTodayTotals,canMeasureFeed,malaysiaInput,parseBabyTime,validateBaby,babyAge,durationText,sinceText,validateBabyLog,activeBabySleep,sortedBabyLogs,babyLogTitle,babyLogMatch,lastBabyEntry,babyLogGroups} from './baby.js';
import {esc, dayKey, daysTogether, millis, weekStart, taskGroup, friendlyError, validateTask, safeError, validDate, settingsPatch} from './core.js';
import {EVENT_TYPES, EVENT_ICONS, DEFAULT_EVENT_MINUTES, babyAppointmentGroups, babyAppointmentMatch, validateEvent, addDays, monthInfo, shiftMonth, shiftCalendarWeek, eventPlaceLink, eventsInRange, eventDuration, shiftEventEnd, eventEndDate, eventLastDate, nextOccurrence, selectedOccurrence, nextAppointment, googleCalendarLink} from './calendar.js';
import {validMonth, validateBill, billForMonth, billsForMonth, billTotals, searchBills} from './bills.js';
import {EXPENSE_CATEGORIES, validateExpense, validateIncome, sortedExpenses, moneyEntriesForMonth, expensesForMonth, expenseSummary} from './expenses.js';
import {cashFlowForPeriod,currentFinanceMonth,financePeriod,matchingBillExpense,paidBillsForPeriod,unpaidBillsForCycle} from './finance.js';
import {WISH_CATEGORIES, validateWish, wishLinkInfo, sortedWishes} from './wishlist.js';
import {validateSavingsGoal,validateSavingsEntry,savingsTotal,sortedSavingsGoals,savingsEntriesFor} from './savings.js';
import {ASSET_TYPES,assetBalanceHistory,savingsAssetTotal} from './savings-assets.js';
import {groceryMethods,groceryHistory,groceryFields,groceryMatches,groceryExpenseEffect} from './groceries.js';
import {statementImportContent,mountStatementImport} from './statement-import.js';
import {createBabyTimer,babyTimerClock} from './baby-timer.js';
import {validateNote,validateNoteItem,noteItemsFor,checklistSummary,noteActivity,sortedNotes} from './notes.js';
import {findNoteLinks} from './note-links.js';
import {validateRecipe,recipeMatch,sortedRecipes} from './recipes.js';
import {validateMemoryDetails,validateMemory,validateAlbum,checkMemoryAlbum,memoryMatch,sortedMemories,sortedAlbums,memoryGroups,babyAlbumCards} from './memories.js';
import {icon} from './icons.js';
import {filterTasks,filterNotes,noteMatch,journalToday} from './planner.js';
import {createUpdater} from './updates.js';
import {createNavigation,featureTrail,formFingerprint,captureFocusReturn,restoreFocusReturn} from './navigation.js';
import {mountViewport} from './viewport.js';
import {mountPageSwipe} from './swipe.js';
import {mountSheet,beginSheetSave} from './sheets.js';
import {createMediaClient,mountPhotoEditor} from './media.js';
import {mountPhotoViewer} from './photo-viewer.js';
import {photoReference,samePhoto} from './media-model.js';
import {backupParts,buildBackupPart,requiredPhotos} from './backup.js';
import {RESTOCK_CATEGORIES, RESTOCK_SUGGESTIONS, validateRestock, shopLinkInfo, sortedRestock, restockMatches, restockMatch, restockGroups,restockLocation,restockItemsFor,validateRestockTrip,restockTripMatch,activeRestockTrips,preferredRestockTrip} from './restock.js';

import {restockQuickItems,restockNameKey} from './restock-batch.js';
import {shopeeLink,canLinkPurchaseExpense,similarPurchaseExpenses,keepGeneratedPurchaseExpense} from './shopee-purchase.js';

const APP_VERSION='1.37.9';
const root=document.getElementById('ols-preview'), main=document.getElementById('ols-main'), nav=document.getElementById('ols-nav');
const plannerSwitch=document.getElementById('planner-switch');
const fab=document.getElementById('ols-fab'), overlay=document.getElementById('ols-overlay'), connection=document.getElementById('connection');
const pages=['Home','Finance','Planner','Tasks','Restock','Calendar','More','Settings','Chat','Baby','Bills','Expenses','Income','Wishlist','Savings','Notes','Recipes','Memories'];
const featureList=[['Baby','sprout','Little moments, big memories'],['Bills','receipt','Keep the month feeling lighter'],['Expenses','wallet','A little clarity on spending'],['Wishlist','heart','Things to look forward to'],['Savings','savings','Our plans, one little step at a time'],['Notes','note','The things we don’t want to forget'],['Recipes','recipe','Our favourites at the table'],['Memories','images','Keep the good bits close']];
let chatView=null,actionTrigger=null,pendingSheetFocus=null;
let backend, user=null, phase='loading', authError='', page='Home', theme='auto', filter='all', query='', subscriptions=[], generation=0;
let data={space:{},profiles:[],tasks:[],restock:[],restockTrips:[],restockShortcuts:[],events:[],bills:[],billRecords:[],expenses:[],income:[],wishes:[],savingsAssets:[],savingsGoals:[],savingsEntries:[],notes:[],noteItems:[],recipes:[],memories:[],albums:[],baby:{},babyLogs:[],babyGrowth:[],babyVaccines:[],babyMilestones:[],babyDocuments:[]}, loaded=new Set(), fromCache=true, busy=false, sheetBusy=false, toastTimer, previousFocus, stopAuth;
const sharedKeys=['space','profiles','tasks','restock','restockTrips','restockShortcuts','events','bills','billRecords','expenses','income','wishes','savingsAssets','savingsGoals','savingsEntries','notes','noteItems','recipes','memories','albums','baby','babyLogs','babyGrowth','babyVaccines','babyMilestones','babyDocuments'];
let sourceFresh=new Map();
let calendarDate=dayKey(),calendarMonth=dayKey().slice(0,7)+'-01',calendarExpanded=false,billMonth=dayKey().slice(0,7);
let savingsGoalId=null,noteId=null,recipeId=null;
let babyQuery='',babyFilter='all',babyTab='daily',growthQuery='',growthMetricKey='weightKg',vaccineQuery='',milestoneQuery='',babyAlbumQuery='',documentQuery='',appointmentQuery='';
let memoryId=null,memoryAlbum='all',memoryQuery='',memoriesListContext={scroll:0,anchor:null,offset:0};
let recipeQuery='',recipesListContext={scroll:0,anchor:null,offset:0};
let restockTab='needed',restockQuery='',restockScreen='overview',restockTripsTab='active',restockTripId=null,restockShortcutsExpanded=false;
const restockDrafts=new Map();
let taskView='focus',taskQuery='',taskSearchOpen=false,priorityOnly=false,taskRepeat='any',taskIncludeDone=true,noteQuery='',noteType='all';
let notesListContext={scroll:0,anchor:null,offset:0},homeSearchOpen=false;

let financeMode='cycle',financeMonth=null,financeDetailMonth=null,financePaidOpen=false,incomeMonth=dayKey().slice(0,7),expenseMonth=incomeMonth,wishFilter='All',groceryMonth=null;
let installPrompt=null, closingGroups=new Map(), toastAction=null, pendingCompletion=null;
let sheetSerial=0, activeSheetId=0, authCheck=0, authRefreshing=false, appUpdater=null;
let navigation=null,sheetBaseline=null,discardPrompt=null,restoringView=false;
let sheetCleanup=null,sheetGesture=null,nursingTimer=null,nursingAccount=null;
const media=createMediaClient(force=>backend.mediaSession(force),(...args)=>backend.photoTransport(...args));
let resetState={};
const resetView=createResetView({sheet,overlay,closeSheet,media,getState:()=>resetState,ready:()=>phase==='ready'&&!authRefreshing&&!fromCache&&navigator.onLine,session:()=>generation,backup:exportPhotos,onComplete:()=>{media.clearImages();render();}});
function receiveResetState(value,cached){
 if(cached)return;const before=resetState;resetState=value||{};
 if((before.epochs?.chat||0)!==(resetState.epochs?.chat||0)){chatView?.dispose();chatView=null;startChat();}
 if(JSON.stringify(before.epochs||{})!==JSON.stringify(resetState.epochs||{})){media.clearImages();dismissToast();recipeId=null;memoryId=null;noteId=null;savingsGoalId=null;}
 if(phase==='ready')render();
}

function photoMarkup(value,alt='',className='recipe-photo'){let p;try{p=photoReference(value);}catch{}return p?`<span class="private-photo ${className}"><img data-photo="${esc(p.path)}" alt="${esc(alt)}" hidden><span class="photo-fallback">${icon('images')}</span></span>`:'';}
function captureView(){
 captureNotesContext();captureRecipesContext();captureMemoriesContext();
 main.querySelectorAll('details[data-group]').forEach(el=>closingGroups.set(el.dataset.group,el.open));
 return {chat:chatView?.capture(),page,query,homeSearchOpen,filter,restockTab,restockQuery,restockScreen,restockTripsTab,restockTripId,restockShortcutsExpanded,taskView,taskQuery,taskSearchOpen,priorityOnly,taskRepeat,taskIncludeDone,noteQuery,noteType,recipeQuery,memoryId,memoryAlbum,memoryQuery,babyQuery,babyFilter,babyTab,growthQuery,growthMetricKey,vaccineQuery,milestoneQuery,babyAlbumQuery,documentQuery,appointmentQuery,
  noteId,recipeId,savingsGoalId,calendarDate,calendarMonth,calendarExpanded,billMonth,expenseMonth,financeMode,financeMonth,financeDetailMonth,financePaidOpen,incomeMonth,wishFilter,
  notesListContext:{...notesListContext},recipesListContext:{...recipesListContext},memoriesListContext:{...memoriesListContext},
  groups:[...closingGroups],scroll:main.scrollTop};
}
function restoreView(view){
 const returnFocus=previousFocus||pendingSheetFocus;pendingSheetFocus=null;closeSheetLocal();
 ({page,query,homeSearchOpen,filter,restockTab,restockQuery,restockScreen,restockTripsTab,restockTripId,restockShortcutsExpanded,taskView,taskQuery,taskSearchOpen,priorityOnly,taskRepeat,taskIncludeDone,noteQuery,noteType,recipeQuery,memoryId,memoryAlbum,memoryQuery,babyQuery,babyFilter,babyTab,growthQuery,growthMetricKey,vaccineQuery,milestoneQuery,babyAlbumQuery,documentQuery,appointmentQuery,
  noteId,recipeId,savingsGoalId,calendarDate,calendarMonth,calendarExpanded,billMonth,expenseMonth,financeMode,financeMonth,financeDetailMonth,financePaidOpen,incomeMonth,wishFilter}=view);
 notesListContext={...view.notesListContext};recipesListContext={...view.recipesListContext};memoriesListContext={...view.memoriesListContext};closingGroups=new Map(view.groups);
 chatView?.restore(view.chat);
 restoringView=true;render();restoringView=false;
 main.scrollTop=view.scroll;
 if(page==='Notes'&&!noteId)restoreNotesContext();if(page==='Recipes'&&!recipeId)restoreRecipesContext();if(page==='Memories'&&!memoryId)restoreMemoriesContext();
 if(returnFocus)restoreFocusReturn(returnFocus,root,main);else main.focus({preventScroll:true});
}
function draftDirty(){return !overlay.hidden&&sheetBaseline!==null&&formFingerprint(overlay.querySelector('form'))!==sheetBaseline;}
function clearDiscardPrompt(restoreFocus=true){
 if(!discardPrompt)return;
 const {box,section,focus}=discardPrompt;box.remove();section.hidden=false;discardPrompt=null;
 if(restoreFocus&&focus?.isConnected)focus.focus({preventScroll:true});appUpdater?.refresh();
}
function navigationBlocked(reason,discard,keep){
 if(reason==='saving'){toast('Still saving. Give it a moment, then go back.');return;}
 if(discardPrompt)return;
 const section=overlay.querySelector('.ols-sheet'),focus=document.activeElement;
 const box=document.createElement('section');box.className='ols-sheet draft-confirm';box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','discard-title');box.setAttribute('aria-describedby','discard-description');
 box.innerHTML='<h2 id="discard-title">Keep your changes?</h2><p id="discard-description" class="list-note">These changes haven’t been saved yet.</p><div class="ols-actions"><button class="ols-primary" data-draft="keep">Keep editing</button><button class="ols-secondary" data-draft="discard">Discard changes</button></div>';
 section.hidden=true;overlay.append(box);discardPrompt={box,section,focus,keep};
 box.querySelector('[data-draft="keep"]').addEventListener('click',()=>{clearDiscardPrompt();keep();});
 box.querySelector('[data-draft="discard"]').addEventListener('click',()=>{clearDiscardPrompt();discard();});
 box.querySelector('button').focus({preventScroll:true});appUpdater?.refresh();
}
function ensureNavigation(){
 if(navigation||phase!=='ready')return navigation;
 navigation=createNavigation({history,events:window,session:crypto.randomUUID(),capture:captureView,restore:restoreView,hierarchy:featureTrail,
  guard:()=>sheetBusy?'saving':draftDirty()?'dirty':null,blocked:navigationBlocked,
  unknown:()=>{financePaidOpen=false;taskSearchOpen=false;calendarExpanded=false;closeSheetLocal();restockTab='needed';restockQuery='';restockScreen='overview';restockTripsTab='active';restockTripId=null;restockShortcutsExpanded=false;homeSearchOpen=false;babyTab='daily';growthQuery='';growthMetricKey='weightKg';vaccineQuery='';milestoneQuery='';documentQuery='';appointmentQuery='';memoryId=null;memoryAlbum='all';memoryQuery='';noteId=recipeId=savingsGoalId=null;query=taskQuery=noteQuery=recipeQuery='';page=pages.find(p=>p.toLowerCase()===location.hash.slice(1).toLowerCase())||'Home';if(page==='Planner')page='Tasks';restoringView=true;render();restoringView=false;main.scrollTop=0;},
   changed:()=>{refreshBackLabels();appUpdater?.refresh();}});return navigation;
}
function backLabel(){const previous=navigation?.previous();if(previous?.page==='Restock')return previous.restockScreen==='trip'?(data.restockTrips.find(t=>t.id===previous.restockTripId)?.title||'Trip'):previous.restockScreen==='kitchen'?'Kitchen & Dry':previous.restockScreen==='existing'?'Existing items':previous.restockScreen==='shopee'?'Shopee':previous.restockScreen==='shortcuts'?'Our shortcuts':'Restock';if(previous?.page==='Baby')return previous.babyTab==='appointments'?'Appointments':previous.babyTab==='documents'?'Documents':previous.babyTab==='albums'?'Baby Albums':previous.babyTab==='milestones'?'Milestones':previous.babyTab==='vaccines'?'Vaccines':previous.babyTab==='growth'?'Growth':'Daily Log';if(previous?.page==='Tasks')return 'Planner';return previous?.page==='Home'&&(previous.homeSearchOpen||previous.query)?'Search':previous?.page||backPage();}
function backButton(){return `<button class="ols-text-btn" data-action="back" aria-label="Back to ${esc(backLabel())}">‹ ${esc(backLabel())}</button>`;}
// History commits after the view renders. Update its small label, not the whole page.
function refreshBackLabels(){const label=backLabel();main.querySelectorAll('[data-action="back"]').forEach(button=>{button.textContent=`‹ ${label}`;button.setAttribute('aria-label',`Back to ${label}`);});}
function goBack(){ensureNavigation()?.back(()=>navigate(memoryId?'Memories':noteId?'Notes':recipeId?'Recipes':savingsGoalId?'Savings':backPage()));}
function requestCloseSheet(){
 if(discardPrompt){const keep=discardPrompt.keep;clearDiscardPrompt();keep();return;}
 if(sheetBusy){toast('Still saving. Give it a moment, then go back.');return;}
 ensureNavigation()?.back(()=>closeSheet());
}
function visitPage(next,detail={}){
 if(phase!=='ready'||!pages.includes(next))return;
 if(page===next&&!financePaidOpen&&!detail.overdue&&detail.restockScreen===undefined&&!memoryId&&!detail.memoryId&&detail.memoryAlbum===undefined&&!noteId&&!recipeId&&!savingsGoalId&&!detail.noteId&&!detail.recipeId&&!detail.savingsGoalId&&!detail.calendarDate&&overlay.hidden)return;
  ensureNavigation()?.visit(()=>{
  const origin=page;closeSheetLocal();savingsGoalId=detail.savingsGoalId||null;noteId=detail.noteId||null;recipeId=detail.recipeId||null;memoryId=detail.memoryId||null;if(detail.memoryAlbum!==undefined){memoryAlbum=detail.memoryAlbum;memoryQuery='';babyQuery='';babyFilter='all';memoriesListContext={scroll:0,anchor:null,offset:0};}page=next;query='';
  financePaidOpen=false;
  if(next==='Home')homeSearchOpen=false;
  if(next==='Restock'&&origin!=='Restock'){restockTab='needed';restockQuery='';restockScreen='overview';restockTripsTab='active';restockTripId=null;restockShortcutsExpanded=false;}
  if(detail.restockScreen!==undefined){
   restockScreen=detail.restockScreen;restockTripId=detail.restockTripId;restockTab=detail.restockTab||'needed';restockQuery='';restockShortcutsExpanded=false;
   if(restockScreen==='trip')rememberRestockTrip(restockCurrentTrip());
  }
   if(next==='Baby'&&origin!=='Baby')babyTab='daily';
  const entryMonth=origin==='Finance'?selectedFinanceMonth():dayKey().slice(0,7);
  financeDetailMonth=origin==='Finance'&&financeMode==='cycle'&&['Income','Expenses'].includes(next)?entryMonth:null;
  const recordMonth=entryMonth>dayKey().slice(0,7)?dayKey().slice(0,7):entryMonth;
  if(next==='Income'&&origin==='Finance')incomeMonth=recordMonth;
  if(next==='Expenses'&&['Home','Finance'].includes(origin))expenseMonth=recordMonth;
  if(next==='Bills'&&['Home','Finance'].includes(origin))billMonth=entryMonth;
  if(detail.overdue){
   taskView='focus';taskQuery='';taskSearchOpen=false;priorityOnly=false;filter='all';taskRepeat='any';taskIncludeDone=true;
   closingGroups.set('Overdue',true);
  }
  if(next==='Calendar'&&origin!=='Calendar'){calendarExpanded=false;closingGroups.delete('events-month');}
  if(detail.calendarDate)setCalendarDate(detail.calendarDate);
  render();main.scrollTop=0;
  if(next==='Notes'&&!noteId)restoreNotesContext();if(next==='Recipes'&&!recipeId)restoreRecipesContext();if(next==='Memories'&&!memoryId)restoreMemoriesContext();
  main.focus({preventScroll:true});
 });
}
try{theme=['light','dark','auto'].includes(localStorage.getItem('sama-sama-demo:theme'))?localStorage.getItem('sama-sama-demo:theme'):'auto';}catch{}
const myProfile=()=>data.profiles.find(p=>p.id===user?.uid);
const partner=()=>data.profiles.find(p=>p.id!==user?.uid);
const myName=()=>myProfile()?.name || user?.displayName || 'Me';
const partnerName=()=>partner()?.name || 'My partner';
const shortName=name=>String(name).trim().split(/\s+/)[0] || 'you';
const profileName=uid=>data.profiles.find(p=>p.id===uid)?.name || 'Partner';
const mine=t=>t.assignee===user?.uid || (t.assignee==='partner' && t.assignedBy!==user?.uid);
const assigneeName=t=>mine(t)?myName():partnerName();
const money=sen=>new Intl.NumberFormat('en-MY',{style:'currency',currency:'MYR'}).format(sen/100);
const dateText=d=>validDate(d)?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'Anytime';
const timeText=t=>millis(t)?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kuala_Lumpur'}).format(new Date(millis(t))):'Just now';
const meta=(...items)=>`<div class="ols-meta">${items.filter(x=>x!==''&&x!=null).map((v,i,arr)=>`<span>${esc(v)}${i<arr.length-1?' ·':''}</span>`).join(' ')}</div>`;
const avatar=(name, other=false)=>`${photoMarkup((other?partner():myProfile())?.photo,name,'avatar-photo')}<span class="ols-avatar ${other?'partner':''}" aria-label="${esc(name)}">${esc(String(name).trim().split(/\s+/).slice(0,2).map(x=>[...x][0]||'').join('').toUpperCase() || '♡')}</span>`;
const pair=()=>`<div class="ols-pair">${avatar(myName())}${avatar(partnerName(),true)}</div>`;
function dismissToast(){
 clearTimeout(toastTimer);toastAction=null;
 const el=document.getElementById('ols-toast');el.hidden=true;el.replaceChildren();el.classList.remove('has-action');
}
function toast(text,undo=null){
 dismissToast();const el=document.getElementById('ols-toast');const message=document.createElement('span');message.textContent=text;el.append(message);
 if(undo){toastAction=undo;el.classList.add('has-action');const button=document.createElement('button');button.type='button';button.className='toast-undo';button.dataset.action=undo.kind==='grocery-payment'?'undo-grocery-payment':undo.kind==='task-removed'?'undo-task-removal':undo.kind==='cleanup'?'undo-cleanup':undo.kind==='document'?'undo-document':undo.kind==='milestone'?'undo-milestone':undo.kind==='vaccine'?'undo-vaccine':undo.kind==='growth'?'undo-growth':undo.kind==='baby'?'undo-baby':undo.kind==='memory'?'undo-memory':undo.kind==='recipe'?'undo-recipe':undo.kind==='note'?'undo-note':undo.kind==='savings'?'undo-savings':undo.kind==='wish'?'undo-wish':undo.kind==='income'?'undo-income':undo.kind==='expense'?'undo-expense':undo.kind==='bill'?'undo-bill':undo.kind==='restock'?'undo-restock':'undo-completion';button.textContent='Undo';el.append(button);}
 el.hidden=false;
 // Keep a focused Undo button available to keyboard users until they move away.
 toastTimer=setTimeout(()=>{if(el.contains(document.activeElement)){el.addEventListener('focusout',()=>{if(toastAction===undo)dismissToast();},{once:true});}else dismissToast();},undo?12000:4000);
}
function appearance(){
 const dark=theme==='auto'?matchMedia('(prefers-color-scheme: dark)').matches:theme==='dark';
 const journal=['Home','Tasks','Notes','Planner','Restock','Memories'].includes(page)&&phase==='ready';
 const background=journal?(dark?'#24201e':'#f7f1e8'):(dark?'#211724':'#fff5f8');
 root.dataset.journal=String(journal);
 root.dataset.theme=dark?'dark':'light';
 document.documentElement.style.colorScheme=dark?'dark':'light';
 // Keep the document canvas behind the app in the same theme during native zoom.
 document.documentElement.style.setProperty('--page-background',background);
 document.querySelector('meta[name="theme-color"]').content=background;
}
function setTheme(value){theme=value;try{localStorage.setItem('sama-sama-demo:theme',value);}catch{}appearance();render();}
function connectionState(){connection.hidden=phase!=='ready'||(navigator.onLine&&!authRefreshing&&!fromCache);connection.textContent=!navigator.onLine?'You’re offline. Reconnect to sign in or save changes.':authRefreshing?'Checking your sign-in. Your open form is safe.':'Reconnecting to our shared space…';}
const backPage=()=>['Bills','Expenses','Income','Savings'].includes(page)?'Finance':page==='Notes'?'Tasks':'Home';
const appBrand = () => '<div class="app-brand"><span class="app-logo-mark" aria-hidden="true"></span><span class="app-wordmark">sama-sama</span></div>';
const heading=(title,sub='',back=false)=>`<header class="ols-top"><div>${back?backButton():appBrand()}<h1>${esc(title)}</h1>${sub?`<p class="ols-sub">${esc(sub)}</p>`:''}</div><button class="ols-round" data-action="theme" aria-label="Switch light or dark appearance">${icon(root.dataset.theme==='dark'?'sun':'moon')}</button></header>`;
function showLogin(){
 const offline=!navigator.onLine,checking=!offline&&phase==='checking';
 const label=checking?'Checking sign-in…':!offline&&busy?'Opening demo…':'Try demo';
 return `<div class="welcome"><img class="brand-icon" src="./icons/icon-192.png" alt=""><h1 class="app-wordmark">sama-sama</h1><p class="ols-sub">A sample space for two.</p><div class="ols-panel login-card">
  ${offline?'<p class="quiet" role="status">Reconnect to sign in.</p>':authError?`<div class="form-error" role="alert">${esc(authError)}</div>`:''}
  <button class="ols-primary" data-action="login" ${offline||!backend||checking||busy?'disabled':''}>${icon(checking?'lock':'home')}${label}</button>
  ${!offline&&!backend?'<button class="ols-secondary" data-action="reload">Try again</button>':''}<p class="quiet">Changes stay in this browser for the demo.</p></div><p class="login-note">Use Safari on iPhone or Chrome on Android.</p></div>`;
}
function swipeListRow(content, title, action, {restock=false,checked=false}={}){
 const cue=restock?(checked?'Needed':'Bought'):(checked?'Reopen':'Done');
 return `<div class="swipe-row" data-swipe-row ${restock?'data-page-swipe="restock-rows"':''}>
  <div class="swipe-row-toggle" aria-hidden="true">${icon(checked?'undo':'check')}<span>${cue}</span></div>
  <button class="swipe-row-remove" type="button" data-row-remove ${action} aria-label="Remove ${esc(title)}" inert>${icon('trash')}<span class="swipe-remove-label">Remove</span><span class="swipe-review-label">Release to review</span></button>
  <div class="swipe-row-content">${content}</div>
 </div>`;
}
function setRowReveal(row, open){
 if(open)main.querySelectorAll('[data-swipe-open="true"]').forEach(other=>{if(other!==row)setRowReveal(other,false);});
 row.dataset.swipeOpen=String(open);
 row.querySelector('[data-row-remove]').inert=!open;
}
function reviewRowRemoval(row){
 const {taskRemove,restockRemove,kind}=row.querySelector('[data-row-remove]').dataset;
 setRowReveal(row,false);
 const previousTrigger=actionTrigger;
 actionTrigger=row.querySelector('.row-open');
 try{
  if(taskRemove)confirmTaskRemoval(taskRemove);
  else restockRemoval(kind,[restockRemove]);
 }finally{actionTrigger=previousTrigger;}
}
function taskRow(t){
 const complete=t.done, due=t.dueDate?`Due ${dateText(t.dueDate)}`:'No due date';
 const row=`<div class="ols-row"><button class="ols-check ${complete?'done':''} ${t.repeat!=='none'?'recurring':''}" data-complete="${esc(t.id)}" data-swipe-tap aria-label="${complete?'Reopen':'Complete'} ${esc(t.title)}, ${esc(due)}" aria-pressed="${!!complete}"><span class="ols-check-circle">${complete?icon('check'):''}</span></button><div class="ols-row-content"><button class="row-open" data-task="${esc(t.id)}" data-swipe-tap aria-label="${complete?'View':'Edit'} ${esc(t.title)}, ${esc(due)}"><b class="${complete?'ols-done-title':''}">${esc(t.title)}${t.priority?' <span class="ols-priority" aria-label="High priority">!</span>':''}</b>${complete?`<span class="task-due">${esc(due)}</span>`:''}${meta(complete?`${t.completedName || profileName(t.completedBy)} completed`:assigneeName(t),complete?timeText(t.completedAt):t.dueDate===dayKey()?'Today':dateText(t.dueDate),t.amountSen?money(t.amountSen):'',t.repeat!=='none'?`${t.repeat[0].toUpperCase()}${t.repeat.slice(1)}`:'')}</button></div>${icon('right')}</div>`;
 return page==='Tasks'?swipeListRow(row,t.title,`data-task-remove="${esc(t.id)}"`,{checked:complete}):row;
}
function activeTasks(){return data.tasks.filter(task=>!task.removed);}
function sortedTasks(){return activeTasks().sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999') || Number(b.priority)-Number(a.priority) || String(a.title).localeCompare(String(b.title)));}
function babyRelative(kind){const active=activeBabySleep(data.baby,data.babyLogs),last=lastBabyEntry(data.babyLogs,kind);return kind==='sleep'&&active?`${durationText(Date.now()-active.startedAt)} sleeping`:sinceText(last?(kind==='sleep'?last.endedAt??last.startedAt:last.startedAt):null);}
function quickBaby(){return `<section class="ols-panel baby-quick"><div class="ols-section-title" style="margin:0"><div><h3>${esc(data.baby.name?`${data.baby.name}’s little day`:'Baby’s little day')}</h3><p class="ols-meta">${data.baby.name?'The little things, shared.':'Start with a name and a birthday.'}</p></div><button class="ols-small-icon" data-page="Baby" aria-label="Open Baby">${icon('arrow')}</button></div><div class="ols-quick">${[['feed','Feed','milk'],['diaper','Diaper','baby'],['sleep','Sleep','moon'],['pump','Pump','milk']].map(([k,n,i])=>`<button data-baby-quick="${k}">${icon(i)}<b>${n}</b><small data-baby-relative="${k}">${esc(babyRelative(k))}</small></button>`).join('')}</div></section>`;}
function babyRow(log){const side=babySideText(log);return `<button class="ols-menu baby-row" data-baby-log="${esc(log.id)}"><span class="ols-icon-tile">${icon({feed:'milk',diaper:'baby',sleep:'moon',pump:'milk'}[log.kind])}</span><div class="ols-row-content"><b>${esc(babyLogTitle(log))}</b>${meta(timeText(log.startedAt),log.amountMl!==null?`${log.amountMl} ml`:'',side,log.kind==='sleep'?log.endedAt===null?'Sleeping':durationText(log.endedAt-log.startedAt):'',log.removed?'Removed':profileName(log.createdBy))}${log.note?`<p class="baby-preview">${esc(log.note.slice(0,100))}</p>`:''}</div>${icon('right')}</button>`;}
function babyHeader(age){return heading(data.baby.name,`${age.months} ${age.months===1?'month':'months'} · ${age.days} ${age.days===1?'day':'days'}`,true)+`<button class="ols-text-btn baby-profile-link" data-action="baby-profile">Edit baby profile</button><div class="ols-pills baby-pills baby-tabs" aria-label="Baby sections">${[['daily','Today','baby'],['history','History','note'],['growth','Growth','sprout'],['vaccines','Vaccines','vial'],['milestones','Milestones','heart'],['albums','Albums','images'],['documents','Documents','note'],['appointments','Appointments','calendar']].map(([k,n,g])=>`<button data-baby-tab="${k}" class="${babyTab===k?'active':''}" aria-pressed="${babyTab===k}">${icon(g)} ${n}</button>`).join('')}</div>`;}
function switchBabyTab(next){if(!['daily','history','growth','vaccines','milestones','albums','documents','appointments'].includes(next)||next===babyTab||phase!=='ready')return;ensureNavigation()?.visit(()=>{babyTab=next;render();main.scrollTop=0;main.focus({preventScroll:true});});}
function appointmentsPage(){
 const groups=babyAppointmentGroups(data.events),searching=!!appointmentQuery.trim();let count=0;
 const content=[['upcoming','Upcoming'],['past','Past'],['cancelled','Cancelled']].map(([key,title])=>{const rows=groups[key].filter(r=>babyAppointmentMatch(r,appointmentQuery));count+=rows.length;const groupKey='baby-appointments:'+key;return rows.length?`<details class="ols-panel ols-group" data-group="${groupKey}" ${(searching||(closingGroups.has(groupKey)?closingGroups.get(groupKey):key==='upcoming'))?'open':''}><summary><h3>${title}</h3><span>${rows.length} ${icon('down')}</span></summary>${rows.map(eventRow).join('')}</details>`:'';}).join('');
 return `<div class="ols-section-title"><h2>Appointments</h2></div><p class="ols-note">The same appointments as our Calendar, gathered here for Baby.</p><button class="ols-text-btn" data-page="Calendar">Open Calendar</button><label class="ols-search list-search">${icon('search')}<input id="appointment-search" type="search" aria-label="Search baby appointments" placeholder="Search baby appointments" maxlength="160" autocomplete="off" value="${esc(appointmentQuery)}"></label>${content}${!count?`<section class="ols-panel empty-card">${icon('calendar')}<h3>${searching?'No matching appointments':'A little space for our visits'}</h3><p class="ols-note">${searching?'Try a title, clinic, date or note.':'Add a visit here, or edit an appointment in Calendar and choose Show in Baby: Yes.'}</p>${searching?'<button class="ols-secondary" data-action="clear-appointment-search">Clear search</button>':''}</section>`:''}<p class="footer-note">Malaysia time · Push reminders are coming later.<br>Past follows the date and end time; attendance is not recorded.<br>Yearly plans show their next occurrence.</p>`;
}
function syncEventBaby(){const form=overlay.querySelector('form'),type=form?.querySelector('[name="type"]')?.value,choice=form?.querySelector('[name="showInBaby"]');if(choice){choice.disabled=type!=='Appointment';choice.closest('label').hidden=choice.disabled;if(choice.disabled)choice.value='false';}}

function documentRow(r){return `<button class="ols-menu document-row" data-baby-document="${esc(r.id)}"><span class="ols-icon-tile">${icon('note')}</span><div class="ols-row-content"><b>${esc(r.title)}</b>${meta(r.category,r.clinic,r.date?dateText(r.date):'',r.removed?'Removed':'')}${r.note?`<p class="baby-preview">${esc(r.note.slice(0,100))}</p>`:''}</div>${icon('right')}</button>`;}
function documentsPage(){
 const found=sortedDocuments(data.babyDocuments).filter(r=>documentMatch(r,documentQuery)),active=found.filter(r=>!r.removed),removed=found.filter(r=>r.removed),searching=!!documentQuery.trim();
 const groups=DOCUMENT_CATEGORIES.map(category=>{const rows=active.filter(r=>r.category===category),key='documents:'+category;return rows.length?`<details class="ols-panel ols-group" data-group="${key}" ${(searching||!closingGroups.has(key)||closingGroups.get(key))?'open':''}><summary><h3>${category}</h3><span>${rows.length} ${icon('down')}</span></summary>${rows.map(documentRow).join('')}</details>`:'';}).join('');
 return `<div class="ols-section-title"><h2>Documents</h2></div><p class="ols-note">Clinic contacts, care notes and references, kept together.</p><p class="quiet">${DOCUMENT_WARNING}</p><label class="ols-search list-search">${icon('search')}<input id="document-search" type="search" aria-label="Search baby documents" placeholder="Search baby documents" maxlength="160" autocomplete="off" value="${esc(documentQuery)}"></label>${groups}${!active.length?`<section class="ols-panel empty-card">${icon('note')}<h3>${searching?'No matching active documents':'A place for the useful bits'}</h3><p class="ols-note">${searching?'Try a title, clinic, date or detail.':'Save a clinic contact or a little note for the next visit.'}</p>${searching?'<button class="ols-secondary" data-action="clear-document-search">Clear search</button>':''}</section>`:''}${removed.length?`<details class="ols-panel ols-group" data-group="documents-removed" ${(searching||closingGroups.get('documents-removed'))?'open':''}><summary><h3>Removed documents</h3><span>${removed.length} ${icon('down')}</span></summary>${removed.map(documentRow).join('')}</details>`:''}<p class="footer-note">Shared references for the two of us.<br>Text only for now.</p>`;
}
function documentForm(id){
 if(!data.baby.name){babyProfileForm();return;}const old=data.babyDocuments.find(r=>r.id===id);if(id&&(!old||old.removed)){toast('Restore this document before editing.');return;}
 const recordId=id||backend.newDocumentId(),revision=old?.revision??null;
 sheet(old?'Edit baby document':'New baby document',field('Title','title','text',old?.title||'','required maxlength="160"')+`<label class="ols-field">Category<select name="category">${DOCUMENT_CATEGORIES.map(c=>`<option value="${c}" ${old?.category===c?'selected':''}>${c}</option>`).join('')}</select></label>`+field('Reference date (optional)','date','date',old?.date||'','min="1900-01-01" max="2100-12-31"')+field('Clinic / contact (optional)','clinic','text',old?.clinic||'','maxlength="160"')+field('Phone (optional)','phone','tel',old?.phone||'','maxlength="60"')+`<label class="ols-field">Address (optional)<textarea name="address" rows="2" maxlength="1000">${esc(old?.address||'')}</textarea></label><label class="ols-field">Details (optional)<textarea name="note" rows="4" maxlength="5000">${esc(old?.note||'')}</textarea></label><p class="quiet">${DOCUMENT_WARNING} The reference date is a label, not an appointment or reminder.</p>`,async f=>backend.saveDocument(recordId,validateDocument(Object.fromEntries(f)),revision));
}
function documentDetail(id){
 const r=data.babyDocuments.find(r=>r.id===id);if(!r)return;const text=documentCopyText(r);
 sheet('Baby document',`<div class="note-body document-body">${esc(text)}</div>${meta('Added by '+profileName(r.createdBy),'Updated '+timeText(r.updatedAt))}<div class="ols-actions"><button class="ols-secondary" id="copy-document">Copy details</button>${r.removed?'':`<button class="ols-primary" data-edit-document="${esc(id)}">Edit document</button>`}</div><p id="document-copy-status" role="status" aria-live="polite"></p><div id="document-copy-fallback" hidden><p class="quiet">Automatic copy is unavailable. Select the text below and choose Copy.</p><label class="ols-field">Details to copy<textarea id="document-copy-text" readonly rows="8">${esc(text)}</textarea></label><button class="ols-secondary" id="select-document-text">Select all text</button></div>${r.removed?'<p class="quiet">This document is set aside. Its details are kept for Restore.</p>':''}<button class="ols-text-btn" data-document-remove="${esc(id)}" data-value="${!r.removed}" data-revision="${r.revision}">${r.removed?'Restore document':'Remove document'}</button><p class="quiet">${DOCUMENT_WARNING}</p>`);
 const owner=activeSheetId,gen=generation,button=overlay.querySelector('#copy-document');
 button?.addEventListener('click',()=>copyDocumentText(text,owner,gen,button));
 overlay.querySelector('#select-document-text')?.addEventListener('click',()=>{const input=overlay.querySelector('#document-copy-text');input?.focus();input?.select();input?.setSelectionRange(0,input.value.length);});
}
async function copyDocumentText(text,owner,gen,button){
 if(phase!=='ready'||gen!==generation||owner!==activeSheetId||button.disabled)return;button.disabled=true;
 const alive=()=>gen===generation&&owner===activeSheetId&&phase==='ready';
 try{if(!navigator.clipboard?.writeText)throw new Error('Manual copy needed');await navigator.clipboard.writeText(text);if(alive())overlay.querySelector('#document-copy-status').textContent='Details copied.';}
 catch{if(alive()){overlay.querySelector('#document-copy-status').textContent='Please copy manually.';overlay.querySelector('#document-copy-fallback').hidden=false;}}
 finally{if(alive())button.disabled=false;}
}
function confirmDocumentRemoval(id,revision){sheet('Set this document aside?',`<p class="ols-note">It stays in Removed documents so either of you can restore its details.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-document="${esc(id)}" data-revision="${revision}">Remove document</button></div>`);}

function milestoneDateLabel(r){return r.precision==='approx'?milestoneWhen(r):dateText(r.date);}
function milestoneRow(r){return `<button class="ols-menu milestone-row" data-milestone="${esc(r.id)}"><span class="ols-icon-tile">${icon(r.removed?'heart':'check')}</span><div class="ols-row-content"><b>${esc(r.title)}</b>${meta(milestoneDateLabel(r),r.removed?'Removed':'Recorded',r.memoryId?'Photo linked':'')}${r.note?`<p class="baby-preview">${esc(r.note.slice(0,100))}</p>`:''}</div>${icon('right')}</button>`;}
function leapCard(){const guide=leapGuide(data.baby);if(!guide)return '';return `<section class="ols-panel leap-card"><div class="ols-section-title"><h2>A little leap guide</h2>${icon('sparkles')}</div><p class="leap-title">${guide.stage==='before'?'Before the first reference point':guide.stage==='after'?'Beyond the last reference week':`Around this stage: Leap ${guide.current.number}`}</p><h3>${esc(guide.current?.name||guide.next?.name||'Little discoveries continue')}</h3><p class="ols-note">${guide.current?`Reference starts around week ${guide.current.week} · ${esc(dateText(guide.current.date))}.`:guide.next?`First reference around ${esc(dateText(guide.next.date))}.`:'The ten reference points end at week 70.'}</p>${meta(guide.basisType==='due'?'Using due date':'Using birth date as an estimate',dateText(guide.basis))}<p class="quiet">A loose Wonder Weeks reference, not a prediction of fussiness or a measure of development.</p><div class="ols-actions"><button class="ols-secondary" data-action="leap-guide">All 10 references</button><button class="ols-text-btn" data-action="baby-profile">${data.baby.dueDate?'Edit due date':'Add due date'}</button></div></section>`;}
function leapGuideSheet(){const g=leapGuide(data.baby);if(!g)return;sheet('Ten little reference points',`<p class="ols-note">${g.basisType==='due'?'Using the saved due date.':'No due date saved: dates below use birth date as an estimate.'} These are the starting weeks listed by Wonder Weeks, not fixed durations or promises about behaviour.</p><div class="leap-list">${g.rows.map(r=>`<div class="vaccine-preview-row ${g.current?.number===r.number?'leap-current':''}"><b>${r.number}. ${esc(r.name)}</b>${meta('Around week '+r.week,dateText(r.date),g.current?.number===r.number?'Current reference':'')}</div>`).join('')}</div><p class="quiet">Every child is different. If development concerns you, speak with your clinic. This reference is separate from the moments you record.</p><a class="ols-text-btn" href="${LEAP_SOURCE}" target="_blank" rel="noopener noreferrer">Wonder Weeks source</a>`);}
function milestonesPage(){
 const current=milestoneGroup(babyAge(data.baby.birthDate)?.months||0),all=sortedMilestones(data.babyMilestones,data.baby),active=all.filter(r=>!r.removed),found=all.filter(r=>milestoneMatch(r,milestoneQuery)),searching=!!milestoneQuery.trim();
 const recorded=found.filter(r=>!r.removed),removed=found.filter(r=>r.removed),recordedKey=searching?'milestones-results':'milestones-recorded',removedKey=searching?'milestones-removed-results':'milestones-removed';
 const groupRows=rows=>MILESTONE_GROUPS.map(([key,label])=>{const group=rows.filter(r=>milestoneGroup(milestoneMonths(r,data.baby))===key);return group.length?`<h3 class="milestone-age-title">${label}</h3>${group.map(milestoneRow).join('')}`:'';}).join('');
 const ideas=MILESTONE_GROUPS.map(([key,label],index)=>{const group=MILESTONE_IDEAS.filter(i=>i.group===key),has=i=>active.find(r=>r.ideaKey===i.key),count=group.filter(has).length,ordered=[...group].sort((a,b)=>Number(!!has(a))-Number(!!has(b)));return `<details class="ols-panel ols-group" data-group="milestone-ideas:${key}" ${(closingGroups.has('milestone-ideas:'+key)?closingGroups.get('milestone-ideas:'+key):key===current)?'open':''}><summary><h3>${label} ${key===current?'<small class="milestone-now">NOW</small>':''}</h3><span>${count}/${group.length} ${icon('down')}</span></summary><p class="quiet">Ideas for this stage, not deadlines. ${key==='10-12'?'NOW moves to 1 year + on the first birthday.':''}</p>${ordered.map(i=>`<button class="ols-menu milestone-idea ${has(i)?'is-recorded':''}" data-milestone-idea="${i.key}"><span class="ols-icon-tile">${icon(has(i)?'check':'heart')}</span><div class="ols-row-content"><b>${esc(i.title)}</b>${has(i)?meta('Recorded',milestoneDateLabel(has(i))):'<span class="ols-meta">Tap to record our moment</span>'}</div>${icon('right')}</button>`).join('')}<a class="milestone-source" href="${MILESTONE_SOURCES[index]}" target="_blank" rel="noopener noreferrer">Selected ideas · CDC source</a></details>`;}).join('');
 return `${leapCard()}<div class="ols-section-title"><h2>Milestones</h2><span class="ols-meta">${active.length} recorded</span></div><p class="ols-note milestone-intro">Our memories, at our own pace. Counts track our saved suggestions, not a development score. For any concerns or lost skills, speak with your clinic.</p><label class="ols-search list-search">${icon('search')}<input id="milestone-search" type="search" placeholder="Search milestones" aria-label="Search milestones" maxlength="160" autocomplete="off" value="${esc(milestoneQuery)}"></label>${searching?'':ideas}${recorded.length||!searching?`<details class="ols-panel ols-group" data-group="${recordedKey}" ${(closingGroups.has(recordedKey)?closingGroups.get(recordedKey):searching)?'open':''}><summary><h3>${searching?'Matching records':'All recorded'}</h3><span>${recorded.length} ${icon('down')}</span></summary>${groupRows(recorded)||'<p class="ols-note">Our first little moment is waiting to be saved.</p>'}</details>`:''}${removed.length?`<details class="ols-panel ols-group" data-group="${removedKey}" ${(closingGroups.has(removedKey)?closingGroups.get(removedKey):searching)?'open':''}><summary><h3>Removed milestones</h3><span>${removed.length} ${icon('down')}</span></summary>${groupRows(removed)}</details>`:''}${searching&&!found.length?'<section class="ols-panel"><p class="ols-note">No matching milestones.</p><button class="ols-text-btn" data-action="clear-milestone-search">Clear search</button></section>':''}`;
}
function milestoneIdea(key){const old=data.babyMilestones.find(r=>r.ideaKey===key);if(old)milestoneDetail(old.id);else milestoneForm(null,key);}
function syncMilestoneFields(){const form=overlay.querySelector('form'),approx=form?.querySelector('[name="precision"]')?.value==='approx';for(const name of ['date','ageMonths']){const input=form?.querySelector(`[name="${name}"]`);if(input){const applicable=name==='ageMonths'?approx:!approx;input.disabled=!applicable;input.closest('label').hidden=!applicable;}}}
function milestoneForm(id,ideaKey=null){
 if(!data.baby.name){babyProfileForm();return;}const old=data.babyMilestones.find(r=>r.id===id);if(id&&(!old||old.removed)){toast('Restore this milestone before editing.');return;}
 const idea=MILESTONE_IDEAS.find(i=>i.key===(old?.ideaKey||ideaKey)),recordId=id||backend.newMilestoneId(ideaKey),revision=old?.revision??null;
 const choices=sortedMemories(data.memories.filter(m=>!m.removed||m.id===old?.memoryId));
 sheet(old?'Edit milestone':'New milestone',field('Milestone','title','text',old?.title||idea?.title||'','required maxlength="160"')+`<label class="ols-field">When was it?<select name="precision"><option value="exact" ${old?.precision!=='approx'?'selected':''}>I know the date</option><option value="approx" ${old?.precision==='approx'?'selected':''}>Not sure of the exact date</option></select></label>`+field('Recorded date','date','date',old?.date||dayKey(),`required min="${data.baby.birthDate}" max="${dayKey()}"`)+field('Around this age (months)','ageMonths','number',old?.ageMonths??'',`required min="0" max="${Math.max(babyAge(data.baby.birthDate)?.months||0,old?.ageMonths||0)}" step="1" inputmode="numeric" placeholder="e.g. 5"`)+`<label class="ols-field">A little note (optional)<textarea name="note" rows="3" maxlength="2000">${esc(old?.note||'')}</textarea></label><label class="ols-field">Photo from Memories (optional)<select name="memoryId"><option value="">No photo link</option>${old?.memoryId&&!choices.some(m=>m.id===old.memoryId)?`<option value="${esc(old.memoryId)}" selected>Current memory is unavailable</option>`:''}${choices.map(m=>`<option value="${esc(m.id)}" ${old?.memoryId===m.id?'selected':''}>${esc(dateText(m.date)+' · '+(m.caption||'A little memory').slice(0,80)+(m.removed?' · Removed':''))}</option>`).join('')}</select></label><p class="quiet">Choose a photo already in Memories. Linking it does not upload a copy. An approximate age stays approximate.</p>`,async f=>backend.saveMilestone(recordId,Object.fromEntries(f),revision,old?.ideaKey||ideaKey));
 syncMilestoneFields();overlay.querySelector('[name="precision"]')?.addEventListener('change',syncMilestoneFields);sheetBaseline=formFingerprint(overlay.querySelector('form'));
}
function milestoneDetail(id){const r=data.babyMilestones.find(r=>r.id===id);if(!r)return;const memory=data.memories.find(m=>m.id===r.memoryId);
 sheet('Milestone',`<h3>${esc(r.title)}</h3>${meta(milestoneDateLabel(r),r.precision==='approx'?'Approximate age':'Exact date')}${r.note?`<div class="note-body">${esc(r.note)}</div>`:''}${r.memoryId?memory&&!memory.removed?`${photoMarkup(memory.photo,memory.caption||r.title,'milestone-photo')}<button class="ols-secondary" data-memory="${esc(memory.id)}">Open linked memory</button>`:`<p class="ols-note">${memory?'This photo is in Removed memories. Restore it in Memories to show it here.':'The linked memory is unavailable.'} The milestone stays saved.</p>`:''}${meta('Recorded by '+profileName(r.createdBy),'Updated '+timeText(r.updatedAt))}${r.removed?'<p class="quiet">This moment is in Removed milestones. Its details and photo link are kept.</p>':`<div class="ols-actions"><button class="ols-primary" data-edit-milestone="${esc(id)}">Edit milestone</button></div>`}<button class="ols-text-btn" data-milestone-remove="${esc(id)}" data-value="${!r.removed}" data-revision="${r.revision}">${r.removed?'Restore milestone':'Remove milestone'}</button>`);media.hydrate(overlay);
}
function confirmMilestoneRemoval(id,revision){sheet('Set this moment aside?',`<p class="ols-note">It stays in Removed milestones so either of you can restore it. Any linked photo stays in Memories.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-milestone="${esc(id)}" data-revision="${revision}">Remove milestone</button></div>`);}
async function removeDocument(id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;if(authRefreshing){toast('We’re checking your sign-in. Try again in a moment.');return;}
 const gen=generation,owner=overlay.hidden?null:activeSheetId,buttons=[...overlay.querySelectorAll('button')];busy=true;if(owner!==null)sheetBusy=true;buttons.forEach(b=>b.disabled=true);appUpdater?.refresh();
 try{const result=await backend.setDocumentRemoved(id,removed,myName(),revision);if(gen!==generation)return;if(owner!==null&&activeSheetId===owner){sheetBusy=false;closeSheet(owner);}if(overlay.hidden)toast(result.changed?(removed?'Document set aside.':'Document restored.'):'Already up to date.',removed&&result.changed?{kind:'document',id,revision:result.revision}:null);}
 catch(e){if(gen===generation){if(owner!==null&&activeSheetId===owner){const err=overlay.querySelector('#sheet-error');err.textContent=friendlyError(e);err.hidden=false;}else if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(owner===activeSheetId)sheetBusy=false;buttons.forEach(b=>b.disabled=false);appUpdater?.refresh();}}
}

async function removeMilestone(id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;if(authRefreshing){toast('We’re checking your sign-in. Try again in a moment.');return;}
 const gen=generation,owner=overlay.hidden?null:activeSheetId,buttons=[...overlay.querySelectorAll('button')];busy=true;if(owner!==null)sheetBusy=true;buttons.forEach(b=>b.disabled=true);appUpdater?.refresh();
 try{const result=await backend.setMilestoneRemoved(id,removed,myName(),revision);if(gen!==generation)return;if(owner!==null&&activeSheetId===owner){sheetBusy=false;closeSheet(owner);}if(overlay.hidden)toast(result.changed?(removed?'Moment set aside.':'Milestone restored.'):'Already up to date.',removed&&result.changed?{kind:'milestone',id,revision:result.revision}:null);}
 catch(e){if(gen===generation){if(owner!==null&&activeSheetId===owner){const err=overlay.querySelector('#sheet-error');err.textContent=friendlyError(e);err.hidden=false;}else if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(owner===activeSheetId)sheetBusy=false;buttons.forEach(b=>b.disabled=false);appUpdater?.refresh();}}
}

function vaccineDateLabel(r){return r.dateKind==='clinic'?'Clinic appointment':'Estimated date';}
function vaccineRow(r){return `<button class="ols-menu vaccine-row" data-vaccine="${esc(r.id)}"><span class="ols-icon-tile">${icon('vial')}</span><div class="ols-row-content"><b>${esc(vaccineTitle(r))}</b>${meta(r.given?'Given '+dateText(r.givenDate):dateText(r.dueDate),r.given?r.givenName||profileName(r.givenBy):vaccineDateLabel(r),r.time&&!r.given?r.time:'',r.removed?'Removed':'')}${r.place?`<span class="restock-note">${esc(r.place)}</span>`:''}${r.note?`<p class="baby-preview">${esc(r.note.slice(0,100))}</p>`:''}</div>${icon('right')}</button>`;}
function vaccineReference(){return `<p class="quiet">Melaka · Baby template, birth to 18 months.<br><a href="${VACCINE_SOURCE.url}" target="_blank" rel="noopener noreferrer">KKM reference · ${VACCINE_SOURCE.edition}</a><br>Source checked ${esc(dateText(VACCINE_SOURCE.checked))}. Confirm dates with your clinic.</p>`;}
function vaccinesPage(){
 const list=sortedVaccines(data.babyVaccines).filter(r=>vaccineMatch(r,vaccineQuery)),groups=[['review','Needs review'],['upcoming','Coming up'],['given','Given'],['removed','Removed vaccines']];
 const given=data.babyVaccines.filter(r=>!r.removed&&r.given).length,total=data.babyVaccines.filter(r=>!r.removed).length;
 return `<section class="ols-panel vaccine-intro"><div class="ols-section-title"><h2>Vaccines</h2>${icon('vial')}</div><p class="ols-note">${given} of ${total} saved doses recorded as given. This counts our records, not vaccination coverage.</p><button class="ols-secondary" data-action="vaccine-template">Preview Melaka template</button>${vaccineReference()}</section><label class="ols-search list-search">${icon('search')}<input id="vaccine-search" type="search" aria-label="Search vaccines" placeholder="Search vaccines" maxlength="160" autocomplete="off" value="${esc(vaccineQuery)}"></label>${groups.map(([key,title])=>{const rows=list.filter(r=>vaccineGroup(r,data.baby)===key);return rows.length?`<details class="ols-panel ols-group" data-group="vaccines-${key}" ${(closingGroups.has('vaccines-'+key)?closingGroups.get('vaccines-'+key):key==='review'||key==='upcoming')?'open':''}><summary><h3>${title}</h3><span>${rows.length} ${icon('down')}</span></summary>${key==='review'?'<p class="ols-note">Check the clinic book: a past or changed reference date does not tell us whether a dose was given.</p>':''}${rows.map(vaccineRow).join('')}</details>`:'';}).join('')||`<section class="ols-panel empty-card"><h3>${vaccineQuery.trim()?'No matching vaccines':'A little start for our records'}</h3><p class="ols-note">${vaccineQuery.trim()?'Try a name, dose, clinic or note.':'Preview the Melaka template, or add a dose from the clinic book.'}</p>${vaccineQuery.trim()?'<button class="ols-text-btn" data-action="clear-vaccine-search">Clear search</button>':''}</section>`}<p class="footer-note">Dates follow Malaysia time.<br>Push reminders are coming later.</p>`;
}
function vaccineTemplatePreview(){
 let rows;try{rows=vaccineTemplate(data.baby);}catch(e){toast(friendlyError(e));return;}
 const birth=data.baby.birthDate,existing=new Set(data.babyVaccines.map(r=>r.id)),missing=rows.filter(r=>!existing.has(r.id));
 sheet('Melaka vaccine template',`<p class="ols-note">Based on the birth date ${esc(dateText(birth))}. These are reference dates, not booked appointments or a catch-up schedule. Check them against the clinic book.</p>${vaccineReference()}<div class="vaccine-preview">${rows.map(r=>`<div class="vaccine-preview-row"><b>${esc(vaccineTitle(r))}</b>${meta(dateText(r.dueDate),r.ageMonths?r.ageMonths+' months':'At birth',existing.has(r.id)?'Already saved':r.dueDate<dayKey()?'Needs review':'Estimated')}</div>`).join('')}</div><p class="ols-note">${missing.length?`Save adds ${missing.length} missing template doses. Existing records, including Removed doses, stay as they are. Custom entries are separate; check for any you already recorded.`:'All template doses are already saved, including any in Removed vaccines.'}</p>`,missing.length?async()=>{const result=await backend.addVaccineTemplate(birth,'Melaka');return {toastText:result.count?`${result.count} reference doses saved. Check them with your clinic.`:'The template is already saved.'};}:undefined);
}
function syncVaccineFields(){const form=overlay.querySelector('form'),kind=form?.querySelector('[name="dateKind"]'),time=form?.querySelector('[name="time"]');if(time)time.disabled=kind.value!=='clinic';}
function vaccineForm(id){
 if(!data.baby.name){babyProfileForm();return;}const old=data.babyVaccines.find(r=>r.id===id);if(id&&(!old||old.removed)){toast('Restore this vaccine record before editing.');return;}
 const recordId=id||backend.newVaccineId(),revision=old?.revision??null,min=old?.dueDate&&old.dueDate<data.baby.birthDate?old.dueDate:data.baby.birthDate;
 sheet(old?'Edit vaccine record':'New vaccine record',field('Vaccine name','title','text',old?.title||'','required maxlength="160"')+field('Dose','dose','text',old?.dose||'','required maxlength="80" placeholder="e.g. Dose 1 or Booster"')+`<label class="ols-field">Date type<select name="dateKind"><option value="estimated" ${old?.dateKind!=='clinic'?'selected':''}>Estimated date</option><option value="clinic" ${old?.dateKind==='clinic'?'selected':''}>Clinic appointment</option></select></label>`+field('Planned date','dueDate','date',old?.dueDate||dayKey(),`required min="${min}" max="2100-12-31"`)+field('Time (clinic appointment only)','time','time',old?.time||'')+field('Clinic / place (optional)','place','text',old?.place||'','maxlength="240"')+(old?.given?field('Actual vaccination date','givenDate','date',old.givenDate,`required min="${data.baby.birthDate}" max="${dayKey()}"`):'')+`<label class="ols-field">A little note (optional)<textarea name="note" rows="3" maxlength="2000">${esc(old?.note||'')}</textarea></label><p class="quiet">Confirm dates with your clinic. A saved date stays as entered when the baby profile changes.</p>`,async f=>backend.saveVaccine(recordId,Object.fromEntries(f),revision));
 syncVaccineFields();overlay.querySelector('[name="dateKind"]')?.addEventListener('change',syncVaccineFields);sheetBaseline=formFingerprint(overlay.querySelector('form'));
}
function vaccineDetail(id){
 const r=data.babyVaccines.find(r=>r.id===id);if(!r)return;
 sheet('Vaccine record',`<h3>${esc(vaccineTitle(r))}</h3>${meta(dateText(r.dueDate),vaccineDateLabel(r),r.time)}${r.place?`<p class="list-note">${esc(r.place)}</p>`:''}${r.given?`<p class="vaccine-status">${icon('check')} Given ${esc(dateText(r.givenDate))}</p>${meta(`Recorded by ${r.givenName||profileName(r.givenBy)}`)}`:vaccineGroup(r,data.baby)==='review'?'<p class="ols-note">Needs review. Check the clinic book before recording this dose as given.</p>':''}${r.note?`<div class="note-body">${esc(r.note)}</div>`:''}${meta(`Updated by ${profileName(r.updatedBy||r.createdBy)}`,timeText(r.updatedAt))}${r.removed?'<p class="quiet">This record is in Removed vaccines. Restore keeps its previous Given status.</p>':`<div class="ols-actions"><button class="ols-primary" data-edit-vaccine="${esc(id)}">Edit vaccine record</button></div>${r.given?`<button class="ols-text-btn" data-vaccine-reopen="${esc(id)}" data-revision="${r.revision}">Reopen vaccine</button>`:`<button class="ols-primary" data-vaccine-given="${esc(id)}">Record as given</button>`}`}<button class="ols-text-btn" data-vaccine-remove="${esc(id)}" data-value="${!r.removed}" data-revision="${r.revision}">${r.removed?'Restore vaccine':'Remove vaccine'}</button><p class="quiet">Confirm dates with your clinic.</p>`);
}
function vaccineGivenForm(id){
 const r=data.babyVaccines.find(r=>r.id===id);if(!r||r.removed||r.given){toast('Open the latest vaccine record first.');return;}
 sheet('Record a given dose',`<h3>${esc(vaccineTitle(r))}</h3><p class="ols-note">Use the actual date in the clinic book.</p>`+field('Actual vaccination date','givenDate','date','',`required min="${data.baby.birthDate}" max="${dayKey()}"`),async f=>{const result=await backend.setVaccineState(id,'given',true,myName(),r.revision,String(f.get('givenDate')));return {toastText:result.changed?'Vaccination recorded.':'Already up to date.',undo:result.changed?{kind:'vaccine',id,field:'given',revision:result.revision}:null};});
}
function confirmVaccineAction(id,field,revision){sheet(field==='removed'?'Set this vaccine aside?':'Reopen this vaccine?',`<p class="ols-note">${field==='removed'?'It will leave upcoming views. The full record stays in Removed vaccines for either of you to restore.':'This clears the Given status. The planned date and note stay saved.'}</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-vaccine="${esc(id)}" data-field="${field}" data-revision="${revision}">${field==='removed'?'Remove vaccine':'Reopen vaccine'}</button></div>`);}
async function changeVaccine(id,field,value,revision){
 if(busy||sheetBusy||phase!=='ready')return;if(authRefreshing){toast('We’re checking your sign-in. Try again in a moment.');return;}
 const gen=generation,owner=overlay.hidden?null:activeSheetId,buttons=[...overlay.querySelectorAll('button')];busy=true;if(owner!==null)sheetBusy=true;buttons.forEach(b=>b.disabled=true);appUpdater?.refresh();
 try{const result=await backend.setVaccineState(id,field,value,myName(),revision);if(gen!==generation)return;if(owner!==null&&activeSheetId===owner){sheetBusy=false;closeSheet(owner);}if(overlay.hidden)toast(result.changed?(field==='given'?'Vaccine reopened.':value?'Vaccine set aside.':'Vaccine restored.'):'Already up to date.',field==='removed'&&value&&result.changed?{kind:'vaccine',id,field,revision:result.revision}:null);}
 catch(e){if(gen===generation){if(owner!==null&&activeSheetId===owner){const err=overlay.querySelector('#sheet-error');err.textContent=friendlyError(e);err.hidden=false;}else if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(owner===activeSheetId)sheetBusy=false;buttons.forEach(b=>b.disabled=false);appUpdater?.refresh();}}
}
function growthValues(r){return GROWTH_METRICS.filter(m=>r[m.key]!=null).map(m=>`${m.label} ${growthNumber(r[m.key])} ${m.unit}`);}
function growthRow(r){const age=babyAge(data.baby.birthDate,r.date);return `<button class="ols-menu growth-row" data-growth="${esc(r.id)}"><span class="ols-icon-tile">${icon('sprout')}</span><div class="ols-row-content"><b>${esc(dateText(r.date))}</b>${meta(...growthValues(r))}${meta(age?`${age.months}m ${age.days}d old`:'',r.removed?'Removed':`Added by ${profileName(r.createdBy)}`)}${r.note?`<p class="baby-preview">${esc(r.note.slice(0,100))}</p>`:''}</div>${icon('right')}</button>`;}
function growthChart(){
 const metric=growthMetric(growthMetricKey),chart=growthChartData(data.babyGrowth,metric.key);
 if(!chart)return `<div class="growth-chart-empty"><span class="ols-icon-tile">${icon('sprout')}</span><h3>No ${esc(metric.label.toLowerCase())} readings yet</h3><p class="ols-note">Add a measurement to begin this little picture.</p></div>`;
 const shortDate=date=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z')),coord=n=>Number(n.toFixed(2));
 const ticks=[chart.high,(chart.high+chart.low)/2,chart.low],summary=`${metric.label}: ${chart.points.length} ${chart.points.length===1?'reading':'readings'}, ${dateText(chart.firstDate)} to ${dateText(chart.lastDate)}. Recorded values ${growthNumber(chart.min)} to ${growthNumber(chart.max)} ${metric.unit}.`;
 return `<svg class="growth-chart" viewBox="0 0 320 192" role="img" aria-labelledby="growth-chart-title" aria-describedby="growth-chart-description"><title id="growth-chart-title">${esc(metric.label)} over time</title><desc id="growth-chart-description">${esc(summary)} Exact readings are in Measurement history below. Scale follows the recorded values.</desc>${ticks.map((v,i)=>`<line class="growth-grid" x1="48" x2="296" y1="${24+i*66}" y2="${24+i*66}"/><text class="growth-axis" x="42" y="${28+i*66}" text-anchor="end">${esc(growthNumber(v))}</text>`).join('')}<text class="growth-axis" x="48" y="12">${metric.unit}</text>${chart.points.length>1?`<polyline class="growth-line" points="${chart.points.map(p=>`${coord(p.x)},${coord(p.y)}`).join(' ')}"/>`:''}${chart.points.map(p=>`<circle class="growth-point" cx="${coord(p.x)}" cy="${coord(p.y)}" r="4"><title>${esc(dateText(p.date))}: ${esc(growthNumber(p.value))} ${metric.unit}</title></circle>`).join('')}${chart.firstDate===chart.lastDate?`<text class="growth-axis" x="172" y="181" text-anchor="middle">${esc(shortDate(chart.firstDate))}</text>`:`<text class="growth-axis" x="48" y="181">${esc(shortDate(chart.firstDate))}</text><text class="growth-axis" x="296" y="181" text-anchor="end">${esc(shortDate(chart.lastDate))}</text>`}</svg><p class="quiet growth-chart-caption">${chart.points.length} ${chart.points.length===1?'reading':'readings'} · ${esc(dateText(chart.firstDate))}${chart.firstDate!==chart.lastDate?' – '+esc(dateText(chart.lastDate)):''}<br>Scale follows recorded values.</p>`;
}
function growthPage(){
 const list=sortedGrowth(data.babyGrowth).filter(r=>growthMatch(r,growthQuery)),active=list.filter(r=>!r.removed),removed=list.filter(r=>r.removed),groups=growthGroups(active);
 return `<section class="growth-latest" aria-label="Latest measurements">${GROWTH_METRICS.map(m=>{const r=latestGrowth(data.babyGrowth,m.key);return `<div class="ols-panel growth-stat"><span class="ols-meta">${esc(m.label)}</span><strong>${r?esc(growthNumber(r[m.key])):'—'} ${r?`<small>${m.unit}</small>`:''}</strong><span class="quiet">${r?esc(dateText(r.date)):'No reading yet'}</span></div>`;}).join('')}</section><section class="ols-panel growth-chart-card"><div class="ols-section-title"><h2>Growth chart</h2>${icon('sprout')}</div><div class="ols-pills growth-metrics" aria-label="Choose a growth chart">${GROWTH_METRICS.map(m=>`<button data-growth-metric="${m.key}" class="${growthMetricKey===m.key?'active':''}" aria-pressed="${growthMetricKey===m.key}">${m.key==='headCm'?'Head':m.label}</button>`).join('')}</div>${growthChart()}<p class="quiet">All saved readings. History search below doesn’t filter the chart.</p></section><div class="ols-section-title"><h2>Measurement history</h2></div><label class="ols-search list-search">${icon('search')}<input id="growth-search" type="search" placeholder="Search measurements" aria-label="Search measurements" maxlength="160" autocomplete="off" value="${esc(growthQuery)}"></label>${groups.map(([month,records],i)=>{const key='growth:'+month;return `<details class="ols-panel ols-group" data-group="${key}" ${(closingGroups.has(key)?closingGroups.get(key):i<2)?'open':''}><summary><h3>${esc(monthInfo(month+'-01').label)}</h3><span>${records.length} ${icon('down')}</span></summary>${records.map(growthRow).join('')}</details>`;}).join('')||`<section class="ols-panel empty-card"><h3>${growthQuery.trim()?'No matching measurements':'A little record of growing'}</h3><p class="ols-note">${growthQuery.trim()?'Try a note, date or measurement.':'Add a weight, height or head circumference. One reading is enough to begin.'}</p>${growthQuery.trim()?'<button class="ols-text-btn" data-action="clear-growth-search">Clear search</button>':''}</section>`}${removed.length?`<details class="ols-panel ols-group" data-group="growth-removed" ${closingGroups.get('growth-removed')?'open':''}><summary><h3>Removed measurements</h3><span>${removed.length} ${icon('down')}</span></summary>${removed.map(growthRow).join('')}</details>`:''}<p class="footer-note">Our recorded measurements.<br>No growth assessment or reference curves.</p>`;
}
function growthForm(id){
 if(!data.baby.name){babyProfileForm();return;}const old=data.babyGrowth.find(r=>r.id===id);if(id&&(!old||old.removed)){toast('Open the latest measurement before editing.');return;}
 const recordId=id||backend.newGrowthId(),revision=old?.revision??null,min=validDate(data.baby.birthDate)?data.baby.birthDate:'1900-01-01';
 sheet(old?'Edit measurement':'New measurement',field('Measurement date','date','date',old?.date||dayKey(),`required min="${min}" max="${dayKey()}"`)+`<p class="ols-note">Add at least one measurement. Leave anything you didn’t measure blank.</p><div class="growth-fields">${GROWTH_METRICS.map(m=>field(`${m.label} (${m.unit})`,m.key,'number',old?.[m.key]??'',`min="${m.step}" max="${m.max}" step="${m.step}" inputmode="decimal"`)).join('')}</div><label class="ols-field">A little note (optional)<textarea name="note" rows="3" maxlength="2000">${esc(old?.note||'')}</textarea></label>`,async f=>backend.saveGrowth(recordId,validateGrowth(Object.fromEntries(f),data.baby),revision));
}
function growthDetail(id){const r=data.babyGrowth.find(r=>r.id===id);if(!r)return;const age=babyAge(data.baby.birthDate,r.date);sheet('Growth record',`<h3>${esc(dateText(r.date))}</h3>${meta(age?`${age.months} months · ${age.days} days old`:'',r.removed?'Removed':'')}<dl class="growth-readings">${GROWTH_METRICS.map(m=>`<div><dt>${esc(m.label)}</dt><dd>${r[m.key]==null?'Not measured':`${esc(growthNumber(r[m.key]))} ${m.unit}`}</dd></div>`).join('')}</dl>${r.note?`<div class="note-body">${esc(r.note)}</div>`:''}${meta(`Added by ${profileName(r.createdBy)}`,`Updated by ${profileName(r.updatedBy||r.createdBy)}`,timeText(r.updatedAt))}${r.removed?'<p class="quiet">This record is set aside. Restore includes its readings in the chart again.</p>':'<div class="ols-actions"><button class="ols-primary" data-edit-growth="'+esc(id)+'">Edit measurement</button></div>'}<button class="ols-text-btn" data-growth-remove="${esc(id)}" data-value="${!r.removed}" data-revision="${r.revision}">${r.removed?'Restore measurement':'Remove measurement'}</button>`);}
function confirmGrowthRemoval(id,revision){sheet('Set this measurement aside?',`<p class="ols-note">It will leave the chart and latest readings. Its values stay in Removed measurements so either of you can restore them.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-growth="${esc(id)}" data-revision="${revision}">Remove measurement</button></div>`);}
async function removeGrowth(id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;if(authRefreshing){toast('We’re checking your sign-in. Try again in a moment.');return;}
 const gen=generation,owner=overlay.hidden?null:activeSheetId,buttons=[...overlay.querySelectorAll('button')];busy=true;if(owner!==null)sheetBusy=true;buttons.forEach(b=>b.disabled=true);appUpdater?.refresh();
 try{const result=await backend.setGrowthRemoved(id,removed,myName(),revision);if(gen!==generation)return;if(owner!==null&&activeSheetId===owner){sheetBusy=false;closeSheet(owner);}if(overlay.hidden)toast(result.changed?(removed?'Measurement set aside.':'Measurement restored.'):'Already up to date.',removed&&result.changed?{kind:'growth',id,revision:result.revision}:null);}
 catch(e){if(gen===generation){if(owner!==null&&activeSheetId===owner){const err=overlay.querySelector('#sheet-error');err.textContent=friendlyError(e);err.hidden=false;}else if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(owner===activeSheetId)sheetBusy=false;buttons.forEach(b=>b.disabled=false);appUpdater?.refresh();}}
}
function babyPage(){
 const age=babyAge(data.baby.birthDate),active=activeBabySleep(data.baby,data.babyLogs);
 if(!age)return heading('Baby','',true)+`<section class="ols-panel empty-card">${icon('baby')}<h2>Add a baby profile</h2><p class="ols-note">Add a name and birthday. Then share feeds, diaper changes and sleep with each other.</p><button class="ols-primary" data-action="baby-profile">Add baby profile</button></section>`;
 if(babyTab==='appointments')return babyHeader(age)+appointmentsPage();
 if(babyTab==='documents')return babyHeader(age)+documentsPage();
 if(babyTab==='albums')return babyHeader(age)+babyAlbumsPage();
 if(babyTab==='milestones')return babyHeader(age)+milestonesPage();
 if(babyTab==='vaccines')return babyHeader(age)+vaccinesPage();
 if(babyTab==='growth')return babyHeader(age)+growthPage();
 return babyHeader(age)+(babyTab==='history'?babyHistory():babyDaily(active));
}
function babyDaily(active){
 const totals=babyTodayTotals(data.babyLogs),today=dayKey(),recent=sortedBabyLogs(data.babyLogs).filter(log=>!log.removed&&dayKey(new Date(log.startedAt))===today).slice(0,4);
 return `${babyQuick()}${active?`<section class="ols-panel baby-sleep"><div class="ols-icon-tile">${icon('moon')}</div><div><h3>Sleep in progress</h3><p data-baby-relative="sleep">${esc(babyRelative('sleep'))}</p>${meta(`Started ${timeText(active.startedAt)}`,`by ${profileName(active.createdBy)}`)}</div><button class="ols-primary" data-end-sleep="${esc(active.id)}">End sleep</button></section>`:''}
  <section class="ols-panel baby-totals" aria-label="Today’s totals"><div class="baby-totals-header"><h2>Today</h2><span class="ols-meta">${esc(dateText(today))}</span></div><dl class="baby-total-grid"><div><dt>Feeds</dt><dd>${totals.feeds}</dd></div><div><dt>Diapers</dt><dd>${totals.diapers}</dd></div><div><dt>Sleep</dt><dd>${esc(durationText(totals.sleepMs))}</dd></div></dl><div class="baby-totals-milk"><span>Bottle <b>${esc(totals.bottleMl)} ml</b></span><span>Pumped <b>${esc(totals.pumpedMl)} ml</b></span></div></section>
  <div class="ols-section-title baby-activity-title"><h2>Recent activity</h2><button class="ols-text-btn" data-baby-tab="history">See all</button></div><div class="ols-panel baby-activity">${recent.length?recent.map(babyRow).join(''):'<p class="ols-note">No logs today.</p>'}</div><p class="footer-note">A shared journal, not medical advice. Times follow Malaysia time.</p>`;
}
function babyHistory(){
 const list=sortedBabyLogs(data.babyLogs).filter(l=>(babyFilter==='all'||l.kind===babyFilter)&&babyLogMatch(l,babyQuery)),groups=babyLogGroups(list.filter(l=>!l.removed)),removed=list.filter(l=>l.removed);
 return `<div class="ols-section-title"><h2>History</h2><button class="ols-text-btn" data-action="past-sleep">+ Past sleep</button></div><label class="ols-search list-search">${icon('search')}<input id="baby-search" type="search" placeholder="Search baby logs" aria-label="Search baby logs" maxlength="160" value="${esc(babyQuery)}" autocomplete="off"></label><div class="ols-pills baby-pills" aria-label="Filter baby logs">${[['all','All'],['feed','Feed'],['diaper','Diaper'],['sleep','Sleep'],['pump','Pump']].map(([k,n])=>`<button data-baby-filter="${k}" class="${babyFilter===k?'active':''}" aria-pressed="${babyFilter===k}">${n}</button>`).join('')}</div>${groups.map(([date,logs],i)=>{const key='baby:'+date;return `<details class="ols-panel ols-group" data-group="${key}" ${(closingGroups.has(key)?closingGroups.get(key):i<2)?'open':''}><summary><h3>${date===dayKey()?'Today':esc(dateText(date))}</h3><span>${logs.length} ${icon('down')}</span></summary>${logs.map(babyRow).join('')}</details>`;}).join('')||'<section class="ols-panel empty-card"><h3>No logs in this view</h3></section>'}${removed.length?`<details class="ols-panel ols-group" data-group="baby-removed" ${closingGroups.get('baby-removed')?'open':''}><summary><h3>Removed logs</h3><span>${removed.length} ${icon('down')}</span></summary>${removed.map(babyRow).join('')}</details>`:''}<p class="footer-note">Times follow Malaysia time.</p>`;
}
function babyProfileForm(){const old=data.baby,revision=old.revision??null;sheet(old.name?'Edit baby profile':'New baby profile',field('Baby’s name','name','text',old.name||'','required maxlength="60" autocomplete="off"')+field('Birth date','birthDate','date',old.birthDate||'','required min="1900-01-01" max="'+dayKey()+'"')+field('Due date (optional, for leap guide)','dueDate','date',old.dueDate||'','min="1900-01-01" max="2100-12-31"')+'<p class="quiet">Due date changes only the leap reference. Shared with your partner. Age uses calendar months and days. Please leave ID numbers and bank details out.</p>',async f=>backend.saveBaby(validateBaby(Object.fromEntries(f)),revision));}
function babyQuick(kind){if(!data.baby.name){babyProfileForm();return;}const active=activeBabySleep(data.baby,data.babyLogs);if(kind==='sleep'&&active){babyLogDetail(active.id);return;}if(kind==='feed'){babyFeedChooser();return;}babyLogForm(kind,null,kind==='sleep'?'start':'new');}
function babyLogChooser(){if(!data.baby.name){babyProfileForm();return;}sheet('New baby log',`<div class="baby-choices">${[['feed','Feed','milk'],['diaper','Diaper','baby'],['sleep','Sleep','moon'],['pump','Pump','milk']].map(([k,n,i])=>`<button class="ols-menu" data-baby-quick="${k}">${icon(i)}<b>${n}</b>${icon('right')}</button>`).join('')}<button class="ols-menu" data-action="past-sleep">${icon('moon')}<b>Add a past sleep</b>${icon('right')}</button></div>`);}
function babyFeedChooser(){sheet('Log a feed',`<div class="baby-choices"><button class="ols-menu" data-action="baby-breast">${icon('heart')}<b>Breastfeeding timer</b>${icon('right')}</button><button class="ols-menu" data-action="baby-manual">${icon('milk')}<b>Enter breastfeed times</b>${icon('right')}</button><button class="ols-menu" data-action="baby-bottle">${icon('milk')}<b>Bottle or other feed</b>${icon('right')}</button></div>`);}
function babyTimer(){if(!user?.uid)return null;if(nursingAccount!==user.uid){nursingAccount=user.uid;nursingTimer=createBabyTimer(localStorage,user.uid);}return nursingTimer;}
function renderNursingTimer(){if(overlay.hidden)return;const panel=overlay.querySelector('[data-nursing-timer]');if(!panel)return;const timer=babyTimer();if(!timer)return;for(const side of ['left','right']){const button=panel.querySelector(`[data-baby-side="${side}"]`),clock=button.querySelector('output');button.setAttribute('aria-pressed',String(timer.value?.active===side));clock.textContent=babyTimerClock(timer.duration(side));}const status=panel.querySelector('[role="status"]');status.textContent=timer.value?.active?`${timer.value.active==='left'?'Left':'Right'} side running`:timer.value?'Paused':'Choose a side to start';panel.querySelector('[data-action="baby-timer-pause"]').disabled=!timer.value?.active;panel.querySelector('[data-action="baby-timer-reset"]').disabled=!timer.value;overlay.querySelector('[type="submit"]').disabled=timer.duration('left')+timer.duration('right')<1000;}
function babyNursingForm(){const timer=babyTimer();if(!timer||!data.baby.name)return;sheet('Breastfeeding timer',`<div class="baby-nursing" data-nursing-timer><div class="baby-nursing-pair">${[['left','Left'],['right','Right']].map(([side,label])=>`<button type="button" class="ols-secondary baby-timer-side" data-baby-side="${side}" aria-label="${label}" aria-pressed="false"><output>0:00</output><span>${label}</span></button>`).join('')}</div><p class="ols-meta baby-timer-status" role="status"></p><div class="baby-nursing-pair"><button type="button" class="ols-secondary" data-action="baby-timer-pause">Pause</button><button type="button" class="ols-text-btn" data-action="baby-timer-reset">Reset timer</button></div></div>`,async()=>{const draft=timer.pause();if(!draft||draft.left+draft.right<1000)throw safeError('Run the timer for at least one second before saving.');await backend.saveBabyLog(draft.id,validateBabyLog({kind:'feed',feedType:'breast',startedAt:draft.startedAt,leftMs:draft.left||null,rightMs:draft.right||null},data.baby),null);timer.clear();return {toastText:'Breastfeed saved.'};});const submit=overlay.querySelector('[type="submit"]');submit.textContent='Save feed';submit.disabled=true;renderNursingTimer();const interval=setInterval(renderNursingTimer,1000);sheetCleanup=()=>clearInterval(interval);}
function babyManualForm(){const start=malaysiaInput(),id=backend.newBabyLogId();sheet('Log breastfeeding',`<div class="ols-grid2">${field('Left (minutes)','left','number','','min="0" max="360" step="0.1" inputmode="decimal"')}${field('Right (minutes)','right','number','','min="0" max="360" step="0.1" inputmode="decimal"')}</div>${field('Started at','startedAt','datetime-local',start,`required min="${data.baby.birthDate}T00:00"`)}<label class="ols-field">Note (optional)<textarea name="note" maxlength="2000"></textarea></label>`,async form=>{const startedAt=parseBabyTime(form.get('startedAt')),minutes=value=>value?Math.round(Number(value)*60000):null;await backend.saveBabyLog(id,validateBabyLog({kind:'feed',feedType:'breast',startedAt,leftMs:minutes(form.get('left')),rightMs:minutes(form.get('right')),note:form.get('note')},data.baby),null);return {toastText:'Breastfeed saved.'};});}
function babyLogForm(kind,id=null,mode='new'){
 if(!data.baby.name){babyProfileForm();return;}const old=data.babyLogs.find(l=>l.id===id);if(id&&(!old||old.removed)){toast('Open the latest log before editing.');return;}
 const recordId=id||backend.newBabyLogId(),revision=old?.revision??null,start=old?.startedAt??Date.now(),ended=kind==='sleep'&&(mode==='past'||mode==='end'||old?.endedAt!=null),min=data.baby.birthDate+'T00:00';
 const select=(name,label,choices,value)=>`<label class="ols-field">${label}<select name="${name}" aria-label="${label}">${choices.map(([v,t])=>`<option value="${v}" ${v===value?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
 const title=mode==='end'?'End sleep':id?'Edit '+(kind==='feed'?'feed':kind==='diaper'?'diaper change':kind==='pump'?'pumping session':'sleep'):kind==='sleep'?(ended?'Add past sleep':'Start sleep'):kind==='pump'?'Log pumping session':kind==='feed'?'Log a feed':'Log a diaper change';
 const amount=field(kind==='pump'?'Amount (ml)':'Amount in ml (optional)','amountMl','number',old?.amountMl??'','min="0.1" max="9999" step="0.1" inputmode="decimal" '+(kind==='pump'?'required':''));
 const side=select('pumpSide','Pumping side (optional)',[...PUMP_SIDES,['','Not set']],old?.pumpSide||'');
 const detail=kind==='feed'?select('feedType','Feeding type',FEED_TYPES,old?.feedType||'expressed')+`<div id="baby-amount">${amount}</div><div id="baby-sides" class="ols-grid2">${field('Left (minutes)','leftMinutes','number',old?.leftMs?old.leftMs/60000:'','min="0" max="360" step="0.1" inputmode="decimal"')}${field('Right (minutes)','rightMinutes','number',old?.rightMs?old.rightMs/60000:'','min="0" max="360" step="0.1" inputmode="decimal"')}</div>`:kind==='diaper'?select('diaperType','Diaper type',DIAPER_TYPES,old?.diaperType||'wet'):kind==='pump'?side+amount:'';
 sheet(title,field(kind==='sleep'?'Started at':'Date and time','startedAt','datetime-local',malaysiaInput(start),`required min="${min}"`)+(ended?field('Ended at','endedAt','datetime-local',malaysiaInput(old?.endedAt??Date.now()),`required min="${min}"`):'')+detail+`<label class="ols-field">A little note (optional)<textarea name="note" rows="3" maxlength="2000">${esc(old?.note||'')}</textarea></label><p class="quiet">Times follow Malaysia time.${kind==='sleep'&&!ended?' This sleep stays running until either of you ends it.':''}</p>`,async f=>{
  const input={...Object.fromEntries(f),kind,startedAt:parseBabyTime(f.get('startedAt')),endedAt:ended?parseBabyTime(f.get('endedAt')):null};
  if(kind==='feed'){input.leftMs=input.leftMinutes?Math.round(Number(input.leftMinutes)*60000):null;input.rightMs=input.rightMinutes?Math.round(Number(input.rightMinutes)*60000):null;}
  await backend.saveBabyLog(recordId,validateBabyLog(input,data.baby),revision);
 });
 if(kind==='feed'){const feeding=overlay.querySelector('[name="feedType"]'),amountBox=overlay.querySelector('#baby-amount'),sides=overlay.querySelector('#baby-sides');const change=()=>{const breast=feeding.value==='breast',measured=canMeasureFeed(feeding.value);amountBox.hidden=!measured;amountBox.querySelector('input').disabled=!measured;sides.hidden=!breast;for(const input of sides.querySelectorAll('input'))input.disabled=!breast;};feeding.addEventListener('change',change);change();}
 if(kind==='sleep'&&mode==='start')overlay.querySelector('[type="submit"]').textContent='Start sleep';
 if(mode==='end')overlay.querySelector('[type="submit"]').textContent='End sleep';
}
function babyLogDetail(id){const l=data.babyLogs.find(l=>l.id===id);if(!l)return;const sides=babySideText(l);sheet(babyLogTitle(l),`${meta(l.removed?'Removed':'Logged',timeText(l.startedAt),`by ${profileName(l.createdBy)}`)}${l.amountMl!=null?`<p class="baby-amount">${esc(l.amountMl)} ml</p>`:''}${sides?`<p class="ols-note">${esc(sides)}</p>`:''}${l.kind==='sleep'?`<p class="ols-note">${l.endedAt===null?'Started '+esc(timeText(l.startedAt))+(l.removed?' · Unfinished, set aside':' · Still running'):esc(timeText(l.startedAt))+' → '+esc(timeText(l.endedAt))+' · '+esc(durationText(l.endedAt-l.startedAt))}</p>`:''}${l.note?`<div class="note-body">${esc(l.note)}</div>`:''}${meta(`Updated by ${profileName(l.updatedBy||l.createdBy)}`,timeText(l.updatedAt))}${l.removed?'<p class="quiet">Restore brings back this log.</p>':`<div class="ols-actions"><button class="ols-secondary" data-edit-baby-log="${esc(id)}">Edit log</button>${l.kind==='sleep'&&l.endedAt===null?`<button class="ols-primary" data-end-sleep="${esc(id)}">End sleep</button>`:''}</div>`}<button class="ols-text-btn" data-baby-remove="${esc(id)}" data-value="${!l.removed}" data-revision="${l.revision}">${l.removed?'Restore log':'Remove log'}</button>`);}
function confirmBabyRemoval(id,revision){sheet('Set this log aside?',`<p class="ols-note">The record stays in Removed logs, where you can restore it.${data.baby.activeSleepId===id?' This also clears the running sleep timer.':''}</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-baby="${esc(id)}" data-revision="${revision}">Remove log</button></div>`);}
async function removeBabyLog(id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;if(authRefreshing){toast('We’re checking your sign-in. Try again in a moment.');return;}
 const gen=generation,owner=overlay.hidden?null:activeSheetId;busy=true;if(owner!==null)sheetBusy=true;appUpdater?.refresh();
 const buttons=[...overlay.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
 try{const result=await backend.setBabyLogRemoved(id,removed,myName(),revision);if(gen!==generation)return;if(owner!==null&&activeSheetId===owner){sheetBusy=false;closeSheet(owner);}if(overlay.hidden)toast(result.changed?(removed?'Log set aside.':'Log restored.'):'Already up to date.',removed&&result.changed?{kind:'baby',id,revision:result.revision}:null);}
 catch(e){if(gen===generation){if(owner!==null&&activeSheetId===owner){const err=overlay.querySelector('#sheet-error');err.textContent=friendlyError(e);err.hidden=false;}else if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(owner===activeSheetId)sheetBusy=false;buttons.forEach(b=>b.disabled=false);appUpdater?.refresh();}}
}
const shortcutList=[['Tasks','tasks'],['Bills','receipt'],['Expenses','wallet'],['Restock','basket'],['Calendar','calendar'],['Wishlist','heart'],['Savings','savings'],['Notes','note'],['Recipes','recipe'],['Memories','images'],['Baby','baby'],['Chat','chat']];
function startChat(){
 if(chatView||!backend.watchChat)return;
 chatView=createChatView({backend,media,onHydrate:()=>media.hydrate(root),onAttach:chatPhotoForm,onPhoto:chatPhotoViewer,context:()=>({uid:user?.uid,partnerName:partnerName(),avatar:avatar(partnerName(),true),resetting:resetState.active,active:phase==='ready'&&page==='Chat'&&overlay.hidden&&!authRefreshing&&!resetState.active}),
 onState:()=>appUpdater?.refresh(),onPreview:()=>{const card=main.querySelector('#home-chat');if(card)card.outerHTML=homeChat();refreshChatBadge();},onBack:goBack,onSearch:()=>ensureNavigation()?.visit(()=>chatView.openSearch()),onPins:()=>ensureNavigation()?.visit(()=>chatView.openPins()),onJump:change=>ensureNavigation()?.visit(change),onDiscard:id=>sheet('Clear unsent message?',`<p class="ols-note">Clear this draft from this phone? Any message already saved stays in our chat.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-chat-discard="${esc(id)}">Clear draft</button></div>`),onDetail:chatDetail});
}
function refreshChatBadge(){
 const button=nav.querySelector('[data-page="Chat"]');
 if(!button)return;
 const unread=chatView?.hasUnread?.()===true;
 const badge=button.querySelector('.journal-unread');
 if(badge)badge.hidden=!unread;
 button.setAttribute('aria-label',unread?'Chat, unread messages':'Chat');
}
function homeChat(){const last=chatView?.latest;return `<button class="ols-panel home-chat" id="home-chat" data-page="Chat"><span class="ols-icon-tile">${icon('chat')}</span><span><b>Chat with my partner</b><span class="ols-meta">${last?esc((last.senderId===user?.uid?'You: ':'')+chatPreview(last).slice(0,100)):'A little hello, just for us.'}</span></span>${icon('right')}</button>`;}
function chatDetail(message){
 if(!message)return;const r=message;
 sheet(r.photo?'Photo message':'Message',`${r.photo?'<p class="quiet">A photo shared in our chat.</p>':''}<div class="note-body">${esc(r.text)}</div>${meta(profileName(r.senderId),timeText(r.createdAt),r.editedAt?'Edited':'',chatIsRead(r)?'Read':'Sent')}<div class="ols-actions"><button class="ols-primary" type="button" data-chat-reply>Reply</button>${r.senderId===user?.uid?`<button class="ols-secondary" data-chat-edit="${esc(r.id)}">${r.photo?'Edit caption':'Edit message'}</button>`:''}<button class="ols-secondary" data-chat-pin="${esc(r.id)}" data-value="${!r.pinned}" data-revision="${r.pinRevision}">${r.pinned?'Unpin message':'Pin message'}</button></div>`);
 overlay.querySelector('[data-chat-reply]')?.addEventListener('click',()=>{
  if(sheetBusy||navigation?.isLocked())return;
  closeSheet();chatView?.replyTo(r.id,false);
 });
}
function editChatForm(id){const r=chatView?.find(id);if(!r||r.senderId!==user?.uid){toast('You can edit only your own messages.');return;}sheet(r.photo?'Edit photo caption':'Edit our message',`<label class="ols-field">${r.photo?'Caption (optional)':'Message'}<textarea name="text" rows="5" maxlength="4000" ${r.photo?'':'required'}>${esc(r.text)}</textarea></label><p class="quiet">The message will show Edited. Its read tick updates when your partner sees the new ${r.photo?'caption':'text'}.</p>`,f=>backend.editChat(id,chatContent(f.get('text'),r.photo).text,r.revision));}
function chatPhotoForm(file){
 if(phase!=='ready'||!chatView||!file||!overlay.hidden||page!=='Chat')return;let editor;const view=chatView;
 const reply=view.replyDraft,replyLabel=reply?.senderId===user?.uid?'yourself':reply?profileName(reply.senderId):'';
 sheet('Send photo',`${reply?`<div class="chat-photo-reply"><strong>Replying to ${esc(replyLabel)}</strong><span>${esc(reply.photo?(reply.text?'Photo · '+reply.text:'Photo'):reply.text)}</span></div>`:''}<div id="chat-photo-editor"></div><label class="ols-field">Caption (optional)<textarea name="caption" rows="3" maxlength="4000" placeholder="A little something about this photo…"></textarea></label><p class="quiet">Preview first, then Send. Your original photo stays in Photos.</p>`,async f=>{
  const gen=generation,blob=await editor.prepared();if(gen!==generation||view!==chatView)throw safeError('Your sign-in changed.');view.sendPhoto(blob,f.get('caption'));return {toastText:'Sending your photo…'};
 });const target=overlay.querySelector('#chat-photo-editor');if(!target)return;
 editor=mountPhotoEditor(target,null,'chat',media,file);sheetCleanup=()=>editor.dispose();overlay.querySelector('[type=submit]').textContent='Send';sheetBaseline=formFingerprint(overlay.querySelector('form'));
}
function chatPhotoViewer(message){
 if(!message?.photo)return;const origin=chatView?.capture().mode,back=origin==='search'?'Search':origin==='pins'?'Pinned messages':'Chat';openPhotoViewer(message.photo,message.text,back);
}
function openPhotoViewer(value,caption,back){
 let photo;try{photo=photoReference(value);}catch{}if(!photo||!overlay.hidden)return;
 sheet('Photo',`<button class="ols-text-btn photo-return" data-action="close">‹ Back to ${esc(back)}</button><div class="photo-stage" data-photo-stage tabindex="0" role="group" aria-label="Photo zoom area" aria-describedby="photo-zoom-hint"><img alt="${esc(caption||'Our photo')}" draggable="false" hidden></div><div class="photo-viewer-tools"><button class="ols-small-icon" data-zoom="out" aria-label="Zoom out">−</button><output data-zoom-level aria-label="Zoom level">100%</output><button class="ols-small-icon" data-zoom="in" aria-label="Zoom in">+</button><button class="ols-text-btn" data-zoom="reset">Reset</button></div><p class="quiet" id="photo-zoom-hint" data-viewer-status role="status"></p><button class="ols-secondary" data-viewer-retry hidden>Reload photo</button>${caption?`<p class="photo-viewer-caption">${esc(caption)}</p>`:''}`);
 const section=overlay.querySelector('.ols-sheet');if(!section)return;section.classList.add('photo-viewer');sheetGesture?.destroy();sheetGesture=null;
 const viewer=mountPhotoViewer(section,photo,media);sheetCleanup=()=>viewer.destroy();
}
async function pinChatMessage(id,value,revision){if(busy||sheetBusy||authRefreshing)return;const gen=generation,owner=activeSheetId;sheetBusy=true;appUpdater?.refresh();try{await backend.pinChat(id,value,revision);if(gen===generation&&owner===activeSheetId){sheetBusy=false;closeSheet(owner);toast(value?'Message pinned.':'Message unpinned.');}}catch(e){if(gen===generation&&owner===activeSheetId){const el=overlay.querySelector('#sheet-error');el.textContent=friendlyError(e);el.hidden=false;}}finally{if(gen===generation){sheetBusy=false;appUpdater?.refresh();}}}

function journalPreference(name){
 const uid=user?.uid;
 if(!uid)return null;
 try{return JSON.parse(localStorage.getItem(`sama-sama-demo:journal:${uid}:${name}`));}catch{return null;}
}
function saveJournalPreference(name,value){
 const uid=user?.uid;
 if(uid){try{localStorage.setItem(`sama-sama-demo:journal:${uid}:${name}`,JSON.stringify(value));}catch{}}
}
const moreDestinations=[
 ['Baby','baby'],['Planner','note'],['Restock','basket'],['Memories','images'],
 ['Recipes','recipe'],['Wishlist','heart'],['Settings','settings']
];
function moreLinks(){
 return moreDestinations.map(([name,glyph])=>
  `<button class="preview-more-link" type="button" data-page="${name}"><span class="ols-icon-tile">${icon(glyph)}</span><span>${name}</span></button>`).join('');
}
function toggleMoreMenu(){
 if(overlay.classList.contains('preview-more-overlay')){requestCloseSheet();return;}
 if(nav.hidden||!overlay.hidden||navigation?.isLocked())return;
 sheet('More',`<div class="preview-more-links">${moreLinks()}</div>`);
 if(overlay.hidden)return;
 overlay.classList.add('preview-more-overlay');
 overlay.querySelector('.ols-sheet')?.setAttribute('id','preview-more-menu');
 nav.querySelector('[data-action="nav-more"]')?.setAttribute('aria-expanded','true');
}
function openHomeSearch(){
 ensureNavigation()?.visit(()=>{
  homeSearchOpen=true;
  render();
  main.scrollTop=0;
  document.getElementById('home-search')?.focus();
 });
}
function home(){
 const today=dayKey(),todayItems=timeline('today'),upcoming=timeline('upcoming');
 const upcomingPreview=upcoming.slice(0,3);
 const upcomingDate=upcomingPreview.find(item=>item.kind==='event'||item.kind==='vaccine')?.date??today;
 const days=daysTogether(data.space.relationshipStart),week=weekStart(today);
 const due=journalToday(todayItems);
 const overdue=activeTasks().filter(t=>taskGroup(t,today)==='Overdue').length;
 const overdueBills=billsForMonth(data.bills,data.billRecords,today.slice(0,7)).filter(bill=>!bill.paid&&bill.dueDate<today).length;
 const trip=preferredRestockTrip(data.restockTrips,journalPreference('trip'));
 const tripItems=trip?restockItemsFor(data.restock,trip.id):[];
 const tripNeeded=tripItems.filter(item=>!item.bought).length;
 let shoppingStatus='Start a shopping list';
 if(trip){shoppingStatus='No items yet';if(tripNeeded)shoppingStatus=tripNeeded===1?'1 item left':`${tripNeeded} items left`;else if(tripItems.length)shoppingStatus='All items checked';}
 const appointment=nextSharedAppointment(data.events,data.babyVaccines,data.baby);
 const memory=sortedMemories(data.memories.filter(m=>!m.removed))[0];
 const day=new Date(today+'T12:00Z');
 const fullDate=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(day);
 const month=new Intl.DateTimeFormat('en-GB',{month:'short',timeZone:'UTC'}).format(day);
 const billStatus=overdueBills?overdueBills+' overdue '+(overdueBills===1?'bill':'bills')+' this month':'No overdue bills';
 const moneySpent=money(expenseSummary(expensesForMonth(data.expenses,today.slice(0,7))).total);
 const count=uid=>uid?activeTasks().filter(t=>t.done&&t.completedBy===uid&&millis(t.completedAt)&&dayKey(new Date(millis(t.completedAt)))>=week&&dayKey(new Date(millis(t.completedAt)))<=today).length:0;
 const row=(glyph,title,sub,attrs)=>`<button class="journal-link-row" ${attrs}>${icon(glyph)}<span><b>${esc(title)}</b>${meta(sub)}</span>${icon('right')}</button>`;
 const homeTimelineRow=item=>item.kind==='bill'?billRow(item.record,{showIcon:true}):timelineRow(item);
 const memoryMarkup=memory?`<button class="journal-memory" data-memory="${esc(memory.id)}" aria-label="Open memory ${esc(memory.caption||dateText(memory.date))}">
   ${photoMarkup(memory.photo,'','journal-memory-photo')}
   <span class="journal-memory-copy"><span class="journal-memory-label">A little memory</span><b>${esc(memory.caption||'Our memory')}</b><small>${esc(dateText(memory.date))}</small></span>
  </button>`:
  '<p class="journal-empty">No memories yet.</p>';
 const search=`<div class="journal-search" ${homeSearchOpen||query?'':'hidden'}><label class="ols-search">${icon('search')}<input id="home-search" type="search" placeholder="Search everything" aria-label="Search everything" maxlength="160" value="${esc(query)}" autocomplete="off"></label><button class="ols-text-btn" data-action="close-home-search">Close</button></div>`;
 return `<div class="journal-home">
  <header class="journal-mast">${appBrand()}<div class="journal-mast-actions">
   <button id="home-search-trigger" class="ols-small-icon" data-action="home-search" aria-label="Search everything">${icon('search')}</button>
   <button class="home-profile" data-page="Settings" aria-label="Profile and settings">${avatar(myName())}<span class="home-gear">${icon('settings')}</span></button>
   <span class="journal-partner">${avatar(partnerName(),true)}</span>
  </div></header>
  ${search}<div id="search-results" ${query?'':'hidden'}></div><div id="home-content" ${query?'hidden':''}>
   <div class="journal-greeting"><div><p class="journal-date">${esc(fullDate)}</p><h1>Hey, ${esc(shortName(myName()))}.</h1>
   <button class="ols-text-btn journal-days" data-action="profile">${days===null?'Set our start date':`${days.toLocaleString('en-MY')} days with ${esc(shortName(partnerName()))}`}</button></div>
   <button class="journal-date-stamp" data-home-date="${today}" aria-label="Open today’s calendar"><b>${Number(today.slice(-2))}</b><small>${esc(month)}</small></button></div>
   <section class="ols-panel journal-quick-expense" aria-label="Monthly spending"><div><h2>Spent this month</h2><p>${esc(moneySpent)}</p></div><button class="ols-primary" data-action="home-add-expense">${icon('plus')} Add expense</button></section>
   <section class="journal-today" aria-labelledby="journal-today"><div class="journal-section-title"><h2 id="journal-today">Today</h2><button class="ols-text-btn" data-timeline="today">View all ${icon('right')}</button></div>
    ${overdue?`<div class="journal-overdue-links"><button class="journal-overdue" data-action="show-overdue">${icon('tasks')} ${overdue} overdue ${overdue===1?'task':'tasks'} ${icon('right')}</button></div>`:''}
    <div class="journal-rows">${due.length?due.map(homeTimelineRow).join(''):'<p class="journal-empty">Nothing due today.</p>'}</div>
   </section>
   <div class="journal-status" role="group" aria-label="Bills and shopping">
    <button class="journal-status-tile journal-status-bills" data-page="Bills">${icon('receipt')}<b>Bills</b><small>${esc(billStatus)}</small></button>
    <button class="journal-status-tile journal-status-restock" ${trip?`data-restock-trip="${esc(trip.id)}"`:'data-page="Restock"'}>${icon('basket')}<b>Restock</b><small>${esc([trip?.title,shoppingStatus].filter(Boolean).join(' · '))}</small></button>
   </div>
   <section aria-labelledby="journal-upcoming"><div class="journal-section-title"><h2 id="journal-upcoming">Coming up</h2><button class="ols-text-btn" data-home-date="${upcomingDate}">Calendar ${icon('right')}</button></div>
    <div class="journal-rows">${upcomingPreview.length?upcomingPreview.map(homeTimelineRow).join(''):'<p class="journal-empty">No plans in the next two days.</p>'}</div>
    ${upcoming.length>3?`<button class="ols-text-btn" data-timeline="upcoming">+${upcoming.length-3} more ${icon('right')}</button>`:''}
   </section>
   <section aria-labelledby="journal-memories"><div class="journal-section-title"><h2 id="journal-memories">Memories</h2><button class="ols-text-btn" data-page="Memories">See all ${icon('right')}</button></div>
    ${memoryMarkup}
   </section>
   ${quickBaby()}${homeChat()}
   <section aria-labelledby="journal-week"><div class="journal-section-title"><h2 id="journal-week">At a glance</h2></div><div class="journal-rows">
    ${row('calendar','Next appt',appointment?`${appointment.title} · ${dateText(appointment.occurrenceDate)}`:'No appointment planned',appointment?`${appointment.kind==='vaccine'?'data-vaccine':'data-event'}="${esc(appointment.id)}" data-date="${esc(appointment.occurrenceDate)}"`:'data-page="Calendar"')}
   </div><p class="journal-empty">Completed this week · ${esc(shortName(myName()))} ${count(user.uid)} · ${esc(shortName(partnerName()))} ${count(partner()?.id)}</p></section>
  </div></div>`;
}
const cycleStarts=()=>data.space.payCycleStarts||{};
const selectedFinanceMonth=()=>financeMonth??currentFinanceMonth(financeMode,cycleStarts());
const financeMonthStep=(month,step)=>addDays(month+'-01',step<0?-1:32).slice(0,7);
const financeLatestMonth=(mode,current)=>mode==='cycle'?financeMonthStep(current,1):current;
const financeDetailPeriod=()=>financeDetailMonth?financePeriod('cycle',financeDetailMonth,cycleStarts()):null;
const dateInPeriod=(date,period)=>date>=period.start&&date<period.endExclusive;
function moneyListForView(records,month,period){
 return period?sortedExpenses(records.filter(entry=>dateInPeriod(entry.date,period))):moneyEntriesForMonth(records,month);
}
function defaultMoneyEntryDate(month,today){
 const period=financeDetailPeriod();
 if(period&&period.endExclusive<=today)return period.start<'1900-01-01'?'1900-01-01':period.start;
 return !period&&month<today.slice(0,7)?month+'-01':today;
}
function financePeriodLabel(period){
 const last=addDays(period.endExclusive,-1),start=dateText(period.start<'1900-01-01'?'1900-01-01':period.start);
 const end=dateText(last>'2100-12-31'?'2100-12-31':last);
 return `${start.slice(-4)===end.slice(-4)?start.slice(0,-5):start} – ${end}`;
}
function financeDetailPicker(period){
 const month=period.month,latest=financeLatestMonth('cycle',currentFinanceMonth('cycle',cycleStarts()));
 return `<div class="finance-detail-picker"><div class="cash-month-picker">
  <button id="finance-record-prev" type="button" class="ols-small-icon" data-finance-record-step="-1" aria-label="Previous pay cycle" ${month==='1900-01'?'disabled':''}>‹</button>
  <h2>${esc(monthInfo(month+'-01').label)} pay cycle</h2>
  <button id="finance-record-next" type="button" class="ols-small-icon" data-finance-record-step="1" aria-label="Next pay cycle" ${month>=latest||!financePeriod('cycle',financeMonthStep(month,1))?'disabled':''}>›</button>
  </div>
  <p class="finance-dates">${esc(financePeriodLabel(period))}</p><button class="ols-text-btn" data-action="finance-calendar-records">Calendar months</button></div>`;
}
function stepFinanceRecords(step){
 if(!financeDetailMonth)return;
 const next=financeMonthStep(financeDetailMonth,step),todayMonth=dayKey().slice(0,7);
 const latest=financeLatestMonth('cycle',currentFinanceMonth('cycle',cycleStarts()));
 if(!financePeriod('cycle',next,cycleStarts())||next>latest)return;
 financeDetailMonth=next;
 if(page==='Income')incomeMonth=next>todayMonth?todayMonth:next;
 else if(page==='Expenses')expenseMonth=next>todayMonth?todayMonth:next;
 render();
}
function cashMonthPicker(context,month){
 const cycle=context==='finance'&&financeMode==='cycle';
 const current=context==='finance'?currentFinanceMonth(financeMode,cycleStarts()):dayKey().slice(0,7);
 const latest=financeLatestMonth(cycle?'cycle':'calendar',current);
 const area=cycle?'pay cycle':context==='finance'?'cash flow month':'income month';
 const title=monthInfo(month+'-01').label;
 return `<div class="cash-month-picker">
  <button id="${context}-month-prev" type="button" class="ols-small-icon" data-cash-month="${context}" data-step="-1" aria-label="Previous ${area}" ${month==='1900-01'?'disabled':''}>‹</button>
  <h2>${esc(title)}</h2>
  <button id="${context}-month-next" type="button" class="ols-small-icon" data-cash-month="${context}" data-step="1" aria-label="Next ${area}" ${month>=latest||!financePeriod(cycle?'cycle':'calendar',financeMonthStep(month,1))?'disabled':''}>›</button>
 </div>`;
}
function currentCashMonthButton(context,cycle=false){
 return `<button class="ols-text-btn cash-current-month" id="${context}-current-month" data-cash-month="${context}" data-step="0">This ${cycle?'cycle':'month'}</button>`;
}
function changeCashMonth(context,step){
 const finance=context==='finance',mode=finance?financeMode:'calendar';
 const current=currentFinanceMonth(mode,cycleStarts()),selected=finance?selectedFinanceMonth():incomeMonth;
 const next=step===0?current:financeMonthStep(selected,step);
 const latest=financeLatestMonth(mode,current);
 if(!financePeriod(mode,next,cycleStarts())||next>latest)return;
 if(finance)financeMonth=next===current?null:next;
 else incomeMonth=next;
 render();
}
function changeFinanceMode(mode){
 if(!['cycle','calendar'].includes(mode)||mode===financeMode)return;
 if(financeMonth&&financeMonth>currentFinanceMonth(mode,cycleStarts()))financeMonth=null;
 financeMode=mode;render();
 main.querySelector(`[data-finance-mode="${mode}"]`)?.focus({preventScroll:true});
}
function adjustPayCycle(){
 const month=selectedFinanceMonth(),period=financePeriod('cycle',month,cycleStarts()),standard=financePeriod('cycle',month).start;
 const expected=cycleStarts()[month]??null;
 const earliest=addDays(financePeriod('cycle',financeMonthStep(month,-1),cycleStarts()).start,1);
 const latest=addDays(period.endExclusive,-1);
 sheet('Adjust start date',`<p class="list-note">${esc(monthInfo(month+'-01').label)} pay cycle</p>`+
  field('Start date','start','date',period.start,`required min="${earliest}" max="${latest}"`)+
  `<p class="ols-note">This also changes when the previous cycle ends. Both accounts use the same dates. Default start is ${esc(dateText(standard))}.</p>`,
  async form=>{
   const start=form.get('start'),gen=generation;
   await backend.savePayCycleStart(month,start===standard?null:start,expected);
   if(gen===generation)financeMonth=month===currentFinanceMonth('cycle',{...cycleStarts(),[month]:start})?null:month;
   return {toastText:'Pay cycle updated.'};
  });
}
function financePage(){
 if(financePaidOpen)return financePaidPage();
 const month=selectedFinanceMonth(),cycle=financeMode==='cycle',period=financePeriod(financeMode,month,cycleStarts());
 const current=month===currentFinanceMonth(financeMode,cycleStarts());
 const {inflow,expenses,paidBills,outflow,net}=cashFlowForPeriod(data.income,data.expenses,data.billRecords,period);
 const scale=Math.max(inflow,outflow,1);
 const bar=(label,amount,kind)=>`<div class="cash-flow-row">
  <div><dt>${label}</dt><dd>${esc(money(amount))}</dd></div>
  <span class="cash-flow-track" aria-hidden="true"><span class="cash-flow-fill ${kind}" style="width:${amount/scale*100}%"></span></span>
 </div>`;
 const tools=[['Income','download','Money received'],['Expenses','wallet','Recorded spending'],['Bills','receipt','Monthly bills'],['Savings','savings','Shared goals']];
 const modes=`<div class="finance-modes" role="group" aria-label="Finance period">${[['cycle','Pay cycle'],['calendar','Calendar month']].map(([key,label])=>`<button data-finance-mode="${key}" aria-pressed="${financeMode===key}">${label}</button>`).join('')}</div>`;
 const detail=(label,amount)=>`<div><dt>${label}</dt><dd>${esc(money(amount))}</dd></div>`;
 return heading('Finance')+modes+
  `<section class="ols-panel cash-flow" data-page-swipe="finance" aria-label="Cash flow">
   ${cashMonthPicker('finance',month)}
   <p class="finance-dates">${esc(financePeriodLabel(period))}</p>
   <div class="finance-period-actions">${!current?currentCashMonthButton('finance',cycle):''}${cycle&&validMonth(month)&&month!=='1900-01'?'<button class="ols-text-btn" data-action="adjust-pay-cycle">Adjust start date</button>':''}</div>
   <dl class="cash-flow-values">
    ${bar('Money in',inflow,'inflow')}
    ${bar('Money out',outflow,'outflow')}
    <div class="cash-flow-detail">${detail('Expenses',expenses)}<div class="cash-paid-detail"><dt><button type="button" class="ols-text-btn" data-action="finance-paid-bills" aria-label="Paid bills, ${esc(money(paidBills))}">Paid bills</button></dt><dd>${esc(money(paidBills))}${icon('right')}</dd></div></div>
    <div class="cash-flow-net"><dt>Net cash flow</dt><dd data-sign="${net<0?'negative':net>0?'positive':'zero'}">${net>0?'+':''}${esc(money(net))}</dd></div>
   </dl>
   ${data.billRecords.some(bill=>bill.paid&&!bill.paymentDate)?'<p class="ols-note finance-review-note">Paid bills with no payment date stay out of cash flow until you review them in Bills.</p>':''}
  </section>
  ${cycle&&current?financeBillsToPayCard(period,net):''}
  <div class="ols-panel">${tools.map(([name,glyph,copy])=>`<button class="ols-menu" data-page="${name}"><span class="ols-icon-tile">${icon(glyph)}</span><div><b>${name}</b><p class="ols-meta">${copy}</p></div>${icon('right')}</button>`).join('')}</div>`;
}
function financeBillsToPayCard(period,net){
 const {due,overdue,total}=unpaidBillsForCycle(data.bills,data.billRecords,period);
 const group=(label,items,key)=>items.length?`<details class="ols-group finance-due-group" data-group="${key}" ${closingGroups.get(key)!==false?'open':''}>
  <summary><h3>${label}</h3><span>${esc(money(billTotals(items).remaining))} ${icon('down')}</span></summary>
  <div class="journal-rows">${items.map(bill=>billRow(bill,{compact:true})).join('')}</div>
 </details>`:'';
 const estimate=net-total;
 return `<section class="ols-panel finance-bills-to-pay" aria-labelledby="finance-bills-to-pay">
  <div class="finance-due-heading"><h2 id="finance-bills-to-pay">Bills still to pay</h2><strong data-finance-unpaid-total>${esc(money(total))}</strong></div>
  <dl class="cash-flow-values"><div class="cash-flow-net"><dt>Estimated after bills</dt><dd data-sign="${estimate<0?'negative':estimate>0?'positive':'zero'}">${esc(money(estimate))}</dd></div></dl>
  <p class="ols-note">Net cash flow minus the unpaid bills shown here.</p>
  ${group('Overdue',overdue,'finance-due-overdue')}
  ${group('Due this cycle',due,'finance-due-upcoming')}
  ${!due.length&&!overdue.length?'<p class="ols-note">No unpaid bills due by the end of this cycle.</p>':''}
 </section>`;
}
function openFinancePaidBills(){
 ensureNavigation()?.visit(()=>{
  financePaidOpen=true;render();main.scrollTop=0;
  main.focus({preventScroll:true});
 });
}
function financePaidPage(){
 const period=financePeriod(financeMode,selectedFinanceMonth(),cycleStarts());
 const payments=paidBillsForPeriod(data.billRecords,period);
 const total=payments.reduce((sum,bill)=>sum+bill.amountSen,0);
 const dated=payment=>`Paid ${dateText(payment.paymentDate)}`;
 const rows=payments.map(payment=>`<button class="ols-menu finance-payment-row" data-finance-payment="${esc(payment.id)}"><div><b>${esc(payment.title||'Bill payment')}</b>${meta(dated(payment))}</div><b>${esc(money(payment.amountSen))}</b>${icon('right')}</button>`).join('');
 return backButton()+heading('Paid bills')+`<section class="ols-panel finance-paid-summary" aria-label="Payments for selected period">
  ${meta(financePeriodLabel(period),financeMode==='cycle'?'Pay cycle':'Calendar month')}
  <strong>${esc(money(total))}</strong>${meta(`${payments.length} ${payments.length===1?'payment':'payments'} by payment date`)}
  </section><section class="ols-panel" aria-label="Bill payments">${rows||'<p class="ols-note">No bill payments in this period.</p>'}</section>`;
}
function financePaymentDetail(id){
 const period=financePeriod(financeMode,selectedFinanceMonth(),cycleStarts());
 const payment=paidBillsForPeriod(data.billRecords,period).find(item=>item.id===id);
 if(!payment)return;
 sheet(payment.title||'Bill payment',`<p class="bill-detail-amount">${esc(money(payment.amountSen))}</p><dl class="finance-payment-dates">
  <div><dt>Paid on</dt><dd>${esc(dateText(payment.paymentDate))}</dd></div>
  ${validDate(payment.dueDate)?`<div><dt>Due on</dt><dd>${esc(dateText(payment.dueDate))}</dd></div>`:''}
  </dl>${payment.linkedExpenseId?'<p class="ols-note">Linked to an expense. This payment is counted once in cash flow.</p>':''}
  <div class="ols-actions"><button class="ols-secondary" data-action="close">Close</button></div>`);
}
function taskFilters(){
 const options=(items,selected)=>items.map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
 sheet('Task filters',`<label class="ols-field">Task view<select name="view">${options([['focus','Focus'],['all','All tasks']],taskView)}</select></label>
  <label class="ols-field">Repeat<select name="repeat">${options([['any','Any'],['none','Does not repeat'],['daily','Daily'],['weekly','Weekly'],['monthly','Monthly']],taskRepeat)}</select></label>
  <label class="journal-filter-check"><input type="checkbox" name="priority" ${priorityOnly?'checked':''}> Priority only</label>
  <label class="journal-filter-check"><input type="checkbox" name="done" ${taskIncludeDone?'checked':''}> Include done</label>`,form=>{
  taskView=form.get('view');taskRepeat=form.get('repeat');
  priorityOnly=form.has('priority');taskIncludeDone=form.has('done');render();
 });
 const submit=overlay.querySelector('[type="submit"]');if(submit)submit.textContent='Apply filters';
}
function taskPage(){
 const settings={query:taskQuery,priority:priorityOnly,assignee:filter,uid:user.uid,view:taskView,repeat:taskRepeat,includeDone:taskIncludeDone};
 const list=filterTasks(sortedTasks(),{...settings,view:'all'});
 const searching=!!taskQuery.trim();
 const optionsActive=priorityOnly||taskView==='all'||taskRepeat!=='any'||!taskIncludeDone;
 const filterActive=searching||optionsActive||filter!=='all';
 const groups=['Overdue','Today','Coming up','Scheduled','Anytime','Done'];
 const grouped=groups.map(group=>{
  const tasks=list.filter(t=>taskGroup(t)===group);
  if(!tasks.length)return '';
  if(group==='Done')tasks.sort((a,b)=>millis(b.completedAt)-millis(a.completedAt));
  const openByDefault=group!=='Done'&&(group!=='Scheduled'||taskView==='all');
  const open=(group==='Scheduled'&&searching)||(closingGroups.get(group)??openByDefault);
  return `<details class="ols-panel ols-group journal-list-group" data-group="${group}" ${open?'open':''}><summary><h3>${group}</h3><span>${tasks.length} ${icon('down')}</span></summary><div class="journal-rows">${tasks.map(taskRow).join('')}</div></details>`;
 }).join('');
 const removed=data.tasks.filter(t=>t.removed).sort((a,b)=>millis(b.removedAt)-millis(a.removedAt));
 const removedPanel=removed.length?`<details class="ols-panel ols-group journal-list-group" data-group="tasks:removed" ${closingGroups.get('tasks:removed')?'open':''}>
  <summary><h3>Removed</h3><span>${removed.length} ${icon('down')}</span></summary>
  <div class="journal-rows">${removed.map(t=>`<div class="ols-row removed-task-row"><div><b>${esc(t.title)}</b>${meta(assigneeName(t),t.dueDate?dateText(t.dueDate):'')}</div>
   <button type="button" class="ols-text-btn" data-task-restore="${esc(t.id)}" aria-label="Restore ${esc(t.title)}">Restore</button></div>`).join('')}</div>
 </details>`:'';
 return heading('Planner')+`<div class="journal-filter-bar" aria-label="Task filters">${[['all','Everyone'],['mine','Mine'],['partner','Partner']].map(([value,label])=>
  `<button id="task-assignee-${value}" data-filter="${value}" aria-pressed="${filter===value}">${label}</button>`).join('')}
  <div class="task-filter-actions"><button class="ols-small-icon" id="task-search-toggle" data-action="toggle-task-search" aria-label="Search tasks" aria-expanded="${taskSearchOpen}" aria-controls="task-search-field">${icon('search')}</button><button class="ols-text-btn" data-action="task-filters">Filters${optionsActive?' · On':''}</button></div></div>
  <label class="ols-search list-search task-search" id="task-search-field" ${taskSearchOpen?'':'hidden'}>${icon('search')}<input id="task-search" type="search" maxlength="160" placeholder="Search tasks" aria-label="Search tasks" value="${esc(taskQuery)}" autocomplete="off"></label><div class="planner-list">`
  +(filterActive?`<div class="journal-filter-summary">${meta(searching&&!taskSearchOpen?`“${taskQuery.trim()}”`:'',taskView==='all'?'All tasks':'',taskRepeat==='any'?'':taskRepeat,priorityOnly?'Priority only':'',!taskIncludeDone?'Open tasks only':'')}<button class="ols-text-btn" data-action="clear-task-search">Clear filters</button></div>`:'')
  +(searching?'<p class="quiet search-scope">Searching all saved tasks, including Scheduled.</p>':'')
  +(grouped||`<div class="journal-empty"><p>${!activeTasks().length?'No shared tasks yet.':searching?'No matching tasks.':'No tasks match this view.'}</p></div>`)+removedPanel+'</div>';
}
function cleanupRecord(kind,id){return data[({item:'restock',trip:'restockTrips',shortcut:'restockShortcuts',goal:'savingsGoals',entry:'savingsEntries',recipe:'recipes'})[kind]]?.find(x=>x.id===id);}
function permanentButton(kind,record){return record?.removed?`<button type="button" class="ols-text-btn danger-action" data-permanent="${esc(record.id)}" data-kind="${kind}">${record.purging?'Finish permanent deletion':'Delete permanently'}</button>`:'';}
function permanentConfirmation(kind,id){
 const record=cleanupRecord(kind,id);if(!record?.removed){toast('Open the latest record in Removed first.');return;}
 const title=record.title||(kind==='entry'?`${money(record.amountSen)} · ${dateText(record.date)}`:'This record'),revision=record.revision,gen=generation;
 const children=kind==='goal'?data.savingsEntries.filter(e=>e.goalId===id):kind==='trip'?data.restock.filter(i=>restockLocation(i)===id):[];
 const preview=children.map(c=>({id:c.id,revision:c.revision}));
 const scope=kind==='goal'?`This goal and ${children.length} savings ${children.length===1?'entry':'entries'}, including entries in Removed, will be deleted.`:kind==='trip'?`This trip and ${children.length} ${children.length===1?'item':'items'}, including Bought and Removed items, will be deleted.`:kind==='recipe'&&record.photo?'This recipe and its current photo will be deleted. A photo still used by a profile, another recipe, Memories or Chat will be kept.':'This record will be deleted from our shared space for both of us.';
 const summary=`<p class="cleanup-step">PERMANENT DELETION</p><h3>${esc(title)}</h3><p class="list-note">${esc(scope)}</p>${children.length?`<details class="cleanup-preview"><summary>Review ${children.length} included ${children.length===1?'record':'records'}</summary><ul>${children.map(c=>`<li>${esc(c.title||(money(c.amountSen)+' · '+dateText(c.date)))}${c.removed?' · Removed':''}</li>`).join('')}</ul></details>`:''}`;
 sheet('Delete this permanently?',summary+'<p class="quiet">Step 1 of 2 · Nothing has been deleted.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" id="cleanup-continue">Continue</button></div>');
 const owner=activeSheetId;
 overlay.querySelector('#cleanup-continue')?.addEventListener('click',()=>{
  if(owner!==activeSheetId||gen!==generation||sheetBusy)return;
  sheet('Confirm permanent deletion',summary+`<p class="cleanup-warning">You won’t be able to undo this or restore it from Removed.</p><p class="quiet">Step 2 of 2 · Copies in backups you already downloaded stay on your devices.${kind==='recipe'&&record.photo?' Older photos replaced earlier are not included in this deletion.':''}</p>`,async()=>{
   if(fromCache||!navigator.onLine)throw safeError('Reconnect and wait for sync before deleting permanently.');
   const latest=cleanupRecord(kind,id);if(latest&&(!latest.removed||latest.revision!==revision))throw safeError('This changed on another device. Close this sheet and review it again.');
   const result=kind==='recipe'?await media.deleteRecipe(id,revision):await backend.deletePermanently(kind,id,revision,preview);
   if(gen===generation){if(kind==='recipe'){recipeId=null;media.clear();}if(kind==='goal')savingsGoalId=null;if(kind==='trip'){restockScreen='removed';restockTripId=null;}render();}
   return {toastText:result?.photo==='shared'?'Recipe deleted. Its photo is kept because it is used elsewhere.':'Deleted permanently from our shared space.'};
  });
  const submit=overlay.querySelector('[type=submit]'),cancel=overlay.querySelector('.sheet-footer [data-action=close]');if(submit){submit.textContent='Yes, delete permanently';submit.classList.add('danger-confirm');}if(cancel)cancel.textContent='Keep it';
 });
}
function restockVisibleItems(){return data.restock.filter(i=>{const location=restockLocation(i),parent=data.restockTrips.find(t=>t.id===location);return !i.removed&&(['existing','shopee'].includes(location)||(parent&&!parent.removed));});}
function restockRemovedPage(){
 const trips=data.restockTrips.filter(t=>t.removed),items=data.restock.filter(i=>i.removed&&(!i.tripId||!data.restockTrips.find(t=>t.id===i.tripId)?.removed));
 const row=(kind,r)=>`<div class="ols-panel cleanup-card"><h3>${esc(r.title)}</h3>${meta(kind==='trip'?`${data.restock.filter(i=>restockLocation(i)===r.id).length} items kept with this trip`:r.quantity,kind==='trip'?(r.beforeRemovalArchived?'From Past trips':'From Active trips'):'Removed item')}<div class="cleanup-actions"><button class="ols-secondary" data-restock-restore="${esc(r.id)}" data-kind="${kind}">Restore</button>${permanentButton(kind,r)}</div></div>`;
 return heading('Removed from Restock','',true)+'<p class="quiet">A removed trip keeps all its items together. Restore and reopen the trip to change an individual item.</p>'+trips.map(t=>row('trip',t)).join('')+items.map(i=>row('item',i)).join('')+(!trips.length&&!items.length?'<div class="ols-panel empty-card"><h3>Nothing set aside</h3><p class="ols-note">Items and trips you remove will appear here.</p></div>':'');
}
function restockRemoval(kind,ids,removed=true){
 const rows=ids.map(id=>cleanupRecord(kind,id)).filter(Boolean);if(!rows.length)return;
 const records=rows.map(r=>({id:r.id,revision:r.revision,itemsRevision:r.itemsRevision||0})),gen=generation;
 const label=kind==='trip'?'trip':rows.length===1?'item':`${rows.length} items`;
 sheet(`${removed?'Remove':'Restore'} ${label}?`,`<ul class="cleanup-names">${rows.map(r=>`<li>${esc(r.title)}</li>`).join('')}</ul><p class="list-note">${kind==='trip'?(removed?'The trip and its items move to Removed. All quantities and purchase details are kept.':'The trip returns to its original Active or Past section. Items removed separately stay removed.'):removed?'These items move to Removed. You can Undo now or Restore later.':'The original quantity, note and Bought status will return.'}</p>`,async()=>{
  const result=await backend.setRestockRemoved(kind,records,removed);
  if(gen===generation){if(kind==='trip'&&removed){restockScreen='kitchen';restockTripId=null;}render();}
  return {toastText:removed?'Moved to Removed.':'Restored, with the original details.',undo:removed?{kind:'cleanup',entity:kind,records:result}:null};
 });
 const submit=overlay.querySelector('[type=submit]');if(submit)submit.textContent=removed?'Remove':'Restore';
}
function restockSelectItems(){
 const items=restockItemsFor(data.restock,restockCurrentLocation()).filter(i=>!!i.bought===(restockTab==='bought')&&restockMatch(i,restockQuery));
 sheet('Select items to remove',`<p class="quiet">Choose up to 100 items from this view. You’ll review the selection before removing it.</p>${items.map(i=>`<label class="cleanup-selection"><input type="checkbox" value="${esc(i.id)}" data-cleanup-select><span><b>${esc(i.title)}</b>${meta(i.quantity,i.bought?'Bought':'Needed')}</span></label>`).join('')}<div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" id="review-removal">Review selection</button></div>`);
 overlay.querySelector('#review-removal')?.addEventListener('click',()=>{const ids=[...overlay.querySelectorAll('[data-cleanup-select]:checked')].map(x=>x.value);if(!ids.length||ids.length>100){const error=overlay.querySelector('#sheet-error');error.hidden=false;error.textContent='Choose between 1 and 100 items.';return;}restockRemoval('item',ids);});
}
async function undoCleanup(){const action=toastAction;if(action?.kind!=='cleanup'||busy||sheetBusy)return;const gen=generation;busy=true;try{await backend.setRestockRemoved(action.entity,action.records,false);if(gen===generation)toast('Restored, with the original details.');}catch(e){if(gen===generation)toast(friendlyError(e));}finally{if(gen===generation){busy=false;appUpdater?.refresh();}}}
function restockCurrentLocation(){return restockScreen==='shopee'?'shopee':restockScreen==='trip'?restockTripId:'existing';}
function restockCurrentTrip(){return data.restockTrips.find(t=>t.id===restockTripId);}
function restockVisit(screen,tripId=null,tab='needed'){visitPage('Restock',{restockScreen:screen,restockTripId:tripId,restockTab:tab});}
function restockSearch(placeholder){return `<label class="ols-search">${icon('search')}<input id="restock-search" type="search" maxlength="160" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" value="${esc(restockQuery)}" autocomplete="off"></label>`;}
function restockCard(t){const items=restockItemsFor(data.restock,t.id),n=items.filter(i=>!i.bought).length;return `<button class="ols-panel restock-trip-card" data-restock-trip="${esc(t.id)}"><span><b>${esc(t.title)}</b>${meta(dateText(t.date),t.place)}<span class="restock-trip-meta"><span class="restock-badge">${icon(t.archived?'note':'basket')}${t.archived?'Past trip':`${n} needed`}</span><small>${items.length-n} bought${t.archived&&n?` · ${n} left unbought`:''}</small></span></span>${icon('right')}</button>`;}
function rememberRestockTrip(trip){
 if(trip&&!trip.archived&&!trip.removed)saveJournalPreference('trip',trip.id);
}
function restockHeader(title, section = 'kitchen') {
 return `<div class="journal-return">${backButton()}</div><header class="journal-heading restock-heading">
  <h1>${esc(title)}</h1><button class="ols-small-icon restock-manage-trigger" data-action="manage-restock" aria-label="Manage Restock" aria-haspopup="dialog">${icon('ellipsis')}</button>
 </header><div class="journal-filter-bar restock-lists" aria-label="Shopping lists">
  <button data-restock-screen="overview" aria-pressed="${section==='kitchen'}">Kitchen &amp; Dry</button>
  <button data-restock-screen="shopee" aria-pressed="${section==='shopee'}">Shopee</button>
 </div>`;
}
function restockManage() {
 const inList=['trip','existing','shopee'].includes(restockScreen);
 const trip=inList&&restockScreen==='trip'?restockCurrentTrip():null;
 const editable=inList&&(!trip||(!trip.archived&&!trip.removed));
 const items=restockItemsFor(data.restock,restockCurrentLocation()).filter(item=>restockMatch(item,restockQuery));
 const action=(attributes, glyph, label)=>`<button class="ols-menu" ${attributes}>${icon(glyph)}<b>${label}</b>${icon('right')}</button>`;
 sheet('Manage Restock',`<div class="journal-tools restock-manage-menu">
  ${trip&&editable?action('data-action="edit-restock-trip"','note','Edit trip'):''}
  ${editable&&items.length?action('data-action="select-restock"','tasks','Select items'):''}
  ${action('data-restock-screen="shortcuts"','repeat','Manage shortcuts')}
  ${action('data-restock-screen="removed"','basket','Removed items &amp; trips')}
  ${trip&&!trip.removed?action(`data-restock-remove="${esc(trip.id)}" data-kind="trip"`,'close','Remove trip'):''}
 </div>`);
}
function restockDraftInput(location, title, quantity='1') {
 const known=[...data.restockShortcuts.filter(item=>!item.removed),...RESTOCK_SUGGESTIONS];
 const match=known.find(item=>restockMatches([item],{title,category:item.category}).length);
 return {title,category:match?.category||'Other',quantity,location};
}
function updateRestockDraft(title) {
 const location=restockCurrentLocation(),old=restockDrafts.get(location);
 if(old?.title===title)return old;
 const next={title,error:''};
 restockDrafts.set(location,next);
 return next;
}
function submitRestockQuickAdd(form) {
 if(page!=='Restock'||phase!=='ready'||!overlay.hidden||busy||sheetBusy)return;
 const location=restockCurrentLocation(),draft=updateRestockDraft(form.elements.title.value);
 try {
  if(authRefreshing||sourceFresh.get('restock')===false||sourceFresh.get('restockTrips')===false)throw safeError('Wait for the shopping lists to finish syncing, then try again.');
  if(resetState.active)throw safeError('Finish the reset before adding an item.');
  const items=restockQuickItems(draft.title);
  if(!items.length)throw safeError('Enter an item first.');
  draft.error='';
  restockBatchReview(location,items);
 }catch(error){
  draft.error=error.safe?error.message:friendlyError(error);
  render();
 }
}
function restockCategoryOptions(selected){
 return RESTOCK_CATEGORIES.map(category=>`<option ${category===selected?'selected':''}>${esc(category)}</option>`).join('');
}
function restockBatchReview(location,items){
 const single=items.length===1;
 const names=new Set(restockItemsFor(data.restock,location).map(item=>restockNameKey(item.title)));
 const rows=items.map((item,index)=>{
  const key=restockNameKey(item.title),duplicate=names.has(key);
  names.add(key);
  return {id:backend.newRestockId(),index,...item,category:restockDraftInput(location,item.title).category,duplicate};
 });
 sheet(single?'Review item':'Review items',`<p class="quiet bulk-restock-destination">Add to ${esc(restockCurrentTrip()?.title||(location==='shopee'?'Shopee':'Existing items'))}</p>
  ${single?'':`<div class="bulk-restock-controls">
   <label class="bulk-restock-check bulk-restock-all"><input type="checkbox" data-restock-select-all> Select all</label>
   <label class="ols-field">Category for selected items<select data-restock-batch-category><option value="">Choose category</option>${restockCategoryOptions('')}</select></label>
   <span class="sr-only" data-restock-category-status role="status"></span>
  </div>`}
  <div class="bulk-restock-rows${single?' single-restock-review':''}">${rows.map(({index,title,quantity,category,duplicate})=>{
   const item=field('Item','title-'+index,'text',title,'maxlength="160"');
   const details=field('Quantity','quantity-'+index,'text',quantity,'maxlength="60"')+
    `<label class="ols-field bulk-restock-category">Category<select name="category-${index}" ${single?'required':''}>${single?'<option value="" disabled selected>Choose category</option>':''}${restockCategoryOptions(single?'':category)}</select></label>`;
   return `<fieldset class="bulk-restock-row"><legend class="sr-only">Item ${index+1}</legend>
    ${single?'':`<label class="bulk-restock-check"><input type="checkbox" name="include-${index}" aria-label="Include item ${index+1}" ${duplicate?'':'checked'}></label>`}
    ${item}${single?`<div class="single-restock-meta">${details}</div>`:details}
    ${duplicate?'<p class="quiet">Matching item already in this list or batch.</p>':''}</fieldset>`;
  }).join('')}</div>`,async values=>{
  const entries=rows.filter(({index})=>single||values.has(`include-${index}`)).map(({id,index})=>({
   id,input:{location,title:values.get(`title-${index}`),quantity:values.get(`quantity-${index}`),category:values.get(`category-${index}`)}
  }));
  if(!entries.length)throw safeError('Choose at least one item.');
  const names=new Set(restockItemsFor(data.restock,location).filter(item=>!entries.some(entry=>entry.id===item.id)).map(item=>restockNameKey(item.title)));
  for(const entry of entries){
   const name=restockNameKey(entry.input.title);
   if(names.has(name))throw safeError('“'+entry.input.title+'” is already in this list or batch. Rename it or uncheck that row.');
   names.add(name);
  }
  const trip=data.restockTrips.find(record=>record.id===location);
  const session=generation,owner=activeSheetId;
  await backend.saveRestockBatch(entries,location,trip?.itemsRevision??0);
  if(session===generation&&owner===activeSheetId){
   restockDrafts.delete(location);restockQuery='';restockTab='needed';
   for(const {input} of entries){
    const categoryKey=`restock:${location}:needed:${input.category}`;
    const group=Array.from(main.querySelectorAll('details[data-group]')).find(details=>details.dataset.group===categoryKey);
    if(group)group.open=true;
    closingGroups.set(categoryKey,true);
   }
  }
  return {toastText:`${entries.length} ${entries.length===1?'item':'items'} added.`,afterClose:render};
 });
 const form=overlay.querySelector('#sheet-form');
 if(!form)return;
 const submit=form.querySelector('[type=submit]');
 if(single){submit.textContent='Add item';return;}
 const selectAll=form.querySelector('[data-restock-select-all]');
 const bulkCategory=form.querySelector('[data-restock-batch-category]');
 const status=form.querySelector('[data-restock-category-status]');
 const controls=rows.map(({index})=>({include:form.elements.namedItem(`include-${index}`),category:form.elements.namedItem(`category-${index}`)}));
 const selected=()=>controls.filter(({include})=>include.checked);
 const refresh=()=>{
  const count=selected().length;
  selectAll.checked=count===controls.length;
  selectAll.indeterminate=count>0&&count<controls.length;
  bulkCategory.disabled=count===0;
  submit.textContent=count?`Add ${count} ${count===1?'item':'items'}`:'Add items';
  submit.disabled=count===0;
 };
 selectAll.addEventListener('change',()=>{
  for(const {include} of controls)include.checked=selectAll.checked;
 });
 bulkCategory.addEventListener('change',()=>{
  if(!bulkCategory.value)return;
  const included=selected(),category=bulkCategory.value;
  for(const control of included)control.category.value=category;
  status.textContent=`${category} applied to ${included.length} ${included.length===1?'item':'items'}.`;
  bulkCategory.value='';
 });
 form.addEventListener('change',refresh);
 refresh();
 sheetBaseline=formFingerprint(form);
}
function restockQuickForm(location) {
 const draft=restockDrafts.get(location),disabled=resetState.active;
 return `<form class="restock-quick-form" data-restock-quick-form>
  <div class="restock-quick-line"><textarea id="restock-quick-title" name="title" rows="1" maxlength="2600" aria-label="Quick add item" placeholder="Add an item or paste a list" enterkeyhint="done" autocomplete="off" aria-describedby="restock-quick-error" ${draft?.error?'aria-invalid="true"':''} ${disabled?'readonly':''}>${esc(draft?.title||'')}</textarea>
   <button class="ols-primary" type="submit" ${disabled?'disabled':''}>Add</button>
  </div>
  <p id="restock-quick-error" class="restock-quick-error" role="alert" ${draft?.error?'':'hidden'}>${esc(draft?.error||'')}</p>
  <button class="ols-text-btn restock-add-details" data-action="restock-add-details" type="button" ${disabled?'disabled':''}>Add with details</button>
 </form>`;
}
function groceryChart(){
 const months=groceryHistory(data.restockTrips),latest=months.at(-1),selected=months.find(month=>month.month===groceryMonth)||latest,cap=Math.max(1,...months.map(month=>month.total));
 const label=month=>monthInfo(month+'-01').label,short=month=>new Intl.DateTimeFormat('en-GB',{month:'short',timeZone:'UTC'}).format(new Date(month+'-01T00:00Z'));
 return `<details class="ols-panel ols-group grocery-chart" data-group="restock:groceries" ${closingGroups.get('restock:groceries')?'open':''}><summary><span class="grocery-chart-summary"><span class="ols-icon-tile">${icon('basket')}</span><span><b>Groceries by month</b><small>${esc(label(selected.month))}</small></span></span><span><strong>${esc(money(selected.total))}</strong>${icon('down')}</span></summary>
  <div class="grocery-chart-bars" role="group" aria-label="Select a payment month">${months.map(month=>`<button type="button" data-grocery-month="${month.month}" aria-pressed="${month===selected}" aria-label="${esc(label(month.month)+' · '+money(month.total))}"><span class="grocery-chart-track" aria-hidden="true"><span class="grocery-bar-credit" style="--grocery-height:${100*month.credit/cap}%"></span><span class="grocery-bar-cash" style="--grocery-height:${100*month.cash/cap}%"></span></span><span>${esc(short(month.month))}</span></button>`).join('')}</div>
  <div class="grocery-chart-total"><h3>${esc(label(selected.month))}</h3><strong>${esc(money(selected.total))}</strong></div><dl class="grocery-legend"><div><dt><i class="grocery-bar-cash"></i>Cash</dt><dd>${esc(money(selected.cash))}</dd></div><div><dt><i class="grocery-bar-credit"></i>Credit card</dt><dd>${esc(money(selected.credit))}</dd></div></dl>
  ${selected.trips.length?`<div class="grocery-month-trips">${selected.trips.map(trip=>`<button type="button" data-restock-trip="${esc(trip.id)}"><span><b>${esc(trip.title)}</b><small>${esc(dateText(trip.groceryPayment.date))} · ${groceryMethods[trip.groceryPayment.method]}</small></span><strong>${esc(money(trip.groceryPayment.amountSen))} ${icon('right')}</strong></button>`).join('')}</div>`:'<p class="quiet">No trip totals for this month.</p>'}<p class="quiet">Trip totals are grouped by the date paid.</p></details>`;
}
function groceryTripTotal(trip){const payment=trip.groceryPayment;return payment?`<div class="grocery-trip-total"><span>Trip total</span><strong>${esc(money(payment.amountSen))}</strong><small>${groceryMethods[payment.method]} · ${esc(dateText(payment.date))}</small><button class="ols-text-btn" data-action="record-grocery-total">Edit total</button></div>`:`<div class="grocery-trip-total"><span>No total recorded yet</span><button class="ols-text-btn" data-action="record-grocery-total">Add total</button></div>`;}
function groceryPaymentForm(finishing=false){
 const trip=restockCurrentTrip();if(!trip||trip.removed||(finishing&&trip.archived))return;
 const gen=generation,remaining=finishing?restockItemsFor(data.restock,trip.id).filter(item=>!item.bought).length:0,existing=trip.groceryPayment,today=dayKey(),newExpenseId=backend.newExpenseId(),previous=groceryExpenseEffect(data,trip),method=existing?.method||'cash';let matches=[];
 sheet(finishing?'Finish trip':existing?'Edit trip total':'Record trip total',`<p class="grocery-sheet-trip">${esc(trip.title)}</p><label class="ols-field">Payment method<select name="method">${Object.entries(groceryMethods).map(([id,label])=>`<option value="${id}" ${id===method?'selected':''}>${label}</option>`).join('')}</select></label><div data-grocery-charge>${field('Total paid (RM)','amount','text',existing?.amountSen?(existing.amountSen/100).toFixed(2):'','required inputmode="decimal" maxlength="10" placeholder="e.g. 120.00"')}</div><div class="ols-grid2 form-date-pair">${field('Date paid','date','date',existing?.date||today,`required min="1900-01-01" max="${today}"`)}<label class="ols-field" data-grocery-payer>Who paid?<select name="paidBy">${data.profiles.map(profile=>`<option value="${esc(profile.id)}" ${profile.id===(existing?.paidBy||user.uid)?'selected':''}>${esc(profile.name)}</option>`).join('')}</select></label></div><p class="ols-note" data-grocery-effect role="status"></p><div data-grocery-expense hidden><label class="ols-field">Expense<select name="expenseId"></select></label><label class="checkbox-label" data-grocery-separate hidden><input name="separate" type="checkbox"> This is a separate purchase</label></div><label class="checkbox-label" data-grocery-keep hidden><input type="checkbox" name="keep"> Keep the existing Expense in Finance</label>${remaining?`<p class="quiet">${remaining} item${remaining===1?' stays':'s stay'} in Needed in the past trip.</p>`:''}`,async form=>{
  const input=Object.fromEntries(form),target=matches.find(({expense})=>form.get('expenseId')===expense.id),request={input,newExpenseId,linkId:target?.expense.id,linkRevision:target?.expense.revision,keepPreviousExpense:form.has('keep'),approvedMatches:form.has('separate')?matches.map(({expense})=>expense.id):[]};
  const token=finishing?await backend.finishGroceryTrip(trip.id,trip.revision,trip.itemsRevision??0,request):await backend.saveGroceryPayment(trip.id,trip.revision,request);
  if(finishing&&gen===generation){showRestockTrips('past');}
  return {toastText:finishing?'Trip saved in Past trips.':input.method==='cash'?'Trip total and Expense saved.':'Trip total saved.',undo:{kind:'grocery-payment',token}};
 });
 const form=overlay.querySelector('#sheet-form');if(!form?.querySelector('[data-grocery-effect]'))return;const submit=form.querySelector('[type="submit"]'),effect=form.querySelector('[data-grocery-effect]'),expenseBox=form.querySelector('[data-grocery-expense]'),keep=form.querySelector('[data-grocery-keep]'),separate=form.querySelector('[data-grocery-separate]'),charge=form.querySelector('[data-grocery-charge]'),payer=form.querySelector('[data-grocery-payer]');
 const sync=()=>{const cash=form.elements.method.value==='cash',none=form.elements.method.value==='none';charge.hidden=form.elements.amount.disabled=none;payer.hidden=form.elements.paidBy.disabled=none;form.elements.date.closest('label').firstChild.textContent=none?'Trip date':'Date paid';const selected=form.elements.expenseId.value;let fields;try{fields=groceryFields(trip,Object.fromEntries(new FormData(form)));}catch{}matches=cash&&fields?groceryMatches(data,trip,fields):[];const choices=matches.filter(({expense,available})=>available||expense.id===previous.expense?.id);form.elements.expenseId.innerHTML=(previous.expense&&!previous.canReplace?'<option value="">Choose a matching Expense</option>':`<option value="">${previous.canReplace?'Update the current Expense':'Create a Food expense'}</option>`)+choices.map(({expense})=>`<option value="${esc(expense.id)}">${esc(expense.title+' · '+money(expense.amountSen))}</option>`).join('');form.elements.expenseId.value=choices.some(({expense})=>expense.id===selected)?selected:(!previous.canReplace&&choices.some(({expense})=>expense.id===previous.expense?.id)?previous.expense.id:'');expenseBox.hidden=!cash||(!matches.length&&!previous.expense);form.elements.expenseId.disabled=!cash;const selectedExpense=form.elements.expenseId.value,detaches=previous.expense&&(!cash||(selectedExpense&&selectedExpense!==previous.expense.id));keep.hidden=!detaches||previous.canReplace;form.elements.keep.disabled=keep.hidden;form.elements.keep.required=!keep.hidden;const samePayment=previous.canReplace&&matches.some(({expense})=>expense.id===previous.expense.id);separate.hidden=!cash||!!selectedExpense||samePayment||!matches.some(({expense})=>expense.id!==previous.expense?.id);form.elements.separate.disabled=separate.hidden;effect.textContent=(none?'This trip will be recorded as RM0.00.':cash?(previous.expense&&!previous.canReplace?'Choose the saved Expense that matches this total, date and payer.':'Cash is included in Expenses. Link a matching entry if you already recorded it.'):'Credit card is tracked here. Record the statement in Bills when it’s due.')+(detaches?(previous.canReplace?' The Expense created from this trip will move to Removed.':' The existing Expense will stay in Finance.'):'' );};
 form.addEventListener('input',event=>{if(['amount','date','paidBy','method','expenseId'].includes(event.target.name)){form.elements.separate.checked=false;form.elements.keep.checked=false;sync();}});sync();sheetBaseline=formFingerprint(form);submit.textContent=finishing?'Save & finish':'Save total';
}
async function undoGroceryTotal(){const action=toastAction;if(action?.kind!=='grocery-payment'||busy||sheetBusy)return;const gen=generation;busy=true;try{await backend.undoGroceryPayment(action.token);if(generation===gen){if(action.token.previousArchive&&page==='Restock')showRestockTrips('active');toast(action.token.previousArchive?'Trip reopened. Previous total restored.':'Trip total restored.');}}catch(error){if(generation===gen)toast(friendlyError(error));}finally{if(generation===gen){busy=false;appUpdater?.refresh();}}}
function restockPage() {
 const active=activeRestockTrips(data.restockTrips),legacy=restockItemsFor(data.restock,'existing');
 if(restockScreen==='kitchen'||restockScreen==='overview'){
  const past=restockTripsTab==='past';
  const trips=past?data.restockTrips.filter(t=>t.archived&&!t.removed).sort((a,b)=>b.date.localeCompare(a.date)):active;
  const shown=trips.filter(t=>restockTripMatch(t,restockQuery));
  return restockHeader('Restock')+groceryChart()+
   `<div class="journal-tabs restock-trips-tabs" role="group" aria-label="Trip status">
    <button data-restock-trips-tab="active" aria-pressed="${!past}">Active trips</button>
    <button data-restock-trips-tab="past" aria-pressed="${past}">Past trips</button>
   </div>${restockSearch('Search our trips')}
   ${shown.length?`<div class="journal-rows">${shown.map(restockCard).join('')}</div>`:`<p class="journal-empty">${restockQuery.trim()?'No matching trips.':past?'No past trips yet.':'No active trips yet.'}</p>`}
   ${!past&&legacy.length?`<button class="journal-link-row" data-restock-screen="existing">${icon('basket')}<span><b>Existing items</b>${meta(`${legacy.filter(i=>!i.bought).length} needed`)}</span>${icon('right')}</button>`:'' }`;
 }
 if(restockScreen==='removed')return restockRemovedPage();
 if(restockScreen==='shortcuts')return restockShortcutsPage();
 const trip=restockScreen==='trip'?restockCurrentTrip():null;
 if(restockScreen==='trip'&&(!trip||trip.removed))return restockHeader('Restock')+
  '<p class="journal-empty">This trip is unavailable.</p><button class="ols-primary" data-restock-screen="overview">Open an active list</button>';
 const location=restockCurrentLocation(),items=restockItemsFor(data.restock,location),shopee=location==='shopee';
 const needed=restockGroups(items,'needed',restockQuery),bought=restockGroups(items,'bought',restockQuery);
 const count=groups=>groups.reduce((sum,group)=>sum+group.items.length,0);
 const boughtKey=`restock:${location}:bought`,searchKey=`restock:${location}:search`;
 const boughtOpen=(restockQuery.trim()&&bought.length)||(closingGroups.get(boughtKey)??restockTab==='bought');
 const searchOpen=restockQuery.trim()||closingGroups.get(searchKey);
 const shortcuts=data.restockShortcuts.filter(item=>!item.removed);
 const visible=restockShortcutsExpanded?shortcuts:shortcuts.slice(0,4);
 const neededRows=needed.map(({category,items:records})=>{
  const key=`restock:${location}:needed:${category}`;
  const open=restockQuery.trim()||closingGroups.get(key)!==false;
  return `<details class="ols-panel ols-group journal-list-group" data-group="${esc(key)}" ${open?'open':''}><summary><h3>${esc(category)}</h3><span>${records.length} ${icon('down')}</span></summary><div class="journal-rows">${records.map(restockRow).join('')}</div></details>`;
 }).join('');
 return restockHeader('Restock',shopee?'shopee':'kitchen')+
  `${shopee?'':`<div class="journal-trip restock-trip-context${trip?' restock-trip-heading':''}">
   <div><h2>${esc(trip?.title||'Existing items')}</h2>${trip?meta(dateText(trip.date),trip.place,trip.archived?'Past trip':''):''}</div>${trip?groceryTripTotal(trip):''}
  </div>`}
  ${trip?.archived?`<div class="restock-past-actions">
   ${items.some(item=>!item.bought)?'<button class="ols-primary" data-action="copy-restock-remaining">Copy remaining items</button>':''}
   <button class="ols-secondary" data-action="reopen-restock-trip">Reopen trip</button>
  </div>`:shopee?'':restockQuickForm(location)}
  ${trip&&!trip.archived&&shortcuts.length?`<div class="restock-shortcut-chips restock-compact-shortcuts" aria-label="Shopping shortcuts">${visible.map(item=>`<button data-restock-shortcut-add="${esc(item.id)}">+ ${esc(item.title)}</button>`).join('')}${shortcuts.length>4?`<button class="ols-text-btn" data-action="expand-restock-shortcuts">${restockShortcutsExpanded?'Show less':`Show all ${shortcuts.length}`}</button>`:''}</div>`:''}
  ${items.length?`<details class="restock-search-fold" data-group="${esc(searchKey)}" ${searchOpen?'open':''}><summary>${icon('search')}<span>Search list</span>${icon('down')}</summary>${restockSearch(shopee?'Search our Shopee list':'Search this list')}</details>`:''}
  <div class="journal-section-title restock-needed-title"><h2>Needed</h2><span>${count(needed)}</span></div>
  ${neededRows||`<p class="journal-empty">${restockQuery?'No matching needed items.':items.length||trip?.archived?'Nothing needed.':shopee?'No Shopee items yet.':'Add your first item above.'}</p>`}
  <details class="ols-panel ols-group journal-list-group restock-bought" data-group="${esc(boughtKey)}" ${boughtOpen?'open':''}><summary><h3>Bought</h3><span>${count(bought)} ${icon('down')}</span></summary>
   <div class="journal-rows">${bought.length?sortedRestock(bought.flatMap(group=>group.items)).map(restockRow).join(''):`<p class="journal-empty">${restockQuery?'No matching purchases.':'Nothing bought yet.'}</p>`}</div>
  </details>
  ${trip&&!trip.archived?`<button class="ols-secondary restock-finish" data-action="finish-restock-trip">${icon('check')} Finish trip</button>`:''}`;
}
function restockRow(item){
 const location=restockLocation(item),shopee=location==='shopee',t=data.restockTrips.find(t=>t.id===location),locked=t?.archived||page!=='Restock';
 let link,isShopeeLink;try{link=shopLinkInfo(item.link);isShopeeLink=shopee&&link&&shopeeLink(link.href);}catch{}
 const expense=item.bought&&item.purchaseExpenseId&&data.expenses.find(e=>e.id===item.purchaseExpenseId);
 const row=`<div class="ols-row restock-row">${locked?`<span class="ols-icon-tile">${icon(item.bought?'check':'basket')}</span>`:`<button class="ols-check ${item.bought?'done':''}" data-restock-mark="${esc(item.id)}" data-swipe-tap data-value="${!item.bought}" data-revision="${item.revision}" aria-label="${item.bought?'Undo purchase of':'Mark bought:'} ${esc(item.title)}" aria-pressed="${!!item.bought}"><span class="ols-check-circle">${item.bought?icon('check'):''}</span></button>`}<div class="ols-row-content"><button class="row-open" data-swipe-tap data-restock-open="${esc(item.id)}" aria-label="${locked?'View':'Edit'} ${esc(item.title)}"><b>${esc(item.title)}</b>${meta(item.quantity,item.bought?'Bought':'Needed')}${item.note?`<p class="restock-note">${esc(item.note)}</p>`:''}${item.bought?meta(item.boughtName||profileName(item.boughtBy),timeText(item.boughtAt)):''}${page!=='Restock'?meta(t?.title||(shopee?'Shopee':'Existing items'),t?.archived?'Past trip':''):''}</button>
 <div class="shopee-purchase-actions">${link?`<a class="shop-link" href="${esc(link.href)}" target="_blank" rel="noopener noreferrer">${icon('arrow')} ${isShopeeLink?'Open in Shopee':esc(link.site)}</a>`:''}${expense&&page==='Restock'?`<button class="ols-text-btn" data-expense="${esc(expense.id)}">${expense.removed?'View removed expense':`View expense · ${esc(money(expense.amountSen))}`}</button>`:''}</div>
 ${item.bought&&page==='Restock'&&!t?.archived&&!shopee?`<button class="ols-text-btn" data-buy-again="${esc(item.id)}">Buy again</button>`:''}${item.bought&&page==='Restock'&&t?`<button class="ols-text-btn" data-restock-copy="${esc(item.id)}">Add to another trip</button>`:''}</div></div>`;
 return locked?row:swipeListRow(row,item.title,`data-restock-remove="${esc(item.id)}" data-kind="item"`,{restock:true,checked:item.bought});
}
function restockShortcutsPage(){
 const list=data.restockShortcuts.filter(s=>restockMatch(s,restockQuery));
 const card=s=>`<button class="ols-panel restock-trip-card" data-restock-shortcut="${esc(s.id)}"><span><b>${esc(s.title)}</b>${meta(s.quantity,s.category,s.removed?'Removed':'')}${s.note?`<small>${esc(s.note)}</small>`:''}</span>${icon(s.removed?'right':'note')}</button>`;
 return heading('Shopping shortcuts','',true)+restockSearch('Search shortcuts')+'<p class="quiet">Shared across trips. Editing a shortcut keeps earlier trip items unchanged.</p>'+list.filter(s=>!s.removed).map(card).join('')+(!list.some(s=>!s.removed)?'<div class="ols-panel empty-card"><h3>No shortcuts yet</h3></div>':'')+`<details class="restock-past" data-group="restock:removed-shortcuts" ${closingGroups.get('restock:removed-shortcuts')?'open':''}><summary>Removed shortcuts <span>${list.filter(s=>s.removed).length}</span>${icon('down')}</summary>${list.filter(s=>s.removed).map(card).join('')}</details>`;
}
function restockTripForm(edit=false){
 const t=edit?restockCurrentTrip():null,id=t?.id||backend.newRestockTripId(),revision=t?.revision??null,gen=generation;
 sheet(edit?'Edit trip':'New trip',field('Trip name','title','text',t?.title||'','required maxlength="100" placeholder="e.g. Saturday groceries"')+field('Shopping date','date','date',t?.date||dayKey(),'required min="1900-01-01" max="2100-12-31"')+field('Where? (optional)','place','text',t?.place||'','maxlength="160" placeholder="e.g. Jaya Grocer"'),async form=>{
  await backend.saveRestockTrip(id,Object.fromEntries(form),revision);
  if(!edit&&gen===generation){rememberRestockTrip({id});restockScreen='trip';restockTripId=id;restockTab='needed';restockQuery='';restockShortcutsExpanded=false;render();main.scrollTop=0;}
  return {toastText:edit?'Trip updated.':'Your new trip is ready.'};
 });
 const submit=overlay.querySelector('[type=submit]');if(submit&&!edit)submit.textContent='Create trip';
}
function restockFinish(archived){
 const t=restockCurrentTrip();if(!t)return;if(archived){groceryPaymentForm(true);return;}const left=restockItemsFor(data.restock,t.id).filter(i=>!i.bought).length,gen=generation;
 sheet(archived?'Finish this trip?':'Reopen this trip?',`<h3>${esc(t.title)}</h3><p class="list-note">${archived?(left?`${left} item${left===1?' is':'s are'} still Needed. They will stay unbought in this trip’s history.`:'All items are bought. This list is ready for Past trips.'):'This trip will return to Active trips. Its items and purchase details stay unchanged.'}</p><p class="quiet">${archived?'You can reopen this trip anytime.':''}</p>`,async()=>{
  await backend.setRestockTripArchived(t.id,archived,t.revision,t.itemsRevision||0);
  if(gen===generation){
   if(!archived)rememberRestockTrip({...t,archived:false});
   restockScreen='overview';restockTripId=null;restockQuery='';restockTripsTab=archived?'past':'active';
   render();main.scrollTop=0;
  }
  return {toastText:archived?'Trip saved in Past trips.':'Trip reopened.'};
 });
 const submit=overlay.querySelector('[type=submit]');if(submit)submit.textContent=archived?'Move to Past trips':'Reopen trip';
}
function restockItemFields(original){return field('What do we need?','title','text',original.title||'','required maxlength="160" autocomplete="off"')+`<label class="ols-field">Category<select name="category">${restockCategoryOptions(original.category)}</select></label>`+field('How much?','quantity','text',original.quantity||'1','required maxlength="60"')+`<label class="ols-field">A little note<textarea name="note" maxlength="2000">${esc(original.note||'')}</textarea></label>`+field('Shop link (optional)','link','url',original.link||'','maxlength="2048" placeholder="https://…" autocomplete="off"');}
function restockShortcutForm(id){
 const s=data.restockShortcuts.find(x=>x.id===id);if(s?.removed){sheet('Removed shortcut',`<h3>${esc(s.title)}</h3>${meta(s.quantity,s.category)}<p class="quiet">Restoring makes this shortcut available for future trips.</p>${permanentButton('shortcut',s)}`,async()=>{await backend.setRestockShortcutRemoved(id,false,s.revision);return {toastText:'Shortcut restored.'};});const submit=overlay.querySelector('[type=submit]');if(submit)submit.textContent='Restore';return;}
 const recordId=s?.id||backend.newRestockShortcutId();
 sheet(s?'Edit shortcut':'New shortcut',restockItemFields(s||{category:'Kitchen'})+`<p class="quiet">Changes apply to future additions. Items already in trips stay as they are.</p>${s?`<button type="button" class="ols-text-btn" data-remove-restock-shortcut="${esc(id)}">Remove shortcut</button>`:''}`,async form=>{
  const input=Object.fromEntries(form);if(data.restockShortcuts.some(x=>!x.removed&&x.id!==recordId&&restockMatches([x],input).length))throw safeError('We already have this shortcut. Open it from the list to edit it.');
  await backend.saveRestockShortcut(recordId,input,s?.revision??null);return {toastText:s?'Shortcut updated. Earlier trip items are unchanged.':'Shortcut added to our collection.'};
 });
 const submit=overlay.querySelector('[type=submit]');if(submit)submit.textContent=s?'Save shortcut':'Create shortcut';
}
function removeRestockShortcut(id){const s=data.restockShortcuts.find(s=>s.id===id);if(!s)return;sheet('Remove this shortcut?',`<p class="list-note">Remove ${esc(s.title)} from our shortcuts? Items already in any trip stay unchanged.</p><p class="quiet">You can restore it from Removed shortcuts.</p>`,async()=>{await backend.setRestockShortcutRemoved(id,true,s.revision);return {toastText:'Shortcut removed. Trip items are unchanged.'};});const submit=overlay.querySelector('[type=submit]');if(submit)submit.textContent='Remove shortcut';}
function restockQuickAdd(suggestion){
 const matches=restockMatches(restockItemsFor(data.restock,restockCurrentLocation()),suggestion);
 if(!matches.length){restockForm(null,suggestion);return;}
 sheet('Already in this list',`<p class="list-note">Choose the item you mean. Nothing new has been added.</p>${matches.map(i=>`<div class="ols-panel restock-match-card"><b>${esc(i.title)}</b>${meta(i.quantity,i.bought?'Bought':'Needed')}<button class="ols-secondary" data-restock="${esc(i.id)}">Open item</button></div>`).join('')}`);
}
function openRestockItem(id){const i=data.restock.find(i=>i.id===id);if(!i)return;const loc=restockLocation(i);if(page!=='Restock'||restockCurrentLocation()!==loc||!['trip','existing','shopee'].includes(restockScreen)){restockVisit(loc==='existing'?'existing':loc==='shopee'?'shopee':'trip',loc==='existing'||loc==='shopee'?null:loc,i.bought?'bought':'needed');return;}restockForm(id);}
function restockCopyRemaining(){
 const source=restockCurrentTrip();
 if(!source?.archived||source.removed)return;
 const remaining=sortedRestock(restockItemsFor(data.restock,source.id).filter(item=>!item.bought));
 if(!remaining.length)return;
 const destinations=activeRestockTrips(data.restockTrips);
 if(!destinations.length){
  sheet('Copy remaining items','<p class="list-note">Create an active trip first, then return here to copy these items.</p>');
  return;
 }
 const limit=20;
 const candidates=remaining.map(item=>({id:backend.newRestockId(),item}));
 let reviewedTarget=null;
 sheet('Copy remaining items',`
  <p class="list-note">From <strong>${esc(source.title)}</strong></p>
  <label class="ols-field">Copy to <select name="destination" required>
   <option value="">Choose an active trip</option>
   ${destinations.map(trip=>`<option value="${esc(trip.id)}">${esc(trip.title)} · ${esc(dateText(trip.date))}</option>`).join('')}
  </select></label>
  <div id="restock-copy-list" class="restock-copy-list"></div>`,async values=>{
  const target=activeRestockTrips(data.restockTrips).find(trip=>trip.id===values.get('destination'));
  if(!target)throw safeError('This destination is no longer active. Close this review and choose another trip.');
  if(reviewedTarget?.id!==target.id||(target.itemsRevision??0)!==reviewedTarget.itemsRevision){
   throw safeError('This trip changed. Close this review and open it again.');
  }
  const selected=new Set(values.getAll('copy-item'));
  const entries=candidates.filter(({id})=>selected.has(id)).map(({id,item})=>{
   const {title,quantity,category,note,link}=item;
   return {id,input:{title,quantity,category,note,link},sourceId:item.id,sourceRevision:item.revision};
  });
  if(!entries.length||entries.length>limit)throw safeError(`Select between 1 and ${limit} items to copy.`);
  const gen=generation,owned=activeSheetId;
  await backend.saveRestockBatch(entries,target.id,reviewedTarget.itemsRevision,source.id);
  if(gen===generation&&activeSheetId===owned){
   restockScreen='trip';restockTripId=target.id;restockTab='needed';restockTripsTab='active';restockQuery='';restockShortcutsExpanded=false;
   rememberRestockTrip(target);
   entries.forEach(({input})=>closingGroups.delete(`restock:${target.id}:needed:${input.category}`));
   render();main.scrollTop=0;
  }
  return {toastText:entries.length===1?'1 item copied.':`${entries.length} items copied.`};
 });
 const form=overlay.querySelector('#sheet-form'),list=form?.querySelector('#restock-copy-list');
 if(!list)return;
 const destination=form.elements.destination,submit=form.querySelector('[type="submit"]');
 function updateSelection(){
  const count=list.querySelectorAll('input:checked').length;
  submit.disabled=!count||count>limit;
  submit.textContent=count?`Copy ${count} item${count===1?'':'s'}`:'Copy items';
  const feedback=list.querySelector('[role="status"]');
  if(feedback)feedback.textContent=count>limit?`Select up to ${limit} items at a time.`:'';
  sheetBaseline=formFingerprint(form);
 }
 function reviewDestination(){
  const target=activeRestockTrips(data.restockTrips).find(trip=>trip.id===destination.value);
  reviewedTarget=target?{id:target.id,itemsRevision:target.itemsRevision??0}:null;
  const names=new Set(restockItemsFor(data.restock,target?.id).map(item=>restockNameKey(item.title)));
  const selectedNames=new Set();
  let selectedCount=0;
  list.innerHTML=target?`<p class="list-note">Select the items to copy${candidates.length>limit?` (up to ${limit} at a time)`:''}.</p>
   ${candidates.map(({id,item})=>{
    const name=restockNameKey(item.title),exists=names.has(name);
    const checked=!exists&&!selectedNames.has(name)&&selectedCount<limit;
    if(checked){selectedNames.add(name);selectedCount++;}
    return `<label class="cleanup-selection"><input type="checkbox" name="copy-item" value="${esc(id)}" ${exists?'disabled':checked?'checked':''}>
     <span><b>${esc(item.title)}</b>${meta(item.quantity,item.category,exists?'Already in trip':'')}</span></label>`;
   }).join('')}<p class="list-note" role="status"></p>`:destination.value?'<p class="list-note">This destination is no longer active. Choose another trip.</p>':'';
  updateSelection();
 }
 destination.addEventListener('change',reviewDestination);
 list.addEventListener('change',updateSelection);
 reviewDestination();
}
function restockCopyChooser(id){const i=data.restock.find(i=>i.id===id);if(!i)return;const trips=activeRestockTrips(data.restockTrips).filter(t=>t.id!==restockLocation(i));sheet('Which trip is it for?',`<p class="list-note">${esc(i.title)} will be added as a new item. The earlier purchase stays unchanged.</p>${trips.map(t=>`<button class="ols-panel restock-trip-card" data-restock-copy-to="${esc(t.id)}" data-source="${esc(id)}"><span><b>${esc(t.title)}</b>${meta(dateText(t.date),t.place)}</span>${icon('right')}</button>`).join('')}${!trips.length?'<p class="quiet">Create another trip in Kitchen & Dry first, then return to this item.</p>':''}`);}
function restockForm(id,suggestion,buyAgain=false,separate=false,copyTo=null,quickDraft=null){
 if(phase!=='ready')return;const item=id?data.restock.find(i=>i.id===id):null;if(id&&(!item||item.removed)){toast('Open this item in Removed first.');return;}
 const location=copyTo||(item?restockLocation(item):restockCurrentLocation()),parent=data.restockTrips.find(t=>t.id===location);
 if(parent?.removed){toast('Restore this trip first.');return;}
 if(parent?.archived&&!copyTo){sheet('From a past trip',`<h3>${esc(item?.title||parent.title)}</h3>${item?meta(item.quantity,item.bought?'Bought':'Not bought',item.boughtName,item.bought?timeText(item.boughtAt):null):''}<p class="list-note">${esc(item?.note||'')}</p>${item?`<button class="ols-primary" data-restock-copy="${esc(item.id)}">+ Add to another trip</button>`:''}<p class="quiet">Reopen the trip to change its original items.</p>`);return;}
 if(buyAgain&&!item?.bought){toast('This item is already in Needed.');return;}
 const original=item||suggestion||{category:'Kitchen',quantity:'1'},recordId=copyTo||!item?backend.newRestockId():item.id,revision=copyTo?null:item?.revision??null,gen=generation;
 const choices=activeRestockTrips(data.restockTrips);
 const move=item&&!copyTo&&!buyAgain&&location==='existing'?`<label class="ols-field">Keep in or move to<select name="location"><option value="existing">Existing items</option><option value="shopee">Shopee</option>${choices.map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select></label><p class="quiet">Moving keeps the quantity, note and Bought status.</p>`:'';
 sheet(copyTo?'Add to another trip':buyAgain?'Buy this again':item?'Edit this item':location==='shopee'?'Add Shopee item':'Add to this trip',restockItemFields(original)+move+(item&&!copyTo?`<button type="button" class="ols-text-btn" data-restock-remove="${esc(item.id)}" data-kind="item">Remove item</button>`:'')+(!item||copyTo?`<div id="restock-matches" class="restock-matches" hidden></div><label class="restock-separate"><input type="checkbox" name="separate" ${separate?'checked':''}> Save as a separate item</label><p class="quiet">Only choose this for a different size or brand.</p>`:'')+(copyTo?'<p class="quiet">The original purchase stays in its earlier trip.</p>':buyAgain?'<p class="quiet">This item returns to Needed. Its previous Bought label will be cleared.</p>':''),async form=>{
  const input={...Object.fromEntries(form),location:form.get('location')||location};
  if(input.location==='shopee'&&input.link!==(item?.link||''))input.link=shopeeLink(input.link);
  try{validateRestock(input);}catch(e){throw safeError(e.message);}
  if(!item||copyTo){if(sourceFresh.get('restock')===false||sourceFresh.get('restockTrips')===false)throw safeError('Wait for the shopping lists to finish syncing, then try again.');if(restockMatches(restockItemsFor(data.restock,input.location),input,recordId).length&&!form.has('separate')){refreshMatches();throw safeError('This item already exists in this list. Cancel to open it, or choose Save as a separate item for a different size or brand.');}}
  if(copyTo)await backend.copyRestock(recordId,item.id,input,item.revision);else if(buyAgain)await backend.buyRestockAgain(recordId,input,revision);else await backend.saveRestock(recordId,input,revision);
  if(gen===generation&&quickDraft&&restockDrafts.get(location)===quickDraft)restockDrafts.delete(location);
  if(gen===generation&&page==='Restock'){restockScreen=input.location==='existing'?'existing':input.location==='shopee'?'shopee':'trip';restockTripId=restockScreen==='trip'?input.location:null;if(restockScreen==='trip')rememberRestockTrip(restockCurrentTrip());if(!item||buyAgain||copyTo)restockTab='needed';restockQuery='';render();}
  return {toastText:copyTo?'Added to the trip. Earlier purchase kept.':buyAgain?'Back in Needed.':'Item saved.'};
 });
 const form=overlay.querySelector('form');if(!form)return;
 function refreshMatches(){const box=form.querySelector('#restock-matches');if(!box)return;const found=restockMatches(restockItemsFor(data.restock,location),{title:form.elements.title.value,category:form.elements.category.value},recordId);box.hidden=!found.length;box.textContent=found.map(i=>`${i.title} · ${i.quantity} · ${i.bought?'Bought':'Needed'}`).join('\n');}
 if(!item||copyTo){for(const name of ['title','category'])form.elements[name].addEventListener('input',()=>{form.elements.separate.checked=false;refreshMatches();});refreshMatches();}
 form.querySelector('[type=submit]').textContent=copyTo?'Add to trip':buyAgain?'Add to Needed':'Save';sheetBaseline=formFingerprint(form);
}

function shopeeItemForm(){
 const id=backend.newRestockId(),gen=generation;
 sheet('Add to cart',
  field('Item name','title','text','','required maxlength="160" autocomplete="off"')+
  field('Shopee link','link','url','','required maxlength="2048" autocapitalize="none" placeholder="Paste a Shopee Malaysia link"'),
  async form=>{
   const link=shopeeLink(form.get('link'));
   await backend.saveRestock(id,{title:form.get('title'),link,location:'shopee',category:'Other',quantity:'1'},null);
   if(gen===generation)showShopeeNeeded();
   return {toastText:'Added to the Shopee list.'};
  });
 const submit=overlay.querySelector('form [type=submit]');
 if(submit)submit.textContent='Add item';
}

function showShopeeNeeded(){
 if(page!=='Restock'||restockScreen!=='shopee')return;
 restockTab='needed';restockQuery='';
 const key='restock:shopee:needed:Other';
 const group=main.querySelector('[data-group="'+key+'"]');
 if(group)group.open=true;
 closingGroups.set(key,true);
 render();
}

function shopeePurchaseForm(item){
 const id=backend.newExpenseId(),today=dayKey();
 const candidates=sortedExpenses(data.expenses.filter(expense=>canLinkPurchaseExpense(data,expense)));
 let matches=[];
 sheet('Record purchase',`<h3 class="shopee-purchase-title">${esc(item.title)}</h3>
  <label class="ols-field">How to record it
   <select name="expenseMode"><option value="new">Create an expense</option>
    <option value="link" ${candidates.length?'':'disabled'}>Link an existing expense</option></select>
  </label>
  <fieldset class="shopee-purchase-fields" data-purchase-new>
   ${field('Amount paid (RM)','amount','text','','required inputmode="decimal" maxlength="10" placeholder="e.g. 29.90"')}
   ${field('Date paid','date','date',today,`required min="1900-01-01" max="${today}"`)}
   <label class="ols-field">Who paid?<select name="paidBy">${data.profiles.map(p=>`<option value="${esc(p.id)}" ${p.id===user.uid?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
   <label class="ols-field">Category<select name="category">${EXPENSE_CATEGORIES.map(c=>`<option ${c==='Household'?'selected':''}>${c}</option>`).join('')}</select></label>
   <div data-purchase-matches hidden>
    <p class="ols-note" role="status">An expense already has this date and amount. Link it above or confirm a separate purchase.</p>
    <label class="checkbox-label"><input type="checkbox" name="separate"> This is a separate purchase</label>
   </div>
  </fieldset>
  <fieldset class="shopee-purchase-fields" data-purchase-link hidden disabled>
   <label class="ols-field">Expense<select name="expenseId" required><option value="">Choose an expense</option>
    ${candidates.map(e=>`<option value="${esc(e.id)}">${esc(`${dateText(e.date)} · ${money(e.amountSen)} · ${e.title} · ${profileName(e.paidBy)}`)}</option>`).join('')}
   </select></label>
   <p class="quiet">The existing expense keeps its amount, date and category.</p>
  </fieldset>`,async form=>{
  const expense=candidates.find(row=>row.id===form.get('expenseId'));
  if(form.get('expenseMode')==='link'&&!expense)throw safeError('Choose an existing expense to link.');
  const request=expense?{expenseId:expense.id,expenseRevision:expense.revision}:
   {expenseId:id,input:Object.fromEntries(form),approvedMatches:form.has('separate')?matches.map(row=>row.id):[]};
  const result=await backend.saveShopeePurchase(item.id,item.revision,request);
  return {toastText:result.created?'Bought. Expense recorded.':'Bought. Expense linked.',
   undo:{kind:'restock',id:item.id,revision:result.revision}};
 });
 const form=overlay.querySelector('form');
 if(!form?.querySelector('[data-purchase-new]'))return;
 const manual=form.querySelector('[data-purchase-new]'),link=form.querySelector('[data-purchase-link]');
 const review=form.querySelector('[data-purchase-matches]');
 form.elements.expenseMode.addEventListener('change',()=>{
  const linking=form.elements.expenseMode.value==='link';
  manual.hidden=manual.disabled=linking;
  link.hidden=link.disabled=!linking;
 });
 const refreshMatches=()=>{
  form.elements.separate.checked=false;
  let fields;
  try{fields=validateExpense({...Object.fromEntries(new FormData(form)),title:item.title});}catch{}
  matches=fields?similarPurchaseExpenses(data.expenses,fields):[];
  review.hidden=!matches.length;
 };
 for(const name of ['amount','date','paidBy','category'])form.elements[name].addEventListener('input',refreshMatches);
 form.querySelector('[type=submit]').textContent='Save purchase';
}

function confirmShopeeUndo(item){
 const gen=generation,expense=data.expenses.find(row=>row.id===item.purchaseExpenseId);
 const keep=keepGeneratedPurchaseExpense(data,item,expense);
 const willRemove=item.purchaseExpenseCreated&&expense&&!expense.removed&&!keep;
 const explanation=willRemove?'The item goes back to Needed and its expense moves to Removed.':
  keep?'This expense was edited or linked to a paid bill. It will stay in Expenses.':
  'The item goes back to Needed. Existing expenses stay as they are.';
 sheet('Undo purchase?',`<h3 class="shopee-purchase-title">${esc(item.title)}</h3><p class="ols-note">${explanation}</p>`,async()=>{
  const result=await backend.undoShopeePurchase(item.id,item.revision,keep);
  if(gen===generation)showShopeeNeeded();
  return {toastText:result.removed?'Back in Needed. Expense removed.':'Back in Needed.'};
 });
 const submit=overlay.querySelector('form [type=submit]');
 if(submit)submit.textContent='Undo purchase';
}

async function markBought(id,bought,expectedRevision){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const item=data.restock.find(item=>item.id===id);if(!item)return;
 if(restockLocation(item)==='shopee'){
  if(expectedRevision!==undefined&&item.revision!==expectedRevision){toast('This Shopee item changed. Open it to try again.');return;}
  if(bought&&!item.bought){shopeePurchaseForm(item);return;}
  if(!bought&&item.purchaseExpenseId){confirmShopeeUndo(item);return;}
 }
 const gen=generation;busy=true;appUpdater?.refresh();
 const undoButton=document.querySelector('[data-action="undo-restock"]');if(undoButton)undoButton.disabled=true;
 try{
  const result=await backend.markRestock(id,bought,myName(),expectedRevision??item.revision);
  if(gen!==generation)return;
  if(overlay.hidden){
   if(!result.changed)toast(bought?'This item is already bought.':'This item is already on our list.');
   else toast(bought?'In the basket ♡':'Back on our list.',bought?{kind:'restock',id,revision:result.revision}:null);
  }
 }catch(error){if(gen===generation&&overlay.hidden)toast(friendlyError(error));}
 finally{if(gen===generation){busy=false;if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}
const currentBill=(id,month)=>billForMonth(data.bills.find(b=>b.id===id),month,data.billRecords.find(r=>r.billId===id&&r.month===month));
const billVersion=b=>({planRevision:b.planRevision,recordRevision:b.recordRevision});
const billKindLabel=kind=>kind==='loan'?'Loan':kind==='statement'?'Credit card statement':'';
const billAmountLabel=kind=>kind==='loan'?'Instalment amount (RM)':kind==='statement'?'Statement amount (RM)':'Amount (RM)';
function billPayAttributes(b,paid){return `data-bill-pay="${esc(b.id)}" data-month="${esc(b.month)}" data-paid="${paid}" data-plan-revision="${b.planRevision}" data-record-revision="${b.recordRevision}"`;}
function billRow(b,{showIcon=false,compact=false}={}){
 const glyph=showIcon?`<span class="journal-bill-icon">${icon('receipt')}</span>`:'';
 const kind=billKindLabel(b.kind),repeat=b.kind==='statement'?'':b.repeat==='monthly'?'Monthly':'Once';
 const payment=b.paymentDate?`Paid ${dateText(b.paymentDate)}`:'Payment date needed';
 const open=`data-bill="${esc(b.id)}" data-month="${esc(b.month)}"`;
 const check=b.paid?`${open} aria-label="View payment for ${esc(b.title)}"`:`${billPayAttributes(b,true)} aria-label="Mark ${esc(b.title)} paid, ${esc(dateText(b.dueDate))}"`;
 return `<div class="ols-row bill-row"><button class="ols-check ${b.paid?'done':''} ${b.repeat==='monthly'?'recurring':''}" ${check}><span class="ols-check-circle">${b.paid?icon('check'):''}</span></button><div class="ols-row-content"><button class="row-open" ${open} aria-label="${b.paid?'View':'Edit'} bill ${esc(b.title)}, ${esc(dateText(b.dueDate))}"><b>${glyph}${esc(b.title)} <span class="bill-amount">${esc(money(b.amountSen))}</span></b>${meta(`Due ${dateText(b.dueDate)}`,kind,repeat)}${compact?'':b.paid?meta(payment):meta(b.dueDate<dayKey()?'Overdue':'Unpaid')}${!compact&&!b.paid&&b.note?`<span class="restock-note">${esc(b.note)}</span>`:''}</button></div>${icon('right')}</div>`;
}
function billsPage(list=billsForMonth(data.bills,data.billRecords,billMonth)){
 const month=monthInfo(billMonth+'-01');
 const isCurrent=billMonth===dayKey().slice(0,7);
 const monthPicker=`<div class="ols-panel bills-month-picker" data-page-swipe="bills"><div class="ols-calendar-head"><button id="bill-previous" class="ols-small-icon" data-bill-step="-1" aria-label="Previous billing month" ${billMonth==='1900-01'?'disabled':''}>‹</button><h2>${esc(month.label)}</h2><button id="bill-next" class="ols-small-icon" data-bill-step="1" aria-label="Next billing month" ${billMonth==='2100-12'?'disabled':''}>›</button></div><div class="calendar-tools"><label>Billing month<input type="month" id="bill-month" aria-label="Billing month" min="1900-01" max="2100-12" value="${billMonth}"></label>${isCurrent?'':'<button class="ols-text-btn" data-action="bills-current">This month</button>'}</div></div>`;
 const header=heading('Bills','',true)+monthPicker;
 if(!list.length){
  return header+`<div class="ols-panel empty-card"><h3>No bills this month</h3></div>`;
 }
 const totals=billTotals(list);
 const summary=`<section class="ols-panel bills-summary" aria-label="Monthly bill totals"><div class="bills-paid-total">${esc(money(totals.paid))}<span>paid of ${esc(money(totals.total))}</span></div><div class="ols-progress" role="progressbar" aria-label="Bill amount paid" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${totals.percent}"><span style="width:${totals.percent}%"></span></div>${meta(`${totals.paidCount} of ${totals.count} bills paid`,`${money(totals.remaining)} remaining`)}</section>`;
 return header+summary+['Unpaid','Paid'].map(group=>{
  const items=list.filter(b=>b.paid===(group==='Paid'));if(!items.length)return '';
  const key=`bills:${billMonth}:${group}`,open=closingGroups.has(key)?closingGroups.get(key):group==='Unpaid'||items.some(item=>!item.paymentDate);
  return `<details class="ols-panel ols-group" data-group="${esc(key)}" ${open?'open':''}><summary><h3>${group}</h3><span>${items.length} ${icon('down')}</span></summary>${items.map(item=>billRow(item)).join('')}</details>`;
 }).join('');
}
function billForm(id,month=billMonth){
 if(phase!=='ready')return;
 const item=id?currentBill(id,month):null;
 if(id&&!item){toast('This bill is not available in that month.');return;}
 if(item?.paid){
  const linked=data.expenses.find(expense=>expense.id===item.linkedExpenseId&&!expense.removed);
  sheet('Paid bill',`<h3>${esc(item.title)}</h3><p class="bill-detail-amount">${esc(money(item.amountSen))}</p>
   ${meta(billKindLabel(item.kind),`Due ${dateText(item.dueDate)}`,item.paymentDate?`Paid ${dateText(item.paymentDate)}`:'Payment date needed')}
   ${item.paidAt?meta(`Marked paid by ${item.paidName||profileName(item.paidBy)}`,timeText(item.paidAt)):''}
   ${item.note?`<p class="list-note">${esc(item.note)}</p>`:''}
   ${!item.paymentDate?'<p class="ols-note completion-note">Confirm when you paid this bill to include it in Finance.</p>':''}
   ${linked?`<p class="ols-note completion-note">Linked expense: ${esc(linked.title)}. Finance counts the payment once.</p>`:''}
   <div class="ols-actions bill-payment-actions"><button class="ols-primary" data-bill-payment="${esc(item.id)}" data-month="${esc(month)}">${item.paymentDate?'Edit payment':'Review payment'}</button>
   <button class="ols-secondary" ${billPayAttributes(item,false)}>Mark unpaid</button></div>`);
  return;
 }
 const original=item||{title:'',note:'',dueDate:month===dayKey().slice(0,7)?dayKey():month+'-01',repeat:'monthly'},recordId=item?.id||backend.newBillId(),expected=item?billVersion(item):null;
 const bounds=item?`min="${month}-01" max="${monthInfo(month+'-01').last}"`:'min="1900-01-01" max="2100-12-31"';
 const statement=original.kind==='statement';
 const typeField=item?(billKindLabel(item.kind)?`<p class="ols-meta">${esc(billKindLabel(item.kind))}</p>`:''):'<label class="ols-field">Bill type<select data-bill-type name="kind"><option value="regular">Regular bill</option><option value="statement">Credit card statement</option><option value="loan">Loan</option></select></label>';
 const repeatField=statement?'':`<label class="ols-field" data-bill-repeat>Repeat<select name="repeat"><option value="none" ${original.repeat==='none'?'selected':''}>Once</option><option value="monthly" ${original.repeat==='monthly'?'selected':''}>Every month</option></select></label>`;
 const scopeField=item&&!statement?'<label class="ols-field">Apply changes to<select name="scope"><option value="month">This month only</option><option value="future">This month and future months</option></select></label><p class="quiet">Earlier months stay as they are. Future months with their own edits or payment records keep those details. To change the repeat, choose This month and future months.</p>':'';
 sheet(item?'Edit bill':'New bill',typeField+field('Bill name','title','text',original.title,'required maxlength="160" autocomplete="off"')+
  field(`<span data-bill-amount-label>${esc(billAmountLabel(original.kind))}</span>`,'amount','text',item?(item.amountSen/100).toFixed(2):'','required inputmode="decimal" maxlength="10" placeholder="e.g. 100.00"')+
  field('Due date','dueDate','date',original.dueDate,`required ${bounds}`)+repeatField+
  `<p class="ols-note" data-statement-help ${statement?'':'hidden'}>Enter the amount on this month’s statement. Add a new bill for the next statement.</p>
   <label class="ols-field">Note<textarea name="note" maxlength="2000">${esc(original.note)}</textarea></label>${scopeField}`+
  (!item?'<p class="quiet" data-regular-bill-help>Monthly bills due on the 29th, 30th or 31st use the last day in shorter months.</p>':''),async form=>{
  const gen=generation,input=Object.fromEntries(form);validateBill({...input,kind:item?.kind??input.kind});
  if(item)await backend.saveBill(recordId,month,input,input.scope||'month',expected);else await backend.createBill(recordId,input);
  if(gen===generation){billMonth=input.dueDate.slice(0,7);if(page==='Bills')render();}
 });
}
function refreshBillType(type){
 const statement=type==='statement',holder=overlay.querySelector('[data-bill-repeat]'),repeat=holder.querySelector('select');
 const previousType=repeat.dataset.previousType||'regular';
 if(previousType!=='statement')repeat.dataset[previousType]=repeat.value;
 if(!statement)repeat.value=repeat.dataset[type]||'monthly';
 repeat.dataset.previousType=type;
 holder.hidden=statement;repeat.disabled=statement;
 overlay.querySelector('[data-bill-amount-label]').textContent=billAmountLabel(type);
 overlay.querySelector('[data-statement-help]').hidden=!statement;
 overlay.querySelector('[data-regular-bill-help]').hidden=statement;
}
function billExpenseOptions(item,date,selected=''){
 const used=new Set(data.billRecords.filter(bill=>bill.paid&&bill.paymentDate&&(bill.billId!==item.id||bill.month!==item.month)).map(bill=>bill.linkedExpenseId));
 const matches=sortedExpenses(data.expenses.filter(expense=>!used.has(expense.id)&&matchingBillExpense(expense,date,item.amountSen)));
 const empty=!date?'Choose a payment date first':matches.length?'No expense linked':'No matching expenses';
 return `<option value="">${empty}</option>`+
  matches.map(expense=>`<option value="${esc(expense.id)}" ${expense.id===selected?'selected':''}>${esc(expense.title)} · ${esc(profileName(expense.paidBy))}</option>`).join('');
}
function billPaymentForm(item,expected=billVersion(item)){
 const reviewing=item.paid,legacy=reviewing&&!item.paymentDate,date=item.paymentDate||(legacy?'':dayKey());
 const reviewTitle=legacy?'Review payment':'Edit payment';
 const lookup=`data-payment-bill="${esc(item.id)}" data-month="${esc(item.month)}"`;
 sheet(reviewing?reviewTitle:'Mark bill paid',`<h3>${esc(item.title)}</h3><p class="bill-detail-amount">${esc(money(item.amountSen))}</p>${meta(`Due ${dateText(item.dueDate)}`)}
  ${legacy?'<p class="ols-note completion-note">Confirm the date you actually paid. Finance will use that date.</p>':''}`+
  field('Payment date','paymentDate','date',date,`required min="1900-01-01" max="${dayKey()}" ${lookup}`)+
  `<label class="ols-field">Matching expense (optional)<select name="linkedExpenseId">${billExpenseOptions(item,date,item.linkedExpenseId)}</select></label>
   <p class="ols-note">If you logged this payment in Expenses, choose it here so Finance counts it once. Matches use the same date and amount.</p>`,async form=>{
  const payment=Object.fromEntries(form),gen=generation;
  const result=reviewing?await backend.saveBillPayment(item.id,item.month,payment,expected):await backend.markBill(item.id,item.month,true,myName(),expected,payment);
  if(gen===generation)closingGroups.set(`bills:${item.month}:Paid`,true);
  return {
   toastText:reviewing?'Payment details saved.':result.changed?'Bill marked paid.':'This bill is already paid.',
   undo:!reviewing&&result.changed?{kind:'bill',id:item.id,month:item.month,planRevision:result.planRevision,recordRevision:result.recordRevision}:null,
   afterClose:render
  };
 });
 const submit=overlay.querySelector('[type="submit"]');if(submit)submit.textContent=reviewing?'Save payment':'Mark paid';
}
async function payBill(id,month,paid,expected){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const item=currentBill(id,month);if(!item)return;
 if(paid){if(item.paid)billForm(id,month);else billPaymentForm(item,expected);return;}
 const gen=generation,owned=overlay.hidden?null:activeSheetId,buttons=owned!==null?[...overlay.querySelectorAll('button')]:[];
 busy=true;if(owned!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}appUpdater?.refresh();
 const undoButton=document.querySelector('[data-action="undo-bill"]');if(undoButton)undoButton.disabled=true;
 const closeOwned=()=>{if(owned!==null&&activeSheetId===owned){sheetBusy=false;closeSheet(owned);}};
 try{
  const result=await backend.markBill(id,month,false,myName(),expected||billVersion(item));
  if(gen!==generation)return;
  closeOwned();
  if(overlay.hidden)toast(result.changed?'Bill marked unpaid.':'This bill is already unpaid.');
 }catch(e){if(gen===generation){closeOwned();if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===owned)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}

function noteLinkMarkup(link){
 return `<a class="note-link" href="${esc(link.href)}" target="_blank" rel="noopener noreferrer">${esc(link.label)} <span aria-hidden="true">↗</span></a>`;
}
function noteBodyMarkup(body){
 const text=String(body??'');
 let cursor=0,result='';
 for(const link of findNoteLinks(text)){
  result+=esc(text.slice(cursor,link.start))+noteLinkMarkup(link);
  cursor=link.end;
 }
 return result+esc(text.slice(cursor));
}
function noteTextPreview(body,links){
 if(!links.length)return body.trim();
 let cursor=0,result='',prose='';
 for(const link of links){
  const before=body.slice(cursor,link.start);
  result+=before+link.label;
  prose+=before;
  cursor=link.end;
 }
 const tail=body.slice(cursor);
 return /[^\s\p{P}]/u.test(prose+tail)?(result+tail).trim():'';
}
function noteCard(n,match=null){
 const activity=noteActivity(n,data.noteItems),count=checklistSummary(data.noteItems,n.id);
 const body=String(n.body??''),links=findNoteLinks(body);
 const preview=n.type==='checklist'
  ? noteItemsFor(data.noteItems,n.id).filter(i=>!i.removed&&!i.done).slice(0,3).map(i=>i.text).join('\n')
  : noteTextPreview(body,links);
 const updated=meta(`Updated by ${profileName(activity.updatedBy||n.createdBy)}`,timeText(activity.updatedAt||n.createdAt));
 const open=`<button class="${links.length?'note-card-open':'ols-panel note-card'}" data-note="${esc(n.id)}" data-swipe-tap aria-label="Open note ${esc(n.title)}"><div class="savings-title"><span class="ols-icon-tile">${icon(n.type==='checklist'?'tasks':'note')}</span><h3>${esc(n.title)}</h3>${icon('right')}</div>${meta(n.type==='checklist'?`${count.done}/${count.total} done`:'Text note',n.pinned?'Pinned':'',n.removed?'Removed':'')}${match?.item?`<p class="note-match">Matching ${match.item.removed?'removed ':''}item: ${esc(match.item.text.slice(0,240))}</p>`:''}${preview?`<p class="note-preview">${esc(preview.slice(0,240))}</p>`:''}${links.length?'':updated}</button>`;
 if(!links.length)return open;
 const previews=[...new Map(links.map(link=>[link.href,link])).values()].slice(0,3);
 return `<article class="ols-panel note-card note-card-linked">${open}<div class="note-links">${previews.map(noteLinkMarkup).join('')}</div><div class="note-updated">${updated}</div></article>`;
}
function noteItemRow(item,showNote=false){const n=data.notes.find(n=>n.id===item.noteId);return `<div class="ols-row"><button class="ols-check ${item.done?'done':''}" data-note-check="${esc(item.id)}" data-value="${!item.done}" data-revision="${item.revision}" aria-label="${item.done?'Untick':'Tick'} ${esc(item.text)}" aria-pressed="${!!item.done}" ${item.removed||!n||n.removed?'disabled':''}><span class="ols-check-circle">${item.done?icon('check'):''}</span></button><button class="row-open ols-row-content" data-note-item="${esc(item.id)}" aria-label="View checklist item ${esc(item.text)}"><b class="${item.done?'ols-done-title':''}">${esc(item.text)}</b>${meta(item.removed?'Removed':item.done?'Done':'To do',n?.removed?'Note removed':'',showNote?n?.title:'')}${item.done?meta(`${item.completedName||profileName(item.completedBy)} completed`,timeText(item.completedAt)):''}</button>${icon('right')}</div>`;}
function noteGroup(label,key,items,row,open=false){return items.length?`<details class="ols-panel ols-group" data-group="${esc(key)}" ${(closingGroups.has(key)?closingGroups.get(key):open)?'open':''}><summary><h3>${esc(label)}</h3><span>${items.length} ${icon('down')}</span></summary>${items.map(item=>row(item)).join('')}</details>`:'';}
const visibleNotes=()=>filterNotes(data.notes,data.noteItems,{query:noteQuery,type:noteType});
function adjacentNotes(){
 const active=visibleNotes().filter(note=>!note.removed),index=active.findIndex(note=>note.id===noteId);
 return index<0?[]:[active[index-1],active[index+1]];
}
function stepNote(direction){
 const next=adjacentNotes()[direction===1?1:0];
 if(!next)return;
 noteId=next.id;
 render();main.scrollTop=0;
}
function notesPage(){
 const n=data.notes.find(n=>n.id===noteId);
 if(n){const items=noteItemsFor(data.noteItems,n.id),active=items.filter(i=>!i.removed),count=checklistSummary(items,n.id);
  const [previous,next]=adjacentNotes(),canStep=!!(previous||next);
  const pager=canStep?`<nav class="note-pager" aria-label="Browse notes">
   <button id="note-prev" class="ols-text-btn" data-note-step="-1" ${previous?'':'disabled'}>‹ Previous note</button>
   <button id="note-next" class="ols-text-btn" data-note-step="1" ${next?'':'disabled'}>Next note ›</button>
  </nav>`:'';
  return backButton()+heading(n.title,n.removed?'A note set aside. Everything is still here.':n.type==='checklist'?'One little thing at a time.':'The things we don’t want to forget.')+`<section class="ols-panel note-detail" ${canStep?'data-page-swipe="note"':''}>${meta(n.type==='checklist'?`${count.done}/${count.total} done`:'Text note',n.pinned?'Pinned':'',`Edited by ${profileName(n.updatedBy||n.createdBy)}`)}${n.body?`<div class="note-body">${noteBodyMarkup(n.body)}</div>`:''}${pager}${n.removed?`<p class="ols-note completion-note">Removed by ${esc(n.removedName||profileName(n.removedBy))} · ${esc(timeText(n.removedAt))}. Restore keeps the original ticks and pin. Items removed separately stay removed.</p>`:`<div class="wish-actions"><button class="ols-primary" data-edit-note="${esc(n.id)}">Edit note</button><button class="ols-secondary" data-note-pin="${esc(n.id)}" data-value="${!n.pinned}" data-revision="${n.revision}">${n.pinned?'Unpin note':'Pin note'}</button></div>`}<button class="ols-text-btn event-state" data-note-remove="${esc(n.id)}" data-entity="note" data-value="${!n.removed}" data-revision="${n.revision}">${n.removed?'Restore note':'Remove note'}</button></section>${n.type==='checklist'?`<div class="ols-section-title"><h2>Our checklist</h2></div>${!active.length?'<div class="ols-panel"><p class="ols-note">No active items yet. Add the little things we need to remember.</p></div>':!active.some(i=>!i.done)?'<div class="ols-panel"><p class="ols-note">All checked off. A little less on our minds ♡</p></div>':''}${noteGroup('To do',`note-todo:${n.id}`,active.filter(i=>!i.done),noteItemRow,true)}${noteGroup('Done',`note-done:${n.id}`,active.filter(i=>i.done),noteItemRow)}${noteGroup('Removed items',`note-removed-items:${n.id}`,items.filter(i=>i.removed),noteItemRow)}`:''}`;
 }
 const list=visibleNotes(),active=list.filter(n=>!n.removed),pinned=active.filter(n=>n.pinned),other=active.filter(n=>!n.pinned),removed=list.filter(n=>n.removed);
 const narrowed=!!noteQuery.trim()||noteType!=='all',card=n=>noteCard(n,noteMatch(n,data.noteItems,noteQuery));
 return heading('Planner')+`<label class="ols-search list-search">${icon('search')}<input id="notes-search" type="search" placeholder="Search our notes" aria-label="Search our notes" maxlength="160" value="${esc(noteQuery)}" autocomplete="off"></label><div class="ols-pills" aria-label="Note type">${[['all','All'],['text','Text'],['checklist','Checklists']].map(([v,n])=>`<button id="notes-type-${v}" data-note-type="${v}" class="${noteType===v?'active':''}" aria-pressed="${noteType===v}">${n}</button>`).join('')}</div><div class="planner-list">`+(!list.length&&narrowed?'<div class="ols-panel empty-card"><p class="ols-note">No matching notes.</p><button class="ols-text-btn" data-action="clear-note-search">Clear search & filters</button></div>':!data.notes.some(n=>!n.removed)&&!narrowed?`<div class="ols-panel empty-card">${icon('note')}<h3>No notes yet</h3></div>`:'')+noteGroup('Pinned','notes-pinned',pinned,card,true)+noteGroup('All other notes','notes-other',other,card,true)+noteGroup('Removed notes','notes-removed',removed,card)+'</div>';
}
function memoryCard(m){return `<button class="ols-panel memory-card" data-memory="${esc(m.id)}" aria-label="Open memory ${esc(m.caption||dateText(m.date))}">${photoMarkup(m.photo,m.caption||'Our memory','memory-thumb')}<span class="memory-card-copy"><b>${esc(m.caption||'A little moment')}</b>${meta(dateText(m.date),m.removed?'Removed':'')}</span></button>`;}
function albumRow(a){const count=data.memories.filter(m=>m.albumId===a.id&&!m.removed).length;return `<button class="ols-panel ols-menu album-row" data-album="${esc(a.id)}"><span class="ols-icon-tile">${icon('images')}</span><span><b>${esc(a.name)}</b>${meta(`${count} ${count===1?'memory':'memories'}`,a.removed?'Removed album':'',a.showInBaby===true?'Baby album':'')}</span>${icon('right')}</button>`;}
function memoriesPage(){
 const m=data.memories.find(m=>m.id===memoryId),album=data.albums.find(a=>a.id===(m?m.albumId:memoryAlbum));
 if(m)return backButton()+heading('Memory',dateText(m.date))+`<section class="ols-panel memory-detail"><button class="photo-open" data-memory-photo="${esc(m.id)}" aria-label="Open full photo">${photoMarkup(m.photo,m.caption||'Our memory','memory-full')}</button>${m.caption?`<p class="note-body memory-caption">${esc(m.caption)}</p>`:''}${meta(`Added by ${profileName(m.createdBy)}`,dateText(m.date))}${album?`<button class="ols-text-btn" data-album="${esc(album.id)}">${icon('images')} ${esc(album.name)}${album.removed?' · Removed album':''}</button>`:'<p class="quiet">Without album</p>'}${m.removed?`<p class="ols-note completion-note">Removed by ${esc(m.removedName||profileName(m.removedBy))} · ${esc(timeText(m.removedAt))}. Your photo, caption, date and album are kept for Restore.</p>`:`<div class="wish-actions"><button class="ols-primary" data-edit-memory="${esc(m.id)}">Edit memory</button></div>`}<button class="ols-text-btn event-state" data-memory-remove="${esc(m.id)}" data-entity="memory" data-value="${!m.removed}" data-revision="${m.revision}">${m.removed?'Restore memory':'Remove memory'}</button></section>`;
 const list=sortedMemories(data.memories).filter(m=>(memoryAlbum==='all'||(memoryAlbum==='unfiled'?!m.albumId:m.albumId===memoryAlbum))&&memoryMatch(m,data.albums,memoryQuery));
 const active=list.filter(m=>!m.removed),removed=list.filter(m=>m.removed);
 const showFilters=data.memories.some(m=>!m.removed)||memoryAlbum!=='all'||!!memoryQuery.trim();
 const pills=[['all','All memories'],['unfiled',`Without album (${data.memories.filter(m=>!m.albumId&&!m.removed).length})`],...sortedAlbums(data.albums).filter(a=>!a.removed||a.id===memoryAlbum).map(a=>[a.id,a.name+(a.removed?' · Removed':'')])];
 const groups=memoryGroups(active).map(([month,items])=>{
  const label=monthInfo(month+'-01').label,id='memory-month-'+month;
  return `<section class="memory-month" aria-labelledby="${id}"><h2 id="${id}">${esc(label)}</h2><div class="memory-grid">${items.map(memoryCard).join('')}</div></section>`;
 }).join('');
 return heading('Memories','',true)+`<div class="memory-tools"><button class="ols-text-btn" data-action="manage-albums">Manage albums</button></div>${showFilters?`<div class="ols-pills memory-pills" aria-label="Filter memories by album">${pills.map(([id,name])=>`<button data-memory-filter="${esc(id)}" class="${memoryAlbum===id?'active':''}" aria-pressed="${memoryAlbum===id}">${esc(name)}</button>`).join('')}</div><label class="ols-search list-search">${icon('search')}<input id="memories-search" type="search" placeholder="Search our memories" aria-label="Search our memories" maxlength="160" value="${esc(memoryQuery)}" autocomplete="off"></label>`:''}${album?`<section class="ols-panel album-heading"><h2>${esc(album.name)}</h2>${album.removed?'<p class="ols-note">This album is set aside. Its memories still appear in All memories. Restore brings back this grouping.</p>':`<button class="ols-text-btn" data-edit-album="${esc(album.id)}">Edit album</button>`}<button class="ols-text-btn" data-memory-remove="${esc(album.id)}" data-entity="album" data-value="${!album.removed}" data-revision="${album.revision}">${album.removed?'Restore album':'Remove album'}</button></section>`:''}${!active.length?`<div class="ols-panel empty-card">${icon('images')}<h3>${memoryQuery.trim()?'No matching memories':memoryAlbum==='unfiled'?'No photos without an album':'No memories yet'}</h3><p class="ols-note">${memoryQuery.trim()?'Try a caption, album name or date.':memoryAlbum==='unfiled'?'Photos without an album will appear here. Open All memories to see your other photos.':'Add a photo to start the gallery.'}</p>${memoryQuery.trim()?'<button class="ols-text-btn" data-action="clear-memory-search">Clear search & filters</button>':memoryAlbum==='unfiled'?'<button class="ols-primary" data-action="clear-memory-search">View all memories</button>':''}</div>`:''}${groups}${removed.length?`<details class="ols-panel ols-group" data-group="memories-removed" ${closingGroups.get('memories-removed')?'open':''}><summary><h3>Removed memories</h3><span>${removed.length} ${icon('down')}</span></summary><div class="memory-grid">${removed.map(memoryCard).join('')}</div></details>`:''}`;
}
function captureMemoriesContext(){
 if(page!=='Memories'||memoryId)return;
 const top=main.getBoundingClientRect?.().top||0,anchor=[...main.querySelectorAll('[data-memory]')].find(el=>el.getBoundingClientRect().bottom>top);
 memoriesListContext={scroll:main.scrollTop,anchor:anchor?.dataset.memory||null,offset:anchor?anchor.getBoundingClientRect().top-top:0};
}
function restoreMemoriesContext(){
 main.scrollTop=memoriesListContext.scroll;
 const anchor=[...main.querySelectorAll('[data-memory]')].find(el=>el.dataset.memory===memoriesListContext.anchor);
 if(anchor)main.scrollTop+=anchor.getBoundingClientRect().top-main.getBoundingClientRect().top-memoriesListContext.offset;
}
function openMemory(id){visitPage('Memories',{memoryId:id});}
function albumsSheet(){
 const albums=sortedAlbums(data.albums),active=albums.filter(a=>!a.removed),removed=albums.filter(a=>a.removed);
 sheet('Our albums',`<button class="ols-primary" data-action="new-album">${icon('plus')} New album</button><p class="quiet">Open an album to rename it or set it aside. Photos stay in All memories.</p>${active.map(albumRow).join('')||'<p class="ols-note">Our first album is waiting for a name.</p>'}${removed.length?`<details class="ols-group"><summary><h3>Removed albums</h3><span>${removed.length} ${icon('down')}</span></summary>${removed.map(albumRow).join('')}</details>`:''}`);
}
function albumForm(id){
 if(phase!=='ready')return;
 const a=data.albums.find(a=>a.id===id);if(id&&(!a||a.removed)){toast('Restore this album before editing it.');return;}
 const recordId=a?.id||backend.newAlbumId(),revision=a?.revision??null,show=a?a.showInBaby===true:page==='Baby'&&babyTab==='albums';let owner;
 sheet(a?'Edit album':'New album',field('Album name','name','text',a?.name||'','required maxlength="80" autocomplete="off" placeholder="e.g. Our weekends"')+`<label class="ols-field">Show in Baby<select name="showInBaby"><option value="true" ${show?'selected':''}>Yes</option><option value="false" ${!show?'selected':''}>No</option></select></label><p class="quiet">The same album stays in Memories. Turning this off only hides it from Baby. Renaming changes its name in both places.</p>`,async form=>{
  const gen=generation,input={name:form.get('name'),showInBaby:form.get('showInBaby')==='true'};validateAlbum(input);await backend.saveAlbum(recordId,input,revision);
  if(gen===generation&&activeSheetId===owner){
   if(page==='Memories'){memoryAlbum=recordId;memoryId=null;memoryQuery='';memoriesListContext={scroll:0,anchor:null,offset:0};}
   if(page==='Baby')babyAlbumQuery='';
   render();main.scrollTop=0;
  }
 });owner=activeSheetId;
}
function useBabyAlbum(){
 const choices=sortedAlbums(data.albums).filter(a=>!a.removed&&a.showInBaby!==true),revisions=new Map(choices.map(a=>[a.id,a.revision]));let owner;
 if(!choices.length){sheet('Choose an existing album','<p class="ols-note">All available albums are already in Baby, or there are none yet. You can create a new Baby album.</p><button class="ols-primary" data-action="new-album">New baby album</button>');return;}
 sheet('Choose an existing album',`<label class="ols-field">Album<select name="albumId" required><option value="">Choose an album</option>${choices.map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></label><p class="quiet">This shows the whole album in Baby. It stays in Memories, and no photos are copied or uploaded again.</p>`,async form=>{
  const id=form.get('albumId');if(!revisions.has(id))throw safeError('Choose an available album.');const gen=generation;
  await backend.setAlbumBaby(id,true,revisions.get(id));
  if(gen===generation&&activeSheetId===owner&&page==='Baby'){babyAlbumQuery='';render();}
 });owner=activeSheetId;
}
function babyAlbumCard({album:a,count,cover}){
 return `<button class="ols-panel baby-album-card" data-album="${esc(a.id)}" aria-label="Open baby album ${esc(a.name)}">${cover?photoMarkup(cover.photo,a.name,'baby-album-cover'):`<span class="baby-album-empty">${icon('images')}</span>`}<span class="baby-album-info"><b>${esc(a.name)}</b>${meta(`${count} ${count===1?'photo':'photos'}`,a.removed?'Removed album':'')}${icon('right')}</span></button>`;
}
function babyAlbumsPage(){
 const rows=babyAlbumCards(data.albums,data.memories,babyAlbumQuery),active=rows.filter(r=>!r.album.removed),removed=rows.filter(r=>r.album.removed),search=!!babyAlbumQuery.trim();
 return `<div class="ols-section-title"><h2>Little albums</h2><button class="ols-text-btn" data-action="use-baby-album">Use existing album</button></div><p class="ols-note">Our baby’s moments, kept together. These albums are shared with Memories.</p><label class="ols-search list-search">${icon('search')}<input id="baby-album-search" type="search" placeholder="Search albums & captions" aria-label="Search baby albums" maxlength="160" value="${esc(babyAlbumQuery)}" autocomplete="off"></label>${active.length?`<div class="baby-album-grid">${active.map(babyAlbumCard).join('')}</div>`:`<section class="ols-panel empty-card">${icon('images')}<h3>${search?'No matching albums':'A home for little moments'}</h3><p class="ols-note">${search?'Try an album name, caption or date.':'Create an album, or choose one you already keep in Memories.'}</p>${search?'<button class="ols-text-btn" data-action="clear-baby-album-search">Clear search</button>':''}</section>`}${removed.length?`<details class="ols-panel ols-group" data-group="baby-albums-removed${search?'-search':''}" ${(closingGroups.has('baby-albums-removed'+(search?'-search':''))?closingGroups.get('baby-albums-removed'+(search?'-search':'')):search)?'open':''}><summary><h3>Removed baby albums</h3><span>${removed.length} ${icon('down')}</span></summary><div class="baby-album-grid">${removed.map(babyAlbumCard).join('')}</div></details>`:''}<p class="footer-note">Same photos, one shared home.</p>`;
}
function memoryForm(id){
 if(phase!=='ready')return;
 const m=data.memories.find(m=>m.id===id);if(id&&(!m||m.removed)){toast('Restore this memory before editing.');return;}
 const initialAlbum=m?.albumId||(!m&&data.albums.some(a=>a.id===memoryAlbum&&!a.removed)?memoryAlbum:null);
 const choices=sortedAlbums(data.albums).filter(a=>!a.removed||a.id===initialAlbum),recordId=m?.id||backend.newMemoryId(),revision=m?.revision??null;let owner,editor;
 sheet(m?'Edit memory':'New memory',`<div id="photo-editor"></div>`+field('Date of this memory','date','date',m?.date||dayKey(),`required min="1900-01-01" max="${dayKey()}"`)+`<label class="ols-field">Caption (optional)<textarea name="caption" rows="3" maxlength="2000" placeholder="What made this moment ours?">${esc(m?.caption||'')}</textarea></label><label class="ols-field">Album<select name="albumId"><option value="">Without album</option>${choices.map(a=>`<option value="${esc(a.id)}" ${a.id===initialAlbum?'selected':''}>${esc(a.name)}${a.removed?' · Removed album':''}</option>`).join('')}</select></label><p class="quiet">One photo per memory. We save a smaller copy, up to 1,600 pixels, so keep your original in Photos. Changes are shared when you Save.</p>`,async form=>{
  const gen=generation,input=validateMemoryDetails(Object.fromEntries(form));checkMemoryAlbum(input,m,data.albums.find(a=>a.id===input.albumId));input.photo=await editor.value();validateMemory(input);
  if(gen!==generation)throw safeError('Your sign-in changed.');await backend.saveMemory(recordId,input,revision);
  if(gen===generation&&activeSheetId===owner&&page==='Memories'){memoryId=recordId;render();main.scrollTop=0;}
 });owner=activeSheetId;editor=mountPhotoEditor(document.getElementById('photo-editor'),m?.photo,'memory',media);sheetCleanup=()=>editor.dispose();sheetBaseline=formFingerprint(overlay.querySelector('form'));
}
function confirmMemoryRemoval(entity,id,revision){
 const item=(entity==='album'?data.albums:data.memories).find(x=>x.id===id);if(!item)return;
 sheet(`Remove this ${entity}?`,`<h3>${esc(entity==='album'?item.name:item.caption||dateText(item.date))}</h3><p class="ols-note completion-note">${entity==='album'?'The album will be set aside. Its photos stay in All memories. Restore brings back the album with its grouping.':'Your photo, caption, date and album will stay in Removed memories.'} Use Undo now or Restore later.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-memory="${esc(id)}" data-entity="${entity}" data-revision="${revision}">Remove ${entity}</button></div>`);
}
async function removeMemory(entity,id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const gen=generation,owned=overlay.hidden?null:activeSheetId,buttons=owned!==null?[...overlay.querySelectorAll('button')]:[];
 busy=true;if(owned!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}appUpdater?.refresh();
 const undoButton=document.querySelector('[data-action="undo-memory"]');if(undoButton)undoButton.disabled=true;
 const closeOwned=()=>{if(owned!==null&&activeSheetId===owned){sheetBusy=false;closeSheet(owned);}};
 try{
  const result=await backend.setMemoryRemoved(entity,id,removed,myName(),revision);
  if(gen!==generation)return;closeOwned();
  if(overlay.hidden)toast(result.changed?(removed?'Set aside, with our moments kept safe.':'Back with our memories.'):'This record already has that status.',result.changed&&removed?{kind:'memory',entity,id,revision:result.revision}:null);
 }catch(e){if(gen===generation){closeOwned();if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===owned)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}
function recipeCard(r){return `<button class="ols-panel note-card recipe-card" data-recipe="${esc(r.id)}" aria-label="Open recipe ${esc(r.title)}">${photoMarkup(r.photo,r.title)}<div class="savings-title"><span class="ols-icon-tile">${icon('recipe')}</span><h3>${esc(r.title)}</h3>${icon('right')}</div>${meta(`${r.ingredients.length} ingredients`,`${r.steps.length} steps`,r.removed?'Removed':'')}${r.note?`<p class="recipe-preview">${esc(r.note.slice(0,150))}${r.note.length>150?'…':''}</p>`:''}${meta(`Updated by ${profileName(r.updatedBy||r.createdBy)}`,timeText(r.updatedAt||r.createdAt))}</button>`;}
function recipesPage(){
 const r=data.recipes.find(r=>r.id===recipeId);
 if(r)return backButton()+heading(r.title,r.removed?'A recipe set aside. The good bits are still here.':'Something good to make together.')+`<section class="ols-panel recipe-detail">${r.photo?`<button class="photo-open" data-recipe-photo="${esc(r.id)}" aria-label="Open full photo">${photoMarkup(r.photo,r.title,'recipe-photo detail-photo')}</button>`:''}${meta(`${r.ingredients.length} ingredients`,`${r.steps.length} steps`,`Edited by ${profileName(r.updatedBy||r.createdBy)}`)}${r.removed?`<p class="ols-note completion-note">Removed by ${esc(r.removedName||profileName(r.removedBy))} · ${esc(timeText(r.removedAt))}. Restore brings back the ingredients, steps, note and photo.</p>`:`<div class="wish-actions"><button class="ols-primary" data-edit-recipe="${esc(r.id)}">Edit recipe</button></div>`}<button class="ols-text-btn event-state" data-recipe-remove="${esc(r.id)}" ${r.purging?'disabled':''} data-value="${!r.removed}" data-revision="${r.revision}">${r.removed?'Restore recipe':'Remove recipe'}</button>${r.purging?'<p class="cleanup-warning">Deletion started but has not finished. Use Finish permanent deletion to retry.</p>':''}${permanentButton('recipe',r)}</section><section class="ols-panel recipe-content"><h2>Ingredients</h2><ul class="recipe-ingredients">${r.ingredients.map(line=>`<li>${esc(line)}</li>`).join('')}</ul></section><section class="ols-panel recipe-content"><h2>Steps</h2><ol class="recipe-steps">${r.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol></section>${r.note?`<section class="ols-panel recipe-content"><h2>Note</h2><div class="note-body">${esc(r.note)}</div></section>`:''}`;
 const list=sortedRecipes(data.recipes).filter(r=>recipeMatch(r,recipeQuery)),active=list.filter(r=>!r.removed),removed=list.filter(r=>r.removed);
 return heading('Recipes','',true)+`<label class="ols-search list-search">${icon('search')}<input id="recipes-search" type="search" placeholder="Search our recipes" aria-label="Search our recipes" maxlength="160" value="${esc(recipeQuery)}" autocomplete="off"></label><p class="quiet">Find a title, ingredient, step or note.</p>`+(!list.length&&recipeQuery.trim()?'<div class="ols-panel empty-card"><h3>No matching recipes</h3><p class="ols-note">Try another ingredient or a different word.</p><button class="ols-text-btn" data-action="clear-recipe-search">Clear search</button></div>':!data.recipes.some(r=>!r.removed)&&!recipeQuery.trim()?`<div class="ols-panel empty-card">${icon('recipe')}<h3>A little taste of home</h3><p class="ols-note">Keep our favourite ingredients, steps and little cooking notes together.</p></div>`:'')+noteGroup('Our recipes','recipes-active',active,recipeCard,true)+noteGroup('Removed recipes','recipes-removed',removed,recipeCard)+'<p class="footer-note">Our recipes and photos, kept together.</p>';
}
function captureRecipesContext(){
 if(page!=='Recipes'||recipeId)return;
 const top=main.getBoundingClientRect?.().top||0,anchor=[...main.querySelectorAll('[data-recipe]')].find(el=>el.getBoundingClientRect().bottom>top);
 recipesListContext={scroll:main.scrollTop,anchor:anchor?.dataset.recipe||null,offset:anchor?anchor.getBoundingClientRect().top-top:0};
}
function restoreRecipesContext(){
 main.scrollTop=recipesListContext.scroll;
 const anchor=[...main.querySelectorAll('[data-recipe]')].find(el=>el.dataset.recipe===recipesListContext.anchor);
 if(anchor)main.scrollTop+=anchor.getBoundingClientRect().top-main.getBoundingClientRect().top-recipesListContext.offset;
}
function openRecipe(id){visitPage('Recipes',{recipeId:id});}
function showRecipesList(){ensureNavigation()?.back(()=>navigate('Recipes'));}
function recipeForm(id){
 if(phase!=='ready')return;
 const r=id?data.recipes.find(r=>r.id===id):null;if(id&&(!r||r.removed)){toast('Restore this recipe before editing.');return;}
 const recordId=r?.id||backend.newRecipeId(),revision=r?.revision??null;let owner,editor;
 sheet(r?'Edit recipe':'New recipe',`<div id="photo-editor"></div>`+field('Recipe name','title','text',r?.title||'','required maxlength="160" autocomplete="off"')+`<label class="ols-field">Ingredients<textarea name="ingredients" rows="5" maxlength="10000" required placeholder="2 eggs&#10;1 tbsp butter&#10;A pinch of salt">${esc(r?.ingredients.join('\n')||'')}</textarea><small>One ingredient per line. Include quantities if you like.</small></label><label class="ols-field">Steps<textarea class="recipe-editor" name="steps" rows="7" maxlength="30000" required placeholder="Beat the eggs with salt.&#10;Warm the butter in a pan.&#10;Add the eggs and stir gently.">${esc(r?.steps.join('\n')||'')}</textarea><small>One step per line. We’ll add the step numbers; blank lines are skipped.</small></label><label class="ols-field">A little note (optional)<textarea name="note" rows="3" maxlength="5000" placeholder="Our favourite tweaks, or something to remember…">${esc(r?.note||'')}</textarea></label><p class="quiet">Either of us can edit this recipe. Your photo changes are saved with the recipe.</p>`,async form=>{
  const gen=generation,input=Object.fromEntries(form);validateRecipe(input);input.photo=await editor.value();if(gen!==generation)throw safeError('Your sign-in changed.');await backend.saveRecipe(recordId,input,revision);
  if(gen===generation&&activeSheetId===owner&&page==='Recipes'){recipeId=recordId;render();main.scrollTop=0;}
 });owner=activeSheetId;editor=mountPhotoEditor(document.getElementById('photo-editor'),r?.photo,'recipe',media);sheetCleanup=()=>editor.dispose();sheetBaseline=formFingerprint(overlay.querySelector('form'));
}
function confirmRecipeRemoval(id,revision){
 const r=data.recipes.find(r=>r.id===id);if(!r)return;
 sheet('Remove this recipe?',`<h3>${esc(r.title)}</h3><p class="ols-note completion-note">Keep this recipe in Removed, with all its ingredients, steps, note and photo. Use Undo now or Restore later.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-recipe="${esc(id)}" data-revision="${revision}">Remove recipe</button></div>`);
}
async function removeRecipe(id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const gen=generation,owned=overlay.hidden?null:activeSheetId,buttons=owned!==null?[...overlay.querySelectorAll('button')]:[];
 busy=true;if(owned!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}appUpdater?.refresh();
 const undoButton=document.querySelector('[data-action="undo-recipe"]');if(undoButton)undoButton.disabled=true;
 const closeOwned=()=>{if(owned!==null&&activeSheetId===owned){sheetBusy=false;closeSheet(owned);}};
 try{
  const result=await backend.setRecipeRemoved(id,removed,myName(),revision);
  if(gen!==generation)return;closeOwned();
  if(overlay.hidden)toast(result.changed?(removed?'Set aside for now.':'Back in our little kitchen.'): 'This recipe already has that status.',result.changed&&removed?{kind:'recipe',id,revision:result.revision}:null);
 }catch(e){if(gen===generation){closeOwned();if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===owned)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}

function captureNotesContext(){
 if(page!=='Notes'||noteId)return;
 const top=main.getBoundingClientRect?.().top||0;
 const anchor=[...main.querySelectorAll('[data-note]')].find(el=>el.getBoundingClientRect().bottom>top);
 notesListContext={scroll:main.scrollTop,anchor:anchor?.dataset.note||null,offset:anchor?anchor.getBoundingClientRect().top-top:0};
}
function restoreNotesContext(){
 main.scrollTop=notesListContext.scroll;
 const anchor=[...main.querySelectorAll('[data-note]')].find(el=>el.dataset.note===notesListContext.anchor);
 if(anchor)main.scrollTop+=anchor.getBoundingClientRect().top-main.getBoundingClientRect().top-notesListContext.offset;
}
function openNote(id){visitPage('Notes',{noteId:id});}
function showNotesList(){ensureNavigation()?.back(()=>navigate('Notes'));}

function noteForm(id){
 if(phase!=='ready')return;
 const n=id?data.notes.find(n=>n.id===id):null;if(id&&(!n||n.removed)){toast('Restore this note before editing.');return;}
 const recordId=n?.id||backend.newNoteId(),revision=n?.revision??null;
 sheet(n?'Edit note':'New note',field('Title','title','text',n?.title||'','required maxlength="160" autocomplete="off"')+(n?`<input type="hidden" name="type" value="${esc(n.type)}"><p class="quiet">${n.type==='checklist'?'Checklist':'Text note'}</p>`:'<label class="ols-field">Type<select name="type"><option value="text">Text note</option><option value="checklist">Checklist</option></select></label>')+`<label class="ols-field">Note or introduction<textarea class="note-editor" name="body" maxlength="10000" rows="7" placeholder="A thought, a plan, something to remember…">${esc(n?.body||'')}</textarea></label><p class="quiet">For a checklist, save the note first, then add its items. Either of us can edit this note.</p>`,async form=>{
  const gen=generation,input=Object.fromEntries(form);validateNote(input);await backend.saveNote(recordId,input,revision);if(gen===generation){noteId=recordId;if(page==='Notes')render();}
 });
}
function noteItemForm(parentId,id){
 if(phase!=='ready')return;
 const n=data.notes.find(n=>n.id===parentId),item=id?data.noteItems.find(i=>i.id===id):null;
 if(!n||n.removed||n.type!=='checklist'||(id&&(!item||item.removed||item.noteId!==parentId))){toast('Restore this checklist and item before editing.');return;}
 const recordId=item?.id||backend.newNoteItemId(),revision=item?.revision??null;
 sheet(item?'Edit checklist item':'Add checklist item',`<p class="ols-note">${esc(n.title)}</p>`+field('Item','text','text',item?.text||'','required maxlength="300" autocomplete="off"')+'<p class="quiet">A tick stays ticked when you edit its wording.</p>',async form=>{const input=Object.fromEntries(form);validateNoteItem(input);await backend.saveNoteItem(recordId,parentId,input,revision);});
}
function noteItemDetail(id){
 const item=data.noteItems.find(i=>i.id===id);if(!item){toast('This item is no longer available.');return;}const n=data.notes.find(n=>n.id===item.noteId);
 sheet('A little thing to remember',`<h3>${esc(item.text)}</h3>${meta(n?.title,item.done?'Done':'To do')}${item.done?meta(`${item.completedName||profileName(item.completedBy)} completed`,timeText(item.completedAt)):''}${item.removed?`<p class="ols-note completion-note">Removed by ${esc(item.removedName||profileName(item.removedBy))} · ${esc(timeText(item.removedAt))}. Restore keeps its previous tick.</p>`:''}${n&&!n.removed?`${!item.removed?`<button class="ols-primary" data-edit-note-item="${esc(id)}">Edit item</button>`:''}<button class="ols-secondary event-state" data-note-remove="${esc(id)}" data-entity="item" data-value="${!item.removed}" data-revision="${item.revision}">${item.removed?'Restore item':'Remove item'}</button>`:'<p class="ols-note">Restore the note before changing this item.</p>'}${n?`<button class="ols-text-btn event-state" data-note="${esc(n.id)}">Open note</button>`:''}`);
}
function confirmNoteRemoval(entity,id,revision){
 const record=(entity==='note'?data.notes:data.noteItems).find(n=>n.id===id);if(!record)return;
 sheet(`Remove this ${entity}?`,`<h3>${esc(entity==='note'?record.title:record.text)}</h3><p class="ols-note completion-note">${entity==='note'?'Keep this note and all its items in Removed. Restore keeps the original ticks and pin; separately removed items stay removed.':'Set this item aside. Restore keeps its previous tick.'} You can use Undo now, or Restore later.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-note="${esc(id)}" data-entity="${entity}" data-revision="${revision}">Remove ${entity}</button></div>`);
}
async function changeNoteState(entity,id,field,value,revision){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const gen=generation,owned=overlay.hidden?null:activeSheetId,buttons=owned!==null?[...overlay.querySelectorAll('button')]:[];
 busy=true;if(owned!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}appUpdater?.refresh();
 const undoButton=document.querySelector('[data-action="undo-note"]');if(undoButton)undoButton.disabled=true;
 const closeOwned=()=>{if(owned!==null&&activeSheetId===owned){sheetBusy=false;closeSheet(owned);}};
 try{
  const result=await backend.setNoteState(entity,id,field,value,myName(),revision);
  if(gen!==generation)return;closeOwned();
  const message=field==='pinned'?(value?'Pinned, so it stays close.':'Note unpinned.'):field==='done'?(value?'One less thing to remember ♡':'Back on our checklist.'):(value?'Set aside for now.':'Restored, just as we left it.');
  if(overlay.hidden)toast(result.changed?message:'This record already has that status.',result.changed&&value&&field!=='pinned'?{kind:'note',entity,id,field,revision:result.revision}:null);
 }catch(e){if(gen===generation){closeOwned();if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===owned)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}

function savingsProgress(g){
 const t=savingsTotal(g,data.savingsEntries);
 return `<div class="savings-amount">${esc(money(t.saved))}<small>of ${esc(money(g.targetSen))}</small></div><div class="savings-progress" role="progressbar" aria-label="${esc(g.title)} savings progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${t.percent}" aria-valuetext="${esc(money(t.saved))} of ${esc(money(g.targetSen))}"><span style="width:${t.percent}%"></span></div>${meta(`${t.percent}%`,t.extra?`${money(t.extra)} above our target`:t.reached?'We reached our goal ♡':`${money(t.remaining)} to go`,`${t.count} ${t.count===1?'entry':'entries'}`)}`;
}
function savingsGoalCard(g){const t=savingsTotal(g,data.savingsEntries);return `<button class="ols-panel savings-goal" data-savings-goal="${esc(g.id)}" aria-label="Open savings goal ${esc(g.title)}"><div class="savings-title"><span class="ols-icon-tile">${icon('savings')}</span><h3>${esc(g.title)}</h3>${icon('right')}</div>${savingsProgress(g)}${meta(g.removed?'Removed':t.reached?'Reached':'Growing together',g.targetDate?`Aim for ${dateText(g.targetDate)}`:'No rush, one step at a time')}</button>`;}
function savingsEntryRow(e,showGoal=false){const g=data.savingsGoals.find(g=>g.id===e.goalId);return `<div class="ols-row expense-row"><span class="ols-icon-tile">${icon('savings')}</span><button class="row-open ols-row-content" data-savings-entry="${esc(e.id)}" aria-label="View savings entry ${esc(money(e.amountSen))}, ${esc(dateText(e.date))}"><b>${esc(money(e.amountSen))}</b>${meta(`Saved by ${profileName(e.savedBy)}`,dateText(e.date),e.removed?'Removed':g?.removed?'Goal removed':'')}${showGoal?meta(g?.title||'Unavailable goal'):''}${e.note?`<span class="restock-note">${esc(e.note)}</span>`:''}</button>${icon('right')}</div>`;}
function savingsGroup(label,key,items,renderItem,open=false){return items.length?`<details class="ols-panel ols-group" data-group="${esc(key)}" ${(closingGroups.has(key)?closingGroups.get(key):open)?'open':''}><summary><h3>${esc(label)}</h3><span>${items.length} ${icon('down')}</span></summary>${items.map(item=>renderItem(item)).join('')}</details>`:'';}
function savingsAssetCard(asset){const history=assetBalanceHistory(asset),latest=history[0];if(!latest)return '';return `<article class="ols-panel savings-asset" aria-label="${esc(asset.name)}"><div class="savings-asset-top"><div class="savings-asset-label"><span class="ols-icon-tile">${icon('savings')}</span><div><h3>${esc(asset.name)}</h3>${meta(asset.type,asset.holder==='shared'?'Shared':profileName(asset.holder))}</div></div><strong>${esc(money(latest.balanceSen))}</strong></div><div class="savings-asset-actions"><span>As of ${esc(dateText(latest.date))}</span><button class="ols-text-btn" data-update-asset="${esc(asset.id)}">Update balance</button></div><details class="savings-asset-history" data-group="asset-history:${esc(asset.id)}" ${closingGroups.get('asset-history:'+asset.id)?'open':''}><summary>Balance history<span>${history.length} ${icon('down')}</span></summary><ul>${history.map(entry=>`<li><time datetime="${entry.date}">${esc(dateText(entry.date))}</time><strong>${esc(money(entry.balanceSen))}</strong></li>`).join('')}</ul></details></article>`;}
function savingsAssetForm(assetId){const asset=assetId?data.savingsAssets.find(record=>record.id===assetId):null;if(assetId&&!asset)return;const id=asset?.id||backend.newSavingsAssetId(),balanceId=crypto.randomUUID(),today=dayKey(),options=ASSET_TYPES.map(type=>`<option>${esc(type)}</option>`).join(''),holders=data.profiles.map(profile=>`<option value="${esc(profile.id)}">${esc(profile.name)}</option>`).join('');const identity=asset?`<p class="quiet">${esc(asset.name)} · ${esc(asset.type)}</p>`:field('Asset name','name','text','','required maxlength="80" placeholder="e.g. ASB account"')+`<label class="ols-field">Asset type<select name="type">${options}</select></label><label class="ols-field">Held by<select name="holder"><option value="shared">Shared</option>${holders}</select></label>`;const balance=field('Balance (RM)','balance','text','','required inputmode="decimal" maxlength="10" placeholder="0.00"')+field('Balance date','date','date',today,`required min="1900-01-01" max="${today}"`);sheet(asset?'Update balance':'New savings asset',identity+balance+`<p class="quiet">This records an account balance. It does not move money or count as an Expense.</p>`,async values=>{await backend.saveSavingsAsset(id,balanceId,Object.fromEntries(values),!asset);return {toastText:asset?'Balance updated.':'Asset added.'};});}
function savingsPage(){
 const g=data.savingsGoals.find(g=>g.id===savingsGoalId);
 if(g){const entries=savingsEntriesFor(data.savingsEntries,g.id),active=entries.filter(e=>!e.removed),removed=entries.filter(e=>e.removed),dates=[...new Set(active.map(e=>e.date))];
  return backButton()+heading(g.title,g.removed?'A goal set aside. Its history is safe.':'One little step closer, together.')+`<section class="ols-panel savings-detail">${savingsProgress(g)}${g.targetDate?meta(`Aim for ${dateText(g.targetDate)}`):''}${g.note?`<p class="list-note">${esc(g.note)}</p>`:''}${g.removed?`<p class="ols-note">Removed by ${esc(g.removedName||profileName(g.removedBy))}. Restore this goal to add or change entries. Entries you removed separately stay removed.</p>`:`<div class="wish-actions"><button class="ols-secondary" data-edit-goal="${esc(g.id)}">Edit goal</button></div>`}<button class="ols-text-btn event-state" data-savings-remove="${esc(g.id)}" data-entity="goal" data-value="${!g.removed}" data-revision="${g.revision}">${g.removed?'Restore goal':'Remove goal'}</button>${permanentButton('goal',g)}</section><div class="ols-section-title"><h2>Our little steps</h2></div>${!active.length?'<div class="ols-panel"><p class="ols-note">No savings entries yet. Already saved something? Add it as your first entry.</p></div>':dates.map(date=>savingsGroup(dateText(date),`savings:${g.id}:${date}`,active.filter(e=>e.date===date),savingsEntryRow,true)).join('')}${savingsGroup('Removed entries',`savings-entries-removed:${g.id}`,removed,savingsEntryRow)}`;
 }
 const goals=sortedSavingsGoals(data.savingsGoals),active=goals.filter(g=>!g.removed&&!savingsTotal(g,data.savingsEntries).reached),reached=goals.filter(g=>!g.removed&&savingsTotal(g,data.savingsEntries).reached),removed=goals.filter(g=>g.removed);
 const assets=data.savingsAssets||[];
 return heading('Savings','',true)+`<section class="ols-panel savings-assets-total" aria-label="Total savings"><h2>Total savings</h2><p class="expense-total">${esc(money(savingsAssetTotal(assets)))}</p>${meta(assets.length?`Latest balances from ${assets.length} ${assets.length===1?'asset':'assets'}`:'No assets added yet')}<button class="ols-primary" data-action="new-savings-asset">+ Add asset</button></section>${assets.length?`<div class="ols-section-title"><h2>Assets</h2></div>${assets.map(savingsAssetCard).join('')}`:''}<div class="ols-section-title"><h2>Our goals</h2><button class="ols-text-btn" data-action="new-savings-goal">+ New goal</button></div>${!active.length?`<div class="ols-panel empty-card"><h3>${reached.length?'Room for our next little dream':'Something worth saving for'}</h3><p class="ols-note">A getaway, a rainy day, a little future for us.</p></div>`:active.map(savingsGoalCard).join('')}${savingsGroup('Reached','savings-reached',reached,savingsGoalCard)}${savingsGroup('Removed goals','savings-removed',removed,savingsGoalCard)}<p class="footer-note">Balances track what we hold. Goals track what we plan.<br>No money moves here, and expenses stay separate.</p>`;
}
function openSavingsGoal(id){visitPage('Savings',{savingsGoalId:id});}
function savingsGoalForm(id){
 if(phase!=='ready')return;
 const g=id?data.savingsGoals.find(g=>g.id===id):null;if(id&&(!g||g.removed)){toast('Restore this goal before editing.');return;}
 const recordId=g?.id||backend.newSavingsGoalId(),revision=g?.revision??null;
 sheet(g?'Edit savings goal':'New savings goal',field('What are we saving for?','title','text',g?.title||'','required maxlength="160" autocomplete="off"')+field('Target (RM)','targetAmount','text',g?(g.targetSen/100).toFixed(2):'','required inputmode="decimal" maxlength="10" placeholder="e.g. 1000.00"')+field('Target date (optional)','targetDate','date',g?.targetDate||'','min="1900-01-01" max="2100-12-31"')+`<label class="ols-field">A little note<textarea name="note" maxlength="2000" placeholder="What are we looking forward to?">${esc(g?.note||'')}</textarea></label><p class="quiet">Already saved something? Add it as a savings entry after creating this goal.</p>`,async form=>{
  const gen=generation,input=Object.fromEntries(form);validateSavingsGoal(input);await backend.saveSavingsGoal(recordId,input,revision);if(gen===generation){savingsGoalId=recordId;if(page==='Savings')render();}
 });
}
function savingsEntryForm(goalId,id){
 if(phase!=='ready')return;
 const g=data.savingsGoals.find(g=>g.id===goalId),e=id?data.savingsEntries.find(e=>e.id===id):null;
 if(!g||g.removed||(id&&(!e||e.removed||e.goalId!==goalId))){toast('Restore the goal and entry before editing.');return;}
 const recordId=e?.id||backend.newSavingsEntryId(),revision=e?.revision??null;
 sheet(e?'Edit savings entry':'Add savings entry',`<p class="ols-note">${esc(g.title)}</p>`+field('Amount (RM)','amount','text',e?(e.amountSen/100).toFixed(2):'','required inputmode="decimal" maxlength="10" placeholder="e.g. 200.00"')+field('Date saved','date','date',e?.date||dayKey(),`required min="1900-01-01" max="${dayKey()}"`)+`<label class="ols-field">Who saved?<select name="savedBy">${data.profiles.map(p=>`<option value="${esc(p.id)}" ${p.id===(e?.savedBy||user.uid)?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label class="ols-field">A little note<textarea name="note" maxlength="2000" placeholder="Anything to remember…">${esc(e?.note||'')}</textarea></label><p class="quiet">Record an amount already put aside. Either of us can record it for the other.</p>`,async form=>{
  const input=Object.fromEntries(form);validateSavingsEntry(input);if(!data.profiles.some(p=>p.id===input.savedBy))throw safeError('Choose a connected profile for who saved.');await backend.saveSavingsEntry(recordId,goalId,input,revision);
 });
}
function savingsEntryDetail(id){
 const e=data.savingsEntries.find(e=>e.id===id);if(!e){toast('This entry is no longer available.');return;}const g=data.savingsGoals.find(g=>g.id===e.goalId);
 sheet(e.removed?'A step set aside':'A little step closer',`<h3>${esc(g?.title||'Savings entry')}</h3><p class="bill-detail-amount">${esc(money(e.amountSen))}</p>${meta(`Saved by ${profileName(e.savedBy)}`,dateText(e.date))}${meta(`Recorded by ${profileName(e.createdBy)}`,timeText(e.createdAt))}<p class="list-note">${esc(e.note)}</p>${e.removed?`<p class="ols-note completion-note">Removed by ${esc(e.removedName||profileName(e.removedBy))} · ${esc(timeText(e.removedAt))}. This amount is excluded from the goal total.</p>`:''}${g&&!g.removed?`${!e.removed?`<button class="ols-primary" data-edit-savings-entry="${esc(id)}">Edit entry</button>`:''}<button class="ols-secondary event-state" data-savings-remove="${esc(id)}" data-entity="entry" data-value="${!e.removed}" data-revision="${e.revision}">${e.removed?'Restore entry':'Remove entry'}</button>`:'<p class="ols-note">Restore the goal before changing this entry.</p>'}${permanentButton('entry',e)}${g?`<button class="ols-text-btn event-state" data-savings-goal="${esc(g.id)}">Open goal</button>`:''}`);
}
function confirmSavingsRemoval(entity,id,revision){
 const item=(entity==='goal'?data.savingsGoals:data.savingsEntries).find(x=>x.id===id);if(!item)return;
 sheet(`Remove this ${entity}?`,`<h3>${esc(entity==='goal'?item.title:money(item.amountSen))}</h3><p class="ols-note completion-note">${entity==='goal'?'Set this goal aside with all its history kept. Restoring the goal leaves individually removed entries removed.':'This entry will stop counting towards the goal. You can restore it later.'} Use Undo now, or find it in Removed later.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-savings="${esc(id)}" data-entity="${entity}" data-revision="${revision}">Remove ${entity}</button></div>`);
}
async function removeSavings(entity,id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const gen=generation,owned=overlay.hidden?null:activeSheetId,buttons=owned!==null?[...overlay.querySelectorAll('button')]:[];
 busy=true;if(owned!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}appUpdater?.refresh();
 const undoButton=document.querySelector('[data-action="undo-savings"]');if(undoButton)undoButton.disabled=true;
 const closeOwned=()=>{if(owned!==null&&activeSheetId===owned){sheetBusy=false;closeSheet(owned);}};
 try{
  const result=await backend[entity==='goal'?'removeSavingsGoal':'removeSavingsEntry'](id,removed,myName(),revision);
  if(gen!==generation)return;closeOwned();
  if(overlay.hidden)toast(result.changed?(removed?'Set aside for now.':'Back with our savings.'):'This record already has that status.',result.changed&&removed?{kind:'savings',entity,id,revision:result.revision}:null);
 }catch(e){if(gen===generation){closeOwned();if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===owned)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}

function wishLink(w){
 let link=null;try{link=wishLinkInfo(w.link);}catch{} // Validate stored links too.
 return link?`<a class="shop-link" href="${esc(link.href)}" target="_blank" rel="noopener noreferrer" aria-label="Open link on ${esc(link.site)}">${icon('arrow')} ${esc(link.site)}</a>`:'';
}
function wishRow(w){return `<div class="ols-row wish-row">${w.removed?`<span class="ols-icon-tile">${icon('heart')}</span>`:`<button class="ols-check ${w.done?'done':''}" data-wish-done="${esc(w.id)}" data-value="${!w.done}" data-revision="${w.revision}" aria-label="${w.done?'Reopen wish':'Complete wish'} ${esc(w.title)}" aria-pressed="${!!w.done}"><span class="ols-check-circle">${w.done?icon('check'):''}</span></button>`}<div class="ols-row-content"><button class="row-open" data-wish="${esc(w.id)}" aria-label="View wish ${esc(w.title)}"><b class="${w.done?'ols-done-title':''}">${esc(w.title)}</b>${meta(w.category,w.removed?'Removed':w.done?'Done':'Someday, together')}${w.note?`<span class="restock-note">${esc(w.note)}</span>`:''}${w.done?meta(`${w.completedName||profileName(w.completedBy)} completed`,timeText(w.completedAt)):''}</button>${wishLink(w)}</div></div>`;}
function wishlistPage(){
 const list=sortedWishes(data.wishes).filter(w=>wishFilter==='All'||w.category===wishFilter),active=list.filter(w=>!w.removed&&!w.done),done=list.filter(w=>!w.removed&&w.done),removed=list.filter(w=>w.removed);
 const group=(label,key,items,open,count)=>items.length?`<details class="ols-panel ols-group" data-group="${esc(key)}" ${(closingGroups.has(key)?closingGroups.get(key):open)?'open':''}><summary><h3>${esc(label)}</h3><span>${esc(count??items.length)} ${icon('down')}</span></summary>${items.map(wishRow).join('')}</details>`:'';
 return heading('Wishlist','',true)+`<div class="ols-pills" aria-label="Filter wishes by category">${['All',...WISH_CATEGORIES].map(c=>`<button data-wish-filter="${c}" class="${wishFilter===c?'active':''}" aria-pressed="${wishFilter===c}">${c}</button>`).join('')}</div>`+(!active.length?`<div class="ols-panel empty-card">${icon('heart')}<h3>${done.length?'A little room for our next wish':'Something to look forward to'}</h3><p class="ols-note">${wishFilter==='All'?'Places to go, food to try, little plans for us.':`Add something to our ${esc(wishFilter.toLowerCase())} list.`}</p></div>`:WISH_CATEGORIES.map(c=>group(c,'wishes:'+c,active.filter(w=>w.category===c),true,`${done.filter(w=>w.category===c).length}/${list.filter(w=>!w.removed&&w.category===c).length} done`)).join(''))+group('Done','wishes-done',done,false)+group('Removed','wishes-removed',removed,false);
}
function wishDetail(id){
 const w=data.wishes.find(w=>w.id===id);if(!w){toast('This wish is no longer available.');return;}
 sheet(w.removed?'A wish set aside':'One of our little wishes',`<h3>${esc(w.title)}</h3>${meta(w.category,w.done?'Done':'Someday, together')}<p class="list-note">${esc(w.note)}</p>${wishLink(w)}${w.done?meta(`${w.completedName||profileName(w.completedBy)} completed`,timeText(w.completedAt)):''}${w.removed?`<p class="ols-note completion-note">Removed by ${esc(w.removedName||profileName(w.removedBy))} · ${esc(timeText(w.removedAt))}. Restore keeps this wish’s previous Done status.</p>`:`<div class="wish-actions"><button class="ols-primary" data-edit-wish="${esc(id)}">Edit wish</button><button class="ols-secondary" data-wish-done="${esc(id)}" data-value="${!w.done}" data-revision="${w.revision}">${w.done?'Reopen wish':'Mark done'}</button></div>`}<button class="ols-secondary event-state" data-wish-remove="${esc(id)}" data-value="${!w.removed}" data-revision="${w.revision}">${w.removed?'Restore wish':'Remove wish'}</button>`);
}
function wishForm(id){
 if(phase!=='ready')return;
 const item=id?data.wishes.find(w=>w.id===id):null;
 if(id&&(!item||item.removed)){toast('Restore this wish before editing.');return;}
 const original=item||{title:'',category:wishFilter==='All'?'Travel':wishFilter,note:'',link:''},recordId=item?.id||backend.newWishId(),revision=item?.revision??null;
 sheet(item?'Edit wish':'New wish',field('What are we wishing for?','title','text',original.title,'required maxlength="160" autocomplete="off"')+`<label class="ols-field">Category<select name="category">${WISH_CATEGORIES.map(c=>`<option ${c===original.category?'selected':''}>${c}</option>`).join('')}</select></label><label class="ols-field">A little note<textarea name="note" maxlength="2000" placeholder="What makes this one special?">${esc(original.note||'')}</textarea></label>`+field('Link (optional)','link','url',original.link||'','maxlength="2048" placeholder="https://…" autocomplete="off"')+'<p class="quiet">A shared little plan. Either of us can edit it or mark it done.</p>',async form=>{
  const gen=generation,input=Object.fromEntries(form);validateWish(input);
  await backend.saveWish(recordId,input,revision);
  if(gen===generation&&wishFilter!=='All'){wishFilter=input.category;if(page==='Wishlist')render();}
 });
}
function confirmWishRemoval(id,revision){
 const w=data.wishes.find(w=>w.id===id);if(!w)return;
 sheet('Remove this wish?',`<h3>${esc(w.title)}</h3><p class="ols-note completion-note">Set it aside for now. You can use Undo, or find it in Removed and restore it later.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-wish="${esc(id)}" data-revision="${revision}">Remove wish</button></div>`);
}
async function changeWish(id,field,value,revision){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const gen=generation,owned=overlay.hidden?null:activeSheetId,buttons=owned!==null?[...overlay.querySelectorAll('button')]:[];
 busy=true;if(owned!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}appUpdater?.refresh();
 const undoButton=document.querySelector('[data-action="undo-wish"]');if(undoButton)undoButton.disabled=true;
 const closeOwned=()=>{if(owned!==null&&activeSheetId===owned){sheetBusy=false;closeSheet(owned);}};
 try{
  const result=await backend.setWishState(id,field,value,myName(),revision);
  if(gen!==generation)return;
  closeOwned();
  const message=field==='done'?(value?'A little wish, made real ♡':'Back on our wishlist.'):(value?'Wish set aside.':'Wish restored.');
  if(overlay.hidden)toast(result.changed?message:'This wish already has that status.',result.changed&&value?{kind:'wish',id,field,revision:result.revision}:null);
 }catch(e){if(gen===generation){closeOwned();if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===owned)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}

const linkedExpenseLabel='Counted under Paid bills in Finance';
const linkedFinanceBills=()=>data.billRecords.filter(b=>b.paid&&validDate(b.paymentDate)&&b.linkedExpenseId);
function expenseRow(e,linked=false){return `<div class="ols-row expense-row"><span class="ols-icon-tile">${icon('wallet')}</span><button class="row-open ols-row-content" data-expense="${esc(e.id)}" aria-label="View expense ${esc(e.title)}, ${esc(dateText(e.date))}"><b>${esc(e.title)}</b>${meta(e.category,`Paid by ${profileName(e.paidBy)}`,e.removed?'Removed':dateText(e.date))}${linked?meta(linkedExpenseLabel):''}${e.note?`<span class="restock-note">${esc(e.note)}</span>`:''}</button><strong class="expense-amount">${esc(money(e.amountSen))}</strong></div>`;}
function expenseChart(summary,period){
 if(!summary.total)return `<div class="expense-chart-empty"><span class="ols-icon-tile">${icon('wallet')}</span><p class="ols-note">No spending recorded for this ${period?'cycle':'month'} yet.</p></div>`;
 let cumulative=0;
 const parts=summary.categories.filter(c=>c.amount).map(c=>{const start=cumulative;cumulative+=c.amount/summary.total*100;return `${c.color} ${start}% ${cumulative}%`;});
 return `<div class="expense-breakdown"><div class="expense-donut" role="img" aria-label="Spending by category: ${esc(summary.categories.filter(c=>c.amount).map(c=>`${c.category} ${money(c.amount)}`).join(', '))}" style="--expense-segments:${parts.join(',')}"><span>${summary.count}<small>${summary.count===1?'expense':'expenses'}</small></span></div><ul class="expense-legend">${summary.categories.filter(c=>c.amount).map(c=>`<li><span class="expense-dot" style="background:${c.color}" aria-hidden="true"></span><div><b>${esc(c.category)}</b><span>${esc(money(c.amount))} · ${Math.round(c.amount/summary.total*100)}%</span></div></li>`).join('')}</ul></div>`;
}
function expensesPage(){
 const period=financeDetailPeriod(),month=monthInfo(expenseMonth+'-01');
 const list=moneyListForView(data.expenses,expenseMonth,period),summary=expenseSummary(list);
 const active=list.filter(e=>!e.removed),removed=list.filter(e=>e.removed),dates=[...new Set(active.map(e=>e.date))];
 const linkedIds=new Set(linkedFinanceBills().map(b=>b.linkedExpenseId));
 const linkedCount=active.filter(e=>linkedIds.has(e.id)).length;
 const lastGroup=period?'Removed this cycle':'Removed this month';
 const picker=period?financeDetailPicker(period):`<div class="ols-calendar-head"><button id="expense-previous" class="ols-small-icon" data-expense-step="-1" aria-label="Previous expense month" ${expenseMonth==='1900-01'?'disabled':''}>‹</button><h2>${esc(month.label)}</h2><button id="expense-next" class="ols-small-icon" data-expense-step="1" aria-label="Next expense month" ${expenseMonth==='2100-12'?'disabled':''}>›</button></div><div class="calendar-tools bill-tools"><label>Expense month<input type="month" id="expense-month" aria-label="Expense month" min="1900-01" max="2100-12" value="${expenseMonth}"></label><button class="ols-text-btn" data-action="expenses-current">This month</button></div>`;
 const groups=dates.map(date=>{
  const items=active.filter(e=>e.date===date),key='expenses:'+date;
  return `<details class="ols-panel ols-group" data-group="${key}" ${closingGroups.get(key)===false?'':'open'}><summary><h3>${esc(dateText(date))}</h3><span>${items.length} ${icon('down')}</span></summary>${items.map(entry=>expenseRow(entry,linkedIds.has(entry.id))).join('')}</details>`;
 }).join('');
 return heading('Expenses','',true)+`<div class="ols-panel bills-month-picker" data-page-swipe="${period?'finance-records':'expenses'}">${picker}</div>
  <section class="ols-panel expense-summary" aria-label="Logged expenses">
   <div class="ols-eyebrow">LOGGED EXPENSES</div><div class="expense-total">${esc(money(summary.total))}</div>
   ${meta(`${summary.count} ${summary.count===1?'expense':'expenses'}`)}${expenseChart(summary,period)}
   ${linkedCount?`<p class="ols-note finance-review-note">Includes ${linkedCount} ${linkedCount===1?'expense shown':'expenses shown'} under Paid bills in Finance.</p>`:''}
  </section><button class="ols-panel expense-scan-action" data-action="scan-expenses">${icon('images')}<span>Scan transactions</span>${icon('right')}</button>${groups}
  ${removed.length?`<details class="ols-panel ols-group" data-group="expenses-removed" ${closingGroups.get('expenses-removed')?'open':''}><summary><h3>${lastGroup}</h3><span>${removed.length} ${icon('down')}</span></summary>${removed.map(entry=>expenseRow(entry)).join('')}</details>`:''}`;
}
function importExpenseSheet(){let importer;const recordIds=new Map();sheet('Scan transactions',statementImportContent,async values=>{const entries=importer.selected(values),key=JSON.stringify(entries);if(!recordIds.has(key))recordIds.set(key,entries.map(input=>({input,id:crypto.randomUUID()})));const session=generation,owner=activeSheetId,count=await backend.saveImportedExpenses(recordIds.get(key));if(session===generation&&owner===activeSheetId&&page==='Expenses'){const latest=entries.map(input=>input.date).sort().at(-1);expenseMonth=latest.slice(0,7);}return {toastText:`${count} ${count===1?'expense':'expenses'} saved.`,afterClose:render};});const form=overlay.querySelector('#sheet-form');if(!form)return;importer=mountStatementImport(form,{profiles:data.profiles,uid:user.uid,getExpenses:()=>data.expenses,today:dayKey()});sheetCleanup=importer.destroy;}
function expenseDetail(id){
 const e=data.expenses.find(e=>e.id===id);if(!e){toast('This expense is no longer available.');return;}
 const linked=linkedFinanceBills().find(bill=>bill.linkedExpenseId===id);
 sheet(e.removed?'Removed expense':'Expense',`<h3>${esc(e.title)}</h3><p class="bill-detail-amount">${esc(money(e.amountSen))}</p>${meta(dateText(e.date),e.category,`Paid by ${profileName(e.paidBy)}`)}<p class="list-note">${esc(e.note)}</p>${linked?`<p class="ols-note completion-note">${linkedExpenseLabel}. Change or unlink the payment in Bills to edit this date or amount.</p>`:''}${e.removed?`<p class="ols-note completion-note">Removed by ${esc(e.removedName||profileName(e.removedBy))} · ${esc(timeText(e.removedAt))}. Excluded from the Expenses list total.</p>`:`<button class="ols-primary" data-edit-expense="${esc(id)}">Edit expense</button>`}<button class="ols-secondary event-state" data-expense-state="${esc(id)}" data-removed="${!e.removed}" data-revision="${e.revision}">${e.removed?'Restore expense':'Remove expense'}</button>`);
}
function expenseForm(id){
 if(phase!=='ready')return;
 const item=id?data.expenses.find(e=>e.id===id):null;
 if(id&&(!item||item.removed)){toast('Open an active expense before editing.');return;}
 const fromHome=page==='Home';
 const today=dayKey(),original=item||{title:'',note:'',category:'Food',date:fromHome?today:defaultMoneyEntryDate(expenseMonth,today),paidBy:user.uid},recordId=item?.id||backend.newExpenseId(),revision=item?.revision??null;
 sheet(item?'Edit expense':'New expense',field('What did we spend on?','title','text',original.title,'required maxlength="160" autocomplete="off"')+field('Amount (RM)','amount','text',item?(item.amountSen/100).toFixed(2):'','required inputmode="decimal" maxlength="10" placeholder="e.g. 30.10"')+`<label class="ols-field">Category<select name="category">${EXPENSE_CATEGORIES.map(c=>`<option ${c===original.category?'selected':''}>${c}</option>`).join('')}</select></label>`+field('Date spent','date','date',original.date,`required min="1900-01-01" max="${today}"`)+`<label class="ols-field">Who paid?<select name="paidBy">${data.profiles.map(p=>`<option value="${esc(p.id)}" ${p.id===original.paidBy?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label class="ols-field">A little note<textarea name="note" maxlength="2000" placeholder="Anything useful to remember…">${esc(original.note)}</textarea></label><p class="quiet">Choose who paid, even when the other person adds the entry.</p>`,async form=>{
  const gen=generation,input=Object.fromEntries(form);validateExpense(input);
  if(!data.profiles.some(p=>p.id===input.paidBy))throw safeError('Choose a connected profile for who paid.');
  await backend.saveExpense(recordId,input,revision);
  if(gen===generation&&!fromHome){expenseMonth=input.date.slice(0,7);const period=financeDetailPeriod();if(period&&!dateInPeriod(input.date,period))financeDetailMonth=null;if(page==='Expenses')render();}
 });
}
function confirmExpenseRemoval(id,revision){
 const e=data.expenses.find(e=>e.id===id);if(!e)return;
 sheet('Remove this expense?',`<h3>${esc(e.title)}</h3><p class="bill-detail-amount">${esc(money(e.amountSen))}</p><p class="ols-note completion-note">It will leave our spending totals. You can use Undo, or restore it later from Removed this month.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-expense="${esc(id)}" data-revision="${revision}">Remove expense</button></div>`);
}
function removeExpense(id,removed,revision){return changeMoneyEntryRemoved('expense',id,removed,revision);}
async function changeMoneyEntryRemoved(kind,id,removed,revision){
 if(busy||sheetBusy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const gen=generation,owned=overlay.hidden?null:activeSheetId,buttons=owned!==null?[...overlay.querySelectorAll('button')]:[];
 busy=true;if(owned!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}appUpdater?.refresh();
 const undoButton=document.querySelector(`[data-action="undo-${kind}"]`);if(undoButton)undoButton.disabled=true;
 const closeOwned=()=>{if(owned!==null&&activeSheetId===owned){sheetBusy=false;closeSheet(owned);}};
 try{
  const expense=kind==='expense';
  const result=await (expense?backend.removeExpense(id,removed,myName(),revision):backend.removeIncome(id,removed,myName(),revision));
  if(gen!==generation)return;
  closeOwned();
  if(overlay.hidden){
   const label=expense?'expense':'income entry';
   const message=result.changed?(expense?(removed?'Expense set aside.':'Back in our spending record.'):(removed?'Income removed.':'Income restored.')):
    `This ${label} is already ${removed?'removed':'restored'}.`;
   toast(message,result.changed&&removed?{kind,id,revision:result.revision}:null);
  }
 }catch(e){if(gen===generation){closeOwned();if(overlay.hidden)toast(friendlyError(e));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===owned)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}
function incomeRow(entry){
 const id=esc(entry.id);
 return `<button class="ols-row income-row" data-income="${id}">
  <span class="ols-icon-tile">${icon('download')}</span>
  <div class="income-row-copy"><b>${esc(entry.title)}</b>${meta(dateText(entry.date),`Received by ${profileName(entry.receivedBy)}`)}</div>
  <strong class="expense-amount">${esc(money(entry.amountSen))}</strong>
 </button>`;
}
function incomePage(){
 const period=financeDetailPeriod(),list=moneyListForView(data.income,incomeMonth,period);
 const active=list.filter(entry=>!entry.removed),removed=list.filter(entry=>entry.removed),key='income-removed:'+(period?'cycle:'+period.month:incomeMonth);
 const dateScope=period?'this cycle':'this month';
 const total=active.reduce((sum,entry)=>sum+entry.amountSen,0);
 return heading('Income','',true)+
  `<section class="ols-panel income-summary" data-page-swipe="${period?'finance-records':'income'}" aria-label="Income summary">
   ${period?financeDetailPicker(period):cashMonthPicker('income',incomeMonth)}
   ${!period&&incomeMonth!==dayKey().slice(0,7)?currentCashMonthButton('income'):''}
   <p class="income-total"><b>${esc(money(total))}</b> received</p>
  </section>
  ${active.length?`<section class="ols-panel" aria-label="Income entries">${active.map(incomeRow).join('')}</section>`:`<div class="ols-panel empty-card"><h3>No income recorded ${dateScope}</h3></div>`}
  ${removed.length?`<details class="ols-panel ols-group" data-group="${key}" ${closingGroups.get(key)?'open':''}><summary><h3>Removed ${dateScope}</h3><span>${removed.length} ${icon('down')}</span></summary>${removed.map(incomeRow).join('')}</details>`:''}`;
}
function incomeDetail(id){
 const entry=data.income.find(record=>record.id===id);
 if(!entry){toast('This income entry is no longer available.');return;}
 sheet(entry.removed?'Removed income':'Income entry',
  `<h3>${esc(entry.title)}</h3><p class="bill-detail-amount">${esc(money(entry.amountSen))}</p>
   ${meta(dateText(entry.date),`Received by ${profileName(entry.receivedBy)}`)}
   ${entry.note?`<p class="list-note">${esc(entry.note)}</p>`:''}
   ${entry.removed?'<p class="ols-note completion-note">Restore this entry to include it in monthly totals again.</p>':`<button class="ols-primary" data-edit-income="${esc(id)}">Edit income</button>`}
   <button class="ols-secondary event-state" data-income-state="${esc(id)}" data-removed="${!entry.removed}" data-revision="${entry.revision}">${entry.removed?'Restore income':'Remove income'}</button>`);
}
function incomeForm(id){
 if(phase!=='ready')return;
 const item=id?data.income.find(entry=>entry.id===id):null;
 if(id&&(!item||item.removed)){toast('Open an active income entry before editing.');return;}
 const today=dayKey(),date=defaultMoneyEntryDate(incomeMonth,today);
 const recipient=item?.receivedBy||user.uid,recordId=item?.id||backend.newIncomeId(),revision=item?.revision??null;
 const people=data.profiles.map(person=>`<option value="${esc(person.id)}" ${person.id===recipient?'selected':''}>${esc(person.name)}</option>`).join('');
 sheet(item?'Edit income':'New income',
  field('Source','title','text',item?.title||'','required maxlength="160" autocomplete="off"')+
  field('Amount (RM)','amount','text',item?(item.amountSen/100).toFixed(2):'','required inputmode="decimal" maxlength="10" placeholder="e.g. 100.00"')+
  field('Date received','date','date',item?.date||date,`required min="1900-01-01" max="${today}"`)+
  `<label class="ols-field">Received by<select name="receivedBy" required>${people}</select></label>
   <label class="ols-field">Note (optional)<textarea name="note" maxlength="2000">${esc(item?.note||'')}</textarea></label>
   <p class="quiet">Visible to both of you.</p>`,async form=>{
  const gen=generation,input=Object.fromEntries(form);
  validateIncome(input);
  await backend.saveIncome(recordId,input,revision);
  if(gen===generation){incomeMonth=input.date.slice(0,7);const period=financeDetailPeriod();if(period&&!dateInPeriod(input.date,period))financeDetailMonth=null;if(page==='Income')render();}
  return {toastText:item?'Income updated.':'Income added.'};
 });
}
function confirmIncomeRemoval(id,revision){
 const entry=data.income.find(record=>record.id===id);
 if(!entry)return;
 sheet('Remove this income?',
  `<h3>${esc(entry.title)}</h3><p class="bill-detail-amount">${esc(money(entry.amountSen))}</p>
   <p class="ols-note completion-note">This entry will leave your monthly totals. You can undo or restore it later.</p>
   <div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-confirm-income="${esc(id)}" data-revision="${revision}">Remove income</button></div>`);
}
function eventTime(event){
 if(event.allDay)return 'All day';
 const end=eventEndDate(event),overnight=end!==(event.occurrenceDate||event.date);
 const endLabel=overnight?end==='2101-01-01'?'1 Jan 2101':dateText(end):'';
 return `${event.startTime}–${event.endTime}${endLabel?' · Ends '+endLabel:''}`;
}
function eventRow(e){const place=eventPlaceLink(e.place)?'Location link':e.place;return `<div class="ols-row event-row"><span class="ols-icon-tile">${icon(EVENT_ICONS[e.type]||'calendar')}</span><button class="row-open ols-row-content" data-event="${esc(e.id)}" data-date="${esc(e.occurrenceDate||e.date)}" aria-label="View ${esc(e.title)}, ${esc(dateText(e.occurrenceDate||e.date))}"><b>${esc(e.title)}</b>${meta(dateText(e.occurrenceDate||e.date),eventTime(e),e.cancelled?'Cancelled':e.type,e.type==='Appointment'&&e.showInBaby===true?'Baby':'',e.repeat==='yearly'?'Yearly':'')}${place?`<span class="restock-note">${esc(place)}</span>`:''}</button>${icon('right')}</div>`;}
function timeline(which){
 const today=dayKey(),start=which==='today'?today:addDays(today,1),end=which==='today'?today:addDays(today,2);
 const tasks=sortedTasks().filter(t=>which==='today'?!t.done&&t.dueDate===today:taskGroup(t,today)==='Coming up').map(t=>({kind:'task',date:t.dueDate,time:'',record:t}));
 const events=eventsInRange(data.events,start,end).filter(e=>which==='today'||e.occurrenceDate>=start)
  .map(e=>({kind:'event',date:e.occurrenceDate<start?start:e.occurrenceDate,time:e.allDay||e.occurrenceDate<start?'':e.startTime,record:e}));
 const months=new Set([start.slice(0,7),end.slice(0,7)]),bills=[...months].flatMap(m=>billsForMonth(data.bills,data.billRecords,m)).filter(b=>!b.paid&&b.dueDate>=start&&b.dueDate<=end).map(b=>({kind:'bill',date:b.dueDate,time:'',record:b}));
 const vaccines=vaccinesInRange(data.babyVaccines,data.baby,start,end).map(r=>({kind:'vaccine',date:r.dueDate,time:r.time,record:r}));
 const priority=item=>Number(which==='today'&&item.kind==='task'&&item.record.priority===true);
 return [...tasks,...events,...bills,...vaccines].sort((a,b)=>
  a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||priority(b)-priority(a)||
  a.record.title.localeCompare(b.record.title)||a.kind.localeCompare(b.kind)||String(a.record.id).localeCompare(String(b.record.id)));
}
const timelineRow=item=>item.kind==='vaccine'?vaccineRow(item.record):item.kind==='task'?taskRow(item.record):item.kind==='bill'?billRow(item.record):eventRow(item.record);
function timelineSheet(which){sheet(which==='today'?'Our day':'The next two days',timeline(which).map(timelineRow).join('')||'<p class="ols-note">A little room to breathe.</p>');}
const calendarRow=r=>r.kind==='vaccine'?vaccineRow(r):eventRow(r);
function setCalendarDate(date){
 calendarDate=date;
 calendarMonth=date.slice(0,7)+'-01';
}
function calendarRecords(start,end){
 return [...eventsInRange(data.events,start,end),...vaccinesInRange(data.babyVaccines,data.baby,start,end)].sort((a,b)=>
  a.occurrenceDate.localeCompare(b.occurrenceDate)||(a.startTime||'').localeCompare(b.startTime||'')||a.title.localeCompare(b.title));
}
function calendarPage(){
 const month=monthInfo(calendarMonth),today=dayKey(),monday=weekStart(calendarDate);
 const week=Array.from({length:7},(_,i)=>addDays(monday,i)),validWeek=week.filter(validDate);
 const events=calendarRecords(month.first,month.last),selected=events.filter(e=>e.occurrenceDate<=calendarDate&&eventLastDate(e)>=calendarDate);
 const cancelled=data.events.filter(e=>e.cancelled).sort((a,b)=>a.title.localeCompare(b.title));
 const from=validWeek[0],to=validWeek.at(-1);
 const visibleRecords=calendarExpanded||from>=month.first&&to<=month.last?events:calendarRecords(from,to);
 const dates=new Set(visibleRecords.flatMap(e=>[e.occurrenceDate,eventLastDate(e)]));
 const dayButton=date=>{
  if(!validDate(date))return '<span></span>';
  const selected=date===calendarDate,hasEvents=dates.has(date),outside=!date.startsWith(calendarMonth.slice(0,7));
  return `<button id="calendar-day-${date}" data-calendar-date="${date}" data-swipe-tap class="${selected?'active ':''}${hasEvents?'ols-event-dot ':''}${date===today?'calendar-today ':''}${outside?'calendar-adjacent':''}" aria-label="${esc(dateText(date))}${hasEvents?', has events':''}" aria-pressed="${selected}" ${date===today?'aria-current="date"':''}>${Number(date.slice(-2))}</button>`;
 };
 const mode=calendarExpanded?'month':'week';
 const previous=calendarExpanded?shiftMonth(calendarMonth,-1)===calendarMonth:shiftCalendarWeek(calendarDate,-1)===calendarDate;
 const next=calendarExpanded?shiftMonth(calendarMonth,1)===calendarMonth:shiftCalendarWeek(calendarDate,1)===calendarDate;
 const weekFrom=from.slice(0,7)===to.slice(0,7)?Number(from.slice(-2)):
  from.slice(0,4)===to.slice(0,4)?dateText(from).replace(/ \d{4}$/,''):dateText(from);
 const title=calendarExpanded?month.label:`${weekFrom}–${dateText(to)}`;
 const grid=calendarExpanded?
  '<span></span>'.repeat(month.offset)+Array.from({length:month.days},(_,i)=>dayButton(addDays(month.first,i))).join(''):
  week.map(dayButton).join('');
 return heading('Calendar')+
  `<section class="ols-panel calendar-card" data-calendar-view="${mode}" data-page-swipe="calendar">
    <div class="ols-calendar-head">
     <button id="calendar-previous" class="ols-small-icon" data-calendar-step="-1" aria-label="Previous ${mode}" ${previous?'disabled':''}>‹</button>
     <h2>${esc(title)}</h2>
     <button id="calendar-next" class="ols-small-icon" data-calendar-step="1" aria-label="Next ${mode}" ${next?'disabled':''}>›</button>
    </div>
    <div class="ols-month" id="calendar-grid" aria-label="${esc(title)}">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<small>${d}</small>`).join('')}${grid}</div>
    <div class="calendar-tools">
     <button class="ols-text-btn" id="calendar-mode" data-action="calendar-expand" aria-controls="calendar-grid" aria-expanded="${calendarExpanded}">${calendarExpanded?'Show week':'Show month'} ${icon('down')}</button>
     <button class="ols-text-btn" id="calendar-today" data-action="calendar-today">Today</button>
     ${calendarExpanded?`<label>Jump to month<input type="month" id="calendar-month" aria-label="Jump to month" min="1900-01" max="2100-12" value="${month.first.slice(0,7)}"></label>`:''}
    </div>
    <p class="calendar-swipe-hint quiet">Swipe dates to change ${calendarExpanded?'months':'weeks'}</p>
   </section>
   <div class="ols-section-title"><h2>${calendarDate===today?'Today':esc(dateText(calendarDate))}</h2><span class="quiet">${selected.length} ${selected.length===1?'event':'events'}</span></div>
   <div class="ols-panel">${selected.map(calendarRow).join('')||'<p class="ols-note">Nothing planned for this day.</p>'}</div>
   ${events.length?`<details class="ols-panel ols-group" data-group="events-month" ${closingGroups.get('events-month')===true?'open':''}><summary><h3>This month</h3><span>${events.length} ${icon('down')}</span></summary>${events.map(calendarRow).join('')}</details>`:''}
   ${cancelled.length?`<details class="ols-panel ols-group" data-group="events-cancelled" ${closingGroups.get('events-cancelled')?'open':''}><summary><h3>Cancelled events</h3><span>${cancelled.length} ${icon('down')}</span></summary>${cancelled.map(e=>eventRow({...e,occurrenceDate:e.date})).join('')}</details>`:''}
   <p class="footer-note">Dates use Malaysia time.</p>`;
}
function eventDetail(id,date){
 const record=data.events.find(e=>e.id===id);if(!record){toast('This event is no longer available.');return;}
 const item=selectedOccurrence(record,date||record.date);
 if(!item){toast('This event date changed. Open its latest record.');return;}
 const placeLink=eventPlaceLink(record.place);
 let link='';if(!record.cancelled){try{link=googleCalendarLink(record,item.occurrenceDate);}catch{}}
 sheet(record.cancelled?'Cancelled event':'Event',`<h3>${esc(record.title)}</h3>${meta(dateText(item.occurrenceDate),eventTime(item),record.type,record.type==='Appointment'&&record.showInBaby===true?'Baby':'',record.repeat==='yearly'?'Yearly':'')}${placeLink?`<a class="ols-text-btn event-location" href="${esc(placeLink)}" target="_blank" rel="noopener noreferrer">Open location ${icon('arrow')}</a>`:record.place?`<p class="list-note">${esc(record.place)}</p>`:''}<p class="list-note">${esc(record.note)}</p>${record.repeat==='yearly'?`<p class="ols-note completion-note">Editing or cancelling changes the whole yearly series. The original date is ${esc(dateText(record.date))}. A 29 February event falls on 28 February in other years.</p>`:''}${record.cancelled?`<p class="ols-note completion-note">Cancelled by ${esc(record.cancelledName||profileName(record.cancelledBy))}. Restore it to put it back on our calendar.</p>`:`<button class="ols-primary" data-edit-event="${esc(id)}">Edit event</button>`}<button class="ols-secondary event-state" data-event-state="${esc(id)}" data-cancelled="${!record.cancelled}" data-revision="${record.revision}">${record.cancelled?'Restore event':'Cancel event'}</button>${link?`<div class="calendar-copy"><p class="ols-note">Open Google Calendar with this date’s details. Review and Save there to keep a separate copy. Later edits here won’t update that copy.</p><a class="ols-text-btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('calendar')} Add to Google Calendar</a></div>`:''}`);
}
function eventSchedule(original){
 const date=esc(original.date),endDate=esc(eventEndDate(original)),allDay=original.allDay;
 return `<fieldset class="event-schedule" data-event-schedule>
  <legend class="sr-only">Event schedule</legend>
  <div class="event-schedule-row"><span>Starts</span><input type="date" name="date" aria-label="Start date" value="${date}" min="1900-01-01" max="2100-12-31" required><input type="time" name="startTime" aria-label="Start time" value="${esc(original.startTime||'09:00')}" ${allDay?'hidden disabled':'required'}></div>
  <div class="event-schedule-row" data-event-ends ${allDay?'hidden':''}><span>Ends</span><input type="date" name="endDate" aria-label="End date" value="${endDate}" min="${date}" max="${addDays(original.date,1)}" ${allDay?'disabled':'required'}><input type="time" name="endTime" aria-label="End time" value="${esc(original.endTime||'10:00')}" ${allDay?'disabled':'required'}></div>
  <label class="event-schedule-row event-all-day">All day <input type="checkbox" name="allDay" ${allDay?'checked':''}></label>
  <p class="event-schedule-note quiet"><span>Malaysia time</span><span data-event-duration aria-live="polite"></span></p>
 </fieldset>`;
}
function bindEventSchedule(form){
 const schedule=form?.querySelector('[data-event-schedule]');if(!schedule)return;
 const {date,startTime,endDate,endTime,allDay}=form.elements;
 const ends=schedule.querySelector('[data-event-ends]'),durationLabel=schedule.querySelector('[data-event-duration]');
 const displayedDuration=()=>eventDuration(date.value,startTime.value,endDate.value,endTime.value);
 let duration=displayedDuration()||DEFAULT_EVENT_MINUTES;
 function updateSchedule(){
  startTime.hidden=ends.hidden=allDay.checked;
  for(const input of [startTime,endDate,endTime]){input.disabled=allDay.checked;input.required=!allDay.checked;}
  if(validDate(date.value)){endDate.min=date.value;endDate.max=addDays(date.value,1);}
  const minutes=displayedDuration();
  const note=allDay.checked?'':minutes?`${durationText(minutes*60000)}${date.value!==endDate.value?' · Ends next day':''}`:'Check the end date and time';
  if(durationLabel.textContent!==note)durationLabel.textContent=note;
 }
 function changeTime({target}){
  if(target===date||target===startTime){
   const latest=shiftEventEnd(date.value,startTime.value,duration);
   if(latest){endDate.value=latest.endDate;endTime.value=latest.endTime;}
  }
  if(target===endDate||target===endTime)duration=displayedDuration()||duration;
  updateSchedule();
 }
 schedule.addEventListener('input',changeTime);
 schedule.addEventListener('change',changeTime);
 updateSchedule();
}
function eventForm(id,forBaby=false){
 if(phase!=='ready')return;
 const item=id?data.events.find(e=>e.id===id):null;
 if(id&&(!item||item.cancelled)){toast('Open an active event before editing.');return;}
 const original=item||{title:'',date:forBaby?dayKey():calendarDate,showInBaby:forBaby,type:'Appointment',repeat:'none',allDay:false,startTime:'09:00',endTime:'10:00'},recordId=item?.id||backend.newEventId(),revision=item?.revision??null;
 sheet(item?'Edit event':'New event',field('What’s the plan?','title','text',original.title,'required maxlength="160" autocomplete="off"')+eventSchedule(original)+`<div class="ols-grid2"><label class="ols-field">Type<select name="type">${EVENT_TYPES.map(type=>`<option ${type===original.type?'selected':''}>${type}</option>`).join('')}</select></label><label class="ols-field">Repeat<select name="repeat"><option value="none" ${original.repeat==='none'?'selected':''}>Doesn’t repeat</option><option value="yearly" ${original.repeat==='yearly'?'selected':''}>Every year</option></select></label></div>`+`<label class="ols-field" id="event-baby-field">Show in Baby<select name="showInBaby"><option value="true" ${original.showInBaby===true?'selected':''}>Yes</option><option value="false" ${original.showInBaby!==true?'selected':''}>No</option></select></label><p class="quiet">Appointments marked Yes also appear in Baby. Both views share this one event. Changing the type hides it from Baby.</p>`+field('Place (optional)','place','text',original.place||'','maxlength="240"')+`<label class="ols-field">A little note<textarea name="note" maxlength="2000">${esc(original.note||'')}</textarea></label><p class="quiet">For yearly events, changes apply to every year. We use 28 February when a year has no 29 February. Push reminders are coming later.</p>`,async form=>{
  const input={...Object.fromEntries(form),allDay:form.has('allDay'),showInBaby:form.get('type')==='Appointment'&&form.get('showInBaby')==='true'};try{validateEvent(input);}catch(e){throw safeError(e.message);}
  await backend.saveEvent(recordId,input,revision);
 });const form=overlay.querySelector('form');bindEventSchedule(form);syncEventBaby();sheetBaseline=formFingerprint(form);
}
function confirmEventState(id,cancelled,revision){
 const event=data.events.find(e=>e.id===id);if(!event)return;
 sheet(cancelled?'Cancel this event?':'Restore this event?',`<h3>${esc(event.title)}</h3><p class="ols-note completion-note">${event.repeat==='yearly'?'This applies to the whole yearly series. ':''}${cancelled?'It will leave our active schedule. You can restore it from Cancelled events in Calendar or Cancelled in Baby Appointments.':'It will appear on our calendar again.'} Any separate Google Calendar copy stays as it is.</p>`,()=>backend.cancelEvent(id,cancelled,myName(),revision));
 const submit=overlay.querySelector('[type="submit"]');if(submit)submit.textContent=cancelled?'Cancel event':'Restore event';
}
function more(){return heading('Our space','All the pieces of our life, together.')+`<button class="ols-panel ols-chat-card" data-page="Baby"><span class="ols-icon-tile">${icon('sprout')}</span><div class="ols-copy"><h2>Our little world</h2><p class="ols-meta">Feeds, diapers and little rests</p></div>${icon('right')}</button><div class="ols-panel">${[...featureList.filter(x=>x[0]!=='Baby'),['Settings','settings','Make this space ours']].map(([n,i,s])=>`<button class="ols-menu" data-page="${n}"><span class="ols-icon-tile">${icon(i)}</span><div><b>${n}</b><p class="ols-meta">${s}${['Settings','Bills','Expenses','Wishlist','Savings','Notes','Recipes','Memories'].includes(n)?'':' · Coming soon'}</p></div>${icon('right')}</button>`).join('')}</div>`;}
function settings(){return heading('Settings','',true)+`<div class="ols-panel"><div class="ols-row">${pair()}<div class="profile-label"><b>${esc(myName())} &amp; ${esc(partnerName())}</b>${meta('Sample profiles')}</div></div></div><div class="ols-panel settings-card"><h3>Appearance</h3><div class="ols-setting-pills">${['light','dark','auto'].map(t=>`<button data-theme="${t}" class="${theme===t?'active':''}" aria-pressed="${theme===t}">${t==='auto'?'Automatic':t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</div></div><div class="ols-panel settings-card demo-notifications"><h3>Notifications</h3><p class="ols-note">Push alerts are paused in this portfolio preview. Sample reminders stay on-screen only.</p><span class="demo-status-pill">Paused in preview</span></div><p class="footer-note">Portfolio demo · v${APP_VERSION}<br>Dates follow Malaysia time.</p>`;}

function renderSearch(){
 const target=document.getElementById('search-results');if(!target)return;
 target.hidden=!query;document.getElementById('home-content').hidden=!!query;
 const milestoneMatches=sortedMilestones(data.babyMilestones,data.baby).filter(r=>milestoneMatch(r,query));
 const vaccineMatches=sortedVaccines(data.babyVaccines).filter(r=>vaccineMatch(r,query));
 const growthMatches=sortedGrowth(data.babyGrowth).filter(r=>growthMatch(r,query));
 const babyMatches=sortedBabyLogs(data.babyLogs).filter(l=>babyLogMatch(l,query)),babyProfileMatch=data.baby.name&&`${data.baby.name} ${data.baby.birthDate}`.toLocaleLowerCase().includes(query.toLocaleLowerCase());
 const term=query.toLocaleLowerCase(),tasks=sortedTasks().filter(t=>`${t.title} ${t.note} ${assigneeName(t)}`.toLocaleLowerCase().includes(term));
 const items=sortedRestock(restockVisibleItems()).filter(item=>`${item.title} ${item.note} ${item.category} ${item.quantity}`.toLocaleLowerCase().includes(term));
 const matches=data.events.filter(e=>`${e.title} ${e.note} ${e.place} ${e.type}`.toLocaleLowerCase().includes(term)).map(e=>({...nextOccurrence({...e,cancelled:false})||{...e,occurrenceDate:e.date},cancelled:!!e.cancelled}));
 const billMatches=searchBills(data.bills,data.billRecords,query);
 const wishMatches=sortedWishes(data.wishes).filter(w=>`${w.title} ${w.note} ${w.category} ${w.link} ${w.removed?'removed':''} ${w.done?'done':''}`.toLocaleLowerCase().includes(term));
 const goalMatches=sortedSavingsGoals(data.savingsGoals).filter(g=>`${g.title} ${g.note} ${g.targetDate} ${g.removed?'removed':savingsTotal(g,data.savingsEntries).reached?'reached':''}`.toLocaleLowerCase().includes(term));
 const savingsMatches=data.savingsEntries.filter(e=>`${e.note} ${e.date} ${(e.amountSen/100).toFixed(2)} ${profileName(e.savedBy)} ${e.removed?'removed':''} ${data.savingsGoals.find(g=>g.id===e.goalId)?.title||''}`.toLocaleLowerCase().includes(term));
 const noteMatches=sortedNotes(data.notes,data.noteItems).filter(n=>`${n.title} ${n.body} ${n.type} ${n.pinned?'pinned':''} ${n.removed?'removed':''} ${data.noteItems.filter(i=>i.noteId===n.id).map(i=>i.text).join(' ')}`.toLocaleLowerCase().includes(term));
 const noteItemMatches=data.noteItems.filter(i=>`${i.text} ${i.done?'done':''} ${i.removed?'removed':''}`.toLocaleLowerCase().includes(term));
 const recipeMatches=sortedRecipes(data.recipes).filter(r=>recipeMatch(r,query));
 const memoryMatches=sortedMemories(data.memories).filter(m=>memoryMatch(m,data.albums,query));
 const documentMatches=sortedDocuments(data.babyDocuments).filter(r=>documentMatch(r,term));
 const albumMatches=sortedAlbums(data.albums).filter(a=>a.name.toLocaleLowerCase().includes(term));
 const expenseMatches=sortedExpenses(data.expenses).filter(e=>`${e.title} ${e.note} ${e.category} ${e.date} ${(e.amountSen/100).toFixed(2)} ${profileName(e.paidBy)} ${e.removed?'removed':''}`.toLocaleLowerCase().includes(term));
 target.innerHTML=query?`<p class="quiet">Searching Tasks, Restock, Calendar, Bills, Expenses, Wishlist, Savings, Notes, Recipes, Memories and Baby.</p>${babyProfileMatch?`<button class="ols-panel ols-menu" data-page="Baby"><b>${esc(data.baby.name)}</b>${meta("Baby profile",dateText(data.baby.birthDate))}</button>`:""}${documentMatches.length?`<h3>Baby documents</h3><div class="ols-panel">${documentMatches.map(documentRow).join('')}</div>`:''}${milestoneMatches.length?`<h3>Baby milestones</h3><div class="ols-panel">${milestoneMatches.map(milestoneRow).join('')}</div>`:''}${vaccineMatches.length?`<h3>Baby vaccines</h3><div class="ols-panel">${vaccineMatches.map(vaccineRow).join('')}</div>`:''}${growthMatches.length?`<h3>Baby growth</h3><div class="ols-panel">${growthMatches.map(growthRow).join('')}</div>`:''}${babyMatches.length?`<h3>Baby logs</h3><div class="ols-panel">${babyMatches.map(babyRow).join("")}</div>`:""}${tasks.length?`<div class="ols-section-title"><h2>Tasks</h2><span class="ols-meta">${tasks.length}</span></div><div class="ols-panel">${tasks.map(taskRow).join('')}</div>`:''}${items.length?`<div class="ols-section-title"><h2>Restock</h2><span class="ols-meta">${items.length}</span></div><div class="ols-panel">${items.map(restockRow).join('')}</div>`:''}${matches.length?`<div class="ols-section-title"><h3>Events</h3></div><div class="ols-panel">${matches.map(eventRow).join('')}</div>`:''}${billMatches.length?`<div class="ols-section-title"><h3>Bills</h3></div><div class="ols-panel">${billMatches.map(billRow).join('')}</div><p class="quiet">Browse every billing month in Finance → Bills.</p>`:''}${expenseMatches.length?`<div class="ols-section-title"><h3>Expenses</h3></div><div class="ols-panel">${expenseMatches.map(expenseRow).join('')}</div>`:''}${wishMatches.length?`<div class="ols-section-title"><h3>Wishlist</h3></div><div class="ols-panel">${wishMatches.map(wishRow).join('')}</div>`:''}${goalMatches.length?`<div class="ols-section-title"><h3>Savings goals</h3></div>${goalMatches.map(savingsGoalCard).join('')}`:''}${savingsMatches.length?`<div class="ols-section-title"><h3>Savings entries</h3></div><div class="ols-panel">${savingsMatches.map(e=>savingsEntryRow(e,true)).join('')}</div>`:''}${noteMatches.length?`<div class="ols-section-title"><h3>Notes</h3></div>${noteMatches.map(noteCard).join('')}`:''}${noteItemMatches.length?`<div class="ols-section-title"><h3>Checklist items</h3></div><div class="ols-panel">${noteItemMatches.map(i=>noteItemRow(i,true)).join('')}</div>`:''}${recipeMatches.length?`<div class="ols-section-title"><h3>Recipes</h3></div>${recipeMatches.map(recipeCard).join('')}`:''}${memoryMatches.length?`<div class="ols-section-title"><h3>Memories</h3></div><div class="memory-grid">${memoryMatches.map(memoryCard).join('')}</div>`:''}${albumMatches.length?`<div class="ols-section-title"><h3>Albums</h3></div>${albumMatches.map(albumRow).join('')}`:''}${!documentMatches.length&&!milestoneMatches.length&&!vaccineMatches.length&&!growthMatches.length&&!babyProfileMatch&&!babyMatches.length&&!memoryMatches.length&&!albumMatches.length&&!recipeMatches.length&&!noteMatches.length&&!noteItemMatches.length&&!goalMatches.length&&!savingsMatches.length&&!wishMatches.length&&!tasks.length&&!items.length&&!matches.length&&!billMatches.length&&!expenseMatches.length?'<div class="ols-panel"><p class="ols-note">No matches yet. Try another word.</p></div>':''}`:'';
 media.hydrate(main);
}
function restockCreation(){
 if(restockScreen==='overview'||restockScreen==='kitchen')return ['New trip',()=>restockTripForm()];
 if(restockScreen==='shortcuts')return ['New shortcut',()=>restockShortcutForm()];
 if(restockScreen==='shopee')return ['Add to cart',shopeeItemForm,'cart'];
 if(restockScreen==='existing')return ['New item',()=>restockForm()];
 if(restockScreen==='trip'){
  const trip=restockCurrentTrip();
  if(trip&&!trip.removed&&!trip.archived)return ['New item',()=>restockForm()];
 }
 return null;
}

function babyCreation(){
 if(!babyAge(data.baby.birthDate))return null;
 switch(babyTab){
  case 'appointments':return ['Appointment',()=>eventForm(null,true)];
  case 'documents':return ['Document',()=>documentForm()];
  case 'albums':return ['Baby album',()=>albumForm()];
  case 'milestones':return ['Milestone',()=>milestoneForm()];
  case 'vaccines':return ['Vaccine',()=>vaccineForm()];
  case 'growth':return ['Measurement',()=>growthForm()];
  default:return ['New log',babyLogChooser];
 }
}

function pageCreation(){
 if(phase!=='ready'||resetState.active)return null;
 switch(page){
  case 'Baby':return babyCreation();
  case 'Bills':return ['New bill',()=>billForm()];
  case 'Calendar':return ['New event',()=>eventForm()];
  case 'Expenses':return ['New expense',()=>expenseForm()];
  case 'Income':return ['New income',()=>incomeForm()];
  case 'Memories':
   return memoryId||data.albums.some(a=>a.id===memoryAlbum&&a.removed)?null:['New memory',()=>memoryForm()];
  case 'Notes':
   if(!noteId)return ['New note',()=>noteForm()];
   return data.notes.some(n=>n.id===noteId&&!n.removed&&n.type==='checklist')?['Add checklist item',()=>noteItemForm(noteId)]:null;
  case 'Planner':
  case 'Tasks':return ['New task',()=>taskForm()];
  case 'Recipes':return recipeId?null:['New recipe',()=>recipeForm()];
  case 'Restock':return restockCreation();
  case 'Savings':
   if(!savingsGoalId)return ['New goal',()=>savingsGoalForm()];
   return data.savingsGoals.some(g=>g.id===savingsGoalId&&!g.removed)?['Add savings',()=>savingsEntryForm(savingsGoalId)]:null;
  case 'Wishlist':return ['New wish',()=>wishForm()];
  default:return null;
 }
}

function render(){
 appearance();connectionState();
 const visibleBills=phase==='ready'&&page==='Bills'?billsForMonth(data.bills,data.billRecords,billMonth):null;
 // Capture disclosure state before snapshots replace the DOM, even before a queued toggle event.
 if(phase==='ready'&&!restoringView)main.querySelectorAll('details[data-group]').forEach(el=>closingGroups.set(el.dataset.group,el.open));
 const scroll=main.scrollTop;const focused=document.activeElement?.id;const searchable=['restock-search','restock-quick-title','home-search','notes-search','task-search','recipes-search','memories-search','baby-search','growth-search','vaccine-search','milestone-search','baby-album-search','document-search','appointment-search'].includes(focused);const selection=searchable?document.activeElement.selectionStart:null;const selectionEnd=searchable?document.activeElement.selectionEnd:null;
 const creation=pageCreation();
 const showPlannerSwitch=phase==='ready'&&(page==='Tasks'||(page==='Notes'&&!noteId));
 if(showPlannerSwitch){
  main.dataset.pageSwipe='planner';
  main.dataset.swipeDirection=page==='Tasks'?'-1':'1';
 }else{
  delete main.dataset.pageSwipe;
  delete main.dataset.swipeDirection;
 }
 plannerSwitch.hidden=!showPlannerSwitch;
 if(showPlannerSwitch){
  if(!plannerSwitch.childElementCount)plannerSwitch.innerHTML=['Notes','Tasks'].map(label=>`<button type="button" data-page="${label}">${label}</button>`).join('');
  for(const button of plannerSwitch.children)button.setAttribute('aria-pressed',String(button.dataset.page===page));
 }
 nav.hidden=phase!=='ready'||page==='Chat';
 main.classList.toggle('chat-main',phase==='ready'&&page==='Chat');
 main.classList.toggle('login-main',phase!=='ready');
 fab.hidden=!creation;
 fab.textContent=creation?(creation[2]?creation[0]:'+ '+creation[0]):'';
 if(creation?.[2])fab.insertAdjacentHTML('afterbegin',icon(creation[2]));
 if(phase!=='ready'){chatView?.detach();main.innerHTML=phase==='loading'&&navigator.onLine?'<div class="welcome loading"><img class="brand-icon" src="./icons/icon-192.png" alt=""><h1 class="app-wordmark">sama-sama</h1><p class="ols-sub">Opening the demo…</p></div>':showLogin();return;}
 if(page==='Chat'&&chatView){chatView.mount(main);media.hydrate(main);return;}chatView?.detach();
 const navGroup=['Bills','Expenses','Income','Savings','Finance'].includes(page)?'Finance':
  ['Home','Calendar','Chat'].includes(page)?page:'More';
 nav.innerHTML=[['Finance','wallet'],['Chat','chat'],['Home','home'],['Calendar','calendar'],['More','ellipsis']].map(([name,glyph])=>{
  const more=name==='More';
  const attrs=more?`data-action="nav-more" aria-haspopup="dialog" aria-expanded="${overlay.classList.contains('preview-more-overlay')}"`:`data-page="${name}" ${navGroup===name?'aria-current="page"':''}`;
  const classes=[navGroup===name?'active':'',name==='Home'?'preview-nav-home':''].filter(Boolean).join(' ');
  return `<button type="button" ${attrs} class="${classes}"><span class="journal-nav-icon">${icon(glyph)}${name==='Chat'?'<i class="journal-unread" aria-hidden="true" hidden></i>':''}</span><span>${name}</span></button>`;
 }).join('');
 refreshChatBadge();
 main.innerHTML=page==='Finance'?financePage():page==='Planner'?taskPage():page==='Baby'?babyPage():page==='Memories'?memoriesPage():page==='Recipes'?recipesPage():page==='Notes'?notesPage():page==='Savings'?savingsPage():page==='Wishlist'?wishlistPage():page==='Home'?home():page==='Tasks'?taskPage():page==='Restock'?restockPage():page==='Calendar'?calendarPage():page==='Expenses'?expensesPage():page==='Income'?incomePage():page==='Bills'?billsPage(visibleBills):page==='More'?more():page==='Settings'?settings():future();
 if(resetState.active)main.insertAdjacentHTML('afterbegin','<div class="reset-banner" role="status"><b>Reset in progress</b><span>Changes are paused until it finishes.</span><button class="ols-text-btn" data-action="reset-data">View progress</button></div>');
 if(page==='Baby'){for(const selector of ['[data-baby-tab]','[data-baby-filter]','[data-growth-metric]'])main.querySelector(selector+'[aria-pressed="true"]')?.scrollIntoView({inline:'nearest',block:'nearest'});}
 if(page==='Memories')main.querySelector('[data-memory-filter][aria-pressed="true"]')?.scrollIntoView({inline:'nearest',block:'nearest'});
 if(page==='Wishlist')root.querySelector(`[data-wish-filter="${wishFilter}"]`)?.scrollIntoView({inline:'nearest',block:'nearest'});
 media.hydrate(main);if(page==='Home')renderSearch();main.scrollTop=scroll;
 if(focused){const input=document.getElementById(focused);input?.focus({preventScroll:true});if(searchable)input?.setSelectionRange?.(selection,selectionEnd);}
}
function navigate(next){if(next==='Restock'){restockVisit('overview');return;}visitPage(next==='Planner'?'Tasks':next);}
function closeSheetLocal(){const wasOpen=!overlay.hidden;sheetGesture?.destroy();sheetGesture=null;sheetCleanup?.();sheetCleanup=null;activeSheetId=0;sheetBaseline=null;clearDiscardPrompt(false);pendingCompletion=null;overlay.hidden=true;overlay.classList.remove('preview-more-overlay');nav.querySelector('[data-action="nav-more"]')?.setAttribute('aria-expanded','false');overlay.replaceChildren();main.inert=false;nav.inert=false;fab.inert=false;plannerSwitch.inert=false;const returnTo=previousFocus;previousFocus=null;if(wasOpen)restoreFocusReturn(returnTo,root,main);appUpdater?.refresh();}
function closeSheet(expectedId){if(sheetBusy||(expectedId!==undefined&&expectedId!==activeSheetId))return;if(activeSheetId){pendingSheetFocus=previousFocus;navigation?.dismiss(captureView());}closeSheetLocal();}
function sheet(title,content,onSave){if(sheetBusy||discardPrompt||!ensureNavigation()?.openSheet())return;sheetGesture?.destroy();sheetGesture=null;const sheetId=++sheetSerial;const resetAtOpen=typeof resetState==='undefined'?'{}':JSON.stringify(resetState.epochs||{});activeSheetId=sheetId;dismissToast();pendingCompletion=null;if(overlay.hidden)previousFocus=captureFocusReturn(actionTrigger||document.activeElement);overlay.innerHTML=`<section class="ols-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="sheet-header"><div class="ols-handle" aria-hidden="true"></div><div class="sheet-top"><h2 id="sheet-title">${esc(title)}</h2><button class="ols-small-icon" data-action="close" aria-label="Close">${icon('close')}</button></div></div>${onSave?'<form id="sheet-form" class="sheet-content">':'<div class="sheet-content">'}<div class="sheet-body"><div id="sheet-error" class="form-error" role="alert" hidden></div>${content}</div>${onSave?'<div class="ols-actions sheet-footer"><button type="button" class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" type="submit">Save</button></div><span class="sheet-save-status sr-only" role="status" aria-live="polite"></span></form>':'</div>'}</section>`;
 sheetGesture=mountSheet(overlay.querySelector('.ols-sheet'),{onDismiss:requestCloseSheet,blocked:()=>sheetBusy||!!discardPrompt||!!navigation?.isLocked()});
 overlay.hidden=false;main.inert=true;nav.inert=true;fab.inert=true;plannerSwitch.inert=true;overlay.querySelector('button').focus({preventScroll:true});appUpdater?.refresh();
 const form=overlay.querySelector('form');sheetBaseline=formFingerprint(form);
 if(form)form.addEventListener('submit',async e=>{
  e.preventDefault();if(sheetBusy||navigation?.isLocked()||!form.reportValidity())return;
  const err=overlay.querySelector('#sheet-error');err.hidden=true;
  if(authRefreshing){err.textContent='We’re checking your sign-in. Wait a moment and try again.';err.hidden=false;return;}
  const values=new FormData(form), gen=generation;
  const restoreControls=beginSheetSave(overlay.querySelector('.ols-sheet'));
  sheetBusy=true;appUpdater?.refresh();
  try{
   if(!overlay.querySelector('[data-reset-sheet]')&&typeof resetState!=='undefined'&&(resetState.active||resetAtOpen!==JSON.stringify(resetState.epochs||{})))throw safeError('A reset changed this space. Keep a copy of this draft, then close the form and open it again after the reset finishes.');
   const result=await onSave(values);
   if(gen===generation && activeSheetId===sheetId){sheetBusy=false;closeSheet(sheetId);toast(result?.toastText||'Saved. A little less to remember.',result?.undo||null);result?.afterClose?.();}
  }catch(error){
   if(gen===generation && activeSheetId===sheetId){err.textContent=error.safe?error.message:friendlyError(error);err.hidden=false;err.scrollIntoView({block:'nearest'});}
  }finally{
   if(gen===generation && activeSheetId===sheetId){sheetBusy=false;restoreControls();}
   appUpdater?.refresh();
  }
 });
}
const field=(label,name,type,value='',extra='')=>`<label class="ols-field">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
function confirmTaskRemoval(id){
 if(busy||sheetBusy||phase!=='ready')return;
 const task=activeTasks().find(t=>t.id===id);
 if(!task)return;
 if(draftDirty()){
  const error=overlay.querySelector('#sheet-error');
  error.textContent='Save or cancel your edits before removing this task.';
  error.hidden=false;
  error.scrollIntoView({block:'nearest'});
  return;
 }
 sheet('Remove task?',`<p class="list-note"><b>${esc(task.title)}</b></p><p class="list-note">This task moves to Removed. You can undo or restore it later.</p>`,async()=>{
  const revision=await backend.setTaskRemoved(task.id,true,task.revision);
  return {toastText:'Task moved to Removed.',undo:{kind:'task-removed',id:task.id,revision}};
 });
 const submit=overlay.querySelector('[type=submit]');
 if(submit)submit.textContent='Remove';
}
async function restoreTask(id,revision){
 if(busy||phase!=='ready'||!overlay.hidden)return;
 if(authRefreshing||resetState.active){toast('Wait for the app to finish syncing, then try again.');return;}
 const task=data.tasks.find(t=>t.id===id&&t.removed);
 if(!task&&revision===undefined)return;
 const session=generation;
 busy=true;
 appUpdater?.refresh();
 try{
  await backend.setTaskRemoved(id,false,revision??task.revision);
  if(session===generation)toast('Task restored.');
 }catch(error){if(session===generation)toast(friendlyError(error));}
 finally{if(session===generation){busy=false;appUpdater?.refresh();}}
}
function taskForm(id){if(phase!=='ready')return;const task=activeTasks().find(t=>t.id===id);if(id&&!task)return;
 const remove=task?`<button type="button" class="ols-text-btn danger-action" data-task-remove="${esc(task.id)}">Remove task</button>`:'';
 if(task?.done){sheet('Completed task',`<h3>${esc(task.title)}</h3><p class="task-due">${esc(task.dueDate?`Due ${dateText(task.dueDate)}`:'No due date')}</p>${meta(task.completedName||profileName(task.completedBy),timeText(task.completedAt))}<p class="list-note">${esc(task.note)}</p>${task.repeat!=='none'?'<p class="ols-note completion-note">Reopen this date if it was marked done by mistake. Tasks for other dates will stay as they are.</p>':''}<button class="ols-primary" data-reopen="${esc(task.id)}">Reopen task</button>${remove}`);return;}
 const options=[[user.uid,myName()],[partner()?.id||'partner',partnerName()]],value=task?(mine(task)?user.uid:partner()?.id||'partner'):user.uid;
 sheet(task?'Edit task':'New task',field('What needs doing?','title','text',task?.title||'','required maxlength="160" autocomplete="off"')+`<label class="ols-field">Note <textarea name="note" maxlength="2000" placeholder="Anything that would help…">${esc(task?.note||'')}</textarea></label><label class="ols-field">Who’s taking this one?<select name="assignee">${options.map(([id,name])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(name)}</option>`).join('')}</select></label><div class="ols-grid2">${field('Due date','dueDate','date',task?.dueDate||'','min="1900-01-01" max="2100-12-31"')}<label class="ols-field">Repeat<select name="repeat">${['none','daily','weekly','monthly'].map(r=>`<option value="${r}" ${r===(task?.repeat||'none')?'selected':''}>${r==='none'?'Doesn’t repeat':r[0].toUpperCase()+r.slice(1)}</option>`).join('')}</select></label></div><label class="checkbox-label"><input type="checkbox" name="priority" ${task?.priority?'checked':''}> Make this a priority</label>${field('Bill amount (RM, optional)','amount','text',task?.amountSen?(task.amountSen/100).toFixed(2):'','inputmode="decimal" maxlength="10" placeholder="e.g. 89.00"')}<p class="quiet">Repeating tasks get their next due date when you mark them done. A monthly task keeps its original day where possible.</p>${remove}`,async form=>{
 const input={...Object.fromEntries(form),priority:form.has('priority')};try{validateTask(input,options.map(x=>x[0]));}catch(e){throw safeError(e.message);}await backend.saveTask(task?.id,input,task?.revision,options.map(x=>x[0]));});
}
function profileForm(){
 const baseline={name:myName(),relationshipStart:data.space.relationshipStart||'',photo:myProfile()?.photo||null};let editor;
 sheet('Edit profile',`<div id="photo-editor"></div>`+field('My name','name','text',baseline.name,'required maxlength="40" autocomplete="given-name"')+field('The day we began','relationshipStart','date',baseline.relationshipStart,`min="1900-01-01" max="${dayKey()}"`)+`<p class="quiet">Your partner can set their own name and photo after signing in.</p>`,async form=>{
  const gen=generation,patch=settingsPatch(Object.fromEntries(form),baseline),photo=await editor.value();if(gen!==generation)throw safeError('Your sign-in changed.');if(!samePhoto(photo,baseline.photo))patch.photo=photo;await backend.saveSettings(patch,baseline);
 });editor=mountPhotoEditor(document.getElementById('photo-editor'),baseline.photo,'profile',media);sheetCleanup=()=>editor.dispose();sheetBaseline=formFingerprint(overlay.querySelector('form'));
}

function confirmEarly(task){
 sheet('Mark this early?',`<h3>${esc(task.title)}</h3><p class="task-due">Due ${esc(dateText(task.dueDate))}</p><p class="ols-note completion-note">This task is for a later day. Ready to mark it done now?</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-action="confirm-completion">Mark done</button></div>`);
 pendingCompletion={id:task.id,revision:task.revision,dueDate:task.dueDate};
}
async function complete(id,done,options={}){
 if(busy||phase!=='ready')return;
 if(authRefreshing){toast('We’re checking your sign-in. Wait a moment and try again.');return;}
 const task=data.tasks.find(t=>t.id===id);if(!task)return;
 const ownedSheet=overlay.hidden?null:activeSheetId;
 const closeOwnedSheet=()=>{if(ownedSheet!==null&&activeSheetId===ownedSheet){sheetBusy=false;closeSheet(ownedSheet);}};
 if(options.expectedRevision!==undefined&&task.revision!==options.expectedRevision&&task.done!==done){
  closeOwnedSheet();toast('This task changed on another device. Open its latest record and try again.');return;
 }
 if(done&&!task.done&&task.dueDate>dayKey()&&options.confirmedDueDate!==task.dueDate){confirmEarly(task);return;}
 busy=true;const gen=generation;
 const buttons=ownedSheet!==null?[...overlay.querySelectorAll('button')]:[];
 if(ownedSheet!==null){sheetBusy=true;buttons.forEach(b=>b.disabled=true);}
 const undoButton=document.querySelector('[data-action="undo-completion"]');if(undoButton)undoButton.disabled=true;
 appUpdater?.refresh();
 try{
  const result=await backend.completeTask(id,done,myName(),{expectedRevision:options.expectedRevision??task.revision,confirmedDueDate:options.confirmedDueDate});
  if(gen!==generation)return;
  closeOwnedSheet();
  // A new form may have opened while a list action was saving. Leave it alone.
  if(overlay.hidden){
   const date=task.dueDate?` for ${dateText(task.dueDate)}`:'';
   if(!result.changed)toast(done?'This task is already done.':'This task is already open.');
   else toast(done?`Done${date} ♡`:`Task reopened${date}.`,done?{id,revision:result.revision}:null);
  }
 }catch(error){if(gen===generation){closeOwnedSheet();toast(friendlyError(error));}}
 finally{if(gen===generation){busy=false;if(activeSheetId===ownedSheet)sheetBusy=false;buttons.forEach(b=>b.disabled=false);if(undoButton?.isConnected)undoButton.disabled=false;appUpdater?.refresh();}}
}
function clearPrivateState(){restockDrafts.clear();taskSearchOpen=false;calendarExpanded=false;resetView.dispose();resetState={};restockTab='needed';restockQuery='';restockScreen='overview';restockTripsTab='active';restockTripId=null;restockShortcutsExpanded=false;pendingSheetFocus=null;previousFocus=null;actionTrigger=null;chatView?.dispose();chatView=null;babyTab='daily';growthQuery='';growthMetricKey='weightKg';vaccineQuery='';milestoneQuery='';documentQuery='';appointmentQuery='';babyAlbumQuery='';media.clear();navigation?.dispose();navigation=null;authRefreshing=false;subscriptions.forEach(stop=>stop());subscriptions=[];data={space:{},profiles:[],tasks:[],restock:[],restockTrips:[],restockShortcuts:[],events:[],bills:[],billRecords:[],expenses:[],income:[],wishes:[],savingsGoals:[],savingsEntries:[],notes:[],noteItems:[],recipes:[],memories:[],albums:[],baby:{},babyLogs:[],babyGrowth:[],babyVaccines:[],babyMilestones:[],babyDocuments:[]};loaded=new Set();sourceFresh=new Map();fromCache=true;query='';filter='all';page='Home';calendarDate=dayKey();calendarMonth=calendarDate.slice(0,7)+'-01';billMonth=dayKey().slice(0,7);expenseMonth=dayKey().slice(0,7);financeMode='cycle';financeMonth=null;financeDetailMonth=null;financePaidOpen=false;incomeMonth=expenseMonth;wishFilter='All';savingsGoalId=null;noteId=null;recipeId=null;memoryId=null;memoryAlbum='all';memoryQuery='';babyQuery='';babyFilter='all';memoriesListContext={scroll:0,anchor:null,offset:0};recipeQuery='';recipesListContext={scroll:0,anchor:null,offset:0};taskView='focus';taskQuery='';priorityOnly=false;taskRepeat='any';taskIncludeDone=true;noteQuery='';noteType='all';notesListContext={scroll:0,anchor:null,offset:0};homeSearchOpen=false;closingGroups.clear();sheetBusy=false;closeSheetLocal();dismissToast();}
async function signOutNow(message=''){++authCheck;++generation;clearPrivateState();user=null;phase='signed-out';authError=message;busy=false;render();try{await backend.logout();}catch{authError='Sign-out could not finish. Keep this screen open and try again once you’re online.';render();}}
async function onAuth(next){
 const check=++authCheck;
 if(next && user?.uid===next.uid && phase==='ready'){
  const gen=generation;authRefreshing=true;connectionState();appUpdater?.refresh();
  try{
   await backend.revalidate(next);
   if(check!==authCheck||gen!==generation)return;
   user=next;authRefreshing=false;connectionState();chatView?.refresh();appUpdater?.refresh();
  }catch(error){
   if(check!==authCheck||gen!==generation)return;
   const retryable=!navigator.onLine||['unavailable','auth/network-request-failed','deadline-exceeded'].includes(error?.code);
   if(retryable){connectionState();appUpdater?.refresh();}
   else await signOutNow(friendlyError(error));
  }
  return;
 }
 const gen=++generation;clearPrivateState();user=next;busy=false;
 if(!next){phase='signed-out';render();return;}phase='checking';render();
 try{await backend.open(next);if(gen!==generation)return;startChat();subscriptions=backend.subscribe((key,value,cached,pending)=>{if(gen!==generation||!sharedKeys.includes(key))return;data[key]=value;loaded.add(key);sourceFresh.set(key,!cached&&!pending);fromCache=sharedKeys.some(k=>sourceFresh.get(k)!==true);if(sharedKeys.every(k=>loaded.has(k))){phase='ready';authError='';if(!navigation){const route=location.hash.slice(1).toLowerCase();page=pages.find(p=>p.toLowerCase()===route)||'Home';if(page==='Planner')page='Tasks';ensureNavigation();}render();}},error=>{if(gen!==generation)return;signOutNow(friendlyError(error));});if(backend.watchReset)subscriptions.push(backend.watchReset((v,cached)=>{if(gen===generation)receiveResetState(v,cached);},e=>{if(gen===generation)signOutNow(friendlyError(e));}));}
 catch(e){if(gen!==generation)return;authError=friendlyError(e);await signOutNow(authError);}
}
function exportPhotos(){
 if(resetState.active){toast('Finish the reset before making a new backup.');return;}
 if(phase!=='ready'||authRefreshing||busy||sheetBusy||fromCache||!navigator.onLine){toast('Please reconnect and wait for the latest data before exporting.');return;}
 const snapshot=JSON.parse(JSON.stringify(backupContents())),gen=generation;let inventory,parts,index=0,url=null,working=false,closed=false,chatCollected=false;
 sheet('Back up data and photos','<p class="ols-note">Includes our shared data and all stored photos, including retained older uploads. Larger backups have several ZIP parts. Keep every part privately.</p><p id="backup-status" role="status" aria-live="polite">Checking our photos…</p><a class="ols-primary backup-download" id="backup-download" hidden>Download ZIP</a><button class="ols-secondary" id="backup-next" hidden>Prepare next part</button><p class="quiet">Closing this window stops the backup. No automatic import is available yet.</p>');
 const owner=activeSheetId,status=document.getElementById('backup-status'),link=document.getElementById('backup-download'),next=document.getElementById('backup-next');
 const alive=()=>!closed&&gen===generation&&owner===activeSheetId;
 const check=()=>{if(!alive())throw new Error('Backup closed.');};
 sheetCleanup=()=>{closed=true;if(url)URL.revokeObjectURL(url);url=null;link.removeAttribute('href');};
 async function prepare(){if(working||!alive())return;working=true;next.hidden=true;link.hidden=true;if(url){URL.revokeObjectURL(url);url=null;}
  try{
   if(!chatCollected){status.textContent='Collecting our complete chat…';snapshot.chatMessages=await backend.allChat(check);check();chatCollected=true;}
   if(!inventory){await media.status();check();inventory=await media.inventory();check();parts=backupParts(inventory);for(const path of requiredPhotos(snapshot))if(!inventory.some(i=>i.path===path))throw new Error('A saved photo is missing. Backup stopped.');}
   status.textContent=`Preparing part ${index+1} of ${parts.length}…`;
   const blob=await buildBackupPart(snapshot,inventory,index,media,(i,total)=>{check();status.textContent=`Part ${index+1} of ${parts.length} · photo ${i} of ${total}`;});check();
   url=URL.createObjectURL(blob);link.href=url;link.download=`sama-sama-${snapshot.exportedAt.slice(0,10)}-part-${index+1}-of-${parts.length}.zip`;link.textContent=`Download part ${index+1} of ${parts.length}`;link.hidden=false;
   status.textContent=`Part ${index+1} is ready. Download and save it before continuing.`;
  }catch(e){if(alive()){status.textContent=e.message||'The backup failed. Try again.';next.textContent='Try this part again';next.hidden=false;}}
  finally{working=false;}
 }
 link.addEventListener('click',()=>{if(index+1<parts.length){next.textContent='I saved this part · prepare next';next.hidden=false;}else status.textContent='All parts prepared. Check that every ZIP was saved in Files.';});
 next.addEventListener('click',()=>{if(link.hidden===false)index++;prepare();});prepare();
}
function backupContents(chatMessages=[]){return {app:'Our Little Space',version:22,appVersion:APP_VERSION,exportedAt:new Date().toISOString(),scope:[...sharedKeys,'chatMessages'],...data,chatMessages};}
async function exportData(){
 if(resetState.active){toast('Finish the reset before making a new backup.');return;}
 if(phase!=='ready'||authRefreshing||busy||sheetBusy||fromCache||!navigator.onLine){toast('Please reconnect and wait for the latest data before exporting.');return;}
 const gen=generation,snapshot=JSON.parse(JSON.stringify(backupContents()));busy=true;appUpdater?.refresh();toast('Collecting our complete chat for backup…');
 try{snapshot.chatMessages=await backend.allChat(()=>{if(gen!==generation)throw new Error('Backup cancelled.');});if(gen!==generation)return;const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`sama-sama-${dayKey()}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Backup prepared. Keep the downloaded file private.');}
 catch(e){if(gen===generation)toast(friendlyError(e));}finally{if(gen===generation){busy=false;appUpdater?.refresh();}}
}
// Touch Safari can leave a textarea focused when tapping a button. Capture the
// actual action before child handlers open a sheet; never retain it past this event.
root.addEventListener('click',event=>{const trigger=event.target.closest('button,a,summary');actionTrigger=trigger;setTimeout(()=>{if(actionTrigger===trigger)actionTrigger=null;},0);},true);
main.addEventListener('click',event=>{
 const button=event.target.closest('button');if(!button||phase!=='ready'||!overlay.hidden)return;
 if(button.dataset.action==='home-add-expense'&&page==='Home')expenseForm();
 if(button.dataset.action==='finance-paid-bills'&&page==='Finance')openFinancePaidBills();
 if(button.dataset.financePayment&&page==='Finance'&&financePaidOpen)financePaymentDetail(button.dataset.financePayment);
});
root.addEventListener('click',async event=>{const button=event.target.closest('button');if(!button)return;
 if(button.dataset.restockTripsTab){
  const tab=button.dataset.restockTripsTab;
  if(tab!==restockTripsTab){restockTripsTab=tab;restockQuery='';render();main.querySelector('[data-restock-trips-tab][aria-pressed=true]')?.focus({preventScroll:true});}
  return;
 }
 if(button.dataset.taskRemove){confirmTaskRemoval(button.dataset.taskRemove);return;}
 if(button.dataset.taskRestore){await restoreTask(button.dataset.taskRestore);return;}
if(button.dataset.restockScreen){restockVisit(button.dataset.restockScreen,button.dataset.restockScreen==='shortcuts'?restockTripId:null);return;}if(button.dataset.restockTrip){const t=data.restockTrips.find(t=>t.id===button.dataset.restockTrip);if(page==='Home'&&(!t||t.archived||t.removed))restockVisit('overview');else restockVisit('trip',button.dataset.restockTrip,t?.archived?'bought':'needed');return;}if(button.dataset.restockShortcutAdd){const s=data.restockShortcuts.find(s=>s.id===button.dataset.restockShortcutAdd&&!s.removed);if(s)restockQuickAdd(s);return;}if(button.dataset.restockShortcut){restockShortcutForm(button.dataset.restockShortcut);return;}if(button.dataset.removeRestockShortcut){removeRestockShortcut(button.dataset.removeRestockShortcut);return;}if(button.dataset.restockCopyTo){restockForm(button.dataset.source,null,false,false,button.dataset.restockCopyTo);return;}if(button.dataset.restockCopy){restockCopyChooser(button.dataset.restockCopy);return;}if(button.dataset.restockOpen){openRestockItem(button.dataset.restockOpen);return;}if(button.dataset.restockMark){markBought(button.dataset.restockMark,button.dataset.value==='true',Number(button.dataset.revision));return;}if(button.dataset.memoryPhoto){const m=data.memories.find(m=>m.id===button.dataset.memoryPhoto);if(m)openPhotoViewer(m.photo,m.caption,'Memory');return;}if(button.dataset.recipePhoto){const r=data.recipes.find(r=>r.id===button.dataset.recipePhoto);if(r)openPhotoViewer(r.photo,r.title,'Recipe');return;}if(button.dataset.confirmChatDiscard){chatView?.discard(button.dataset.confirmChatDiscard);closeSheet();return;}if(button.dataset.chatEdit){editChatForm(button.dataset.chatEdit);return;}if(button.dataset.chatPin){pinChatMessage(button.dataset.chatPin,button.dataset.value==='true',Number(button.dataset.revision));return;}if(button.dataset.babyDocument){documentDetail(button.dataset.babyDocument);return;}if(button.dataset.editDocument){documentForm(button.dataset.editDocument);return;}if(button.dataset.documentRemove){if(button.dataset.value==='true')confirmDocumentRemoval(button.dataset.documentRemove,Number(button.dataset.revision));else removeDocument(button.dataset.documentRemove,false,Number(button.dataset.revision));return;}if(button.dataset.confirmDocument){removeDocument(button.dataset.confirmDocument,true,Number(button.dataset.revision));return;}if(button.dataset.milestone){milestoneDetail(button.dataset.milestone);return;}if(button.dataset.milestoneIdea){milestoneIdea(button.dataset.milestoneIdea);return;}if(button.dataset.editMilestone){milestoneForm(button.dataset.editMilestone);return;}if(button.dataset.milestoneRemove){if(button.dataset.value==='true')confirmMilestoneRemoval(button.dataset.milestoneRemove,Number(button.dataset.revision));else removeMilestone(button.dataset.milestoneRemove,false,Number(button.dataset.revision));return;}if(button.dataset.confirmMilestone){removeMilestone(button.dataset.confirmMilestone,true,Number(button.dataset.revision));return;}if(button.dataset.vaccine){vaccineDetail(button.dataset.vaccine);return;}if(button.dataset.editVaccine){vaccineForm(button.dataset.editVaccine);return;}if(button.dataset.vaccineGiven){vaccineGivenForm(button.dataset.vaccineGiven);return;}if(button.dataset.vaccineReopen){confirmVaccineAction(button.dataset.vaccineReopen,'given',Number(button.dataset.revision));return;}if(button.dataset.vaccineRemove){if(button.dataset.value==='true')confirmVaccineAction(button.dataset.vaccineRemove,'removed',Number(button.dataset.revision));else changeVaccine(button.dataset.vaccineRemove,'removed',false,Number(button.dataset.revision));return;}if(button.dataset.confirmVaccine){changeVaccine(button.dataset.confirmVaccine,button.dataset.field,button.dataset.field==='removed',Number(button.dataset.revision));return;}if(button.dataset.babyTab){switchBabyTab(button.dataset.babyTab);return;}if(button.dataset.growthMetric){growthMetricKey=growthMetric(button.dataset.growthMetric).key;render();return;}if(button.dataset.growth){growthDetail(button.dataset.growth);return;}if(button.dataset.editGrowth){growthForm(button.dataset.editGrowth);return;}if(button.dataset.growthRemove){if(button.dataset.value==='true')confirmGrowthRemoval(button.dataset.growthRemove,Number(button.dataset.revision));else removeGrowth(button.dataset.growthRemove,false,Number(button.dataset.revision));return;}if(button.dataset.confirmGrowth){removeGrowth(button.dataset.confirmGrowth,true,Number(button.dataset.revision));return;}if(button.dataset.babyFilter){babyFilter=button.dataset.babyFilter;render();return;}if(button.dataset.babyQuick){babyQuick(button.dataset.babyQuick);return;}if(button.dataset.babyLog){babyLogDetail(button.dataset.babyLog);return;}if(button.dataset.editBabyLog){const l=data.babyLogs.find(l=>l.id===button.dataset.editBabyLog);if(l)babyLogForm(l.kind,l.id,'edit');return;}if(button.dataset.endSleep){babyLogForm('sleep',button.dataset.endSleep,'end');return;}if(button.dataset.babyRemove){if(button.dataset.value==='true')confirmBabyRemoval(button.dataset.babyRemove,Number(button.dataset.revision));else removeBabyLog(button.dataset.babyRemove,false,Number(button.dataset.revision));return;}if(button.dataset.confirmBaby){removeBabyLog(button.dataset.confirmBaby,true,Number(button.dataset.revision));return;}if(button.dataset.taskView){taskView=button.dataset.taskView;render();return;}if(button.dataset.noteType){noteType=button.dataset.noteType;notesListContext={scroll:0,anchor:null,offset:0};render();return;}if(button.dataset.homeDate){visitPage('Calendar',{calendarDate:button.dataset.homeDate});return;}if(button.dataset.page){navigate(button.dataset.page);return;}if(button.dataset.theme){setTheme(button.dataset.theme);return;}if(button.dataset.filter){filter=button.dataset.filter;render();root.querySelector(`[data-filter="${filter}"]`)?.scrollIntoView({inline:'nearest',block:'nearest'});return;}if(button.dataset.wishFilter){wishFilter=button.dataset.wishFilter;render();root.querySelector(`[data-wish-filter="${wishFilter}"]`)?.scrollIntoView({inline:'nearest',block:'nearest'});return;}if(button.dataset.memoryFilter!==undefined){memoryAlbum=button.dataset.memoryFilter;memoriesListContext={scroll:0,anchor:null,offset:0};render();return;}if(button.dataset.memory){openMemory(button.dataset.memory);return;}if(button.dataset.album){visitPage('Memories',{memoryAlbum:button.dataset.album});return;}if(button.dataset.editMemory){memoryForm(button.dataset.editMemory);return;}if(button.dataset.editAlbum){albumForm(button.dataset.editAlbum);return;}if(button.dataset.memoryRemove){if(button.dataset.value==='true')confirmMemoryRemoval(button.dataset.entity,button.dataset.memoryRemove,Number(button.dataset.revision));else removeMemory(button.dataset.entity,button.dataset.memoryRemove,false,Number(button.dataset.revision));return;}if(button.dataset.confirmMemory){removeMemory(button.dataset.entity,button.dataset.confirmMemory,true,Number(button.dataset.revision));return;}if(button.dataset.permanent){permanentConfirmation(button.dataset.kind,button.dataset.permanent);return;}if(button.dataset.restockRemove){restockRemoval(button.dataset.kind,[button.dataset.restockRemove]);return;}if(button.dataset.restockRestore){restockRemoval(button.dataset.kind,[button.dataset.restockRestore],false);return;}if(button.dataset.recipe){openRecipe(button.dataset.recipe);return;}if(button.dataset.editRecipe){recipeForm(button.dataset.editRecipe);return;}if(button.dataset.recipeRemove){if(button.dataset.value==='true')confirmRecipeRemoval(button.dataset.recipeRemove,Number(button.dataset.revision));else removeRecipe(button.dataset.recipeRemove,false,Number(button.dataset.revision));return;}if(button.dataset.confirmRecipe){removeRecipe(button.dataset.confirmRecipe,true,Number(button.dataset.revision));return;}if(button.dataset.note){openNote(button.dataset.note);return;}if(button.dataset.editNote){noteForm(button.dataset.editNote);return;}if(button.dataset.noteItem){noteItemDetail(button.dataset.noteItem);return;}if(button.dataset.editNoteItem){const i=data.noteItems.find(i=>i.id===button.dataset.editNoteItem);if(i)noteItemForm(i.noteId,i.id);return;}if(button.dataset.noteCheck){changeNoteState('item',button.dataset.noteCheck,'done',button.dataset.value==='true',Number(button.dataset.revision));return;}if(button.dataset.notePin){changeNoteState('note',button.dataset.notePin,'pinned',button.dataset.value==='true',Number(button.dataset.revision));return;}if(button.dataset.noteRemove){if(button.dataset.value==='true')confirmNoteRemoval(button.dataset.entity,button.dataset.noteRemove,Number(button.dataset.revision));else changeNoteState(button.dataset.entity,button.dataset.noteRemove,'removed',false,Number(button.dataset.revision));return;}if(button.dataset.confirmNote){changeNoteState(button.dataset.entity,button.dataset.confirmNote,'removed',true,Number(button.dataset.revision));return;}if(button.dataset.savingsGoal){openSavingsGoal(button.dataset.savingsGoal);return;}if(button.dataset.editGoal){savingsGoalForm(button.dataset.editGoal);return;}if(button.dataset.savingsEntry){savingsEntryDetail(button.dataset.savingsEntry);return;}if(button.dataset.editSavingsEntry){const e=data.savingsEntries.find(e=>e.id===button.dataset.editSavingsEntry);if(e)savingsEntryForm(e.goalId,e.id);return;}if(button.dataset.savingsRemove){if(button.dataset.value==='true')confirmSavingsRemoval(button.dataset.entity,button.dataset.savingsRemove,Number(button.dataset.revision));else removeSavings(button.dataset.entity,button.dataset.savingsRemove,false,Number(button.dataset.revision));return;}if(button.dataset.confirmSavings){removeSavings(button.dataset.entity,button.dataset.confirmSavings,true,Number(button.dataset.revision));return;}if(button.dataset.wish){wishDetail(button.dataset.wish);return;}if(button.dataset.editWish){wishForm(button.dataset.editWish);return;}if(button.dataset.wishDone){changeWish(button.dataset.wishDone,'done',button.dataset.value==='true',Number(button.dataset.revision));return;}if(button.dataset.wishRemove){if(button.dataset.value==='true')confirmWishRemoval(button.dataset.wishRemove,Number(button.dataset.revision));else changeWish(button.dataset.wishRemove,'removed',false,Number(button.dataset.revision));return;}if(button.dataset.confirmWish){changeWish(button.dataset.confirmWish,'removed',true,Number(button.dataset.revision));return;}if(button.dataset.financeMode){changeFinanceMode(button.dataset.financeMode);return;}if(button.dataset.billPayment){const item=currentBill(button.dataset.billPayment,button.dataset.month);if(item?.paid)billPaymentForm(item);return;}if(button.dataset.noteStep){stepNote(Number(button.dataset.noteStep));return;}if(button.dataset.financeRecordStep){stepFinanceRecords(Number(button.dataset.financeRecordStep));return;}if(button.dataset.cashMonth){changeCashMonth(button.dataset.cashMonth,Number(button.dataset.step));return;}if(button.dataset.income){incomeDetail(button.dataset.income);return;}if(button.dataset.editIncome){incomeForm(button.dataset.editIncome);return;}if(button.dataset.incomeState){const revision=Number(button.dataset.revision);if(button.dataset.removed==='true')confirmIncomeRemoval(button.dataset.incomeState,revision);else await changeMoneyEntryRemoved('income',button.dataset.incomeState,false,revision);return;}if(button.dataset.confirmIncome){await changeMoneyEntryRemoved('income',button.dataset.confirmIncome,true,Number(button.dataset.revision));return;}if(button.dataset.expense){expenseDetail(button.dataset.expense);return;}if(button.dataset.editExpense){expenseForm(button.dataset.editExpense);return;}if(button.dataset.expenseState){if(button.dataset.removed==='true')confirmExpenseRemoval(button.dataset.expenseState,Number(button.dataset.revision));else removeExpense(button.dataset.expenseState,false,Number(button.dataset.revision));return;}if(button.dataset.confirmExpense){removeExpense(button.dataset.confirmExpense,true,Number(button.dataset.revision));return;}if(button.dataset.expenseStep){expenseMonth=shiftMonth(expenseMonth+'-01',Number(button.dataset.expenseStep)).slice(0,7);render();return;}if(button.dataset.bill){billForm(button.dataset.bill,button.dataset.month);return;}if(button.dataset.billPay){payBill(button.dataset.billPay,button.dataset.month,button.dataset.paid==='true',{planRevision:Number(button.dataset.planRevision),recordRevision:Number(button.dataset.recordRevision)});return;}if(button.dataset.billStep){billMonth=shiftMonth(billMonth+'-01',Number(button.dataset.billStep)).slice(0,7);render();return;}if(button.dataset.event){eventDetail(button.dataset.event,button.dataset.date);return;}if(button.dataset.editEvent){eventForm(button.dataset.editEvent);return;}if(button.dataset.eventState){confirmEventState(button.dataset.eventState,button.dataset.cancelled==='true',Number(button.dataset.revision));return;}if(button.dataset.calendarStep){const step=Number(button.dataset.calendarStep);setCalendarDate(calendarExpanded?shiftMonth(calendarMonth,step):shiftCalendarWeek(calendarDate,step));render();return;}if(button.dataset.calendarDate){setCalendarDate(button.dataset.calendarDate);render();return;}if(button.dataset.timeline){timelineSheet(button.dataset.timeline);return;}if(button.dataset.restockTab){restockTab=button.dataset.restockTab==='bought'?'bought':'needed';render();main.querySelector('[data-restock-tab][aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});return;}if(button.dataset.buyAgain){restockForm(button.dataset.buyAgain,null,true);return;}if(button.dataset.restockSeparate!==undefined){const suggestion=RESTOCK_SUGGESTIONS[Number(button.dataset.restockSeparate)];if(suggestion)restockForm(null,suggestion,false,true);return;}if(button.dataset.restock){restockForm(button.dataset.restock);return;}if(button.dataset.bought){markBought(button.dataset.bought,true);return;}if(button.dataset.suggestion!==undefined){const suggestion=RESTOCK_SUGGESTIONS[Number(button.dataset.suggestion)];if(suggestion)restockQuickAdd(suggestion);return;}if(button.dataset.task){taskForm(button.dataset.task);return;}if(button.dataset.complete){const t=data.tasks.find(t=>t.id===button.dataset.complete);if(t)complete(t.id,!t.done);return;}if(button.dataset.reopen){complete(button.dataset.reopen,false);return;}
 switch(button.dataset.action){case 'undo-task-removal':{const e=toastAction;if(e?.kind==='task-removed')await restoreTask(e.id,e.revision);break;}
 case 'manage-restock':restockManage();break;
 case 'copy-restock-remaining':restockCopyRemaining();break;
 case 'restock-add-details':{
  const location=restockCurrentLocation(),draft=restockDrafts.get(location);
  try{
   const items=restockQuickItems(draft?.title||'');
   if(items.length>1){restockBatchReview(location,items);break;}
   const item=items[0];
   restockForm(null,item?restockDraftInput(location,item.title,item.quantity):null,false,false,null,draft);
  }catch(error){toast(friendlyError(error));}
  break;
 }
 case 'select-restock':restockSelectItems();break;case 'undo-cleanup':await undoCleanup();break;case 'edit-restock-trip':restockTripForm(true);break;case 'finish-restock-trip':restockFinish(true);break;case 'reopen-restock-trip':restockFinish(false);break;case 'expand-restock-shortcuts':restockShortcutsExpanded=!restockShortcutsExpanded;render();break;case 'clear-restock-search':restockQuery='';render();break;case 'clear-appointment-search':appointmentQuery='';render();break;case 'clear-document-search':documentQuery='';render();break;case 'undo-document':{const u=toastAction;if(u?.kind==='document')await removeDocument(u.id,false,u.revision);break;}case 'leap-guide':leapGuideSheet();break;case 'new-milestone':milestoneForm();break;case 'clear-milestone-search':milestoneQuery='';render();break;case 'undo-milestone':{const u=toastAction;if(u?.kind==='milestone')await removeMilestone(u.id,false,u.revision);break;}case 'vaccine-template':vaccineTemplatePreview();break;case 'clear-vaccine-search':vaccineQuery='';render();break;case 'undo-vaccine':{const u=toastAction;if(u?.kind==='vaccine')await changeVaccine(u.id,u.field,false,u.revision);break;}case 'clear-growth-search':growthQuery='';render();break;case 'undo-growth':{const u=toastAction;if(u?.kind==='growth')await removeGrowth(u.id,false,u.revision);break;}case 'baby-profile':babyProfileForm();break;case 'new-baby-log':babyLogChooser();break;case 'past-sleep':babyLogForm('sleep',null,'past');break;case 'undo-baby':{const u=toastAction;if(u?.kind==='baby')await removeBabyLog(u.id,false,u.revision);break;}case 'reminders-info':sheet('Gentle reminders','<p class="list-note">Push notifications and summaries are coming in a later update.</p>');break;case 'home-search':if(homeSearchOpen)document.getElementById('home-search')?.focus();else openHomeSearch();break;case 'close-home-search':goBack();break;case 'nav-more':toggleMoreMenu();break;case 'toggle-task-search':taskSearchOpen=!taskSearchOpen;render();if(taskSearchOpen)document.getElementById('task-search')?.focus({preventScroll:true});break;case 'task-filters':taskFilters();break;case 'show-overdue':visitPage('Tasks',{overdue:true});break;case 'priority-filter':priorityOnly=!priorityOnly;render();break;case 'clear-task-search':taskQuery='';priorityOnly=false;filter='all';taskView='focus';taskRepeat='any';taskIncludeDone=true;render();break;case 'clear-note-search':noteQuery='';noteType='all';render();break;case 'login': if(!navigator.onLine||!backend||phase==='checking'||busy)return;busy=true;authError='';const promise=backend.login();render();try{await promise;}catch(e){authError=friendlyError(e);busy=false;render();}break;
 case 'reset-demo':sheet('Reset demo?', '<p class="ols-note">Restore the original sample records and clear edits in this browser.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" data-action="confirm-demo-reset">Reset sample data</button></div>');break;
 case 'confirm-demo-reset':resetDemoStorage();clearPrivateState();history.replaceState(null,'',location.pathname);location.reload();break;
 case 'reload':location.reload();break;case 'theme':setTheme(root.dataset.theme==='dark'?'light':'dark');break;case 'close':requestCloseSheet();break;case 'back':goBack();break;
 case 'confirm-completion':{const pending=pendingCompletion;if(pending)await complete(pending.id,true,{expectedRevision:pending.revision,confirmedDueDate:pending.dueDate});break;}
 case 'undo-restock':{const undo=toastAction;if(undo?.kind==='restock')await markBought(undo.id,false,undo.revision);break;}
 case 'undo-completion':{const undo=toastAction;if(undo)await complete(undo.id,false,{expectedRevision:undo.revision});break;}
 case 'use-baby-album':useBabyAlbum();break;case 'clear-baby-album-search':babyAlbumQuery='';render();break;case 'new-album':albumForm();break;case 'manage-albums':albumsSheet();break;case 'clear-memory-search':memoryQuery='';memoryAlbum='all';render();break;case 'undo-memory':{const u=toastAction;if(u?.kind==='memory')await removeMemory(u.entity,u.id,false,u.revision);break;}case 'recipes-list':showRecipesList();break;case 'clear-recipe-search':recipeQuery='';render();break;case 'undo-recipe':{const u=toastAction;if(u?.kind==='recipe')await removeRecipe(u.id,false,u.revision);break;}case 'notes-list':showNotesList();break;case 'undo-note':{const u=toastAction;if(u?.kind==='note')await changeNoteState(u.entity,u.id,u.field,false,u.revision);break;}case 'savings-list':goBack();break;case 'undo-savings':{const u=toastAction;if(u?.kind==='savings')await removeSavings(u.entity,u.id,false,u.revision);break;}case 'undo-wish':{const u=toastAction;if(u?.kind==='wish')await changeWish(u.id,u.field,false,u.revision);break;}case 'update-app':appUpdater?.apply();break;case 'expenses-current':expenseMonth=dayKey().slice(0,7);render();break;case 'undo-income':{const u=toastAction;if(u?.kind==='income')await changeMoneyEntryRemoved('income',u.id,false,u.revision);break;}case 'undo-expense':{const u=toastAction;if(u?.kind==='expense')await removeExpense(u.id,false,u.revision);break;}case 'adjust-pay-cycle':if(financeMode==='cycle')adjustPayCycle();break;case 'finance-calendar-records':financeDetailMonth=null;render();break;case 'bills-current':billMonth=dayKey().slice(0,7);render();break;case 'undo-bill':{const u=toastAction;if(u?.kind==='bill')await payBill(u.id,u.month,false,u);break;}case 'calendar-today':setCalendarDate(dayKey());render();break;case 'calendar-expand':calendarExpanded=!calendarExpanded;render();break;case 'profile':profileForm();break;case 'signout':await signOutNow();break;case 'reset-data':resetView.open();break;case 'export':exportPhotos();break;case 'export-json':exportData();break;
 case 'install':if(installPrompt){await installPrompt.prompt();installPrompt=null;}else sheet('Install app','<p class="list-note"><b>iPhone / iPad</b><br>Open this address in Safari. Tap Share, then Add to Home Screen. Choose Open as Web App if shown, then Add.<br><br><b>Android</b><br>Open this address in Chrome. Tap the three-dot menu, then Add to Home screen or Install app.<br><br>Open the installed app and sign in there too if asked. Open the sample demo again from its own address.</p>');break;
 }});
root.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;
 if(button.dataset.babySide){const timer=babyTimer();timer?.press(button.dataset.babySide,()=>backend.newBabyLogId());renderNursingTimer();return;}
 if(button.dataset.updateAsset){savingsAssetForm(button.dataset.updateAsset);return;}
 if(button.dataset.groceryMonth){groceryMonth=button.dataset.groceryMonth;render();main.querySelector('[data-group="restock:groceries"]')?.setAttribute('open','');return;}
 switch(button.dataset.action){
  case 'baby-breast':babyNursingForm();break;
  case 'baby-manual':babyManualForm();break;
  case 'baby-bottle':babyLogForm('feed');break;
  case 'baby-timer-pause':babyTimer()?.pause();renderNursingTimer();break;
  case 'baby-timer-reset':babyTimer()?.clear();renderNursingTimer();break;
  case 'record-grocery-total':groceryPaymentForm(false);break;
  case 'undo-grocery-payment':void undoGroceryTotal();break;
  case 'new-savings-asset':savingsAssetForm();break;
  case 'scan-expenses':importExpenseSheet();break;
 }
});
fab.addEventListener('click',()=>{
 if(fab.hidden||fab.inert||!overlay.hidden||root.classList.contains('keyboard-open'))return;
 pageCreation()?.[1]();
});
main.addEventListener('submit',event=>{
 if(!event.target.matches('[data-restock-quick-form]'))return;
 event.preventDefault();
 void submitRestockQuickAdd(event.target);
});
main.addEventListener('keydown',event=>{
 if(event.target.id!=='restock-quick-title'||event.key!=='Enter'||event.shiftKey||event.isComposing)return;
 event.preventDefault();
 event.target.form.requestSubmit();
});
main.addEventListener('input',event=>{
 if(event.target.id==='restock-quick-title'){
  const draft=updateRestockDraft(event.target.value),error=main.querySelector('#restock-quick-error');
  if(error&&!draft.error){error.hidden=true;event.target.removeAttribute('aria-invalid');}
  return;
 }
if(event.target.id==='restock-search'){restockQuery=event.target.value;render();return;}if(event.target.id==='home-search'){query=event.target.value;renderSearch();}else if(event.target.id==='appointment-search'){appointmentQuery=event.target.value;render();}else if(event.target.id==='document-search'){documentQuery=event.target.value;render();}else if(event.target.id==='baby-album-search'){babyAlbumQuery=event.target.value;render();}else if(event.target.id==='milestone-search'){milestoneQuery=event.target.value;render();}else if(event.target.id==='vaccine-search'){vaccineQuery=event.target.value;render();}else if(event.target.id==='growth-search'){growthQuery=event.target.value;render();}else if(event.target.id==='baby-search'){babyQuery=event.target.value;render();}else if(event.target.id==='task-search'){taskQuery=event.target.value;render();}else if(event.target.id==='memories-search'){memoryQuery=event.target.value;memoriesListContext={scroll:0,anchor:null,offset:0};render();}else if(event.target.id==='recipes-search'){recipeQuery=event.target.value;recipesListContext={scroll:0,anchor:null,offset:0};render();}else if(event.target.id==='notes-search'){noteQuery=event.target.value;render();}});
main.addEventListener('toggle',event=>{if(event.target.dataset?.group)closingGroups.set(event.target.dataset.group,event.target.open);},true);
main.addEventListener('change',e=>{if(e.target.id==='expense-month'&&validMonth(e.target.value)){expenseMonth=e.target.value;render();}if(e.target.id==='bill-month'&&validMonth(e.target.value)){billMonth=e.target.value;render();}if(e.target.id==='calendar-month'&&validDate(e.target.value+'-01')){setCalendarDate(e.target.value+'-01');render();}});
overlay.addEventListener('change',e=>{if(e.target.name==='type')syncEventBaby();if(e.target.dataset.billType!==undefined)refreshBillType(e.target.value);if(e.target.dataset.paymentBill){const item=currentBill(e.target.dataset.paymentBill,e.target.dataset.month);const select=overlay.querySelector('[name="linkedExpenseId"]');if(item&&select)select.innerHTML=billExpenseOptions(item,e.target.value,select.value);}});
overlay.addEventListener('click',e=>{if(e.target===overlay)requestCloseSheet();});
document.addEventListener('keydown',e=>{if(overlay.hidden)return;if(e.key==='Escape'){e.preventDefault();requestCloseSheet();}if(e.key==='Tab'){const items=[...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')].filter(e=>!e.hidden&&!e.closest('[hidden]'));if(!items.length){e.preventDefault();return;}const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
function networkChanged(){
 if(phase==='ready')connectionState();else render();
 chatView?.refresh();appUpdater?.refresh();
 if(!navigator.onLine)return;
 if(authRefreshing&&user)onAuth(user);
 if(!backend&&!startingSignIn){
  if(signInLoadFailed)location.reload();else start();
 }
}
window.addEventListener('online',networkChanged);window.addEventListener('offline',networkChanged);
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
// Browsers may suppress this on phones; drafts intentionally stay memory-only.
window.addEventListener('beforeunload',event=>{if(draftDirty()||sheetBusy||chatView?.hasDraft()){event.preventDefault();event.returnValue='';}});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(theme==='auto')appearance();});
window.addEventListener('storage',event=>{if(event.key==='sama-sama-demo:theme'&&['auto','light','dark'].includes(event.newValue)){theme=event.newValue;render();}});
let lastDay=dayKey();
function refreshDay(){
 const today=dayKey();
 if(today!==lastDay){
  if(expenseMonth===lastDay.slice(0,7))expenseMonth=today.slice(0,7);
  if(incomeMonth===lastDay.slice(0,7))incomeMonth=today.slice(0,7);
  if(billMonth===lastDay.slice(0,7))billMonth=today.slice(0,7);
  if(calendarDate===lastDay)setCalendarDate(today);
  lastDay=today;render();return;
 }
 if(phase!=='ready')return;
 if(page==='Baby'&&babyTab==='appointments'&&overlay.hidden){render();return;}
 // Refresh elapsed times without rebuilding Home and interrupting focus.
 main.querySelectorAll('[data-baby-relative]').forEach(el=>el.textContent=babyRelative(el.dataset.babyRelative));
}
setInterval(refreshDay,60000);
function stepFromSwipe(area,direction){
 const side=Number(direction);
 if(side!==1&&side!==-1)return;
 const control={
  finance:`[data-cash-month="finance"][data-step="${side}"]`,
  income:`[data-cash-month="income"][data-step="${side}"]`,
  'finance-records':`[data-finance-record-step="${side}"]`,
  bills:`[data-bill-step="${side}"]`,
  expenses:`[data-expense-step="${side}"]`,
  calendar:`[data-calendar-step="${side}"]`,
  note:`[data-note-step="${side}"]`,
  planner:`#planner-switch [data-page="${side===1?'Tasks':'Notes'}"][aria-pressed="false"]`
 }[area];
 const button=control&&root.querySelector(`${control}:not(:disabled)`);
 if(!button)return;
 button.click();
 const motionArea=area==='planner'?main.querySelector('.planner-list'):main.querySelector(`[data-page-swipe="${area}"]:not(.journal-tabs)`);
 motionArea?.classList.add(side===1?'page-swipe-next':'page-swipe-previous');
}
mountPageSwipe(main,{
 blocked:()=>phase!=='ready'||!overlay.hidden||navigation?.isLocked()||root.classList.contains('keyboard-open'),
 onSwipe:stepFromSwipe,
 onRowSwipe:setRowReveal,
 onRowRemove:reviewRowRemoval,
 onRowToggle:row=>row.querySelector('button[data-complete],button[data-restock-mark]')?.click()
});
main.addEventListener('click',event=>{
 const open=main.querySelector('[data-swipe-open="true"]');
 if(open&&!event.target.closest('[data-row-remove]'))setRowReveal(open,false);
},true);
main.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const open=main.querySelector('[data-swipe-open="true"]');
 if(open){
  const focused=open.contains(document.activeElement);
  setRowReveal(open,false);
  if(focused)open.querySelector('.row-open')?.focus();
 }
});
// Keep forms reachable while the keyboard is open; hide navigation until it closes.
mountViewport({win:window,doc:document,root});
render();
let startingSignIn=false,signInLoadFailed=false;
async function start(){
 if(startingSignIn||backend)return;
 if(!navigator.onLine){phase='signed-out';render();return;}
 startingSignIn=true;phase='loading';render();
 try{backend=await createBackend();stopAuth=backend.watchAuth(onAuth);}
 catch{backend=null;signInLoadFailed=true;phase='signed-out';authError='The demo couldn’t load. Try opening it again.';render();}
 finally{startingSignIn=false;}
}
start();
appUpdater=createUpdater({
 serviceWorker:navigator.serviceWorker,
 appVersion:APP_VERSION,
 canReload:()=>navigator.onLine&&!chatView?.hasDraft()&&!busy&&!sheetBusy&&!authRefreshing&&overlay.hidden&&!navigation?.isLocked(),
 reload:()=>location.reload(),
 onChange:state=>{
  const notice=document.getElementById('update-notice');notice.hidden=!state.available;
  document.getElementById('update-message').textContent=!navigator.onLine?'Update available. Reconnect to update.':state.blocked?'Update available. Finish your message or close your form first.':'Update available';
  const button=notice.querySelector('button');button.disabled=state.blocked||state.applying;button.textContent=state.applying?'Updating…':'Update now';
 }
});
appUpdater.start();
let lastUpdateCheck=0;
function resumeApp(){
 refreshDay();if(authRefreshing&&user&&navigator.onLine)onAuth(user);
 if(navigator.onLine&&Date.now()-lastUpdateCheck>60000){lastUpdateCheck=Date.now();appUpdater.check();}
}
window.addEventListener('focus',resumeApp);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')resumeApp();});
setInterval(()=>{if(document.visibilityState==='visible')resumeApp();},300000);
