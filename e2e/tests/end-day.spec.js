import { test, expect } from '@playwright/test';
import { LANGUAGES, addTask, login, openPage, uniqueUser } from './helpers';

const REVIEW_API = '**/api/voice-assistent/days/*/review';
const EVENING = new Date('2027-03-15T20:00:00');
const { endDay } = LANGUAGES.sv;

const dialog = (page) => page.getByRole('dialog');
const button = (page, name) => dialog(page).getByRole('button', { name, exact: true });
const task = (page, title) => dialog(page).getByRole('button', { name: title });
const question = (page, name) => dialog(page).getByRole('heading', { name: endDay[name].title });

async function start(page, tasks = []) {
  await page.clock.install({ time: EVENING });
  await login(page, uniqueUser('kvall'));
  for (const task of tasks) await addTask(page, task);
}

async function open(page) {
  await page.getByRole('main').getByRole('button', { name: endDay.open }).click();
  await expect(question(page, 'score')).toBeVisible();
}

// Two clicks on the same spot right after each other are taken as a double click.
async function press(page, name, nextQuestion) {
  await page.clock.runFor(1000);
  await button(page, name).click();
  if (nextQuestion) await expect(question(page, nextQuestion)).toBeVisible();
}

test('frågorna kommer en i taget, och svaren finns kvar', async ({ page }) => {
  await start(page, ['Skriv klart offerten', 'Ring banken']);
  await open(page);
  await expect(dialog(page)).toContainText('måndag 15 mars');
  await button(page, '4').click();
  await press(page, 'Nästa', 'mood');
  await button(page, 'Bra').click();
  await press(page, 'Nästa', 'memory');
  await expect(dialog(page).getByRole('textbox')).toBeFocused();
  await dialog(page).getByRole('textbox').fill('Mötet gick bra');
  await press(page, 'Nästa', 'tomorrow');
  await expect(dialog(page)).toContainText('tisdag 16 mars');
  await task(page, 'Ring banken').click();
  await expect(dialog(page)).toContainText('flyttas till i morgon');
  await press(page, 'Klart');
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText('Klart. Vila gott.')).toBeVisible();

  // The chosen task has moved to tomorrow, and the other one is left today.
  await expect(page.getByRole('region', { name: 'Skriv klart offerten' })).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('Ring banken');

  await page.reload();
  await open(page);
  await expect(button(page, '4')).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Nästa', 'mood');
  await expect(button(page, 'Bra')).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Nästa', 'memory');
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Mötet gick bra');
  await press(page, 'Nästa', 'tomorrow');
  await expect(task(page, 'Ring banken')).toHaveAttribute('aria-pressed', 'true');

  await page.clock.fastForward('12:00:00');
  await press(page, 'Klart');
  await expect(page.getByRole('region', { name: 'Ring banken' })).toContainText('Viktigast i dag');
});

test('allt går att hoppa över, och inget sparas då', async ({ page }) => {
  await start(page, ['Skriv klart offerten']);
  const saved = [];
  page.on('request', request => request.method() === 'PUT' && saved.push(request.url()));
  await open(page);
  await button(page, '2').click();
  await press(page, 'Hoppa över', 'mood');
  await press(page, 'Hoppa över', 'memory');
  await press(page, 'Hoppa över', 'tomorrow');
  await task(page, 'Skriv klart offerten').click();
  await press(page, 'Hoppa över');
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole('region', { name: 'Skriv klart offerten' })).toBeVisible();
  expect(saved).toEqual([]);
});

test('det man har skrivit finns kvar när svaret inte går att spara eller frågorna stängs', async ({ page }) => {
  await start(page, ['Skriv klart offerten']);
  await open(page);
  await press(page, 'Nästa', 'mood');
  await press(page, 'Nästa', 'memory');
  await dialog(page).getByRole('textbox').fill('Lunch med Sara');
  await page.route(REVIEW_API, route => route.abort());
  await press(page, 'Nästa');
  await expect(page.getByText(endDay.notSaved)).toBeVisible({ timeout: 15000 });
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Lunch med Sara');

  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await page.unroute(REVIEW_API);
  await page.getByRole('main').getByRole('button', { name: endDay.open }).click();
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Lunch med Sara');
  await press(page, 'Nästa', 'tomorrow');
  await button(page, endDay.back).click();
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Lunch med Sara');
});

test('frågorna visas inte förrän de tidigare svaren är hämtade', async ({ page }) => {
  await start(page);
  await page.route(REVIEW_API, route => route.abort());
  await openPage(page, 'more');
  await page.getByRole('main').getByRole('button', { name: endDay.open }).click();
  await expect(dialog(page).getByText(endDay.notLoaded)).toBeVisible({ timeout: 15000 });
  await expect(question(page, 'score')).toBeHidden();
  await page.unroute(REVIEW_API);
  await button(page, 'Försök igen').click();
  await expect(question(page, 'score')).toBeVisible();

  // Without tasks there is nothing to choose for tomorrow.
  await press(page, 'Nästa', 'mood');
  await press(page, 'Nästa', 'memory');
  await press(page, 'Klart');
  await expect(dialog(page)).toBeHidden();
});

test('ett dubbelklick hoppar inte över en fråga', async ({ page }) => {
  await start(page);
  await page.getByRole('main').getByRole('button', { name: endDay.open }).click();
  await expect(question(page, 'score')).toBeVisible();
  await page.clock.runFor(1000);
  await button(page, 'Nästa').dblclick();
  await expect(question(page, 'mood')).toBeVisible();
  await page.clock.runFor(1000);
  await expect(question(page, 'mood')).toBeVisible();
});

test('knappen kommer på eftermiddagen, och efter midnatt gäller frågorna dagen som var', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-15T09:00:00') });
  await login(page, uniqueUser('kvall'));
  await addTask(page, 'Skriv klart offerten');
  const openButton = page.getByRole('main').getByRole('button', { name: endDay.open });
  await expect(page.getByRole('region', { name: 'Skriv klart offerten' })).toBeVisible();
  await expect(openButton).toBeHidden();
  await page.clock.fastForward('05:01:00');
  await expect(openButton).toBeVisible();

  await page.clock.fastForward('10:30:00');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/tisdag 16 mars/i);
  await openButton.click();
  await expect(dialog(page)).toContainText('måndag 15 mars');
});
