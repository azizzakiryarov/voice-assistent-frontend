import { useLayoutEffect, useMemo, useState } from 'react';
import { toDate } from '../dates';
import { clock } from '../focus';
import { LanguageContext } from './LanguageContext';
import { FALLBACK_LANGUAGE, LANGUAGES } from './languages';
import { findText, pickLanguage, translate } from './translate';

const STORAGE_KEY = 'voice-assistant-ui-language';

// The month as a word: 04/03/2027 is April to some readers and March to others.
const DATE_FORMAT = { day: 'numeric', month: 'short', year: 'numeric' };

const readSavedLanguage = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // localStorage can be unavailable in private contexts.
  }
};

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => (
    pickLanguage(readSavedLanguage(), navigator.languages || [], Object.keys(LANGUAGES), FALLBACK_LANGUAGE)
  ));

  const value = useMemo(() => {
    const texts = LANGUAGES[language];
    const { locale } = texts.language;
    const t = (key, params) => translate(texts, key, params);

    return {
      language,
      locale,
      setLanguage: (code) => {
        setLanguageState(code);
        try {
          window.localStorage.setItem(STORAGE_KEY, code);
        } catch {
          // The choice then lasts until the page is closed.
        }
      },
      t,
      // Codes from the server, such as SCHOOL. A code without a text is shown as it is.
      codeText: (group, code) => findText(texts, `${group}.${code}`) ?? code,
      // The server's own messages are not translated, so they follow a text in the chosen language.
      errorText: (key, detail) => (
        detail ? t('common.withDetail', { message: t(key), detail }) : t(key)
      ),
      formatDate: (day, format = DATE_FORMAT) => (day ? toDate(day).toLocaleDateString(locale, format) : ''),
      // "2027-03-04T09:00:00" is shown as 09:00, whatever time zone the device is in.
      formatTime: (time) => new Date(`${time}Z`).toLocaleTimeString(locale, {
        hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
      }),
      // What is left of a focus session, as 24:59.
      formatClock: (milliseconds) => {
        const twoDigits = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
        const { minutes, seconds } = clock(milliseconds);
        return `${twoDigits.format(minutes)}:${twoDigits.format(seconds)}`;
      },
      formatNumber: (value) => new Intl.NumberFormat(locale).format(value),
      formatPercent: (value) => new Intl.NumberFormat(locale, { style: 'percent' }).format(value),
    };
  }, [language]);

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = LANGUAGES[language].language.direction;
    document.title = value.t('app.title');
  }, [language, value]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
