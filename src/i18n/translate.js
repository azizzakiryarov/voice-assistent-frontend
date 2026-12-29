// Finds and fills in texts from the language files in ./locales.
// The files follow the i18next format: {{name}} is a value, and _one, _few, _other are plural forms.

const PLACEHOLDER = /{{(\w+)}}/g;

// Names and task titles can be written in another direction than the sentence around them. These
// invisible marks keep an English title in an Arabic sentence, or the reverse, in the right order.
const isolate = (value) => `\u2068${value}\u2069`;

export function findText(texts, key) {
  const value = key.split('.').reduce((node, part) => node?.[part], texts);
  return typeof value === 'string' ? value : undefined;
}

function findPlural(texts, key, count) {
  const form = new Intl.PluralRules(texts.language.locale).select(count);
  return findText(texts, `${key}_${form}`) ?? findText(texts, `${key}_other`);
}

export function translate(texts, key, params = {}) {
  const text = (typeof params.count === 'number' ? findPlural(texts, key, params.count) : undefined)
    ?? findText(texts, key);
  if (text === undefined) return key;

  return text.replace(PLACEHOLDER, (_match, name) => {
    const value = params[name] ?? '';
    return typeof value === 'number'
      ? new Intl.NumberFormat(texts.language.locale).format(value)
      : isolate(value);
  });
}

// The saved choice wins, then the browser's languages in order. "sv-FI" matches "sv".
export function pickLanguage(saved, preferred, available, fallback) {
  if (available.includes(saved)) return saved;
  for (const tag of preferred) {
    const match = [tag, tag.split('-')[0]].find(code => available.includes(code));
    if (match) return match;
  }
  return fallback;
}
