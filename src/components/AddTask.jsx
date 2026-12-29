import { useRef, useState } from 'react';
import { PRIVATE } from '../areas';
import { addDays, today } from '../dates';
import { useLanguage } from '../i18n/LanguageContext';
import { AreaChoice } from './AreaChoice';
import { ChoiceBar } from './ChoiceBar';
import { VoiceCommandReview } from './VoiceCommandReview';
import { VoiceRecorder } from './VoiceRecorder';

const FIELD_STYLE = 'min-h-14 w-full rounded-2xl border-2 border-zinc-300 bg-white px-4 text-lg outline-none focus:border-zinc-950';

export function AddTask({ isShown, onCreate, onReady, onSaved, addNotification }) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('today');
  const [otherDate, setOtherDate] = useState('');
  const [area, setArea] = useState(PRIVATE);
  const [audioUrl, setAudioUrl] = useState(null);
  const [voicePreview, setVoicePreview] = useState(null);
  const [voiceArea, setVoiceArea] = useState(PRIVATE);
  const recordedArea = useRef(PRIVATE); // The form can be used for something else before the answer comes.
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    if (!title.trim()) {
      addNotification(t('tasks.descriptionRequired'), 'warning');
      return;
    }

    try {
      setIsSaving(true);
      const dueDate = { today: today(), tomorrow: addDays(today(), 1), other: otherDate }[when];
      await onCreate({ description: title, dueDate, area, completed: false, ...(audioUrl && { audioUrl }) });
      addNotification(t('tasks.created'), 'success');
      setTitle('');
      setWhen('today');
      setOtherDate('');
      setArea(PRIVATE);
      setAudioUrl(null);
      onSaved();
    } catch (error) {
      console.error('Failed to create todo:', error);
      addNotification(t('tasks.errors.create'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVoicePreview = (preview) => {
    setVoicePreview(preview);
    setVoiceArea(recordedArea.current);
    addNotification(t('voice.ready'), 'info');
    onReady();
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
          area={voiceArea}
          onAreaChange={setVoiceArea}
          addNotification={addNotification}
          onApproved={() => {
            setVoicePreview(null);
            setAudioUrl(null);
            if (!title.trim()) setArea(PRIVATE);
            onSaved();
          }}
          onCancel={() => {
            // What was said is kept, so that nothing has to be said again. It is still work if it was.
            if (!title.trim()) {
              setTitle(voicePreview.transcription || '');
              setArea(voiceArea);
            }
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
        readOnly={isSaving}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={t('add.titlePlaceholder')}
        aria-label={t('add.titlePlaceholder')}
        autoComplete="off"
        className={FIELD_STYLE}
      />

      <div className="space-y-2">
        <p className="font-medium">{t('add.speak')}</p>
        <VoiceRecorder
          isShown={isShown}
          onStop={() => { recordedArea.current = area; }}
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

      <AreaChoice value={area} onChange={setArea} />

      <button
        type="submit"
        aria-disabled={isSaving}
        className="min-h-[3.25rem] w-full rounded-full bg-zinc-950 px-6 font-semibold text-white transition-colors hover:bg-zinc-800 aria-disabled:bg-zinc-500"
      >
        {t(isSaving ? 'common.saving' : 'common.save')}
      </button>
    </form>
  );
}
