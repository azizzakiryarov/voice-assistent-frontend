import { Play } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

// Starts a focus session, or shows how it is going and leads back to it.
export function SessionButton({ session: { focus, left, open }, todoId, className, ...props }) {
  const { t, formatClock } = useLanguage();
  const isOtherTasksRest = focus?.phase === 'rest' && todoId && focus.todoId !== todoId;

  return (
    <button
      type="button"
      onClick={() => open(todoId ?? focus.todoId)}
      className={`flex min-h-12 items-center gap-2 rounded-full px-6 text-lg font-semibold transition-colors ${className}`}
      {...props}
    >
      <Play className="h-5 w-5 flex-shrink-0 rtl:-scale-x-100" aria-hidden="true" />
      {focus && !isOtherTasksRest ? t(`focus.goingOn.${focus.phase}`, { time: formatClock(left) }) : t('focus.start')}
    </button>
  );
}
