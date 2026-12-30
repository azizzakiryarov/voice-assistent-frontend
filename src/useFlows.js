import { useCallback, useState } from 'react';

const isSame = (flow, kind, period) => flow.kind === kind && flow.period === period;

// The questions that the person has begun, as { kind, period, hasUnsaved }, and which of them is on the screen.
export function useFlows() {
  const [begun, setBegun] = useState([]);
  const [shown, setShown] = useState(null);

  const setUnsaved = useCallback((kind, period, hasUnsaved) => {
    setBegun(previous => previous.map(flow => (isSame(flow, kind, period) ? { ...flow, hasUnsaved } : flow)));
  }, []);

  const show = (kind, period) => {
    setBegun(previous => [
      // Questions with an answer that could not be saved stay until it is.
      ...previous.filter(flow => flow.kind !== kind || flow.hasUnsaved || flow.period === period),
      ...(previous.some(flow => isSame(flow, kind, period)) ? [] : [{ kind, period, hasUnsaved: false }]),
    ]);
    setShown({ kind, period });
  };

  return {
    begun,
    isShown: (flow) => Boolean(shown) && isSame(flow, shown.kind, shown.period),
    isAnyShown: Boolean(shown),
    isBegun: (kind, period) => begun.some(flow => isSame(flow, kind, period)),
    show,
    // For a period that the person has not chosen. An answer that could not be saved yesterday still
    // belongs to yesterday, so it comes first.
    showNext: (kind, period) => show(kind, begun.find(flow => flow.kind === kind && flow.hasUnsaved)?.period ?? period),
    hide: () => setShown(null),
    finish: (kind, period) => {
      setBegun(previous => previous.filter(flow => !isSame(flow, kind, period)));
      setShown(null);
    },
    forgetAll: () => {
      setBegun([]);
      setShown(null);
    },
    setUnsaved,
  };
}
