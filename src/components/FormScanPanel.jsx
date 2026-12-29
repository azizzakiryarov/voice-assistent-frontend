import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Camera,
  ClipboardList,
  FileImage,
  Loader2,
  Trash2,
  Upload
} from 'lucide-react';
import { approveFormScan, scanForm } from '../api';
import { PRIVATE, presetArea } from '../areas';
import { useLanguage } from '../i18n/LanguageContext';
import { AnalysisWarning } from './AnalysisWarning';
import { AreaChoice } from './AreaChoice';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];

const toInputDateTime = (value) => (value ? value.slice(0, 16) : '');
const toApiDateTime = (value, allDay) => {
  if (!value) return null;
  return allDay ? value.slice(0, 10) : `${value}:00`;
};

const withDefaults = (scan) => ({
  ...scan,
  events: (scan.suggestedCalendarEvents || []).map(event => ({ ...event })),
  todos: (scan.suggestedTodos || []).map(todo => ({ ...todo })),
  warnings: scan.warnings || [],
});

export function FormScanPanel({ onReady, onApproved, addNotification }) {
  const { t, codeText, errorText, formatPercent } = useLanguage();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [scan, setScan] = useState(null);
  const [area, setArea] = useState(PRIVATE);
  const [isScanning, setIsScanning] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const suggestedCount = useMemo(() => (
    (scan?.events?.length || 0) + (scan?.todos?.length || 0)
  ), [scan]);

  const chooseFile = (event) => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!acceptedTypes.includes(selected.type)) {
      addNotification(t('scan.wrongType'), 'warning');
      event.target.value = '';
      return;
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      addNotification(t('scan.tooLarge'), 'warning');
      event.target.value = '';
      return;
    }
    setFile(selected);
    setScan(null);
  };

  const startScan = async () => {
    if (!file) {
      addNotification(t('scan.photoRequired'), 'warning');
      return;
    }
    try {
      setIsScanning(true);
      const result = await scanForm(file);
      const suggestions = withDefaults(result);
      setScan(suggestions);
      setArea(presetArea([...suggestions.events, ...suggestions.todos]));
      addNotification(t('scan.ready'), 'success');
      onReady?.();
    } catch (error) {
      addNotification(
        errorText('scan.errors.read', error.response?.data?.message),
        'error'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const updateItem = (section, index, field, value) => {
    setScan(previous => ({
      ...previous,
      [section]: previous[section].map((item, itemIndex) => (
        itemIndex === index ? { ...item, [field]: value } : item
      )),
    }));
  };

  const discardItem = (section, index) => {
    setScan(previous => ({
      ...previous,
      [section]: previous[section].filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const approve = async () => {
    if (!scan || suggestedCount === 0) {
      addNotification(t('scan.keepOne'), 'warning');
      return;
    }
    if (!area) {
      addNotification(t('area.choose'), 'warning');
      return;
    }
    try {
      setIsApproving(true);
      const result = await approveFormScan(scan.scanId, {
        events: scan.events.map(item => ({ ...item, area })),
        todos: scan.todos.map(item => ({ ...item, area })),
      });
      const approval = result.approval || {};
      addNotification(
        t('common.created', { events: approval.createdEvents?.length || 0, todos: approval.createdTodos?.length || 0 }),
        'success'
      );
      (result.warnings || []).forEach(message => addNotification(message, 'warning'));
      setScan(null);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      onApproved?.();
    } catch (error) {
      addNotification(errorText('scan.errors.approve', error.response?.data?.message), 'error');
    } finally {
      setIsApproving(false);
    }
  };

  const cancel = () => {
    setScan(null);
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
    addNotification(t('scan.cancelled'), 'info');
  };

  return (
    <fieldset disabled={isApproving} className="min-w-0 space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-teal-700" />
          <h2 className="text-base font-semibold text-zinc-950">{t('scan.heading')}</h2>
        </div>
        <p className="mt-1 text-sm text-zinc-600">
          {t('scan.intro')}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50">
          <Upload className="h-4 w-4" />
          {t('scan.choose')}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="sr-only"
            onChange={chooseFile}
          />
        </label>
        <button
          type="button"
          onClick={startScan}
          disabled={!file || isScanning}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:bg-zinc-300"
        >
          {isScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileImage className="h-4 w-4" />}
          {t(isScanning ? 'scan.running' : 'scan.analyze')}
        </button>
        <p className="text-xs leading-5 text-zinc-500">{t('scan.formats')}</p>
      </div>

      {previewUrl && (
        <img src={previewUrl} alt={t('scan.preview')} className="max-h-64 rounded-lg border border-zinc-200 object-contain" />
      )}

      {scan && (
        <div className="space-y-4 border-t border-zinc-200 pt-4">
          <div className="grid gap-3 rounded-lg bg-zinc-50 p-3 text-sm sm:grid-cols-3">
            <div><span className="block text-xs text-zinc-500">{t('scan.type')}</span><span className="font-medium">{codeText('formType', scan.detectedFormType || 'other')}</span></div>
            <div><span className="block text-xs text-zinc-500">{t('scan.child')}</span><span className="font-medium">{scan.childName || t('scan.childUnknown')}</span></div>
            <div><span className="block text-xs text-zinc-500">{t('scan.confidence')}</span><span className="font-medium">{formatPercent(scan.confidence || 0)}</span></div>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-950">{t('common.summary')}</h3>
            <p dir="auto" className="mt-1 text-sm text-zinc-600">{scan.summary}</p>
          </div>

          {scan.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="h-4 w-4" /> {t('scan.checkFirst')}</div>
              <ul className="mt-2 space-y-1 text-sm text-amber-900">
                {scan.warnings.map((warning, index) => <li key={`${warning.code}-${index}`}><AnalysisWarning warning={warning} /></li>)}
              </ul>
            </div>
          )}

          <details className="rounded-lg border border-zinc-200 p-3">
            <summary className="cursor-pointer text-sm font-medium text-zinc-700">{t('scan.showText')}</summary>
            <pre dir="auto" className="mt-3 whitespace-pre-wrap text-xs leading-5 text-zinc-600">{scan.extractedText}</pre>
          </details>

          {scan.events.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-950"><CalendarPlus className="h-4 w-4 text-teal-700" /> {t('scan.events')}</h3>
              {scan.events.map((event, index) => (
                <div key={`${event.title}-${index}`} className="space-y-3 rounded-lg border border-zinc-200 p-3">
                  <div className="flex gap-2"><input dir="auto" aria-label={t('analysis.title')} value={event.title || ''} onChange={e => updateItem('events', index, 'title', e.target.value)} className="min-h-9 flex-1 rounded-lg border border-zinc-300 px-3 text-sm" /><button type="button" onClick={() => discardItem('events', index)} className="rounded-lg border border-rose-200 px-3 text-rose-700 hover:bg-rose-50" aria-label={t('scan.removeEvent')}><Trash2 className="h-4 w-4" /></button></div>
                  <div className="grid gap-3 sm:grid-cols-2"><input type={event.allDay ? 'date' : 'datetime-local'} aria-label={t('analysis.start')} value={toInputDateTime(event.startDateTime)} onChange={e => updateItem('events', index, 'startDateTime', toApiDateTime(e.target.value, event.allDay))} className="min-h-9 rounded-lg border border-zinc-300 px-3 text-sm" /><input type={event.allDay ? 'date' : 'datetime-local'} aria-label={t('analysis.end')} value={toInputDateTime(event.endDateTime)} onChange={e => updateItem('events', index, 'endDateTime', toApiDateTime(e.target.value, event.allDay))} className="min-h-9 rounded-lg border border-zinc-300 px-3 text-sm" /></div>
                  <textarea value={event.description || ''} onChange={e => updateItem('events', index, 'description', e.target.value)} className="min-h-16 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" dir="auto" placeholder={t('common.description')} />
                </div>
              ))}
            </div>
          )}

          {scan.todos.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-950"><ClipboardList className="h-4 w-4 text-teal-700" /> {t('scan.todos')}</h3>
              {scan.todos.map((todo, index) => (
                <div key={`${todo.title}-${index}`} className="space-y-3 rounded-lg border border-zinc-200 p-3">
                  <div className="flex gap-2"><input dir="auto" aria-label={t('analysis.title')} value={todo.title || ''} onChange={e => updateItem('todos', index, 'title', e.target.value)} className="min-h-9 flex-1 rounded-lg border border-zinc-300 px-3 text-sm" /><button type="button" onClick={() => discardItem('todos', index)} className="rounded-lg border border-rose-200 px-3 text-rose-700 hover:bg-rose-50" aria-label={t('scan.removeTodo')}><Trash2 className="h-4 w-4" /></button></div>
                  <input type={todo.deadlineType === 'EXACT_DATE_TIME' ? 'datetime-local' : 'date'} aria-label={t('analysis.deadline')} value={toInputDateTime(todo.deadline)} onChange={e => updateItem('todos', index, 'deadline', e.target.value ? toApiDateTime(e.target.value, todo.deadlineType !== 'EXACT_DATE_TIME') : null)} className="min-h-9 rounded-lg border border-zinc-300 px-3 text-sm" />
                  <textarea value={todo.description || ''} onChange={e => updateItem('todos', index, 'description', e.target.value)} className="min-h-16 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" dir="auto" placeholder={t('common.description')} />
                </div>
              ))}
            </div>
          )}

          <AreaChoice value={area} onChange={setArea} />

          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={approve} disabled={suggestedCount === 0} className="min-h-10 flex-1 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 disabled:bg-zinc-300">
              {isApproving ? t('common.creating') : t('scan.approve', { number: suggestedCount })}
            </button>
            <button type="button" onClick={cancel} className="min-h-10 flex-1 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50">{t('scan.cancel')}</button>
          </div>
        </div>
      )}
    </fieldset>
  );
}
