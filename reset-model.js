// Explicit reset scopes. Profiles, relationship settings and internal journals
// are deliberately absent. Never accept a collection/path from the browser.
export const RESET_FEATURES = [
 {id:'tasks',title:'Tasks',collections:['tasks'],note:'All tasks, including Done and recurring tasks.'},
 {id:'restock',title:'Restock',collections:['restock','restockTrips','restockShortcuts'],note:'Items, shortcuts and trips, including Bought, Past and Removed.'},
 {id:'calendar',title:'Calendar & appointments',collections:['events'],note:'All events, including Baby Appointments, yearly events and cancelled events. Copies in Google Calendar stay there.'},
 {id:'bills',title:'Bills',collections:['bills','billRecords'],note:'Bill schedules and their monthly payment records.'},
 {id:'expenses',title:'Expenses',collections:['expenses'],note:'All spending records, including Removed.'},
 {id:'wishlist',title:'Wishlist',collections:['wishes'],note:'All wishes, including Done and Removed.'},
 {id:'savings',title:'Savings',collections:['savingsAssets','savingsGoals','savingsEntries'],note:'All asset balances, balance history, goals and contributions, including Removed. This does not move money.'},
 {id:'notes',title:'Notes',collections:['notes','noteItems'],note:'Notes and checklist items, including pinned and Removed notes.'},
 {id:'recipes',title:'Recipes',collections:['recipes'],note:'All recipes and their current photos, unless a photo is still used elsewhere.'},
 {id:'memories',title:'Memories & albums',collections:['memories','albums'],note:'Includes Baby Albums. Milestones stay, but links to deleted memories are cleared.'},
 {id:'chat',title:'Chat',collections:['chatMessages'],note:'The complete conversation, including pinned messages, read ticks and current photos.'},
 {id:'babyLogs',title:'Baby · Daily Log',collections:['babyLogs'],note:'Feeds, pumping, diaper and sleep records, including any running sleep.'},
 {id:'babyGrowth',title:'Baby · Growth',collections:['babyGrowth'],note:'All measurements and chart history.'},
 {id:'babyVaccines',title:'Baby · Vaccines',collections:['babyVaccines'],note:'The saved schedule, recorded doses and notes. You can add a fresh template later.'},
 {id:'babyMilestones',title:'Baby · Milestones',collections:['babyMilestones'],note:'Recorded milestones. Their photos in Memories stay unless Memories is also selected.'},
 {id:'babyDocuments',title:'Baby · Documents',collections:['babyDocuments'],note:'All saved document details, including Removed.'}
];
export const RESET_COLLECTIONS=Object.fromEntries(RESET_FEATURES.flatMap(f=>f.collections.map(c=>[c,f.id])));
export function resetFeatures(input){
 if(!Array.isArray(input)||!input.length||input.length>RESET_FEATURES.length||new Set(input).size!==input.length||input.some(id=>!RESET_FEATURES.some(f=>f.id===id)))throw new Error('Choose the features you want to reset.');
 return RESET_FEATURES.filter(f=>input.includes(f.id));
}
export function resetCollections(ids){return resetFeatures(ids).flatMap(f=>f.collections);}
export function resetCollectionPath(key){if(!RESET_COLLECTIONS[key])throw new Error('Unknown reset feature.');return key==='chatMessages'?'chat/space/messages':'shared/space/'+key;}
export function resetFeatureForPath(path){const p=String(path).split('/');return p.length===4&&p[0]==='shared'&&p[1]==='space'?(RESET_COLLECTIONS[p[2]]||null):p.length===4&&p[0]==='chat'&&p[1]==='space'&&p[2]==='messages'?'chat':null;}
