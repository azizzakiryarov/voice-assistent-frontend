import { useEffect, useState } from 'react';
import { isMorning, isTimeToEndDay, today } from './dates';

// The app can stay open overnight, so the clock is read every minute and when the app is shown again.
function useClock(read) {
  const [value, setValue] = useState(read);

  useEffect(() => {
    const update = () => setValue(read());
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [read]);

  return value;
}

export const useToday = () => useClock(today);
export const useIsTimeToEndDay = () => useClock(isTimeToEndDay);
export const useIsMorning = () => useClock(isMorning);
