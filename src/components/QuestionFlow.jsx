import { useEffect, useState } from 'react';
import { Annoyed, ArrowLeft, Frown, Laugh, Meh, Smile, X } from 'lucide-react';
import { addDays, mondayOf } from '../dates';
import { DAY, FLOWS } from '../flows';
import { useLanguage } from '../i18n/LanguageContext';
import { tasksToChooseFrom } from '../tasks';
import { useAnswers } from '../useAnswers';
import { useFullScreen } from '../useFullScreen';
import { useHabits } from '../useHabits';
import { useTaskChoice } from '../useTaskChoice';
import { HabitChoice } from './HabitChoice';
import { TaskChoice } from './TaskChoice';

const MAX_LENGTH = 2000;
const SCALE = [1, 2, 3, 4, 5];
const FACES = [Frown, Annoyed, Meh, Smile, Laugh];
const NO_HABITS = { habits: [], hasFailed: false };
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

function Questions({
  kind, period, target, today, review, habits, choice, position, setPosition, onFinish, onClose, addNotification,
}) {
  const { t, locale, errorText, formatDate, formatNumber, formatWeek } = useLanguage();
  const [isSaving, setIsSaving] = useState(false);
  const { answers, answer } = review;
  const isReady = Boolean(answers) && Boolean(habits.habits);
  const hasFailed = review.hasFailed || habits.hasFailed;
  const flow = FLOWS[kind];
  const isDay = flow.scope === DAY;
  const hasBegun = target === (isDay ? today : mondayOf(today, locale)); // the day or week to choose tasks for
  const questions = flow.questions.filter(question => (
    (question.type !== 'tasks' || choice.sections.length > 0) && (question.type !== 'habits' || habits.habits?.length > 0)
  ));
  const remaining = questions.findIndex(question => flow.questions.indexOf(question) >= position);
  const index = remaining < 0 ? questions.length - 1 : remaining;
  const goTo = (next) => setPosition(flow.questions.indexOf(questions[next]));
  const { type, name, title, titleNow = title, hint, moves, movesNow = moves } = questions[index];
  const isLast = index === questions.length - 1;
  const shownPeriod = type === 'tasks' ? target : period;
  const shownWeek = formatWeek(shownPeriod);
  const isMoving = Boolean(moves) && choice.chosenTasks.some(task => (
    isDay ? task.dueDate !== target : task.chosenWeek && task.chosenWeek !== target
  ));
  const dialog = useFullScreen({ view: isReady ? title : 'loading', onEscape: () => !isSaving && onClose() });

  // Every answer is saved before the next question, so the person can stop at any time.
  const goOn = async (save, todoIds) => {
    setIsSaving(true);
    try {
      await save();
    } catch (error) {
      console.error('Failed to save the answers:', error);
      addNotification(errorText('questions.notSaved', error.response?.data?.message), 'error');
      setIsSaving(false);
      return;
    }
    if (!isLast) goTo(index + 1);
    else if (await onFinish(target, todoIds)) return;
    setIsSaving(false);
  };

  const answerAndGoOn = () => goOn(review.save, choice.isChanged ? choice.chosen : null);
  const toggleHabit = async (id) => {
    try {
      await habits.toggle(id, period);
    } catch (error) {
      console.error('Failed to save the habit:', error);
      addNotification(errorText('habits.notSaved', error.response?.data?.message), 'error');
    }
  };
  const loadAgain = () => {
    if (review.hasFailed) review.load();
    if (habits.hasFailed) habits.load();
  };
  const skip = () => goOn(type === 'tasks' ? review.save : () => review.skip(name), null);

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={isReady ? undefined : t(flow.title)}
      aria-labelledby={isReady ? 'question' : undefined}
      tabIndex={-1}
      className="fixed inset-0 z-30 overflow-y-auto bg-white outline-none"
    >
      <div className="mx-auto flex min-h-full max-w-2xl flex-col p-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={index > 0 ? () => goTo(index - 1) : onClose}
            disabled={isSaving}
            aria-label={t(index > 0 ? 'questions.back' : 'common.close')}
            className={ROUND}
          >
            {index > 0
              ? <ArrowLeft className="h-6 w-6 rtl:-scale-x-100" aria-hidden="true" />
              : <X className="h-6 w-6" aria-hidden="true" />}
          </button>
          <div
            role="progressbar"
            aria-label={t('questions.step', { step: index + 1, count: questions.length })}
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={index + 1}
            className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200"
          >
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
          </div>
          {index > 0 && (
            <button type="button" onClick={onClose} disabled={isSaving} aria-label={t('common.close')} className={ROUND}>
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          )}
        </div>

        {!isReady && (
          <div role="status" className="my-auto text-lg">
            {hasFailed ? (
              <>
                <p>{t('questions.notLoaded')}</p>
                <button type="button" onClick={loadAgain} className="min-h-11 font-medium text-accent underline underline-offset-4">
                  {t('calendar.retry')}
                </button>
              </>
            ) : <p className="text-zinc-600">{t('questions.loading')}</p>}
          </div>
        )}

        {isReady && (
          <>
            <div className={`w-full ${type === 'tasks' ? 'pt-8' : 'my-auto py-8'}`}>
              <p className="text-zinc-600">
                {isDay
                  ? formatDate(shownPeriod, { weekday: 'long', day: 'numeric', month: 'long' })
                  : `${shownWeek.name} · ${shownWeek.days}`}
              </p>
              <h2 id="question" className="mb-6 text-balance text-3xl font-bold leading-tight md:text-4xl">
                {t(hasBegun ? titleNow : title)}
              </h2>

              <fieldset disabled={isSaving} className="min-w-0">
                {type === 'score' && (
                  <>
                    <Scale value={answers.score} onChange={value => answer(name, value)} labelledBy="question">
                      {number => <span className="text-2xl font-bold">{formatNumber(number)}</span>}
                    </Scale>
                    <p className="mt-2 flex justify-between gap-4 text-zinc-600">
                      <span>{t('endDay.score.lowest')}</span>
                      <span className="text-end">{t('endDay.score.highest')}</span>
                    </p>
                  </>
                )}
                {type === 'mood' && (
                  <Scale value={answers.mood} onChange={value => answer(name, value)} labelledBy="question">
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
                {type === 'habits' && <HabitChoice habits={habits.habits} day={period} onToggle={toggleHabit} />}
                {type === 'text' && (
                  <>
                    <p id="question-hint" className="mb-3 text-zinc-600">{t('questions.short')}</p>
                    <textarea
                      data-first-field
                      dir="auto"
                      rows={4}
                      maxLength={MAX_LENGTH}
                      value={answers[name] ?? ''}
                      onChange={event => answer(name, event.target.value)}
                      aria-labelledby="question"
                      aria-describedby="question-hint"
                      className="w-full rounded-2xl border border-zinc-400 px-4 py-3 text-lg"
                    />
                  </>
                )}
                {type === 'tasks' && (
                  <>
                    <p className="mb-6 text-zinc-600">{t(hint)}</p>
                    <div className="space-y-7">
                      <TaskChoice choice={choice} day={isDay ? target : null} />
                    </div>
                  </>
                )}
              </fieldset>
            </div>

            <div className="sticky bottom-0 bg-white/95 py-3">
              <p role="status" className="text-sm text-zinc-600 [&:not(:empty)]:pb-3">
                {type === 'tasks' && [
                  choice.isFull && t('choose.full'),
                  isMoving && t(hasBegun ? movesNow : moves),
                ].filter(Boolean).join(' ')}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={answerAndGoOn}
                  disabled={isSaving}
                  className="min-h-12 rounded-full bg-accent px-7 text-lg font-semibold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
                >
                  {isSaving ? t('common.saving') : t(isLast ? 'questions.finish' : 'questions.next')}
                </button>
                {/* A habit is saved as soon as it is ticked off, so there is nothing to skip. */}
                {type !== 'habits' && (
                  <button
                    type="button"
                    onClick={skip}
                    disabled={isSaving}
                    className="min-h-12 rounded-full bg-zinc-100 px-6 text-lg font-medium transition-colors hover:bg-zinc-200 disabled:opacity-60"
                  >
                    {t('questions.skip')}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// What the last question chooses tasks for: a day, or a week by its Monday. The questions can be left
// open for days, and nobody plans a day or a week that has passed.
function targetOf(kind, period, today, locale) {
  const { scope, daysAhead } = FLOWS[kind];
  const next = addDays(period, daysAhead);
  const earliest = scope === DAY ? today : mondayOf(today, locale);
  return next < earliest ? earliest : next;
}

// A few short questions, one at a time. The component stays in the page while it is closed,
// so the person can close it, look something up and go on where they were.
// period is the day the questions are about, or the Monday of the week.
export function QuestionFlow({ kind, period, isOpen, today, tasks, onUnsavedChange, onFinish, ...props }) {
  const { locale } = useLanguage();
  const target = targetOf(kind, period, today, locale);
  const { scope } = FLOWS[kind];
  const review = useAnswers(scope, period, isOpen);
  const saved = scope.chosen(tasks, target);
  // What did not get done during the week comes first when the person looks back on it.
  const monday = scope === DAY ? mondayOf(target, locale) : period;
  const choice = useTaskChoice(tasksToChooseFrom(tasks, today, monday, saved), saved);
  const asksForHabits = FLOWS[kind].questions.some(({ type }) => type === 'habits');
  const habits = useHabits({ from: period, to: period, isActive: isOpen && asksForHabits });
  // A place in the whole flow, so that the person stays on the same question when another one comes or goes.
  const [position, setPosition] = useState(0);
  const { hasUnsaved } = review;

  useEffect(() => {
    onUnsavedChange(kind, period, hasUnsaved);
  }, [kind, period, hasUnsaved, onUnsavedChange]);

  return isOpen && (
    <Questions
      kind={kind}
      period={period}
      target={target}
      today={today}
      review={review}
      choice={choice}
      habits={asksForHabits ? habits : NO_HABITS}
      position={position}
      setPosition={setPosition}
      onFinish={(...choiceMade) => onFinish(kind, period, ...choiceMade)}
      {...props}
    />
  );
}
