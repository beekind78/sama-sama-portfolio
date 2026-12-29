import {addDays} from './calendar.js';
import {dayKey} from './core.js';
import {billSchedule} from './bills.js';
import {currentFinanceMonth, financePeriod} from './finance.js';
import {planChatSend} from './chat.js';

// Keep earlier demo edits and add this fixture once. Normal saves carry the
// marker so a visitor who removes the item can keep it out of the list.
export function withShopeeSample(data, now = Date.now()) {
  if (data.shopeeSampleIncluded) return data;
  const restock = data.restock ?? [];
  const sample = {
    id:'sample-shopee-bag', title:'Foldable shopping bag', category:'Other',
    quantity:'1', note:'', listKind:'shopee', tripId:null, bought:false,
    link:'https://shopee.com.my/search?keyword=foldable%20shopping%20bag',
    revision:1, createdBy:'maya', updatedBy:'maya', createdAt:now, updatedAt:now,
  };
  return {...data, shopeeSampleIncluded:true,
    restock:restock.some(item=>item.id===sample.id)?restock:[...restock,sample]};
}

export function withTripSamples(data, now = Date.now()) {
  if (data.restockSamplesIncluded) return data;
  const today = dayKey(new Date(now));
  const meta = {revision:1, createdBy:'maya', updatedBy:'maya', createdAt:now, updatedAt:now};
  const active = {...meta, id:'sample-weekly-shop', title:'Weekly shop', date:today,
    place:'', archived:false, itemsRevision:0};
  const past = {...meta, id:'sample-past-shop', title:'Last week’s shop', date:addDays(today,-7),
    place:'', archived:true, itemsRevision:0};
  const items = [
    {id:'sample-weekly-rice', title:'Rice', quantity:'1 bag', tripId:active.id},
    {id:'sample-past-rice', title:'Rice', quantity:'1 bag', tripId:past.id},
    {id:'sample-past-oats', title:'Oats', quantity:'2 packs', tripId:past.id},
    {id:'sample-past-eggs', title:'Eggs', quantity:'1 tray', tripId:past.id, bought:true, boughtBy:'maya', boughtAt:now-7*86400000},
  ].map(item=>({...meta, category:'Kitchen', note:'', link:'', listKind:'trip', bought:false,...item}));
  const appendMissing = (saved, additions)=>[...saved,...additions.filter(item=>!saved.some(row=>row.id===item.id))];
  return {...data, restockSamplesIncluded:true,
    restock:appendMissing(data.restock??[],items), restockTrips:appendMissing(data.restockTrips??[],[active,past])};
}

export function createSampleData(now = Date.now()) {
  const today = dayKey(new Date(now));
  const cycle = financePeriod('cycle', currentFinanceMonth('cycle', {}, today));
  const dueDate = `${cycle.month}-03`;
  const meta = {revision: 1, createdBy: 'maya', updatedBy: 'maya', createdAt: now, updatedAt: now};
  const bill = {title: 'Home internet', note: '', amountSen: 11000, repeat: 'monthly', anchorDay: 3};
  const oneTimeBill = (id, title, amountSen, due) => {
    const month = due.slice(0, 7);
    const fields = {title, note: '', amountSen, repeat: 'none', anchorDay: Number(due.slice(-2))};
    return {...meta, id, startMonth: month, schedules: [billSchedule(fields, month)]};
  };
  const chat = [
    ['adam', 'Can you meet me outside the café? I saved us a table.'],
    ['maya', 'Yep, I’ll bring the picnic list.'],
    ['adam', 'The clinic moved us to 5:15. I saved it in Calendar.'],
    ['adam', 'Can you grab the baby bag on your way out?'],
    ['maya', 'It’s already by the door. See you soon.'],
    ['adam', 'Also, I picked up iced coffee ☕'],
    ['maya', 'On my way!'],
  ].map(([sender, text], index) => ({
    ...planChatSend(null, sender, text),
    id: `sample-chat-${index}`,
    createdAt: now - (index < 2 ? 1440 + 2 - index : 24 - index) * 60_000,
    ...(index === 2 ? {pinned: true, pinnedBy: 'maya', pinRevision: 1, pinnedAt: now - 600_000} : {}),
    ...(sender === 'maya' && index < 6 ? {readBy: 'adam', readRevision: 1, readAt: now - 500_000} : {}),
  }));

  return withTripSamples(withShopeeSample({
    space: {relationshipStart: '2023-06-10'},
    profiles: [{id: 'maya', name: 'Maya'}, {id: 'adam', name: 'Adam'}],
    tasks: [
      {...meta, id: 'plants', seriesId: 'plants', title: 'Water the plants', dueDate: today, assignee: 'maya', assignedBy: 'maya', repeat: 'none', done: false, priority: false, note: ''},
      {...meta, id: 'picnic', seriesId: 'picnic', title: 'Pack the picnic tote', dueDate: addDays(today, 1), assignee: 'adam', assignedBy: 'maya', repeat: 'none', done: false, priority: false, note: ''},
    ],
    events: [{...meta, id: 'clinic', title: 'Clinic visit', date: addDays(today, 1), type: 'Appointment', repeat: 'none', allDay: false, startTime: '17:15', endTime: '17:45', place: 'Sample clinic', note: '', cancelled: false}],
    // RM1,394.20 received less the RM194.20 already recorded leaves RM1,200.00.
    income: [{...meta, id: 'salary', title: 'Monthly salary', amountSen: 139420, date: cycle.start, receivedBy: 'maya', note: '', removed: false}],
    expenses: [{...meta, id: 'groceries', title: 'Groceries', amountSen: 8420, date: today, category: 'Food', paidBy: 'maya', note: '', removed: false}],
    bills: [
      {...meta, id: 'internet', startMonth: cycle.month, schedules: [{fromMonth: cycle.month, ...bill}]},
      oneTimeBill('sample-water', 'Sample water bill', 10000, cycle.start),
      oneTimeBill('sample-rent', 'Sample rent', 35000, addDays(cycle.endExclusive, -1)),
    ],
    billRecords: [{...meta, ...bill, id: `internet__${cycle.month}`, billId: 'internet', month: cycle.month, dueDate, paymentDate: cycle.start, paid: true, paidBy: 'maya', paidName: 'Maya', paidAt: now}],
    notes: [{...meta, id: 'picnic-note', title: 'Picnic checklist', body: 'Saturday at the park, if the weather holds.', type: 'checklist', pinned: true, removed: false}],
    noteItems: [
      {...meta, id: 'cups', noteId: 'picnic-note', text: 'Pack cups and napkins', done: false, removed: false},
      {...meta, id: 'mat', noteId: 'picnic-note', text: 'Find the picnic mat', done: true, removed: false},
    ],
    chatMessages: chat,
    restock: [],
    restockTrips: [], restockShortcuts: [],
    wishes: [], savingsGoals: [], savingsEntries: [], recipes: [], memories: [], albums: [],
    baby: {}, babyLogs: [], babyGrowth: [], babyVaccines: [], babyMilestones: [], babyDocuments: [],
  }, now), now);
}
