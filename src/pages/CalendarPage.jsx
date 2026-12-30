import { useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Circle, ExternalLink } from 'lucide-react';
import { CalendarEvent } from '../components/CalendarEvent';
import { CalendarStatus } from '../components/CalendarStatus';
import { PageHeader } from '../components/PageHeader';
import { taskTitle } from '../components/TaskList/taskText';
import { WeekFocus } from '../components/WeekFocus';
import { eventsOn, tint } from '../calendar';
import { addDays, mondayOf, weekOf } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { useCalendar } from '../useCalendar';

const ARROW_STYLE = 'grid h-11 w-11 place-items-center rounded-full bg-zinc-100 transition-colors hover:bg-zinc-200';

export function CalendarPage({ today, tasks, calendarVersion, isAnswering, onPlanWeek, onEndWeek }) {
  const { t, locale, formatDate, formatNumber, formatWeek } = useLanguage();
  const [chosenDay, setChosenDay] = useState(null); // null follows today
  const shownDay = chosenDay ?? today;
  const week = weekOf(shownDay, locale);
  const monday = mondayOf(shownDay, locale);
  const { name: weekName, days } = formatWeek(shownDay);
  const calendar = useCalendar(week[0], week[6], calendarVersion);
  const [hiddenIds, setHiddenIds] = useState([]); // until the page is left, so that nothing stays hidden by mistake
  const isHidden = (id) => hiddenIds.includes(id);
  const shownEvents = calendar.events.filter(event => !isHidden(event.calendarId));

  const toggleCalendar = (id) => {
    setHiddenIds(previous => (previous.includes(id) ? previous.filter(other => other !== id) : [...previous, id]));
  };

  return (
    <>
      <PageHeader title={days} subtitle={weekName} />
      <div className="mb-5 flex items-center gap-2.5">
        <button type="button" onClick={() => setChosenDay(addDays(shownDay, -7))} aria-label={t('calendar.previous')} className={ARROW_STYLE}>
          <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setChosenDay(null)}
          className="min-h-11 rounded-full bg-zinc-100 px-5 font-medium transition-colors hover:bg-zinc-200"
        >
          {t('nav.today')}
        </button>
        <button type="button" onClick={() => setChosenDay(addDays(shownDay, 7))} aria-label={t('calendar.next')} className={ARROW_STYLE}>
          <ChevronRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </div>

      <WeekFocus
        monday={monday}
        today={today}
        tasks={tasks}
        isAnswering={isAnswering}
        onPlan={() => onPlanWeek(monday)}
        onEnd={() => onEndWeek(monday)}
      />

      {calendar.calendars.length > 0 && (
        <div
          role="group"
          aria-label={t('calendar.choose')}
          className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:flex-wrap md:px-0"
        >
          {calendar.calendars.map(({ id, name, color }) => (
            <button
              key={id}
              type="button"
              aria-pressed={!isHidden(id)}
              onClick={() => toggleCalendar(id)}
              className={`min-h-11 flex-none rounded-full px-4 font-medium ${
                isHidden(id) ? 'text-zinc-600 line-through ring-1 ring-inset ring-zinc-300' : 'bg-zinc-100'
              }`}
              style={isHidden(id) ? undefined : tint(color)}
            >
              <bdi>{name}</bdi>
            </button>
          ))}
        </div>
      )}
      <CalendarStatus calendar={calendar} />

      <ol className="xl:grid xl:grid-cols-7 xl:gap-3">
        {week.map(day => {
          const dayTasks = tasks.filter(task => task.dueDate === day);
          const dayEvents = eventsOn(shownEvents, day);
          const isEmpty = dayTasks.length === 0 && dayEvents.length === 0;
          return (
            <li
              key={day}
              aria-current={day === today ? 'date' : undefined}
              className="grid min-w-0 grid-cols-[4rem_minmax(0,1fr)] gap-2.5 border-t border-zinc-200 py-3 xl:block"
            >
              <h2 className={`text-sm font-normal xl:mb-3 ${day === today ? 'text-accent' : 'text-zinc-600'}`}>
                {formatDate(day, { weekday: 'short' })}
                <span className={`block text-2xl font-bold leading-tight ${day === today ? '' : 'text-zinc-950'}`}>
                  {formatNumber(Number(day.slice(8)))}
                </span>
              </h2>
              <ul className="space-y-2">
                {dayEvents.map((event, index) => (
                  <CalendarEvent
                    key={`${event.calendarId} ${event.start} ${index}`}
                    event={event}
                    day={day}
                    isInWeek
                    calendar={calendar.calendars.find(({ id }) => id === event.calendarId)}
                  />
                ))}
                {dayTasks.map(task => (
                  <li
                    key={task.id}
                    className={`flex gap-2 rounded-xl px-4 py-2.5 font-medium leading-snug xl:gap-1.5 xl:px-2.5 xl:text-sm ${
                      task.completed ? 'bg-zinc-100 text-zinc-600 line-through' : 'bg-accent text-white'
                    }`}
                  >
                    {task.completed
                      ? <CheckCircle2 className="h-5 w-5 flex-none xl:h-4 xl:w-4" aria-hidden="true" />
                      : <Circle className="h-5 w-5 flex-none xl:h-4 xl:w-4" aria-hidden="true" />}
                    <span className="min-w-0 hyphens-auto break-words">
                      <bdi>{taskTitle(task) || t('tasks.untitled')}</bdi>
                    </span>
                  </li>
                ))}
                {isEmpty && calendar.isComplete && <li className="py-2 text-zinc-600 xl:text-sm">{t('calendar.nothing')}</li>}
              </ul>
            </li>
          );
        })}
      </ol>

      <a
        href="https://calendar.google.com/"
        target="_blank"
        rel="noreferrer"
        className="mt-6 inline-flex min-h-11 items-center gap-2 font-medium text-accent underline underline-offset-4"
      >
        {t('calendar.openGoogle')}
        <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
      </a>
    </>
  );
}
