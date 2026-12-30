import { useEffect, useRef, useState } from 'react';
import { mondayOf } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { chosenTasks, tasksToChooseFrom } from '../tasks';
import { useTaskChoice } from '../useTaskChoice';
import { TaskChoice } from './TaskChoice';

export function ChooseTasks({ today, tasks, onSave, onClose }) {
  const { t, locale } = useLanguage();
  const saved = chosenTasks(tasks, today);
  const choice = useTaskChoice(tasksToChooseFrom(tasks, today, mondayOf(today, locale), saved), saved);
  const isMoving = choice.chosenTasks.some(task => task.dueDate !== today);
  const [isSaving, setIsSaving] = useState(false);
  const heading = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current.focus();
  }, []);

  const save = async () => {
    setIsSaving(true);
    const isSaved = await onSave(choice.chosen);
    if (isSaved) onClose();
    else setIsSaving(false);
  };

  return (
    <div className="max-w-2xl">
      <h1 ref={heading} tabIndex={-1} className="text-balance text-3xl font-bold leading-tight outline-none md:text-4xl">
        {t('choose.title')}
      </h1>
      <p className="mb-6 mt-2 text-zinc-600">{t('choose.hint')}</p>

      <fieldset disabled={isSaving} className="min-w-0 space-y-7">
        <TaskChoice choice={choice} day={today} />
      </fieldset>

      {/* Above the menu on a phone, so that a long list never hides how to save. */}
      <div className="sticky bottom-24 mt-6 rounded-3xl bg-white/95 py-3 md:bottom-0">
        <p role="status" className="text-sm text-zinc-600 [&:not(:empty)]:pb-3">
          {[choice.isFull && t('choose.full'), isMoving && t('choose.moves')].filter(Boolean).join(' ')}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={save}
            disabled={isSaving}
            className="min-h-12 rounded-full bg-accent px-7 text-lg font-semibold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
          >
            {t(isSaving ? 'common.saving' : 'common.save')}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="min-h-12 rounded-full bg-zinc-100 px-6 text-lg font-medium transition-colors hover:bg-zinc-200 disabled:opacity-60"
          >
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
