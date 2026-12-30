import { useEffect, useRef, useState } from 'react';
import { Check, Play, X } from 'lucide-react';
import { LENGTHS } from '../focus';
import { useLanguage } from '../i18n/LanguageContext';
import { taskTitle } from './TaskList/taskText';

const DOUBLE_CLICK_MS = 500;
const SAME_SPOT_PX = 10;
const BUTTON = 'flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-lg font-semibold transition-colors '
  + 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const FILLED = `${BUTTON} bg-white text-zinc-950 hover:bg-zinc-100`;
const OUTLINED = `${BUTTON} ring-2 ring-inset ring-white hover:bg-black/20`;

// When the dialog closes, the second click of a double click would land on the page behind it.
function ignoreClicksAt({ x, y }) {
  const ignore = (event) => {
    if (Math.hypot(event.clientX - x, event.clientY - y) > SAME_SPOT_PX) return;
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener('click', ignore, true);
  setTimeout(() => document.removeEventListener('click', ignore, true), DOUBLE_CLICK_MS);
}

// One task and one clock over the whole screen.
export function FocusDialog({ session, task, onDone }) {
  const { t, formatClock } = useLanguage();
  const { focus, left } = session;
  const { phase } = focus;
  const isRest = phase === 'rest';
  const dialog = useRef(null);
  const [opener] = useState(() => document.activeElement); // before the dialog takes the focus
  const lastChange = useRef(-Infinity);
  const lastClick = useRef(null);
  const hide = useRef(session.hide);

  useEffect(() => {
    hide.current = session.hide;
  });

  // The buttons are replaced when something happens, so the focus would be lost, and a double click
  // on "the session is finished" would land on "the task is done".
  useEffect(() => {
    dialog.current.focus();
    lastChange.current = performance.now();
  }, [phase]);

  const ignoreDoubleClicks = (event) => {
    if (event.timeStamp - lastChange.current < DOUBLE_CLICK_MS) event.stopPropagation();
  };

  useEffect(() => {
    const hideOnEscape = (event) => event.key === 'Escape' && hide.current();
    document.addEventListener('keydown', hideOnEscape);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', hideOnEscape);
      document.body.style.overflow = '';
      opener?.focus?.();
      if (lastClick.current && performance.now() - lastClick.current.time < DOUBLE_CLICK_MS) ignoreClicksAt(lastClick.current);
    };
  }, [opener]);

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-title"
      aria-describedby="focus-hint"
      tabIndex={-1}
      onClickCapture={event => { lastClick.current = { x: event.clientX, y: event.clientY, time: performance.now() }; }}
      className={`fixed inset-0 z-30 flex flex-col overflow-y-auto p-5 text-white outline-none ${isRest ? 'bg-rest' : 'bg-accent'}`}
    >
      <button
        type="button"
        onClick={session.hide}
        aria-label={t('common.close')}
        className="ms-auto grid h-12 w-12 flex-none place-items-center rounded-full bg-black/20 transition-colors hover:bg-black/30"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>

      <div className="m-auto w-full max-w-xl space-y-6 py-5">
        <h2 id="focus-title" className="break-words text-3xl font-bold leading-tight md:text-4xl">
          {isRest ? t('focus.rest') : <bdi>{taskTitle(task) || t('tasks.untitled')}</bdi>}
        </h2>
        <p role="timer" dir="ltr" className="text-[clamp(5.5rem,27vw,11rem)] font-bold leading-none tracking-tight tabular-nums rtl:text-right">
          {formatClock(left)}
        </p>
        <p id="focus-hint" className="text-lg">{t(`focus.hint.${phase}`)}</p>

        {phase === 'ready' && (
          <div role="group" aria-label={t('focus.length')} className="flex flex-wrap gap-3">
            {LENGTHS.map(minutes => (
              <button
                key={minutes}
                type="button"
                aria-pressed={focus.minutes === minutes}
                onClick={() => session.setLength(minutes)}
                className={focus.minutes === minutes ? FILLED : OUTLINED}
              >
                {t('focus.minutes', { minutes })}
              </button>
            ))}
          </div>
        )}

        <div
          onClickCapture={ignoreDoubleClicks}
          onKeyDown={event => event.repeat && event.preventDefault()}
          className="flex flex-wrap gap-3"
        >
          {phase === 'ready' && (
            <button type="button" onClick={session.start} className={FILLED}>
              <Play className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
              {t('focus.start')}
            </button>
          )}
          {phase === 'work' && <button type="button" onClick={session.pause} className={FILLED}>{t('focus.pause')}</button>}
          {phase === 'paused' && <button type="button" onClick={session.start} className={FILLED}>{t('focus.resume')}</button>}
          {(phase === 'work' || phase === 'paused') && (
            <button type="button" onClick={session.finish} className={OUTLINED}>{t('focus.finish')}</button>
          )}
          {phase === 'paused' && (
            <button type="button" onClick={session.cancel} className={`${BUTTON} underline underline-offset-4`}>
              {t('focus.cancel')}
            </button>
          )}
          {isRest && (
            <>
              <button type="button" onClick={session.start} className={FILLED}>{t('focus.again')}</button>
              <button type="button" onClick={onDone} className={OUTLINED}>
                <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
                {t('focus.taskDone')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
