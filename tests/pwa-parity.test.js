import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createSampleData, withTripSamples} from '../public/demo-data.js';
import {createBabyTimer, babyTimerClock} from '../public/baby-timer.js';
import {babyLogTitle, babyTodayTotals, validateBabyLog} from '../public/baby.js';
import {groceryHistory} from '../public/groceries.js';
import {savingsAssetTotal} from '../public/savings-assets.js';
import {parseStatementLines} from '../public/statement-import.js';
import {dayKey} from '../public/core.js';

const recordsKey = 'sama-sama-demo:records:v1';
const readRecords = () => JSON.parse(localStorage.getItem(recordsKey));

async function demoWithSavedRecords(now = Date.UTC(2026, 10, 29, 4)) {
  const values = new Map();
  globalThis.window ??= new EventTarget();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {onLine: true}});
  const records = createSampleData(now);
  localStorage.setItem(recordsKey, JSON.stringify(records));
  const {createBackend} = await import('../public/demo-backend.js');
  return {createBackend, records};
}

test('Baby breast sessions retain both sides and Today totals include bottle and pumped milk', () => {
  const now = Date.parse('2026-11-29T04:00:00Z');
  const profile = {name: 'Mika', birthDate: '2026-09-01'};
  const breast = validateBabyLog({
    kind: 'feed', feedType: 'breast', startedAt: now - 30_000,
    leftMs: 180_000, rightMs: 240_000,
  }, profile, now);
  const pump = validateBabyLog({
    kind: 'pump', startedAt: now - 15_000, amountMl: '75.5', pumpSide: 'both',
  }, profile, now);
  const bottle = validateBabyLog({
    kind: 'feed', feedType: 'expressed', startedAt: now - 10_000, amountMl: '90',
  }, profile, now);
  assert.equal(pump.amountMl, 75.5);
  assert.equal(babyLogTitle(pump), 'Pumping');
  assert.equal(breast.leftMs, 180_000);
  assert.equal(breast.rightMs, 240_000);
  assert.deepEqual(babyTodayTotals([breast, pump, bottle], now), {
    feeds: 2, diapers: 0, sleepMs: 0, bottleMl: 90, pumpedMl: 75.5,
  });
  assert.throws(() => validateBabyLog({kind: 'pump', startedAt: now, amountMl: '0'}, profile, now), /positive amount/);
  assert.throws(() => validateBabyLog({kind: 'pump', startedAt: now, amountMl: '50', pumpSide: 'centre'}, profile, now), /Choose Left, Right or Both/);
});

test('fresh portfolio sample includes a fictional Baby profile and valid pump-side history', () => {
  const now = Date.parse('2026-11-29T04:00:00Z');
  const data = createSampleData(now);
  assert.equal(data.baby.name, 'Mika');
  assert.equal(dayKey(new Date(data.babyLogs.find(log => log.id === 'sample-baby-pump').startedAt)), dayKey(new Date(now)));
  const pump = data.babyLogs.find(log => log.id === 'sample-baby-pump');
  assert.equal(validateBabyLog(pump, data.baby, now).pumpSide, 'both');
  assert.deepEqual(babyTodayTotals(data.babyLogs, now), {
    feeds: 1, diapers: 1, sleepMs: 0, bottleMl: 0, pumpedMl: 75,
  });
});

test('breastfeeding timer switches sides, pauses, and restores its local draft', () => {
  let now = 100_000;
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
  const timer = createBabyTimer(storage, 'maya', () => now);
  timer.press('left', () => 'session-1');
  now += 90_000;
  timer.press('right', () => 'unused');
  now += 60_000;
  const draft = timer.pause();
  assert.deepEqual({left:draft.left,right:draft.right,active:draft.active}, {left:90_000,right:60_000,active:null});
  assert.equal(babyTimerClock(timer.duration('left')), '1:30');
  const restored = createBabyTimer(storage, 'maya', () => now + 30_000);
  assert.deepEqual({id:restored.value.id,left:restored.duration('left'),right:restored.duration('right')}, {
    id:'session-1',left:90_000,right:60_000,
  });
});

test('cash grocery totals add one Expense, credit-card totals do not, and Undo reopens a finished trip', async () => {
  const now = Date.UTC(2026, 10, 29, 4), today = dayKey(new Date(now));
  const {createBackend, records} = await demoWithSavedRecords(now);
  records.restockTrips.push(
    {id:'cash-test',title:'Market run',date:today,archived:false,revision:1,itemsRevision:0},
    {id:'card-test',title:'Card shop',date:today,archived:false,revision:1,itemsRevision:0},
  );
  localStorage.setItem(recordsKey, JSON.stringify(records));
  const demo = await createBackend();
  const originalCount = records.expenses.length;
  const cash = await demo.finishGroceryTrip('cash-test', 1, 0, {
    newExpenseId:'cash-trip-expense',
    input:{method:'cash',date:today,amount:'12.50',paidBy:'maya'},
  });
  let saved = readRecords();
  assert.equal(saved.restockTrips.find(row => row.id === 'cash-test').archived, true);
  assert.equal(saved.expenses.length, originalCount + 1);
  assert.deepEqual(
    [saved.expenses.at(-1).title, saved.expenses.at(-1).amountSen, saved.expenses.at(-1).category],
    ['Groceries · Market run', 1250, 'Food'],
  );
  await demo.undoGroceryPayment(cash);
  saved = readRecords();
  assert.equal(saved.restockTrips.find(row => row.id === 'cash-test').archived, false);
  assert.equal(saved.restockTrips.find(row => row.id === 'cash-test').groceryPayment, null);
  assert.equal(saved.expenses.find(row => row.id === 'cash-trip-expense').removed, true);

  const card = await demo.saveGroceryPayment('card-test', 1, {
    newExpenseId:'card-trip-expense',
    input:{method:'credit',date:today,amount:'45.90',paidBy:'adam'},
  });
  saved = readRecords();
  assert.equal(saved.expenses.length, originalCount + 1);
  assert.equal(saved.restockTrips.find(row => row.id === 'card-test').groceryPayment.method, 'credit');
  await demo.undoGroceryPayment(card);
  assert.equal(readRecords().restockTrips.find(row => row.id === 'card-test').groceryPayment, null);
});

test('the sample chart separates cash and card and the old fixture migration preserves visitor-edited items', () => {
  const now = Date.UTC(2026, 10, 29, 4), today = dayKey(new Date(now));
  const fresh = createSampleData(now);
  const chart = groceryHistory(fresh.restockTrips, today);
  assert.equal(chart.at(-1).cash, 8420);
  assert.equal(chart.at(-1).trips[0].groceryPayment.expenseId, 'groceries');
  const cardMonth = dayKey(new Date(now - 35 * 86_400_000)).slice(0, 7);
  assert.equal(chart.find(month => month.month === cardMonth).credit, 13760);

  const old = structuredClone(fresh);
  delete old.grocerySamplesIncluded;
  const trip = old.restockTrips.find(row => row.id === 'sample-weekly-shop');
  delete trip.groceryPayment;
  old.restock = old.restock.filter(row => row.id !== 'sample-weekly-rice');
  const migrated = withTripSamples(old, now);
  assert.equal(migrated.restockTrips.find(row => row.id === trip.id).groceryPayment.expenseId, 'groceries');
  assert.deepEqual(migrated.restock, old.restock);
  assert.equal(withTripSamples(migrated, now), migrated);
});

test('Savings assets keep balance history and do not add ledger expenses', async () => {
  const now = Date.UTC(2026, 10, 29, 4), today = dayKey(new Date(now));
  const {createBackend, records} = await demoWithSavedRecords(now);
  const demo = await createBackend();
  const initialExpenses = structuredClone(records.expenses);
  assert.equal(savingsAssetTotal(records.savingsAssets), 485230);
  await demo.saveSavingsAsset('test-cash', 'balance-one', {
    name:'Cash envelope',type:'Cash',holder:'maya',balance:'25.00',date:today,
  }, true);
  await demo.saveSavingsAsset('test-cash', 'balance-two', {balance:'30.00',date:today}, false);
  const saved = readRecords();
  const asset = saved.savingsAssets.find(row => row.id === 'test-cash');
  assert.equal(asset.balances.length, 2);
  assert.equal(savingsAssetTotal(saved.savingsAssets), 488230);
  assert.deepEqual(saved.expenses, initialExpenses);
});

test('statement parser suggests only dated debits and keeps transaction review editable', async () => {
  const rows = parseStatementLines([
    {text:'28 Nov 2026',y:10,height:12},
    {text:'DUITNOW QR RESTORANALICORNER -RM 5.00',y:40,height:14},
    {text:'CASHBACK RM 2.00',y:72,height:14},
  ], '2026-11-29');
  assert.deepEqual(rows.map(row => ({date:row.date,amount:row.amount,category:row.category})), [
    {date:'2026-11-28',amount:'5.00',category:'Other'},
  ]);
  const statement = await readFile(new URL('../public/statement-import.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(statement, /Check each row before saving/);
  assert.match(statement, /workerPath: new URL\('worker\.min\.js', assets\)\.href/);
  assert.match(html, /worker-src 'self'/);
  assert.doesNotMatch(html, /connect-src[^;]*https:/);
});

test('the v1.37.9 service worker caches local Baby and OCR assets for the portfolio demo', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const worker = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(app, /const APP_VERSION='1\.37\.9'/);
  assert.match(worker, /const VERSION='1\.37\.9'/);
  for (const file of [
    'baby-log.css','baby-timer.js','groceries.js','savings-assets.js',
    'statement-import.css','statement-import.js','ocr/eng.traineddata.gz',
    'ocr/tesseract-core-lstm.wasm.js','ocr/tesseract.esm.min.js','ocr/worker.min.js',
  ]) assert.ok(worker.includes(`'${file}'`), `${file} is cached by the demo service worker`);
});
