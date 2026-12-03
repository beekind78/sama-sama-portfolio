import {dayKey, safeError, validDate} from './core.js';
import {billsForMonth} from './bills.js';

// The calendar stores dates through 2100. The last seven days can belong to
// the pay cycle named January 2101, even though their own dates are in 2100.
const firstMonth = '1900-01';
const lastCycleMonth = '2101-01';
const isMonth = month => typeof month === 'string' && validDate(month + '-01');
const isCycleMonth = month => isMonth(month) || month === lastCycleMonth;

function shiftMonth(month, step) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + step);
  return date.toISOString().slice(0, 7);
}

function defaultCycleStart(month) {
  return shiftMonth(month, -1) + '-25';
}

function cycleStart(month, starts) {
  return starts[month] ?? defaultCycleStart(month);
}

function betweenNeighbors(month, date, starts) {
  // Keep the first supported date covered by the first named cycle.
  if (month === firstMonth && date > firstMonth + '-01') return false;
  return date > cycleStart(shiftMonth(month, -1), starts)
    && date < cycleStart(shiftMonth(month, 1), starts);
}

function savedCycleStarts(overrides) {
  const starts = Object.fromEntries(Object.entries(overrides ?? {})
    .filter(([month, date]) => isCycleMonth(month) && validDate(date)));
  // A malformed saved map must not make the same day appear in two cycles.
  return Object.entries(starts).every(([month, date]) => betweenNeighbors(month, date, starts))
    ? starts
    : {};
}

export function validatePayCycleStart(month, date, overrides = {}) {
  if (!isCycleMonth(month) || !validDate(date)) throw safeError('Choose a valid pay cycle start date.');
  const starts = savedCycleStarts(overrides);
  if (!betweenNeighbors(month, date, starts)) {
    throw safeError('Choose a start date between the previous and next pay cycle starts.');
  }
  return date;
}

export function financePeriod(mode, month, overrides = {}) {
  if (mode === 'calendar' && isMonth(month)) {
    return {mode, month, start:month + '-01', endExclusive:shiftMonth(month, 1) + '-01'};
  }
  if (mode !== 'cycle' || !isCycleMonth(month)) return null;
  const starts = savedCycleStarts(overrides);
  return {mode, month, start:cycleStart(month, starts), endExclusive:cycleStart(shiftMonth(month, 1), starts)};
}

export function currentFinanceMonth(mode, overrides = {}, today = dayKey()) {
  if (!validDate(today)) throw safeError('Choose a valid date for Finance.');
  let month = today.slice(0, 7);
  if (mode !== 'cycle') return month;
  const starts = savedCycleStarts(overrides);
  while (today < cycleStart(month, starts)) month = shiftMonth(month, -1);
  while (today >= cycleStart(shiftMonth(month, 1), starts)) month = shiftMonth(month, 1);
  return month;
}

export function validateBillPaymentDate(value, today = dayKey()) {
  if (!validDate(value) || value > today) {
    throw safeError('Choose the actual payment date, today or earlier.');
  }
  return value;
}

const isAmount = value => Number.isSafeInteger(value) && value > 0;

export function matchingBillExpense(expense, paymentDate, amountSen) {
  return !!expense && !expense.removed && validDate(paymentDate) && isAmount(amountSen)
    && expense.date === paymentDate && expense.amountSen === amountSen;
}

const isConfirmedPayment = (bill, today) => bill.paid === true && !bill.removed
  && validDate(bill.paymentDate) && bill.paymentDate <= today && isAmount(bill.amountSen);

const withinPeriod = (date, period) => date >= period.start && date < period.endExclusive;

export function unpaidBillsForCycle(plans, records, period, today = dayKey()) {
  const due = [], overdue = [];
  let total = 0;
  if (period?.mode !== 'cycle' || !validDate(today) || !withinPeriod(today, period)) {
    return {due, overdue, total};
  }
  const previousMonthStart = shiftMonth(today.slice(0, 7), -1) + '-01';
  const firstDueDate = period.start < previousMonthStart ? period.start : previousMonthStart;
  const activePlans = plans.filter(plan => !plan.removed);
  for (let month = firstDueDate.slice(0, 7); month + '-01' < period.endExclusive; month = shiftMonth(month, 1)) {
    for (const bill of billsForMonth(activePlans, records, month)) {
      if (bill.paid || bill.removed || !validDate(bill.dueDate) || !isAmount(bill.amountSen)
          || bill.dueDate < firstDueDate || bill.dueDate >= period.endExclusive) continue;
      const group = bill.dueDate < today ? overdue : due;
      group.push(bill);
      total += bill.amountSen;
    }
  }
  return {due, overdue, total};
}

export function paidBillsForPeriod(billRecords, period, today = dayKey()) {
  if (!period || !validDate(today)) return [];
  return billRecords.filter(bill => isConfirmedPayment(bill, today) && withinPeriod(bill.paymentDate, period))
    .sort((left, right) => right.paymentDate.localeCompare(left.paymentDate)
      || (left.title || '').localeCompare(right.title || ''));
}

export function cashFlowForPeriod(income, expenses, billRecords, period, today = dayKey()) {
  const empty = {inflow:0, expenses:0, paidBills:0, outflow:0, net:0};
  if (!period || !validDate(today)) return empty;
  const inPeriod = date => validDate(date) && date <= today && withinPeriod(date, period);

  const payments = billRecords.filter(bill => isConfirmedPayment(bill, today));
  // Suppress links across all dates. An older client might have edited the
  // Expense after linking; the confirmed bill snapshot stays authoritative.
  const linkedExpenseIds = new Set(payments.map(bill => bill.linkedExpenseId)
    .filter(id => typeof id === 'string' && id));
  const sumEntries = entries => entries.reduce((sum, entry) =>
    !entry.removed && inPeriod(entry.date) && isAmount(entry.amountSen) ? sum + entry.amountSen : sum, 0);

  const inflow = sumEntries(income);
  const directExpenses = sumEntries(expenses.filter(expense => !linkedExpenseIds.has(expense.id)));
  const paidBills = payments.reduce((sum, bill) => withinPeriod(bill.paymentDate, period) ? sum + bill.amountSen : sum, 0);
  const outflow = directExpenses + paidBills;
  return {inflow, expenses:directExpenses, paidBills, outflow, net:inflow - outflow};
}
