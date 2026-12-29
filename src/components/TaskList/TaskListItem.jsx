import { useState } from 'react';
import { Calendar, Check, ChevronDown, Trash2 } from 'lucide-react';
import { PRIVATE, WORK } from '../../areas';
import { today } from '../../dates';
import { useLanguage } from '../../i18n/LanguageContext';
import { isOverdue } from '../../tasks';
import { AreaChoice } from '../AreaChoice';
import { taskDetails, taskTitle } from './taskText';

/**
 * @param {{
 *   task: import('./TaskSection').Task,
 *   onToggle: (id: string|number, completed: boolean) => void,
 *   onDelete: (id: string|number) => void,
 *   onAreaChange: (id: string|number, area: string) => Promise<void>,
 *   isSyncing: boolean
 * }} props
 */
export function TaskListItem({ task, onToggle, onDelete, onAreaChange, isSyncing }) {
  const { t, codeText, formatDate } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const isWork = task.area === WORK;
  const hasDueDate = Boolean(task.dueDate);
  const overdue = isOverdue(task, today());
  const storage = task.syncStatus?.startsWith('GOOGLE_TASKS') ? 'tasks.synced' : 'tasks.local';
  const information = [
    isWork && codeText('area', WORK),
    task.focusSessions > 0 && t('focus.count', { count: task.focusSessions }),
    taskDetails(task),
    task.syncStatus && t(isWork ? 'area.stays' : storage),
  ].filter(Boolean).join(' · ');

  // Shown when it is done, because moving to work means that the text is gone from Google.
  const changeArea = async (area) => {
    setIsMoving(true);
    await onAreaChange(task.id, area);
    setIsMoving(false);
  };

  return (
    <li className="border-b border-zinc-200 last:border-b-0">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsExpanded(prev => !prev)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return; // Keys on the buttons inside belong to them.
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setIsExpanded(prev => !prev);
          }
        }}
        className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 py-3 text-start outline-none transition-colors hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-950"
        aria-expanded={isExpanded}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={task.completed}
          aria-label={t(task.completed ? 'tasks.markNotDone' : 'tasks.markDone')}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(task.id, task.completed);
          }}
          className={`relative flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border-[2.5px] border-accent transition-colors before:absolute before:-inset-2.5 ${
            task.completed ? 'bg-accent' : 'bg-white'
          }`}
        >
          {task.completed && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
        </button>

        <div className="min-w-0">
          <p
            className={`break-words text-lg font-medium leading-7 ${
              task.completed ? 'text-zinc-600 line-through' : 'text-zinc-950'
            }`}
          >
            <bdi>{taskTitle(task) || t('tasks.untitled')}</bdi>
          </p>
          {information && <p className="break-words text-sm text-zinc-600">{information}</p>}
          {hasDueDate && task.dueDate !== today() && (
            <p className={`mt-0.5 flex items-center gap-1 text-sm ${overdue ? 'font-medium text-rose-700' : 'text-zinc-600'}`}>
              <Calendar className="h-4 w-4" aria-hidden="true" />
              {formatDate(task.dueDate)}
              {overdue && ` · ${t('tasks.overdue')}`}
            </p>
          )}
        </div>

        <span className="flex items-center gap-1">
          <ChevronDown
            className={`h-4 w-4 text-zinc-500 transition-transform group-hover:text-zinc-800 ${isExpanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
          <button
            type="button"
            aria-label={t('tasks.remove')}
            onClick={(event) => {
              event.stopPropagation();
              onDelete(task.id);
            }}
            className="rounded-full p-2.5 text-zinc-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </span>
      </div>

      {isExpanded && (
        <div className="space-y-3 bg-zinc-50 px-10 py-4 text-sm text-zinc-600">
          {task.description && (
            <p dir="auto" className="break-words leading-6 text-zinc-700">{task.description}</p>
          )}
          {task.area && (
            <fieldset disabled={isMoving || isSyncing} className="min-w-0 max-w-sm">
              <AreaChoice value={isWork ? WORK : PRIVATE} onChange={changeArea} />
            </fieldset>
          )}
          <dl className="grid gap-2 sm:grid-cols-[7rem_minmax(0,1fr)]">
            <dt className="text-xs font-medium text-zinc-600">{t('tasks.id')}</dt>
            <dd className="break-all">{task.id}</dd>
            <dt className="text-xs font-medium text-zinc-600">{t('tasks.status')}</dt>
            <dd>{t(task.completed ? 'tasks.done' : 'tasks.notDone')}</dd>
            {task.syncStatus && (
              <>
                <dt className="text-xs font-medium text-zinc-600">{t('tasks.source')}</dt>
                <dd>{t(task.syncStatus === 'GOOGLE_TASKS_IMPORTED' ? 'sync.tasks' : 'tasks.local')}</dd>
              </>
            )}
          </dl>
          {hasDueDate && (
            <div className="grid gap-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
              <span className="text-xs font-medium text-zinc-600">{t('tasks.dueDate')}</span>
              <span>
                {formatDate(task.dueDate)}
                {overdue && ` · ${t('tasks.overdue')}`}
              </span>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
