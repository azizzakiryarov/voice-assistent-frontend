import { useEffect, useState } from 'react';
import { Annoyed, ArrowLeft, Frown, Laugh, Meh, Smile, X } from 'lucide-react';
import { addDays } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { useDayReview } from '../useDayReview';
import { useFullScreen } from '../useFullScreen';
import { useTaskChoice } from '../useTaskChoice';
import { TaskChoice } from './TaskChoice';

const MAX_LENGTH = 2000;
const SCALE = [1, 2, 3, 4, 5];
const FACES = [Frown, Annoyed, Meh, Smile, Laugh];
const ROUND = 'grid h-12 w-12 flex-none place-items-center rounded-full bg-zinc-100 transition-colors hover:bg-zinc-200';

function Scale({ value, onChange, labelledBy, children }) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-5 gap-1.5 sm:gap-3">
      {SCALE.map(number => (
        <button
          key={number}
          type="button"
          aria-pressed={value === number}
          onClick={() => onChange(value === number ? null : number)}
          className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-0.5 py-3 transition-colors ${
            value === number ? 'bg-accent text-white' : 'bg-zinc-100 hover:bg-zinc-200'
          }`}
        >
          {children(number)}
        </button>
      ))}
    </div>
  );
}

function Questions({ day, nextDay, today, review, choice, step, setStep, onFinish, onClose, addNotification }) {
  const { t, errorText, formatDate, formatNumber } = useLanguage();
  const [isSaving, setIsSaving] = useState(false);
  const { answers, answer } = review;
  const isForToday = nextDay === today; // after midnight
  const steps = ['score', 'mood', 'memory', ...(choice.sections.length > 0 ? ['tomorrow'] : [])];
  const index = Math.min(step, steps.length - 1);
  const name = steps[index];
  const isLast = index === steps.length - 1;
  const dialog = useFullScreen({ view: answers ? name : 'loading', onEscape: () => !isSaving && onClose() });

  // Every answer is saved before the next question, so the person can stop at any time.
  const goOn = async (save, todoIds) => {
    setIsSaving(true);
    try {
      await save();
    } catch (error) {
      console.error('Failed to save the review of the day:', error);
      addNotification(errorText('endDay.notSaved', error.response?.data?.message), 'error');
      setIsSaving(false);
      return;
    }
    if (!isLast) setStep(index + 1);
    else if (await onFinish(nextDay, todoIds)) return;
    setIsSaving(false);
  };

  const answerAndGoOn = () => goOn(review.save, choice.isChanged ? choice.chosen : null);
  const skip = () => goOn(name === 'tomorrow' ? review.save : () => review.skip(name), null);

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={answers ? undefined : t('endDay.open')}
      aria-labelledby={answers ? 'end-day-question' : undefined}
      tabIndex={-1}
      className="fixed inset-0 z-30 overflow-y-auto bg-white outline-none"
    >
      <div className="mx-auto flex min-h-full max-w-2xl flex-col p-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={index > 0 ? () => setStep(index - 1) : onClose}
            disabled={isSaving}
            aria-label={t(index > 0 ? 'endDay.back' : 'common.close')}
            className={ROUND}
          >
            {index > 0
              ? <ArrowLeft className="h-6 w-6 rtl:-scale-x-100" aria-hidden="true" />
              : <X className="h-6 w-6" aria-hidden="true" />}
          </button>
          <div
            role="progressbar"
            aria-label={t('endDay.step', { step: index + 1, count: steps.length })}
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={index + 1}
            className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200"
          >
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
          </div>
          {index > 0 && (
            <button type="button" onClick={onClose} disabled={isSaving} aria-label={t('common.close')} className={ROUND}>
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          )}
        </div>

        {!answers && (
          <div role="status" className="my-auto text-lg">
            {review.hasFailed ? (
              <>
                <p>{t('endDay.notLoaded')}</p>
                <button type="button" onClick={review.load} className="min-h-11 font-medium text-accent underline underline-offset-4">
                  {t('calendar.retry')}
                </button>
              </>
            ) : <p className="text-zinc-600">{t('endDay.loading')}</p>}
          </div>
        )}

        {answers && (
          <>
            <div className={`w-full ${name === 'tomorrow' ? 'pt-8' : 'my-auto py-8'}`}>
              <p className="text-zinc-600">
                {formatDate(name === 'tomorrow' ? nextDay : day, { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
              <h2 id="end-day-question" className="mb-6 text-balance text-3xl font-bold leading-tight md:text-4xl">
                {t(name === 'tomorrow' && isForToday ? 'choose.title' : `endDay.${name}.title`)}
              </h2>

              <fieldset disabled={isSaving} className="min-w-0">
                {name === 'score' && (
                  <>
                    <Scale value={answers.score} onChange={value => answer('score', value)} labelledBy="end-day-question">
                      {number => <span className="text-2xl font-bold">{formatNumber(number)}</span>}
                    </Scale>
                    <p className="mt-2 flex justify-between gap-4 text-zinc-600">
                      <span>{t('endDay.score.lowest')}</span>
                      <span className="text-end">{t('endDay.score.highest')}</span>
                    </p>
                  </>
                )}
                {name === 'mood' && (
                  <Scale value={answers.mood} onChange={value => answer('mood', value)} labelledBy="end-day-question">
                    {number => {
                      const Face = FACES[number - 1];
                      return (
                        <>
                          <Face className="h-9 w-9" strokeWidth={1.7} aria-hidden="true" />
                          <span className="max-w-full break-words text-xs font-medium sm:text-sm">{t(`endDay.mood.${number}`)}</span>
                        </>
                      );
                    }}
                  </Scale>
                )}
                {name === 'memory' && (
                  <>
                    <p id="end-day-hint" className="mb-3 text-zinc-600">{t('endDay.memory.hint')}</p>
                    <textarea
                      data-first-field
                      dir="auto"
                      rows={4}
                      maxLength={MAX_LENGTH}
                      value={answers.memory ?? ''}
                      onChange={event => answer('memory', event.target.value)}
                      aria-labelledby="end-day-question"
                      aria-describedby="end-day-hint"
                      className="w-full rounded-2xl border border-zinc-400 px-4 py-3 text-lg"
                    />
                  </>
                )}
                {name === 'tomorrow' && (
                  <>
                    <p className="mb-6 text-zinc-600">{t('choose.hint')}</p>
                    <div className="space-y-7">
                      <TaskChoice choice={choice} day={nextDay} />
                    </div>
                  </>
                )}
              </fieldset>
            </div>

            <div className="sticky bottom-0 bg-white/95 py-3">
              <p role="status" className="text-sm text-zinc-600 [&:not(:empty)]:pb-3">
                {name === 'tomorrow' && [
                  choice.isFull && t('choose.full'),
                  choice.isMoving && t(isForToday ? 'choose.moves' : 'endDay.tomorrow.moves'),
                ].filter(Boolean).join(' ')}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={answerAndGoOn}
                  disabled={isSaving}
                  className="min-h-12 rounded-full bg-accent px-7 text-lg font-semibold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
                >
                  {isSaving ? t('common.saving') : t(isLast ? 'endDay.finish' : 'endDay.next')}
                </button>
                <button
                  type="button"
                  onClick={skip}
                  disabled={isSaving}
                  className="min-h-12 rounded-full bg-zinc-100 px-6 text-lg font-medium transition-colors hover:bg-zinc-200 disabled:opacity-60"
                >
                  {t('endDay.skip')}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// A few short questions, one at a time. The component stays in the page while it is closed,
// so the person can close it, look something up and go on where they were.
export function EndDay({ isOpen, day, today, tasks, onUnsavedChange, ...props }) {
  // The questions can be left open for days, and nobody plans a day that has passed.
  const dayAfter = addDays(day, 1);
  const nextDay = dayAfter < today ? today : dayAfter;
  const review = useDayReview(day, isOpen);
  const choice = useTaskChoice({ tasks, today, day: nextDay });
  const [step, setStep] = useState(0);
  const { hasUnsaved } = review;

  useEffect(() => {
    onUnsavedChange(hasUnsaved);
    return () => onUnsavedChange(false);
  }, [hasUnsaved, onUnsavedChange]);

  return isOpen && (
    <Questions
      day={day}
      nextDay={nextDay}
      today={today}
      review={review}
      choice={choice}
      step={step}
      setStep={setStep}
      {...props}
    />
  );
}
