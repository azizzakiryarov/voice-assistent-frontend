import { test, expect } from '@playwright/test';
import { addTask, login, openAdd, openPage, uniqueUser } from './helpers';

test.beforeEach(async ({ page }) => {
  await login(page, uniqueUser('meny'));
});

const heading = (page) => page.getByRole('heading', { level: 1 });

for (const [device, viewport] of Object.entries({ mobil: { width: 390, height: 800 }, dator: { width: 1280, height: 800 } })) {
  test(`${device}: menyn når alla sidor, och bakåtknappen och omladdning fungerar`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const menu = await page.getByRole('navigation').boundingBox();
    expect(device === 'mobil' ? menu.y + menu.height : menu.height).toBeCloseTo(viewport.height, 0);

    await openPage(page, 'calendar');
    await expect(page.getByText(/^Vecka \d+$/)).toBeVisible();
    await openPage(page, 'tasks');
    await expect(heading(page)).toHaveText('Uppgifter');
    await openPage(page, 'more');
    await expect(page.getByRole('button', { name: 'Logga ut' })).toBeVisible();

    await page.goBack();
    await expect(heading(page)).toHaveText('Uppgifter');
    await page.reload();
    await expect(heading(page)).toHaveText('Uppgifter');
  });
}

test('en uppgift hamnar på rätt dag i I dag, Uppgifter och Kalender', async ({ page }) => {
  await addTask(page, 'Betala räkningen');
  const dialog = await openAdd(page);
  await dialog.getByPlaceholder('Vad ska du göra?').fill('Ring verkstaden');
  await dialog.getByRole('button', { name: 'I morgon' }).click();
  await dialog.getByRole('button', { name: 'Spara' }).click();

  await expect(page.getByText('0 av 1 klara')).toBeVisible();
  await expect(page.getByText('Ring verkstaden')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Markera som slutförd' }).click();
  await expect(page.getByText('1 av 1 klara')).toBeVisible();

  await openPage(page, 'tasks');
  const section = (name) => page.getByRole('heading', { name, exact: true }).locator('..');
  await expect(section('I morgon')).toContainText('Ring verkstaden');
  await expect(section('Klara')).toContainText('Betala räkningen');

  await openPage(page, 'calendar');
  await expect(page.locator('[aria-current="date"]')).toContainText('Betala räkningen');
  await expect(page.locator('[aria-current="date"]')).not.toContainText('Ring verkstaden');
  await page.getByRole('button', { name: 'Nästa vecka' }).click();
  await expect(page.locator('[aria-current="date"]')).toHaveCount(0);
  await page.getByRole('main').getByRole('button', { name: 'I dag' }).click();
  await expect(page.locator('[aria-current="date"]')).toHaveCount(1);
});

test('Lägg till går att använda med bara tangentbordet', async ({ page }) => {
  const add = page.getByRole('navigation').getByRole('button', { name: 'Lägg till' });
  await add.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Lägg till' });
  await expect(dialog.getByPlaceholder('Vad ska du göra?')).toBeFocused();
  // Nothing behind the dialog can be reached.
  await page.evaluate(() => document.querySelector('nav a').focus());
  await expect(dialog.getByPlaceholder('Vad ska du göra?')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(add).toBeFocused();

  await page.keyboard.press('Enter');
  await page.keyboard.type('Vattna blommorna');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  const checkbox = page.getByRole('checkbox', { name: 'Markera som slutförd' });
  await checkbox.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'Markera som ej slutförd' })).toBeVisible();
});

test('en analys fortsätter när rutan stängs, och förslagen väntar när den öppnas igen', async ({ page }) => {
  const dialog = await openAdd(page, 'text');
  await dialog.getByPlaceholder('Klistra in mejlet eller texten här...').fill('Föräldramöte 15 mars 2027 klockan 18-19 i aulan.\nLämna in blanketten senast 10 mars 2027.');
  await dialog.getByRole('button', { name: 'Analysera text' }).click();
  await dialog.getByRole('button', { name: 'Stäng' }).click();
  await openPage(page, 'tasks');
  await expect(page.getByText('Texten är analyserad och redo för granskning')).toBeVisible({ timeout: 30000 });

  await page.getByRole('navigation').getByRole('button', { name: 'Lägg till' }).click();
  await expect(dialog.getByRole('button', { name: /Godkänn valda/ })).toBeVisible();
});

test('ett sparande som misslyckas behåller texten, och Escape stänger fortfarande', async ({ page }) => {
  const todos = '**/api/voice-assistent/todos';
  await page.route(todos, route => (route.request().method() === 'POST' ? route.fulfill({ status: 500 }) : route.continue()));
  const dialog = await openAdd(page);
  const title = dialog.getByPlaceholder('Vad ska du göra?');
  await title.fill('Ring mormor');
  await dialog.getByRole('button', { name: 'Spara' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Kunde inte skapa att göra-post')).toBeVisible();
  await expect(title).toHaveValue('Ring mormor');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('det som skrivs under tiden något sparas försvinner inte', async ({ page }) => {
  let save;
  const saving = new Promise(resolve => { save = resolve; });
  await page.route('**/api/voice-assistent/todos', async route => {
    if (route.request().method() === 'POST') await saving;
    await route.continue();
  });
  const dialog = await openAdd(page);
  await dialog.getByPlaceholder('Vad ska du göra?').fill('Köp kaffe');
  await dialog.getByRole('button', { name: 'Spara' }).click();
  await dialog.getByRole('button', { name: 'Text', exact: true }).click();
  const text = dialog.getByPlaceholder('Klistra in mejlet eller texten här...');
  await text.fill('Föräldramöte på torsdag');
  save();

  await expect(page.getByRole('main').getByText('Köp kaffe')).toBeAttached();
  await expect(text).toBeVisible();
  await expect(text).toHaveValue('Föräldramöte på torsdag');
});

test('en bockad uppgift hoppar inte tillbaka när en äldre lista kommer fram', async ({ page }) => {
  await addTask(page, 'Betala räkningen');
  await openPage(page, 'tasks');

  let deliver;
  const delivery = new Promise(resolve => { deliver = resolve; });
  let listWasRead;
  const reading = new Promise(resolve => { listWasRead = resolve; });
  await page.route('**/api/voice-assistent/todos', async route => {
    const response = await route.fetch();
    listWasRead();
    await delivery;
    await route.fulfill({ response });
  });
  await page.getByRole('button', { name: 'Synka Google Tasks' }).click();
  await reading;
  await page.getByRole('checkbox', { name: 'Markera som slutförd' }).first().click();
  await expect(page.getByText('Markerad som slutförd')).toBeVisible();
  deliver();

  await expect(page.getByText('Uppgift skapad i Google')).toBeVisible(); // the list from after the sync
  await expect(page.getByRole('heading', { name: 'Klara' }).locator('..')).toContainText('Betala räkningen');
});

test('en app som är öppen över midnatt visar den nya dagen', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-04T23:50:00+01:00') });
  await page.reload();
  await expect(heading(page)).toHaveText('torsdag 4 mars');
  await addTask(page, 'Vattna blommorna');
  await expect(page.getByText('0 av 1 klara')).toBeVisible();
  await page.clock.runFor(10000); // Until the message about the new task is gone and the page is at rest.
  await expect(page.getByText('Ny att göra-post har skapats')).toHaveCount(0);

  await page.clock.fastForward('20:00');
  await expect(heading(page)).toHaveText('fredag 5 mars');
  await expect(page.getByRole('heading', { name: 'Försenade' }).locator('..')).toContainText('Vattna blommorna');
});
