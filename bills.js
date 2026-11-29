// A schedule defines unrecorded months; a month record preserves edits/payments.
import {validDate, moneyToSen, safeError, dayKey} from './core.js';
import {monthInfo, shiftMonth} from './calendar.js';
export const validMonth=value=>/^\d{4}-\d{2}$/.test(value)&&validDate(value+'-01');
export function billRecordId(id,month){if(!validMonth(month))throw safeError('Choose a valid billing month.');return `${id}__${month}`;}
export function validateBill(input){
 const title=String(input.title??'').trim(),note=String(input.note??'').trim(),dueDate=String(input.dueDate??'');
 const kind=input.kind??'regular';
 const defaultRepeat=kind==='loan'?'monthly':'none';
 const repeat=kind==='statement'?'none':String(input.repeat??defaultRepeat);
 if(!title||title.length>160)throw safeError('Give this bill a name, up to 160 characters.');
 if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');
 if(!validDate(dueDate))throw safeError('Choose a valid due date between 1900 and 2100.');
 if(!['regular','statement','loan'].includes(kind))throw safeError('Choose a bill type.');
 if(!['none','monthly'].includes(repeat))throw safeError('Choose once or every month.');
 let amountSen;try{amountSen=moneyToSen(input.amount);}catch(e){throw safeError(e.message);}
 if(amountSen===null)throw safeError('Enter the bill amount in RM.');
 return {title,note,dueDate,repeat,amountSen,anchorDay:Number(dueDate.slice(-2)),...(kind!=='regular'?{kind}:{})};
}
export function billSchedule(fields,month){const {title,note,amountSen,repeat,anchorDay,kind}=fields;return {fromMonth:month,title,note,amountSen,repeat,anchorDay,...(kind?{kind}:{})};}
export function billForMonth(plan,month,record=null){
 if(!plan||!validMonth(month)||month<plan.startMonth)return null;
 if(record&&record.billId===plan.id&&record.month===month)return {...record,id:plan.id,planRevision:plan.revision,recordRevision:record.revision};
 const schedule=plan.schedules?.filter(s=>s.fromMonth<=month).sort((a,b)=>a.fromMonth.localeCompare(b.fromMonth)).at(-1);
 if(!schedule||(schedule.repeat==='none'&&schedule.fromMonth!==month))return null;
 const day=Math.min(schedule.anchorDay,monthInfo(month+'-01').days),dueDate=`${month}-${String(day).padStart(2,'0')}`;
 return {...schedule,id:plan.id,billId:plan.id,month,dueDate,paid:false,paidBy:null,paidName:null,paidAt:null,planRevision:plan.revision,recordRevision:0};
}
export function billsForMonth(plans,records,month){
 const byId=new Map(records.filter(r=>r.month===month).map(r=>[r.billId,r]));
 return plans.map(p=>billForMonth(p,month,byId.get(p.id))).filter(Boolean).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}
export function billTotals(items){
 const total=items.reduce((sum,b)=>sum+b.amountSen,0),paid=items.filter(b=>b.paid).reduce((sum,b)=>sum+b.amountSen,0);
 return {total,paid,remaining:total-paid,paidCount:items.filter(b=>b.paid).length,count:items.length,percent:total?Math.round(paid/total*100):0};
}
export function billSnapshot(item){const {billId,month,title,note,amountSen,dueDate,repeat,anchorDay,kind}=item;return {billId,month,title,note,amountSen,dueDate,repeat,anchorDay,...(kind?{kind}:{})};}
export function assertBillVersion(item,expected){
 if(!item)throw safeError('This bill is not available in that month. Open its latest record.');
 if(!Number.isInteger(expected?.planRevision)||!Number.isInteger(expected?.recordRevision)||item.planRevision!==expected.planRevision||item.recordRevision!==expected.recordRevision)throw safeError('This bill changed on another device. Your draft is still here to copy. Open the latest record before trying again.');
}
export function editedBill(plan,current,input,scope){
 if(current.paid)throw safeError('Mark this month unpaid before editing its amount or details.');
 const fields=validateBill({...input,kind:current.kind??'regular',repeat:input.repeat??current.repeat});
 if(fields.dueDate.slice(0,7)!==current.month)throw safeError('Keep the due date in this billing month. Use the month picker to open another month.');
 if(!['month','future'].includes(scope))throw safeError('Choose which months to change.');
 if(scope==='month'&&fields.repeat!==current.repeat)throw safeError('To change the repeat, choose This month and future months.');
 // An unchanged clamped date (e.g. 28 February) keeps a 31st-day anchor.
 if(fields.dueDate===current.dueDate&&fields.repeat===current.repeat)fields.anchorDay=current.anchorDay;
 let schedules=null;
 if(scope==='future'){
  schedules=[...plan.schedules.filter(s=>s.fromMonth<current.month),billSchedule(fields,current.month)];
  if(new TextEncoder().encode(JSON.stringify(schedules)).length>650000)throw safeError('This bill has a long change history. Start a new bill for future months.');
 }
 return {fields,schedules};
}
export function searchBills(plans,records,query,today=dayKey()){
 // One useful result per matching month, without rendering years of repeats.
 const candidates=new Map(),month=today.slice(0,7),term=query.toLocaleLowerCase();
 const dateMatch=term.match(/\b(\d{4}-\d{2})(?:-\d{2})?\b/),requested=dateMatch&&validMonth(dateMatch[1])?dateMatch[1]:null;
 for(const plan of plans){
  const months=new Set([month,plan.startMonth,...plan.schedules.map(s=>s.fromMonth),...records.filter(r=>r.billId===plan.id).map(r=>r.month)]);
  if(requested)months.add(requested);
  // Include next month for a plan first becoming relevant shortly after today.
  months.add(shiftMonth(month+'-01',1).slice(0,7));
  for(const m of months){
   const item=billForMonth(plan,m,records.find(r=>r.billId===plan.id&&r.month===m));
   if(item&&`${item.title} ${item.note} ${item.dueDate} ${(item.amountSen/100).toFixed(2)}`.toLocaleLowerCase().includes(term))candidates.set(billRecordId(plan.id,m),item);
  }
 }
 return [...candidates.values()].sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.title.localeCompare(b.title));
}
