import { useEffect, useState } from 'react';
import { fetchCalendar } from './api';

// Google's events from one day to another, both included. A new version means that something was added.
export function useCalendar(from, to, version) {
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const days = `${from}/${to}`;
  const load = () => setAttempt(previous => previous + 1);

  // The person may have changed something in Google Calendar in the meantime.
  useEffect(() => {
    const loadWhenShown = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', loadWhenShown);
    return () => document.removeEventListener('visibilitychange', loadWhenShown);
  }, []);

  useEffect(() => {
    let isCurrent = true;
    fetchCalendar(from, to).then(
      (calendar) => {
        if (!isCurrent) return;
        setAnswer({ ...calendar, days });
        setError(null);
      },
      (failure) => {
        console.error('Failed to load the calendar:', failure);
        if (isCurrent) setError({ days, detail: failure.response?.data?.message });
      }
    );
    return () => {
      isCurrent = false;
    };
  }, [from, to, days, version, attempt]);

  const isLoaded = answer?.days === days;
  const currentError = error?.days === days ? error : null;
  return {
    // The calendars are the same every week, so they stay while the next week is loading.
    calendars: answer?.calendars ?? [],
    events: isLoaded ? answer.events : [],
    unavailable: isLoaded ? answer.unavailable : [],
    isLoaded,
    isLoading: !isLoaded && !currentError,
    error: currentError,
    retry: load,
  };
}
