import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES } from '../i18n/languages';

export function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <label className="flex min-h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700 shadow-sm">
      <Globe className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <select
        aria-label={t('app.language')}
        value={language}
        onChange={(event) => setLanguage(event.target.value)}
        className="min-h-9 flex-1 bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
      >
        {Object.entries(LANGUAGES).map(([code, texts]) => (
          <option key={code} value={code} lang={code}>{texts.language.name}</option>
        ))}
      </select>
    </label>
  );
}
