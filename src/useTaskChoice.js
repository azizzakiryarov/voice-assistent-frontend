import { useState } from 'react';
import { chosenTasks, MAX_CHOSEN, tasksToChooseFrom } from './tasks';

// What the person has chosen for a day so far. The order of choosing is the order of importance.
export function useTaskChoice({ tasks, today, day }) {
  const [picked, setPicked] = useState(null); // null until the person has changed something
  const sections = tasksToChooseFrom(tasks, today, day);
  // A task can be removed or finished somewhere else while the person chooses.
  const available = new Set(sections.flatMap(([, group]) => group.map(task => task.id)));
  const saved = chosenTasks(tasks, day).map(task => task.id);
  const chosen = (picked ?? saved).filter(id => available.has(id));
  const isFull = chosen.length === MAX_CHOSEN;

  return {
    sections,
    chosen,
    isFull,
    isChanged: picked !== null && chosen.join() !== saved.join(),
    isMoving: tasks.some(task => chosen.includes(task.id) && task.dueDate !== day),
    toggle: (id) => {
      if (chosen.includes(id)) setPicked(chosen.filter(other => other !== id));
      else if (!isFull) setPicked([...chosen, id]);
    },
    reset: () => setPicked(null),
  };
}
