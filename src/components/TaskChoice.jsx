import { WORK } from '../areas';
import { useLanguage } from '../i18n/LanguageContext';
import { taskTitle } from './TaskList/taskText';

// The list to choose from, with the place of each chosen task. choice comes from useTaskChoice.
// Dates other than day are shown.
export function TaskChoice({ choice: { sections, chosen, isFull, toggle }, day }) {
  const { t, codeText, formatDate, formatNumber } = useLanguage();

  return sections.map(([title, group]) => (
    <section key={title}>
      <h2 className="mb-1 text-xl font-bold">{t(title)}</h2>
      <ul>
        {group.map(task => {
          const place = chosen.indexOf(task.id) + 1;
          const information = [
            task.area === WORK && codeText('area', WORK),
            task.dueDate !== day && formatDate(task.dueDate),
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
  ));
}
