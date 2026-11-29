import {RESET_FEATURES,resetFeatures} from './reset-model.js';
import {esc,safeError,friendlyError} from './core.js';

export function createResetView({sheet,overlay,closeSheet,media,getState,ready,session,backup,onComplete=()=>{}}){
 let serial=0;
 const error=e=>{const node=overlay.querySelector('#sheet-error');if(node){node.textContent=friendlyError(e);node.hidden=false;node.scrollIntoView({block:'nearest'});}};
 const openSheet=(title,content,save)=>{const marker=++serial;sheet(title,'<div data-reset-sheet>'+content+'</div>',save);return ()=>marker===serial&&!overlay.hidden&&!!overlay.querySelector('[data-reset-sheet]');};
 const allowed=()=>{if(!ready())throw safeError('Reconnect and wait for sync before resetting data.');};
 const names=ids=>resetFeatures(ids).map(f=>f.title).join(', ');
 const preserved='<p class="quiet">Both Google accounts, your profiles and photos, your relationship date, baby profile and appearance settings stay. Reset affects both accounts and cannot be undone.</p>';
 const scopeHtml=p=>`<div class="reset-summary"><ul>${resetFeatures(p.features).map(f=>`<li><strong>${esc(f.title)}</strong><span>${Number(p.counts[f.id])||0} records</span></li>`).join('')}</ul><p>${Number(p.recordCount)} records will be deleted, including completed and Removed records.</p>${p.linkCount?`<p>${Number(p.linkCount)} milestone photo links will be cleared. The milestones stay.</p>`:''}${p.photoCount?`<p>${Number(p.photoCount)} current photos will be checked. Photos still used by data you keep stay.</p>`:''}</div>`;
 function choose(){
  const alive=openSheet('Reset data',`<p class="ols-note">Choose only the features you want to empty. Nothing is selected for you.</p><div class="reset-options">${RESET_FEATURES.map(f=>`<label class="reset-option"><input type="checkbox" name="resetFeature" value="${f.id}"><span><strong>${esc(f.title)}</strong><small>${esc(f.note)}</small></span></label>`).join('')}</div>${preserved}<button class="ols-text-btn" id="reset-backup">Download backup first</button><p class="quiet">Check Files after downloading. Automatic backup import is not available.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" id="reset-review">Review selection</button></div>`);
  overlay.querySelector('#reset-backup').onclick=()=>{closeSheet();backup();};
  const button=overlay.querySelector('#reset-review');button.onclick=async()=>{if(button.disabled)return;const gen=session();try{allowed();const features=[...overlay.querySelectorAll('[name=resetFeature]:checked')].map(el=>el.value);resetFeatures(features);button.disabled=true;button.textContent='Checking data…';const preview=await media.reset('preview',{features});if(!alive()||gen!==session())return;if(!preview.recordCount)throw safeError('These features are already empty. Nothing needs resetting.');review(preview);}catch(e){if(alive())error(e.safe?e:safeError(e.message));}finally{if(alive()){button.disabled=false;button.textContent='Review selection';}}};
 }
 function review(preview){
  openSheet('Review this reset',`<p class="cleanup-step">Step 1 of 2 · Nothing has been deleted</p>${scopeHtml(preview)}${preserved}<p class="quiet">Older photos no longer linked to a record and backups already on your devices stay.</p><div class="ols-actions"><button class="ols-secondary" data-action="close">Cancel</button><button class="ols-primary" id="reset-continue">Continue</button></div>`);
  overlay.querySelector('#reset-continue').onclick=()=>confirm(preview);
 }
 function confirm(preview){
  const id=crypto.randomUUID();
  openSheet('One last check—reset this data?',`<p class="cleanup-step">Step 2 of 2 · Permanent reset</p>${scopeHtml(preview)}<p class="cleanup-warning">There is no Undo or Restore. This empties the selected features for both of us.</p><label class="ols-field">Type RESET to confirm<input name="confirmation" autocomplete="off" autocapitalize="characters" spellcheck="false" pattern="RESET" required maxlength="5"></label>`,async form=>{allowed();if(form.get('confirmation')!=='RESET')throw safeError('Type RESET exactly to continue.');const job=await media.reset('start',{id,features:preview.features,fingerprint:preview.fingerprint,confirmation:'RESET'});return {toastText:'Reset started. Progress is saved as it goes.',afterClose:()=>progress(job,true)};});
  const submit=overlay.querySelector('[type=submit]');submit.textContent='Reset selected data';submit.classList.add('danger-confirm');overlay.querySelector('[data-action=close]:not(.ols-small-icon)').textContent='Keep my data';
 }
 function progress(job,auto=false){
  const gen=session();let running=false,current=job;
  const alive=openSheet('Reset progress',`<p class="ols-note">${esc(names(job.features))}</p><p class="quiet">Changes are paused while this reset finishes. Closing this screen pauses after the current step; reopen Reset data to resume the same selection.</p><div class="reset-progress" role="status" aria-live="polite"></div><progress class="reset-meter" max="1" value="0" aria-label="Reset progress"></progress><div class="ols-actions"><button class="ols-secondary" data-action="close">Close</button><button class="ols-primary" id="reset-resume">Resume reset</button></div>`);
  const status=overlay.querySelector('.reset-progress'),meter=overlay.querySelector('progress'),button=overlay.querySelector('#reset-resume');
  function paint(){meter.max=Math.max(1,current.total||1);meter.value=current.done||0;status.textContent=current.phase==='done'?'Reset complete. Your selected features are empty.':current.phase==='review'?current.message:['checking','planning'].includes(current.phase)?'Checking and preparing the exact selection…':`${current.done||0} of ${current.total||0} steps complete. Some records may already be deleted.`;button.hidden=['done','review'].includes(current.phase);button.disabled=running;button.textContent=running?'Resetting…':'Resume reset';if(current.phase==='review')meter.value=0;}
  async function run(){if(running)return;try{allowed();const err=overlay.querySelector('#sheet-error');if(err)err.hidden=true;running=true;paint();while(alive()&&gen===session()&&!['done','review'].includes(current.phase)){current=await media.reset('step',{id:current.id});if(!alive()||gen!==session())return;paint();}if(current.phase==='done'&&alive()){onComplete(current);paint();}}catch(e){if(alive())error(e);}finally{running=false;if(alive())paint();}}
  button.onclick=run;paint();if(auto)run();
 }
 return {open(){if(getState().active)progress({id:getState().id,features:getState().features,phase:getState().phase});else choose();},dispose(){serial++;}};
}
