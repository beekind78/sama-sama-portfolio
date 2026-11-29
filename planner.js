// Read-only views over existing shared records. No records or recurring dates are created here.
import {taskGroup, dayKey} from './core.js';
import {sortedNotes} from './notes.js';
import {billForMonth} from './bills.js';
import {shiftMonth} from './calendar.js';
import {sortedSavingsGoals, savingsTotal} from './savings.js';

const termOf = value => String(value || '').trim().toLocaleLowerCase();
export function filterTasks(tasks,{query='',priority=false,assignee='all',uid='',view='focus',repeat='any',includeDone=true,today=dayKey()}={}) {
  const term=termOf(query);
  return tasks.filter(t=>{
    const mine=t.assignee===uid || (t.assignee==='partner' && t.assignedBy!==uid);
    return (assignee==='all'||(assignee==='mine'?mine:!mine)) && (!priority||t.priority) &&
      (repeat==='any'||(t.repeat||'none')===repeat) && (includeDone||!t.done) &&
      (!term||`${t.title} ${t.note||''}`.toLocaleLowerCase().includes(term)) &&
      (view==='all'||!!term||taskGroup(t,today)!=='Scheduled');
  });
}

export const defaultPins = Object.freeze(['Restock','Baby','Recipes','Memories']);

export function chooseJournalPins(pins,tools) {
  return Array.isArray(pins) && pins.length===4 && new Set(pins).size===4 &&
    pins.every(name=>tools.includes(name)) ? [...pins] : [...defaultPins];
}

// The short Today list gives tasks, upcoming times and bills each a visible row.
export function journalToday(entries) {
  const firstOf = (...kinds) => entries.find(entry=>kinds.includes(entry.kind));
  const highlights = [firstOf('task'), firstOf('event','vaccine'), firstOf('bill')].filter(Boolean);
  return [...highlights,...entries.filter(entry=>!highlights.includes(entry))].slice(0,3);
}
export function noteMatch(note,items,query) {
  const term=termOf(query);
  if(!term)return {matches:true,item:null};
  const item=items.find(i=>i.noteId===note.id&&String(i.text).toLocaleLowerCase().includes(term))||null;
  return {matches:`${note.title} ${note.body||''}`.toLocaleLowerCase().includes(term)||!!item,item};
}
export function filterNotes(notes,items,{query='',type='all'}={}) {
  return sortedNotes(notes,items).filter(n=>(type==='all'||n.type===type)&&noteMatch(n,items,query).matches);
}
export function taskDaySummary(tasks,today=dayKey()) {
  const due=tasks.filter(t=>t.dueDate===today),done=due.filter(t=>t.done).length;
  return {total:due.length,done,remaining:due.length-done,percent:due.length?Math.round(done/due.length*100):0};
}
export function homeSavings(goals,entries) {
  const active=sortedSavingsGoals(goals.filter(g=>!g.removed));
  const goal=active.find(g=>!savingsTotal(g,entries).reached)||active[0]||null;
  return goal?{goal,...savingsTotal(goal,entries)}:null;
}
export function homeBill(plans,records,today=dayKey()) {
  const current=today.slice(0,7),candidates=[];
  for(const plan of plans){
    const own=records.filter(r=>r.billId===plan.id);
    const months=new Set([current,plan.startMonth,...(plan.schedules||[]).map(s=>s.fromMonth),...own.map(r=>r.month)]);
    // A run of paid-ahead months must still expose the next unpaid occurrence.
    for(const m of [...months])if(m&&m<'2100-12')months.add(shiftMonth(m+'-01',1).slice(0,7));
    for(const month of months){
      if(!month||month<current)continue;
      const bill=billForMonth(plan,month,own.find(r=>r.month===month));
      if(bill&&!bill.paid)candidates.push(bill);
    }
  }
  return candidates.sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id))[0]||null;
}
