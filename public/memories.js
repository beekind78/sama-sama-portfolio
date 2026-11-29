// Shared memories keep immutable photo references; albums never own/delete bytes.
import {safeError,validDate,dayKey,millis} from './core.js';
import {photoReference} from './media-model.js';
export function validateAlbum(input){
 const name=String(input.name??'').trim();
 if(!name||name.length>80)throw safeError('Give this album a name, up to 80 characters.');
 if(Object.hasOwn(input,'showInBaby')&&typeof input.showInBaby!=='boolean')throw safeError('Choose whether to show this album in Baby.');
 // Omission preserves the flag when older clients rename an existing album.
 return {name,...(Object.hasOwn(input,'showInBaby')?{showInBaby:input.showInBaby}:{})};
}
export function babyAlbumCards(albums,memories,query=''){
 const terms=String(query).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return sortedAlbums(albums).filter(a=>a.showInBaby===true).map(album=>{
  const photos=sortedMemories(memories.filter(m=>m.albumId===album.id&&!m.removed));
  const text=[album.name,album.removed?'removed':'',...photos.map(m=>m.caption),...photos.map(m=>m.date)].join(' ').toLocaleLowerCase();
  return {album,count:photos.length,cover:photos[0]||null,matches:terms.every(t=>text.includes(t))};
 }).filter(row=>row.matches);
}
export function planAlbumBaby(old,showInBaby,expected){
 if(typeof showInBaby!=='boolean')throw safeError('Choose whether to show this album in Baby.');
 if(!old)throw safeError('This album is no longer available.');
 if(old.removed)throw safeError('Restore this album before adding it to Baby.');
 if((old.showInBaby===true)===showInBaby)return null;
 if(!Number.isInteger(expected)||old.revision!==expected)throw safeError('This album changed on another device. Your choice is still here. Close this form and choose its latest version.');
 return {showInBaby,revision:old.revision+1};
}
export function validateMemoryDetails(input,today=dayKey()){
 const caption=String(input.caption??'').trim(),date=String(input.date??''),albumId=input.albumId==null||input.albumId===''?null:input.albumId;
 if(caption.length>2000)throw safeError('Keep the caption within 2,000 characters.');
 if(!validDate(date)||date>today)throw safeError('Choose the day this happened, today or earlier.');
 if(albumId!==null&&(typeof albumId!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(albumId)))throw safeError('Choose a valid album.');
 return {caption,date,albumId};
}
export function validateMemory(input){
 const fields=validateMemoryDetails(input);let photo;
 try{photo=photoReference(input.photo);}catch(e){throw safeError(e.message);}
 if(!photo)throw safeError('Choose a photo for this memory.');
 return {...fields,photo};
}
export function checkMemoryAlbum(fields,old,album){
 if(!fields.albumId)return;
 if(!album)throw safeError('This album is no longer available. Choose another album or Without album.');
 // Caption/photo edits may retain an existing removed album. New assignments may not.
 if(album.removed&&old?.albumId!==fields.albumId)throw safeError('This album was removed. Your draft is still here. Choose another album or Without album.');
}
export function memoryMatch(memory,albums,query=''){
 const term=String(query).trim().toLocaleLowerCase();
 return !term||[memory.caption,memory.date,albums.find(a=>a.id===memory.albumId)?.name,memory.removed?'Removed':''].some(x=>String(x??'').toLocaleLowerCase().includes(term));
}
export function sortedMemories(items){return [...items].sort((a,b)=>String(b.date).localeCompare(String(a.date))||millis(b.createdAt)-millis(a.createdAt)||String(a.id).localeCompare(String(b.id)));}
export function sortedAlbums(items){return [...items].sort((a,b)=>Number(!!a.removed)-Number(!!b.removed)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));}
export function memoryGroups(items){
 const groups=new Map();for(const item of sortedMemories(items)){const key=item.date.slice(0,7);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}return [...groups];
}
