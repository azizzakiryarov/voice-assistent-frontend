import { RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { TaskSection } from '../components/TaskList/TaskSection';
import { today } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { groupTasks } from '../tasks';

export function TasksPage({ tasks, taskActions, onSync, isSyncing }) {
  const { t } = useLanguage();
  const groups = groupTasks(tasks, today());
  const openCount = tasks.length - groups.done.length;

  return (
    <>
      <PageHeader title={t('nav.tasks')} subtitle={t('tasks.count', { count: openCount })} />
      <button
        type="button"
        onClick={onSync}
        disabled={isSyncing}
        className="mb-8 flex min-h-11 items-center gap-2 rounded-full bg-zinc-100 px-5 font-medium transition-colors hover:bg-zinc-200 disabled:text-zinc-500"
      >
        <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
        {t(isSyncing ? 'sync.running' : 'sync.start')}
      </button>
      <div className="max-w-2xl space-y-8">
        {tasks.length === 0 && <p className="text-lg text-zinc-600">{t('tasks.empty')}</p>}
        <TaskSection title={t('tasks.groups.overdue')} tasks={groups.overdue} {...taskActions} />
        <TaskSection title={t('nav.today')} tasks={groups.today} {...taskActions} />
        <TaskSection title={t('tasks.groups.tomorrow')} tasks={groups.tomorrow} {...taskActions} />
        <TaskSection title={t('tasks.groups.later')} tasks={groups.later} {...taskActions} />
        <TaskSection title={t('tasks.groups.done')} tasks={groups.done} {...taskActions} />
      </div>
    </>
  );
}
