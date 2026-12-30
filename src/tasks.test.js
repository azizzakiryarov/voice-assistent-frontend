import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chosenForWeek, chosenTasks, groupTasks, tasksToChooseFrom, withChosen, withChosenForWeek,
} from './tasks.js';

const DAY = '2027-03-04';
const MONDAY = '2027-03-01';
const NEXT_MONDAY = '2027-03-08';
const task = (id, values) => ({ id, completed: false, dueDate: DAY, priority: null, ...values });
const ids = (tasks) => tasks.map(({ id }) => id);

test('the chosen tasks of the day come first in their order, and the others keep theirs', () => {
  const tasks = [task(1), task(2, { priority: 2 }), task(3), task(4, { priority: 1 })];
  assert.deepEqual(ids(groupTasks(tasks, DAY).today), [4, 2, 1, 3]);
});

test('tasks from a backend without priorities keep their order', () => {
  const tasks = [task(1, { priority: undefined }), task(2, { priority: undefined })];
  assert.deepEqual(ids(groupTasks(tasks, DAY).today), [1, 2]);
  assert.deepEqual(chosenTasks(tasks, DAY), []);
});

test('a done task keeps its place among the chosen, and other days are left out', () => {
  const tasks = [
    task(1, { priority: 2 }),
    task(2, { priority: 1, completed: true }),
    task(3),
    task(4, { priority: 1, dueDate: '2027-03-03' }),
  ];
  assert.deepEqual(ids(chosenTasks(tasks, DAY)), [2, 1]);
});

test('a new choice replaces the old one and leaves other days alone', () => {
  const tasks = [
    task(1, { priority: 1 }),
    task(2),
    task(3, { dueDate: '2027-03-05', priority: 1 }),
    task(4, { dueDate: '2027-03-05', priority: 2 }),
  ];
  const chosen = [task(4, { priority: 1 }), task(2, { priority: 2 })];
  const after = withChosen(tasks, chosen, DAY);
  assert.deepEqual(ids(chosenTasks(after, DAY)), [4, 2]);
  assert.equal(after[0].priority, null);
  assert.deepEqual(after[2], tasks[2]);
});

test('the most important tasks of the week come first to choose from, and only once', () => {
  const tasks = [
    task(1),
    task(2, { chosenWeek: MONDAY, weekPriority: 2 }),
    task(3, { chosenWeek: MONDAY, weekPriority: 1, dueDate: '2027-03-09' }),
    task(4, { chosenWeek: MONDAY, weekPriority: 3, completed: true }),
    task(5, { chosenWeek: NEXT_MONDAY, weekPriority: 1 }),
    task(6, { completed: true, priority: 1 }),
  ];
  const sections = tasksToChooseFrom(tasks, DAY, MONDAY, [tasks[5]]);
  assert.deepEqual(sections.map(([title, group]) => [title, ids(group)]), [
    ['week.title', [3, 2]],
    ['nav.today', [1, 5]],
    ['tasks.groups.done', [6]],
  ]);
});

test('a task that comes along to the next week leaves this one, and the others stay', () => {
  const tasks = [
    task(1, { chosenWeek: MONDAY, weekPriority: 1 }),
    task(2, { chosenWeek: MONDAY, weekPriority: 2, completed: true }),
    task(3, { chosenWeek: NEXT_MONDAY, weekPriority: 1 }),
  ];
  const after = withChosenForWeek(tasks, [task(1, { chosenWeek: NEXT_MONDAY, weekPriority: 1 })], NEXT_MONDAY);
  assert.deepEqual(ids(chosenForWeek(after, NEXT_MONDAY)), [1]);
  assert.deepEqual(ids(chosenForWeek(after, MONDAY)), [2]);
  assert.equal(after[2].chosenWeek, null);
});
