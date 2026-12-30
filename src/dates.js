// Days are handled as "2027-03-04", in the user's own time zone and never as a point in time.

export const toDay = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0'),
].join('-');

// Noon, so that a change to or from summer time never moves the date.
export const toDate = (day) => new Date(`${day}T12:00:00`);

export const today = () => toDay(new Date());

export const addDays = (day, count) => {
  const date = toDate(day);
  date.setDate(date.getDate() + count);
  return toDay(date);
};

// Someone who is up late ends the day that has just passed, not the one that has just begun.
const EVENING_STARTS = 14;
const NIGHT_ENDS = 4;
export const isTimeToEndDay = (now = new Date()) => now.getHours() >= EVENING_STARTS || now.getHours() < NIGHT_ENDS;
export const isMorning = (now = new Date()) => !isTimeToEndDay(now);
export const dayToEnd = (now = new Date()) => (now.getHours() < NIGHT_ENDS ? addDays(toDay(now), -1) : toDay(now));

// 1 is Monday and 7 is Sunday. Firefox does not know the first day of the week, so it gets Monday.
const firstWeekday = (locale) => {
  const intlLocale = new Intl.Locale(locale);
  return (intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo)?.firstDay ?? 1;
};

export const weekOf = (day, locale) => {
  const offset = (toDate(day).getDay() - firstWeekday(locale) + 7) % 7;
  return Array.from({ length: 7 }, (_, index) => addDays(day, index - offset));
};

// Tells which week it is, whatever day the week begins on in the person's language.
export const mondayOf = (day, locale) => weekOf(day, locale).find(other => toDate(other).getDay() === 1);

// The last two days of a week are for planning the next one, and the first two for looking back on the last one.
export const weekToPlan = (day, locale) => mondayOf(addDays(day, 2), locale);
export const weekToEnd = (day, locale) => mondayOf(addDays(day, -2), locale);

// ISO 8601: a week belongs to the year that has its Thursday.
export const weekNumber = (day) => {
  const thursday = addDays(day, 4 - (toDate(day).getDay() || 7));
  const newYear = toDate(`${thursday.slice(0, 4)}-01-01`);
  return Math.floor(Math.round((toDate(thursday) - newYear) / 86400000) / 7) + 1;
};
