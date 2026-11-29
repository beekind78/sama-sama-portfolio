function readWorkerVersion(worker) {
  return new Promise(resolve=>{
    const channel=new MessageChannel();
    const finish=version=>{
      clearTimeout(timeout);
      channel.port1.close();
      resolve(version);
    };
    const timeout=setTimeout(()=>finish(null),1000);
    channel.port1.onmessage=event=>finish(typeof event.data?.version==='string'?event.data.version:null);
    try {worker.postMessage({type:'OLS_GET_VERSION'},[channel.port2]);}
    catch {finish(null);}
  });
}

// Public app-shell updates only. Never reload an open form or an active save.
export function createUpdater({serviceWorker, appVersion, canReload, onChange, reload, readVersion=readWorkerVersion, setTimer=setTimeout, clearTimer=clearTimeout}) {
  let registration=null, pendingReload=false, applying=false, requested=false, timer=null;
  let controller=serviceWorker?.controller??null, inspectedWaiting=null, waiting=null, disposed=false;
  const versions=new WeakMap();
  function versionOf(worker) {
    if (!versions.has(worker)) versions.set(worker,Promise.resolve().then(()=>readVersion(worker)).catch(()=>null));
    return versions.get(worker);
  }
  function refresh() {
    if (disposed) return;
    const candidate=registration?.waiting, active=registration?.active;
    // Initial installation passes through `waiting` without an earlier worker.
    const next=candidate && candidate!==active && (controller || active) ? candidate : null;
    if (next!==inspectedWaiting) {
      inspectedWaiting=next; waiting=null;
      if (next) versionOf(next).then(version=>{
        if (disposed || inspectedWaiting!==next || registration?.waiting!==next) return;
        // A network-first page can already run the same release as its waiting worker.
        waiting=version===appVersion?null:next;
        refresh();
      });
    }
    onChange({available:applying || pendingReload || !!waiting, blocked:!canReload(), applying});
  }
  async function controllerChanged() {
    const previous=controller, next=serviceWorker.controller;
    controller=next;
    if (!next || next===previous || !previous && !requested) {refresh();return;}
    clearTimer(timer);
    const approved=requested;
    requested=false;
    const version=await versionOf(next);
    if (disposed || next!==controller) return;
    applying=false;pendingReload=version!==appVersion;
    // Other tabs may activate the worker. They must not reload this tab's draft.
    if (pendingReload && approved && canReload()) {pendingReload=false;reload();return;}
    refresh();
  }
  function watchInstalling() {
    const worker=registration?.installing;
    worker?.addEventListener('statechange',()=>{if(worker.state==='installed')refresh();});
  }
  return {
    refresh,
    async start() {
      if (!serviceWorker) return;
      serviceWorker.addEventListener('controllerchange',controllerChanged);
      try {
        registration=await serviceWorker.register(new URL('./sw.js',import.meta.url).href,{updateViaCache:'none'});
        registration.addEventListener('updatefound',watchInstalling);
        watchInstalling(); refresh();
      } catch { /* Online app works even if installation is unavailable. */ }
    },
    async check() {try {await registration?.update(); refresh();} catch {}},
    apply() {
      if ((!pendingReload && (!waiting || registration?.waiting!==waiting)) || applying || !canReload()) {refresh(); return false;}
      if (pendingReload) {pendingReload=false; reload(); return true;}
      applying=true; requested=true; refresh();
      timer=setTimer(()=>{applying=false; requested=false; refresh();},10000);
      waiting.postMessage({type:'OLS_ACTIVATE_UPDATE'});
      return true;
    },
    dispose() {disposed=true;clearTimer(timer);serviceWorker?.removeEventListener('controllerchange',controllerChanged);}
  };
}
