import test from 'node:test';
import assert from 'node:assert/strict';
import {createSampleData} from '../public/demo-data.js';
import {cashFlowForPeriod, currentFinanceMonth, financePeriod, paidBillsForPeriod} from '../public/finance.js';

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

const recordsKey = 'sama-sama-demo:records:v1';
const readRecords = () => JSON.parse(localStorage.getItem(recordsKey));

async function demoWithSavedRecords() {
  const values = new Map();
  globalThis.window ??= new EventTarget();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  const records = createSampleData(Date.UTC(2026, 10, 29, 4));
  localStorage.setItem(recordsKey, JSON.stringify(records));
  const {createBackend} = await import('../public/demo-backend.js');
  return {createBackend, records};
}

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
