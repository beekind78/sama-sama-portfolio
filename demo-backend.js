import {resetFeatures} from './reset-model.js';
import {createCleanupBackend} from './cleanup-backend.js';
import {createRestockBackend} from './restock-backend.js';
import {planChatSend,planChatEdit,planChatPin,planChatRead,chatOrder} from './chat.js';
import {planDocumentSave,planDocumentRemoved} from './baby-documents.js';
import {planMilestoneSave,planMilestoneRemoved,checkMilestoneMemory} from './milestones.js';
import {planVaccineSave,planVaccineState,planVaccineTemplate} from './vaccines.js';
import {planGrowthSave,planGrowthRemoval} from './growth.js';
import {planBabyProfile,planBabyLog,planBabyRemoval} from './baby.js';
import {validateTask,nextDue,safeError,dayKey} from './core.js';
import {validateBill,billSchedule,billRecordId,billForMonth,billSnapshot,assertBillVersion,editedBill,validMonth} from './bills.js';
import {validateEvent} from './calendar.js';
import {financePeriod,validatePayCycleStart,validateBillPaymentDate,matchingBillExpense} from './finance.js';
import {restockLocation,validateRestock} from './restock.js';
import {canLinkPurchaseExpense,keepGeneratedPurchaseExpense,similarPurchaseExpenses} from './shopee-purchase.js';
import {validateExpense,validateIncome} from './expenses.js';
import {validateSavingsGoal,validateSavingsEntry} from './savings.js';
import {validateAsset,validateAssetBalance} from './savings-assets.js';
import {changeGroceryPayment,finishGroceryTrip,undoGroceryPayment} from './groceries.js';
import {validateNote,validateNoteItem} from './notes.js';
import {validateWish} from './wishlist.js';
import {validateRecipe} from './recipes.js';
import {validateMemory,validateAlbum,checkMemoryAlbum,planAlbumBaby} from './memories.js';
import {photoReference,validStoredImage} from './media-model.js';
import {createSampleData,withShopeeSample,withTripSamples} from './demo-data.js';

// In-browser storage adapter derived from the original synthetic QA fixture.
// The sample site starts as Maya and keeps its records in its own namespace.
const RECORDS_KEY = 'sama-sama-demo:records:v1';
const MEDIA_KEY = 'sama-sama-demo:media:v1';
const SESSION_KEY = 'sama-sama-demo:session-ended';
const who = 'maya';
const user = {uid: who, email: 'maya@example.test', displayName: 'Maya', emailVerified: true};
let authCallback, callback, chatCallback, pinsCallback, chatBound;
const historyListeners = new Set();

function load() {
 try {
  const stored = localStorage.getItem(RECORDS_KEY);
  if (stored) {
   const parsed = JSON.parse(stored);
   return withTripSamples(withShopeeSample({...parsed, savingsAssets:Array.isArray(parsed.savingsAssets)?parsed.savingsAssets:[]}));
  }
 } catch {}
 return createSampleData();
}
export function resetDemoStorage() {
 for (const key of Object.keys(localStorage)) {
  if (key.startsWith('sama-sama-demo:')) localStorage.removeItem(key);
 }
 sessionStorage.removeItem(SESSION_KEY);
}
function emit(){emitChat();if(callback){const d=load();for(const k of ['space','profiles','tasks','restock','restockTrips','restockShortcuts','events','bills','billRecords','expenses','income','wishes','savingsAssets','savingsGoals','savingsEntries','notes','noteItems','recipes','memories','albums','baby','babyLogs','babyGrowth','babyVaccines','babyMilestones','babyDocuments'])callback(k,d[k]||[],false);}}
function write(d){localStorage.setItem(RECORDS_KEY,JSON.stringify(d));emit();}
window.addEventListener('storage',e=>{if(e.key===RECORDS_KEY)emit();});

function activeMockExpenseBill(data,expenseId,paymentId){
 const bill=data.billRecords.find(record=>record.id===paymentId);
 return !!(bill?.paid&&bill.paymentDate&&bill.linkedExpenseId===expenseId);
}
async function writeMockBillPayment(id,month,paid,name,expected,payment,review=false){
 await growthDelay();
 if(typeof paid!=='boolean')throw safeError('Choose paid or unpaid.');
 const paymentDate=paid?validateBillPaymentDate(payment?.paymentDate):null;
 const linkedExpenseId=paid?(payment?.linkedExpenseId||null):null;
 if(linkedExpenseId!==null&&(typeof linkedExpenseId!=='string'||!/^[\w-]{1,256}$/.test(linkedExpenseId))){
  throw safeError('Choose an available expense.');
 }
 const data=load(),recordId=billRecordId(id,month);
 const plan=data.bills.find(bill=>bill.id===id),old=data.billRecords.find(bill=>bill.id===recordId);
 const current=billForMonth(plan,month,old);
 if(!current)throw safeError('This bill is no longer available in that month.');
 if(review&&!current.paid)throw safeError('This bill is now unpaid. Open the latest record before trying again.');
 const samePayment=current.paid===paid&&(!paid||(current.paymentDate===paymentDate&&(current.linkedExpenseId||null)===linkedExpenseId));
 if(samePayment)return {changed:false,planRevision:plan.revision,recordRevision:current.recordRevision};
 assertBillVersion(current,expected);
 if(!review&&paid&&current.paid)throw safeError('This bill is already paid. Open the payment to check its details.');
 if(linkedExpenseId){
  const expense=data.expenses.find(item=>item.id===linkedExpenseId);
  if(!matchingBillExpense(expense,paymentDate,current.amountSen))throw safeError('Choose an expense with the same payment date and amount.');
  if(expense.billPaymentId!==recordId&&activeMockExpenseBill(data,linkedExpenseId,expense.billPaymentId)){
   throw safeError('That expense is already linked to another paid bill.');
  }
  expense.billPaymentId=recordId;
 }
 const now=Date.now(),audit=review?{paidBy:old.paidBy??null,paidName:old.paidName??null,paidAt:old.paidAt??null}:
  {paidBy:paid?who:null,paidName:paid?String(name).slice(0,40):null,paidAt:paid?now:null};
 const record={...billSnapshot(current),...audit,id:recordId,paid,paymentDate,linkedExpenseId,revision:current.recordRevision+1,
  createdBy:old?.createdBy||who,createdAt:old?.createdAt||now,updatedBy:who,updatedAt:now};
 if(old)data.billRecords[data.billRecords.indexOf(old)]=record;else data.billRecords.push(record);
 write(data);
 return {changed:true,planRevision:plan.revision,recordRevision:record.revision};
}

async function saveSavings(kind,id,goalId,input,revision){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 const d=load(),list=kind==='goal'?d.savingsGoals:d.savingsEntries,item=list.find(x=>x.id===id),fields=kind==='goal'?validateSavingsGoal(input):validateSavingsEntry(input);
 if(kind==='entry'){
  const goal=d.savingsGoals.find(g=>g.id===goalId);if(!goal||goal.removed)throw safeError('This goal was removed. Restore it before changing its savings.');
  if(!d.profiles.some(p=>p.id===fields.savedBy))throw safeError('Choose a connected profile for who saved.');
  if(item&&item.goalId!==goalId)throw safeError('Open this savings entry from its original goal.');
 }
 if(revision===null){
  if(item){if(item.createdBy===who&&item.revision===1&&!item.removed&&Object.entries(fields).every(([k,v])=>item[k]===v))return id;throw safeError('This record was already saved and has changed.');}
  list.push({...fields,...(kind==='entry'?{goalId}:{}),id,revision:1,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:who,updatedBy:who,createdAt:Date.now(),updatedAt:Date.now()});
 }else{
  if(item?.removed)throw safeError('This record was removed. Restore it before editing.');
  if(!item||item.revision!==revision)throw safeError('This record changed on another device. Your draft is still here to copy. Open its latest record before trying again.');
  Object.assign(item,fields,{revision:revision+1,updatedBy:who,updatedAt:Date.now()});
 }
 write(d);return id;
}
async function removeSavings(kind,id,removed,name,revision){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 const d=load(),item=(kind==='goal'?d.savingsGoals:d.savingsEntries).find(x=>x.id===id);
 if(!item)throw safeError('This record is no longer available.');
 if(kind==='entry'&&!d.savingsGoals.some(g=>g.id===item.goalId&&!g.removed))throw safeError('This goal was removed. Restore it before changing its savings.');
 if(item.removed===removed)return {changed:false,revision:item.revision};
 if(item.revision!==revision)throw safeError('This record changed on another device. Open its latest record and try again.');
 Object.assign(item,{removed,removedBy:removed?who:null,removedName:removed?name:null,removedAt:removed?Date.now():null,revision:revision+1,updatedBy:who,updatedAt:Date.now()});write(d);return {changed:true,revision:item.revision};
}
async function saveSavingsAsset(id,balanceId,input,isNew){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 const d=load();d.savingsAssets??=[];const asset=d.savingsAssets.find(item=>item.id===id),now=Date.now();
 if(isNew){
  if(asset)throw safeError('This asset is already saved. Reopen the form to review it.');
  const identity=validateAsset(input,d.profiles.map(profile=>profile.id).concat('shared'));
  const balance=validateAssetBalance(input);
  d.savingsAssets.push({...identity,id,revision:1,balances:[{...balance,id:balanceId,recordedAt:now,order:1}],createdBy:who,createdAt:now,updatedBy:who,updatedAt:now});
 }else{
  if(!asset||asset.removed)throw safeError('This asset is no longer available.');
  const balance=validateAssetBalance(input),history=asset.balances||[];
  asset.balances=[...history,{...balance,id:balanceId,recordedAt:now,order:history.length+1}];
  asset.revision=(asset.revision||0)+1;asset.updatedBy=who;asset.updatedAt=now;
 }
 write(d);return id;
}
async function writeGroceryPayment(id,revision,request,itemsRevision=null,finish=false){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 const d=load(),actor={uid:who,name:'Maya'},now=Date.now();
 const token=finish?finishGroceryTrip(d,id,revision,itemsRevision,request,actor,now):changeGroceryPayment(d,id,revision,request,actor,now);
 write(d);return token;
}
async function writeImportedExpenses(entries){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 if(!Array.isArray(entries)||entries.length<1||entries.length>40)throw safeError('Choose between 1 and 40 transactions.');
 const d=load(),now=Date.now(),seen=new Set();
 const rows=entries.map(({id,input})=>{
  if(typeof id!=='string'||!/^[\w-]{1,256}$/.test(id)||seen.has(id)||d.expenses.some(item=>item.id===id))throw safeError('A transaction is already saved. Review the selected rows and try again.');
  seen.add(id);const fields=validateExpense(input);if(!d.profiles.some(profile=>profile.id===fields.paidBy))throw safeError('Choose who paid for each transaction.');
  return {...fields,id,revision:1,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:who,createdAt:now,updatedBy:who,updatedAt:now};
 });
 d.expenses.push(...rows);write(d);return rows.length;
}


async function saveNotes(entity,id,noteId,input,revision){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 const d=load(),list=entity==='note'?d.notes:d.noteItems,old=list.find(x=>x.id===id),fields=entity==='note'?validateNote(input):validateNoteItem(input);
 if(entity==='item'){
  const parent=d.notes.find(n=>n.id===noteId);if(!parent||parent.type!=='checklist')throw safeError('Open a checklist before adding or editing an item.');
  if(parent.removed)throw safeError('This note was removed. Restore it before changing its items.');
  if(old&&old.noteId!==noteId)throw safeError('Open this item from its original checklist.');
 }
 if(revision===null){
  if(old){if(old.createdBy===who&&old.revision===1&&!old.removed&&!old.done&&!old.pinned&&Object.entries(fields).every(([k,v])=>old[k]===v))return id;throw safeError('This record was already saved and has changed. Close the form to see its latest version.');}
  list.push({...fields,...(entity==='note'?{pinned:false}:{noteId,done:false,completedBy:null,completedName:null,completedAt:null}),id,removed:false,removedBy:null,removedName:null,removedAt:null,revision:1,createdBy:who,updatedBy:who,createdAt:Date.now(),updatedAt:Date.now()});
 }else{
  if(old?.removed)throw safeError('This record was removed. Restore it before editing.');
  if(entity==='note'&&old&&old.type!==fields.type)throw safeError('Keep this note’s original type.');
  if(!old||old.revision!==revision)throw safeError('This record changed on another device. Your draft is still here to copy. Open its latest record before trying again.');
  Object.assign(old,fields,{revision:revision+1,updatedBy:who,updatedAt:Date.now()});
 }
 write(d);return id;
}
async function changeNotes(entity,id,field,value,name,revision){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 if(!['note','item'].includes(entity)||!(entity==='note'?['pinned','removed']:['done','removed']).includes(field)||typeof value!=='boolean')throw safeError('Choose a valid note action.');
 const d=load(),old=(entity==='note'?d.notes:d.noteItems).find(x=>x.id===id);if(!old)throw safeError('This record is no longer available.');
 if(entity==='item'&&!d.notes.some(n=>n.id===old.noteId&&!n.removed&&n.type==='checklist'))throw safeError('This note was removed. Restore it before changing its items.');
 if(field!=='removed'&&old.removed)throw safeError('This record was removed. Restore it before changing its status.');
 if(old[field]===value)return {changed:false,revision:old.revision};
 if(old.revision!==revision)throw safeError('This record changed on another device. Open its latest record and try again.');
 const prefix=field==='done'?'completed':field==='removed'?'removed':null;
 Object.assign(old,{[field]:value,...(prefix?{[prefix+'By']:value?who:null,[prefix+'Name']:value?name:null,[prefix+'At']:value?Date.now():null}:{}),revision:revision+1,updatedBy:who,updatedAt:Date.now()});write(d);return {changed:true,revision:old.revision};
}

async function saveRecipe(id,input,revision){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 const d=load(),old=d.recipes.find(r=>r.id===id),fields=validateRecipe(input);
 if(revision===null){
  if(old){if(old.createdBy===who&&old.revision===1&&!old.removed&&Object.entries(fields).every(([k,v])=>JSON.stringify(old[k])===JSON.stringify(v)))return id;throw safeError('This recipe was already saved and has changed.');}
  d.recipes.push({...fields,id,revision:1,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:who,updatedBy:who,createdAt:Date.now(),updatedAt:Date.now()});
 }else{
  if(old?.removed)throw safeError('This recipe was removed. Restore it before editing.');
  if(!old||!Number.isInteger(revision)||old.revision!==revision)throw safeError('This recipe changed on another device. Your draft is still here to copy. Open its latest record before trying again.');
  Object.assign(old,fields,{revision:revision+1,updatedBy:who,updatedAt:Date.now()});
 }
 write(d);return id;
}
async function removeRecipe(id,removed,name,revision){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
 const d=load(),old=d.recipes.find(r=>r.id===id);if(!old)throw safeError('This recipe is no longer available.');
 if(typeof removed!=='boolean')throw safeError('Choose a valid recipe action.');
 if(old.removed===removed)return {changed:false,revision:old.revision};
 if(old.revision!==revision)throw safeError('This recipe changed on another device. Open its latest record and try again.');
 Object.assign(old,{removed,removedBy:removed?who:null,removedName:removed?name:null,removedAt:removed?Date.now():null,revision:revision+1,updatedBy:who,updatedAt:Date.now()});write(d);return {changed:true,revision:old.revision};
}
async function babyDelay(){if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');}
async function growthDelay(){if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');}
function emitChat(){
 const messages=load().chatMessages.sort(chatOrder);
 chatCallback?.(chatBound?messages.filter(m=>chatOrder(m,chatBound)>=0):messages.slice(-50),true);
 pinsCallback?.(messages.filter(m=>m.pinned));
 for(const {callback,first,last} of historyListeners)callback(messages.filter(m=>chatOrder(m,first)>=0&&chatOrder(m,last)<=0),true);
}
async function chatDelay(){if(!navigator.onLine)throw safeError('You’re offline. Reconnect before sending.');}
// Restock, purchases and linked money entries serialize writes across demo tabs
// when Web Locks are available. A purchase writes both rows in one snapshot.
function withPurchaseLock(run){
 return navigator.locks?navigator.locks.request(RECORDS_KEY+'-purchases',run):run();
}

function checkedShopeeItem(data,id,revision){
 const item=data.restock.find(row=>row.id===id);
 if(!item||item.removed||restockLocation(item)!=='shopee')throw safeError('This Shopee item is no longer available.');
 if(item.revision!==revision)throw safeError('This Shopee item changed. Reopen it to try again.');
 return item;
}

function saveShopeePurchase(id,revision,{expenseId,expenseRevision,input,approvedMatches=[]}){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before recording a purchase.');
 const data=load(),item=checkedShopeeItem(data,id,revision);
 if(item.bought)throw safeError('This Shopee item has already been bought.');
 const now=Date.now(),stamps={updatedBy:who,updatedAt:now};
 let expense=data.expenses.find(row=>row.id===expenseId);
 if(input){
  if(expense)throw safeError('This expense was already saved. Reopen the Shopee item.');
  const fields=validateExpense({...input,title:item.title});
  const matches=similarPurchaseExpenses(data.expenses,fields);
  if(matches.some(row=>!approvedMatches.includes(row.id))){
   throw safeError('An expense already has this date and amount. Link it or confirm a separate purchase.');
  }
  expense={...fields,id:expenseId,revision:1,removed:false,createdBy:who,createdAt:now,...stamps};
 }else{
  if(!expense||expense.removed||expense.revision!==expenseRevision)throw safeError('This expense changed. Reopen the form to choose an available expense.');
  if(!canLinkPurchaseExpense(data,expense))throw safeError('This expense is already linked to a Shopee item.');
 }
 const payer=data.profiles.find(profile=>profile.id===expense.paidBy);
 if(!payer)throw safeError('Choose a connected profile for who paid.');
 if(input)data.expenses.push(expense);
 Object.assign(item,{
  bought:true,boughtBy:payer.id,boughtName:payer.name,boughtAt:now,
  purchaseExpenseId:expense.id,purchaseExpenseCreated:!!input,purchaseExpenseRevision:expense.revision,
  revision:item.revision+1,...stamps,
 });
 write(data);
 return {revision:item.revision,created:!!input};
}

function undoShopeePurchase(id,revision,keepExpense=false){
 if(!navigator.onLine)throw safeError('You’re offline. Reconnect before undoing a purchase.');
 const data=load(),item=checkedShopeeItem(data,id,revision);
 if(!item.bought||!item.purchaseExpenseId)throw safeError('This item has no recorded purchase.');
 const expense=data.expenses.find(row=>row.id===item.purchaseExpenseId);
 const mustKeep=keepGeneratedPurchaseExpense(data,item,expense);
 if(mustKeep&&!keepExpense)throw safeError('The expense changed or is linked to a paid bill. Open the Bought item to undo and keep the expense.');
 const removed=!!(item.purchaseExpenseCreated&&expense&&!expense.removed&&!mustKeep);
 const now=Date.now(),stamps={updatedBy:who,updatedAt:now};
 if(removed){
  Object.assign(expense,{removed:true,removedBy:who,removedName:data.profiles.find(profile=>profile.id===who)?.name||null,
   removedAt:now,revision:expense.revision+1,...stamps});
 }
 Object.assign(item,{
  bought:false,boughtBy:null,boughtName:null,boughtAt:null,
  purchaseExpenseId:null,purchaseExpenseCreated:null,purchaseExpenseRevision:null,
  revision:item.revision+1,...stamps,
 });
 write(data);
 return {removed};
}

function restockFixtureBackend(){
 const ref=(base,...parts)=>({path:[base.path,...(parts.length?parts:[crypto.randomUUID()])].filter(Boolean).join('/'),get id(){return this.path.split('/').at(-1);}});
 const transact=async(_,fn)=>{
  const run=async()=>{
   const d=load(),writes=[];
   const get=r=>{const [,key,id]=r.path.split('/');return (d[key]||[]).find(x=>x.id===id);};
   const result=await fn({get:async r=>{if(writes.length)throw Error('Read after write');const v=get(r);return {exists:()=>!!v,data:()=>v?structuredClone(v):undefined};},set:(r,v)=>writes.push([r,v,false]),update:(r,v)=>writes.push([r,v,true]),delete:r=>writes.push([r,null,false])});
   for(const [r,v,merge] of writes){const [,key,id]=r.path.split('/');d[key]??=[];if(v===null){d[key]=d[key].filter(x=>x.id!==id);continue;}const old=get(r);if(old)Object.assign(old,merge?v:{...v,id});else d[key].push({...v,id});}
   if(writes.length)write(d);return result;
  };
  return withPurchaseLock(run);
 };
 const options={db:{},space:{path:'space'},collection:ref,doc:ref,runTransaction:transact,serverTimestamp:()=>Date.now(),requireUser:()=>{if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving.');return user;}};
 const getDocsFromServer=async r=>({docs:(load()[r.path.split('/')[1]]||[]).filter(v=>(r.clauses||[]).every(([k,op,value])=>op!=='=='||v[k]===value)).map(v=>({id:v.id,data:()=>structuredClone(v)}))});
 const transactions={...options,getDocsFromServer,query:(r,...clauses)=>({...r,clauses}),where:(...v)=>v};
 return {...createRestockBackend(transactions),...createCleanupBackend(transactions)};
}

async function saveMockMoneyEntry(kind,id,input,revision){
 const expense=kind==='expenses',label=expense?'expense':'income entry';
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const fields=expense?validateExpense(input):validateIncome(input),d=load(),entries=d[kind]??=[],item=entries.find(e=>e.id===id);
  if(!d.profiles.some(p=>p.id===(expense?fields.paidBy:fields.receivedBy)))throw safeError('Choose a connected profile.');
  if(revision===null){
   if(item){if(item.createdBy===who&&item.revision===1&&!item.removed&&Object.entries(fields).every(([key,value])=>item[key]===value))return id;throw safeError(`This ${label} was already saved and has changed. Close the form to see its latest version.`);}
   entries.push({...fields,id,revision:1,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:who,updatedBy:who,createdAt:Date.now(),updatedAt:Date.now()});
  }else{
   if(item?.removed)throw safeError(`This ${label} was removed. Restore it before editing.`);
   if(!item||item.revision!==revision)throw safeError(`This ${label} changed on another device. Your draft is still here to copy. Open its latest record before trying again.`);
   if(expense&&(item.date!==fields.date||item.amountSen!==fields.amountSen)&&activeMockExpenseBill(d,item.id,item.billPaymentId)){
    throw safeError('Unlink this Expense from its paid bill before changing the amount or date.');
   }
   Object.assign(item,fields,{revision:revision+1,updatedBy:who,updatedAt:Date.now()});
  }
  write(d);return id;
}
async function removeMockMoneyEntry(kind,id,removed,name,revision){
 const label=kind==='expenses'?'expense':'income entry';
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const d=load(),item=(d[kind]||[]).find(e=>e.id===id);if(!item)throw safeError(`This ${label} is no longer available.`);
  if(item.removed===removed)return {changed:false,revision:item.revision};
  if(item.revision!==revision)throw safeError(`This ${label} changed on another device. Open its latest record and try again.`);
  Object.assign(item,{removed,removedBy:removed?who:null,removedName:removed?name:null,removedAt:removed?Date.now():null,revision:item.revision+1,updatedBy:who,updatedAt:Date.now()});
  write(d);return {changed:true,revision:item.revision};
}
export async function createBackend(){return {
 newChatId(){return crypto.randomUUID();},
 watchChat(cb,error,bound=null){chatCallback=cb;chatBound=bound;queueMicrotask(emitChat);return ()=>{if(chatCallback===cb)chatCallback=null;};},
 watchChatPins(cb){pinsCallback=cb;queueMicrotask(emitChat);return ()=>{if(pinsCallback===cb)pinsCallback=null;};},
 async olderChat(bound){await chatDelay();return (load().chatMessages||[]).filter(m=>chatOrder(m,bound)<0).sort(chatOrder).slice(-50);},
 async allChat(check=()=>{}){await chatDelay();check();return (load().chatMessages||[]).sort(chatOrder);},
 async chatContext(message){
  const messages=load().chatMessages.sort(chatOrder);
  const index=messages.findIndex(row=>row.id===message.id);
  return index<0?[]:messages.slice(Math.max(0,index-12),index+13);
 },
 watchChatContext(callback,_error,first,last){
  const listener={callback,first,last};historyListeners.add(listener);queueMicrotask(emitChat);
  return ()=>historyListeners.delete(listener);
 },
 async getChat(id){return (load().chatMessages||[]).find(m=>m.id===id)||null;},
 async sendChat(id,text,photo=null,replyId=null){
  await chatDelay();
  const d=load();
  d.chatMessages??=[];
  const old=d.chatMessages.find(m=>m.id===id);
  const source=replyId===null?null:d.chatMessages.find(m=>m.id===replyId);
  const fields=planChatSend(old,who,text,photo,replyId,source);
  if(fields){d.chatMessages.push({...fields,id,createdAt:Date.now()});write(d);}
  return id;
 },
 async editChat(id,text,revision){await chatDelay();const d=load(),old=d.chatMessages.find(m=>m.id===id),patch=planChatEdit(old,who,text,revision);if(patch){Object.assign(old,patch,{editedAt:Date.now()});write(d);}},
 async pinChat(id,pinned,revision){await chatDelay();const d=load(),old=d.chatMessages.find(m=>m.id===id),patch=planChatPin(old,who,pinned,revision);if(patch){Object.assign(old,patch,{pinnedAt:Date.now()});write(d);}},
 async readChat(id,revision){const d=load(),old=d.chatMessages.find(m=>m.id===id),patch=planChatRead(old,who,revision);if(patch){Object.assign(old,patch,{readAt:Date.now()});write(d);}},
 newDocumentId(){return crypto.randomUUID();},
 async saveDocument(id,input,revision){await growthDelay();const d=load(),old=d.babyDocuments.find(r=>r.id===id),plan=planDocumentSave(d.baby,old,input,revision,who,Date.now());if(plan){if(plan.create)d.babyDocuments.push({...plan.record,id});else Object.assign(old,plan.record);write(d);}return id;},
 async setDocumentRemoved(id,removed,name,revision){await growthDelay();const d=load(),old=d.babyDocuments.find(r=>r.id===id),patch=planDocumentRemoved(old,removed,name,revision,who,Date.now());if(!patch)return {changed:false,revision:old.revision};Object.assign(old,patch);write(d);return {changed:true,revision:old.revision};},
 newMilestoneId(key=null){return key?'idea-'+key:crypto.randomUUID();},
 async saveMilestone(id,input,revision,key=null){await growthDelay();const d=load(),old=d.babyMilestones.find(r=>r.id===id),plan=planMilestoneSave(d.baby,old,input,revision,who,Date.now(),key);if(plan){checkMilestoneMemory(plan.record.memoryId,d.memories.find(m=>m.id===plan.record.memoryId),old);if(plan.create)d.babyMilestones.push({...plan.record,id});else Object.assign(old,plan.record);Object.assign(d.baby,plan.profile);write(d);}return id;},
 async setMilestoneRemoved(id,removed,name,revision){await growthDelay();const d=load(),old=d.babyMilestones.find(r=>r.id===id),plan=planMilestoneRemoved(d.baby,old,removed,name,revision,who,Date.now());if(!plan)return {changed:false,revision:old.revision};Object.assign(old,plan.record);Object.assign(d.baby,plan.profile);write(d);return {changed:true,revision:old.revision};},
 newVaccineId(){return crypto.randomUUID();},
 async addVaccineTemplate(birth,region){await growthDelay();const d=load(),plan=planVaccineTemplate(d.baby,d.babyVaccines,birth,who,Date.now(),region);if(plan.profile){d.babyVaccines.push(...plan.records);Object.assign(d.baby,plan.profile);write(d);}return {count:plan.records.length};},
 async saveVaccine(id,input,revision){await growthDelay();const d=load(),old=d.babyVaccines.find(r=>r.id===id),plan=planVaccineSave(d.baby,old,input,revision,who,Date.now());if(plan){if(plan.create)d.babyVaccines.push({...plan.record,id});else Object.assign(old,plan.record);Object.assign(d.baby,plan.profile);write(d);}return id;},
 async setVaccineState(id,field,value,name,revision,date){await growthDelay();const d=load(),old=d.babyVaccines.find(r=>r.id===id),plan=planVaccineState(d.baby,old,field,value,name,revision,who,Date.now(),date);if(!plan)return {changed:false,revision:old.revision};Object.assign(old,plan.record);Object.assign(d.baby,plan.profile);write(d);return {changed:true,revision:old.revision};},
 newGrowthId(){return crypto.randomUUID();},
 async saveGrowth(id,input,revision){await growthDelay();const d=load(),old=d.babyGrowth.find(r=>r.id===id),plan=planGrowthSave(d.baby,old,input,revision,who,Date.now());if(plan){if(plan.create)d.babyGrowth.push({...plan.record,id});else Object.assign(old,plan.record);Object.assign(d.baby,plan.profile);write(d);}return id;},
 async setGrowthRemoved(id,removed,name,revision){await growthDelay();const d=load(),old=d.babyGrowth.find(r=>r.id===id),plan=planGrowthRemoval(d.baby,old,removed,name,revision,who,Date.now());if(!plan)return {changed:false,revision:old.revision};Object.assign(old,plan.record);Object.assign(d.baby,plan.profile);write(d);return {changed:true,revision:old.revision};},
 newBabyLogId(){return crypto.randomUUID();},
 async saveBaby(input,revision){await babyDelay();const d=load(),patch=planBabyProfile(d.baby.name?d.baby:null,input,revision,who,Date.now());if(patch){Object.assign(d.baby,patch);write(d);}},
 async saveBabyLog(id,input,revision){await babyDelay();const d=load(),old=d.babyLogs.find(l=>l.id===id),plan=planBabyLog(d.baby,old,id,input,revision,who,Date.now());if(plan){if(plan.create)d.babyLogs.push({...plan.log,id});else Object.assign(old,plan.log);Object.assign(d.baby,plan.profile);write(d);}return id;},
 async setBabyLogRemoved(id,removed,name,revision){await babyDelay();const d=load(),old=d.babyLogs.find(l=>l.id===id),plan=planBabyRemoval(d.baby,old,id,removed,name,revision,who,Date.now());if(!plan)return {changed:false,revision:old.revision};Object.assign(old,plan.log);Object.assign(d.baby,plan.profile);write(d);return {changed:true,revision:old.revision};},
 async mediaSession(){if(sessionStorage.getItem(SESSION_KEY))throw safeError('Please sign in again.');return {uid:who,token:'synthetic-local-session'};},
 async photoTransport(address,options){
  if(new URL(address).pathname==='/v1/reset/preview'){const d=load(),features=resetFeatures(JSON.parse(options.body).features),counts=Object.fromEntries(features.map(f=>[f.id,f.collections.reduce((n,c)=>n+(d[c]?.length||0),0)]));return Response.json({features:features.map(f=>f.id),counts,recordCount:Object.values(counts).reduce((a,b)=>a+b,0),linkCount:0,photoCount:0,fingerprint:'a'.repeat(64)});}
  if(new URL(address).pathname.startsWith('/v1/reset/'))return Response.json({error:'Use Reset demo to restore the sample data.'},{status:409});
  if(new URL(address).pathname==='/v1/delete-recipe'){const {id,revision}=JSON.parse(options.body),d=load(),r=d.recipes.find(r=>r.id===id);if(!r)return Response.json({deleted:true,photo:'none'});if(!r.removed||r.revision!==revision)return Response.json({error:'This recipe changed. Open the latest version.'},{status:409});const shared=r.photo&&[...d.profiles,...d.recipes.filter(x=>x.id!==id),...d.memories,...(d.chatMessages||[])].some(x=>x.photo?.path===r.photo.path);if(r.photo&&!shared){const key=MEDIA_KEY,all=JSON.parse(localStorage.getItem(key)||'{}');delete all[r.photo.path];localStorage.setItem(key,JSON.stringify(all));}d.recipes=d.recipes.filter(x=>x.id!==id);write(d);return Response.json({deleted:true,photo:shared?'shared':r.photo?'deleted':'none'});}
  const url=new URL(address),key=MEDIA_KEY,all=JSON.parse(localStorage.getItem(key)||'{}'),path=url.searchParams.get('path');
  if(url.pathname==='/v1/status')return Response.json({ok:true});
  if(url.pathname==='/v1/list'){const prefix=url.searchParams.get('prefix');let items;if(prefix==='media')items=[...new Set(Object.keys(all).map(p=>p.split('/')[1]))].map(name=>({name,folder:true}));else items=Object.entries(all).filter(([p])=>p.startsWith(prefix+'/')).map(([p,v])=>({name:p.split('/').at(-1),size:v.size,type:v.type,folder:false}));const offset=Number(url.searchParams.get('offset'));return Response.json({items:items.slice(offset,offset+100),more:items.length>=offset+100});}
  if(options.method==='PUT'){const bytes=new Uint8Array(await options.body.arrayBuffer()),info=validStoredImage(bytes,options.body.type);let text='';for(const b of bytes)text+=String.fromCharCode(b);all[path]={base64:btoa(text),type:options.body.type,size:bytes.length};localStorage.setItem(key,JSON.stringify(all));return Response.json({path,type:info.type,size:bytes.length,width:info.width,height:info.height});}
  if(!all[path])return Response.json({error:'Photo unavailable'},{status:404});return new Response(Uint8Array.from(atob(all[path].base64),c=>c.charCodeAt(0)),{headers:{'Content-Type':all[path].type}});
 },

 newMemoryId(){return crypto.randomUUID();},
 newAlbumId(){return crypto.randomUUID();},
 async saveMemory(id,input,revision){return saveMemoryRecord('memory',id,input,revision);},
 async saveAlbum(id,input,revision){return saveMemoryRecord('album',id,input,revision);},
 async setAlbumBaby(id,showInBaby,revision){
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const d=load(),old=d.albums.find(a=>a.id===id),patch=planAlbumBaby(old,showInBaby,revision);
  if(patch){Object.assign(old,patch,{updatedBy:who,updatedAt:Date.now()});write(d);}return id;
 },
 async setMemoryRemoved(entity,id,removed,name,revision){
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const d=load(),old=(entity==='album'?d.albums:d.memories).find(x=>x.id===id);
  if(!old)throw safeError('This record is no longer available.');if(old.removed===removed)return {changed:false,revision:old.revision};
  if(old.revision!==revision)throw safeError('This record changed on another device. Open its latest version and try again.');
  Object.assign(old,{removed,removedBy:removed?who:null,removedName:removed?name:null,removedAt:removed?Date.now():null,revision:revision+1,updatedBy:who,updatedAt:Date.now()});write(d);return {changed:true,revision:old.revision};
 },
 newRecipeId(){return crypto.randomUUID();},
 saveRecipe,
 setRecipeRemoved:removeRecipe,
 watchAuth(fn){authCallback=fn;setTimeout(()=>fn(sessionStorage.getItem(SESSION_KEY)?null:user),0);return ()=>{};},
 async login(){sessionStorage.removeItem(SESSION_KEY);authCallback(user);},
 async logout(){sessionStorage.setItem(SESSION_KEY,'1');callback=null;authCallback(null);},
 async open(){},
 async revalidate(){},
 subscribe(fn){callback=fn;setTimeout(emit,0);return [()=>{callback=null;}];},
 async saveTask(id,input,revision,allowed){const fields=validateTask(input,allowed),d=load();if(id){const t=d.tasks.find(t=>t.id===id);if(!t||t.removed||t.revision!==revision)throw safeError('This task changed on another device. Close this form and open it again.');Object.assign(t,fields,{revision:revision+1,assignedBy:who});}else{const id=crypto.randomUUID();d.tasks.push({...fields,id,seriesId:id,assignedBy:who,done:false,revision:1,createdBy:who,createdAt:Date.now()});}write(d);},
 async completeTask(id,done,name,options={}){
  const d=load(),t=d.tasks.find(t=>t.id===id);
  if(!t||t.removed)throw safeError('This task is no longer available.');
  if(t.done===done)return {changed:false,revision:t.revision};
  if(options.expectedRevision!==undefined&&options.expectedRevision!==t.revision)throw safeError('This task changed on another device. Open its latest record and try again.');
  if(done&&t.dueDate>dayKey()&&options.confirmedDueDate!==t.dueDate)throw safeError('This task is due in the future. Please confirm the due date.');
  t.done=done;t.completedBy=done?who:null;t.completedName=done?name:null;t.completedAt=done?Date.now():null;t.revision++;
  if(done&&t.repeat!=='none'){const dueDate=nextDue(t.dueDate,t.repeat,t.anchorDay),id=`${t.seriesId}__${dueDate}`;if(!d.tasks.some(t=>t.id===id))d.tasks.push({...t,id,dueDate,done:false,completedAt:null,completedName:null,completedBy:null,revision:1});}
  write(d);return {changed:true,revision:t.revision};
 },
 async setTaskRemoved(id,removed,revision){
  return withPurchaseLock(()=>{
   if(!navigator.onLine)throw safeError('You’re offline. Reconnect before changing a task.');
   const d=load(),task=d.tasks.find(row=>row.id===id);
   if(!task||task.revision!==revision)throw safeError('This task changed. Open its latest version.');
   task.removed=removed;
   task.removedAt=removed?Date.now():null;
   task.revision++;
   write(d);
   return task.revision;
  });
 },
 newNoteId(){return crypto.randomUUID();},
 newNoteItemId(){return crypto.randomUUID();},
 saveNote(id,input,revision){return saveNotes('note',id,null,input,revision);},
 saveNoteItem(id,noteId,input,revision){return saveNotes('item',id,noteId,input,revision);},
 setNoteState(entity,id,field,value,name,revision){return changeNotes(entity,id,field,value,name,revision);},
 newSavingsGoalId(){return crypto.randomUUID();},
 newSavingsEntryId(){return crypto.randomUUID();},
 newSavingsAssetId(){return crypto.randomUUID();},
 saveSavingsGoal(id,input,revision){return saveSavings('goal',id,null,input,revision);},
 saveSavingsEntry(id,goalId,input,revision){return saveSavings('entry',id,goalId,input,revision);},
 removeSavingsGoal(id,removed,name,revision){return removeSavings('goal',id,removed,name,revision);},
 removeSavingsEntry(id,removed,name,revision){return removeSavings('entry',id,removed,name,revision);},
 saveSavingsAsset(id,balanceId,input,isNew){return saveSavingsAsset(id,balanceId,input,isNew);},
 saveGroceryPayment(id,revision,request){return writeGroceryPayment(id,revision,request);},
 finishGroceryTrip(id,revision,itemsRevision,request){return writeGroceryPayment(id,revision,request,itemsRevision,true);},
 async undoGroceryPayment(token){const d=load();undoGroceryPayment(d,token,{uid:who,name:'Maya'},Date.now());write(d);},
 saveImportedExpenses(entries){return writeImportedExpenses(entries);},
 newWishId(){return crypto.randomUUID();},
 async saveWish(id,input,revision){
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const fields=validateWish(input),d=load(),item=d.wishes.find(e=>e.id===id);
  if(revision===null){
   if(item){if(item.createdBy===who&&item.revision===1&&!item.removed&&!item.done&&Object.entries(fields).every(([key,value])=>item[key]===value))return id;throw safeError('This wish was already saved and has changed. Close the form to see its latest version.');}
   d.wishes.push({...fields,id,revision:1,done:false,completedBy:null,completedName:null,completedAt:null,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:who,updatedBy:who,createdAt:Date.now(),updatedAt:Date.now()});
  }else{
   if(item?.removed)throw safeError('This wish was removed. Restore it before editing.');
   if(!item||item.revision!==revision)throw safeError('This wish changed on another device. Your draft is still here to copy. Open its latest record before trying again.');
   Object.assign(item,fields,{revision:revision+1,updatedBy:who,updatedAt:Date.now()});
  }
  write(d);return id;
 },
 async setWishState(id,field,value,name,revision){
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  if(!['done','removed'].includes(field)||typeof value!=='boolean')throw safeError('Choose a valid wish status.');
  const d=load(),item=d.wishes.find(e=>e.id===id);if(!item)throw safeError('This wish is no longer available.');
  if(field==='done'&&item.removed)throw safeError('This wish was removed. Restore it before changing its status.');
  if(item[field]===value)return {changed:false,revision:item.revision};
  if(item.revision!==revision)throw safeError('This wish changed on another device. Open its latest record and try again.');
  const prefix=field==='done'?'completed':'removed';
  Object.assign(item,{[field]:value,[prefix+'By']:value?who:null,[prefix+'Name']:value?name:null,[prefix+'At']:value?Date.now():null,revision:item.revision+1,updatedBy:who,updatedAt:Date.now()});
  write(d);return {changed:true,revision:item.revision};
 },
 newExpenseId(){return crypto.randomUUID();},
 saveExpense(id,input,revision){return withPurchaseLock(()=>saveMockMoneyEntry('expenses',id,input,revision));},
 removeExpense(id,removed,name,revision){return withPurchaseLock(()=>removeMockMoneyEntry('expenses',id,removed,name,revision));},
 async saveShopeePurchase(id,revision,purchase){return withPurchaseLock(()=>saveShopeePurchase(id,revision,purchase));},
 async undoShopeePurchase(id,revision,keepExpense){return withPurchaseLock(()=>undoShopeePurchase(id,revision,keepExpense));},
 newIncomeId(){return crypto.randomUUID();},
 saveIncome(id,input,revision){return saveMockMoneyEntry('income',id,input,revision);},
 removeIncome(id,removed,name,revision){return removeMockMoneyEntry('income',id,removed,name,revision);},
 async savePayCycleStart(month,start,expectedStart){
  await growthDelay();
  if(!validMonth(month))throw safeError('Choose a valid pay cycle.');
  const d=load(),starts={...d.space.payCycleStarts},previous=starts[month]??null;
  if(start===previous)return;
  if(expectedStart!==previous)throw safeError('This pay cycle changed on another device. Reopen it and try again.');
  const valid=validatePayCycleStart(month,start??financePeriod('cycle',month).start,starts);
  if(start===null)delete starts[month];else starts[month]=valid;
  d.space={...d.space,payCycleStarts:starts,updatedAt:Date.now(),updatedBy:who};write(d);
 },
 newBillId(){return crypto.randomUUID();},
 async createBill(id,input){
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const fields=validateBill(input),month=fields.dueDate.slice(0,7),schedule=billSchedule(fields,month),d=load(),old=d.bills.find(b=>b.id===id);
  if(old){if(old.createdBy===who&&old.revision===1&&old.schedules.length===1&&Object.entries(schedule).every(([key,value])=>old.schedules[0][key]===value))return id;throw safeError('This bill was already saved and has changed. Close the form to see its latest version.');}
  d.bills.push({id,startMonth:month,schedules:[schedule],revision:1,createdBy:who,updatedBy:who,createdAt:Date.now(),updatedAt:Date.now()});write(d);return id;
 },
 async saveBill(id,month,input,scope,expected){
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const d=load(),plan=d.bills.find(b=>b.id===id),old=d.billRecords.find(r=>r.billId===id&&r.month===month),current=billForMonth(plan,month,old);
  assertBillVersion(current,expected);const {fields,schedules}=editedBill(plan,current,input,scope);
  if(schedules)Object.assign(plan,{schedules,revision:plan.revision+1,updatedBy:who,updatedAt:Date.now()});
  const record={...billSnapshot({...current,...fields}),id:billRecordId(id,month),paid:false,paidBy:null,paidName:null,paidAt:null,paymentDate:null,linkedExpenseId:null,revision:current.recordRevision+1,createdBy:old?.createdBy||who,createdAt:old?.createdAt||Date.now(),updatedBy:who,updatedAt:Date.now()};
  if(old)Object.assign(old,record);else d.billRecords.push(record);write(d);
 },
 markBill(id,month,paid,name,expected,payment){return withPurchaseLock(()=>writeMockBillPayment(id,month,paid,name,expected,payment));},
 saveBillPayment(id,month,payment,expected){return writeMockBillPayment(id,month,true,null,expected,payment,true);},
 newEventId(){return crypto.randomUUID();},
 async saveEvent(id,input,revision){
  await growthDelay();
  const fields=validateEvent(input),d=load(),item=d.events.find(e=>e.id===id);
   if(fields.type!=='Appointment'&&item?.showInBaby===true)fields.showInBaby=false;
  if(revision===null){
   if(item){if(item.createdBy===who&&item.revision===1&&!item.cancelled&&Object.entries(fields).every(([key,value])=>item[key]===value))return id;throw safeError('This event was already saved and has changed. Close this form to see its latest version.');}
   d.events.push({...fields,id,revision:1,cancelled:false,cancelledBy:null,cancelledName:null,cancelledAt:null,createdBy:who,updatedBy:who,createdAt:Date.now(),updatedAt:Date.now()});
  }else{
   if(item?.cancelled)throw safeError('This event was cancelled. Close the form and restore it before editing.');
   if(!item||item.revision!==revision)throw safeError('This event changed on another device. Your draft is still here to copy. Close the form and open it again for the latest version.');
   Object.assign(item,fields,{revision:revision+1,updatedBy:who,updatedAt:Date.now()});
   if(!Object.hasOwn(fields,'endDate'))delete item.endDate;
  }
  write(d);return id;
 },
 async cancelEvent(id,cancelled,name,revision){
  if(!navigator.onLine)throw safeError('You’re offline. Reconnect before saving a change.');
  const d=load(),item=d.events.find(e=>e.id===id);if(!item)throw safeError('This event is no longer available.');
  if(item.cancelled===cancelled)return {changed:false,revision:item.revision};
  if(item.revision!==revision)throw safeError('This event changed on another device. Open its latest record and try again.');
  Object.assign(item,{cancelled,cancelledBy:cancelled?who:null,cancelledName:cancelled?name:null,cancelledAt:cancelled?Date.now():null,revision:item.revision+1,updatedBy:who,updatedAt:Date.now()});
  write(d);return {changed:true,revision:item.revision};
 },
 ...restockFixtureBackend(),
 async saveSettings(patch,base){
  const d=load(),p=d.profiles.find(p=>p.id===who);
  if(Object.hasOwn(patch,'photo')){if(JSON.stringify(p.photo||null)!==JSON.stringify(base.photo||null))throw safeError('Your photo changed on another device.');p.photo=photoReference(patch.photo);}
  if(Object.hasOwn(patch,'name')&&p.name!==base.name&&p.name!==patch.name)throw safeError('Your name changed on another device. Close this form and open it again.');
  if(Object.hasOwn(patch,'relationshipStart')&&(d.space.relationshipStart||'')!==base.relationshipStart&&d.space.relationshipStart!==patch.relationshipStart)throw safeError('Our date changed on another device. Close this form and open it again. Your draft is still here to copy.');
  if(Object.hasOwn(patch,'name')){if(!patch.name.trim())throw safeError('Enter a name.');p.name=patch.name;}
  if(Object.hasOwn(patch,'relationshipStart'))d.space.relationshipStart=patch.relationshipStart;
  write(d);
 }
};}
