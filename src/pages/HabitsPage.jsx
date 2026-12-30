import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { addDays } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { useHabits } from '../useHabits';

const DAYS = 7;
const MAX_HABITS = 10;
const MAX_LENGTH = 100;
// More than this does not fit above a day on a narrow phone.
const MAX_WEEKDAY_LENGTH = 4;

function Habit({ habit: { id, name, doneDays }, days, today, onToggle, onRemove }) {
  const { t, formatDate } = useLanguage();
  const [isAsking, setIsAsking] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const removeButton = useRef(null);
  const weekday = days.some(day => formatDate(day, { weekday: 'short' }).length > MAX_WEEKDAY_LENGTH) ? 'narrow' : 'short';

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-zinc-200 py-4">
      <h2 id={`habit-${id}`} className="min-w-0 flex-1 break-words text-lg font-medium"><bdi>{name}</bdi></h2>
      <button
        ref={removeButton}
        type="button"
        onClick={() => setIsAsking(!isAsking)}
        aria-expanded={isAsking}
        aria-label={t('habits.remove', { name })}
        className="grid h-11 w-11 flex-none place-items-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 md:order-last"
      >
        <Trash2 className="h-5 w-5" aria-hidden="true" />
      </button>
      <div role="group" aria-labelledby={`habit-${id}`} className="grid w-full grid-cols-7 md:w-auto">
        {days.map(day => {
          const isDone = doneDays.includes(day);
          return (
            <button
              key={day}
              type="button"
              onClick={() => onToggle(day)}
              aria-pressed={isDone}
              aria-label={formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}
              className="flex min-w-11 flex-col items-center gap-1 rounded-xl py-1"
            >
              <span aria-hidden="true" className={`text-sm ${day === today ? 'font-bold text-accent' : 'text-zinc-600'}`}>
                {formatDate(day, { weekday })}
              </span>
              <span className={`grid h-9 w-9 place-items-center rounded-full border-[2.5px] ${
                isDone ? 'border-accent bg-accent text-white' : 'border-zinc-400'
              }`}
              >
                {isDone && <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />}
              </span>
            </button>
          );
        })}
      </div>
      {isAsking && (
        <div className="order-last flex w-full flex-wrap items-center gap-2.5 rounded-2xl bg-zinc-100 p-4">
          <p className="w-full">{t('habits.removeWarning')}</p>
          <button
            type="button"
            onClick={async () => {
              setIsRemoving(true);
              await onRemove();
              setIsRemoving(false);
            }}
            disabled={isRemoving}
            className="min-h-11 rounded-full bg-red-700 px-5 font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-60"
          >
            {t('habits.confirmRemove')}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAsking(false);
              removeButton.current.focus();
            }}
            className="min-h-11 rounded-full bg-white px-5 font-medium transition-colors hover:bg-zinc-200"
          >
            {t('common.cancel')}
          </button>
        </div>
      )}
    </li>
  );
}

// isHidden is true while something else covers the page. The habits can be changed there.
export function HabitsPage({ today, isHidden, addNotification }) {
  const { t, errorText } = useLanguage();
  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, index - DAYS + 1));
  const { habits, hasFailed, load, toggle, add, remove } = useHabits({
    from: days[0], to: today, isActive: !isHidden,
  });
  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const field = useRef(null);
  const fullText = useRef(null); // takes the place of the field
  const [changeCount, setChangeCount] = useState(0);

  useEffect(() => {
    // What had the focus can be gone after a habit was added or removed.
    if (changeCount > 0) (field.current ?? fullText.current)?.focus();
  }, [changeCount]);

  // Says if the change was saved. message is for when a habit was added or removed.
  const save = async (change, message) => {
    try {
      await change();
      if (message) {
        addNotification(message, 'success');
        setChangeCount(previous => previous + 1);
      }
      return true;
    } catch (error) {
      console.error('Failed to change the habits:', error);
      addNotification(errorText('habits.notSaved', error.response?.data?.message), 'error');
      return false;
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim() || isSaving) return;
    setIsSaving(true);
    if (await save(() => add(name), t('habits.added'))) setName('');
    setIsSaving(false);
  };

  return (
    <>
      <a href="#more" className="mb-1 inline-flex min-h-11 items-center gap-2 font-medium text-accent">
        <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
        {t('nav.more')}
      </a>
      <PageHeader title={t('habits.title')} subtitle={habits?.length > 0 ? t('habits.period') : undefined} />

      <div className="max-w-3xl">
        {hasFailed && (
          <div role="status" className="mb-4">
            <p>{t('habits.notLoaded')}</p>
            <button type="button" onClick={load} className="min-h-11 font-medium text-accent underline underline-offset-4">
              {t('calendar.retry')}
            </button>
          </div>
        )}
        {!habits && !hasFailed && <p role="status" className="text-zinc-600">{t('habits.loading')}</p>}
        {habits && (
          <>
            {habits.length === 0 && <p className="text-lg text-zinc-600">{t('habits.empty')}</p>}
            <ul>
              {habits.map(habit => (
                <Habit
                  key={habit.id}
                  habit={habit}
                  days={days}
                  today={today}
                  onToggle={day => save(() => toggle(habit.id, day))}
                  onRemove={() => save(() => remove(habit.id), t('habits.removed'))}
                />
              ))}
            </ul>
            {habits.length < MAX_HABITS ? (
              <form onSubmit={submit} className="mt-6 flex flex-wrap items-end gap-3">
                <label className="min-w-0 flex-1 basis-60 font-medium">
                  {t('habits.new')}
                  <input
                    ref={field}
                    dir="auto"
                    value={name}
                    onChange={event => setName(event.target.value)}
                    maxLength={MAX_LENGTH}
                    placeholder={t('habits.example')}
                    className="mt-1 h-12 w-full rounded-2xl border border-zinc-400 px-4 text-lg font-normal"
                  />
                </label>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-12 rounded-full bg-accent px-6 text-lg font-semibold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
                >
                  {t(isSaving ? 'common.saving' : 'common.add')}
                </button>
              </form>
            ) : <p ref={fullText} tabIndex={-1} className="mt-6 text-zinc-600 outline-none">{t('habits.full')}</p>}
          </>
        )}
      </div>
    </>
  );
}
