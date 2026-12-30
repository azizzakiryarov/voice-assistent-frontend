import { useEffect, useState } from 'react';

// What the person has answered about a day or a week, to show on a page. Null until the server has answered.
// isAnswering is true while questions are on the screen: the answers are read again after that.
export function useSavedAnswers(scope, period, isAnswering) {
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    if (isAnswering) return undefined;
    let isCurrent = true;
    scope.readAnswers(period)
      .then(answers => isCurrent && setSaved({ period, answers }))
      .catch(error => {
        console.error('Failed to load the answers:', error);
        // The page then shows none. The questions read them again, and tell the person if that fails.
        if (isCurrent) setSaved({ period, answers: {} });
      });
    return () => {
      isCurrent = false;
    };
  }, [scope, period, isAnswering]);

  return saved?.period === period ? saved.answers : null;
}
