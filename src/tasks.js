import { addDays } from './dates.js';

export const MAX_CHOSEN = 5;

export const isOverdue = (task, today) => !task.completed && Boolean(task.dueDate) && task.dueDate < today;

const byDueDate = (a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
// 1 is the most important. Tasks that are not chosen come last.
const byPriority = (a, b) => (a.priority ?? Infinity) - (b.priority ?? Infinity) || 0;

export function groupTasks(tasks, today) {
  const open = tasks.filter(task => !task.completed).sort(byDueDate);
  const tomorrow = addDays(today, 1);

  return {
    overdue: open.filter(task => isOverdue(task, today)),
    today: open.filter(task => task.dueDate === today).sort(byPriority),
    tomorrow: open.filter(task => task.dueDate === tomorrow),
    later: open.filter(task => !task.dueDate || task.dueDate > tomorrow),
    done: tasks.filter(task => task.completed),
  };
}

// The tasks chosen for the day, the most important first. Done tasks keep their place.
export const chosenTasks = (tasks, day) => tasks
  .filter(task => task.dueDate === day && task.priority)
  .sort(byPriority);
