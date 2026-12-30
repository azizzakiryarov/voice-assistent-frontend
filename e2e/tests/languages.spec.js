import { test, expect } from '@playwright/test';
import { LANGUAGES, addTask, login, openAdd, openPage, uniqueUser } from './helpers';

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

// How far the page, or a box inside it, sticks out sideways.
const overflow = (page) => page.evaluate(() => Math.max(
  ...[document.documentElement, ...document.querySelectorAll('nav, nav *, main, [role="dialog"]')]
    .filter(element => element.clientWidth > 0)
    .map(element => element.scrollWidth - element.clientWidth)
));

// Words that are cut in two on a narrow phone because they don't fit on a line.
async function brokenWords(page, labels) {
  await page.setViewportSize({ width: 360, height: 800 });
  return labels.evaluateAll(elements => elements.filter(element => {
    const lines = Math.round(element.offsetHeight / parseFloat(getComputedStyle(element).lineHeight));
    return lines > element.textContent.split(/\s+/).length;
  }).map(element => element.textContent));
}

async function expectOwnLanguageThatFits(page, code) {
  expect(await textsFromOtherLanguages(page, code)).toEqual([]);
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0);
  }
}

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
      await addTask(page, 'Coffee 7', texts);
      await expect(page.getByText(texts.tasks.created)).toBeVisible();
      await page.getByRole('button', { name: texts.today.choose }).click();
      await page.getByRole('main').getByRole('button', { name: 'Coffee 7' }).click();
      await expectOwnLanguageThatFits(page, code);
      await page.getByRole('button', { name: texts.common.save, exact: true }).click();
      await expect(page.getByText(texts.today.mostImportant, { exact: true })).toBeVisible();

      await page.getByRole('main').getByRole('button', { name: texts.focus.start, exact: true }).click();
      const focus = page.getByRole('dialog');
      for (const [phase, next] of [['ready', 'start'], ['work', 'pause'], ['paused', 'finish'], ['rest', null]]) {
        const hint = focus.getByText(texts.focus.hint[phase]);
        await expect(hint).toBeVisible();
        await expectOwnLanguageThatFits(page, code);
        // A click right after a change is taken as a double click.
        if (next) await expect(async () => {
          await focus.getByRole('button', { name: texts.focus[next], exact: true }).click({ timeout: 1000 });
          await expect(hint).toBeHidden({ timeout: 300 });
        }).toPass();
      }
      await focus.getByRole('button', { name: texts.common.close }).click();

      await openPage(page, 'more', texts);
      await page.getByRole('main').getByRole('button', { name: texts.endDay.open }).click();
      const questions = page.getByRole('dialog');
      for (const [name, next] of [['score', 'mood'], ['mood', 'memory'], ['memory', 'tomorrow'], ['tomorrow', null]]) {
        const title = questions.getByRole('heading', { name: texts.endDay[name].title });
        await expect(title).toBeVisible();
        await expectOwnLanguageThatFits(page, code);
        if (name === 'mood') expect(await brokenWords(page, questions.locator('[aria-pressed] span'))).toEqual([]);
        if (next) await expect(async () => {
          await questions.getByRole('button', { name: texts.endDay.next, exact: true }).click({ timeout: 1000 });
          await expect(title).toBeHidden({ timeout: 300 });
        }).toPass();
      }
      await questions.getByRole('button', { name: texts.common.close }).click();

      await openPage(page, 'tasks', texts);
      await page.getByRole('listitem').filter({ hasText: 'Coffee 7' }).getByRole('button', { expanded: false }).click();
      await expect(page.getByText(texts.tasks.notDone, { exact: true })).toBeVisible();

      for (const name of ['today', 'calendar', 'tasks', 'more']) {
        await openPage(page, name, texts);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        if (name === 'calendar') await expect(page.getByRole('group', { name: texts.calendar.choose })).toBeVisible();
        await expectOwnLanguageThatFits(page, code);
      }
      for (const way of ['task', 'text', 'photo']) {
        const dialog = await openAdd(page, way, texts);
        await expectOwnLanguageThatFits(page, code);
        await dialog.getByRole('button', { name: texts.common.close }).click();
      }
    });
  });
}

test('arabiska läses från höger, och en svensk uppgift behåller sin ordning', async ({ page }) => {
  await login(page, uniqueUser('hoger'));
  await openPage(page, 'tasks');
  await addTask(page, 'Köp kaffe (2 paket)');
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
  const dialog = await openAdd(page, 'task', LANGUAGES.ar);
  const field = dialog.getByPlaceholder(LANGUAGES.ar.add.titlePlaceholder);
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
    let dialog = await openAdd(page, 'task', en);
    await expect(dialog.getByRole('button', { name: 'Auto', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await dialog.getByPlaceholder(en.add.titlePlaceholder).fill('Dentist');
    await dialog.getByRole('button', { name: en.add.otherDate }).click();
    await dialog.getByLabel(en.tasks.dueDate).fill('2099-03-04');
    await dialog.getByRole('button', { name: en.common.save }).click();
    await openPage(page, 'tasks', en);
    await expect(page.getByRole('listitem').filter({ hasText: 'Dentist' })).toContainText('4 Mar 2099');

    await page.getByRole('combobox', { name: en.app.language }).selectOption('sv');
    await expect(page.getByRole('listitem').filter({ hasText: 'Dentist' })).toContainText('4 mars 2099');
    dialog = await openAdd(page);
    await expect(dialog.getByRole('button', { name: 'SV', exact: true })).toHaveAttribute('aria-pressed', 'true');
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
