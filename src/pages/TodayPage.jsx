import { useEffect, useRef, useState } from 'react';
import { ListOrdered, Moon, Sun } from 'lucide-react';
import { CalendarEvent } from '../components/CalendarEvent';
import { CalendarStatus } from '../components/CalendarStatus';
import { ChooseTasks } from '../components/ChooseTasks';
import { NextTask } from '../components/NextTask';
import { PageHeader } from '../components/PageHeader';
import { SessionButton } from '../components/SessionButton';
import { TaskSection } from '../components/TaskList/TaskSection';
import { eventsOn } from '../calendar';
import { DAY } from '../flows';
import { useLanguage } from '../i18n/LanguageContext';
import { chosenTasks, groupTasks } from '../tasks';
import { useCalendar } from '../useCalendar';
import { useSavedAnswers } from '../useSavedAnswers';
import { useIsMorning, useIsTimeToEndDay } from '../useToday';

const GREY_BUTTON = 'flex min-h-12 items-center gap-2 rounded-full bg-zinc-100 px-6 text-start font-medium transition-colors hover:bg-zinc-200';

export function TodayPage({
  today, tasks, taskActions, onChoose, isAnswering, isStartingDay, onStartDay, onEndDay, calendarVersion, session,
}) {
  const { t, formatDate } = useLanguage();
  const calendar = useCalendar(today, today, calendarVersion);
  const [isChoosing, setIsChoosing] = useState(false);
  const isMorning = useIsMorning();
  const isTimeToEndDay = useIsTimeToEndDay();
  const answers = useSavedAnswers(DAY, today, isAnswering);
  // Someone who has stopped halfway can go on.
  const canStartDay = isMorning && answers && !answers.intention && (!answers.gratitude || isStartingDay);
  const chooseButton = useRef(null);
  const wasChoosing = useRef(false);

  useEffect(() => {
    if (wasChoosing.current && !isChoosing) chooseButton.current?.focus();
    wasChoosing.current = isChoosing;
  }, [isChoosing]);

  if (isChoosing) {
    return <ChooseTasks today={today} tasks={tasks} onSave={onChoose} onClose={() => setIsChoosing(false)} />;
  }

  const groups = groupTasks(tasks, today);
  const chosen = chosenTasks(tasks, today);
  const doneToday = groups.done.filter(task => task.dueDate === today);
  const total = groups.today.length + doneToday.length;
  const [next, ...rest] = groups.today;
  const events = eventsOn(calendar.events, today);
  const hasOpenTasks = groups.done.length < tasks.length;
  const isAllDone = !next && total > 0;

  return (
    <>
      <PageHeader
        title={formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
        subtitle={total > 0 && t('today.progress', { done: doneToday.length, total })}
      />
      {/* On a phone the schedule comes before the longer lists. On a computer it has its own column. */}
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-8">
          {answers?.intention && (
            <section aria-labelledby="intention" className="border-s-4 border-accent ps-4">
              <h2 id="intention" className="text-zinc-600">{t('today.intention')}</h2>
              <p dir="auto" className="whitespace-pre-line break-words text-xl font-medium">{answers.intention}</p>
            </section>
          )}
          {next && <NextTask task={next} isMostImportant={next === chosen[0]} onToggle={taskActions.onToggle} session={session} />}
          {isAllDone && (
            <section className="rounded-3xl bg-accent p-6 text-white">
              <h2 className="text-3xl font-bold leading-tight">{t('today.allDone')}</h2>
              <p className="mt-2">{t('today.allDoneHint')}</p>
              <button
                type="button"
                onClick={onEndDay}
                className="mt-6 flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-lg font-semibold text-zinc-950 transition-colors hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Moon className="h-5 w-5" aria-hidden="true" />
                {t('endDay.open')}
              </button>
            </section>
          )}
          {total === 0 && <p className="text-lg text-zinc-600">{t('today.empty')}</p>}
          {/* The session can be about a task that is not for today any more. */}
          {!next && session.focus && <SessionButton session={session} className="bg-accent text-white hover:bg-accent-dark" />}

          <div className="flex flex-wrap gap-3 empty:hidden">
            {hasOpenTasks && (
              <button
                ref={chooseButton}
                type="button"
                onClick={() => setIsChoosing(true)}
                className={GREY_BUTTON}
              >
                <ListOrdered className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                {t(chosen.length > 0 ? 'today.change' : 'today.choose')}
              </button>
            )}
            {canStartDay && (
              <button type="button" onClick={onStartDay} className={GREY_BUTTON}>
                <Sun className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                {t('startDay.open')}
              </button>
            )}
            {isTimeToEndDay && !isAllDone && (
              <button type="button" onClick={onEndDay} className={GREY_BUTTON}>
                <Moon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                {t('endDay.open')}
              </button>
            )}
          </div>
        </div>

        <section className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 className="mb-3 text-xl font-bold">{t('today.schedule')}</h2>
          <CalendarStatus calendar={calendar} />
          <ul className="space-y-2">
            {events.map((event, index) => (
              <CalendarEvent
                key={`${event.calendarId} ${event.start} ${index}`}
                event={event}
                day={today}
                calendar={calendar.calendars.find(({ id }) => id === event.calendarId)}
              />
            ))}
          </ul>
          {calendar.isComplete && events.length === 0 && <p className="text-zinc-600">{t('calendar.nothing')}</p>}
        </section>

        <div className="space-y-8">
          <TaskSection title={t('today.then')} tasks={rest} {...taskActions} />
          <TaskSection title={t('tasks.groups.overdue')} tasks={groups.overdue} {...taskActions} />
          <TaskSection title={t('tasks.groups.done')} tasks={doneToday} {...taskActions} />
        </div>
      </div>
    </>
  );
}
