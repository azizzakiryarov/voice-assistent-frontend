import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { AddTask } from './AddTask';
import { ChoiceBar } from './ChoiceBar';
import { FormScanPanel } from './FormScanPanel';
import { TextAnalysisPanel } from './TextAnalysisPanel';

const WAYS = ['task', 'text', 'photo'];

// The dialog stays in the page while it is closed. An analysis can take minutes, and it goes on
// although the person closes the dialog to do something else.
export function AddDialog({ isOpen, onClose, onCreate, onApproved, addNotification }) {
  const { t } = useLanguage();
  const [way, setWay] = useState('task');
  const [waitingReview, setWaitingReview] = useState(null);
  const dialog = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    const firstField = dialog.current.querySelector('[data-first-field]');
    (firstField?.offsetParent ? firstField : dialog.current).focus();
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = '';
      opener?.focus();
    };
  }, [isOpen]);

  // A review that got ready while the dialog was closed is what the person sees when opening it.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen && waitingReview) {
      setWay(waitingReview);
      setWaitingReview(null);
    }
  }

  const finish = () => {
    setWay('task');
    onClose();
  };

  const finishAnalysis = () => {
    setWaitingReview(null);
    onApproved();
    finish();
  };

  return (
    <div
      hidden={!isOpen}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-0 z-30 bg-black/60 [&:not([hidden])]:grid items-end md:items-center"
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('common.add')}
        tabIndex={-1}
        className="mx-auto max-h-[94vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-t-3xl bg-white p-5 outline-none sm:p-6 md:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">{t('common.add')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="grid h-12 w-12 place-items-center rounded-full bg-zinc-100 transition-colors hover:bg-zinc-200"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        <ChoiceBar
          label={t('add.way')}
          value={way}
          onChange={setWay}
          options={WAYS.map(value => ({ value, label: t(`add.ways.${value}`) }))}
        />

        <div hidden={way !== 'task'}>
          <AddTask
            onCreate={onCreate}
            onDone={() => {
              onApproved();
              finish();
            }}
            addNotification={addNotification}
          />
        </div>
        <div hidden={way !== 'text'}>
          <TextAnalysisPanel onReady={() => setWaitingReview('text')} onApproved={finishAnalysis} addNotification={addNotification} />
        </div>
        <div hidden={way !== 'photo'}>
          <FormScanPanel onReady={() => setWaitingReview('photo')} onApproved={finishAnalysis} addNotification={addNotification} />
        </div>
      </div>
    </div>
  );
}
