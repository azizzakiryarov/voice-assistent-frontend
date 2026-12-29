import { useState } from 'react';
import { approveVoiceCommand } from '../api';
import { WORK } from '../areas';
import { useLanguage } from '../i18n/LanguageContext';
import { AreaChoice } from './AreaChoice';

// What the assistant understood from a recording. Nothing is saved until it is approved.
export function VoiceCommandReview({ preview, initialArea, onApproved, onCancel, addNotification }) {
  const { t, codeText, errorText } = useLanguage();
  const [command, setCommand] = useState(preview);
  const [area, setArea] = useState(initialArea);
  const [isApproving, setIsApproving] = useState(false);

  const updateField = (section, field, value) => {
    setCommand(previous => ({ ...previous, [section]: { ...previous[section], [field]: value } }));
  };

  const updateParticipant = (field, value) => {
    const [first = { name: '', email: '' }, ...others] = command.meeting?.participants || [];
    updateField('meeting', 'participants', [{ ...first, [field]: value }, ...others]);
  };

  const approve = async () => {
    try {
      setIsApproving(true);
      const result = await approveVoiceCommand({
        ...command,
        todo: command.todo && { ...command.todo, area },
        meeting: command.meeting && { ...command.meeting, area },
      });

      if (result?.type === 'TODO') {
        addNotification(t('voice.todoSaved'), 'success');
      } else if (result?.type === 'MEETING') {
        const savedText = area === WORK ? 'voice.workMeetingSaved' : 'voice.meetingSaved';
        addNotification(
          result.googleSynced ? t(savedText) : errorText('voice.meetingNotSynced', result.message),
          result.googleSynced ? 'success' : 'warning'
        );
      } else {
        addNotification(t('voice.handled'), 'success');
      }
      onApproved();
    } catch (error) {
      console.error('Failed to approve voice command:', error);
      addNotification(errorText('voice.errors.approve', error.response?.data?.message), 'error');
      setIsApproving(false);
    }
  };

  return (
    <fieldset disabled={isApproving} className="min-w-0 space-y-3 rounded-2xl border border-teal-200 bg-teal-50 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-zinc-950">{t('voice.review')}</h3>
        <span className="rounded-full border border-teal-200 bg-white px-2 py-1 text-xs font-medium text-teal-700">
          {codeText('voice.type', command.type)}
        </span>
      </div>

      {command.type === 'TODO' && (
        <>
          <input
            type="text"
            value={command.todo?.description || ''}
            onChange={(e) => updateField('todo', 'description', e.target.value)}
            className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-100"
            dir="auto"
            placeholder={t('common.description')}
          />
          <input
            type="date"
            aria-label={t('tasks.dueDate')}
            value={command.todo?.dueDate || ''}
            onChange={(e) => updateField('todo', 'dueDate', e.target.value || null)}
            className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-100"
          />
        </>
      )}

      {command.type === 'MEETING' && (
        <>
          <input
            type="text"
            value={command.meeting?.title || ''}
            onChange={(e) => updateField('meeting', 'title', e.target.value)}
            className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-100"
            dir="auto"
            placeholder={t('voice.titlePlaceholder')}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="datetime-local"
              aria-label={t('voice.start')}
              value={command.meeting?.startTimestamp?.slice(0, 16) || ''}
              onChange={(e) => updateField('meeting', 'startTimestamp', e.target.value ? `${e.target.value}:00` : null)}
              className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-100"
            />
            <input
              type="datetime-local"
              aria-label={t('voice.end')}
              value={command.meeting?.endTimestamp?.slice(0, 16) || ''}
              onChange={(e) => updateField('meeting', 'endTimestamp', e.target.value ? `${e.target.value}:00` : null)}
              className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-100"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={command.meeting?.participants?.[0]?.name || ''}
              onChange={(e) => updateParticipant('name', e.target.value)}
              className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-100"
              dir="auto"
              placeholder={t('voice.participant')}
            />
            <input
              type="email"
              value={command.meeting?.participants?.[0]?.email || ''}
              onChange={(e) => updateParticipant('email', e.target.value)}
              className="min-h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-100"
              placeholder={t('voice.participantEmail')}
            />
          </div>
        </>
      )}

      {command.type === 'UNKNOWN' && (
        <p className="text-sm text-zinc-700">
          {t('voice.unknown')}
        </p>
      )}

      {command.type !== 'UNKNOWN' && <AreaChoice value={area} onChange={setArea} />}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={approve}
          disabled={command.type === 'UNKNOWN'}
          className="min-h-10 flex-1 rounded-lg bg-emerald-600 px-3 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:bg-zinc-300"
        >
          {t(isApproving ? 'common.saving' : 'common.approve')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-10 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          {t('common.cancel')}
        </button>
      </div>
    </fieldset>
  );
}
