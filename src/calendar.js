import { addDays } from './dates.js';

// The server gives times as "2027-03-04T09:00:00", all in the same time zone, so they can be compared as text.
// An end is not part of the event: the whole of 4 March ends at "2027-03-05T00:00:00".
const startOf = (day) => `${day}T00:00:00`;

export const eventsOn = (events, day) => events.filter(event => (
  event.start < startOf(addDays(day, 1)) && (event.end > startOf(day) || event.start >= startOf(day))
));

// What to show as the time on one of the event's days. Null is the whole day.
export const timeOn = (event, day) => {
  const start = !event.allDay && event.start >= startOf(day) ? event.start : null;
  const end = !event.allDay && event.end <= startOf(addDays(day, 1)) ? event.end : null;
  return start || end ? { start, end } : null;
};

// A light tint, so that dark text can be read on every colour the person can choose in Google.
// A browser that does not know color-mix ignores it and shows grey.
export const tint = (color) => (color ? { backgroundColor: `color-mix(in srgb, ${color} 28%, white)` } : undefined);
