// Manual savings records. Money is integer sen; totals are derived from entries.
import {moneyToSen, validDate, dayKey, safeError, millis} from './core.js';
function amount(value,label){
  let sen;try{sen=moneyToSen(value);}catch{throw safeError(`Enter ${label} from RM0.01 to RM9,999,999.99, with up to two decimal places.`);}
  if(sen===null)throw safeError(`Enter ${label} in RM.`);
  return sen;
}
function noteText(value){const note=String(value??'').trim();if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');return note;}
export function validateSavingsGoal(input){
  const title=String(input.title??'').trim(),note=noteText(input.note),targetDate=String(input.targetDate??'');
  if(!title||title.length>160)throw safeError('Give this goal a name, up to 160 characters.');
  if(targetDate&&!validDate(targetDate))throw safeError('Choose a valid target date, or leave it empty.');
  return {title,note,targetDate,targetSen:amount(input.targetAmount,'a target amount')};
}
export function validateSavingsEntry(input,today=dayKey()){
  const date=String(input.date??''),savedBy=String(input.savedBy??''),note=noteText(input.note);
  if(!validDate(date)||date>today)throw safeError('Choose the day you saved, today or earlier, from 1900 onward.');
  if(!savedBy||savedBy.length>128||savedBy.includes('/')||/[\u0000-\u001f\u007f]/.test(savedBy)||['.','..'].includes(savedBy))throw safeError('Choose who saved this amount.');
  return {amountSen:amount(input.amount,'an amount'),date,savedBy,note};
}
export function savingsTotal(goal,entries){
  const active=entries.filter(e=>e.goalId===goal.id&&!e.removed),saved=active.reduce((sum,e)=>sum+e.amountSen,0);
  const reached=saved>=goal.targetSen;
  return {saved,count:active.length,remaining:Math.max(0,goal.targetSen-saved),extra:Math.max(0,saved-goal.targetSen),reached,percent:Math.min(100,Math.floor(saved/goal.targetSen*100))};
}
export function sortedSavingsGoals(goals){return [...goals].sort((a,b)=>(a.targetDate||'9999').localeCompare(b.targetDate||'9999')||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));}
export function savingsEntriesFor(entries,goalId){return entries.filter(e=>e.goalId===goalId).sort((a,b)=>b.date.localeCompare(a.date)||millis(b.createdAt)-millis(a.createdAt)||a.id.localeCompare(b.id));}
