import {safeError} from './core.js';
import {resetFeatureForPath} from './reset-model.js';
// The epoch is attached only after that feature has been reset. This preserves
// legacy data while making pre-reset clients/drafts fail closed afterwards.
export function resetTransaction({raw,doc,db,readState}){
 return (database,work)=>{
  const expected={...(readState()?.epochs||{})};
  return raw(database,async tx=>{
   const control=(await tx.get(doc(db,'resetControl','space'))).data()||{};
   if(control.active)throw safeError('A reset is in progress. Finish it in Settings before saving changes.');
   const checked=ref=>{const f=resetFeatureForPath(ref.path),epoch=control.epochs?.[f]||0;if(f&&(expected[f]||0)!==epoch)throw safeError('This feature was reset. Close this form and open it again.');return f&&epoch?{resetEpoch:epoch}:{};};
   const proxy={get:ref=>tx.get(ref),set:(ref,value,options)=>tx.set(ref,{...value,...checked(ref)},options),update:(ref,value)=>tx.update(ref,{...value,...checked(ref)}),delete:ref=>{checked(ref);return tx.delete(ref);}};
   return work(proxy);
  });
 };
}
