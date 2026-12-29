// Kept on the device, so that a session survives a reload and a phone without network.
// Only ids and times are kept, never what the task is about.

const FOCUS = 'voice-assistant-focus';
const LENGTH = 'voice-assistant-focus-minutes';
const UNSAVED = 'voice-assistant-focus-unsaved';

const read = (key) => {
  try {
    return JSON.parse(window.localStorage.getItem(key));
  } catch {
    return null; // localStorage can be unavailable in private contexts.
  }
};

const write = (key, value) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The session then lasts until the page is closed.
  }
};

export const readFocus = () => read(FOCUS);
export const writeFocus = (focus) => write(FOCUS, focus);

export const readLength = () => read(LENGTH);
export const writeLength = (minutes) => write(LENGTH, minutes);

export const readUnsaved = () => read(UNSAVED) ?? [];
export const removeUnsaved = (session) => {
  write(UNSAVED, readUnsaved().filter(({ startedAt }) => startedAt !== session.startedAt));
};
export const addUnsaved = (session) => {
  removeUnsaved(session);
  write(UNSAVED, [...readUnsaved(), session]);
};

export const clearFocus = () => {
  write(FOCUS, null);
  write(UNSAVED, null);
};
