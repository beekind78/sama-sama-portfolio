// Baby records are a shared journal, not clinical recommendations.
import {safeError,validDate,dayKey} from './core.js';
export const FEED_TYPES=[['breast','Breastfeeding'],['expressed','Bottle · breast milk'],['formula','Bottle · formula'],['mixed','Mixed feed'],['other','Other']];
export const DIAPER_TYPES=[['wet','Wet'],['dirty','Dirty'],['mixed','Wet & dirty']];
export const BABY_KINDS=['feed','diaper','sleep','pump'];
export const PUMP_SIDES=[['left','Left'],['right','Right'],['both','Both']];
const quantityKinds=['expressed','formula','mixed'];
const MAX_SIDE_MS=6*60*60*1000;
const SIDE_FIELDS=['leftMs','rightMs'];
export const canMeasureFeed=type=>quantityKinds.includes(type);
export function malaysiaInput(value=Date.now()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));
 return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
export function parseBabyTime(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)||!validDate(value.slice(0,10)))throw safeError('Choose a valid date and time.');
 const result=Date.parse(value+':00+08:00');if(!Number.isFinite(result)||malaysiaInput(result)!==value)throw safeError('Choose a valid date and time.');return result;
}
export function validateBaby(input,today=dayKey()){
 const name=String(input.name??'').trim(),birthDate=String(input.birthDate??'');
 if(!name||name.length>60)throw safeError('Add your baby’s name, up to 60 characters.');
 if(!validDate(birthDate)||birthDate>today)throw safeError('Choose a birth date, today or earlier.');
 const dueDate=input.dueDate||null;
 if(Object.hasOwn(input,'dueDate')&&dueDate&&(!validDate(dueDate)||Math.abs(Date.parse(dueDate)-Date.parse(birthDate))>183*86400000))throw safeError('Choose a due date within six months of the birth date, or leave it blank.');
 return {name,birthDate,...(Object.hasOwn(input,'dueDate')?{dueDate}:{})};
}
export function babyAge(birthDate,today=dayKey()){
 if(!validDate(birthDate)||!validDate(today)||birthDate>today)return null;
 const [y,m,d]=birthDate.split('-').map(Number),[ty,tm]=today.split('-').map(Number);
 const anchor=n=>{const first=new Date(Date.UTC(y,m-1+n,1)),last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();first.setUTCDate(Math.min(d,last));return first.toISOString().slice(0,10);};
 let months=(ty-y)*12+tm-m;if(anchor(months)>today)months--;
 return {months,days:Math.round((Date.parse(today+'T00:00:00Z')-Date.parse(anchor(months)+'T00:00:00Z'))/86400000)};
}
export function durationText(ms){const minutes=Math.max(0,Math.floor(ms/60000)),h=Math.floor(minutes/60),m=minutes%60;return h?`${h}h${m?' '+m+'m':''}`:`${m}m`;}
export function sinceText(at,now=Date.now()){if(!Number.isFinite(at))return 'No entry yet';const ms=Math.max(0,now-at);return ms<60000?'Just now':ms>=86400000?`${Math.floor(ms/86400000)}d ago`:`${durationText(ms)} ago`;}
function readMilkAmount(value){
 const raw=String(value??'');
 if(!/^\d{1,4}(\.\d)?$/.test(raw)||Number(raw)<=0||Number(raw)>9999)throw safeError('Use a positive amount in ml, up to 9,999 with one decimal place.');
 return Number(raw);
}
function readSideMs(value){
 if(value===null||value===undefined||value==='')return null;
 const raw=String(value);
 const ms=Number(raw);
 if(!/^\d+$/.test(raw)||!Number.isSafeInteger(ms)||ms>MAX_SIDE_MS)throw safeError('Enter up to 6 hours for each side.');
 return ms||null;
}
export function validateBabyLog(input,profile,now=Date.now()){
 if(!profile?.name||!validDate(profile.birthDate))throw safeError('Add your baby’s profile before saving a log.');
 const kind=input.kind,note=String(input.note??'').trim(),startedAt=input.startedAt;
 if(!BABY_KINDS.includes(kind))throw safeError('Choose Feed, Diaper, Sleep or Pump.');
 if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');
 const validTime=t=>Number.isSafeInteger(t)&&Number.isFinite(new Date(t).getTime())&&t<=now&&validDate(dayKey(new Date(t)))&&dayKey(new Date(t))>=profile.birthDate;
 if(!validTime(startedAt))throw safeError('Choose a time from your baby’s birth date up to now.');
 const fields={kind,startedAt,endedAt:null,feedType:null,amountMl:null,diaperType:null,note};
 if(kind==='feed'){
  if(!FEED_TYPES.some(([v])=>v===input.feedType))throw safeError('Choose a feeding type.');fields.feedType=input.feedType;
  if(canMeasureFeed(input.feedType)&&input.amountMl!==''&&input.amountMl!=null)fields.amountMl=readMilkAmount(input.amountMl);
  if(input.feedType==='breast'){
   for(const field of SIDE_FIELDS)if(Object.hasOwn(input,field))fields[field]=readSideMs(input[field]);
  }
 }
 if(kind==='pump'){
  fields.amountMl=readMilkAmount(input.amountMl);
  if(Object.hasOwn(input,'pumpSide')){
   const side=input.pumpSide;
   if(side!=null&&side!==''&&!PUMP_SIDES.some(([value])=>side===value))throw safeError('Choose Left, Right or Both, or leave the side unset.');
   fields.pumpSide=side||null;
  }
 }
 if(kind==='diaper'){if(!DIAPER_TYPES.some(([v])=>v===input.diaperType))throw safeError('Choose a diaper type.');fields.diaperType=input.diaperType;}
 if(kind==='sleep'&&input.endedAt!==null&&input.endedAt!==''&&input.endedAt!==undefined){
  if(!validTime(input.endedAt)||input.endedAt<startedAt)throw safeError('Sleep must end at or after its start, and no later than now.');fields.endedAt=input.endedAt;
 }
 return fields;
}
export function activeBabySleep(profile,logs){return logs.find(l=>l.id===profile?.activeSleepId&&!l.removed&&l.kind==='sleep'&&l.endedAt===null)||null;}
export function sortedBabyLogs(logs){return [...logs].sort((a,b)=>b.startedAt-a.startedAt||String(a.id).localeCompare(String(b.id)));}
export function babySideText(log){
 if(log.kind==='pump'){
  const side=PUMP_SIDES.find(([value])=>value===log.pumpSide)?.[1];
  return side?side+(log.pumpSide==='both'?' sides':' side'):'';
 }
 if(log.kind!=='feed'||log.feedType!=='breast')return '';
 return [['Left',log.leftMs],['Right',log.rightMs]].filter(([,ms])=>ms>0&&Number.isFinite(ms)).map(([side,ms])=>{
  const seconds=Math.floor(ms/1000)%60;
  const text=[ms>=60000?durationText(ms):'',seconds?seconds+'s':''].filter(Boolean).join(' ');
  return side+' '+(text||'<1s');
 }).join(' · ');
}
export function babyLogTitle(log){
 if(log.kind==='pump')return 'Pumping';
 if(log.kind==='feed')return FEED_TYPES.find(([v])=>v===log.feedType)?.[1]||'Feed';
 if(log.kind==='diaper')return `${DIAPER_TYPES.find(([v])=>v===log.diaperType)?.[1]||'Diaper'} diaper`;
 return 'Sleep';
}
export function babyLogMatch(log,query=''){
 const term=String(query).trim().toLocaleLowerCase();return !term||[log.kind,babyLogTitle(log),babySideText(log),log.note,malaysiaInput(log.startedAt),log.amountMl==null?'':`${log.amountMl} ml`,log.removed?'Removed':'',log.kind==='sleep'&&log.endedAt===null?'Sleeping':''].some(v=>String(v).toLocaleLowerCase().includes(term));
}
export function lastBabyEntry(logs,kind){return sortedBabyLogs(logs.filter(l=>!l.removed&&l.kind===kind)).sort((a,b)=>(kind==='sleep'?(b.endedAt??b.startedAt)-(a.endedAt??a.startedAt):0))[0]||null;}
export function babyLogGroups(logs){const groups=new Map();for(const log of sortedBabyLogs(logs)){const date=dayKey(new Date(log.startedAt));if(!groups.has(date))groups.set(date,[]);groups.get(date).push(log);}return [...groups];}
export function babyTodayTotals(logs,now=Date.now()){
 const midnight=Date.parse(dayKey(new Date(now))+'T00:00:00+08:00');
 const totals={feeds:0,diapers:0,sleepMs:0,bottleMl:0,pumpedMl:0};
 const sleepIntervals=[];
 let bottleTenths=0,pumpTenths=0;
 for(const log of logs){
  if(log.removed||!Number.isFinite(log.startedAt)||log.startedAt>now)continue;
  if(log.kind==='sleep'){
   const start=Math.max(midnight,log.startedAt),end=Math.min(now,log.endedAt??now);
   if(start<end)sleepIntervals.push([start,end]);
   continue;
  }
  if(log.startedAt<midnight)continue;
  const milkTenths=Number.isFinite(log.amountMl)&&log.amountMl>0?Math.round(log.amountMl*10):0;
  if(log.kind==='feed'){
   totals.feeds++;
   if(canMeasureFeed(log.feedType))bottleTenths+=milkTenths;
  }
  if(log.kind==='diaper')totals.diapers++;
  if(log.kind==='pump')pumpTenths+=milkTenths;
 }
 let previousEnd=midnight;
 for(const [start,end] of sleepIntervals.sort((a,b)=>a[0]-b[0])){
  totals.sleepMs+=Math.max(0,end-Math.max(start,previousEnd));
  previousEnd=Math.max(end,previousEnd);
 }
 totals.bottleMl=bottleTenths/10;
 totals.pumpedMl=pumpTenths/10;
 return totals;
}
function revisionCheck(old,expected){if(!Number.isInteger(expected)||old.revision!==expected)throw safeError('This record changed on another device. Your draft is still here. Open its latest version before trying again.');}
export function planBabyProfile(old,input,expected,uid,stamp,now=Date.now()){
 const fields=validateBaby(input,dayKey(new Date(now)));
 if(!old){if(expected!==null)throw safeError('Open your baby’s profile again.');return {...fields,activeSleepId:null,earliestLogDate:null,logRevision:0,revision:1,createdBy:uid,updatedBy:uid,createdAt:stamp,updatedAt:stamp};}
 if(expected===null){if(old.createdBy===uid&&old.revision===1&&old.name===fields.name&&old.birthDate===fields.birthDate&&(!Object.hasOwn(fields,'dueDate')||(old.dueDate||null)===fields.dueDate))return null;throw safeError('A baby profile was already saved. Open the latest profile before editing.');}
 revisionCheck(old,expected);
 if(old.earliestLogDate&&fields.birthDate>old.earliestLogDate)throw safeError('A retained record has been saved before this birth date. Choose that date or an earlier one.');
 return {...fields,revision:old.revision+1,updatedBy:uid,updatedAt:stamp};
}
const isSleeping=log=>log.kind==='sleep'&&log.endedAt===null&&!log.removed;
function logParentPatch(profile,log,id,now,restore=false){
 let activeSleepId=profile.activeSleepId||null;
 if(isSleeping(log)){
  if(activeSleepId&&activeSleepId!==id)throw safeError(restore?'Another sleep is running. End it before restoring this unfinished sleep.':'A sleep is already running. Open it to see the latest update.');activeSleepId=id;
 }else if(activeSleepId===id)activeSleepId=null;
 const date=dayKey(new Date(log.startedAt));
 return {activeSleepId,earliestLogDate:profile.earliestLogDate&&profile.earliestLogDate<date?profile.earliestLogDate:date,logRevision:(profile.logRevision||0)+1,logUpdatedAt:now};
}
export function planBabyLog(profile,old,id,input,expected,uid,stamp,now=Date.now()){
 const fields=validateBabyLog(input,profile,now);
 if(expected===null&&old){
  if(old.createdBy===uid&&old.revision===1&&!old.removed&&Object.entries(fields).every(([k,v])=>(k==='pumpSide'?old[k]??null:old[k])===v))return null;
  throw safeError('This log was already saved and has changed. Close this form to see its latest version.');
 }
 if(expected!==null){
  if(!old)throw safeError('This log is no longer available.');if(old.removed)throw safeError('Restore this log before editing.');revisionCheck(old,expected);
  if(old.kind!==fields.kind)throw safeError('Keep this log’s original type. Add a separate log for another type.');
  if(old.kind==='sleep'&&old.endedAt!==null&&fields.endedAt===null)throw safeError('A finished sleep stays finished. Start a new sleep instead.');
  if(fields.kind==='feed'&&fields.feedType!=='breast'){
   for(const field of SIDE_FIELDS)if(Object.hasOwn(old,field))fields[field]=null;
  }
 }
 const create=expected===null,log={...fields,revision:create?1:old.revision+1,updatedBy:uid,updatedAt:stamp,...(create?{removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:uid,createdAt:stamp}:{})};
 return {log,create,profile:logParentPatch(profile,log,id,stamp)};
}
export function planBabyRemoval(profile,old,id,removed,name,expected,uid,stamp,now=Date.now()){
 if(typeof removed!=='boolean')throw safeError('Choose a valid log action.');if(!profile||!old)throw safeError('This log is no longer available.');
 if(old.removed===removed)return null;revisionCheck(old,expected);
 if(!removed)validateBabyLog(old,profile,now);
 const log={removed,removedBy:removed?uid:null,removedName:removed?String(name).slice(0,40):null,removedAt:removed?stamp:null,revision:old.revision+1,updatedBy:uid,updatedAt:stamp};
 return {log,profile:logParentPatch(profile,{...old,...log},id,stamp,!removed)};
}
