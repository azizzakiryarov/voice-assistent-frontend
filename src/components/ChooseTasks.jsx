import { useEffect, useRef, useState } from 'react';
import { WORK } from '../areas';
import { useLanguage } from '../i18n/LanguageContext';
import { chosenTasks, groupTasks, MAX_CHOSEN } from '../tasks';
import { taskTitle } from './TaskList/taskText';

// The order in which the tasks are chosen is their order of importance.
export function ChooseTasks({ today, tasks, onSave, onClose }) {
  const { t, codeText, formatDate, formatNumber } = useLanguage();
  const [picked, setPicked] = useState(() => chosenTasks(tasks, today).map(task => task.id));
  const [isSaving, setIsSaving] = useState(false);
  const heading = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current.focus();
  }, []);

  const groups = groupTasks(tasks, today);
  const sections = [
    ['nav.today', [...groups.today, ...chosenTasks(groups.done, today)]],
    ['tasks.groups.overdue', groups.overdue],
    ['tasks.groups.tomorrow', groups.tomorrow],
    ['tasks.groups.later', groups.later],
  ].filter(([, group]) => group.length > 0);

  // A task can be removed or finished somewhere else while the person chooses.
  const available = new Set(sections.flatMap(([, group]) => group.map(task => task.id)));
  const chosen = picked.filter(id => available.has(id));
  const isFull = chosen.length === MAX_CHOSEN;
  const isMoving = tasks.some(task => chosen.includes(task.id) && task.dueDate !== today);

  const toggle = (id) => {
    if (chosen.includes(id)) setPicked(chosen.filter(other => other !== id));
    else if (!isFull) setPicked([...chosen, id]);
  };

  const save = async () => {
    setIsSaving(true);
    const isSaved = await onSave(chosen);
    if (isSaved) onClose();
    else setIsSaving(false);
  };

  return (
    <div className="max-w-2xl">
      <h1 ref={heading} tabIndex={-1} className="text-balance text-3xl font-bold leading-tight outline-none md:text-4xl">
        {t('choose.title')}
      </h1>
      <p className="mb-6 mt-2 text-zinc-600">{t('choose.hint')}</p>

      <fieldset disabled={isSaving} className="min-w-0 space-y-7">
        {sections.map(([title, group]) => (
          <section key={title}>
            <h2 className="mb-1 text-xl font-bold">{t(title)}</h2>
            <ul>
              {group.map(task => {
                const place = chosen.indexOf(task.id) + 1;
                const information = [
                  task.area === WORK && codeText('area', WORK),
                  task.dueDate !== today && formatDate(task.dueDate),
                  task.completed && t('tasks.done'),
                ].filter(Boolean).join(' · ');
                return (
                  <li key={task.id} className="border-b border-zinc-200 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => toggle(task.id)}
                      aria-pressed={place > 0}
                      aria-disabled={isFull && !place}
                      className={`flex min-h-14 w-full items-center gap-4 py-2 text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-950 ${
                        isFull && !place ? 'cursor-default text-zinc-500' : ''
                      }`}
                    >
                      <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border-[2.5px] text-lg font-bold ${
                        place ? 'border-accent bg-accent text-white' : 'border-zinc-400'
                      }`}
                      >
                        {place > 0 && formatNumber(place)}
                      </span>
                      <span className="min-w-0">
                        <bdi className="block break-words text-lg font-medium leading-7">
                          {taskTitle(task) || t('tasks.untitled')}
                        </bdi>
                        {information && <span className="block text-sm text-zinc-600">{information}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </fieldset>

      {/* Above the menu on a phone, so that a long list never hides how to save. */}
      <div className="sticky bottom-24 mt-6 rounded-3xl bg-white/95 py-3 md:bottom-0">
        <p role="status" className="text-sm text-zinc-600 [&:not(:empty)]:pb-3">
          {[isFull && t('choose.full'), isMoving && t('choose.moves')].filter(Boolean).join(' ')}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={save}
            disabled={isSaving}
            className="min-h-12 rounded-full bg-accent px-7 text-lg font-semibold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
          >
            {t(isSaving ? 'common.saving' : 'common.save')}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="min-h-12 rounded-full bg-zinc-100 px-6 text-lg font-medium transition-colors hover:bg-zinc-200 disabled:opacity-60"
          >
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
