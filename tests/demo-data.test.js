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
