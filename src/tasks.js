import { addDays } from './dates.js';

export const isOverdue = (task, today) => !task.completed && Boolean(task.dueDate) && task.dueDate < today;

const byDueDate = (a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999');

export function groupTasks(tasks, today) {
  const open = tasks.filter(task => !task.completed).sort(byDueDate);
  const tomorrow = addDays(today, 1);

  return {
    overdue: open.filter(task => isOverdue(task, today)),
    today: open.filter(task => task.dueDate === today),
    tomorrow: open.filter(task => task.dueDate === tomorrow),
    later: open.filter(task => !task.dueDate || task.dueDate > tomorrow),
    done: tasks.filter(task => task.completed),
  };
}
