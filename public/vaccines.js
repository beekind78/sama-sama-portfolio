// A dated reference template and a shared record, never a catch-up calculator.
import {safeError,validDate,dayKey} from './core.js';
import {malaysiaInstant,nextAppointment} from './calendar.js';
export const VACCINE_SOURCE={url:'https://infosihat.moh.gov.my/images/media_sihat/garis_panduan/pdf/Jadual_imunisasi.pdf',label:'KKM National Immunisation Schedule',edition:'December 2020',checked:'2026-11-12',region:'Melaka',version:'my-melaka-infant-2020'};
export const MELAKA_DOSES=[
 ['bcg-birth','BCG','Single dose',0],['hepb-birth','Hepatitis B','Birth dose',0],
 ['six-1','6-in-1 (DTaP-IPV-HepB-Hib)','Dose 1',2],['six-2','6-in-1 (DTaP-IPV-HepB-Hib)','Dose 2',3],
 ['pcv-1','Pneumococcal (PCV)','Dose 1',4],['six-3','6-in-1 (DTaP-IPV-HepB-Hib)','Dose 3',5],
 ['pcv-2','Pneumococcal (PCV)','Dose 2',6],['mmr-1','MMR','Dose 1',9],['mmr-2','MMR','Dose 2',12],
 ['pcv-booster','Pneumococcal (PCV)','Booster',15],['six-booster','6-in-1 (DTaP-IPV-HepB-Hib)','Booster',18]
];
export function vaccineMonthDate(birth,months){
 if(!validDate(birth)||!Number.isInteger(months)||months<0||months>24)throw safeError('Choose a valid birth date before previewing the template.');
 const d=new Date(birth.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+months);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(Number(birth.slice(-2)),last));const date=d.toISOString().slice(0,10);
 if(!validDate(date))throw safeError('This birth date is outside the supported template range.');return date;
}
export function vaccineTemplate(profile,region='Melaka'){
 if(region!=='Melaka')throw safeError('This template is for Melaka. Ask your clinic about a schedule for another state.');
 if(!profile?.name||!validDate(profile.birthDate))throw safeError('Add your baby’s profile first.');
 return MELAKA_DOSES.map(([key,title,dose,months])=>({id:'my-melaka-'+key,title,dose,dueDate:vaccineMonthDate(profile.birthDate,months),dateKind:'estimated',time:'',place:'',note:'',templateKey:key,templateVersion:VACCINE_SOURCE.version,templateBirthDate:profile.birthDate,templateRegion:region,ageMonths:months}));
}
export function validateVaccine(input,profile,{given=false,old=null,today=dayKey()}={}){
 if(!profile?.name||!validDate(profile.birthDate))throw safeError('Add your baby’s profile first.');
 const title=String(input.title??'').trim(),dose=String(input.dose??'').trim(),dueDate=String(input.dueDate??''),dateKind=input.dateKind,place=String(input.place??'').trim(),note=String(input.note??'').trim();
 if(!title||title.length>160||!dose||dose.length>80)throw safeError('Add a vaccine name (up to 160 characters) and dose (up to 80).');
 // Retain an unchanged old reference date after a birth-date correction. Flag it for review instead.
 if(!validDate(dueDate)||(dueDate<profile.birthDate&&dueDate!==old?.dueDate))throw safeError('Choose a date on or after the baby’s birth date.');
 if(!['estimated','clinic'].includes(dateKind))throw safeError('Choose an estimated date or a clinic appointment.');
 const time=dateKind==='clinic'?String(input.time??''):'';
 if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw safeError('Choose a valid appointment time.');
 if(place.length>240||note.length>2000)throw safeError('Keep the clinic within 240 characters and the note within 2,000.');
 const givenDate=given?validateGivenDate(input.givenDate,profile,today):null;
 return {title,dose,dueDate,dateKind,time,place,note,givenDate};
}
export function validateGivenDate(date,profile,today=dayKey()){
 if(!validDate(profile?.birthDate)||!validDate(date)||date<profile.birthDate||date>today)throw safeError('Choose the actual vaccination date, from birth up to today.');return date;
}
export function vaccineGroup(r,profile={},today=dayKey()){
 if(r.removed)return 'removed';if(r.given)return 'given';
 if(!validDate(r.dueDate)||r.dueDate<today||r.dueDate<profile.birthDate||(r.dateKind==='estimated'&&r.templateBirthDate&&r.templateBirthDate!==profile.birthDate))return 'review';
 return 'upcoming';
}
export const vaccineTitle=r=>`${r.title} · ${r.dose}`;
export const sortedVaccines=records=>[...records].sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')||vaccineTitle(a).localeCompare(vaccineTitle(b))||String(a.id).localeCompare(String(b.id)));
export function vaccineMatch(r,query=''){
 const text=[r.title,r.dose,r.dueDate,r.givenDate,r.place,r.note,r.dateKind,r.templateRegion,r.given?'given':'',r.removed?'removed':'','vaccine'].join(' ').toLocaleLowerCase();return String(query).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean).every(w=>text.includes(w));
}
export function vaccinesInRange(records,profile,start,end){return sortedVaccines(records).filter(r=>vaccineGroup(r,profile,start)!=='review'&&!r.removed&&!r.given&&r.dueDate>=start&&r.dueDate<=end).map(r=>({...r,occurrenceDate:r.dueDate,kind:'vaccine',allDay:!r.time,startTime:r.time||''}));}
export function nextSharedAppointment(events,records,profile,today=dayKey(),now=Date.now()){
 const event=nextAppointment(events,new Date(now)),vaccines=vaccinesInRange(records,profile,today,'2100-12-31').filter(r=>r.dateKind==='clinic'&&(!r.time||malaysiaInstant(r.dueDate,r.time)>=now));
 return [...(event?[event]:[]),...vaccines].sort((a,b)=>a.occurrenceDate.localeCompare(b.occurrenceDate)||(a.startTime||'').localeCompare(b.startTime||'')||a.title.localeCompare(b.title))[0]||null;
}
function revisionCheck(old,expected){if(!Number.isInteger(expected)||old.revision!==expected)throw safeError('This vaccine record changed on another device. Your draft is still here. Open its latest version before trying again.');}
function parentPatch(profile,stamp,givenDate){
 const patch={vaccineRevision:(profile.vaccineRevision||0)+1,vaccineUpdatedAt:stamp};
 if(givenDate)patch.earliestLogDate=profile.earliestLogDate&&profile.earliestLogDate<givenDate?profile.earliestLogDate:givenDate;return patch;
}
export function planVaccineSave(profile,old,input,expected,uid,stamp,today=dayKey()){
 const fields=validateVaccine(input,profile,{given:!!old?.given,old,today});
 if(expected===null&&old){if(old.createdBy===uid&&old.revision===1&&!old.removed&&!old.given&&Object.entries(fields).every(([k,v])=>old[k]===v))return null;throw safeError('This vaccine record was already saved and changed. Close this form to see its latest version.');}
 if(expected!==null){if(!old)throw safeError('This vaccine record is no longer available.');if(old.removed)throw safeError('Restore this vaccine record before editing.');revisionCheck(old,expected);}
 const create=expected===null;
 return {create,record:{...fields,...(old?.templateKey&&fields.dueDate>=profile.birthDate?{templateBirthDate:profile.birthDate}:{}),revision:create?1:old.revision+1,updatedBy:uid,updatedAt:stamp,...(create?{given:false,givenBy:null,givenName:null,givenAt:null,previousGivenDate:null,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:uid,createdAt:stamp}:{})},profile:parentPatch(profile,stamp,fields.givenDate)};
}
export function planVaccineState(profile,old,field,value,name,expected,uid,stamp,givenDate,today=dayKey()){
 if(!profile?.name||!old)throw safeError('This vaccine record is no longer available.');
 if(!['given','removed'].includes(field)||typeof value!=='boolean')throw safeError('Choose a valid vaccine action.');
 if(field==='given'&&old.removed)throw safeError('Restore this vaccine record first.');
 if(old[field]===value)return null;revisionCheck(old,expected);
 const record={revision:old.revision+1,updatedBy:uid,updatedAt:stamp,[field]:value};let actual=null;
 if(field==='given'){actual=value?validateGivenDate(givenDate,profile,today):null;Object.assign(record,{givenDate:actual,givenBy:value?uid:null,givenName:value?String(name).slice(0,40):null,givenAt:value?stamp:null,...(!value?{previousGivenDate:old.givenDate}: {})});}
 else Object.assign(record,{removedBy:value?uid:null,removedName:value?String(name).slice(0,40):null,removedAt:value?stamp:null});
 return {record,profile:parentPatch(profile,stamp,actual)};
}
export function planVaccineTemplate(profile,existing,previewBirth,uid,stamp,region='Melaka'){
 if(profile?.birthDate!==previewBirth)throw safeError('The baby’s birth date changed. Close this preview and check the new dates first.');
 const candidates=vaccineTemplate(profile,region),ids=new Set(existing.map(r=>r.id));
 const records=candidates.filter(r=>!ids.has(r.id)).map(r=>({...r,...planVaccineSave(profile,null,r,null,uid,stamp).record}));
 return {records,profile:records.length?{...parentPatch(profile,stamp),vaccineTemplateRegion:region,vaccineTemplateVersion:VACCINE_SOURCE.version}:null};
}
