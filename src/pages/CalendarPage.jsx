import { useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { taskTitle } from '../components/TaskList/taskText';
import { addDays, weekNumber, weekOf } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';

const ARROW_STYLE = 'grid h-11 w-11 place-items-center rounded-full bg-zinc-100 transition-colors hover:bg-zinc-200';

export function CalendarPage({ today, tasks }) {
  const { t, locale, formatDate, formatNumber } = useLanguage();
  const [chosenDay, setChosenDay] = useState(null); // null follows today
  const shownDay = chosenDay ?? today;
  const week = weekOf(shownDay, locale);
  const dayAndMonth = { day: 'numeric', month: 'long' };

  return (
    <>
      <PageHeader
        title={`${formatDate(week[0], dayAndMonth)} – ${formatDate(week[6], dayAndMonth)}`}
        subtitle={t('calendar.week', { number: weekNumber(week[3]) })}
      />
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

      <ol className="xl:grid xl:grid-cols-7 xl:gap-3">
        {week.map(day => {
          const dayTasks = tasks.filter(task => task.dueDate === day);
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
                {dayTasks.map(task => (
                  <li
                    key={task.id}
                    className={`break-words rounded-xl px-4 py-2.5 font-medium leading-snug xl:px-3 xl:text-sm ${
                      task.completed ? 'bg-zinc-100 text-zinc-600 line-through' : 'bg-accent text-white'
                    }`}
                  >
                    <bdi>{taskTitle(task) || t('tasks.untitled')}</bdi>
                  </li>
                ))}
                {dayTasks.length === 0 && <li className="py-2 text-zinc-600 xl:text-sm">{t('calendar.nothing')}</li>}
              </ul>
            </li>
          );
        })}
      </ol>

      <p className="mt-6 text-zinc-600">{t('calendar.onlyTasks')}</p>
      <a
        href="https://calendar.google.com/"
        target="_blank"
        rel="noreferrer"
        className="mt-1 inline-flex min-h-11 items-center gap-2 font-medium text-accent underline underline-offset-4"
      >
        {t('calendar.openGoogle')}
        <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
      </a>
    </>
  );
}
