import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventsOn, timeOn } from './calendar.js';

const event = (title, start, end, allDay = false) => ({ title, start: `${start}:00`, end: `${end}:00`, allDay });
const titles = (events) => events.map(({ title }) => title);

test('en händelse visas på alla dagar som den pågår', () => {
  const trip = event('resa', '2027-03-04T22:00', '2027-03-06T10:00');
  const days = ['2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07'];

  assert.deepEqual(days.filter(day => eventsOn([trip], day).length), ['2027-03-04', '2027-03-05', '2027-03-06']);
  assert.deepEqual(timeOn(trip, '2027-03-04'), { start: trip.start, end: null });
  assert.equal(timeOn(trip, '2027-03-05'), null);
  assert.deepEqual(timeOn(trip, '2027-03-06'), { start: null, end: trip.end });
});

test('något som slutar vid midnatt hör inte till nästa dag', () => {
  const evening = event('kväll', '2027-03-04T22:00', '2027-03-05T00:00');
  const holiday = event('helgdag', '2027-03-04T00:00', '2027-03-05T00:00', true);

  assert.deepEqual(titles(eventsOn([evening, holiday], '2027-03-04')), ['kväll', 'helgdag']);
  assert.deepEqual(eventsOn([evening, holiday], '2027-03-05'), []);
  assert.deepEqual(timeOn(evening, '2027-03-04'), { start: evening.start, end: evening.end });
  assert.equal(timeOn(holiday, '2027-03-04'), null);
});

test('en påminnelse utan längd visas på sin dag, också vid midnatt', () => {
  const reminder = event('påminnelse', '2027-03-04T00:00', '2027-03-04T00:00');

  assert.equal(eventsOn([reminder], '2027-03-03').length, 0);
  assert.equal(eventsOn([reminder], '2027-03-04').length, 1);
  assert.deepEqual(timeOn(reminder, '2027-03-04'), { start: reminder.start, end: reminder.end });
});
