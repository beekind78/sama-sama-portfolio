import {dayKey, safeError, validDate} from './core.js';
import {shiftMonth} from './calendar.js';
import {validateExpense} from './expenses.js';

export const groceryMethods = {cash:'Cash', credit:'Credit card', none:'No purchase'};
const hasPaidBill = (state, id) =>
  state.billRecords.some(bill => bill.paid && bill.linkedExpenseId === id);

export const groceryTripOwnsExpense = (trip, id) => !!id && !trip?.removed && trip?.groceryPayment?.expenseId === id;
export const expenseHasGroceryTrip = (trips, id) => trips.some(trip => groceryTripOwnsExpense(trip,id));

function usedByAnotherPurchase(state, id, tripId) {
  return state.restockTrips.some(trip => trip.id !== tripId && groceryTripOwnsExpense(trip,id)) ||
    state.restock.some(item => item.bought && item.purchaseExpenseId === id);
}

export function groceryFields(trip, input, today = dayKey()) {
  if (!Object.hasOwn(groceryMethods, input.method)) throw safeError('Choose a payment method.');
  if (input.method === 'none') {
    if (!validDate(input.date) || input.date > today) throw safeError('Choose today or an earlier trip date.');
    return {method:'none',date:input.date,amountSen:0,paidBy:null};
  }
  const title = ('Groceries · ' + trip.title).slice(0, 160);
  const {date, amountSen, paidBy} = validateExpense({...input, title, category:'Food'}, today);
  return {method:input.method, date, amountSen, paidBy};
}

export function groceryMatches(state, trip, fields) {
  return state.expenses.filter(expense => !expense.removed && expense.date === fields.date &&
    expense.amountSen === fields.amountSen && expense.paidBy === fields.paidBy).map(expense => ({
    expense,
    available:!hasPaidBill(state, expense.id) && !usedByAnotherPurchase(state, expense.id, trip.id),
  }));
}

export function groceryExpenseEffect(state, trip) {
  const payment = trip.groceryPayment;
  const expense = state.expenses.find(entry => entry.id === payment?.expenseId && !entry.removed);
  if (!expense) return {expense:null, canReplace:false};
  const canReplace = payment.expenseCreated && expense.revision === payment.expenseRevision &&
    !hasPaidBill(state, expense.id) && !usedByAnotherPurchase(state, expense.id, trip.id);
  return {expense, canReplace};
}

function checkedTrip(state, id, revision) {
  const trip = state.restockTrips.find(entry => entry.id === id && !entry.removed);
  if (!trip || trip.revision !== revision) throw safeError('This trip changed. Reopen it and review the latest total.');
  return trip;
}

const audit = (actor, now) => ({updatedBy:actor.uid, updatedAt:now});

function removeExpense(expense, actor, now) {
  Object.assign(expense, {
    removed:true, removedBy:actor.uid, removedName:actor.name, removedAt:now,
    revision:expense.revision+1, ...audit(actor, now),
  });
}

export function changeGroceryPayment(state, id, revision, request, actor, now) {
  const trip = checkedTrip(state, id, revision);
  const previous = trip.groceryPayment ?? null;
  const current = groceryExpenseEffect(state, trip);
  const fields = request.input ? groceryFields(trip, request.input, dayKey(new Date(now))) : null;
  if (fields && fields.method !== 'none' && !state.profiles.some(profile => profile.id === fields.paidBy)) throw safeError('Choose a connected profile.');

  let payment = fields ? {...fields, expenseId:null, expenseCreated:false, expenseRevision:null} : null;
  let nextExpense = null;
  let updatesCurrent = false;
  const changes = [];
  if (fields?.method === 'cash') {
    const matches = groceryMatches(state, trip, fields);
    if (request.linkId) {
      const target = matches.find(({expense}) => expense.id === request.linkId);
      const ownLink = target?.expense.id === current.expense?.id;
      if (!target || (!target.available && !ownLink) || target.expense.revision !== request.linkRevision) {
        throw safeError('This Expense changed or is already used. Reopen the total and choose a matching Expense.');
      }
      payment = {...payment, expenseId:target.expense.id,
        expenseCreated:ownLink && previous.expenseCreated,
        expenseRevision:ownLink ? previous.expenseRevision : target.expense.revision};
    } else {
      if (current.expense && !current.canReplace) {
        throw safeError('This trip already links to a saved Expense. Edit that record first, then link the matching Expense here.');
      }
      const approved = request.approvedMatches ?? [];
      updatesCurrent = current.canReplace;
      const samePayment = updatesCurrent && matches.some(({expense}) => expense.id === current.expense.id);
      if (!samePayment && matches.some(({expense}) => expense.id !== current.expense?.id && !approved.includes(expense.id))) {
        throw safeError('A matching Expense already exists. Link it or confirm this is a separate purchase.');
      }
      const expenseId = updatesCurrent ? current.expense.id : request.newExpenseId;
      if (!expenseId || (!updatesCurrent && state.expenses.some(entry => entry.id === expenseId))) {
        throw safeError('This Expense is already saved. Review the trip before trying again.');
      }
      const expenseFields = {
        title:('Groceries · ' + trip.title).slice(0, 160), category:'Food',
        date:fields.date, amountSen:fields.amountSen, paidBy:fields.paidBy,
      };
      const identical = updatesCurrent && Object.entries(expenseFields).every(([key, value]) => current.expense[key] === value);
      if (!identical) {
        nextExpense = updatesCurrent
          ? {...current.expense, ...expenseFields, revision:current.expense.revision+1, ...audit(actor, now)}
          : {...expenseFields, id:expenseId, note:'', removed:false, removedBy:null, removedName:null, removedAt:null,
            revision:1, createdBy:actor.uid, createdAt:now, ...audit(actor, now)};
      }
      payment = {...payment, expenseId, expenseCreated:true,
        expenseRevision:nextExpense?.revision ?? current.expense.revision};
    }
  }

  const detaches = current.expense && current.expense.id !== payment?.expenseId;
  if (detaches && !current.canReplace && !request.keepPreviousExpense) {
    throw safeError('Review the linked Expense and confirm it should stay in Finance.');
  }
  if (detaches && current.canReplace) {
    changes.push({id:current.expense.id, before:{...current.expense}, expectedRevision:current.expense.revision+1});
    removeExpense(current.expense, actor, now);
  }
  if (nextExpense) {
    changes.push({id:nextExpense.id, before:updatesCurrent ? {...current.expense} : null, expectedRevision:nextExpense.revision});
    if (updatesCurrent) Object.assign(current.expense, nextExpense);
    else state.expenses.push(nextExpense);
  }
  Object.assign(trip,{groceryPayment:payment, revision:revision+1, ...audit(actor, now)});
  return {id, revision:trip.revision, previous, changes};
}

export function finishGroceryTrip(state, id, revision, itemsRevision, request, actor, now) {
  const trip = checkedTrip(state, id, revision);
  if (trip.archived || (trip.itemsRevision ?? 0) !== itemsRevision) {
    throw safeError('This trip or its list changed. Reopen it and check the latest items before finishing.');
  }
  if (!request.input) throw safeError('Record the trip total before finishing.');
  const previousArchive = {
    archived: false,
    archivedBy: trip.archivedBy ?? null,
    archivedAt: trip.archivedAt ?? null,
  };
  const token = changeGroceryPayment(state, id, revision, request, actor, now);
  Object.assign(trip, {archived:true, archivedBy:actor.uid, archivedAt:now});
  return {...token, previousArchive, itemsRevision};
}

export function undoGroceryPayment(state, token, actor, now) {
  const trip = checkedTrip(state, token.id, token.revision);
  if (token.previousArchive && (trip.itemsRevision ?? 0) !== token.itemsRevision) {
    throw safeError('The trip list changed after finishing. Reopen it to review the latest items.');
  }
  const payment = token.previous ? {...token.previous} : null;
  const changes = token.changes.map(change => ({
    ...change, entry:state.expenses.find(expense => expense.id === change.id),
  }));
  if (changes.some(({entry,expectedRevision}) => !entry || entry.revision !== expectedRevision ||
    hasPaidBill(state, entry.id) || usedByAnotherPurchase(state, entry.id, trip.id))) {
    throw safeError('An Expense changed after saving. Open the trip total to review it.');
  }
  for (const {entry,before} of changes) {
    if (before) {
      Object.assign(entry,{removedBy:null,removedName:null,removedAt:null,...before,revision:entry.revision+1,...audit(actor, now)});
      if (payment?.expenseId === entry.id && payment.expenseCreated) payment.expenseRevision = entry.revision;
    } else {
      removeExpense(entry, actor, now);
    }
  }
  Object.assign(trip,{groceryPayment:payment, ...token.previousArchive, revision:trip.revision+1, ...audit(actor, now)});
}

export function groceryHistory(trips, today = dayKey()) {
  const current = today.slice(0,7)+'-01';
  const months = Array.from({length:6}, (_, i) => ({
    month:shiftMonth(current,i-5).slice(0,7), cash:0, credit:0, total:0, trips:[],
  }));
  const byMonth = new Map(months.map(month => [month.month, month]));
  for (const trip of trips) {
    const payment = trip.groceryPayment;
    if (trip.removed || !payment || !validDate(payment.date) || payment.date > today ||
        !['cash','credit'].includes(payment.method) || !Number.isSafeInteger(payment.amountSen) || payment.amountSen <= 0) continue;
    const summary = byMonth.get(payment.date.slice(0,7));
    if (!summary) continue;
    summary[payment.method] += payment.amountSen;
    summary.total += payment.amountSen;
    summary.trips.push(trip);
  }
  for (const month of months) month.trips.sort((a,b) => b.groceryPayment.date.localeCompare(a.groceryPayment.date));
  return months;
}
