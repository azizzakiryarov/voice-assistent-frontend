import { useEffect, useState } from 'react';
import { today } from './dates';

// The app can stay open overnight, so the day is checked every minute and when the app is shown again.
export function useToday() {
  const [day, setDay] = useState(today);

  useEffect(() => {
    const update = () => setDay(today());
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return day;
}
