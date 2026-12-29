import { PRIVATE, WORK } from '../areas';
import { useLanguage } from '../i18n/LanguageContext';
import { ChoiceBar } from './ChoiceBar';

// Without a value, the person has to choose.
export function AreaChoice({ value, onChange }) {
  const { t, codeText } = useLanguage();

  return (
    <div className="space-y-2">
      <p className="font-medium text-zinc-950">{t('area.question')}</p>
      <ChoiceBar
        label={t('area.question')}
        value={value}
        onChange={onChange}
        options={[PRIVATE, WORK].map(area => ({ value: area, label: codeText('area', area) }))}
      />
      <p aria-live="polite" className={`text-sm ${value ? 'text-zinc-600' : 'font-medium text-accent'}`}>
        {value === WORK && t('area.workHint')}
        {!value && t('area.choose')}
      </p>
    </div>
  );
}
