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

// The tasks chosen for the week that has this Monday, the most important first. Done tasks keep their place.
export const chosenForWeek = (tasks, monday) => tasks
  .filter(task => task.chosenWeek === monday)
  .sort((a, b) => a.weekPriority - b.weekPriority);

// What the person can choose from, as [title, tasks]. The week's most important tasks come first.
// Done tasks that are chosen already can be taken away.
export function tasksToChooseFrom(tasks, today, monday, chosen) {
  const ofWeek = chosenForWeek(tasks, monday).filter(task => !task.completed);
  const groups = groupTasks(tasks.filter(task => !ofWeek.includes(task)), today);
  return [
    ['week.title', ofWeek],
    ['nav.today', groups.today],
    ['tasks.groups.overdue', groups.overdue],
    ['tasks.groups.tomorrow', groups.tomorrow],
    ['tasks.groups.later', groups.later],
    ['tasks.groups.done', chosen.filter(task => task.completed)],
  ].filter(([, group]) => group.length > 0);
}

// The list after a new choice for the day. Tasks that are no longer chosen stay on the day without a priority.
export const withChosen = (tasks, chosen, day) => tasks.map(task => (
  chosen.find(({ id }) => id === task.id) ?? (task.dueDate === day ? { ...task, priority: null } : task)
));

export const withChosenForWeek = (tasks, chosen, monday) => tasks.map(task => (
  chosen.find(({ id }) => id === task.id)
    ?? (task.chosenWeek === monday ? { ...task, chosenWeek: null, weekPriority: null } : task)
));
