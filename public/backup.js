// ZIP (stored entries) keeps already-compressed photos intact. No third-party service.
import {MEDIA_PATH} from './media-model.js';
const encoder=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function zipArchive(entries){
 const local=[],central=[];let offset=0,centralSize=0;
 for(const {name,bytes} of entries){if(!/^[A-Za-z0-9_./-]+$/.test(name)||name.includes('..')||name.startsWith('/'))throw new Error('Invalid backup file name.');
  const n=encoder.encode(name),data=bytes instanceof Uint8Array?bytes:encoder.encode(bytes),crc=crc32(data),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);h.set(n,30);local.push(h,data);
  const ch=new Uint8Array(46+n.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,33,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);ch.set(n,46);central.push(ch);centralSize+=ch.length;offset+=h.length+data.length;
 }
 const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,entries.length,true);ev.setUint16(10,entries.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);return new Blob([...local,...central,end],{type:'application/zip'});
}
export function backupParts(inventory,limit=40*1024*1024){
 const seen=new Set(),parts=[[]];let size=0;
 for(const item of inventory){if(!MEDIA_PATH.test(item.path)||seen.has(item.path)||!Number.isInteger(item.size)||item.size<1||item.size>5*1024*1024)throw new Error('The photo inventory is incomplete.');seen.add(item.path);if(size+item.size>limit&&parts.at(-1).length){parts.push([]);size=0;}parts.at(-1).push(item);size+=item.size;}
 return parts;
}
export function requiredPhotos(data){return [...new Set([...(data.profiles||[]),...(data.recipes||[]),...(data.memories||[]),...(data.chatMessages||[])].filter(x=>x.photo).map(x=>{if(!MEDIA_PATH.test(x.photo.path))throw new Error('A saved photo reference is invalid.');return x.photo.path;}))];}
export async function buildBackupPart(data,inventory,partIndex,client,onProgress=()=>{}){
 const parts=backupParts(inventory),part=parts[partIndex];if(!part)throw new Error('Invalid backup part.');
 for(const path of requiredPhotos(data))if(!inventory.some(i=>i.path===path))throw new Error('A saved photo is missing. Backup stopped; please try again.');
 const manifest={format:1,exportedAt:data.exportedAt,part:partIndex+1,totalParts:parts.length,files:inventory,partFiles:part.map(i=>i.path)};
 const entries=[{name:'data.json',bytes:JSON.stringify(data,null,2)},{name:'media-manifest.json',bytes:JSON.stringify(manifest,null,2)},{name:'README.txt',bytes:'sama-sama private backup\nKeep every numbered ZIP part. Each part contains the same data snapshot and inventory.\nMedia includes current and retained older uploads. Match records using photo.path.\nNo automatic import/restore is implemented yet. Store these files privately.\n'}];
 for(let i=0;i<part.length;i++){onProgress(i+1,part.length);const item=part[i],blob=await client.download(item.path);if(blob.size!==item.size)throw new Error('A photo changed during backup. Please start again.');const bytes=new Uint8Array(await blob.arrayBuffer());const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');if(item.path.split('/').at(-1).split(/[-.]/)[0]!==digest)throw new Error('A photo failed the backup integrity check.');entries.push({name:item.path,bytes});}
 return zipArchive(entries);
}
