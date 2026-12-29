import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findText, pickLanguage, translate } from './translate.js';

const SOURCE_LANGUAGE = 'sv';
const PLURAL_FORM = /_(zero|one|two|few|many|other)$/;
const src = new URL('../', import.meta.url);

const locales = Object.fromEntries(
  readdirSync(new URL('i18n/locales/', src)).map(file => [
    file.replace('.json', ''),
    JSON.parse(readFileSync(new URL(`i18n/locales/${file}`, src), 'utf8')),
  ])
);

const flatten = (node, prefix = '') => Object.entries(node).flatMap(([key, value]) => (
  typeof value === 'object' ? flatten(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]]
));

const baseKeys = (texts) => [...new Set(flatten(texts).map(([key]) => key.replace(PLURAL_FORM, '')))].sort();

const placeholders = (text) => [...text.matchAll(/{{(\w+)}}/g)].map(match => match[1]).sort();

const sourceCode = readdirSync(src, { recursive: true })
  .filter(file => /\.jsx?$/.test(file) && !file.endsWith('.test.js'))
  .map(file => readFileSync(new URL(file, src), 'utf8'))
  .join('\n');

for (const [code, texts] of Object.entries(locales)) {
  test(`${code}: har samma texter som svenskan`, () => {
    assert.deepEqual(baseKeys(texts), baseKeys(locales[SOURCE_LANGUAGE]));
  });

  test(`${code}: ingen text är tom och alla värden finns med`, () => {
    for (const [key, text] of flatten(texts)) {
      assert.ok(text.trim(), `${key} är tom`);
      if (PLURAL_FORM.test(key)) continue; // "one" may leave out the number.
      assert.deepEqual(placeholders(text), placeholders(findText(locales[SOURCE_LANGUAGE], key)), key);
    }
  });

  test(`${code}: har alla pluralformer som språket behöver`, () => {
    const needed = new Intl.PluralRules(texts.language.locale).resolvedOptions().pluralCategories;
    const plurals = flatten(texts).map(([key]) => key).filter(key => PLURAL_FORM.test(key));
    for (const key of new Set(plurals.map(name => name.replace(PLURAL_FORM, '')))) {
      const forms = plurals.filter(name => name.replace(PLURAL_FORM, '') === key).map(name => name.match(PLURAL_FORM)[1]);
      assert.deepEqual(forms.sort(), [...needed].sort(), key);
    }
  });

  test(`${code}: anger läsriktning och ett språk som webbläsaren känner till`, () => {
    assert.ok(['ltr', 'rtl'].includes(texts.language.direction));
    assert.equal(new Intl.Locale(texts.language.locale).language, code.split('-')[0]);
  });
}

test('texterna i koden finns i språkfilerna, och inga blir över', () => {
  const keys = baseKeys(locales[SOURCE_LANGUAGE]).filter(key => !key.startsWith('language.'));
  const sections = new Set(keys.map(key => key.split('.')[0]));
  // Groups that are looked up with a code, such as codeText('category', value) or t(`voice.languages.${value}`).
  const groups = [...sourceCode.matchAll(/codeText\('([\w.]+)'|`([\w.]+)\.\$\{/g)].map(match => match[1] ?? match[2]);
  const used = [...sourceCode.matchAll(/'([a-z]\w*(?:\.\w+)+)'/gi)]
    .map(match => match[1])
    .filter(key => sections.has(key.split('.')[0]) && !groups.includes(key));

  assert.deepEqual(used.filter(key => !keys.includes(key)), [], 'texter som saknas i språkfilerna');
  assert.deepEqual(
    keys.filter(key => !used.includes(key) && !groups.some(group => key.startsWith(`${group}.`))),
    [],
    'texter som ingen kod använder'
  );
});

test('ryska och arabiska får rätt pluralform', () => {
  const count = (code, number) => translate(locales[code], 'tasks.count', { count: number });
  assert.deepEqual([1, 3, 5, 21].map(number => count('ru', number)), ['1 запись', '3 записи', '5 записей', '21 запись']);
  assert.deepEqual([0, 1, 2, 3, 11].map(number => count('ar', number)), ['لا توجد عناصر', 'عنصر واحد', 'عنصران', '3 عناصر', '11 عنصرًا']);
});

test('egna ord hålls ihop i en mening som läses åt andra hållet', () => {
  assert.equal(translate(locales.ar, 'tasks.removed', { title: 'Köp $& kaffe' }), 'تم حذف «\u2068Köp $& kaffe\u2069»');
});

test('en text som saknas visas som sin nyckel i stället för att krascha', () => {
  assert.equal(translate(locales.sv, 'finns.inte'), 'finns.inte');
});

test('väljer sparat språk, sedan webbläsarens och sist engelska', () => {
  const available = ['ar', 'en', 'ru', 'sv'];
  assert.equal(pickLanguage('ru', ['sv-SE'], available, 'en'), 'ru');
  assert.equal(pickLanguage(null, ['sv-FI', 'en'], available, 'en'), 'sv');
  assert.equal(pickLanguage('xx', ['de-DE', 'ar-EG'], available, 'en'), 'ar');
  assert.equal(pickLanguage(null, ['de-DE'], available, 'en'), 'en');
});
