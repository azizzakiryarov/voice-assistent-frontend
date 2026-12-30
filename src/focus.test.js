import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, clock, finish, newFocus, pause, start, timeLeft } from './focus.js';

const MINUTE = 60000;
const NOW = Date.parse('2027-03-04T08:00:00.000Z');
const working = start(newFocus(7, 30), NOW);

test('pausen stoppar tiden, och passet fortsätter där det var', () => {
  const paused = pause(working, NOW + 10 * MINUTE);
  assert.equal(timeLeft(paused, NOW + 60 * MINUTE), 20 * MINUTE);
  assert.equal(advance(paused, NOW + 60 * MINUTE).focus, paused);

  const resumed = start(paused, NOW + 60 * MINUTE);
  assert.equal(resumed.startedAt, NOW);
  assert.equal(timeLeft(resumed, NOW + 61 * MINUTE), 19 * MINUTE);
});

test('när tiden är ute räknas passet och vilan börjar', () => {
  assert.equal(advance(working, NOW + 30 * MINUTE - 1).focus, working);

  const { focus, session } = advance(working, NOW + 31 * MINUTE);
  assert.deepEqual(session, { todoId: 7, startedAt: '2027-03-04T08:00:00.000Z', minutes: 30 });
  assert.equal(focus.phase, 'rest');
  assert.equal(timeLeft(focus, NOW + 31 * MINUTE), 4 * MINUTE);
  assert.deepEqual(advance(focus, NOW + 36 * MINUTE), { focus: newFocus(7, 30) });
});

test('ett pass som tog slut medan appen var stängd räknas, och öppnas inte igen nästa dag', () => {
  const { focus, session } = advance(working, NOW + 24 * 60 * MINUTE);
  assert.equal(session.minutes, 30);
  assert.equal(focus, null);
});

test('ett pass som avslutas tidigt räknas med tiden som gått', () => {
  assert.equal(finish(working, NOW + 12.5 * MINUTE).session.minutes, 13);
  assert.equal(finish(working, NOW + 1000).session.minutes, 1);
  assert.equal(finish(pause(working, NOW + 20 * MINUTE), NOW + 50 * MINUTE).session.minutes, 20);
});

test('klockan visar hela tiden från början och noll först när tiden är ute', () => {
  assert.deepEqual(clock(30 * MINUTE), { minutes: 30, seconds: 0 });
  assert.deepEqual(clock(90 * 1000 - 1), { minutes: 1, seconds: 30 });
  assert.deepEqual(clock(1), { minutes: 0, seconds: 1 });
  assert.deepEqual(clock(0), { minutes: 0, seconds: 0 });
});
