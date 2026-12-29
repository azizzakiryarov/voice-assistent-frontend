import { test, expect } from '@playwright/test';
import { addTask, login, openAdd, openPage, uniqueUser } from './helpers';

const CALENDAR_API = '**/api/voice-assistent/calendar?*';

// The fake Google has events in the week that starts on Monday 15 March 2027, see calendar-list*.json.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-15T08:00:00+01:00'));
  await login(page, uniqueUser('kalender'));
});

const day = (page, number) => page.getByRole('main').locator('ol > li')
  .filter({ has: page.getByRole('heading', { name: new RegExp(`\\b${number}$`) }) });
const schedule = (page) => page.getByRole('heading', { name: 'Schema' }).locator('..');

test('Kalender visar händelser från alla kalendrar tillsammans med uppgifterna', async ({ page }) => {
  await addTask(page, 'Packa väskan');
  await openPage(page, 'calendar');

  await expect(day(page, 15)).toContainText(/Upptagen\s*18:00–19:00\s*Jobb - blockerad tid/);
  await expect(day(page, 15)).toContainText('Packa väskan');
  await expect(day(page, 16)).toContainText(/Tandläkare\s*08:30–09:00\s*Min kalender/);
  await expect(day(page, 18)).toContainText(/Resa till mormor\s*Hela dagen\s*Hemma hos oss/);
  await expect(day(page, 19)).toContainText('Resa till mormor');
  await expect(day(page, 20)).toContainText('Inget inplanerat');

  const family = page.getByRole('group', { name: 'Välj kalendrar' }).getByRole('button', { name: 'Hemma hos oss' });
  await family.click();
  await expect(family).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Resa till mormor')).toHaveCount(0);
  await expect(day(page, 16)).toContainText('Tandläkare');
  await family.click();
  await expect(page.getByText('Resa till mormor')).toHaveCount(2);

  await page.getByRole('button', { name: 'Nästa vecka' }).click();
  await expect(day(page, 22)).toContainText('Inget inplanerat');
  await expect(page.getByText('Tandläkare')).toHaveCount(0);
});

test('ett godkänt jobbmöte får sin titel i planeraren, men heter Upptagen i Google', async ({ page }) => {
  await expect(schedule(page)).toContainText(/Upptagen\s*18:00–19:00/);

  const dialog = await openAdd(page, 'text');
  await dialog.getByPlaceholder('Klistra in mejlet eller texten här...')
    .fill('Föräldramöte 15 mars 2027 klockan 18-19 i aulan.\nLämna in blanketten senast 10 mars 2027.');
  await dialog.getByRole('button', { name: 'Analysera text' }).click();
  await dialog.getByRole('button', { name: 'Jobb', exact: true }).click({ timeout: 30000 });
  await dialog.getByRole('button', { name: /Godkänn valda/ }).click();
  await expect(dialog).toBeHidden();

  // Without opening the page again.
  await expect(schedule(page)).toContainText(/Föräldramöte\s*18:00–19:00\s*Jobb - blockerad tid/);
  await expect(schedule(page)).not.toContainText('Upptagen');
});

test('uppgifterna syns fast Google inte svarar, och det går att försöka igen', async ({ page }) => {
  await addTask(page, 'Packa väskan');
  await page.route(CALENDAR_API, route => route.fulfill({
    status: 409,
    json: { message: 'Google Kalender svarar inte just nu.' },
  }));
  await openPage(page, 'calendar');

  await expect(page.getByText(/Kunde inte hämta dina kalendrar.*svarar inte just nu/)).toBeVisible();
  await expect(day(page, 15)).toContainText('Packa väskan');
  // The week may be full of meetings, so it must not look free.
  await expect(page.getByText('Inget inplanerat')).toHaveCount(0);

  await page.unroute(CALENDAR_API);
  let answer;
  const isAnswering = new Promise(resolve => {
    answer = resolve;
  });
  await page.route(CALENDAR_API, async route => {
    await isAnswering;
    await route.continue();
  });
  await page.getByRole('button', { name: 'Försök igen' }).click();
  await expect(page.getByText('Hämtar dina kalendrar...')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Försök igen' })).toHaveCount(0);
  answer();
  await expect(day(page, 16)).toContainText('Tandläkare');
  await expect(page.getByText(/Kunde inte hämta/)).toHaveCount(0);
});

test('en kalender som inte går att läsa nämns, och de andra visas', async ({ page }) => {
  await page.route(CALENDAR_API, async route => {
    const response = await route.fetch();
    const answer = await response.json();
    await route.fulfill({ response, json: {
      ...answer,
      events: answer.events.filter(event => event.calendarId !== 'family'),
      unavailable: ['Hemma hos oss'],
    } });
  });
  await openPage(page, 'calendar');

  await expect(page.getByText(/Det här kunde inte hämtas:.*Hemma hos oss/)).toBeVisible();
  await expect(day(page, 16)).toContainText('Tandläkare');
  // Something in the missing calendar may be planned on the other days.
  await expect(page.getByText('Inget inplanerat')).toHaveCount(0);
});

test('något som ändrats i Google syns när man kommer tillbaka till appen', async ({ page }) => {
  await openPage(page, 'calendar');
  await expect(day(page, 16)).toContainText('Tandläkare');

  await page.route(CALENDAR_API, async route => {
    const response = await route.fetch();
    const answer = await response.json();
    answer.events.find(event => event.title === 'Tandläkare').title = 'Tandläkare med Ali';
    await route.fulfill({ response, json: answer });
  });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(day(page, 16)).toContainText('Tandläkare med Ali');

  // The phone may not be online yet when the app is shown again.
  await page.route(CALENDAR_API, route => route.abort());
  const failure = page.waitForEvent('console', message => message.text().startsWith('Failed to load the calendar'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await failure;
  await page.evaluate(() => new Promise(requestAnimationFrame)); // the answer to it, if any, is on the page
  await expect(day(page, 16)).toContainText('Tandläkare med Ali');
  await expect(page.getByText(/Kunde inte hämta/)).toHaveCount(0);
});
