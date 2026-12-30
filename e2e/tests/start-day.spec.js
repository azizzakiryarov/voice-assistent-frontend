import { test, expect } from '@playwright/test';
import { LANGUAGES, addTask, dialog, dialogButton, login, openPage, pressInDialog, uniqueUser } from './helpers';

const { startDay, endDay, questions, today } = LANGUAGES.sv;

const mainButton = (page, name) => page.getByRole('main').getByRole('button', { name, exact: true });
const intention = (page) => page.getByRole('region', { name: today.intention });
const answer = (page) => dialog(page).getByRole('textbox');

async function start(page) {
  await page.clock.install({ time: new Date('2027-03-15T08:00:00') });
  await login(page, uniqueUser('morgon'));
}

async function press(page, name, nextQuestion) {
  await pressInDialog(page, name);
  if (nextQuestion) await expect(dialog(page).getByRole('heading', { name: nextQuestion })).toBeVisible();
  else await expect(dialog(page)).toBeHidden();
}

async function answerInTheMorning(page) {
  await mainButton(page, startDay.open).click();
  await expect(dialog(page).getByRole('heading', { name: startDay.gratitude })).toBeVisible();
  await answer(page).fill('Solen');
  await press(page, questions.next, startDay.intention);
  await expect(dialog(page)).toContainText('måndag 15 mars');
  await answer(page).fill('Ta det lugnt');
  await press(page, questions.finish);
}

test('dagens avsikt syns på I dag, och knappen har gjort sitt', async ({ page }) => {
  await start(page);
  await addTask(page, 'Skriv klart offerten');
  await answerInTheMorning(page);
  await expect(page.getByText(startDay.finished)).toBeVisible();
  await expect(intention(page)).toContainText('Ta det lugnt');
  await expect(mainButton(page, startDay.open)).toBeHidden();
  await page.reload();
  await expect(intention(page)).toContainText('Ta det lugnt');

  await openPage(page, 'more');
  await mainButton(page, startDay.open).click();
  await expect(answer(page)).toHaveValue('Solen');
  await press(page, questions.next, startDay.intention);
  await answer(page).fill('');
  await press(page, questions.finish);
  await openPage(page, 'today');
  await expect(page.getByRole('region', { name: 'Skriv klart offerten' })).toBeVisible();
  await expect(intention(page)).toBeHidden();

  // The next day starts from the beginning.
  await page.clock.fastForward('24:00:00');
  await expect(mainButton(page, startDay.open)).toBeVisible();
});

test('kvällens svar skriver inte över morgonens', async ({ page }) => {
  await start(page);
  await answerInTheMorning(page);
  await page.clock.fastForward('12:00:00');
  await mainButton(page, endDay.open).click();
  await expect(dialog(page).getByRole('heading', { name: endDay.score.title })).toBeVisible();
  await dialogButton(page, '4').click();
  await press(page, questions.next, endDay.mood.title);
  await press(page, questions.next, endDay.memory);
  await answer(page).fill('Mötet gick bra');
  await press(page, questions.finish);

  await page.reload();
  await expect(intention(page)).toContainText('Ta det lugnt');
  await openPage(page, 'more');
  await mainButton(page, startDay.open).click();
  await expect(answer(page)).toHaveValue('Solen');
});

test('knappen finns bara på morgonen, och frågorna går att hoppa över', async ({ page }) => {
  await start(page);
  const saved = [];
  page.on('request', request => request.method() === 'PUT' && saved.push(request.url()));
  await mainButton(page, startDay.open).click();
  await expect(dialog(page).getByRole('heading', { name: startDay.gratitude })).toBeVisible();
  await answer(page).fill('Solen');
  await press(page, questions.skip, startDay.intention);
  await press(page, questions.skip);
  expect(saved).toEqual([]);
  await expect(mainButton(page, startDay.open)).toBeVisible();
  await expect(mainButton(page, endDay.open)).toBeHidden();

  await page.clock.fastForward('06:01:00');
  await expect(mainButton(page, startDay.open)).toBeHidden();
  await expect(mainButton(page, endDay.open)).toBeVisible();
});

test('den som stänger mitt i kan fortsätta där hen var', async ({ page }) => {
  await start(page);
  await mainButton(page, startDay.open).click();
  await expect(dialog(page).getByRole('heading', { name: startDay.gratitude })).toBeVisible();
  await answer(page).fill('Solen');
  await press(page, questions.next, startDay.intention);
  await answer(page).fill('Ta det');
  await press(page, 'Stäng');
  await mainButton(page, startDay.open).click();
  await expect(answer(page)).toHaveValue('Ta det');
  await press(page, questions.finish);
  await expect(intention(page)).toContainText('Ta det');
});

test('ett halvfärdigt svar från i går hamnar inte i vägen för dagens', async ({ page }) => {
  await start(page);
  await mainButton(page, startDay.open).click();
  await expect(dialog(page).getByRole('heading', { name: startDay.gratitude })).toBeVisible();
  await answer(page).fill('Gårdagens sol');
  await press(page, 'Stäng');
  await page.clock.fastForward('24:00:00');
  await mainButton(page, startDay.open).click();
  await expect(dialog(page)).toContainText('tisdag 16 mars');
  await expect(answer(page)).toHaveValue('');
});

test('knappen finns även när svaren inte gick att hämta', async ({ page }) => {
  await start(page);
  await answerInTheMorning(page);
  await expect(intention(page)).toBeVisible();
  await page.route('**/days/*/review', route => route.abort());
  await page.reload();
  await expect(mainButton(page, startDay.open)).toBeVisible();
  await page.unroute('**/days/*/review');
  await mainButton(page, startDay.open).click();
  await expect(answer(page)).toHaveValue('Solen');
  await press(page, 'Stäng');
  await expect(intention(page)).toContainText('Ta det lugnt');
});
