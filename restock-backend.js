import {safeError} from './core.js';
import {restockNameKey} from './restock-batch.js';
import {validateRestock,validateRestockTrip,validateRestockLocation,restockLocation} from './restock.js';

// All writes check current records in one transaction. A trip's content counter
// lets Finish detect an item changed after its confirmation was opened.
export function createRestockBackend({db,space,collection,doc,runTransaction,serverTimestamp,requireUser,query,where,getDocsFromServer}) {
 const items=collection(space,'restock'),trips=collection(space,'restockTrips'),shortcuts=collection(space,'restockShortcuts');
 const validate=(fn,v)=>{try{return fn(v);}catch(e){throw safeError(e.message);}};
 const equal=(old,fields)=>Object.entries(fields).every(([k,v])=>old[k]===v);
 const changed=()=>safeError('This changed on another device. Your draft is still here. Close it and open the latest version.');
 const check=(old,rev)=>{if(!old)throw safeError('This record is no longer available.');if(!Number.isInteger(rev)||old.revision!==rev)throw changed();};
 const userStill=u=>{if(requireUser().uid!==u.uid)throw safeError('Your sign-in changed. Open this page again.');};
 const stamps=u=>({updatedBy:u.uid,updatedAt:serverTimestamp()});
 async function parents(tx,locations) {
  const records=[];
  for(const location of new Set(locations))if(location!=='existing'&&location!=='shopee'){
   const ref=doc(trips,location),snapshot=await tx.get(ref),value=snapshot.data();
   if(!value||value.archived||value.removed)throw safeError('This trip is in Past trips or unavailable. Reopen it before making changes.');
   records.push({ref,value});
  }
  return records;
 }
 const touch=(tx,records,u)=>records.forEach(({ref,value})=>tx.update(ref,{itemsRevision:(value.itemsRevision||0)+1,...stamps(u)}));
 async function saveItem(id,input,revision,{again=false,copyId=null,copyRevision=null}={}) {
  const u=requireUser(),fields=validate(validateRestock,input),ref=doc(items,id);
  return runTransaction(db,async tx=>{
   const s=await tx.get(ref),old=s.data();
   if(old?.removed)throw safeError("Restore this item before changing it.");
   const destination=input.location===undefined?(old?restockLocation(old):'existing'):input.location;
   const placement=validate(validateRestockLocation,destination);
   const saved={...fields,...placement,...(copyId?{copiedFrom:copyId}:{})};
   const retryFields={...fields,...(input.location===undefined&&!copyId?{}:placement),...(copyId?{copiedFrom:copyId}:{})};
   if(revision===null&&old){if(old.revision===1&&!old.bought&&old.createdBy===u.uid&&equal(old,retryFields))return id;throw safeError('This item was already saved and has changed. Close this form to see its latest version.');}
   if(revision!==null){
    if(again&&old&&old.revision===revision+1&&!old.bought&&old.updatedBy===u.uid&&equal(old,retryFields)&&old.boughtAt===null)return id;
    check(old,revision);if(again&&!old.bought)throw changed();
    if(again&&destination!==restockLocation(old))throw safeError('Buy again keeps this item in its original list.');
   }
   if(copyId){const source=await tx.get(doc(items,copyId));check(source.data(),copyRevision);if(source.data().removed)throw changed();const loc=restockLocation(source.data());if(!["existing","shopee"].includes(loc)){const parent=await tx.get(doc(trips,loc));if(!parent.exists()||parent.data().removed)throw changed();}}
   const p=await parents(tx,[destination,...(old?[restockLocation(old)]:[])]);
   userStill(u);
   if(!old)tx.set(ref,{...saved,bought:false,boughtBy:null,boughtName:null,boughtAt:null,revision:1,createdBy:u.uid,createdAt:serverTimestamp(),...stamps(u)});
   else tx.update(ref,{...saved,...(again?{bought:false,boughtBy:null,boughtName:null,boughtAt:null}:{}),revision:old.revision+1,...stamps(u)});
   touch(tx,p,u);return id;
  });
 }
 async function saveEntity(ref,input,revision,validateFields,extra) {
  const u=requireUser(),fields=validate(validateFields,input);
  return runTransaction(db,async tx=>{
   const s=await tx.get(ref),old=s.data();
   if(revision===null&&old){if(old.revision===1&&old.createdBy===u.uid&&equal(old,fields))return ref.id;throw changed();}
   if(revision!==null){check(old,revision);if(old.archived||old.removed)throw safeError('Reopen or restore this record before editing it.');}
   userStill(u);
   if(!old)tx.set(ref,{...fields,...extra,revision:1,createdBy:u.uid,createdAt:serverTimestamp(),...stamps(u)});
   else tx.update(ref,{...fields,revision:old.revision+1,...stamps(u)});
   return ref.id;
  });
 }
 return {
  newRestockId:()=>doc(items).id,newRestockTripId:()=>doc(trips).id,newRestockShortcutId:()=>doc(shortcuts).id,
  saveRestock:(id,input,revision)=>saveItem(id,input,revision),
  async saveRestockBatch(entries,location,itemsRevision,sourceTripId=null) {
   const user=requireUser(),placement=validate(validateRestockLocation,location);
   if(!Array.isArray(entries)||!entries.length||entries.length>20||entries.some(row=>typeof row?.id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(row.id))){
    throw safeError('Choose up to 20 different items to save.');
   }
   const ids=new Set(entries.map(row=>row.id));
   if(ids.size!==entries.length)throw safeError('Choose up to 20 different items to save.');
   if(sourceTripId&&(!placement.tripId||sourceTripId===location||
      validate(validateRestockLocation,sourceTripId).listKind!=='trip'||
      entries.some(row=>typeof row.sourceId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(row.sourceId)||!Number.isInteger(row.sourceRevision)))){
    throw safeError('Open a past trip and choose an active destination.');
   }
   const rows=entries.map(({id,input,sourceId,sourceRevision})=>{
    const fields=validate(validateRestock,input);
    return {ref:doc(items,id),input:fields,fields:{...fields,...placement},sourceId,sourceRevision};
   });
   if(new Set(rows.map(row=>restockNameKey(row.fields.title))).size!==rows.length)throw safeError('Rename or uncheck duplicate items before saving.');
   return runTransaction(db,async tx=>{
    const snapshots=await Promise.all(rows.map(row=>tx.get(row.ref)));
    const newRows=rows.filter((row,index)=>{
     const old=snapshots[index].data();
     if(!old)return true;
     if(old.revision!==1||old.createdBy!==user.uid||old.removed||old.bought||!equal(old,row.fields))throw changed();
     return false;
    });
    if(!newRows.length)return;
    const unavailable=sourceTripId?'This destination is no longer active. Close this review and choose another trip.':undefined;
    const trip=await parents(tx,[location],unavailable);
    if(trip.length&&(trip[0].value.itemsRevision||0)!==itemsRevision)throw safeError('This trip changed. Review the updated list and try again.');
    if(sourceTripId){
     const source=(await tx.get(doc(trips,sourceTripId))).data();
     if(!source?.archived||source.removed)throw safeError('This trip is no longer in Past trips. Close this review and check the list.');
     const originals=await Promise.all(newRows.map(row=>tx.get(doc(items,row.sourceId))));
     for(const [index,row] of newRows.entries()){
      const item=originals[index].data();
      if(!item||item.removed||item.bought||restockLocation(item)!==sourceTripId||item.revision!==row.sourceRevision||
         !equal(validate(validateRestock,item),row.input)){
       throw safeError('The remaining items changed. Close this review and open it again.');
      }
     }
    }
    const inList=placement.tripId?query(items,where('tripId','==',location)):items;
    const existing=await getDocsFromServer(inList);
    const names=new Set(existing.docs.filter(snapshot=>!ids.has(snapshot.id)).map(snapshot=>snapshot.data())
     .filter(item=>!item.removed&&restockLocation(item)===location).map(item=>restockNameKey(item.title)));
    const duplicate=newRows.find(row=>names.has(restockNameKey(row.input.title)));
    if(duplicate)throw safeError(`“${duplicate.input.title}” is already in this list. Open the latest review.`);
    userStill(user);
    for(const {ref,fields} of newRows)tx.set(ref,{...fields,bought:false,boughtBy:null,boughtName:null,boughtAt:null,
     revision:1,createdBy:user.uid,createdAt:serverTimestamp(),...stamps(user)});
    touch(tx,trip,user);
   });
  },
  buyRestockAgain:(id,input,revision)=>saveItem(id,input,revision,{again:true}),
  copyRestock:(id,sourceId,input,sourceRevision)=>saveItem(id,input,null,{copyId:sourceId,copyRevision:sourceRevision}),
  saveRestockTrip:(id,input,revision)=>saveEntity(doc(trips,id),input,revision,validateRestockTrip,{archived:false,itemsRevision:0}),
  saveRestockShortcut:(id,input,revision)=>saveEntity(doc(shortcuts,id),input,revision,validateRestock,{removed:false}),
  async setRestockShortcutRemoved(id,removed,revision) {
   const u=requireUser(),ref=doc(shortcuts,id);if(typeof removed!=='boolean')throw safeError('Choose Remove or Restore.');
   return runTransaction(db,async tx=>{const s=await tx.get(ref),old=s.data();
    if(old&&old.revision===revision+1&&old.removed===removed&&old.updatedBy===u.uid)return {revision:old.revision};
    check(old,revision);userStill(u);tx.update(ref,{removed,revision:old.revision+1,...stamps(u)});return {revision:old.revision+1};});
  },
  async setRestockTripArchived(id,archived,revision,itemsRevision) {
   const u=requireUser(),ref=doc(trips,id);if(typeof archived!=='boolean')throw safeError('Choose Finish or Reopen.');
   return runTransaction(db,async tx=>{const s=await tx.get(ref),old=s.data();
    if(old&&old.archived===archived&&old.revision===revision+1&&old.updatedBy===u.uid)return {revision:old.revision};
    check(old,revision);if(old.removed)throw safeError('Restore this trip first.');if(archived&&(old.itemsRevision||0)!==itemsRevision)throw safeError('The items in this trip changed. Close this sheet and check the trip before finishing it.');
    userStill(u);tx.update(ref,{archived,archivedBy:archived?u.uid:null,archivedAt:archived?serverTimestamp():null,revision:old.revision+1,...stamps(u)});return {revision:old.revision+1};});
  },
  async markRestock(id,bought,name,revision) {
   const u=requireUser(),ref=doc(items,id);if(typeof bought!=='boolean')throw safeError('Choose bought or not bought.');
   return runTransaction(db,async tx=>{const s=await tx.get(ref),old=s.data();if(!old)throw safeError('This item is no longer available.');
    if(old.removed)throw safeError('Restore this item first.');const p=await parents(tx,[restockLocation(old)]);if(old.bought===bought)return {changed:false,revision:old.revision};
    check(old,revision);userStill(u);tx.update(ref,{bought,boughtBy:bought?u.uid:null,boughtName:bought?String(name).slice(0,40):null,boughtAt:bought?serverTimestamp():null,revision:old.revision+1,...stamps(u)});touch(tx,p,u);return {changed:true,revision:old.revision+1};});
  }
 };
}
