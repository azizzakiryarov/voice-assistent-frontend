import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { addUnsaved, readFocus, readUnsaved, removeUnsaved, writeFocus } from './focusStorage.js';

const DAY = 24 * 60 * 60 * 1000;
const session = (todoId, daysAgo) => ({ todoId, startedAt: new Date(Date.now() - daysAgo * DAY).toISOString(), minutes: 25 });

function useStorage({ isBlocked }) {
  const stored = new Map();
  const blocked = () => { throw new Error('blocked'); };
  globalThis.window = {
    localStorage: isBlocked ? { getItem: blocked, setItem: blocked, removeItem: blocked } : {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: key => stored.delete(key),
    },
  };
}

afterEach(() => {
  delete globalThis.window;
});

test('ett pass finns kvar även när webbläsaren inte låter appen spara något', () => {
  useStorage({ isBlocked: true });
  const finished = session(7, 0);
  writeFocus({ todoId: 7, phase: 'work' });
  addUnsaved(finished);
  assert.deepEqual(readFocus(), { todoId: 7, phase: 'work' });
  assert.deepEqual(readUnsaved(), [finished]);

  useStorage({ isBlocked: false });
  removeUnsaved(finished);
  writeFocus(null);
  assert.deepEqual(readUnsaved(), []);
  assert.equal(readFocus(), null);
});

test('samma pass väntar en gång, och ett som ingen har hämtat på en månad försvinner', () => {
  useStorage({ isBlocked: false });
  const recent = session(1, 2);
  addUnsaved(session(2, 31));
  addUnsaved(recent);
  addUnsaved(recent);
  assert.deepEqual(readUnsaved(), [recent]);
});
