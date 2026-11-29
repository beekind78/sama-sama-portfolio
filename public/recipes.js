// Plain-text recipes. Ordered arrays are saved together under one revision.
import {safeError,millis} from './core.js';
import {photoReference} from './media-model.js';
function lines(value,label,count,each,total){
 if(typeof value!=='string'&&!Array.isArray(value))throw safeError(`Write the ${label.toLowerCase()}, one per line.`);
 const input=Array.isArray(value)?value:value.replace(/\r\n?/g,'\n').split('\n');
 if(input.some(v=>typeof v!=='string'))throw safeError(`${label} must be plain text.`);
 const result=input.map(v=>v.trim()).filter(Boolean);
 if(!result.length)throw safeError(`Add at least one ${label==='Ingredients'?'ingredient':'step'}.`);
 if(result.length>count)throw safeError(`Keep ${label.toLowerCase()} within ${count} lines.`);
 if(result.some(v=>v.length>each||/[\r\n]/.test(v)))throw safeError(`Keep each ${label==='Ingredients'?'ingredient':'step'} on one line, up to ${each.toLocaleString('en')} characters.`);
 if(result.join('\n').length>total)throw safeError(`Keep ${label.toLowerCase()} within ${total.toLocaleString('en')} characters in total.`);
 return result;
}
export function validateRecipe(input){
 const title=String(input.title??'').trim(),note=String(input.note??'').trim();
 if(!title||title.length>160)throw safeError('Give this recipe a title, up to 160 characters.');
 if(note.length>5000)throw safeError('Keep the note within 5,000 characters.');
 let photo;try{if(Object.hasOwn(input,'photo'))photo=photoReference(input.photo);}catch(e){throw safeError(e.message);}
 return {title,ingredients:lines(input.ingredients,'Ingredients',100,300,10000),steps:lines(input.steps,'Steps',50,1500,30000),note,...(Object.hasOwn(input,'photo')?{photo}:{})};
}
export function recipeMatch(recipe,query=''){
 const term=String(query).trim().toLocaleLowerCase();
 const parts=[recipe.title,...(recipe.ingredients||[]),...(recipe.steps||[]),recipe.note,recipe.removed?'Removed':''];
 return !term||parts.some(text=>String(text??'').toLocaleLowerCase().includes(term));
}
export function sortedRecipes(recipes){return [...recipes].sort((a,b)=>Number(!!a.removed)-Number(!!b.removed)||millis(b.updatedAt)-millis(a.updatedAt)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));}
