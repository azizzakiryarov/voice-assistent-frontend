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
