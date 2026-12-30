// Kept on the device, so that a session survives a reload and a phone without network.
// Only ids and times are kept, never what the task is about.

const FOCUS = 'voice-assistant-focus';
const LENGTH = 'voice-assistant-focus-minutes';
const UNSAVED = 'voice-assistant-focus-unsaved';
const KEEP_UNSAVED_MS = 30 * 24 * 60 * 60 * 1000;

// Used when the browser doesn't let the app store anything. It then lasts until the page is closed.
const memory = new Map();

const read = (key) => {
  if (memory.has(key)) return memory.get(key);
  try {
    return JSON.parse(window.localStorage.getItem(key));
  } catch {
    return null;
  }
};

const write = (key, value) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
};

export const readFocus = () => read(FOCUS);
export const writeFocus = (focus) => write(FOCUS, focus);

export const readLength = () => read(LENGTH);
export const writeLength = (minutes) => write(LENGTH, minutes);

// Finished sessions that the server doesn't have yet. They stay after a logout, until their owner is back.
export const readUnsaved = () => read(UNSAVED) ?? [];
export const removeUnsaved = (session) => {
  write(UNSAVED, readUnsaved().filter(({ startedAt }) => startedAt !== session.startedAt));
};
export const addUnsaved = (session) => {
  const oldest = Date.now() - KEEP_UNSAVED_MS; // the task can be gone, or the person never comes back
  removeUnsaved(session);
  write(UNSAVED, [...readUnsaved().filter(({ startedAt }) => Date.parse(startedAt) > oldest), session]);
};

// Tells when another tab has changed the session. Returns a function that stops it.
export const onFocusChangedElsewhere = (listener) => {
  const listen = (event) => (event.key === FOCUS || event.key === null) && listener();
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
};
