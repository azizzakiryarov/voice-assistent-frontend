import { test, expect } from '@playwright/test';
import { addTask, login, openAdd, openPage, resetGoogleRequests, sentRequests, uniqueUser } from './helpers';

test.beforeEach(async ({ page, request }) => {
  await resetGoogleRequests(request);
  await login(page, uniqueUser('dag'));
});

const nextTask = (page) => page.getByRole('region').filter({ has: page.getByRole('button', { name: 'Klar', exact: true }) });
const section = (page, name) => page.getByRole('heading', { name, exact: true }).locator('..');
const titles = (page, name) => section(page, name).getByRole('listitem').locator('bdi').allTextContents();
const choice = (page, title) => page.getByRole('main').getByRole('button', { name: title });

async function addTomorrow(page, title) {
  const dialog = await openAdd(page);
  await dialog.getByPlaceholder('Vad ska du göra?').fill(title);
  await dialog.getByRole('button', { name: 'I morgon' }).click();
  await dialog.getByRole('button', { name: 'Spara' }).click();
  await expect(dialog).toBeHidden();
}

test('den viktigaste uppgiften visas stort, och nästa tar dess plats när den är klar', async ({ page }) => {
  for (const title of ['Vattna blommorna', 'Betala räkningen', 'Skriv klart offerten']) await addTask(page, title);
  await expect(nextTask(page)).toContainText('Nästa uppgift');

  await page.getByRole('button', { name: 'Välj dagens viktigaste' }).click();
  await expect(page.getByRole('heading', { name: 'Vad är viktigast i dag?' })).toBeFocused();
  await choice(page, 'Skriv klart offerten').click();
  await choice(page, 'Betala räkningen').click();
  await expect(choice(page, 'Skriv klart offerten')).toHaveText('1Skriv klart offerten');
  await expect(choice(page, 'Betala räkningen')).toHaveText('2Betala räkningen');
  await page.getByRole('button', { name: 'Spara' }).click();

  await expect(page.getByRole('button', { name: 'Ändra dagens viktigaste' })).toBeFocused();
  await page.reload();
  await expect(nextTask(page)).toContainText('Viktigast i dag');
  await expect(nextTask(page).getByRole('heading')).toHaveText('Skriv klart offerten');
  expect(await titles(page, 'Sedan')).toEqual(['Betala räkningen', 'Vattna blommorna']);

  // A double click finishes one task, not the one that takes its place as well.
  await nextTask(page).getByRole('button', { name: 'Klar' }).dblclick();
  await expect(nextTask(page)).toContainText('Nästa uppgift');
  await expect(nextTask(page).getByRole('heading')).toHaveText('Betala räkningen');
  await expect(page.getByText('1 av 3 klara')).toBeVisible();
  expect(await titles(page, 'Klara')).toEqual(['Skriv klart offerten']);

  // Neither does a key that is held down.
  await page.waitForTimeout(600); // longer than a double click
  await nextTask(page).getByRole('button', { name: 'Klar' }).focus();
  await page.keyboard.down('Enter');
  await page.waitForTimeout(600);
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(nextTask(page).getByRole('heading')).toHaveText('Vattna blommorna');
  await expect(page.getByText('2 av 3 klara')).toBeVisible();
  await nextTask(page).getByRole('button', { name: 'Klar' }).click();
  await expect(page.getByRole('heading', { name: 'Allt är klart i dag' })).toBeVisible();
  await expect(page.getByText('3 av 3 klara')).toBeVisible();
});

test('högst fem går att välja, och ordningen följer med när en tas bort', async ({ page }) => {
  for (let number = 1; number <= 5; number++) await addTask(page, `Uppgift ${number}`);
  await addTomorrow(page, 'Uppgift 6');
  await page.getByRole('button', { name: 'Välj dagens viktigaste' }).click();
  for (let number = 1; number <= 5; number++) await choice(page, `Uppgift ${number}`).click();
  await expect(page.getByText('Du har valt fem. Ta bort en om du vill välja en annan.')).toBeVisible();
  await expect(choice(page, 'Uppgift 6')).toHaveAttribute('aria-disabled', 'true');
  await choice(page, 'Uppgift 6').click({ force: true });
  await expect(choice(page, 'Uppgift 6')).toHaveAttribute('aria-pressed', 'false');

  await choice(page, 'Uppgift 1').click();
  await choice(page, 'Uppgift 6').click();
  await expect(choice(page, 'Uppgift 2')).toHaveText('1Uppgift 2');
  await expect(choice(page, 'Uppgift 6')).toHaveText(/^5Uppgift 6/);
  await expect(page.getByText(/Du har valt fem.*Uppgifter från andra dagar flyttas till i dag/)).toBeVisible();
  await page.getByRole('button', { name: 'Spara' }).click();

  await expect(nextTask(page).getByRole('heading')).toHaveText('Uppgift 2');
  expect(await titles(page, 'Sedan')).toEqual(['Uppgift 3', 'Uppgift 4', 'Uppgift 5', 'Uppgift 6', 'Uppgift 1']);
});

test('en vald uppgift från i morgon flyttas till i dag, och i Google ändras bara datumet', async ({ page, request }) => {
  await addTomorrow(page, 'Ring verkstaden');
  await expect(page.getByText('Inget inplanerat i dag')).toBeVisible();
  await page.getByRole('button', { name: 'Välj dagens viktigaste' }).click();
  await choice(page, 'Ring verkstaden').click();
  await expect(page.getByText('Uppgifter från andra dagar flyttas till i dag.')).toBeVisible();
  await page.getByRole('button', { name: 'Spara' }).click();

  await expect(nextTask(page).getByRole('heading')).toHaveText('Ring verkstaden');
  const moves = await sentRequests(request, 'POST', '/tasks/v1/lists/.+/tasks/created-.+');
  expect(moves.map(entry => Object.keys(entry.body))).toEqual([['due']]);
  await openPage(page, 'tasks');
  expect(await titles(page, 'I dag')).toEqual(['Ring verkstaden']);
});

test('ett val som inte går att spara finns kvar så att man kan försöka igen, och Avbryt ändrar inget', async ({ page }) => {
  await addTask(page, 'Betala räkningen');
  const priorities = '**/api/voice-assistent/days/*/priorities';
  await page.route(priorities, route => route.fulfill({
    status: 409,
    json: { message: 'Uppgiften kunde inte flyttas i Google Tasks' },
  }));
  await page.getByRole('button', { name: 'Välj dagens viktigaste' }).click();
  await choice(page, 'Betala räkningen').click();
  await page.getByRole('button', { name: 'Spara' }).click();
  await expect(page.getByText(/Kunde inte spara valet.*kunde inte flyttas i Google Tasks/)).toBeVisible();
  await expect(choice(page, 'Betala räkningen')).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Avbryt' }).click();
  await expect(nextTask(page)).toContainText('Nästa uppgift');
  await page.unroute(priorities);

  // The choice is on its way, so it is too late to cancel. The page shows it without reading the list again.
  let save;
  const saving = new Promise(resolve => { save = resolve; });
  await page.route(priorities, async route => {
    await saving;
    await route.continue();
  });
  await page.route('**/api/voice-assistent/todos', route => route.fulfill({ status: 500 }));
  await page.getByRole('button', { name: 'Välj dagens viktigaste' }).click();
  await expect(choice(page, 'Betala räkningen')).toHaveAttribute('aria-pressed', 'false');
  await choice(page, 'Betala räkningen').click();
  await page.getByRole('button', { name: 'Spara' }).click();
  await expect(page.getByRole('button', { name: 'Avbryt' })).toBeDisabled();
  save();
  await expect(nextTask(page)).toContainText('Viktigast i dag');
});

test('på en liten mobil går Spara att nå i en lång lista och är inte bakom menyn', async ({ page }) => {
  for (let number = 1; number <= 9; number++) await addTask(page, `Uppgift ${number}`);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole('button', { name: 'Välj dagens viktigaste' }).click();
  await choice(page, 'Uppgift 1').click();
  const save = page.getByRole('button', { name: 'Spara' });
  await expect(save).toBeInViewport({ ratio: 1 });
  const menu = await page.getByRole('navigation').boundingBox();
  const button = await save.boundingBox();
  expect(button.y + button.height).toBeLessThanOrEqual(menu.y);
  await save.click();
  await expect(nextTask(page)).toContainText('Viktigast i dag');
});
