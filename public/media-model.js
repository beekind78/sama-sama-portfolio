// Shared validation. No account list, credentials, or remote URLs belong here.
export const MEDIA_LIMIT=5*1024*1024;
export const MEDIA_TYPES={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
export const MEDIA_PATH=/^media\/[A-Za-z0-9_-]{1,128}\/[a-f0-9]{64}(?:-[a-f0-9]{16})?\.(jpg|png|webp)$/;
export function photoReference(value){
 if(value==null)return null;
 if(typeof value!=='object'||Array.isArray(value)||!MEDIA_PATH.test(value.path)||!MEDIA_TYPES[value.type]||!value.path.endsWith('.'+MEDIA_TYPES[value.type])||!Number.isInteger(value.size)||value.size<1||value.size>MEDIA_LIMIT||!Number.isInteger(value.width)||!Number.isInteger(value.height)||value.width<1||value.height<1||value.width>1600||value.height>1600)throw new Error('Choose a valid photo again.');
 return {path:value.path,type:value.type,size:value.size,width:value.width,height:value.height};
}
export function samePhoto(a,b){return JSON.stringify(photoReference(a))===JSON.stringify(photoReference(b));}
export function imageInfo(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const text=(p,n)=>String.fromCharCode(...b.slice(p,p+n));let type,width,height;
 if(b.length>=33&&b[0]===137&&text(1,7)==='PNG\r\n\x1a\n'&&v.getUint32(8)===13&&text(12,4)==='IHDR'){
  type='image/png';width=v.getUint32(16);height=v.getUint32(20);
 }else if(b.length>=12&&b[0]===255&&b[1]===216){
  type='image/jpeg';let p=2;
  while(p+4<=b.length){if(b[p++]!==255)break;while(b[p]===255)p++;const marker=b[p++];if(marker===217||marker===218)break;
   if(marker===1||(marker>=208&&marker<=215))continue;
   if(p+2>b.length)break;const length=v.getUint16(p);if(length<2||p+length>b.length)break;
   if([192,193,194].includes(marker)&&length>=8){height=v.getUint16(p+3);width=v.getUint16(p+5);break;}p+=length;
  }
 }else if(b.length>=30&&text(0,4)==='RIFF'&&text(8,4)==='WEBP'){
  type='image/webp';const kind=text(12,4);
  if(kind==='VP8X'){width=1+b[24]+(b[25]<<8)+(b[26]<<16);height=1+b[27]+(b[28]<<8)+(b[29]<<16);}
  else if(kind==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42){width=v.getUint16(26,true)&16383;height=v.getUint16(28,true)&16383;}
  else if(kind==='VP8L'&&b[20]===47){const n=v.getUint32(21,true);width=1+(n&16383);height=1+((n>>>14)&16383);}
 }
 if(!type||!width||!height)throw new Error('This photo could not be read. Try a JPEG, PNG or WebP image.');
 return {type,width,height};
}
export function validStoredImage(bytes,type){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),info=imageInfo(b);
 if(b.length>MEDIA_LIMIT||info.type!==type||info.width>1600||info.height>1600)throw new Error('The photo is too large or has the wrong format.');
 if(type==='image/jpeg'&&(b.at(-2)!==255||b.at(-1)!==217))throw new Error('Incomplete JPEG.');
 if(type==='image/png'&&(b.length<45||String.fromCharCode(...b.slice(-8,-4))!=='IEND'))throw new Error('Incomplete PNG.');
 if(type==='image/webp'&&new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(4,true)+8!==b.length)throw new Error('Incomplete WebP.');
 return info;
}
