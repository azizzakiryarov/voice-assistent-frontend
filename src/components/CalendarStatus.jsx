import { useLanguage } from '../i18n/LanguageContext';

// Says when events are missing: they are on their way, one calendar is not answering, or none of them are.
export function CalendarStatus({ calendar }) {
  const { t, errorText } = useLanguage();
  const { isLoading, error, unavailable, retry } = calendar;
  const isIncomplete = Boolean(error) || unavailable.length > 0;

  return (
    <div role="status">
      {isLoading && <p className="py-2 text-zinc-600">{t('calendar.loading')}</p>}
      {isIncomplete && (
        <div className="mb-4 rounded-2xl bg-zinc-100 px-5 py-4">
          <p>
            {error
              ? errorText('calendar.error', error.detail)
              : t('calendar.unavailable', { names: unavailable.join(', ') })}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-1 min-h-11 font-medium text-accent underline underline-offset-4"
          >
            {t('calendar.retry')}
          </button>
        </div>
      )}
    </div>
  );
}
