import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChangeQueue } from './changeQueue.js';

const controlled = () => {
  let finish;
  const promise = new Promise((resolve, reject) => { finish = { resolve, reject }; });
  return { promise, ...finish };
};
const nextTurn = () => new Promise(resolve => setImmediate(resolve));

test('changes to one task wait for each other, also after a failure, but not for other tasks', async () => {
  const changes = createChangeQueue();
  const started = [];
  const first = controlled();
  const failing = changes.save(1, () => { started.push('first'); return first.promise; });
  const second = changes.save(1, async () => { started.push('second'); return 'saved'; });
  await changes.save(2, async () => { started.push('other task'); });
  assert.deepEqual(started, ['first', 'other task']);

  first.reject(new Error('offline'));
  await assert.rejects(failing, /offline/);
  assert.equal(await second, 'saved');
});

test('a change to several tasks waits for each of them, and they wait for it', async () => {
  const changes = createChangeQueue();
  const started = [];
  const first = controlled();
  const several = controlled();
  changes.save(1, () => { started.push('first'); return first.promise; });
  changes.save([1, 2], () => { started.push('several'); return several.promise; });
  const last = changes.save(2, async () => { started.push('last'); });
  await nextTurn();
  assert.deepEqual(started, ['first']);

  first.resolve();
  await nextTurn();
  assert.deepEqual(started, ['first', 'several']);

  several.resolve();
  await last;
  assert.deepEqual(started, ['first', 'several', 'last']);
});

test('a list is read after the changes are saved, and again if something was changed meanwhile', async () => {
  const changes = createChangeQueue();
  const change = controlled();
  const reads = [];
  changes.save(1, () => change.promise);
  const list = changes.read(async () => {
    reads.push(reads.length + 1);
    if (reads.length === 1) changes.save(1, async () => {});
    return `list ${reads.length}`;
  });
  await nextTurn();
  assert.deepEqual(reads, []);

  change.resolve();
  assert.equal(await list, 'list 2');
});
