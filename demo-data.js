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
  const today = dayKey(new Date(now));
  if (data.restockSamplesIncluded) {
    if (data.grocerySamplesIncluded) return data;
    // Upgrade the original synthetic trip without recreating any items a visitor
    // may have removed. Link only the untouched sample expense with an exact match.
    const trips = data.restockTrips ?? [];
    const sampleTrip = trips.find(trip => trip.id === 'sample-weekly-shop' &&
      trip.title === 'Weekly shop' && !trip.removed && !trip.groceryPayment);
    const sampleExpense = data.expenses?.find(expense => expense.id === 'groceries' &&
      !expense.removed && expense.amountSen === 8420 && expense.paidBy === 'maya' &&
      expense.date === sampleTrip?.date);
    const restockTrips = sampleTrip && sampleExpense
      ? trips.map(trip => trip === sampleTrip ? {...trip, groceryPayment:{
          method:'cash', date:sampleExpense.date, amountSen:sampleExpense.amountSen,
          paidBy:sampleExpense.paidBy, expenseId:sampleExpense.id,
          expenseCreated:false, expenseRevision:sampleExpense.revision,
        }} : trip)
      : trips;
    return {...data, grocerySamplesIncluded:true, restockTrips};
  }
  const meta = {revision:1, createdBy:'maya', updatedBy:'maya', createdAt:now, updatedAt:now};
  const active = {...meta, id:'sample-weekly-shop', title:'Weekly shop', date:today,
    place:'', archived:false, itemsRevision:0,groceryPayment:{method:'cash',date:today,amountSen:8420,paidBy:'maya',expenseId:'groceries',expenseCreated:false,expenseRevision:1}};
  const past = {...meta, id:'sample-past-shop', title:'Last week’s shop', date:addDays(today,-7),
    place:'', archived:true, itemsRevision:0};
  const cardTrip = {...meta,id:'sample-card-shop',title:'Weekend groceries',date:addDays(today,-35),place:'Sample market',archived:true,itemsRevision:0,
    groceryPayment:{method:'credit',date:addDays(today,-35),amountSen:13760,paidBy:'maya',expenseId:null,expenseCreated:false,expenseRevision:null}};
  const items = [
    {id:'sample-weekly-rice', title:'Rice', quantity:'1 bag', tripId:active.id},
    {id:'sample-past-rice', title:'Rice', quantity:'1 bag', tripId:past.id},
    {id:'sample-past-oats', title:'Oats', quantity:'2 packs', tripId:past.id},
    {id:'sample-past-eggs', title:'Eggs', quantity:'1 tray', tripId:past.id, bought:true, boughtBy:'maya', boughtAt:now-7*86400000},
  ].map(item=>({...meta, category:'Kitchen', note:'', link:'', listKind:'trip', bought:false,...item}));
  const appendMissing = (saved, additions)=>[...saved,...additions.filter(item=>!saved.some(row=>row.id===item.id))];
  return {...data, restockSamplesIncluded:true, grocerySamplesIncluded:true,
    restock:appendMissing(data.restock??[],items), restockTrips:appendMissing(data.restockTrips??[],[active,past,cardTrip])};
}

export function createSampleData(now = Date.now()) {
  const today = dayKey(new Date(now));
  const babyBirthDate = addDays(today, -74);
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
    wishes: [], savingsAssets: [
      {id:'sample-bank',name:'Everyday account',type:'Bank account',holder:'maya',revision:1,createdBy:'maya',createdAt:now,updatedBy:'maya',updatedAt:now,balances:[{id:'sample-bank-balance',date:today,balanceSen:128450,recordedAt:now,order:1}]},
      {id:'sample-asb',name:'Family savings',type:'ASB',holder:'shared',revision:1,createdBy:'maya',createdAt:now,updatedBy:'maya',updatedAt:now,balances:[{id:'sample-asb-balance',date:today,balanceSen:356780,recordedAt:now,order:1}]},
    ], savingsGoals: [], savingsEntries: [], recipes: [], memories: [], albums: [],
    // Synthetic Baby records make the selected pumping and Today workflows
    // visible in the public portfolio demo without using household data.
    baby: {name:'Mika',birthDate:babyBirthDate,activeSleepId:null,earliestLogDate:today,logRevision:3,revision:1,createdBy:'maya',updatedBy:'maya',createdAt:now,updatedAt:now},
    babyLogs: [
      {...meta,id:'sample-baby-feed',kind:'feed',startedAt:now-45*60*1000,endedAt:null,feedType:'breast',leftMs:7*60*1000,rightMs:5*60*1000,amountMl:null,diaperType:null,note:'',removed:false,createdBy:'maya',updatedBy:'maya'},
      {...meta,id:'sample-baby-pump',kind:'pump',startedAt:now-20*60*1000,endedAt:null,feedType:null,leftMs:null,rightMs:null,pumpSide:'both',amountMl:75,diaperType:null,note:'Sample pumping log',removed:false,createdBy:'maya',updatedBy:'maya'},
      {...meta,id:'sample-baby-diaper',kind:'diaper',startedAt:now-2*60*60*1000,endedAt:null,feedType:null,leftMs:null,rightMs:null,amountMl:null,diaperType:'wet',note:'',removed:false,createdBy:'adam',updatedBy:'adam'},
    ], babyGrowth: [], babyVaccines: [], babyMilestones: [], babyDocuments: [],
  }, now), now);
}
