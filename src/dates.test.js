import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays, dayToEnd, isTimeToEndDay, mondayOf, weekNumber, weekOf, weekToEnd, weekToPlan,
} from './dates.js';
import { groupTasks } from './tasks.js';

test('dagar räknas rätt över årsskifte och sommartid', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-27', 1), '2027-03-28');
  assert.equal(addDays('2027-03-28', 1), '2027-03-29');
  assert.equal(addDays('2027-11-01', -1), '2027-10-31');
});

test('den som är uppe sent avslutar dagen som var', () => {
  assert.equal(dayToEnd(new Date('2027-01-01T03:59:00')), '2026-12-31');
  assert.equal(dayToEnd(new Date('2027-01-01T04:00:00')), '2027-01-01');
  assert.deepEqual(
    ['13:59', '14:00', '23:59', '03:59', '04:00'].map(time => isTimeToEndDay(new Date(`2027-01-01T${time}:00`))),
    [false, true, true, true, false]
  );
});

test('veckan börjar på den dag som språket är vant vid', () => {
  assert.deepEqual([weekOf('2027-01-03', 'sv-SE')[0], weekOf('2027-01-03', 'sv-SE')[6]], ['2026-12-28', '2027-01-03']);
  assert.equal(weekOf('2027-01-03', 'en-US')[0], '2027-01-03');
});

test('veckonummer följer svensk standard', () => {
  assert.deepEqual(
    ['2026-12-28', '2027-01-03', '2027-01-04', '2027-12-31', '2025-12-29'].map(weekNumber),
    [53, 53, 1, 52, 1]
  );
});

test('uppgifter hamnar i rätt grupp, med tidigaste datum först', () => {
  const task = (id, dueDate, completed = false) => ({ id, dueDate, completed });
  const groups = groupTasks([
    task('utan datum', null),
    task('nästa vecka', '2027-01-06'),
    task('i morgon', '2027-01-01'),
    task('i dag', '2026-12-31'),
    task('i går', '2026-12-30'),
    task('förra veckan', '2026-12-24'),
    task('klar i går', '2026-12-30', true),
  ], '2026-12-31');

  const ids = Object.fromEntries(Object.entries(groups).map(([name, tasks]) => [name, tasks.map(({ id }) => id)]));
  assert.deepEqual(ids, {
    overdue: ['förra veckan', 'i går'],
    today: ['i dag'],
    tomorrow: ['i morgon'],
    later: ['nästa vecka', 'utan datum'],
    done: ['klar i går'],
  });
});

test('en vecka känns igen på sin måndag, vilken dag veckan än börjar på', () => {
  // 7 March 2027 is a Sunday: the last day of the week in Sweden and the first one in the USA.
  assert.deepEqual(['2027-03-01', '2027-03-04', '2027-03-07'].map(day => mondayOf(day, 'sv')), Array(3).fill('2027-03-01'));
  assert.deepEqual(['2027-03-06', '2027-03-07'].map(day => mondayOf(day, 'en-US')), ['2027-03-01', '2027-03-08']);
});

test('i slutet av veckan planeras nästa, och i början ser man tillbaka på den förra', () => {
  const week = ['01', '02', '03', '04', '05', '06', '07'].map(day => `2027-03-${day}`);
  const [previous, current, next] = ['2027-02-22', '2027-03-01', '2027-03-08'];
  assert.deepEqual(week.map(day => weekToPlan(day, 'sv')), [...Array(5).fill(current), next, next]);
  assert.deepEqual(week.map(day => weekToEnd(day, 'sv')), [previous, previous, ...Array(5).fill(current)]);
});
