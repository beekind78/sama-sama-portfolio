import {safeError} from './core.js';
import {restockLocation} from './restock.js';

// Removed parents freeze their children. Permanent deletion checks the exact
// preview again, then commits the parent and children together (never in chunks).
export function createCleanupBackend({db,space,collection,doc,runTransaction,serverTimestamp,getDocsFromServer,query,where,requireUser}) {
 const names={item:'restock',trip:'restockTrips',shortcut:'restockShortcuts',goal:'savingsGoals',entry:'savingsEntries'};
 const ref=(kind,id)=>{if(!names[kind]||typeof id!=='string'||!/^[\w-]{1,120}$/.test(id))throw safeError('Open this record again.');return doc(collection(space,names[kind]),id);};
 const changed=()=>safeError('This changed on another device. Close this sheet and review the latest version.');
 const check=(value,revision)=>{if(!value||value.revision!==revision)throw changed();};
 const signature=rows=>JSON.stringify(rows.map(x=>({id:x.id,revision:x.revision})).sort((a,b)=>a.id.localeCompare(b.id)));
 const stamp=u=>({updatedBy:u.uid,updatedAt:serverTimestamp()});
 return {
  async setRestockRemoved(kind,records,removed) {
   const u=requireUser();if(!['item','trip'].includes(kind)||!Array.isArray(records)||!records.length||records.length>100||typeof removed!=='boolean'||new Set(records.map(x=>x.id)).size!==records.length)throw safeError('Select between 1 and 100 records.');
   return runTransaction(db,async tx=>{
    const rows=[];for(const r of records){const target=ref(kind,r.id),s=await tx.get(target),old=s.data();rows.push({target,old,...r});}
    const parents=new Map();if(kind==='item')for(const r of rows){const location=restockLocation(r.old);if(!['existing','shopee'].includes(location)&&!parents.has(location)){const target=ref('trip',location),s=await tx.get(target);parents.set(location,{target,old:s.data()});}}
    for(const p of parents.values())if(!p.old||p.old.removed||p.old.archived)throw safeError('Restore and reopen the trip before changing its items.');
    const retry=rows.every(r=>r.old?.revision===r.revision+1&&r.old.removed===removed&&r.old.updatedBy===u.uid);
    if(retry)return rows.map(r=>({id:r.id,revision:r.old.revision}));
    for(const r of rows){check(r.old,r.revision);if(!!r.old.removed===removed)throw changed();if(kind==='trip'&&removed&&(r.old.itemsRevision||0)!==(r.itemsRevision||0))throw changed();}
    if(requireUser().uid!==u.uid)throw safeError('Your sign-in changed.');
    for(const r of rows)tx.update(r.target,{removed,revision:r.old.revision+1,...stamp(u),...(kind==='trip'?{archived:removed?true:!!r.old.beforeRemovalArchived,beforeRemovalArchived:removed?!!r.old.archived:null}:{} )});
    for(const p of parents.values())tx.update(p.target,{itemsRevision:(p.old.itemsRevision||0)+1,...stamp(u)});
    return rows.map(r=>({id:r.id,revision:r.old.revision+1}));
   });
  },
  async deletePermanently(kind,id,revision,preview=[]) {
   const u=requireUser(),target=ref(kind,id);let children=[];
   const childKind=kind==='goal'?'savingsEntries':kind==='trip'?'restock':null;
   if(childKind){
    const result=await getDocsFromServer(query(collection(space,childKind),where(kind==='goal'?'goalId':'tripId','==',id)));
    children=result.docs.map(s=>({id:s.id,...s.data()}));
    if(children.length>400)throw safeError('This has more than 400 records. Nothing was deleted. Remove smaller groups first.');

   }else if(preview.length)throw changed();
   return runTransaction(db,async tx=>{
    const snapshot=await tx.get(target),old=snapshot.data();
    // A retry after a successful deletion has nothing left to delete.
    if(!old)return {deleted:true};
    if(childKind&&signature(children)!==signature(preview))throw changed();
    check(old,revision);if(!old.removed)throw safeError('Remove this record before deleting it permanently.');
    const reads=[];for(const c of children){const cr=doc(collection(space,childKind),c.id),s=await tx.get(cr);check(s.data(),c.revision);reads.push(cr);}
    if(kind==='item'){const location=restockLocation(old);if(!['existing','shopee'].includes(location)){const parent=await tx.get(ref('trip',location));if(!parent.exists()||parent.data().removed)throw safeError('Delete this item with its removed trip, or restore the trip first.');}}
    if(requireUser().uid!==u.uid)throw safeError('Your sign-in changed.');
    reads.forEach(cr=>tx.delete(cr));tx.delete(target);return {deleted:true};
   });
  }
 };
}
