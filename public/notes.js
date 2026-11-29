// Shared notes and independent checklist items; no HTML or rich-text interpretation.
import {safeError,millis} from './core.js';
export function validateNote(input){
 const title=String(input.title??'').trim(),body=String(input.body??'').trim(),type=String(input.type??'');
 if(!title||title.length>160)throw safeError('Give this note a title, up to 160 characters.');
 if(!['text','checklist'].includes(type))throw safeError('Choose a text note or a checklist.');
 if(body.length>10000)throw safeError('Keep the note within 10,000 characters.');
 return {title,body,type};
}
export function validateNoteItem(input){
 const text=String(input.text??'').trim();
 if(!text||text.length>300)throw safeError('Write an item, up to 300 characters.');
 return {text};
}
export function noteItemsFor(items,noteId){return items.filter(i=>i.noteId===noteId).sort((a,b)=>millis(a.createdAt)-millis(b.createdAt)||a.id.localeCompare(b.id));}
export function checklistSummary(items,noteId){const active=items.filter(i=>i.noteId===noteId&&!i.removed);return {total:active.length,done:active.filter(i=>i.done).length};}
export function noteActivity(note,items){return items.filter(i=>i.noteId===note.id).reduce((latest,item)=>millis(item.updatedAt)>millis(latest.updatedAt)?item:latest,note);}
export function sortedNotes(notes,items){return [...notes].sort((a,b)=>Number(!!a.removed)-Number(!!b.removed)||Number(!!b.pinned)-Number(!!a.pinned)||millis(noteActivity(b,items).updatedAt)-millis(noteActivity(a,items).updatedAt)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));}
