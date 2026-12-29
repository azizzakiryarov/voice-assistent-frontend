import { useCallback, useEffect, useRef, useState } from 'react';
import { LENGTHS, advance, finish, isRunning, newFocus, pause, start, timeLeft } from './focus';
import {
  addUnsaved, clearFocus, readFocus, readLength, readUnsaved, removeUnsaved, writeFocus, writeLength,
} from './focusStorage';

const DEFAULT_LENGTH = 30;
const TICK_MS = 250;
// The task is gone or the session is impossible, so sending it again would not help.
const HOPELESS = [400, 404];

const wholeSeconds = (focus) => (focus ? Math.ceil(timeLeft(focus, Date.now()) / 1000) * 1000 : 0);

// saveSession sends a finished session to the server and fails if it is not saved.
export function useFocus({ isSignedIn, saveSession, onSaveFailed }) {
  const [focus, setFocus] = useState(readFocus);
  const [isShown, setIsShown] = useState(true);
  const [left, setLeft] = useState(() => wholeSeconds(focus)); // changes once a second, not at every tick
  const callbacks = useRef({});
  const isSaving = useRef(false);

  useEffect(() => {
    callbacks.current = { saveSession, onSaveFailed };
  });

  const change = (next) => {
    setLeft(wholeSeconds(next));
    setFocus(next);
    writeFocus(next?.phase === 'ready' ? null : next);
  };

  // A phone that has just woken up is often not online yet, so a session waits on the device until it is saved.
  const saveAll = useCallback(async () => {
    if (isSaving.current) return;
    isSaving.current = true;
    try {
      for (let [session] = readUnsaved(); session; [session] = readUnsaved()) {
        try {
          await callbacks.current.saveSession(session);
        } catch (error) {
          if (!HOPELESS.includes(error.response?.status)) throw error;
        }
        removeUnsaved(session);
      }
    } catch (error) {
      console.error('Failed to save a focus session:', error);
      callbacks.current.onSaveFailed();
    } finally {
      isSaving.current = false;
    }
  }, []);

  const count = useCallback((session) => {
    addUnsaved(session);
    saveAll();
  }, [saveAll]);

  useEffect(() => {
    if (!isSignedIn) return undefined;
    const saveWhenPossible = () => document.visibilityState === 'visible' && saveAll();
    saveWhenPossible();
    window.addEventListener('online', saveWhenPossible);
    document.addEventListener('visibilitychange', saveWhenPossible);
    return () => {
      window.removeEventListener('online', saveWhenPossible);
      document.removeEventListener('visibilitychange', saveWhenPossible);
    };
  }, [isSignedIn, saveAll]);

  useEffect(() => {
    if (!isSignedIn || !isRunning(focus)) return undefined;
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
  }, [isSignedIn, focus, count]);

  const finishSession = () => {
    const next = finish(focus, Date.now());
    count(next.session);
    return next.focus;
  };

  return {
    focus,
    left,
    isShown: Boolean(focus) && isShown,
    // One session at a time: if one is going on, it is shown instead.
    open: (todoId) => {
      if (!focus || focus.phase === 'ready') {
        const saved = readLength();
        change(newFocus(todoId, LENGTHS.includes(saved) ? saved : DEFAULT_LENGTH));
      }
      setIsShown(true);
    },
    // A session that has started goes on although it is not shown.
    hide: () => (focus.phase === 'ready' ? change(null) : setIsShown(false)),
    setLength: (minutes) => {
      writeLength(minutes);
      change(newFocus(focus.todoId, minutes));
    },
    start: () => change(start(focus, Date.now())),
    pause: () => change(pause(focus, Date.now())),
    finish: () => change(finishSession()),
    cancel: () => change(null),
    // The task is done or gone. Time worked on a finished task is counted.
    endFor: (todoId, isDone) => {
      if (focus?.todoId !== todoId) return;
      if (isDone && (focus.phase === 'work' || focus.phase === 'paused')) finishSession();
      change(null);
    },
    forget: () => {
      setFocus(null);
      clearFocus();
    },
  };
}
