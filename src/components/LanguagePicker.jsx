import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES } from '../i18n/languages';

// compact: only the globe on a phone. The menu then covers the whole button, so it still opens on a tap.
export function LanguagePicker({ compact = false }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <label
      className={`relative flex h-11 items-center gap-2 rounded-full bg-zinc-100 font-medium focus-within:ring-2 focus-within:ring-zinc-950 ${
        compact ? 'w-11 flex-shrink-0 justify-center md:w-auto md:px-4' : 'px-4'
      }`}
    >
      <Globe className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
      <select
        aria-label={t('app.language')}
        value={language}
        onChange={(event) => setLanguage(event.target.value)}
        className={`h-11 cursor-pointer bg-transparent outline-none ${
          compact ? 'absolute inset-0 w-full opacity-0 md:static md:w-auto md:opacity-100' : 'flex-1'
        }`}
      >
        {Object.entries(LANGUAGES).map(([code, texts]) => (
          <option key={code} value={code} lang={code}>{texts.language.name}</option>
        ))}
      </select>
    </label>
  );
}
