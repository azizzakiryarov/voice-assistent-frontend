import { test, expect } from '@playwright/test';
import { addTask, login, openAdd, openPage, resetGoogleRequests, sentRequests, uniqueUser } from './helpers';

const TASKS = '/tasks/v1/lists/@default/tasks';
const CALENDARS = '/calendar-api/calendar/v3/calendars';

test.beforeEach(async ({ page, request }) => {
  await resetGoogleRequests(request);
  await login(page, uniqueUser('jobb'));
  await openPage(page, 'tasks');
});

// Everything sent to the fake Google, as text, to look for words that must not be there.
const sentToGoogle = async (request) => JSON.stringify([
  ...await sentRequests(request, 'ANY', '/tasks/.*'),
  ...await sentRequests(request, 'ANY', '/calendar-api/.*'),
]);

test('en jobbuppgift stannar i planeraren och en privat går till Google Tasks', async ({ page, request }) => {
  const dialog = await openAdd(page);
  await dialog.getByPlaceholder('Vad ska du göra?').fill('Skriv klart offerten');
  await dialog.getByRole('button', { name: 'Jobb', exact: true }).click();
  await expect(dialog.getByText('Texten stannar i planeraren.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Spara' }).click();

  const workTask = page.getByRole('listitem').filter({ hasText: 'Skriv klart offerten' });
  await expect(workTask).toContainText('Jobb · Stannar i planeraren');

  // The next task starts from private again.
  await addTask(page, 'Köp blommor');
  const privateTask = page.getByRole('listitem').filter({ hasText: 'Köp blommor' });
  await expect(privateTask).toContainText('Synkad med Google Tasks');
  await expect(privateTask).not.toContainText('Jobb');

  await workTask.getByRole('checkbox').click();
  await expect(page.getByText('Markerad som slutförd')).toBeVisible();
  expect((await sentRequests(request, 'POST', TASKS)).map(entry => entry.body.title)).toEqual(['Köp blommor']);
  expect(await sentToGoogle(request)).not.toContain('offerten');
});

test('en uppgift som ändras till Jobb tas bort ur Google, och kommer tillbaka som Privat', async ({ page, request }) => {
  await addTask(page, 'Ring kunden');
  const task = page.getByRole('listitem').filter({ hasText: 'Ring kunden' });
  await expect(task).toContainText('Synkad med Google Tasks');

  await task.getByRole('button', { name: /Ring kunden/ }).click();
  await task.getByRole('button', { name: 'Jobb', exact: true }).click();
  await expect(task).toContainText('Jobb · Stannar i planeraren');
  expect(await sentRequests(request, 'DELETE', '/tasks/v1/lists/.+/tasks/created-.+')).toHaveLength(1);

  await page.reload();
  await expect(task).toContainText('Jobb · Stannar i planeraren');
  await task.getByRole('button', { name: /Ring kunden/ }).click();
  await task.getByRole('button', { name: 'Privat', exact: true }).click();
  await expect(task).toContainText('Synkad med Google Tasks');
  expect(await sentRequests(request, 'POST', TASKS)).toHaveLength(2);
});

test('en uppgift som inte går att ta bort ur Google förblir Privat', async ({ page }) => {
  await addTask(page, 'Ring kunden');
  const task = page.getByRole('listitem').filter({ hasText: 'Ring kunden' });
  await task.getByRole('button', { name: /Ring kunden/ }).click();
  await page.route('**/api/voice-assistent/todos/*', route => route.fulfill({
    status: 409,
    json: { message: 'Uppgiften finns kvar i Google Tasks' },
  }));
  await task.getByRole('button', { name: 'Jobb', exact: true }).click();
  await expect(page.getByText(/Kunde inte uppdatera status.*Uppgiften finns kvar i Google Tasks/)).toBeVisible();
  await expect(task.getByRole('button', { name: 'Privat', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(task).toContainText('Synkad med Google Tasks');
});

test('ett jobbmöte från en text syns bara som Upptagen i jobbkalendern', async ({ page, request }) => {
  const dialog = await openAdd(page, 'text');
  await dialog.getByPlaceholder('Klistra in mejlet eller texten här...')
    .fill('Föräldramöte 15 mars 2027 klockan 18-19 i aulan.\nLämna in blanketten senast 10 mars 2027.');
  await dialog.getByRole('button', { name: 'Analysera text' }).click();
  const approve = dialog.getByRole('button', { name: /Godkänn valda \(2\)/ });
  await expect(approve).toBeVisible({ timeout: 30000 });
  await expect(dialog.getByRole('button', { name: 'Privat', exact: true })).toHaveAttribute('aria-pressed', 'true');

  // A category that says work also chooses work.
  await dialog.getByLabel('Kategori').first().selectOption('WORK');
  await expect(dialog.getByRole('button', { name: 'Jobb', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await approve.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('listitem').filter({ hasText: 'Lämna in blanketten' })).toContainText('Jobb');

  const blocks = await sentRequests(request, 'POST', `${CALENDARS}/work-calendar/events`);
  expect(blocks.map(entry => Object.keys(entry.body).sort())).toEqual([['end', 'start', 'summary']]);
  expect(blocks[0].body.summary).toBe('Upptagen');
  expect(await sentRequests(request, 'POST', `${CALENDARS}/primary/events`)).toHaveLength(0);
  expect(await sentRequests(request, 'POST', TASKS)).toHaveLength(0);
  expect(await sentToGoogle(request)).not.toMatch(/möte|aulan|blanketten/i);
});

test('en uppgift som bockas av medan den ändras till Jobb behåller båda ändringarna', async ({ page }) => {
  await addTask(page, 'Ring kunden');
  const task = page.getByRole('listitem').filter({ hasText: 'Ring kunden' });
  await task.getByRole('button', { name: /Ring kunden/ }).click();

  const sent = [];
  let save;
  const saving = new Promise(resolve => { save = resolve; });
  await page.route('**/api/voice-assistent/todos/*', async route => {
    sent.push(route.request().postDataJSON());
    if (sent.length === 1) await saving;
    await route.continue();
  });
  await task.getByRole('button', { name: 'Jobb', exact: true }).click();
  await task.getByRole('checkbox').click();
  await expect(task.getByRole('checkbox')).toBeChecked();
  expect(sent).toEqual([{ completed: false, area: 'WORK' }]);
  save();
  await expect(page.getByText('Markerad som slutförd')).toBeVisible();

  await page.reload();
  await expect(task.getByRole('checkbox')).toBeChecked();
  await expect(task).toContainText('Jobb · Stannar i planeraren');
});
