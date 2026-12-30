import { test, expect } from '@playwright/test';
import { LANGUAGES, addTask, dialog, login, openPage, pressInDialog, uniqueUser } from './helpers';

const WEEK_API = '**/api/voice-assistent/weeks/**';
const { planWeek, endWeek, questions, week, choose } = LANGUAGES.sv;

const mainButton = (page, name) => page.getByRole('main').getByRole('button', { name, exact: true });
const task = (page, title) => dialog(page).getByRole('button', { name: title });
const weekFocus = (page) => page.getByRole('region', { name: week.title });

// 15 March 2027 is the Monday of week 11.
async function start(page, day, tasks = []) {
  await page.clock.install({ time: new Date(`${day}T10:00:00`) });
  await login(page, uniqueUser('vecka'));
  for (const title of tasks) await addTask(page, title);
}

async function press(page, name, nextQuestion) {
  await pressInDialog(page, name);
  if (nextQuestion) await expect(dialog(page).getByRole('heading', { name: nextQuestion })).toBeVisible();
  else await expect(dialog(page)).toBeHidden();
}

async function open(page, flow, firstQuestion) {
  await mainButton(page, flow.open).click();
  await expect(dialog(page).getByRole('heading', { name: firstQuestion })).toBeVisible();
}

async function plan(page, titles, intention = '') {
  await open(page, planWeek, planWeek.intention);
  await dialog(page).getByRole('textbox').fill(intention);
  await press(page, questions.next, planWeek.tasks.title);
  for (const title of titles) await task(page, title).click();
  await press(page, questions.finish);
}

test('veckans viktigaste syns i kalendern och kommer först när man väljer för dagen', async ({ page }) => {
  await start(page, '2027-03-15', ['Skriv klart offerten', 'Ring banken', 'Boka tvättstugan']);
  const saved = [];
  page.on('request', request => request.method() === 'PUT' && saved.push(new URL(request.url()).pathname));
  await openPage(page, 'more');
  await plan(page, ['Ring banken', 'Skriv klart offerten'], 'Bli klar med offerten');
  await expect(page.getByText(planWeek.finished)).toBeVisible();

  await openPage(page, 'calendar');
  await expect(weekFocus(page)).toContainText('Bli klar med offerten');
  await expect(weekFocus(page).getByRole('listitem')).toHaveText(['Ring banken', 'Skriv klart offerten']);
  await page.reload();
  await expect(weekFocus(page).getByRole('listitem')).toHaveText(['Ring banken', 'Skriv klart offerten']);

  await openPage(page, 'today');
  await mainButton(page, LANGUAGES.sv.today.choose).click();
  const sections = page.getByRole('main').getByRole('heading', { level: 2 });
  await expect(sections).toHaveText([week.title, 'I dag']);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText([/Ring banken/, /Skriv klart offerten/, /Boka tvättstugan/]);

  // The tasks themselves are not changed, so nothing about them goes to Google.
  expect(saved.map(path => path.split('/weeks/')[1])).toEqual(['2027-03-15/review', '2027-03-15/priorities']);
});

test('det som inte blev klart kan följa med till nästa vecka', async ({ page }) => {
  await start(page, '2027-03-15', ['Skriv klart offerten', 'Ring banken']);
  await openPage(page, 'calendar');
  await plan(page, ['Skriv klart offerten', 'Ring banken']);
  await openPage(page, 'tasks');
  await page.getByRole('listitem').filter({ hasText: 'Ring banken' }).getByRole('checkbox').click();
  await page.clock.fastForward(4 * 24 * 60 * 60 * 1000); // Friday

  await openPage(page, 'calendar');
  await open(page, endWeek, endWeek.wins);
  await expect(dialog(page)).toContainText(/Vecka .*11.* 15 mars – 21 mars/);
  await dialog(page).getByRole('textbox').fill('Banken är klar');
  await press(page, questions.next, endWeek.lessons);
  await dialog(page).getByRole('textbox').fill('Ring tidigare på dagen');
  await press(page, questions.next, endWeek.tasks.title);
  await expect(dialog(page)).toContainText(/Vecka .*12.* 22 mars – 28 mars/);
  await expect(dialog(page).getByRole('listitem')).toHaveText([/Skriv klart offerten/]);
  await task(page, 'Skriv klart offerten').click();
  await press(page, questions.finish);

  await expect(weekFocus(page).getByRole('listitem')).toHaveText(['Ring banken']);
  await page.getByRole('button', { name: 'Nästa vecka' }).click();
  await expect(weekFocus(page).getByRole('listitem')).toHaveText(['Skriv klart offerten']);
  await page.getByRole('button', { name: 'Föregående vecka' }).click();

  await open(page, endWeek, endWeek.wins);
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Banken är klar');
  await press(page, questions.next, endWeek.lessons);
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Ring tidigare på dagen');
});

test('på helgen planeras nästa vecka, och på måndagen ser man tillbaka på den förra', async ({ page }) => {
  await start(page, '2027-03-20', ['Skriv klart offerten']); // Saturday
  await openPage(page, 'more');
  await open(page, planWeek, planWeek.intention);
  await expect(dialog(page)).toContainText('22 mars – 28 mars');
  await press(page, 'Stäng');
  await open(page, endWeek, endWeek.wins);
  await expect(dialog(page)).toContainText('15 mars – 21 mars');
  await press(page, 'Stäng');

  await page.clock.fastForward(2 * 24 * 60 * 60 * 1000);
  await open(page, planWeek, planWeek.intention);
  await expect(dialog(page)).toContainText('22 mars – 28 mars');
  await press(page, 'Stäng');
  await open(page, endWeek, endWeek.wins);
  await expect(dialog(page)).toContainText('15 mars – 21 mars');
  await press(page, questions.next, endWeek.lessons);
  await press(page, questions.next, endWeek.tasks.titleNow);
  await expect(dialog(page)).toContainText('22 mars – 28 mars');
});

test('en vecka som har varit går inte att planera, och en som inte har börjat går inte att se tillbaka på', async ({ page }) => {
  await start(page, '2027-03-17', ['Skriv klart offerten']); // Wednesday
  await openPage(page, 'calendar');
  await expect(mainButton(page, planWeek.open)).toBeVisible();
  await expect(mainButton(page, endWeek.open)).toBeVisible();
  await page.getByRole('button', { name: 'Nästa vecka' }).click();
  await expect(mainButton(page, planWeek.open)).toBeVisible();
  await expect(mainButton(page, endWeek.open)).toBeHidden();
  for (let step = 0; step < 4; step += 1) await page.getByRole('button', { name: 'Föregående vecka' }).click();
  await expect(mainButton(page, planWeek.open)).toBeHidden();

  // Unfinished tasks from an old week come along to this one, not to another week that has been.
  await open(page, endWeek, endWeek.wins);
  await expect(dialog(page)).toContainText('22 februari – 28 februari');
  await press(page, questions.next, endWeek.lessons);
  await press(page, questions.next, endWeek.tasks.titleNow);
  await expect(dialog(page)).toContainText('15 mars – 21 mars');
});

test('en uppgift hör till en vecka i taget, och högst fem går att välja', async ({ page }) => {
  const titles = ['Ett', 'Två', 'Tre', 'Fyra', 'Fem', 'Sex'];
  await start(page, '2027-03-17', titles);
  await openPage(page, 'calendar');
  await plan(page, ['Ett']);
  await page.getByRole('button', { name: 'Nästa vecka' }).click();
  await open(page, planWeek, planWeek.intention);
  await press(page, questions.next, planWeek.tasks.title);
  await expect(dialog(page)).not.toContainText(planWeek.tasks.moves);
  for (const title of titles.slice(0, 5)) await task(page, title).click();
  await expect(dialog(page)).toContainText(planWeek.tasks.moves);
  await expect(dialog(page)).toContainText(choose.full);
  await expect(task(page, 'Sex')).toBeDisabled();
  await press(page, questions.finish);
  await expect(weekFocus(page).getByRole('listitem')).toHaveText(titles.slice(0, 5));
  await page.getByRole('button', { name: 'Föregående vecka' }).click();
  await expect(weekFocus(page)).toBeHidden();
});

test('valet finns kvar när det inte går att spara', async ({ page }) => {
  await start(page, '2027-03-17', ['Skriv klart offerten']);
  await openPage(page, 'calendar');
  await open(page, planWeek, planWeek.intention);
  await press(page, questions.next, planWeek.tasks.title);
  await task(page, 'Skriv klart offerten').click();
  await page.route(WEEK_API, route => route.abort());
  await pressInDialog(page, questions.finish);
  await expect(page.getByText(choose.error)).toBeVisible({ timeout: 15000 });
  await expect(task(page, 'Skriv klart offerten')).toHaveAttribute('aria-pressed', 'true');
  await page.unroute(WEEK_API);
  await press(page, questions.finish);
  await expect(weekFocus(page).getByRole('listitem')).toHaveText(['Skriv klart offerten']);
});

test('en text som inte gick att spara stannar vid sin vecka', async ({ page }) => {
  await start(page, '2027-03-17');
  await openPage(page, 'calendar');
  await open(page, planWeek, planWeek.intention);
  await dialog(page).getByRole('textbox').fill('Bli klar med offerten');
  await page.route(WEEK_API, route => route.abort());
  await pressInDialog(page, questions.finish);
  await expect(page.getByText(questions.notSaved)).toBeVisible({ timeout: 15000 });
  await press(page, 'Stäng');
  await page.unroute(WEEK_API);

  await page.getByRole('button', { name: 'Nästa vecka' }).click();
  await open(page, planWeek, planWeek.intention);
  await expect(dialog(page).getByRole('textbox')).toHaveValue('');
  await press(page, 'Stäng');

  await openPage(page, 'more');
  await open(page, planWeek, planWeek.intention);
  await expect(dialog(page)).toContainText('15 mars – 21 mars');
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Bli klar med offerten');
  await press(page, questions.finish);
  await openPage(page, 'calendar');
  await expect(weekFocus(page)).toContainText('Bli klar med offerten');
});

test('ett halvfärdigt val ersätter inte en plan som har sparats sedan dess', async ({ page }) => {
  await start(page, '2027-03-19', ['Skriv klart offerten', 'Ring banken']); // Friday
  await openPage(page, 'calendar');
  await open(page, endWeek, endWeek.wins);
  await press(page, questions.next, endWeek.lessons);
  await press(page, questions.next, endWeek.tasks.title);
  await task(page, 'Skriv klart offerten').click();
  await press(page, 'Stäng');

  await page.getByRole('button', { name: 'Nästa vecka' }).click();
  await plan(page, ['Ring banken']);
  await page.getByRole('button', { name: 'Föregående vecka' }).click();
  await open(page, endWeek, endWeek.tasks.title);
  await expect(task(page, 'Ring banken')).toHaveAttribute('aria-pressed', 'true');
  await expect(task(page, 'Skriv klart offerten')).toHaveAttribute('aria-pressed', 'false');
});

test('en text från förra veckan kan sparas i efterhand, men uppgifterna väljs till veckan som är', async ({ page }) => {
  await start(page, '2027-03-17', ['Skriv klart offerten']);
  await openPage(page, 'more');
  await open(page, planWeek, planWeek.intention);
  await dialog(page).getByRole('textbox').fill('Bli klar med offerten');
  await page.route(WEEK_API, route => route.abort());
  await pressInDialog(page, questions.next);
  await expect(page.getByText(questions.notSaved)).toBeVisible({ timeout: 15000 });
  await press(page, 'Stäng');
  await page.unroute(WEEK_API);
  await page.clock.fastForward(5 * 24 * 60 * 60 * 1000); // Monday

  await open(page, planWeek, planWeek.intention);
  await expect(dialog(page)).toContainText('15 mars – 21 mars');
  await expect(dialog(page).getByRole('textbox')).toHaveValue('Bli klar med offerten');
  await press(page, questions.next, planWeek.tasks.title);
  await expect(dialog(page)).toContainText('22 mars – 28 mars');
});
