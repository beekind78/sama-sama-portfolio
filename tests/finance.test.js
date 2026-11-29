import test from 'node:test';
import assert from 'node:assert/strict';
import {dayKey} from '../public/core.js';
import {
  financePeriod, currentFinanceMonth, validatePayCycleStart,
  validateBillPaymentDate, matchingBillExpense, cashFlowForPeriod, paidBillsForPeriod,
} from '../public/finance.js';

test('paid detail reconciles with cash flow by actual date, separately from billing month', () => {
  const payments = [
    {id:'water', paid:true, dueDate:'2026-11-01', paymentDate:'2026-10-24', amountSen:3500},
    {id:'phone', paid:true, dueDate:'2026-11-01', paymentDate:'2026-10-25', amountSen:5800},
    {id:'broadband', paid:true, dueDate:'2026-12-03', paymentDate:'2026-11-22', amountSen:11000, linkedExpenseId:'linked'},
    {id:'legacy', paid:true, dueDate:'2026-11-01', amountSen:1000},
    {id:'later', paid:true, dueDate:'2026-11-01', paymentDate:'2026-11-24', amountSen:4000},
    {id:'removed', paid:true, removed:true, paymentDate:'2026-11-20', amountSen:1000},
  ];
  const today='2026-11-23', cycle=financePeriod('cycle','2026-11');
  const visible=paidBillsForPeriod(payments,cycle,today);
  assert.deepEqual(visible.map(item=>item.id),['broadband','phone']);
  const flow=cashFlowForPeriod([],[{id:'linked',date:'2026-11-22',amountSen:11000}],payments,cycle,today);
  assert.equal(flow.paidBills,visible.reduce((sum,item)=>sum+item.amountSen,0));
  assert.equal(flow.expenses,0);
  assert.deepEqual(paidBillsForPeriod(payments,financePeriod('calendar','2026-10'),today).map(item=>item.id),['phone','water']);
});

test('pay cycles use the previous 25th and the next start as an exclusive end', () => {
  assert.deepEqual(financePeriod('cycle', '2026-11'), {
    mode:'cycle', month:'2026-11', start:'2026-10-25', endExclusive:'2026-11-25',
  });
  assert.deepEqual(financePeriod('cycle', '2027-01'), {
    mode:'cycle', month:'2027-01', start:'2026-12-25', endExclusive:'2027-01-25',
  });
  const before = dayKey(new Date('2026-11-24T15:59:59Z'));
  const after = dayKey(new Date('2026-11-24T16:00:00Z'));
  assert.equal(currentFinanceMonth('cycle', {}, before), '2026-11');
  assert.equal(currentFinanceMonth('cycle', {}, after), '2026-12');
  assert.equal(currentFinanceMonth('calendar', {}, after), '2026-11');
});

test('overrides move a shared boundary once and cannot cross neighboring starts', () => {
  const starts = {'2026-11':'2026-10-24', '2026-12':'2026-11-28'};
  assert.equal(validatePayCycleStart('2026-11', '2026-10-23', starts), '2026-10-23');
  for (const invalid of ['2026-09-25','2026-11-28','2026-11-29','2026-02-30','2026-10']) {
    assert.throws(() => validatePayCycleStart('2026-11', invalid, starts));
  }
  assert.equal(financePeriod('cycle', '2026-10', starts).endExclusive, '2026-10-24');
  assert.equal(financePeriod('cycle', '2026-11', starts).start, '2026-10-24');
  assert.equal(financePeriod('cycle', '2026-11', starts).endExclusive, '2026-11-28');
  assert.equal(financePeriod('cycle', '2026-12', starts).start, '2026-11-28');
  assert.equal(currentFinanceMonth('cycle', starts, '2026-10-24'), '2026-11');
  assert.equal(currentFinanceMonth('cycle', starts, '2026-11-25'), '2026-11');
  assert.equal(currentFinanceMonth('cycle', starts, '2026-11-28'), '2026-12');
});

test('calendar ignores cycle overrides and bounds the entire final supported month', () => {
  const starts = {'2027-01':'2026-12-23'};
  assert.deepEqual(financePeriod('calendar', '2027-01', starts), {
    mode:'calendar', month:'2027-01', start:'2027-01-01', endExclusive:'2027-02-01',
  });
  assert.equal(financePeriod('calendar', '2100-12').endExclusive, '2101-01-01');
  assert.equal(currentFinanceMonth('cycle', {}, '2100-12-31'), '2101-01');
  assert.equal(financePeriod('cycle', '2101-01').start, '2100-12-25');
  assert.equal(financePeriod('cycle', '2026-13'), null);
});

test('an invalid saved override set never causes overlapping pay cycles', () => {
  const starts = {'2026-11':'2026-11-30', '2026-12':'2026-11-24'};
  const november = financePeriod('cycle', '2026-11', starts);
  const december = financePeriod('cycle', '2026-12', starts);
  assert.equal(november.start, '2026-10-25');
  assert.equal(november.endExclusive, december.start);
  assert.ok(december.start < december.endExclusive);
});

test('actual payment dates allow backdating but reject future or invalid dates', () => {
  const today = '2026-11-22';
  assert.equal(validateBillPaymentDate('2026-10-30', today), '2026-10-30');
  assert.equal(validateBillPaymentDate(today, today), today);
  for (const invalid of [null,'','2026-11-23','2026-02-29','2026-1-01']) {
    assert.throws(() => validateBillPaymentDate(invalid, today), /date/i);
  }
});

test('a proposed Expense link requires date and amount equality and an active Expense', () => {
  const record = {id:'expense-a',date:'2026-11-22',amountSen:13975};
  assert.equal(matchingBillExpense(record, '2026-11-22', 13975), true);
  assert.equal(matchingBillExpense({...record,removed:true}, '2026-11-22', 13975), false);
  assert.equal(matchingBillExpense(record, '2026-11-23', 13975), false);
  assert.equal(matchingBillExpense(record, '2026-11-22', 13974), false);
  assert.equal(matchingBillExpense(record, '2026-11-22', '13975'), false);
});

test('pay-cycle totals include actual receipt and payment dates, excluding legacy and future payments', () => {
  const period = financePeriod('cycle', '2026-11');
  const income = [
    {date:'2026-10-24',amountSen:10000},
    {date:'2026-10-25',amountSen:200000},
    {date:'2026-11-24',amountSen:5000,removed:true},
    {date:'2026-11-25',amountSen:10000},
  ];
  const expenses = [
    {id:'food',date:'2026-10-29',amountSen:3000},
    {id:'removed',date:'2026-10-29',amountSen:5000,removed:true},
  ];
  const bills = [
    {billId:'due-later',paid:true,dueDate:'2026-12-03',paymentDate:'2026-11-03',amountSen:10000},
    {billId:'unpaid',paid:false,paymentDate:'2026-11-03',amountSen:5000},
    {billId:'legacy',paid:true,paidAt:Date.parse('2026-11-03T00:00:00Z'),amountSen:5000},
    {billId:'future',paid:true,paymentDate:'2026-11-24',amountSen:5000},
  ];
  assert.deepEqual(cashFlowForPeriod(income, expenses, bills, period, '2026-11-22'), {
    inflow:200000,expenses:3000,paidBills:10000,outflow:13000,net:187000,
  });
  assert.deepEqual(cashFlowForPeriod(income, expenses, bills, financePeriod('calendar','2026-11'), '2026-11-22'), {
    inflow:0,expenses:0,paidBills:10000,outflow:10000,net:-10000,
  });
});

test('confirmed bill links consume an Expense once even if its old-client date or amount drifts', () => {
  const expense = {id:'legacy-expense',date:'2026-11-30',amountSen:42000};
  const paid = {billId:'shared-bill',paid:true,paymentDate:'2026-10-30',amountSen:40000,linkedExpenseId:expense.id};
  const total = (period, bills, expenses=[expense]) => cashFlowForPeriod([], expenses, bills, period, '2026-12-01');
  const october = financePeriod('calendar','2026-10');
  const november = financePeriod('calendar','2026-11');
  assert.deepEqual(total(october,[paid]), {inflow:0,expenses:0,paidBills:40000,outflow:40000,net:-40000});
  assert.deepEqual(total(november,[paid]), {inflow:0,expenses:0,paidBills:0,outflow:0,net:0});
  assert.equal(total(november,[{...paid,paid:false}]).expenses, 42000);
  assert.equal(total(october,[paid],[{...expense,removed:true}]).paidBills, 40000);
  assert.equal(total(october,[paid],[]).paidBills, 40000);
  assert.equal(total(october,[paid,{...paid,billId:'separate-bill'}]).paidBills, 80000);
});
