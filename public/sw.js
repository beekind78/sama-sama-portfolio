// Cache the public sample app shell. Sample records stay in browser storage.
const VERSION='1.37.9';
const scope=new URL(self.registration.scope);
const cachePrefix=scope.pathname==='/'?'sama-sama-demo-shell-v':`sama-sama-demo-shell-${scope.pathname}:v`;
const CACHE=cachePrefix+VERSION;
const FILES=[
  './','index.html','design.css','styles.css','chat.js','chat-view.js','app.js','core.js',
  'restock.js','restock-backend.js','restock-batch.js','shopee-purchase.js','cleanup-backend.js','reset-model.js','reset-transaction.js','reset-view.js',
  'calendar.js','bills.js','expenses.js','finance.js','wishlist.js','savings.js','notes.js','note-links.js',
  'recipes.js','memories.js','baby.js','baby-log.css','baby-timer.js','groceries.js','savings-assets.js','statement-import.css','statement-import.js','growth.js','vaccines.js','milestones.js','baby-documents.js',
  'navigation.js','swipe.js','viewport.js','sheets.js','media-model.js','media.js','photo-viewer.js','backup.js',
  'updates.js','icons.js','planner.js','carousel.js','THIRD-PARTY-LICENSES.txt','demo-backend.js','demo-data.js',
  'manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-180.png','icons/favicon-32.png',
  'icons/butterfly.png','icons/icon-maskable-512.png','fonts/Fraunces-SemiBold-72pt-latin.woff2','fonts/OFL.txt',
  'ocr/eng.traineddata.gz','ocr/tesseract-core-lstm.wasm.js','ocr/tesseract-core-relaxedsimd-lstm.wasm.js','ocr/tesseract-core-simd-lstm.wasm.js',
  'ocr/tesseract.esm.min.js','ocr/worker.min.js','ocr/TESSERACT-BROWSER-NOTICES.txt','ocr/TESSERACT-CORE-LICENSE.txt',
  'ocr/TESSERACT-JS-LICENSE.md','ocr/TESSERACT-WORKER-NOTICES.txt','ocr/THIRD-PARTY-NOTICES.txt',
];
const shellURLs=new Set(FILES.map(file=>new URL(file,scope).href));
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...shellURLs])));});
self.addEventListener('message',event=>{
  if(event.data?.type==='OLS_GET_VERSION')event.ports[0]?.postMessage({version:VERSION});
  if(event.data?.type==='OLS_ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(cachePrefix)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  url.hash='';
  if(event.request.method!=='GET'||!shellURLs.has(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{const response=await fetch(event.request);if(response.ok)await cache.put(event.request,response.clone());return response;}
    catch{return await cache.match(event.request)||Response.error();}
  })());
});
