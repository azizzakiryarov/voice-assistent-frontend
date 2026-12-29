// Tasks from Google have a title. In others, the first line of the description is the title.
const linesOf = (task) => (task.description?.trim() || '').split(/\r?\n/);

export const taskTitle = (task) => task.title?.trim() || linesOf(task)[0];

export const taskDetails = (task) => linesOf(task).slice(1).join('\n').trim();
