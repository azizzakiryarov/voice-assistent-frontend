import { WORK } from '../areas';
import { timeOn, tint } from '../calendar';
import { useLanguage } from '../i18n/LanguageContext';

// One event, as it looks on one of its days.
export function CalendarEvent({ event, day, calendar, isInWeek = false }) {
  const { t, formatTime } = useLanguage();
  const time = timeOn(event, day);
  const source = calendar?.name ?? (event.area === WORK ? t('calendar.onlyInPlanner') : '');

  const timeText = () => {
    if (!time) return t('calendar.allDay');
    if (!time.end) return t('calendar.from', { time: formatTime(time.start) });
    if (!time.start) return t('calendar.until', { time: formatTime(time.end) });
    if (time.start === time.end) return formatTime(time.start);
    return (
      <>
        <span className="whitespace-nowrap">{formatTime(time.start)}–</span>
        <span className="whitespace-nowrap">{formatTime(time.end)}</span>
      </>
    );
  };

  return (
    <li
      title={source}
      className={`hyphens-auto break-words rounded-xl bg-zinc-100 px-4 py-2.5 leading-snug ${isInWeek ? 'xl:px-3 xl:text-sm' : ''}`}
      style={tint(calendar?.color)}
    >
      <span className="font-medium">
        <bdi>{event.title || t('calendar.busy')}</bdi>
      </span>
      <span className="block text-sm text-zinc-800">{timeText()}</span>
      {/* Seven days next to each other have no room for it. The colours are explained above the week. */}
      <span className={`block text-sm text-zinc-800 ${isInWeek && calendar ? 'xl:sr-only' : ''}`}>
        <bdi>{source}</bdi>
      </span>
    </li>
  );
}
