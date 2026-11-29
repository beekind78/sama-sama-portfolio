// Recorded measurements only. No reference curves or clinical interpretation.
import {safeError,validDate,dayKey,millis} from './core.js';
export const GROWTH_METRICS=[
 {key:'weightKg',label:'Weight',unit:'kg',digits:3,max:999.999,step:'0.001'},
 {key:'heightCm',label:'Height',unit:'cm',digits:1,max:999.9,step:'0.1'},
 {key:'headCm',label:'Head circumference',unit:'cm',digits:1,max:999.9,step:'0.1'}
];
export const growthMetric=key=>GROWTH_METRICS.find(m=>m.key===key)||GROWTH_METRICS[0];
export function growthNumber(value){return new Intl.NumberFormat('en-MY',{maximumFractionDigits:3}).format(value);}
function measurement(raw,metric){
 if(raw===null||raw===undefined||String(raw).trim()==='')return null;
 const text=String(raw).trim(),pattern=new RegExp(`^\\d{1,3}(\\.\\d{1,${metric.digits}})?$`),value=Number(text);
 if(!pattern.test(text)||!Number.isFinite(value)||value<=0||value>metric.max)throw safeError(`${metric.label}: use a positive number up to ${metric.max} ${metric.unit}, with at most ${metric.digits} decimal ${metric.digits===1?'place':'places'}.`);
 return value;
}
export function validateGrowth(input,profile,today=dayKey()){
 if(!profile?.name||!validDate(profile.birthDate))throw safeError('Add your baby’s profile before saving a measurement.');
 const date=String(input.date??''),note=String(input.note??'').trim();
 if(!validDate(date)||date<profile.birthDate||date>today)throw safeError('Choose a measurement date from your baby’s birth date up to today.');
 if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');
 const fields={date,note};for(const metric of GROWTH_METRICS)fields[metric.key]=measurement(input[metric.key],metric);
 if(GROWTH_METRICS.every(m=>fields[m.key]===null))throw safeError('Add at least one measurement. Leave the others blank if they weren’t measured.');
 return fields;
}
export function sortedGrowth(records){return [...records].sort((a,b)=>b.date.localeCompare(a.date)||millis(b.createdAt)-millis(a.createdAt)||String(a.id).localeCompare(String(b.id)));}
const hasMetric=(r,key)=>!r.removed&&validDate(r.date)&&Number.isFinite(r[key])&&r[key]>0;
export function latestGrowth(records,key){return sortedGrowth(records).find(r=>hasMetric(r,key))||null;}
export function growthMatch(r,query=''){
 const words=String(query).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const text=['growth',r.date,r.note,r.removed?'removed':'',...GROWTH_METRICS.filter(m=>Number.isFinite(r[m.key])).map(m=>`${m.label} ${r[m.key]} ${m.unit}`)].join(' ').toLocaleLowerCase();return words.every(w=>text.includes(w));
}
export function growthGroups(records){const result=new Map();for(const r of sortedGrowth(records)){const key=r.date.slice(0,7);if(!result.has(key))result.set(key,[]);result.get(key).push(r);}return [...result];}
export function growthSeries(records,key){return sortedGrowth(records).filter(r=>hasMetric(r,key)).reverse().map(r=>({id:r.id,date:r.date,value:r[key]}));}
export function growthChartData(records,key){
 const series=growthSeries(records,key);if(!series.length)return null;
 const metric=growthMetric(key),values=series.map(p=>p.value),min=Math.min(...values),max=Math.max(...values),padding=Math.max((max-min)*.15,metric.unit==='kg'?.05:.5),low=Math.max(0,min-padding),high=max+padding;
 const start=Date.parse(series[0].date+'T00:00:00Z'),end=Date.parse(series.at(-1).date+'T00:00:00Z');
 const points=series.map(p=>({...p,x:start===end?172:48+(Date.parse(p.date+'T00:00:00Z')-start)/(end-start)*248,y:156-(p.value-low)/(high-low)*132}));
 return {points,low,high,min,max,firstDate:series[0].date,lastDate:series.at(-1).date};
}
function revisionCheck(old,expected){if(!Number.isInteger(expected)||old.revision!==expected)throw safeError('This measurement changed on another device. Your draft is still here. Open its latest version before trying again.');}
function parentPatch(profile,date,stamp){
 // Use the existing boundary so even a v1.12 client cannot move birth after Growth.
 return {earliestLogDate:profile.earliestLogDate&&profile.earliestLogDate<date?profile.earliestLogDate:date,growthRevision:(profile.growthRevision||0)+1,growthUpdatedAt:stamp};
}
export function planGrowthSave(profile,old,input,expected,uid,stamp,today=dayKey()){
 const fields=validateGrowth(input,profile,today);
 if(expected===null&&old){if(old.createdBy===uid&&old.revision===1&&!old.removed&&Object.entries(fields).every(([k,v])=>old[k]===v))return null;throw safeError('This measurement was already saved and has changed. Close this form to see its latest version.');}
 if(expected!==null){if(!old)throw safeError('This measurement is no longer available.');if(old.removed)throw safeError('Restore this measurement before editing.');revisionCheck(old,expected);}
 const create=expected===null;
 return {create,record:{...fields,revision:create?1:old.revision+1,updatedBy:uid,updatedAt:stamp,...(create?{removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:uid,createdAt:stamp}:{})},profile:parentPatch(profile,fields.date,stamp)};
}
export function planGrowthRemoval(profile,old,removed,name,expected,uid,stamp,today=dayKey()){
 if(typeof removed!=='boolean')throw safeError('Choose a valid measurement action.');if(!profile||!old)throw safeError('This measurement is no longer available.');
 if(old.removed===removed)return null;revisionCheck(old,expected);if(!removed)validateGrowth(old,profile,today);
 return {record:{removed,removedBy:removed?uid:null,removedName:removed?String(name).slice(0,40):null,removedAt:removed?stamp:null,revision:old.revision+1,updatedBy:uid,updatedAt:stamp},profile:parentPatch(profile,old.date,stamp)};
}
