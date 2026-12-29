import { test, expect } from '@playwright/test';
import { LANGUAGES, login, uniqueUser } from './helpers';

const flatten = (node) => Object.values(node).flatMap(value => (typeof value === 'object' ? flatten(value) : [value]));
const textsIn = ({ language: _language, ...texts }) => flatten(texts);

// Everything a person can read or hear on the page, apart from the picker, where each language has its own name.
const readPage = (page) => page.evaluate(() => {
  const found = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement.closest('script, style, option[lang]')) found.push(walker.currentNode.data);
  }
  for (const element of document.body.querySelectorAll('*')) {
    for (const name of ['placeholder', 'aria-label', 'alt', 'title']) found.push(element.getAttribute(name) || '');
  }
  return found.map(text => text.trim()).filter(Boolean);
});

const textsFromOtherLanguages = async (page, code) => {
  const own = new Set(textsIn(LANGUAGES[code]));
  const others = new Set(Object.keys(LANGUAGES).filter(other => other !== code).flatMap(other => textsIn(LANGUAGES[other])));
  return (await readPage(page)).filter(text => others.has(text) && !own.has(text));
};

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [code, texts] of Object.entries(LANGUAGES)) {
  test.describe(texts.language.name, () => {
    test.use({ locale: new Intl.Locale(texts.language.locale).baseName });

    test(`${code}: appen följer webbläsarens språk och får plats på mobil och dator`, async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang', code);
      await expect(page.locator('html')).toHaveAttribute('dir', texts.language.direction);
      await expect(page).toHaveTitle(texts.app.title);
      expect(await textsFromOtherLanguages(page, code)).toEqual([]);

      await login(page, uniqueUser(`sprak-${code}`), texts);
      await expect(page.getByText(texts.tasks.empty)).toBeVisible();
      await page.getByPlaceholder(texts.tasks.newPlaceholder).fill('Coffee 7');
      await page.getByRole('button', { name: texts.common.add, exact: true }).click();
      await expect(page.getByText(texts.tasks.created)).toBeVisible();
      await page.getByRole('listitem').filter({ hasText: 'Coffee 7' }).getByRole('button', { expanded: false }).click();
      await expect(page.getByText(texts.tasks.notDone, { exact: true })).toBeVisible();
      expect(await textsFromOtherLanguages(page, code)).toEqual([]);

      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0);
      }
    });
  });
}

test('arabiska läses från höger, och en svensk uppgift behåller sin ordning', async ({ page }) => {
  await login(page, uniqueUser('hoger'));
  await page.getByPlaceholder('Lägg till en ny att göra-post...').fill('Köp kaffe (2 paket)');
  await page.getByRole('button', { name: 'Lägg till', exact: true }).click();
  const task = page.getByRole('listitem').filter({ hasText: 'Köp kaffe (2 paket)' });
  const checkbox = task.getByRole('checkbox');
  const title = task.getByText('Köp kaffe (2 paket)', { exact: true }).first();
  const isBefore = async () => (await checkbox.boundingBox()).x < (await title.boundingBox()).x;
  await expect(task).toBeVisible();
  expect(await isBefore()).toBe(true);

  await page.getByRole('combobox', { name: 'Språk' }).selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await isBefore()).toBe(false);
  await expect(title).toHaveCSS('unicode-bidi', 'isolate');

  // An empty field starts from the right, and what is typed decides from there.
  const field = page.getByPlaceholder(LANGUAGES.ar.tasks.newPlaceholder);
  await expect(field).toHaveCSS('direction', 'rtl');
  await field.fill('Ring mormor');
  await expect(field).toHaveCSS('direction', 'ltr');
  await field.fill('شراء القهوة');
  await expect(field).toHaveCSS('direction', 'rtl');
});

test.describe('engelsk webbläsare', () => {
  test.use({ locale: 'en-US' });

  test('datum går inte att missförstå, och talat språk gissas inte från appens språk', async ({ page }) => {
    const { en } = LANGUAGES;
    await login(page, uniqueUser('datum'), en);
    await expect(page.getByRole('button', { name: 'Auto', exact: true })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: en.tasks.addDueDate }).click();
    await page.getByLabel(en.tasks.dueDate, { exact: true }).fill('2027-03-04');
    await expect(page.getByRole('button', { name: /4 Mar 2027/ })).toBeVisible();

    await page.getByRole('combobox', { name: en.app.language }).selectOption('sv');
    await expect(page.getByRole('button', { name: 'SV', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /4 mars 2027/ })).toBeVisible();
  });
});

test('valt språk finns kvar och gäller före webbläsarens', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Språk' }).selectOption('ru');
  await expect(page.getByRole('button', { name: LANGUAGES.ru.auth.login })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: LANGUAGES.ru.auth.login })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
});

test.describe('språk som appen inte har', () => {
  test.use({ locale: 'de-DE' });

  test('en webbläsare på ett annat språk får engelska', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: LANGUAGES.en.auth.login })).toBeVisible();
  });
});
