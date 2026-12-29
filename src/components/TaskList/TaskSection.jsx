import { TaskListItem } from './TaskListItem';

/**
 * @typedef {Object} Task
 * @property {string|number} id
 * @property {string|null|undefined} title
 * @property {string|null|undefined} description
 * @property {boolean} completed
 * @property {string|null|undefined} dueDate
 * @property {string|null|undefined} syncStatus
 */

/**
 * @param {{
 *   title: string,
 *   tasks: Task[],
 *   onToggle: (id: string|number, completed: boolean) => void,
 *   onDelete: (id: string|number) => void
 * }} props
 */
export function TaskSection({ title, tasks, onToggle, onDelete }) {
  if (tasks.length === 0) return null;

  return (
    <section>
      <h2 className="mb-1 text-xl font-bold">{title}</h2>
      <ul>
        {tasks.map(task => (
          <TaskListItem key={task.id} task={task} onToggle={onToggle} onDelete={onDelete} />
        ))}
      </ul>
    </section>
  );
}
