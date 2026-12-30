import { useCallback, useEffect, useRef, useState } from 'react';
import { LENGTHS, advance, finish, isRunning, newFocus, pause, start, timeLeft } from './focus';
import {
  addUnsaved, onFocusChangedElsewhere, readFocus, readLength, readUnsaved, removeUnsaved, writeFocus, writeLength,
} from './focusStorage';

const DEFAULT_LENGTH = 30;
const TICK_MS = 250;
const RETRY_MS = 60000;
// The task has just been removed or the session is impossible, so sending it again would not help.
const HOPELESS = [400, 404];

const wholeSeconds = (focus) => (focus ? Math.ceil(timeLeft(focus, Date.now()) / 1000) * 1000 : 0);
const isWorking = (focus) => focus?.phase === 'work' || focus?.phase === 'paused';

// tasks is null until the person's tasks are known. saveSession sends a finished session to the server
// and fails if it is not saved.
export function useFocus({ tasks, saveSession, onSaveFailed }) {
  const [focus, setFocus] = useState(readFocus);
  const [isShown, setIsShown] = useState(true);
  const [left, setLeft] = useState(() => wholeSeconds(focus)); // changes once a second, not at every tick
  const current = useRef(focus); // the latest, also for something that has waited for the server
  const latest = useRef({});
  const saving = useRef({ isSaving: false, hasWarned: false, retry: null });
  const isReady = tasks !== null;

  useEffect(() => {
    latest.current = { tasks, saveSession, onSaveFailed };
  });

  const show = useCallback((next) => {
    current.current = next;
    setLeft(wholeSeconds(next));
    setFocus(next);
  }, []);

  const change = useCallback((next) => {
    show(next);
    writeFocus(next?.phase === 'ready' ? null : next);
  }, [show]);

  // A phone that has just woken up is often not online yet, so a session waits on the device until it is saved.
  const saveAll = useCallback(async () => {
    const state = saving.current;
    if (state.isSaving) return;
    state.isSaving = true;
    clearTimeout(state.retry);
    // Someone else can have used the app on this device. Their sessions wait for them.
    const nextUnsaved = () => readUnsaved().find(({ todoId }) => latest.current.tasks?.some(({ id }) => id === todoId));
    try {
      for (let session = nextUnsaved(); session; session = nextUnsaved()) {
        try {
          await latest.current.saveSession(session);
        } catch (error) {
          if (!HOPELESS.includes(error.response?.status)) throw error;
        }
        removeUnsaved(session);
      }
      state.hasWarned = false;
    } catch (error) {
      console.error('Failed to save a focus session:', error);
      if (!state.hasWarned) latest.current.onSaveFailed();
      state.hasWarned = true;
      state.retry = setTimeout(saveAll, RETRY_MS);
    } finally {
      state.isSaving = false;
    }
  }, []);

  const count = useCallback((session) => {
    addUnsaved(session);
    saveAll();
  }, [saveAll]);

  useEffect(() => {
    if (!isReady) return undefined;
    const state = saving.current;
    const saveWhenPossible = () => document.visibilityState === 'visible' && saveAll();
    saveWhenPossible();
    window.addEventListener('online', saveWhenPossible);
    document.addEventListener('visibilitychange', saveWhenPossible);
    return () => {
      clearTimeout(state.retry);
      window.removeEventListener('online', saveWhenPossible);
      document.removeEventListener('visibilitychange', saveWhenPossible);
    };
  }, [isReady, saveAll]);

  // Without this, a session that was paused or stopped here would go on and be counted in another tab.
  useEffect(() => onFocusChangedElsewhere(() => show(readFocus())), [show]);

  useEffect(() => {
    if (!isReady || !isRunning(focus)) return undefined;
    const tick = () => {
      setLeft(wholeSeconds(focus));
      const next = advance(focus, Date.now());
      if (next.focus === focus) return;
      if (next.session) count(next.session);
      change(next.focus);
      setIsShown(true);
    };
    tick();
    const timer = setInterval(tick, TICK_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [isReady, focus, count, change]);

  const finishSession = () => {
    const next = finish(current.current, Date.now());
    count(next.session);
    return next.focus;
  };

  return {
    focus,
    left,
    isShown: Boolean(focus) && isShown,
    // One session at a time: if one is going on, it is shown instead. A rest doesn't stop another task.
    open: (todoId) => {
      const { phase, todoId: earlier } = current.current ?? {};
      if (!phase || phase === 'ready' || (phase === 'rest' && earlier !== todoId)) {
        const saved = readLength();
        change(newFocus(todoId, LENGTHS.includes(saved) ? saved : DEFAULT_LENGTH));
      }
      setIsShown(true);
    },
    // A session that has started goes on although it is not shown.
    hide: () => (current.current?.phase === 'ready' ? change(null) : setIsShown(false)),
    setLength: (minutes) => {
      writeLength(minutes);
      change(newFocus(current.current.todoId, minutes));
    },
    start: () => change(start(current.current, Date.now())),
    pause: () => change(pause(current.current, Date.now())),
    finish: () => change(finishSession()),
    cancel: () => change(null),
    // The task is done or gone. Time worked on a finished task is counted.
    endFor: (todoId, isDone) => {
      if (current.current?.todoId !== todoId) return;
      if (isDone && isWorking(current.current)) finishSession();
      change(null);
    },
    // The task can have been removed on another device. Only a list from the server can tell.
    keepOnlyFor: (loadedTasks) => {
      const todoId = current.current?.todoId;
      if (todoId && !loadedTasks.some(({ id }) => id === todoId)) change(null);
    },
  };
}
