import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRIVATE, presetArea } from './areas.js';

test('the person has to choose as soon as one item looks like work', () => {
  assert.equal(presetArea([{ category: 'SCHOOL' }, { category: 'WORK' }]), null);
  assert.equal(presetArea([{ category: 'SCHOOL' }, { category: null }]), PRIVATE);
  assert.equal(presetArea([]), PRIVATE);
});
