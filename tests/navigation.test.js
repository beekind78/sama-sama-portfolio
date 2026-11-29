import test from 'node:test';
import assert from 'node:assert/strict';
import {createNavigation,featureTrail,formFingerprint,captureFocusReturn,restoreFocusReturn} from '../public/navigation.js';

test('sheet return excludes editable inputs so a closed popup cannot reopen the keyboard',()=>{for(const tagName of ['INPUT','TEXTAREA','DIV'])assert.equal(captureFocusReturn({tagName}),null);let focused=0;restoreFocusReturn(null,null,{focus(){focused++;}});assert.equal(focused,1);});
test('sheet return resolves the original message after a live update replaces its button',()=>{let focused='',options;const old={tagName:'BUTTON',dataset:{chatMessage:'m1',revision:'1'},isConnected:false};const replacement={tagName:'BUTTON',dataset:{chatMessage:'m1',revision:'2'},closest:()=>null,focus(o){focused='message';options=o;}};restoreFocusReturn(captureFocusReturn(old),{querySelectorAll:()=>[replacement]},{focus(){focused='fallback';}});assert.equal(focused,'message');assert.deepEqual(options,{preventScroll:true});});
test('hidden or disabled sheet origin falls back safely instead of restoring stale focus',()=>{let count=0;const old={tagName:'BUTTON',isConnected:true,disabled:true,dataset:{}};restoreFocusReturn(captureFocusReturn(old),{querySelectorAll:()=>[]},{focus(){count++;}});assert.equal(count,1);});

function fixture(hierarchy,initial={page:'Home',query:'',scroll:0}){
 const stack=[{state:null,url:'#home'}],queue=[],listeners=new Map();let position=0,view=initial,reason=null,prompt=null,restores=0,unknowns=0;
 const history={scrollRestoration:'auto',replaceState(state,_,url){stack[position]={state,url};},pushState(state,_,url){stack.splice(++position);stack.push({state,url});},go(delta){queue.push(()=>{const next=position+delta;if(next>=0&&next<stack.length){position=next;listeners.get('popstate')?.({state:stack[position].state});}});}};
 const events={addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type);}};
 const nav=createNavigation({history,events,session:'test-document',capture:()=>structuredClone(view),restore:next=>{view=structuredClone(next);reason=null;restores++;},guard:()=>reason,blocked:(kind,discard,keep)=>prompt={kind,discard,keep},unknown:()=>{view={page:'Home'};unknowns++;},hierarchy});
 const flush=()=>{let count=0;while(queue.length){assert.ok(++count<30,'History must not loop');queue.shift()();}};
 return {nav,history,stack,flush,tick:()=>queue.shift()?.(),visit:(page,extra={})=>nav.visit(()=>view={page,...extra}),set:extra=>Object.assign(view,extra),get view(){return view;},get position(){return position;},get prompt(){return prompt;},get restores(){return restores;},get unknowns(){return unknowns;},reason:value=>reason=value};
}

test('Back/Forward follows actual pages and restores search, scroll and disclosures',()=>{
 const f=fixture();f.set({query:'rice',scroll:341,groups:[['today',false]]});f.visit('Recipes',{recipeId:'r'});
 f.history.go(-1);f.flush();assert.equal(f.view.query,'rice');assert.equal(f.view.scroll,341);assert.deepEqual(f.view.groups,[['today',false]]);
 f.history.go(1);f.flush();assert.equal(f.view.recipeId,'r');assert.equal(f.stack.length,2);
});
test('metadata never includes queries, private IDs or draft fields',()=>{
 const f=fixture();f.visit('Notes',{noteId:'private-note',query:'private search'});f.nav.openSheet();
 assert.doesNotMatch(JSON.stringify(f.stack),/private-note|private search/);
 assert.deepEqual(Object.keys(f.stack[1].state.olsNavigation),['session','index']);
});
test('root does not create a fake back trap and explicit back can use a fallback',()=>{
 const f=fixture();let fallback=0;f.nav.back(()=>fallback++);assert.equal(f.stack.length,1);assert.equal(fallback,1);
 f.history.go(-1);f.flush();assert.equal(f.position,0);assert.equal(f.restores,0);
});
test('forward branch is replaced by a new user journey',()=>{
 const f=fixture();f.visit('Recipes');f.visit('Calendar');f.nav.back();f.flush();f.visit('Planner');
 f.history.go(1);f.flush();assert.equal(f.view.page,'Planner');assert.equal(f.stack.length,3);
});
test('clean sheet Back closes before the page; Forward never resurrects a form',()=>{
 const f=fixture();f.visit('Recipes');f.nav.openSheet();f.history.go(-1);f.flush();assert.equal(f.view.page,'Recipes');
 f.history.go(1);f.flush();f.history.go(-1);f.flush();assert.equal(f.view.page,'Recipes');
 f.nav.back();f.flush();assert.equal(f.view.page,'Home');
});
test('replacing a detail sheet with its edit form uses one history entry',()=>{
 const f=fixture();f.nav.openSheet();f.nav.openSheet();assert.equal(f.stack.length,2);f.nav.back();f.flush();assert.equal(f.position,0);
});
test('dirty native Back returns to the original entry before Keep editing',()=>{
 const f=fixture();f.visit('Recipes');f.nav.openSheet();f.reason('dirty');const initial=f.stack.length;
 f.history.go(-1);f.tick();assert.equal(f.nav.isLocked(),true);assert.equal(f.restores,0);f.flush();
 assert.equal(f.position,2);assert.equal(f.prompt.kind,'dirty');f.prompt.keep();assert.equal(f.nav.isLocked(),false);assert.equal(f.stack.length,initial);
});
test('Discard follows the originally requested multi-page Back exactly once',()=>{
 const f=fixture();f.visit('Recipes');f.nav.openSheet();f.reason('dirty');f.history.go(-2);f.flush();f.prompt.discard();f.flush();
 assert.equal(f.position,0);assert.equal(f.view.page,'Home');assert.equal(f.restores,1);assert.equal(f.nav.isLocked(),false);
});
test('visible Back asks before traversal and repeated clicks do not duplicate prompts',()=>{
 const f=fixture();f.nav.openSheet();f.reason('dirty');f.nav.back();const prompt=f.prompt;f.nav.back();assert.equal(f.prompt,prompt);assert.equal(f.position,1);
 prompt.discard();f.flush();assert.equal(f.position,0);assert.equal(f.restores,1);
});
test('native Back while the discard prompt is open preserves that prompt',()=>{
 const f=fixture();f.nav.openSheet();f.reason('dirty');f.nav.back();const prompt=f.prompt;
 f.history.go(-1);f.flush();assert.equal(f.prompt,prompt);assert.equal(f.position,1);prompt.keep();assert.equal(f.nav.isLocked(),false);
});
test('save in progress rejects native Back without closing or auto-discarding',()=>{
 const f=fixture();f.visit('Recipes');f.nav.openSheet();f.reason('saving');f.history.go(-1);f.flush();
 assert.equal(f.position,2);assert.equal(f.prompt.kind,'saving');assert.equal(f.restores,0);assert.equal(f.nav.isLocked(),false);
 f.reason(null);f.nav.dismiss(f.view);f.flush();assert.equal(f.position,1);assert.equal(f.view.page,'Recipes');
});
test('save finishing during the native Back reversal queues one safe sheet close',()=>{
 const f=fixture();f.visit('Recipes');f.nav.openSheet();f.reason('saving');f.history.go(-1);f.tick();
 f.reason(null);f.nav.dismiss(f.view);f.flush();assert.equal(f.position,1);assert.equal(f.restores,1);assert.equal(f.nav.isLocked(),false);
});
test('saving a new recipe reuses the form entry and keeps its list behind it',()=>{
 const f=fixture();f.visit('Recipes');f.nav.openSheet();f.set({recipeId:'new'});f.nav.dismiss(f.view);f.flush();
 assert.equal(f.position,2);assert.equal(f.stack.length,3);f.nav.back();f.flush();assert.equal(f.view.recipeId,undefined);assert.equal(f.view.page,'Recipes');
});
for(const [field,value] of [['memoryId','new-memory'],['memoryAlbum','new-album']])test(`saving ${field} keeps the prior Memories list behind it`,()=>{
 const f=fixture();f.visit('Memories',{memoryAlbum:'all',memoryId:null,query:'picnic',scroll:300});f.nav.openSheet();f.set({[field]:value});f.nav.dismiss(f.view);f.flush();assert.equal(f.position,2);
 f.nav.back();f.flush();assert.equal(f.view.memoryId,null);assert.equal(f.view.memoryAlbum,'all');assert.equal(f.view.query,'picnic');assert.equal(f.view.scroll,300);
});
test('saving an existing detail returns to that same detail',()=>{
 const f=fixture();f.visit('Recipes',{recipeId:'r'});f.nav.openSheet();f.nav.dismiss(f.view);f.flush();assert.equal(f.position,1);assert.equal(f.view.recipeId,'r');
});
test('visiting a page from a sheet replaces the ephemeral entry',()=>{
 const f=fixture();f.nav.openSheet();f.visit('Calendar');assert.equal(f.stack.length,2);f.nav.back();f.flush();assert.equal(f.view.page,'Home');
});
test('discarding then navigating does not ask repeatedly about the same draft',()=>{
 const f=fixture();f.nav.openSheet();f.reason('dirty');f.visit('Calendar');f.prompt.discard();assert.equal(f.view.page,'Calendar');assert.equal(f.nav.isLocked(),false);
});
test('rapid native Back requests settle without an unbounded loop',()=>{
 const f=fixture();f.visit('Recipes');f.nav.openSheet();f.reason('dirty');f.history.go(-1);f.history.go(-1);f.flush();
 assert.equal(f.position,2);f.prompt.keep();assert.equal(f.nav.isLocked(),false);assert.equal(f.restores,0);
});
test('sign-out disposal removes listeners and private snapshots',()=>{
 const f=fixture();f.visit('Notes',{query:'private'});f.nav.dispose();assert.equal(f.history.scrollRestoration,'auto');assert.equal(f.nav.previous(),undefined);
 f.history.go(-1);f.flush();assert.equal(f.restores,0);assert.equal(f.nav.visit(()=>{}),false);
});
test('unknown history state is treated as a public route, without old private views',()=>{
 const f=fixture();f.visit('Notes',{query:'private'});f.stack[0].state={olsNavigation:{session:'expired',index:0}};
 f.history.go(-1);f.flush();assert.equal(f.unknowns,1);assert.equal(f.view.query,undefined);assert.equal(f.nav.previous(),undefined);
});
test('crossing a reload boundary repeatedly cannot alias different entries to index zero',()=>{
 const f=fixture();f.visit('Notes');f.visit('Recipes');f.stack[0].state=null;
 f.history.go(-2);f.flush();const first=f.stack[0].state.olsNavigation.session;
 f.history.go(1);f.flush();assert.equal(f.unknowns,2);assert.notEqual(f.stack[1].state.olsNavigation.session,first);
 f.history.go(-1);f.flush();assert.equal(f.unknowns,3);
});
test('fingerprint includes text and checkbox values but ignores disabled presentation state',()=>{
 const fields=[{name:'title',value:'Hello',disabled:false},{name:'done',type:'checkbox',checked:false}];const form={querySelectorAll:()=>fields};
 const before=formFingerprint(form);fields[0].disabled=true;assert.equal(formFingerprint(form),before);fields[1].checked=true;assert.notEqual(formFingerprint(form),before);assert.equal(formFingerprint(null),null);
});

test('a primary tab switch replaces the old branch in browser Back and Forward',()=>{
 const f=fixture(featureTrail);f.set({scroll:240});f.visit('Finance',{financeMonth:'2026-12'});f.visit('Calendar',{calendarDate:'2026-12-03'});f.flush();
 assert.deepEqual(f.stack.map(e=>e.url),['#home','#calendar']);
 f.history.go(-1);f.flush();assert.equal(f.view.page,'Home');assert.equal(f.view.scroll,240);
 f.history.go(1);f.flush();assert.equal(f.view.calendarDate,'2026-12-03');
});
test('switching main tabs keeps Home out of the browser traversal',()=>{
 const f=fixture(featureTrail);f.visit('Finance');
 const go=f.history.go, traversals=[];
 f.history.go=delta=>{traversals.push(delta);go(delta);};
 f.visit('Calendar');f.visit('Chat',{chat:{mode:'conversation'}});
 assert.deepEqual(traversals,[]);
 assert.equal(f.nav.isLocked(),false);
 assert.deepEqual(f.stack.map(e=>e.url),['#home','#chat']);
 f.history.go(-1);f.flush();assert.equal(f.view.page,'Home');
 f.history.go(1);f.flush();assert.equal(f.view.page,'Chat');
});
test('switching main tabs still drops an abandoned Forward entry',()=>{
 const f=fixture(featureTrail);f.visit('Finance');f.visit('Bills');f.nav.back();f.flush();
 f.visit('Calendar');f.flush();
 assert.deepEqual(f.stack.map(e=>e.url),['#home','#calendar']);
 f.history.go(1);f.flush();assert.equal(f.view.page,'Calendar');
});
test('Back from a Finance shortcut goes through Finance and restores a visited period',()=>{
 const f=fixture(featureTrail,{page:'Bills',financeMonth:'2026-12'});
 assert.deepEqual(f.stack.map(e=>e.url),['#home','#finance','#bills']);
 f.history.go(-1);f.flush();assert.equal(f.view.page,'Finance');assert.equal(f.view.financeMonth,'2026-12');
 f.set({financeMonth:'2026-11',scroll:42});f.visit('Expenses');f.nav.back();f.flush();
 assert.equal(f.view.financeMonth,'2026-11');assert.equal(f.view.scroll,42);
});
test('a Notes detail closes to Notes and Planner before Home',()=>{
 const f=fixture(featureTrail);f.visit('Notes',{noteId:'private-note'});f.flush();
 assert.deepEqual(f.stack.map(e=>e.url),['#home','#tasks','#notes','#notes']);
 assert.doesNotMatch(JSON.stringify(f.stack),/private-note/);
 for(const page of ['Notes','Tasks','Home']){f.nav.back();f.flush();assert.equal(f.view.page,page);}
});
test('Chat Search and Pinned are siblings, and jump Back retains the saved result list',()=>{
 const f=fixture(featureTrail);f.visit('Chat',{chat:{mode:'conversation',scroll:150,nearBottom:false}});
 f.visit('Chat',{chat:{mode:'pins'}});f.visit('Chat',{chat:{mode:'search',search:'trip',scroll:42}});f.flush();
 assert.equal(f.stack.length,3);
 f.visit('Chat',{chat:{mode:'conversation',returnMode:'search',jumpTarget:'old-message'}});f.nav.back();f.flush();
 assert.equal(f.view.chat.mode,'search');assert.equal(f.view.chat.search,'trip');assert.equal(f.view.chat.scroll,42);
 f.history.go(-1);f.flush();assert.equal(f.view.chat.mode,'conversation');assert.equal(f.view.chat.scroll,150);
 f.nav.back();f.flush();assert.equal(f.view.page,'Home');
});
test('dirty native Back keeps the form until discard, then returns to the active Calendar',()=>{
 const f=fixture(featureTrail);f.visit('Finance');f.visit('Calendar',{calendarDate:'2026-12-03'});f.flush();f.nav.openSheet();f.reason('dirty');
 f.history.go(-1);f.flush();assert.equal(f.prompt.kind,'dirty');assert.equal(f.position,2);f.prompt.keep();
 f.history.go(-1);f.flush();f.prompt.discard();f.flush();assert.equal(f.position,1);assert.equal(f.view.calendarDate,'2026-12-03');
 f.history.go(-1);f.flush();assert.equal(f.view.page,'Home');
});
