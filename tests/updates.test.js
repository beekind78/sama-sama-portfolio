import test from 'node:test';
import assert from 'node:assert/strict';
import {createUpdater} from '../public/updates.js';
function fixture({initial=false,waiting=true,version='1.31.1'}={}){
 const handlers={},regHandlers={},workerHandlers={},messages=[],notices=[];
 let blocked=false,reloads=0;
 const worker={version,state:'installed',postMessage:m=>messages.push(m),addEventListener:(k,fn)=>workerHandlers[k]=fn};
 const initialWorker=initial?null:{version:'1.31.0'};
 const registration={waiting:waiting?worker:null,active:initialWorker,installing:null,update:async()=>{},addEventListener:(k,fn)=>regHandlers[k]=fn};
 const sw={controller:initialWorker,register:async()=>registration,addEventListener:(k,fn)=>handlers[k]=fn,removeEventListener:()=>{}};
 const updater=createUpdater({serviceWorker:sw,appVersion:'1.31.0',canReload:()=>!blocked,onChange:s=>notices.push(s),reload:()=>reloads++,readVersion:async candidate=>candidate.version,setTimer:()=>1,clearTimer:()=>{}});
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 const start=async()=>{await updater.start();await flush();};
 const control=async(next=worker)=>{sw.controller=next;registration.active=next;registration.waiting=null;await handlers.controllerchange();await flush();};
 return {updater,registration,worker,start,control,flush,regHandlers,workerHandlers,messages,notices,block:v=>blocked=v,reloads:()=>reloads};
}
test('pending update is shown and cannot activate while a form or save is active',async()=>{
 const f=fixture();await f.start();assert.equal(f.notices.at(-1).available,true);
 f.block(true);assert.equal(f.updater.apply(),false);assert.equal(f.messages.length,0);assert.equal(f.notices.at(-1).blocked,true);
 f.block(false);assert.equal(f.updater.apply(),true);assert.deepEqual(f.messages,[{type:'OLS_ACTIVATE_UPDATE'}]);
 await f.control();assert.equal(f.reloads(),1);
});
test('a new draft opened during activation prevents the requested reload',async()=>{
 const f=fixture();await f.start();f.updater.apply();f.block(true);await f.control();
 assert.equal(f.reloads(),0);assert.equal(f.notices.at(-1).available,true);
 f.block(false);f.updater.refresh();f.updater.apply();assert.equal(f.reloads(),1);
});
test('another tab activating an update never forces this tab to reload',async()=>{
 const f=fixture({waiting:false});await f.start();f.block(true);await f.control();
 assert.equal(f.reloads(),0);assert.equal(f.notices.at(-1).available,true);
 f.block(false);f.updater.apply();assert.equal(f.reloads(),1);
});
test('the first worker waiting or taking control never shows an update',async()=>{
 const f=fixture({initial:true});await f.start();
 assert.equal(f.updater.apply(),false);assert.equal(f.messages.length,0);
 await f.control();await f.control();
 assert.equal(f.reloads(),0);assert.ok(f.notices.every(notice=>!notice.available));
});
test('an update installed after page load becomes available',async()=>{
 const f=fixture({waiting:false});await f.start();f.registration.installing=f.worker;f.regHandlers.updatefound();f.registration.waiting=f.worker;f.workerHandlers.statechange();await f.flush();
 assert.equal(f.notices.at(-1).available,true);
});
test('a waiting worker for the release already running stays quiet when activated',async()=>{
 const f=fixture({version:'1.31.0'});await f.start();assert.equal(f.updater.apply(),false);
 await f.control();assert.equal(f.reloads(),0);assert.ok(f.notices.every(notice=>!notice.available));
});
test('a genuine waiting update from a worker without version replies remains available',async()=>{
 const f=fixture({version:null});await f.start();
 assert.equal(f.notices.at(-1).available,true);assert.equal(f.updater.apply(),true);
 await f.control();assert.equal(f.reloads(),1);
});
