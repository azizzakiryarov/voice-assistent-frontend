import { useCallback, useEffect, useState } from 'react';
import { fetchDayReview, saveDayReview } from './api';

// The answers for one day. They stay here while the page is open, so nothing that is written gets lost
// when the person closes the questions and opens them again. They are never stored on the device.
export function useDayReview(day) {
  const [saved, setSaved] = useState(null); // null until the server has answered
  const [answers, setAnswers] = useState(null);
  const [hasFailed, setHasFailed] = useState(false);

  const load = useCallback(async () => {
    setHasFailed(false);
    try {
      const review = await fetchDayReview(day);
      setSaved(review);
      setAnswers(review);
    } catch (error) {
      console.error('Failed to load the review of the day:', error);
      setHasFailed(true);
    }
  }, [day]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    answers,
    hasFailed,
    load,
    answer: (name, value) => setAnswers(previous => ({ ...previous, [name]: value })),
    undo: (name) => setAnswers(previous => ({ ...previous, [name]: saved[name] })),
    // Fails if the answers are not saved.
    save: async () => {
      if (Object.keys(answers).every(name => (answers[name] || null) === saved[name])) return;
      const review = await saveDayReview(day, answers);
      setSaved(review);
      setAnswers(review);
    },
  };
}
