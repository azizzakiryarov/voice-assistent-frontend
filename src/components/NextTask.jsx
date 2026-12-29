import { useRef } from 'react';
import { Check } from 'lucide-react';
import { WORK } from '../areas';
import { useLanguage } from '../i18n/LanguageContext';
import { taskDetails, taskTitle } from './TaskList/taskText';

const DOUBLE_CLICK_MS = 500;

// The one task to do now, large at the top of the day.
export function NextTask({ task, isMostImportant, onToggle }) {
  const { t, codeText } = useLanguage();
  const information = [task.area === WORK && codeText('area', WORK), taskDetails(task)].filter(Boolean).join(' · ');

  const lastFinish = useRef(-Infinity);

  // The next task takes this place at once, so a double click or a held key would finish that one too.
  const finish = (event) => {
    if (event.timeStamp - lastFinish.current < DOUBLE_CLICK_MS) return;
    lastFinish.current = event.timeStamp;
    onToggle(task.id, task.completed);
  };

  return (
    <section aria-labelledby="next-task" className="rounded-3xl bg-accent px-6 pb-6 pt-6 text-white">
      <p>{t(isMostImportant ? 'today.mostImportant' : 'today.next')}</p>
      <h2 id="next-task" className="mt-1 break-words text-3xl font-bold leading-tight md:text-4xl">
        <bdi>{taskTitle(task) || t('tasks.untitled')}</bdi>
      </h2>
      {information && <p className="mt-2 line-clamp-3 break-words">{information}</p>}
      <button
        type="button"
        onClick={finish}
        onKeyDown={event => event.repeat && event.preventDefault()}
        aria-describedby="next-task"
        className="mt-6 flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-lg font-semibold text-zinc-950 transition-colors hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
        {t('today.done')}
      </button>
    </section>
  );
}
