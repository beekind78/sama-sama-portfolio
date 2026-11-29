// Shared shopping-list validation and ordering; no browser or Firebase dependency.
import {validDate} from './core.js';
export const RESTOCK_CATEGORIES = ['Kitchen','Dry goods','Baby','Baby kitchen','Household','Other'];
export const RESTOCK_SUGGESTIONS = [
  {title:'Diapers',category:'Baby',quantity:'1 pack'},
  {title:'Wipes',category:'Baby',quantity:'1 pack'},
  {title:'Formula milk',category:'Baby kitchen',quantity:'1 tin'},
  {title:'Rice',category:'Kitchen',quantity:'1 bag'},
  {title:'Eggs',category:'Kitchen',quantity:'1 tray'}
];
export function shopLinkInfo(value) {
  const text=String(value??'').trim();
  if(!text)return null;
  if(text.length>2048 || /[\s\u0000-\u001f\u007f]/.test(text) || !/^https?:\/\//i.test(text))throw new Error('Use a full http:// or https:// shop link, without spaces.');
  let url;try{url=new URL(text);}catch{throw new Error('Enter a valid shop link.');}
  if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password)throw new Error('Use a shop link without a username or password.');
  if(url.href.length>2048)throw new Error('Keep the shop link within 2,048 characters.');
  return {href:url.href,site:url.host};
}
export function validateRestock(input) {
  const title=String(input.title??'').trim(),quantity=String(input.quantity??'').trim();
  const note=String(input.note??'').trim(),category=String(input.category??'');
  if(!title||title.length>160)throw new Error('Give this item a name, up to 160 characters.');
  if(!quantity||quantity.length>60)throw new Error('Add a quantity, such as 2 packs, up to 60 characters.');
  if(!RESTOCK_CATEGORIES.includes(category))throw new Error('Choose a category from the list.');
  if(note.length>2000)throw new Error('Keep the note within 2,000 characters.');
  return {title,category,quantity,note,link:shopLinkInfo(input.link)?.href||''};
}
export function sortedRestock(items) {
  return [...items].sort((a,b)=>Number(!!a.bought)-Number(!!b.bought)||(a.bought&&b.bought?restockBoughtTime(b)-restockBoughtTime(a):0)||String(a.title).localeCompare(String(b.title))||String(a.id).localeCompare(String(b.id)));
}

export function restockBoughtTime(item) {
 const value=item.boughtAt;
 const time=typeof value==='number'?value:typeof value?.toMillis==='function'?value.toMillis():Number(value?.seconds)*1000;
 return Number.isFinite(time)?time:0;
}
const normalized=value=>String(value??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('en');
export function restockMatches(items,input,excludeId=null) {
 const title=normalized(input.title);
 return title?sortedRestock(items.filter(item=>!item.removed&&item.id!==excludeId&&item.category===input.category&&normalized(item.title)===title)):[];
}
export function restockMatch(item,query) {
 const q=normalized(query);
 return !q||[item.title,item.note,item.quantity,item.category].some(value=>normalized(value).includes(q));
}
export function restockGroups(items,tab,query='') {
 const list=sortedRestock(items.filter(item=>!item.removed&&!!item.bought===(tab==='bought')&&restockMatch(item,query)));
 const groups=RESTOCK_CATEGORIES.map(category=>({category,items:list.filter(item=>item.category===category)})).filter(group=>group.items.length);
 return tab==='bought'?groups.sort((a,b)=>restockBoughtTime(b.items[0])-restockBoughtTime(a.items[0])):groups;
}

// Missing placement is the legacy list; reading never migrates household records.
export function restockLocation(item) {
 if(item?.listKind==='shopee')return 'shopee';
 if(item?.listKind==='trip'&&typeof item.tripId==='string'&&item.tripId)return item.tripId;
 return 'existing';
}
export function validateRestockLocation(value) {
 if(value==='existing'||value==='shopee')return {listKind:value,tripId:null};
 if(typeof value==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(value))return {listKind:'trip',tripId:value};
 throw new Error('Choose an active shopping trip or Shopee.');
}
export const restockItemsFor=(items,location)=>items.filter(i=>!i.removed&&restockLocation(i)===location);
export function validateRestockTrip(input) {
 const title=String(input.title??'').trim(),date=String(input.date??''),place=String(input.place??'').trim();
 if(!title||title.length>100)throw new Error('Give this trip a name, up to 100 characters.');
 if(!validDate(date))throw new Error('Choose a shopping date.');
 if(place.length>160)throw new Error('Keep the place within 160 characters.');
 return {title,date,place};
}
export function restockTripMatch(t,q) {const term=normalized(q);return !term||[t.title,t.date,t.place].some(x=>normalized(x).includes(term));}
export const activeRestockTrips=trips=>trips.filter(t=>!t.removed&&!t.archived).sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));

export function preferredRestockTrip(trips,rememberedId) {
 const active=activeRestockTrips(trips);
 return active.find(trip=>trip.id===rememberedId) || active[0] || null;
}
