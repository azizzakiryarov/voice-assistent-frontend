import { useState } from 'react';
import { addDays, today } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { ChoiceBar } from './ChoiceBar';
import { VoiceCommandReview } from './VoiceCommandReview';
import { VoiceRecorder } from './VoiceRecorder';

const FIELD_STYLE = 'min-h-14 w-full rounded-2xl border-2 border-zinc-300 bg-white px-4 text-lg outline-none focus:border-zinc-950';

export function AddTask({ onCreate, onDone, addNotification }) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('today');
  const [otherDate, setOtherDate] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);
  const [voicePreview, setVoicePreview] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const finish = () => {
    setTitle('');
    setWhen('today');
    setOtherDate('');
    setAudioUrl(null);
    setVoicePreview(null);
    onDone();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!title.trim()) {
      addNotification(t('tasks.descriptionRequired'), 'warning');
      return;
    }

    try {
      setIsSaving(true);
      const dueDate = { today: today(), tomorrow: addDays(today(), 1), other: otherDate }[when];
      await onCreate({ description: title, dueDate, completed: false, ...(audioUrl && { audioUrl }) });
      addNotification(t('tasks.created'), 'success');
      finish();
    } catch (error) {
      console.error('Failed to create todo:', error);
      addNotification(t('tasks.errors.create'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVoicePreview = (preview) => {
    setVoicePreview(preview);
    setTitle(preview.transcription || ''); // Kept if the review is cancelled, so that nothing has to be said again.
    addNotification(t('voice.ready'), 'info');
  };

  if (voicePreview) {
    return (
      <div className="space-y-4">
        {voicePreview.transcription && (
          <div>
            <h3 className="font-medium">{t('voice.transcription')}</h3>
            <p dir="auto" className="mt-1 text-zinc-600">{voicePreview.transcription}</p>
          </div>
        )}
        {audioUrl && <audio src={audioUrl} controls aria-label={t('voice.recordingLabel')} className="h-10 w-full" />}
        <VoiceCommandReview
          preview={voicePreview}
          addNotification={addNotification}
          onApproved={finish}
          onCancel={() => {
            setVoicePreview(null);
            addNotification(t('voice.cancelled'), 'info');
          }}
        />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <input
        type="text"
        data-first-field
        dir="auto"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={t('add.titlePlaceholder')}
        aria-label={t('add.titlePlaceholder')}
        autoComplete="off"
        className={FIELD_STYLE}
      />

      <div className="space-y-2">
        <p className="font-medium">{t('add.speak')}</p>
        <VoiceRecorder
          onRecordingComplete={(url) => {
            setAudioUrl(url);
            addNotification(t('voice.recorded'), 'success');
          }}
          onPreviewReceived={handleVoicePreview}
        />
      </div>

      <div className="space-y-2">
        <p className="font-medium">{t('add.when')}</p>
        <ChoiceBar
          label={t('add.when')}
          value={when}
          onChange={setWhen}
          options={[
            { value: 'today', label: t('nav.today') },
            { value: 'tomorrow', label: t('tasks.groups.tomorrow') },
            { value: 'other', label: t('add.otherDate') },
          ]}
        />
        {when === 'other' && (
          <input
            type="date"
            required
            min={today()}
            value={otherDate}
            onChange={(event) => setOtherDate(event.target.value)}
            aria-label={t('tasks.dueDate')}
            className={FIELD_STYLE}
          />
        )}
      </div>

      <button
        type="submit"
        disabled={isSaving}
        className="min-h-[3.25rem] w-full rounded-full bg-zinc-950 px-6 font-semibold text-white transition-colors hover:bg-zinc-800 disabled:bg-zinc-500"
      >
        {t(isSaving ? 'common.saving' : 'common.save')}
      </button>
    </form>
  );
}
