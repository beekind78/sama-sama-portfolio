// Cash-flow entries use integer sen and the day money was spent or received.
import {validDate, moneyToSen, dayKey, safeError} from './core.js';
export const EXPENSE_CATEGORIES=['Food','Household','Baby','Bills','Transport','Other'];
export const EXPENSE_COLORS=['#2f7de1','#10a38c','#a78bda','#db9e43','#4fadb9','#899ab3'];
const validProfileId=id=>id&&id.length<=128&&!id.includes('/')&&!/[\u0000-\u001f\u007f]/.test(id)&&!['.','..'].includes(id);
export function validateExpense(input,today=dayKey()){
 const title=String(input.title??'').trim(),note=String(input.note??'').trim(),date=String(input.date??''),category=String(input.category??''),paidBy=String(input.paidBy??'');
 if(!title||title.length>160)throw safeError('Give this expense a name, up to 160 characters.');
 if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');
 if(!validDate(date)||date>today)throw safeError('Choose the day you spent it, today or earlier, from 1900 onward.');
 if(!EXPENSE_CATEGORIES.includes(category))throw safeError('Choose a category from the list.');
 if(!validProfileId(paidBy))throw safeError('Choose who paid.');
 let amountSen;try{amountSen=moneyToSen(input.amount);}catch{throw safeError('Enter an amount from RM0.01 to RM9,999,999.99, with up to two decimal places.');}
 if(amountSen===null)throw safeError('Enter the expense amount in RM.');
 return {title,note,date,category,paidBy,amountSen};
}
function sortedMoneyEntries(items){
 return [...items].sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}
export function moneyEntriesForMonth(items,month){
 if(!validDate(month+'-01'))return [];
 return sortedMoneyEntries(items.filter(e=>e.date.slice(0,7)===month));
}
export {sortedMoneyEntries as sortedExpenses,moneyEntriesForMonth as expensesForMonth};
export function expenseSummary(items){
 const active=items.filter(e=>!e.removed),total=active.reduce((sum,e)=>sum+e.amountSen,0);
 const categories=EXPENSE_CATEGORIES.map((category,i)=>({category,color:EXPENSE_COLORS[i],amount:active.filter(e=>e.category===category).reduce((sum,e)=>sum+e.amountSen,0)}));
 return {total,count:active.length,categories};
}

export function validateIncome(input,today=dayKey()){
 const title=String(input.title??'').trim(),note=String(input.note??'').trim();
 const date=String(input.date??''),receivedBy=String(input.receivedBy??'');
 if(!title||title.length>160)throw safeError('Give this income a source, up to 160 characters.');
 if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');
 if(!validDate(date)||date>today)throw safeError('Choose the day it was received, today or earlier, from 1900 onward.');
 if(!validProfileId(receivedBy))throw safeError('Choose who received it.');
 let amountSen;
 try{amountSen=moneyToSen(input.amount);}catch{throw safeError('Enter an amount from RM0.01 to RM9,999,999.99, with up to two decimal places.');}
 if(amountSen===null)throw safeError('Enter the income amount in RM.');
 return {title,note,date,receivedBy,amountSen};
}

export function cashFlowForMonth(income,expenses,month){
 if(!validDate(month+'-01'))return {inflow:0,outflow:0,net:0};
 const total=records=>records.reduce((sum,entry)=>
  !entry.removed&&entry.date.slice(0,7)===month?sum+entry.amountSen:sum,0);
 const inflow=total(income),outflow=total(expenses);
 return {inflow,outflow,net:inflow-outflow};
}
