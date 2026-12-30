import { useCallback, useEffect, useRef, useState } from 'react';
import { addHabit, fetchHabits, removeHabit, saveHabitDay } from './api';
import { createChangeQueue } from './changeQueue';

const withDay = (habit, day, isDone) => {
  const others = habit.doneDays.filter(other => other !== day);
  return { ...habit, doneDays: isDone ? [...others, day] : others };
};

// The user's habits, and the days between from and to when they were kept. Every change is saved at once.
export function useHabits({ from, to, isActive = true }) {
  const [habits, setHabits] = useState(null); // null until the server has answered
  const [hasFailed, setHasFailed] = useState(false);
  const [changes] = useState(createChangeQueue);
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    const thisLoad = ++lastLoad.current;
    setHasFailed(false);
    try {
      const loaded = await changes.read(() => fetchHabits(from, to));
      if (thisLoad === lastLoad.current) setHabits(loaded);
    } catch (error) {
      console.error('Failed to load the habits:', error);
      if (thisLoad === lastLoad.current) setHasFailed(true);
    }
  }, [changes, from, to]);

  useEffect(() => {
    if (isActive) load();
  }, [isActive, load]);

  // The three below fail if the change is not saved.
  const toggle = async (id, day) => {
    const isDone = !habits.find(habit => habit.id === id).doneDays.includes(day);
    const show = (value) => setHabits(previous => (
      previous.map(habit => (habit.id === id ? withDay(habit, day, value) : habit))
    ));
    show(isDone);
    try {
      await changes.save(id, () => saveHabitDay(id, day, isDone));
    } catch (error) {
      show(!isDone);
      load(); // The answer can be lost although the change was saved.
      throw error;
    }
  };

  const add = async (name) => {
    await addHabit(name);
    await load();
  };

  const remove = async (id) => {
    await changes.save(id, () => removeHabit(id));
    setHabits(previous => previous.filter(habit => habit.id !== id));
  };

  return { habits, hasFailed, load, toggle, add, remove };
}
