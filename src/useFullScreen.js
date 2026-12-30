import { useEffect, useRef, useState } from 'react';
import { ignoreDoubleClick } from './doubleClick';

// For a dialog over the whole screen. Returns a ref for its outer element. view changes when the content
// is replaced: the focus would otherwise be lost, and a double click would land on the next view.
export function useFullScreen({ view, onEscape }) {
  const dialog = useRef(null);
  const [opener] = useState(() => document.activeElement); // before the dialog takes the focus
  const escape = useRef(onEscape);

  useEffect(() => {
    escape.current = onEscape;
  });

  useEffect(() => {
    (dialog.current.querySelector('[data-first-field]') ?? dialog.current).focus();
    dialog.current.scrollTop = 0;
    ignoreDoubleClick();
  }, [view]);

  useEffect(() => {
    const listen = (event) => event.key === 'Escape' && escape.current();
    document.addEventListener('keydown', listen);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', listen);
      document.body.style.overflow = '';
      opener?.focus?.();
      ignoreDoubleClick();
    };
  }, [opener]);

  return dialog;
}
