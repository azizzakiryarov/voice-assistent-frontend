// Every file in ./locales is a language in the app. To add one, copy en.json, name the file with the
// language code and translate the texts. `npm test` tells if a text is missing.
const files = import.meta.glob('./locales/*.json', { eager: true, import: 'default' });

export const LANGUAGES = Object.fromEntries(
  Object.entries(files).map(([path, texts]) => [path.match(/([\w-]+)\.json$/)[1], texts])
);

export const FALLBACK_LANGUAGE = 'en';
