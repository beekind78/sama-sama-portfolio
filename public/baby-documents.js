// Shared text references only. No identity numbers, attachments or clinical decisions.
import {safeError,validDate,millis} from './core.js';
export const DOCUMENT_CATEGORIES=['Clinic','Care','Other'];
export const DOCUMENT_WARNING='Please leave out ID/passport numbers and bank details.';
const limits={title:160,clinic:160,phone:60,address:1000,note:5000};
export function validateDocument(input){
 const fields={};
 for(const [key,limit] of Object.entries(limits)){
  const value=input[key]??'';
  if(typeof value!=='string'||value.trim().length>limit)throw safeError(`Keep ${key==='note'?'details':key} within ${limit} characters.`);
  fields[key]=value.trim();
 }
 if(!fields.title)throw safeError('Give this document a title.');
 if(!DOCUMENT_CATEGORIES.includes(input.category))throw safeError('Choose Clinic, Care or Other.');
 const date=input.date==null||input.date===''?null:input.date;
 if(date!==null&&(typeof date!=='string'||!validDate(date)||date<'1900-01-01'||date>'2100-12-31'))throw safeError('Choose a valid reference date, or leave it blank.');
 return {...fields,category:input.category,date};
}
export function planDocumentSave(profile,old,input,revision,uid,stamp){
 if(!profile?.name)throw safeError('Add your baby’s profile first.');
 const fields=validateDocument(input);
 if(revision===null){
  if(old){
   if(old.createdBy===uid&&old.revision===1&&!old.removed&&Object.entries(fields).every(([key,value])=>old[key]===value))return null;
   throw safeError('This document was already saved and has changed. Open its latest record.');
  }
  return {create:true,record:{...fields,revision:1,removed:false,removedBy:null,removedName:null,removedAt:null,createdBy:uid,createdAt:stamp,updatedBy:uid,updatedAt:stamp}};
 }
 if(!old)throw safeError('This document is no longer available. Your draft is still here.');
 if(old.removed)throw safeError('Restore this document before editing. Your draft is still here.');
 if(!Number.isInteger(revision)||revision!==old.revision)throw safeError('This document changed on another device. Your draft is still here to copy. Open its latest record before trying again.');
 return {create:false,record:{...fields,revision:revision+1,updatedBy:uid,updatedAt:stamp}};
}
export function planDocumentRemoved(old,removed,name,revision,uid,stamp){
 if(!old)throw safeError('This document is no longer available.');
 if(typeof removed!=='boolean')throw safeError('Choose Remove or Restore.');
 if(old.removed===removed)return null;
 if(!Number.isInteger(revision)||revision!==old.revision)throw safeError('This document changed on another device. Open its latest record and try again.');
 return {removed,removedBy:removed?uid:null,removedName:removed?String(name).slice(0,40):null,removedAt:removed?stamp:null,revision:revision+1,updatedBy:uid,updatedAt:stamp};
}
export function documentCopyText(record){
 return [record.title,`Category: ${record.category}`,record.date&&`Reference date: ${record.date}`,record.clinic&&`Clinic / contact: ${record.clinic}`,record.phone&&`Phone: ${record.phone}`,record.address&&`Address: ${record.address}`,record.note&&`Details:\n${record.note}`].filter(Boolean).join('\n\n');
}
export function documentMatch(record,query){
 const text=[record.title,record.category,record.date,record.clinic,record.phone,record.address,record.note,record.removed?'removed':''].filter(Boolean).join(' ').toLocaleLowerCase();
 return text.includes(String(query).trim().toLocaleLowerCase());
}
export function sortedDocuments(records){return [...records].sort((a,b)=>millis(b.updatedAt)-millis(a.updatedAt)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));}
