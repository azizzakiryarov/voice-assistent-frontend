import { useCallback, useEffect, useState } from 'react';
import { fetchDayReview, saveDayReview } from './api';

// The answers for one day. What is not saved stays here while the page is open, so it is not lost when the
// person closes the questions and opens them again. It is never stored on the device.
export function useDayReview(day, isOpen) {
  const [saved, setSaved] = useState(null); // null until the server has answered
  const [edits, setEdits] = useState({}); // what the person has changed since then
  const [hasFailed, setHasFailed] = useState(false);
  // When the answer to a save is lost, nobody knows what the server has.
  const [isUncertain, setIsUncertain] = useState(false);

  const load = useCallback(async () => {
    setHasFailed(false);
    try {
      setSaved(await fetchDayReview(day));
    } catch (error) {
      console.error('Failed to load the review of the day:', error);
      setHasFailed(true);
    }
  }, [day]);

  useEffect(() => {
    if (isOpen) load(); // The day can have been answered on another device since the last time.
  }, [isOpen, load]);

  const unsaved = (changes) => Object.fromEntries(
    Object.entries(changes).filter(([name, value]) => isUncertain || (value || null) !== saved[name])
  );

  // Fails if the answers are not saved.
  const save = async (changes) => {
    setEdits(changes);
    const toSave = unsaved(changes);
    if (Object.keys(toSave).length === 0) return;
    try {
      // The server replaces all answers, so those given on another device in the meantime are sent back.
      setSaved(await saveDayReview(day, { ...await fetchDayReview(day), ...toSave }));
      setEdits({});
      setIsUncertain(false);
    } catch (error) {
      setIsUncertain(true);
      throw error;
    }
  };

  return {
    answers: saved && { ...saved, ...edits },
    hasFailed,
    hasUnsaved: Boolean(saved) && Object.keys(unsaved(edits)).length > 0,
    load,
    answer: (name, value) => setEdits(previous => ({ ...previous, [name]: value })),
    save: () => save(edits),
    // Goes back to the answer from before.
    skip: (name) => save({ ...edits, [name]: saved[name] }),
  };
}
