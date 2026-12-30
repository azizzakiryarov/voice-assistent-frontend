import { test, expect } from '@playwright/test';
import { LANGUAGES, addTask, login, openPage, uniqueUser } from './helpers';

const SESSIONS_API = '**/api/voice-assistent/todos/*/focus-sessions';

let username;

test.beforeEach(async ({ page }) => {
  username = uniqueUser('fokus');
  await page.clock.install();
  await login(page, username);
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

  // The app tries again after a minute. The first answer is lost although the session was saved.
  await page.unroute(SESSIONS_API);
  await page.route(SESSIONS_API, async route => {
    await route.fetch();
    await route.abort();
  }, { times: 1 });
  const lost = page.waitForEvent('requestfailed', request => request.url().endsWith('/focus-sessions'));
  await page.clock.fastForward('01:00');
  await lost;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(nextTask(page)).toContainText('1 fokuspass');
});

test('ett pass som inte är sparat vid utloggning sparas när samma person är tillbaka', async ({ page }) => {
  await startSession(page);
  await page.route(SESSIONS_API, route => route.abort());
  await button(page, 'Passet är klart').click();
  await expect(page.getByText('Passet är inte sparat än.')).toBeVisible();
  await button(page, 'Stäng').click();
  await openPage(page, 'more');
  await page.getByRole('button', { name: 'Logga ut' }).click();
  await expect(page.getByRole('button', { name: LANGUAGES.sv.auth.login })).toBeVisible();
  await page.unroute(SESSIONS_API);

  // Someone else on the same device neither sends the session nor throws it away.
  await login(page, uniqueUser('annan'));
  await addTask(page, 'Vattna blommorna');
  await expect(page.getByRole('region', { name: 'Vattna blommorna' })).not.toContainText('fokuspass');
  await openPage(page, 'more');
  await page.getByRole('button', { name: 'Logga ut' }).click();

  await login(page, username);
  await expect(nextTask(page)).toContainText('1 fokuspass');
});

test('passet finns kvar när listan inte går att läsa eller uppgiften inte går att ta bort', async ({ page }) => {
  await startSession(page);
  await button(page, 'Stäng').click();
  await page.route('**/api/voice-assistent/todos/*', route => (
    route.request().method() === 'DELETE' ? route.abort() : route.continue()
  ));
  await openPage(page, 'tasks');
  await page.getByRole('listitem').getByRole('button', { name: 'Ta bort task', exact: true }).click();
  await expect(page.getByText(LANGUAGES.sv.tasks.errors.remove)).toBeVisible({ timeout: 15000 });

  await page.route('**/api/voice-assistent/todos', route => route.abort());
  await page.reload();
  await expect(page.getByText(LANGUAGES.sv.tasks.errors.load)).toBeVisible({ timeout: 15000 });
  await page.unroute('**/api/voice-assistent/todos');
  await page.reload();
  await expect(timer(page)).toHaveText(/^2\d:\d\d$/);
});

test('en paus i en flik gäller också i en annan', async ({ page, context }) => {
  await startSession(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(timer(other)).toHaveText(/^29:\d\d$/);
  await button(page, 'Pausa').click();
  await expect(button(other, 'Fortsätt')).toBeVisible();
  await expect(timer(other)).toHaveText(await timer(page).textContent());

  await page.clock.runFor(1000);
  await button(page, 'Avbryt utan att räkna passet').click();
  await expect(focus(other)).toBeHidden();
});

test('vilan hindrar inte att man börjar med en annan uppgift', async ({ page }) => {
  await addTask(page, 'Ring banken');
  await startSession(page);
  await button(page, 'Passet är klart').click();
  await button(page, 'Stäng').click();
  await expect(nextTask(page).getByRole('button', { name: /^Paus .*0\d:\d\d/ })).toBeVisible();

  await page.getByRole('button', { name: 'Välj dagens viktigaste' }).click();
  await page.getByRole('main').getByRole('button', { name: 'Ring banken' }).click();
  await page.getByRole('button', { name: 'Spara', exact: true }).click();
  await page.getByRole('region', { name: 'Ring banken' }).getByRole('button', { name: 'Starta' }).click();
  await expect(page.getByRole('dialog', { name: 'Ring banken' }).getByRole('timer')).toHaveText('30:00');
});

test('ett pausat pass går att hitta när uppgiften inte längre är för i dag', async ({ page }) => {
  await startSession(page);
  await button(page, 'Pausa').click();
  await button(page, 'Stäng').click();
  await page.clock.fastForward('24:00:00');
  await expect(nextTask(page)).toBeHidden();
  await page.getByRole('button', { name: /^Pausat .*29:\d\d/ }).click();
  await expect(button(page, 'Fortsätt')).toBeVisible();
});

test('ett klick precis när tiden tar slut bockar inte av uppgiften', async ({ page }) => {
  await startSession(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 31 * 60000));
  await expect(focus(page).getByRole('heading')).toHaveText('Ta en paus');
  await button(page, 'Uppgiften är klar').click();
  await expect(focus(page).getByRole('heading')).toHaveText('Ta en paus');
  await page.clock.runFor(1000);
  await button(page, 'Uppgiften är klar').click();
  await expect(focus(page)).toBeHidden();
});

test('ett dubbelklick på Uppgiften är klar träffar inget bakom', async ({ page }) => {
  await startSession(page);
  await button(page, 'Passet är klart').click();
  await page.clock.runFor(1000);
  await page.evaluate(() => {
    const behind = document.createElement('div');
    behind.style.cssText = 'position: fixed; inset: 0; z-index: 20';
    behind.addEventListener('click', () => { document.body.dataset.hit = 'yes'; });
    document.body.append(behind);
  });
  await button(page, 'Uppgiften är klar').dblclick();
  await expect(focus(page)).toBeHidden();
  await expect(page.locator('body')).not.toHaveAttribute('data-hit');
});
