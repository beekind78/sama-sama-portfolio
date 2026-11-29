// Calendar dates stay date strings. Device time zones never change a saved day.
import {validDate, dayKey, weekStart, ZONE} from './core.js';
export const EVENT_TYPES = ['Appointment','Birthday','Anniversary','Other'];
export const EVENT_ICONS = {Appointment:'calendar',Birthday:'gift',Anniversary:'heart',Other:'calendar'};
const clock = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const DEFAULT_EVENT_MINUTES=60;
const MAX_EVENT_MINUTES=24*60;

// Use calendar arithmetic in wall time, independent of the device's time zone.
export function eventDuration(date,startTime,endDate,endTime){
 if(!validDate(date)||!clock(startTime)||!clock(endTime)||![date,addDays(date,1)].includes(endDate))return 0;
 const minutes=(Date.parse(`${endDate}T${endTime}:00Z`)-Date.parse(`${date}T${startTime}:00Z`))/60000;
 return minutes>0&&minutes<=MAX_EVENT_MINUTES?minutes:0;
}
export function shiftEventEnd(date,startTime,minutes=DEFAULT_EVENT_MINUTES){
 if(!validDate(date)||!clock(startTime)||!Number.isInteger(minutes)||minutes<=0||minutes>MAX_EVENT_MINUTES)return null;
 const end=new Date(Date.parse(`${date}T${startTime}:00Z`)+minutes*60000).toISOString();
 return {endDate:end.slice(0,10),endTime:end.slice(11,16)};
}
export function eventEndDate(event){
 const start=event.occurrenceDate||event.date;
 return !event.allDay&&event.endDate&&event.endDate!==event.date&&eventDuration(event.date,event.startTime,event.endDate,event.endTime)?addDays(start,1):start;
}
// A timed event ending exactly at midnight does not occupy the following day.
export function eventLastDate(event){
 const start=event.occurrenceDate||event.date;
 return event.endTime==='00:00'?start:eventEndDate(event);
}
export function validateEvent(input) {
 const title=String(input.title??'').trim(),place=String(input.place??'').trim(),note=String(input.note??'').trim();
 const {date,type,repeat,allDay}=input;
 if(!title||title.length>160)throw new Error('Give this event a title, up to 160 characters.');
 if(!validDate(date))throw new Error('Choose a valid date between 1900 and 2100.');
 if(!EVENT_TYPES.includes(type))throw new Error('Choose an event type.');
 if(!['none','yearly'].includes(repeat))throw new Error('Choose no repeat or yearly.');
 if(typeof allDay!=='boolean')throw new Error('Choose all day or add start and end times.');
 const startTime=allDay?'':String(input.startTime??''),endTime=allDay?'':String(input.endTime??'');
 const endDate=allDay?date:input.endDate||date;
 if(!allDay&&!eventDuration(date,startTime,endDate,endTime))throw new Error('Choose an end time after the start time, within 24 hours.');
 if(place.length>240||note.length>2000)throw new Error('Keep the place under 240 characters and the note under 2,000.');
 if(Object.hasOwn(input,'showInBaby')&&typeof input.showInBaby!=='boolean')throw new Error('Choose Yes or No for Show in Baby.');
 return {title,date,type,repeat,allDay,startTime,endTime,place,note,...(endDate!==date?{endDate}:{}),...(Object.hasOwn(input,'showInBaby')?{showInBaby:type==='Appointment'&&input.showInBaby}:{})};
}
export function addDays(date,days){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function monthInfo(value){
 const first=value.slice(0,7)+'-01',d=new Date(first+'T00:00:00Z');
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10);
 return {first,last,offset:(d.getUTCDay()+6)%7,days:Number(last.slice(-2)),label:new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(d)};
}
export function shiftMonth(value,step){const d=new Date(value.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+step);const result=d.toISOString().slice(0,10);return validDate(result)?result:value.slice(0,7)+'-01';}
export function shiftCalendarWeek(date,step){
 const next=addDays(date,7*step),first='1900-01-01',last='2100-12-31';
 if(weekStart(next)<weekStart(first)||weekStart(next)>weekStart(last))return date;
 return next<first?first:next>last?last:next;
}
export function eventPlaceLink(value){
 const text=String(value??'').trim();
 if(!/^https?:\/\/[^/\s\\][^\s\\]*$/i.test(text))return '';
 try{
  const url=new URL(text);
  return url.username||url.password?'':url.href;
 }catch{return '';}
}
export function occurrenceInYear(event,year){
 if(!validDate(event.date)||year<Number(event.date.slice(0,4))||year>2100)return null;
 let date=String(year)+event.date.slice(4);
 if(!validDate(date)&&date.endsWith('-02-29'))date=String(year)+'-02-28';
 if(!validDate(date))return null;
 return {...event,occurrenceDate:date};
}
export function eventOrder(a,b){return a.occurrenceDate.localeCompare(b.occurrenceDate)||(a.allDay?'':a.startTime).localeCompare(b.allDay?'':b.startTime)||a.title.localeCompare(b.title)||String(a.id).localeCompare(String(b.id));}
export function eventsInRange(events,start,end){
 const result=[];
 const addIfVisible=item=>{if(item&&item.occurrenceDate<=end&&eventLastDate(item)>=start)result.push(item);};
 for(const event of events){
  if(event.cancelled||!validDate(event.date))continue;
  if(event.repeat==='yearly'){
   // A December occurrence may continue into the requested January range.
   for(let year=Number(addDays(start,-1).slice(0,4));year<=Number(end.slice(0,4));year++)addIfVisible(occurrenceInYear(event,year));
  }else addIfVisible({...event,occurrenceDate:event.date});
 }
 return result.sort(eventOrder);
}
export function nextOccurrence(event,from=dayKey()){
 if(event.cancelled||!validDate(event.date))return null;
 if(event.repeat!=='yearly')return event.date>=from?{...event,occurrenceDate:event.date}:null;
 let year=Math.max(Number(from.slice(0,4)),Number(event.date.slice(0,4))),item=occurrenceInYear(event,year);
 if(item&&item.occurrenceDate<from)item=occurrenceInYear(event,year+1);
 return item;
}
export function selectedOccurrence(event,date){
 if(!validDate(date))return null;
 const item=event.repeat==='yearly'?occurrenceInYear(event,Number(date.slice(0,4))):{...event,occurrenceDate:event.date};
 return item?.occurrenceDate===date?item:null;
}
// Convert Malaysian wall-clock time using IANA rules, including historical offsets.
export function malaysiaInstant(date,time){
 const target=Date.parse(`${date}T${time}:00Z`);let guess=target;
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 for(let i=0;i<3;i++){
  const p=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(x=>[x.type,x.value]));
  const wall=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  guess+=target-wall;
 }
 return guess;
}
export function nextAppointment(events,now=new Date()){
 const today=dayKey(now),time=now.getTime();
 return events.filter(e=>e.type==='Appointment').map(e=>currentOrNextAppointment(e,today,time)).filter(Boolean).sort(eventOrder)[0]||null;
}
function appointmentEnded(event,today,time){
 const end=eventEndDate(event);
 return end<today||(!event.allDay&&end===today&&malaysiaInstant(end,event.endTime)<=time);
}
function currentOrNextAppointment(record,today,time){
 const yesterday=addDays(today,-1);
 const ongoing=eventEndDate(record)!==record.date?nextOccurrence(record,yesterday):null;
 if(ongoing&&ongoing.occurrenceDate===yesterday&&!appointmentEnded(ongoing,today,time))return ongoing;
 const next=nextOccurrence(record,today);
 return next&&appointmentEnded(next,today,time)?nextOccurrence(record,addDays(today,1)):next;
}
export function babyAppointmentGroups(events,now=new Date()){
 const today=dayKey(now),time=now.getTime(),groups={upcoming:[],past:[],cancelled:[]};
 for(const record of events){
  if(record.type!=='Appointment'||record.showInBaby!==true||!validDate(record.date))continue;
  if(record.cancelled){groups.cancelled.push({...record,occurrenceDate:record.date});continue;}
  const item=currentOrNextAppointment(record,today,time);
  if(item)groups.upcoming.push(item);
  else {
   // One row per saved event. A yearly series normally shows its next occurrence.
   const latest=record.repeat==='yearly'?occurrenceInYear(record,Number(today.slice(0,4))):{...record,occurrenceDate:record.date};
   if(latest&&appointmentEnded(latest,today,time))groups.past.push(latest);
  }
 }
 groups.upcoming.sort(eventOrder);groups.past.sort((a,b)=>eventOrder(b,a));groups.cancelled.sort((a,b)=>eventOrder(b,a));return groups;
}
export function babyAppointmentMatch(record,query){return [record.title,record.place,record.note,record.date,record.occurrenceDate,eventEndDate(record),record.startTime,record.endTime,record.cancelled?'cancelled':'',record.repeat==='yearly'?'yearly':''].filter(Boolean).join(' ').toLocaleLowerCase().includes(String(query).trim().toLocaleLowerCase());}
export function googleCalendarLink(event,date){
 const fields=validateEvent(event),item=selectedOccurrence({...event,...fields},date);
 if(!item||event.cancelled)throw new Error('Open an active event date before adding a calendar copy.');
 const compact=value=>value.replace(/[-:]/g,'').replace('.000','');
 const dates=fields.allDay?`${date.replaceAll('-','')}/${addDays(date,1).replaceAll('-','')}`:
  `${compact(new Date(malaysiaInstant(date,fields.startTime)).toISOString())}/${compact(new Date(malaysiaInstant(eventEndDate(item),fields.endTime)).toISOString())}`;
 const url=new URL('https://calendar.google.com/calendar/r/eventedit');
 url.search=new URLSearchParams({action:'TEMPLATE',text:fields.title,dates,stz:ZONE,etz:ZONE,ctz:ZONE,location:fields.place,details:fields.note}).toString();
 return url.href;
}
