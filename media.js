import {MEDIA_LIMIT,MEDIA_PATH,MEDIA_TYPES,photoReference,imageInfo,validStoredImage} from './media-model.js';
const API=location.origin;
const fail=message=>Object.assign(new Error(message),{safe:true});
export function createMediaClient(session,transport){
 let epoch=0,imageEpoch=0;const controllers=new Set(),cache=new Map(),pending=new Map();let cacheBytes=0,observer;
 async function request(route,options={}){
  const gen=epoch,controller=new AbortController();controllers.add(controller);const timer=setTimeout(()=>controller.abort(),45000);
  try{
   for(let attempt=0;attempt<2;attempt++){
    const auth=await session(attempt===1);if(gen!==epoch)throw fail('Your sign-in changed. Open this page again.');
    const response=await transport(API+route,{...options,headers:{...options.headers,Authorization:'Bearer '+auth.token},signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    if(gen!==epoch)throw fail('Your sign-in changed. Open this page again.');
    if(response.status===401&&attempt===0)continue;
    if(!response.ok){let message;try{message=(await response.json()).error;}catch{}throw fail(typeof message==='string'?message:'The photo could not be loaded. Please try again.');}
    return response;
   }
  }catch(e){if(e.safe)throw e;throw fail(route.startsWith('/v1/reset/')?'The reset connection stopped. Reopen Reset data to check or resume progress.':'The photo connection stopped. Check your internet connection, then try again.');}
  finally{clearTimeout(timer);controllers.delete(controller);}
 }
 async function download(path){
  if(!MEDIA_PATH.test(path))throw fail('This photo reference is unavailable.');
  const gen=epoch,response=await request('/v1/media?path='+encodeURIComponent(path)),blob=await response.blob();
  if(gen!==epoch)throw fail('Your sign-in changed.');
  try{validStoredImage(await blob.arrayBuffer(),blob.type);}catch{throw fail('This photo could not be read.');}return blob;
 }
 async function getURL(path){
  if(cache.has(path)){const item=cache.get(path);cache.delete(path);cache.set(path,item);return item.url;}
  if(pending.has(path))return pending.get(path);const gen=epoch,imageGen=imageEpoch;
  const promise=(async()=>{
   const blob=await download(path);if(gen!==epoch||imageGen!==imageEpoch)throw fail('This photo view changed. Open it again.');
   while(cache.size&&(cache.size>=60||cacheBytes+blob.size>32*1024*1024)){const [key,item]=cache.entries().next().value;URL.revokeObjectURL(item.url);cacheBytes-=item.size;cache.delete(key);}
   const url=URL.createObjectURL(blob);cache.set(path,{url,size:blob.size});cacheBytes+=blob.size;return url;
  })().finally(()=>{if(gen===epoch&&imageGen===imageEpoch)pending.delete(path);});pending.set(path,promise);return promise;
 }
 async function upload(blob){
  const gen=epoch,auth=await session(false),bytes=await blob.arrayBuffer();let info;
  try{info=validStoredImage(bytes,blob.type);}catch(e){throw fail(e.message);}
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
  const path=`media/${auth.uid}/${hash}-${nonce}.${MEDIA_TYPES[blob.type]}`;if(gen!==epoch)throw fail('Your sign-in changed.');
  const response=await request('/v1/media?path='+encodeURIComponent(path),{method:'PUT',headers:{'Content-Type':blob.type},body:blob});
  const result=photoReference(await response.json());if(!result||result.path!==path||result.size!==blob.size||result.width!==info.width||result.height!==info.height)throw fail('The uploaded photo could not be confirmed.');return result;
 }
 function hydrate(root){
  observer?.disconnect();const gen=epoch,imageGen=imageEpoch;
  const load=async img=>{const path=img.dataset.photo;if(!MEDIA_PATH.test(path)||img.dataset.loading==='yes')return;img.dataset.loading='yes';
   try{const url=await getURL(path);if(gen!==epoch||imageGen!==imageEpoch||!img.isConnected)return;img.src=url;img.hidden=false;img.parentElement?.classList.add('photo-loaded');img.parentElement?.querySelector('[data-photo-error]')?.remove();}
   catch{if(gen!==epoch||imageGen!==imageEpoch||!img.isConnected)return;img.hidden=true;img.parentElement?.classList.remove('photo-loaded');if(!img.parentElement.querySelector('[data-photo-error]')){const label=document.createElement('span');label.dataset.photoError='';label.className='photo-unavailable';label.textContent='Photo unavailable';img.parentElement.append(label);}}
   finally{delete img.dataset.loading;}
  };
  const images=[...root.querySelectorAll('img[data-photo]')];
  if(typeof IntersectionObserver==='undefined'){images.forEach(load);return;}
  // Hidden <img> elements have no intersection box. Observe their visible card/avatar host.
  const targets=new Map();for(const img of images){const target=img.parentElement?.parentElement||root;const list=targets.get(target)||[];list.push(img);targets.set(target,list);}
  observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)(targets.get(e.target)||[]).forEach(load);}),{rootMargin:'200px'});targets.forEach((_images,target)=>observer.observe(target));
 }
 async function inventory(){
  const all=[];async function list(prefix){const rows=[];for(let offset=0;offset<=10000;offset+=100){const r=await request('/v1/list?prefix='+encodeURIComponent(prefix)+'&offset='+offset),body=await r.json();if(!Array.isArray(body.items))throw fail('The photo list could not be read.');rows.push(...body.items);if(!body.more)return rows;}throw fail('There are too many photos for this backup. Please contact us before continuing.');}
  for(const folder of await list('media')){if(!folder.folder||!/^[-\w]{1,128}$/.test(folder.name))throw fail('Unexpected file in photo storage. Backup stopped.');
   for(const item of await list('media/'+folder.name)){const path='media/'+folder.name+'/'+item.name;if(item.folder||!MEDIA_PATH.test(path)||!Number.isInteger(item.size)||item.size<1||item.size>MEDIA_LIMIT)throw fail('A stored photo has unexpected details. Backup stopped.');all.push({path,size:item.size,type:item.type});}
  }return all.sort((a,b)=>a.path.localeCompare(b.path));
 }
 function clearImages(){imageEpoch++;observer?.disconnect();for(const item of cache.values())URL.revokeObjectURL(item.url);cache.clear();cacheBytes=0;pending.clear();}
 return {download,upload,getURL,hydrate,inventory,clearImages,reset:async(action,input)=>{if(!['preview','start','step'].includes(action))throw fail('Invalid reset action.');const r=await request('/v1/reset/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});return r.json();},deleteRecipe:async(id,revision)=>{const r=await request('/v1/delete-recipe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,revision})});const result=await r.json();return result;},status:async()=>{await request('/v1/status');},clear(){epoch++;controllers.forEach(c=>c.abort());controllers.clear();observer?.disconnect();for(const c of cache.values())URL.revokeObjectURL(c.url);cache.clear();cacheBytes=0;pending.clear();}};
}
export async function preparePhoto(file,kind='recipe'){
 if(!file||file.size<1||file.size>25*1024*1024)throw fail('Choose a photo smaller than 25 MB.');
 const bytes=await file.arrayBuffer();let info;try{info=imageInfo(bytes);}catch{
  const b=new Uint8Array(bytes);const brand=String.fromCharCode(...b.slice(4,24));if(!brand.includes('ftyp')||!/(heic|heix|hevc|mif1|heif)/.test(brand))throw fail('Choose a JPEG, PNG, WebP or iPhone HEIC photo.');
 }
 if(info&&(info.width*info.height>50000000||info.width>20000||info.height>20000))throw fail('This photo has too many pixels. Choose a smaller copy.');
 let bitmap,url;try{
  if(typeof createImageBitmap==='function')try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}
  if(!bitmap){url=URL.createObjectURL(file);bitmap=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url;});}
  const w=bitmap.width||bitmap.naturalWidth,h=bitmap.height||bitmap.naturalHeight;if(!w||!h||w*h>50000000)throw fail('Choose a smaller photo.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw fail('Photo processing is unavailable on this device.');
  const scale=Math.min(1,(kind==='profile'?512:1600)/Math.max(w,h));canvas.width=kind==='profile'?Math.min(512,w,h):Math.max(1,Math.round(w*scale));canvas.height=kind==='profile'?canvas.width:Math.max(1,Math.round(h*scale));
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  if(kind==='profile'){const side=Math.min(w,h);ctx.drawImage(bitmap,(w-side)/2,(h-side)/2,side,side,0,0,canvas.width,canvas.height);}else ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));canvas.width=canvas.height=1;
  if(!blob||blob.size>MEDIA_LIMIT)throw fail('The processed photo is too large. Choose a smaller copy.');return blob;
 }catch(e){if(e.safe)throw e;throw fail('This device could not open that photo. Try a JPEG copy or another photo.');}
 finally{bitmap?.close?.();if(url)URL.revokeObjectURL(url);}
}
export function mountPhotoEditor(host,current,kind,client,initialFile=null){
 let original;try{original=photoReference(current);}catch{original=null;}
 let choice=original,blob=null,preview=null,pending=null,invalid=null,serial=0,disposed=false;
 host.className='photo-editor '+kind;
 host.innerHTML='<div class="photo-preview"><img alt="Photo preview" hidden><span>No photo yet</span></div><label class="ols-field">Choose a photo<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" aria-label="Choose a photo"></label><input type="hidden" name="photoChoice"><div class="photo-actions"><button type="button" class="ols-text-btn" data-photo-reset>Keep saved photo</button><button type="button" class="ols-text-btn" data-photo-remove>Remove photo</button></div><p class="ols-note" role="status" aria-live="polite"></p>';
 const img=host.querySelector('img'),empty=host.querySelector('.photo-preview span'),input=host.querySelector('input[type=file]'),marker=host.querySelector('input[type=hidden]'),status=host.querySelector('[role=status]');
 function setPreview(url){img.hidden=!url;empty.hidden=!!url;if(url)img.src=url;else img.removeAttribute('src');}
 async function showSaved(){const s=serial;setPreview(null);if(choice)try{const url=await client.getURL(choice.path);if(!disposed&&s===serial)setPreview(url);}catch{if(!disposed&&s===serial)status.textContent='Saved photo is unavailable. You can try again or choose another.';}}
 function reset(remove=false){serial++;pending=null;invalid=null;blob=null;if(preview)URL.revokeObjectURL(preview);preview=null;choice=remove?null:original;marker.value=choice?.path||'';input.value='';status.textContent=kind==='chat'?'Choose a photo. Nothing is uploaded until Send.':remove?'Photo will be removed when you Save.':'Changes are saved only when you tap Save.';showSaved();}
 function select(file){if(!file||disposed)return;const s=++serial,previous=blob?'selected':choice?.path||'';invalid=null;marker.value='pending:'+s;status.textContent='Preparing photo…';
  pending=preparePhoto(file,kind).then(result=>{if(disposed||s!==serial)return;if(preview)URL.revokeObjectURL(preview);blob=result;choice=null;preview=URL.createObjectURL(result);setPreview(preview);marker.value='selected:'+s;status.textContent=(kind==='chat'?'Ready to send · ':'Ready to save · ')+Math.ceil(result.size/1024)+' KB';}).catch(e=>{if(!disposed&&s===serial){invalid=blob||choice?null:e;marker.value=previous;status.textContent=e.message+(blob||choice?' Your previous photo is kept.':'');}});
 }
 input.addEventListener('click',()=>{input.value='';});
 input.addEventListener('change',()=>select(input.files?.[0]));
 if(kind==='chat'){
  host.querySelector('[data-photo-reset]').hidden=true;host.querySelector('[data-photo-remove]').hidden=true;
  input.parentElement.firstChild.textContent='Change photo';input.className='sr-only';
  const change=document.createElement('button');change.type='button';change.className='ols-secondary';change.textContent='Change photo';change.onclick=()=>{input.value='';try{input.click();}catch{input.parentElement.hidden=false;input.classList.remove('sr-only');}};input.parentElement.hidden=true;host.querySelector('.photo-actions').prepend(change);
 }
 host.querySelector('[data-photo-remove]').addEventListener('click',()=>reset(true));host.querySelector('[data-photo-reset]').addEventListener('click',()=>reset());reset();
 if(initialFile)select(initialFile);
 return {async prepared(){await pending;if(disposed)throw fail('Open this form again.');if(invalid)throw invalid;if(!blob)throw fail('Choose a photo first.');return blob;},async value(){await pending;if(disposed)throw fail('Open this form again.');if(invalid)throw invalid;if(blob){status.textContent='Uploading your photo…';try{choice=await client.upload(blob);}catch(e){status.textContent='Photo not uploaded. Your selection is still here; try Save again.';throw e;}blob=null;status.textContent='Photo uploaded. Ready to save your changes.';}return choice;},dispose(){disposed=true;serial++;if(preview)URL.revokeObjectURL(preview);img.removeAttribute('src');},get dirty(){return !!blob||marker.value!==(original?.path||'');}};
}
