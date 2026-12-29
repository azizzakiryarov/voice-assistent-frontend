import { test, expect } from '@playwright/test';
import { addTask, login, openPage, uniqueUser } from './helpers';

const SESSIONS_API = '**/api/voice-assistent/todos/*/focus-sessions';

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await login(page, uniqueUser('fokus'));
  await addTask(page, 'Skriv klart offerten');
});

const focus = (page) => page.getByRole('dialog', { name: /Skriv klart offerten|Ta en paus/ });
const button = (page, name) => focus(page).getByRole('button', { name, exact: true });
const timer = (page) => focus(page).getByRole('timer');
const nextTask = (page) => page.getByRole('region', { name: 'Skriv klart offerten' });

async function startSession(page) {
  await nextTask(page).getByRole('button', { name: 'Starta' }).click();
  await page.clock.runFor(1000); // clicks right after a change are taken as double clicks
  await button(page, 'Starta').click();
  await expect(button(page, 'Pausa')).toBeVisible();
  await page.clock.runFor(1000);
}

test('ett helt pass räknas och följs av en paus', async ({ page }) => {
  await nextTask(page).getByRole('button', { name: 'Starta' }).click();
  await expect(timer(page)).toHaveText('30:00');
  await button(page, '25 min').click();
  await expect(timer(page)).toHaveText('25:00');
  await page.clock.runFor(1000);
  await button(page, 'Starta').click();

  await page.clock.fastForward('10:00');
  await expect(timer(page)).toHaveText(/^1[45]:\d\d$/);
  await page.clock.fastForward('15:01');
  await expect(focus(page).getByRole('heading')).toHaveText('Ta en paus');
  await expect(timer(page)).toHaveText(/^0[45]:\d\d$/);

  await page.clock.runFor(1000);
  await button(page, 'Uppgiften är klar').click();
  await expect(focus(page)).toBeHidden();
  await expect(page.getByText('Allt är klart i dag')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Skriv klart offerten' })).toContainText('1 fokuspass');
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'Skriv klart offerten' })).toContainText('1 fokuspass');
});

test('pausen stoppar klockan, och ett avbrutet pass räknas inte', async ({ page }) => {
  await startSession(page);
  await button(page, 'Pausa').click();
  const stopped = await timer(page).textContent();
  await page.clock.fastForward('20:00');
  await expect(timer(page)).toHaveText(stopped);

  await button(page, 'Fortsätt').click();
  await page.clock.fastForward('01:00');
  await expect(timer(page)).not.toHaveText(stopped);
  await button(page, 'Pausa').click();
  await page.clock.runFor(1000);
  await button(page, 'Avbryt utan att räkna passet').click();
  await expect(focus(page)).toBeHidden();
  await expect(nextTask(page).getByRole('button', { name: 'Starta' })).toBeVisible();
  await expect(nextTask(page)).not.toContainText('fokuspass');
});

test('passet fortsätter när man tittar på något annat eller laddar om', async ({ page }) => {
  await startSession(page);
  await page.keyboard.press('Escape');
  await expect(focus(page)).toBeHidden();
  await expect(nextTask(page).getByRole('button', { name: /Passet pågår.*29:\d\d/ })).toBeFocused();
  await openPage(page, 'calendar');
  await expect(page).toHaveTitle(/^29:\d\d · /);

  await page.reload();
  await expect(timer(page)).toHaveText(/^2[89]:\d\d$/);

  await button(page, 'Stäng').click();
  await page.clock.fastForward('30:00');
  await expect(focus(page).getByRole('heading')).toHaveText('Ta en paus');
});

test('ett dubbelklick på Passet är klart bockar inte av uppgiften', async ({ page }) => {
  await startSession(page);
  // The second click lands where "Uppgiften är klar" has just appeared.
  await button(page, 'Passet är klart').dblclick({ position: { x: 150, y: 24 } });
  await expect(focus(page).getByRole('heading')).toHaveText('Ta en paus');
  await button(page, 'Stäng').click();
  await expect(nextTask(page)).toContainText('1 fokuspass');
});

test('ett pass som inte går att spara sparas när nätet är tillbaka, och räknas en gång', async ({ page }) => {
  await startSession(page);
  await page.route(SESSIONS_API, route => route.abort());
  await button(page, 'Passet är klart').click();
  await expect(page.getByText('Passet är inte sparat än.')).toBeVisible();
  await button(page, 'Stäng').click();
  await expect(nextTask(page)).not.toContainText('fokuspass');

  // The first answer is lost although the session was saved.
  await page.unroute(SESSIONS_API);
  await page.route(SESSIONS_API, async route => {
    await route.fetch();
    await route.abort();
  }, { times: 1 });
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('Passet är inte sparat än.')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(nextTask(page)).toContainText('1 fokuspass');
});
