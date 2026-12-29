import test from 'node:test';
import assert from 'node:assert/strict';
import {createSampleData} from '../public/demo-data.js';
import {restockQuickItems} from '../public/restock-batch.js';
import {dayKey} from '../public/core.js';
import {cashFlowForPeriod, currentFinanceMonth, financePeriod, paidBillsForPeriod, unpaidBillsForCycle} from '../public/finance.js';

test('the sample paid bill crosses two calendar months and reconciles inside its pay cycle', () => {
  for (const today of ['2026-11-20', '2026-11-29', '2027-01-01']) {
    const data = createSampleData(Date.parse(today + 'T04:00:00Z'));
    const cycle = financePeriod('cycle', currentFinanceMonth('cycle', {}, today));
    const [payment] = paidBillsForPeriod(data.billRecords, cycle, today);
    assert.equal(payment.paymentDate, cycle.start);
    assert.notEqual(payment.paymentDate.slice(0, 7), payment.dueDate.slice(0, 7));
    assert.equal(cashFlowForPeriod(data.income, data.expenses, data.billRecords, cycle, today).paidBills, payment.amountSen);
  }
});

test('the seed supplies a pinned message with chat on either side, and each reset gets fresh objects', () => {
  const now = Date.parse('2026-11-29T04:00:00Z');
  const draft = createSampleData(now);
  const pinned = draft.chatMessages.findIndex(message => message.pinned);
  assert.ok(pinned > 0 && pinned < draft.chatMessages.length - 1);
  draft.expenses.splice(0);
  assert.equal(createSampleData(now).expenses.length, 1);
});

test('the fresh bill-planning example reconciles to RM750 across calendar months', () => {
  for (const today of ['2026-11-25','2026-12-03','2026-12-24','2026-12-25','2027-01-01']) {
    const data = createSampleData(Date.parse(today + 'T04:00:00Z'));
    const cycle = financePeriod('cycle', currentFinanceMonth('cycle', {}, today));
    const {due,overdue,total} = unpaidBillsForCycle(data.bills,data.billRecords,cycle,today);
    const {net,outflow} = cashFlowForPeriod(data.income,data.expenses,data.billRecords,cycle,today);
    assert.deepEqual([...overdue,...due].map(bill=>bill.id),['sample-water','sample-rent']);
    assert.notEqual([...overdue,...due][0].month,[...overdue,...due][1].month);
    assert.deepEqual({outflow,total,estimate:net-total},{outflow:19420,total:45000,estimate:75000});
  }
});

const recordsKey = 'sama-sama-demo:records:v1';
const readRecords = () => JSON.parse(localStorage.getItem(recordsKey));

async function demoWithSavedRecords(now = Date.UTC(2026, 10, 29, 4)) {
  const values = new Map();
  globalThis.window ??= new EventTarget();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  const records = createSampleData(now);
  localStorage.setItem(recordsKey, JSON.stringify(records));
  const {createBackend} = await import('../public/demo-backend.js');
  return {createBackend, records};
}

test('a demo payment saves the original billing month and Undo returns the amount to unpaid', async () => {
  const now=Date.now(),today=dayKey(new Date(now)),cycle=financePeriod('cycle',currentFinanceMonth('cycle',{},today));
  const {createBackend,records}=await demoWithSavedRecords(now);
  const {due,overdue}=unpaidBillsForCycle(records.bills,records.billRecords,cycle,today);
  const water=[...overdue,...due].find(bill=>bill.id==='sample-water');
  const demo=await createBackend();
  const verify=(expectedOutflow,expectedUnpaid)=>{
    const data=readRecords();
    const {outflow,net}=cashFlowForPeriod(data.income,data.expenses,data.billRecords,cycle,today);
    const {total}=unpaidBillsForCycle(data.bills,data.billRecords,cycle,today);
    assert.deepEqual({outflow,total,estimate:net-total},{outflow:expectedOutflow,total:expectedUnpaid,estimate:75000});
  };
  const revision=await demo.markBill(water.id,water.month,true,'Maya',{planRevision:1,recordRevision:0},{paymentDate:today});
  const saved=readRecords().billRecords.find(bill=>bill.id===water.id+'__'+water.month);
  assert.equal(saved.paymentDate,today);
  verify(29420,35000);
  const reopened=await createBackend();
  await reopened.markBill(water.id,water.month,false,'Maya',revision);
  verify(19420,45000);
});

test('a reply survives reopening the demo and a retry keeps only one saved message', async () => {
  const {createBackend, records} = await demoWithSavedRecords();
  const source = records.chatMessages.find(message => message.senderId === 'adam');
  const demo = await createBackend();
  await demo.sendChat('test-reply', 'See you there!', null, source.id);
  await demo.sendChat('test-reply', 'See you there!', null, source.id);
  const reopened = await createBackend();
  assert.deepEqual(await reopened.getChat(source.id), source);
  assert.deepEqual((await reopened.getChat('test-reply')).reply, {
    messageId: source.id,
    senderId: 'adam',
    text: source.text,
    photo: false,
  });
  assert.equal(readRecords().chatMessages.filter(message => message.id === 'test-reply').length, 1);
  await assert.rejects(demo.sendChat('missing-target', 'Reply', null, 'missing'), /original message is unavailable/);
  assert.deepEqual(readRecords().expenses, records.expenses);
});

test('saved demo events keep overnight dates while timed and clear them when switched to all day', async () => {
  const {createBackend, records} = await demoWithSavedRecords();
  const demo = await createBackend();
  const event = {
    title: 'Airport pickup', date: '2026-12-31', endDate: '2027-01-01',
    type: 'Other', repeat: 'none', allDay: false, startTime: '23:45', endTime: '00:15',
  };
  await demo.saveEvent('test-overnight', event, null);
  const getEvent = () => readRecords().events.find(row => row.id === 'test-overnight');
  assert.equal(getEvent().endDate, '2027-01-01');
  await demo.saveEvent('test-overnight', {...event, allDay: true}, 1);
  assert.equal(getEvent().endTime, '');
  assert.equal(Object.hasOwn(getEvent(), 'endDate'), false);
  assert.deepEqual(readRecords().events.filter(row => row.id !== 'test-overnight'), records.events);
});

test('a Shopee purchase is saved once, survives reopening, and restores Money out on Undo', async () => {
  const now = Date.now(), today = dayKey(new Date(now));
  const {createBackend} = await demoWithSavedRecords(now);
  const locks = [];
  let pending = Promise.resolve();
  navigator.locks = {request(name, run) {
    locks.push(name);
    const operation = pending.then(run);
    pending = operation.catch(() => {});
    return operation;
  }};
  const demo = await createBackend();
  const id = 'added-shopee-item';
  await demo.saveRestock(id, {
    title: 'Sample storage box', link: 'https://shopee.com.my/search?keyword=storage+box',
    category: 'Other', quantity: '1', location: 'shopee',
  }, null);
  const purchase = {
    expenseId: 'recorded-purchase',
    input: {amount: '29.90', date: today, paidBy: 'adam', category: 'Household'},
  };
  const results = await Promise.allSettled([
    demo.saveShopeePurchase(id, 1, purchase),
    demo.saveShopeePurchase(id, 1, {...purchase, expenseId: 'second-attempt'}),
  ]);
  assert.deepEqual(results.map(result => result.status), ['fulfilled', 'rejected']);
  assert.equal(new Set(locks).size, 1);

  const getOutflow = () => {
    const {income, expenses, billRecords} = readRecords();
    const cycle = financePeriod('cycle', currentFinanceMonth('cycle', {}, today));
    return cashFlowForPeriod(income, expenses, billRecords, cycle, today).outflow;
  };
  const saved = readRecords();
  const item = saved.restock.find(row => row.id === id);
  assert.equal(item.boughtBy, 'adam');
  assert.equal(item.purchaseExpenseId, purchase.expenseId);
  assert.equal(saved.expenses.filter(row => row.title === 'Sample storage box').length, 1);
  assert.equal(getOutflow(), 22410);

  const reopened = await createBackend();
  assert.deepEqual(await reopened.undoShopeePurchase(id, item.revision), {removed: true});
  assert.equal(readRecords().restock.find(row => row.id === id).bought, false);
  assert.equal(readRecords().expenses.find(row => row.id === purchase.expenseId).removed, true);
  assert.equal(getOutflow(), 19420);
});

test('a matching Expense can be linked once and survives Undo without changes', async () => {
  const now = Date.now(), today = dayKey(new Date(now));
  const {createBackend, records} = await demoWithSavedRecords(now);
  const demo = await createBackend();
  const item = records.restock.find(row => row.id === 'sample-shopee-bag');
  assert.ok(item, 'a fresh demo has a Shopee example');
  await assert.rejects(demo.saveShopeePurchase(item.id, item.revision, {
    expenseId: 'duplicate',
    input: {amount: '84.20', date: today, paidBy: 'maya', category: 'Other'},
  }), /already has this date and amount/);
  assert.deepEqual(readRecords(), records);
  await demo.saveRestock('second-item', {
    title: 'Sample clips', link: 'https://shopee.com.my/search?keyword=clips',
    category: 'Other', quantity: '1', location: 'shopee',
  }, null);
  const expense = records.expenses[0];
  const matching = {expenseId: expense.id, expenseRevision: expense.revision};
  assert.deepEqual(await demo.saveShopeePurchase(item.id, item.revision, matching), {revision: 2, created: false});
  await assert.rejects(demo.saveShopeePurchase('second-item', 1, matching), /already linked/);
  assert.deepEqual(readRecords().expenses, records.expenses);
  assert.deepEqual(await demo.undoShopeePurchase(item.id, 2), {removed: false});
  assert.deepEqual(readRecords().expenses, records.expenses);
});

test('Undo keeps a generated purchase expense edited after the purchase', async () => {
  const today = dayKey();
  const {createBackend, records} = await demoWithSavedRecords(Date.now());
  const demo = await createBackend();
  const item = records.restock.find(row => row.id === 'sample-shopee-bag');
  const input = {amount: '29.90', date: today, paidBy: 'maya', category: 'Household'};
  await demo.saveShopeePurchase(item.id, 1, {expenseId: 'edited-expense', input});
  await demo.saveExpense('edited-expense', {...input, title: 'Bag for the picnic', amount: '31.90'}, 1);
  await assert.rejects(demo.undoShopeePurchase(item.id, 2), /expense changed or is linked to a paid bill/);
  assert.equal(readRecords().restock.find(row => row.id === item.id).bought, true);
  assert.deepEqual(await demo.undoShopeePurchase(item.id, 2, true), {removed: false});
  assert.equal(readRecords().expenses.find(row => row.id === 'edited-expense').amountSen, 3190);
});

test('an older demo gains the Shopee sample without overwriting saved records or restoring a removed sample', async () => {
  const now = Date.now();
  const {createBackend, records} = await demoWithSavedRecords(now);
  const older = {...records, restock: [{id: 'saved-item', title: 'Saved groceries'}]};
  delete older.shopeeSampleIncluded;
  localStorage.setItem(recordsKey, JSON.stringify(older));

  const reopenRestock = async () => {
    const demo = await createBackend();
    let unsubscribe;
    const rows = await new Promise(resolve => {
      [unsubscribe] = demo.subscribe((key, value) => {
        if (key === 'restock') resolve(value);
      });
    });
    unsubscribe();
    return rows;
  };
  const first = await reopenRestock();
  const sample = first.find(item => item.id === 'sample-shopee-bag');
  assert.equal(sample?.title, 'Foldable shopping bag');
  assert.deepEqual(first.filter(item => item.id !== sample.id), older.restock);

  const demo = await createBackend();
  await demo.saveRestock('added-item', {
    title: 'Another item', category: 'Kitchen', quantity: '1', location: 'existing',
  }, null);
  const saved = readRecords();
  assert.equal(saved.shopeeSampleIncluded, true);
  assert.deepEqual(saved.expenses, older.expenses);
  assert.deepEqual(saved.chatMessages, older.chatMessages);
  assert.equal((await reopenRestock()).filter(item => item.id === sample.id).length, 1);

  saved.restock = saved.restock.filter(item => item.id !== sample.id);
  localStorage.setItem(recordsKey, JSON.stringify(saved));
  assert.deepEqual(await reopenRestock(), saved.restock);
});

test('Restock parses Malay quantities and reviews one or more items before a batch write', async () => {
  const {createBackend} = await demoWithSavedRecords();
  const demo = await createBackend();
  const location = 'sample-weekly-shop';
  const parsed = restockQuickItems('kentang 1 biji, bawang merah 2 biji\nbawang putih 3 labu, beras 1,5 kg');
  assert.deepEqual(parsed, [
    {title: 'kentang', quantity: '1 biji'}, {title: 'bawang merah', quantity: '2 biji'},
    {title: 'bawang putih', quantity: '3 labu'}, {title: 'beras', quantity: '1,5 kg'},
  ]);
  assert.deepEqual(restockQuickItems('banana 1,'), [{title:'banana',quantity:'1'}]);
  assert.deepEqual(restockQuickItems('banana'), [{title:'banana',quantity:'1'}]);
  const entries = parsed.map((fields, i) => ({id: 'batch-' + i, input: {...fields, category: 'Kitchen'}}));
  await demo.saveRestockBatch(entries, location, 0);
  const data = readRecords();
  assert.equal(data.restockTrips.find(trip => trip.id === location).itemsRevision, 1);
  assert.deepEqual(data.restock.filter(item => item.id.startsWith('batch-')).map(item => ({
    title: item.title, quantity: item.quantity, category: item.category, tripId: item.tripId,
  })), parsed.map(item => ({...item, category:'Kitchen', tripId:location})));
  await demo.saveRestockBatch(entries, location, 0);
  await assert.rejects(demo.saveRestockBatch([{id:'duplicate',input:entries[0].input}], location, 1), /already in this list/);
  assert.deepEqual(readRecords(), data);
});

test('copying a remaining item preserves the past trip and a repeat cannot increase the list twice', async () => {
  const {createBackend, records} = await demoWithSavedRecords();
  const source = records.restock.find(item => item.id === 'sample-past-oats');
  const target = 'sample-weekly-shop';
  const entry = {id:'oats-copy', input:source, sourceId:source.id, sourceRevision:source.revision};
  const demo = await createBackend();
  await demo.saveRestockBatch([entry], target, 0, source.tripId);
  const reopened = await createBackend();
  await reopened.saveRestockBatch([entry], target, 0, source.tripId);
  const saved = readRecords();
  assert.deepEqual(saved.restock.filter(item => item.tripId === source.tripId), records.restock.filter(item => item.tripId === source.tripId));
  assert.equal(saved.restock.filter(item => item.tripId === target && item.title === 'Oats').length, 1);
  const rice = records.restock.find(item => item.id === 'sample-past-rice');
  await assert.rejects(reopened.saveRestockBatch([{
    id:'rice-copy', input:rice, sourceId:rice.id, sourceRevision:rice.revision,
  }], target, 1, source.tripId), /already in this list/);
  assert.deepEqual(readRecords(), saved);
});

test('a removed task cannot be completed and can be restored with its due date', async () => {
  const {createBackend, records} = await demoWithSavedRecords();
  const task = records.tasks[0], demo = await createBackend();
  const revision = await demo.setTaskRemoved(task.id, true, task.revision);
  const reopened = await createBackend();
  assert.equal(readRecords().tasks.find(row => row.id === task.id).removed, true);
  await assert.rejects(reopened.completeTask(task.id, true, 'Maya'), /no longer available/);
  await assert.rejects(reopened.setTaskRemoved(task.id, false, task.revision), /changed/);
  await reopened.setTaskRemoved(task.id, false, revision);
  const restored = readRecords().tasks.find(row => row.id === task.id);
  assert.deepEqual([restored.removed,restored.dueDate,restored.done],[false,task.dueDate,false]);
});
