// A family journal with optional reference prompts, not a developmental assessment.
import {safeError,validDate,dayKey} from './core.js';
import {babyAge} from './baby.js';
import {addDays} from './calendar.js';
export const MILESTONE_GROUPS=[['0-3','0–3 months',0],['4-6','4–6 months',4],['7-9','7–9 months',7],['10-12','10–12 months',10],['1-plus','1 year +',12]];
export const MILESTONE_SOURCES=['2-months','6-months','9-months','1-year','15-months'].map(s=>'https://www.cdc.gov/act-early/milestones/'+s+'.html');
// Selected, paraphrased journal ideas. These groups are navigation, not deadlines.
export const MILESTONE_IDEAS=[
 ['smile','A smile just for us','0-3'],['face','Watching our faces','0-3'],['little-sounds','First little sounds','0-3'],['comfort','Settling in our arms','0-3'],
 ['laugh','A lovely little laugh','4-6'],['mirror','Hello, mirror baby','4-6'],['reach','Reaching for a favourite toy','4-6'],['roll','Rolling from tummy onto back','4-6'],
 ['name','Turning when we call their name','7-9'],['peekaboo','Enjoying peekaboo together','7-9'],['babble','Lots of new babbling','7-9'],['sit','Sitting without our support','7-9'],
 ['wave','A little goodbye wave','10-12'],['parent-name','A special name for a parent','10-12'],['container','Putting a toy into a container','10-12'],['hidden-toy','Finding a toy we hid','10-12'],
 ['steps','First steps on their own','1-plus'],['words','New words beyond parent names','1-plus'],['clap','Clapping with excitement','1-plus'],['show','Showing us something they love','1-plus']
].map(([key,title,group])=>({key,title,group}));
export const LEAP_SOURCE='https://thewonderweeks.com/leaps/';
// Public reference starting weeks, not fussy-period start/end predictions.
export const LEAP_REFERENCES=[[4,'Sensations'],[7,'Patterns'],[11,'Smooth transitions'],[14,'Events'],[22,'Relationships'],[33,'Categories'],[41,'Sequences'],[51,'Programs'],[59,'Principles'],[70,'Systems']].map(([week,name],i)=>({number:i+1,week,name}));
export function leapGuide(profile,today=dayKey()){
 const basis=profile?.dueDate||profile?.birthDate;if(!validDate(basis)||!validDate(today))return null;
 const days=Math.floor((Date.parse(today+'T00:00:00Z')-Date.parse(basis+'T00:00:00Z'))/86400000),week=Math.floor(days/7);
 const rows=LEAP_REFERENCES.map(r=>({...r,date:addDays(basis,r.week*7)}));
 const current=week>=4&&week<=70?[...rows].reverse().find(r=>r.week<=week):null;
 return {basis,basisType:profile.dueDate?'due':'birth',week,rows,current,next:rows.find(r=>r.week>week)||null,stage:week<4?'before':week>70?'after':'within'};
}
export function milestoneGroup(months){return [...MILESTONE_GROUPS].reverse().find(([, ,start])=>months>=start)?.[0]||'0-3';}
export function milestoneMonths(record,profile){return record.precision==='approx'?record.ageMonths:babyAge(profile?.birthDate,record.date)?.months??0;}
export function milestoneWhen(record){return record.precision==='approx'?`Around ${record.ageMonths} ${record.ageMonths===1?'month':'months'} old`:record.date;}
export function milestoneMatch(record,query=''){const hay=[record.title,record.note,milestoneWhen(record),record.removed?'removed':'recorded','milestone'].join(' ').toLowerCase();return String(query).trim().toLowerCase().split(/\s+/).filter(Boolean).every(t=>hay.includes(t));}
export function sortedMilestones(records,profile){return [...records].sort((a,b)=>milestoneMonths(a,profile)-milestoneMonths(b,profile)||(a.date||'').localeCompare(b.date||'')||a.title.localeCompare(b.title)||String(a.id).localeCompare(String(b.id)));}
export function validateMilestone(input,profile,{old=null,today=dayKey()}={}){
 const age=babyAge(profile?.birthDate,today);if(!profile?.name||!age)throw safeError('Add your baby’s profile first.');
 const title=String(input.title??'').trim(),note=String(input.note??'').trim(),precision=input.precision;
 if(!title||title.length>160)throw safeError('Add a milestone name, up to 160 characters.');if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');
 if(!['exact','approx'].includes(precision))throw safeError('Choose an exact date or an approximate age.');
 let date=null,ageMonths=null;
 if(precision==='exact'){date=String(input.date??'');if(!validDate(date)||date<profile.birthDate||date>today)throw safeError('Choose a recorded date from birth up to today.');}
 else{const raw=String(input.ageMonths??'');ageMonths=Number(raw);if(!/^\d{1,3}$/.test(raw)||ageMonths>240||(ageMonths>age.months&&!(old?.precision==='approx'&&old.ageMonths===ageMonths)))throw safeError('Choose an age in whole months, no older than your baby is now (up to 240).');}
 const memoryId=input.memoryId?String(input.memoryId):null;if(memoryId&&!/^[A-Za-z0-9_-]{1,100}$/.test(memoryId))throw safeError('Choose a photo from Memories.');
 return {title,note,precision,date,ageMonths,memoryId};
}
export function checkMilestoneMemory(memoryId,memory,old){if(memoryId&&(!memory||memory.removed)&&memoryId!==old?.memoryId)throw safeError('That memory was removed or changed. Choose another photo, or save without a link.');}
function checkRevision(old,expected){if(!Number.isInteger(expected)||old.revision!==expected)throw safeError('This milestone changed on another device. Your draft is still here. Open its latest version before trying again.');}
function parentPatch(profile,stamp,date){const patch={milestoneRevision:(profile.milestoneRevision||0)+1,milestoneUpdatedAt:stamp};if(date)patch.earliestLogDate=profile.earliestLogDate&&profile.earliestLogDate<date?profile.earliestLogDate:date;return patch;}
export function planMilestoneSave(profile,old,input,expected,uid,stamp,ideaKey=null,today=dayKey()){
 const fields=validateMilestone(input,profile,{old,today});const idea=ideaKey?MILESTONE_IDEAS.find(i=>i.key===ideaKey):null;if(ideaKey&&!idea)throw safeError('Choose an available milestone idea.');
 if(expected===null&&old){if(old.createdBy===uid&&old.revision===1&&!old.removed&&Object.entries(fields).every(([k,v])=>old[k]===v))return null;throw safeError('This milestone is already recorded. Close this form to open its latest record, or restore it from Removed milestones.');}
 if(expected!==null){if(!old)throw safeError('This milestone is no longer available.');if(old.removed)throw safeError('Restore this milestone before editing.');checkRevision(old,expected);}
 const create=expected===null;
 return {create,record:{...fields,revision:create?1:old.revision+1,updatedBy:uid,updatedAt:stamp,...(create?{ideaKey:idea?.key||null,ideaGroup:idea?.group||null,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:uid,createdAt:stamp}:{})},profile:parentPatch(profile,stamp,fields.date)};
}
export function planMilestoneRemoved(profile,old,removed,name,expected,uid,stamp){
 if(!profile?.name||!old)throw safeError('This milestone is no longer available.');if(typeof removed!=='boolean')throw safeError('Choose Remove or Restore.');if(old.removed===removed)return null;checkRevision(old,expected);
 return {record:{removed,removedBy:removed?uid:null,removedName:removed?String(name).slice(0,40):null,removedAt:removed?stamp:null,revision:old.revision+1,updatedBy:uid,updatedAt:stamp},profile:parentPatch(profile,stamp)};
}
