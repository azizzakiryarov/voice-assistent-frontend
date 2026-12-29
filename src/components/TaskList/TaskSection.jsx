import { TaskListItem } from './TaskListItem';

/**
 * @typedef {Object} Task
 * @property {string|number} id
 * @property {string|null|undefined} title
 * @property {string|null|undefined} description
 * @property {boolean} completed
 * @property {string|null|undefined} dueDate
 * @property {string|null|undefined} syncStatus
 * @property {number|null|undefined} priority 1 to 5 for the most important tasks of the day
 * @property {'PRIVATE'|'WORK'|undefined} area
 */

/**
 * @param {{
 *   title: string,
 *   tasks: Task[],
 *   onToggle: (id: string|number, completed: boolean) => void,
 *   onDelete: (id: string|number) => void,
 *   onAreaChange: (id: string|number, area: string) => Promise<void>,
 *   isSyncing: boolean
 * }} props
 */
export function TaskSection({ title, tasks, ...taskActions }) {
  if (tasks.length === 0) return null;

  return (
    <section>
      <h2 className="mb-1 text-xl font-bold">{title}</h2>
      <ul>
        {tasks.map(task => (
          <TaskListItem key={task.id} task={task} {...taskActions} />
        ))}
      </ul>
    </section>
  );
}
