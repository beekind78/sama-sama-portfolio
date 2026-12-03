import {safeError} from './core.js';
import {shopLinkInfo} from './restock.js';

export function shopeeLink(value) {
 const message='Paste an HTTPS link from Shopee Malaysia.';
 let link;
 try {link=shopLinkInfo(value);} catch {throw safeError(message);}
 const host=link&&new URL(link.href).hostname;
 if(!host||!link.href.startsWith('https://')||
    !(host==='my.shp.ee'||host==='shopee.com.my'||host.endsWith('.shopee.com.my')))throw safeError(message);
 return link.href;
}

export const similarPurchaseExpenses=(expenses,fields)=>expenses.filter(expense=>
 !expense.removed&&expense.date===fields.date&&expense.amountSen===fields.amountSen);

export function canLinkPurchaseExpense(state,expense) {
 return !expense.removed&&!state.restock.some(item=>purchaseItemOwnsExpense(item,expense.id));
}

export function keepGeneratedPurchaseExpense(state,item,expense) {
 return !!(item.purchaseExpenseCreated&&expense&&!expense.removed&&
  (expense.revision!==item.purchaseExpenseRevision||
   state.billRecords.some(bill=>bill.paid&&bill.linkedExpenseId===expense.id)));
}

export const purchaseItemOwnsExpense=(item,id)=>item?.bought===true&&item.purchaseExpenseId===id;
