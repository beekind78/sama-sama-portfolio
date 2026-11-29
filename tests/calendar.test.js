import test from 'node:test';
import assert from 'node:assert/strict';
import {eventDuration, eventEndDate, eventsInRange, googleCalendarLink, shiftEventEnd, validateEvent} from '../public/calendar.js';

const event = {
  title: 'Airport pickup', date: '2026-12-31', startTime: '23:45', endTime: '00:15',
  endDate: '2027-01-01', type: 'Other', repeat: 'none', allDay: false,
};

test('moving a timed event preserves the default or chosen duration across midnight', () => {
  assert.deepEqual(shiftEventEnd(event.date, '15:30'), {endDate: event.date, endTime: '16:30'});
  const duration = eventDuration(event.date, event.startTime, event.endDate, event.endTime);
  assert.equal(duration, 30);
  assert.deepEqual(shiftEventEnd('2028-02-29', '23:45', duration), {endDate: '2028-03-01', endTime: '00:15'});
});

test('same-day events still load and validate without an end date', () => {
  const {endDate, ...oldEvent} = {...event, startTime: '11:00', endTime: '11:30'};
  assert.equal(eventEndDate(oldEvent), oldEvent.date);
  assert.equal(Object.hasOwn(validateEvent(oldEvent), 'endDate'), false);
  assert.throws(() => validateEvent({...event, endDate: event.date}), /end time/);
  assert.throws(() => validateEvent({...event, endTime: '23:46'}), /24 hours/);
  assert.equal(Object.hasOwn(validateEvent({...event, allDay: true}), 'endDate'), false);
});

test('overnight events occupy both days unless they end exactly at midnight', () => {
  assert.equal(eventsInRange([event], event.date, event.date).length, 1);
  assert.equal(eventsInRange([event], event.endDate, event.endDate).length, 1);
  assert.equal(eventsInRange([event], event.date, event.endDate).length, 1);
  assert.equal(eventsInRange([{...event, endTime: '00:00'}], event.endDate, event.endDate).length, 0);
  assert.equal(
    new URL(googleCalendarLink(event, event.date)).searchParams.get('dates'),
    '20261231T154500Z/20261231T161500Z',
  );
});
