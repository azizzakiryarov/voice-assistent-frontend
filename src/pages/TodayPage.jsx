import { PageHeader } from '../components/PageHeader';
import { TaskSection } from '../components/TaskList/TaskSection';
import { today } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { groupTasks } from '../tasks';

export function TodayPage({ tasks, taskActions }) {
  const { t, formatDate } = useLanguage();
  const day = today();
  const groups = groupTasks(tasks, day);
  const doneToday = groups.done.filter(task => task.dueDate === day);
  const total = groups.today.length + doneToday.length;

  return (
    <>
      <PageHeader
        title={formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}
        subtitle={total > 0 && t('today.progress', { done: doneToday.length, total })}
      />
      <div className="max-w-2xl space-y-8">
        {total > 0
          ? <TaskSection title={t('nav.today')} tasks={[...groups.today, ...doneToday]} {...taskActions} />
          : <p className="text-lg text-zinc-600">{t('today.empty')}</p>}
        <TaskSection title={t('tasks.groups.overdue')} tasks={groups.overdue} {...taskActions} />
      </div>
    </>
  );
}
