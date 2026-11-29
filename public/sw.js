// Cache the public sample app shell. Sample records stay in browser storage.
const CACHE='sama-sama-demo-shell-v1.31.0';
const FILES=['/','/index.html','/design.css','/styles.css','/chat.js','/chat-view.js','/app.js','/core.js','/restock.js','/restock-backend.js','/cleanup-backend.js','/reset-model.js','/reset-transaction.js','/reset-view.js','/calendar.js','/bills.js','/expenses.js','/finance.js','/wishlist.js','/savings.js','/notes.js','/note-links.js','/recipes.js','/memories.js','/baby.js','/growth.js','/vaccines.js','/milestones.js','/baby-documents.js','/navigation.js','/swipe.js','/viewport.js','/sheets.js','/media-model.js','/media.js','/photo-viewer.js','/backup.js','/updates.js','/icons.js','/planner.js','/carousel.js','/THIRD-PARTY-LICENSES.txt','/demo-backend.js','/demo-data.js','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png','/icons/icon-180.png','/icons/favicon-32.png','/icons/butterfly.png','/icons/icon-maskable-512.png','/fonts/Fraunces-SemiBold-72pt-latin.woff2','/fonts/OFL.txt'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)));});
self.addEventListener('message',event=>{
  if(event.data?.type==='OLS_GET_VERSION')event.ports[0]?.postMessage({version:CACHE.slice('sama-sama-demo-shell-v'.length)});
  if(event.data?.type==='OLS_ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sama-sama-demo-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||url.search||!FILES.includes(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{const response=await fetch(event.request);if(response.ok)await cache.put(event.request,response.clone());return response;}
    catch{return await cache.match(event.request)||Response.error();}
  })());
});
