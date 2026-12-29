import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenTasks, groupTasks, withChosen } from './tasks.js';

const DAY = '2027-03-04';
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
