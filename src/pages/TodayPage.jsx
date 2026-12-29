import { useEffect, useRef, useState } from 'react';
import { ListOrdered } from 'lucide-react';
import { ChooseTasks } from '../components/ChooseTasks';
import { NextTask } from '../components/NextTask';
import { PageHeader } from '../components/PageHeader';
import { TaskSection } from '../components/TaskList/TaskSection';
import { useLanguage } from '../i18n/LanguageContext';
import { chosenTasks, groupTasks } from '../tasks';

export function TodayPage({ today, tasks, taskActions, onChoose }) {
  const { t, formatDate } = useLanguage();
  const [isChoosing, setIsChoosing] = useState(false);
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
  const hasOpenTasks = groups.done.length < tasks.length;

  return (
    <>
      <PageHeader
        title={formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
        subtitle={total > 0 && t('today.progress', { done: doneToday.length, total })}
      />
      <div className="max-w-2xl space-y-8">
        {next && <NextTask task={next} isMostImportant={next === chosen[0]} onToggle={taskActions.onToggle} />}
        {!next && total > 0 && (
          <section className="rounded-3xl bg-accent p-6 text-white">
            <h2 className="text-3xl font-bold leading-tight">{t('today.allDone')}</h2>
            <p className="mt-2">{t('today.allDoneHint')}</p>
          </section>
        )}
        {total === 0 && <p className="text-lg text-zinc-600">{t('today.empty')}</p>}

        {hasOpenTasks && (
          <button
            ref={chooseButton}
            type="button"
            onClick={() => setIsChoosing(true)}
            className="flex min-h-12 items-center gap-2 rounded-full bg-zinc-100 px-6 text-start font-medium transition-colors hover:bg-zinc-200"
          >
            <ListOrdered className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
            {t(chosen.length > 0 ? 'today.change' : 'today.choose')}
          </button>
        )}

        <TaskSection title={t('today.then')} tasks={rest} {...taskActions} />
        <TaskSection title={t('tasks.groups.overdue')} tasks={groups.overdue} {...taskActions} />
        <TaskSection title={t('tasks.groups.done')} tasks={doneToday} {...taskActions} />
      </div>
    </>
  );
}
