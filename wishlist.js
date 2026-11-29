// Shared wishes: strict fields and safe links, independent of the UI and Firebase.
import {safeError} from './core.js';
import {shopLinkInfo} from './restock.js';
export const WISH_CATEGORIES=['Travel','Food','Shopping','Plans'];
export function wishLinkInfo(value){
  try{return shopLinkInfo(value);}catch(error){throw safeError(error.message.replaceAll('shop link','link'));}
}
export function validateWish(input){
  const title=String(input.title??'').trim(),category=String(input.category??''),note=String(input.note??'').trim();
  if(!title||title.length>160)throw safeError('Give this wish a name, up to 160 characters.');
  if(!WISH_CATEGORIES.includes(category))throw safeError('Choose a category from the list.');
  if(note.length>2000)throw safeError('Keep the note within 2,000 characters.');
  return {title,category,note,link:wishLinkInfo(input.link)?.href||''};
}
export function sortedWishes(items){
  return [...items].sort((a,b)=>Number(!!a.removed)-Number(!!b.removed)||Number(!!a.done)-Number(!!b.done)||String(a.title).localeCompare(String(b.title))||String(a.id).localeCompare(String(b.id)));
}
