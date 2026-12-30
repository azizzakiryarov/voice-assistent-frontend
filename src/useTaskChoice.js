import { useState } from 'react';
import { MAX_CHOSEN } from './tasks';

// What the person has chosen so far. The order of choosing is the order of importance.
// sections is what there is to choose from, and saved the tasks that are chosen already.
export function useTaskChoice(sections, saved) {
  // { ids, replaces }, or null until the person has changed something. replaces is what was saved then.
  const [picked, setPicked] = useState(null);
  const available = sections.flatMap(([, group]) => group);
  const savedIds = saved.map(task => task.id);
  // A task can be removed or finished somewhere else while the person chooses.
  const onlyAvailable = (ids) => ids.filter(id => available.some(task => task.id === id));
  // A choice that was saved in another place since then is newer than this one.
  const isPicked = picked !== null && onlyAvailable(picked.replaces).join() === onlyAvailable(savedIds).join();
  const chosen = onlyAvailable(isPicked ? picked.ids : savedIds);
  const pick = (ids) => setPicked({ ids, replaces: savedIds });
  const isFull = chosen.length === MAX_CHOSEN;

  return {
    sections,
    chosen,
    chosenTasks: available.filter(task => chosen.includes(task.id)),
    isFull,
    isChanged: isPicked && chosen.join() !== savedIds.join(),
    toggle: (id) => {
      if (chosen.includes(id)) pick(chosen.filter(other => other !== id));
      else if (!isFull) pick([...chosen, id]);
    },
  };
}
