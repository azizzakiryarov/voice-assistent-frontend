import { CalendarCheck, CheckCircle2, Circle, History } from 'lucide-react';
import { mondayOf, weekToEnd } from '../dates';
import { WEEK } from '../flows';
import { useLanguage } from '../i18n/LanguageContext';
import { chosenForWeek } from '../tasks';
import { useSavedAnswers } from '../useSavedAnswers';
import { taskTitle } from './TaskList/taskText';

const BUTTON = 'flex min-h-11 items-center gap-2 rounded-full bg-zinc-100 px-5 text-start font-medium transition-colors hover:bg-zinc-200';

// What the person wants from the week and its most important tasks.
export function WeekFocus({ monday, today, tasks, isAnswering, onPlan, onEnd }) {
  const { t, locale } = useLanguage();
  const chosen = chosenForWeek(tasks, monday);
  const intention = useSavedAnswers(WEEK, monday, isAnswering)?.intention;

  return (
    <section className="mb-6 max-w-2xl" aria-labelledby={chosen.length > 0 || intention ? 'week-focus' : undefined}>
      {(chosen.length > 0 || intention) && (
        <>
          <h2 id="week-focus" className="text-xl font-bold">{t('week.title')}</h2>
          {intention && <p dir="auto" className="mt-1 whitespace-pre-line break-words text-zinc-600">{intention}</p>}
          <ol className="mb-4 mt-2">
            {chosen.map(task => (
              <li key={task.id} className={`flex gap-3 py-1.5 text-lg ${task.completed ? 'text-zinc-600 line-through' : 'font-medium'}`}>
                {task.completed
                  ? <CheckCircle2 className="mt-1 h-5 w-5 flex-none text-accent" role="img" aria-label={t('tasks.done')} />
                  : <Circle className="mt-1 h-5 w-5 flex-none text-zinc-500" aria-hidden="true" />}
                <bdi className="min-w-0 break-words">{taskTitle(task) || t('tasks.untitled')}</bdi>
              </li>
            ))}
          </ol>
        </>
      )}
      <div className="flex flex-wrap gap-2.5">
        {monday >= mondayOf(today, locale) && (
          <button type="button" onClick={onPlan} className={BUTTON}>
            <CalendarCheck className="h-5 w-5 flex-none" aria-hidden="true" />
            {t('planWeek.open')}
          </button>
        )}
        {monday <= weekToEnd(today, locale) && (
          <button type="button" onClick={onEnd} className={BUTTON}>
            <History className="h-5 w-5 flex-none" aria-hidden="true" />
            {t('endWeek.open')}
          </button>
        )}
      </div>
    </section>
  );
}
