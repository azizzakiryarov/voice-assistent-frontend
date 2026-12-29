// A focus session: { todoId, minutes, phase, startedAt, endsAt, left }, with times in milliseconds.
// ready -> work <-> paused, then rest, then ready again. The end is a point in time and not a countdown,
// so it is right also after the phone has been asleep or the page has been closed.

const MINUTE = 60000;
export const LENGTHS = [25, 30, 45];
export const REST_MINUTES = 5;

export const newFocus = (todoId, minutes) => ({ todoId, minutes, phase: 'ready', left: minutes * MINUTE });

export const isRunning = (focus) => focus?.phase === 'work' || focus?.phase === 'rest';

export const timeLeft = (focus, now) => (isRunning(focus) ? Math.max(0, focus.endsAt - now) : focus.left);

// Starts a new session, or goes on with one that is paused.
export const start = (focus, now) => ({
  ...focus,
  phase: 'work',
  startedAt: focus.phase === 'paused' ? focus.startedAt : now,
  endsAt: now + (focus.phase === 'paused' ? focus.left : focus.minutes * MINUTE),
});

export const pause = (focus, now) => ({ ...focus, phase: 'paused', left: timeLeft(focus, now) });

const restFrom = ({ todoId, minutes }, time) => ({ todoId, minutes, phase: 'rest', endsAt: time + REST_MINUTES * MINUTE });

// What the server saves. The time worked is without pauses, and never less than a minute.
const sessionOf = (focus, now) => ({
  todoId: focus.todoId,
  startedAt: new Date(focus.startedAt).toISOString(),
  minutes: Math.max(1, focus.minutes - Math.floor(timeLeft(focus, now) / MINUTE)),
});

export const finish = (focus, now) => ({ focus: restFrom(focus, now), session: sessionOf(focus, now) });

// What has happened since the last look at the clock. A rest that ended long ago ends the focus,
// so that the app does not open with yesterday's session.
export function advance(focus, now) {
  if (!isRunning(focus) || now < focus.endsAt) return { focus };
  if (focus.phase === 'work') {
    const { focus: rest, session } = finish(focus, focus.endsAt);
    return { focus: advance(rest, now).focus, session };
  }
  return { focus: now - focus.endsAt < REST_MINUTES * MINUTE ? newFocus(focus.todoId, focus.minutes) : null };
}

// 90000 is 1 minute and 30 seconds. The clock shows 25:00 at the start and 00:00 only when the time is up.
export const clock = (milliseconds) => {
  const seconds = Math.ceil(milliseconds / 1000);
  return { minutes: Math.floor(seconds / 60), seconds: seconds % 60 };
};
