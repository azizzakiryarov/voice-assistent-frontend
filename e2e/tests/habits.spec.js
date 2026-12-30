import { test, expect } from '@playwright/test';
import { LANGUAGES, dialog, dialogButton, login, openPage, pressInDialog, uniqueUser } from './helpers';

const HABITS_API = /\/api\/voice-assistent\/habits/;
const { habits, endDay, questions, common } = LANGUAGES.sv;
const MONDAY = 'måndag 15 mars';

const day = (page, habit, name) => page.getByRole('group', { name: habit }).getByRole('button', { name });
const removeButton = (page, habit) => page.getByRole('main').getByRole('button', { name: new RegExp(`^Ta bort .*${habit}`) });

async function start(page, time = '2027-03-15T20:00:00') {
  await page.clock.install({ time: new Date(time) });
  await login(page, uniqueUser('vanor'));
}

async function openHabits(page) {
  await openPage(page, 'more');
  await page.getByRole('main').getByRole('link', { name: habits.title }).click();
  await expect(page.getByRole('heading', { level: 1, name: habits.title })).toBeVisible();
}

async function addHabit(page, name) {
  await page.getByRole('textbox', { name: habits.new }).fill(name);
  await page.getByRole('main').getByRole('button', { name: common.add }).click();
  await expect(page.getByRole('textbox', { name: habits.new })).toHaveValue('');
}

test('en vana bockas av per dag och finns kvar', async ({ page }) => {
  await start(page);
  await openHabits(page);
  await expect(page.getByText(habits.empty)).toBeVisible();
  await addHabit(page, 'Läsa 30 minuter');
  await addHabit(page, 'Promenad');
  await expect(page.getByRole('group', { name: 'Läsa 30 minuter' }).getByRole('button')).toHaveCount(7);
  await day(page, 'Läsa 30 minuter', MONDAY).click();
  await day(page, 'Läsa 30 minuter', 'söndag 14 mars').click();
  await day(page, 'Promenad', 'tisdag 9 mars').click();
  await day(page, 'Läsa 30 minuter', 'söndag 14 mars').click();
  await expect(day(page, 'Läsa 30 minuter', 'söndag 14 mars')).toHaveAttribute('aria-pressed', 'false');
  await page.waitForLoadState('networkidle');

  await page.reload();
  await expect(day(page, 'Läsa 30 minuter', MONDAY)).toHaveAttribute('aria-pressed', 'true');
  await expect(day(page, 'Promenad', 'tisdag 9 mars')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('main').getByRole('button', { pressed: true })).toHaveCount(2);
  await page.getByRole('main').getByRole('link', { name: 'Mer' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mer' })).toBeVisible();
});

test('en vana tas bort först när man har svarat ja', async ({ page }) => {
  await start(page);
  await openHabits(page);
  await addHabit(page, 'Läsa');
  await addHabit(page, 'Promenad');
  await removeButton(page, 'Läsa').click();
  await expect(page.getByText(habits.removeWarning)).toBeVisible();
  await page.getByRole('button', { name: common.cancel }).click();
  await expect(removeButton(page, 'Läsa')).toBeFocused();
  await expect(page.getByText(habits.removeWarning)).toBeHidden();

  await removeButton(page, 'Läsa').click();
  await page.getByRole('button', { name: habits.confirmRemove }).click();
  await expect(page.getByText(habits.removed)).toBeVisible();
  await expect(page.getByRole('group')).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: habits.new })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('group', { name: 'Promenad' })).toBeVisible();
  await expect(page.getByRole('group')).toHaveCount(1);
});

test('kvällens frågor tar med vanorna, och efter midnatt gäller de dagen som var', async ({ page }) => {
  await start(page, '2027-03-16T00:30:00');
  await openHabits(page);
  await addHabit(page, 'Läsa');
  await addHabit(page, 'Promenad');
  await openPage(page, 'today');
  await page.getByRole('main').getByRole('button', { name: endDay.open }).click();
  await pressInDialog(page, questions.next);
  await expect(dialog(page).getByRole('heading', { name: endDay.mood.title })).toBeVisible();
  await pressInDialog(page, questions.next);
  await expect(dialog(page).getByRole('heading', { name: endDay.habits })).toBeVisible();
  await expect(dialogButton(page, questions.skip)).toBeHidden();
  await dialogButton(page, 'Promenad').click();
  await expect(dialogButton(page, 'Promenad')).toHaveAttribute('aria-pressed', 'true');
  await pressInDialog(page, questions.next);
  await expect(dialog(page).getByRole('heading', { name: endDay.memory })).toBeVisible();
  await pressInDialog(page, questions.back);
  await expect(dialogButton(page, 'Promenad')).toHaveAttribute('aria-pressed', 'true');
  await dialogButton(page, common.close).click();

  await openHabits(page);
  await expect(day(page, 'Promenad', MONDAY)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('main').getByRole('button', { pressed: true })).toHaveCount(1);
});

test('en dag som inte gick att spara visas inte som gjord', async ({ page }) => {
  await start(page);
  await openHabits(page);
  await addHabit(page, 'Läsa');
  await page.route(HABITS_API, route => (route.request().method() === 'PUT' ? route.abort() : route.continue()));
  await day(page, 'Läsa', MONDAY).click();
  await expect(page.getByText(habits.notSaved)).toBeVisible();
  await expect(day(page, 'Läsa', MONDAY)).toHaveAttribute('aria-pressed', 'false');
  await page.unroute(HABITS_API);
  await day(page, 'Läsa', MONDAY).click();
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect(day(page, 'Läsa', MONDAY)).toHaveAttribute('aria-pressed', 'true');
});

test('vanor som inte går att hämta kan hämtas igen, både på sidan och i kvällens frågor', async ({ page }) => {
  await start(page);
  await openHabits(page);
  await addHabit(page, 'Läsa');
  await page.route(HABITS_API, route => route.abort());
  await page.reload();
  await expect(page.getByText(habits.notLoaded)).toBeVisible();
  await openPage(page, 'more');
  await page.getByRole('main').getByRole('button', { name: endDay.open }).click();
  await expect(dialog(page).getByText(questions.notLoaded)).toBeVisible();
  await page.unroute(HABITS_API);
  await dialogButton(page, 'Försök igen').click();
  await expect(dialog(page).getByRole('heading', { name: endDay.score.title })).toBeVisible();
  await expect(dialog(page).getByRole('progressbar', { name: /1.* av .*4/ })).toBeVisible();
});

test('samma vana läggs till en gång, och högst tio får plats', async ({ page }) => {
  await start(page);
  await openHabits(page);
  await addHabit(page, 'Vana 1');
  await addHabit(page, 'vana 1 ');
  await expect(page.getByRole('group')).toHaveCount(1);
  for (let number = 2; number <= 9; number += 1) await addHabit(page, `Vana ${number}`);
  await page.getByRole('textbox', { name: habits.new }).fill('Vana 10');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('group')).toHaveCount(10);
  await expect(page.getByText(habits.full)).toBeFocused();
  await expect(page.getByRole('textbox', { name: habits.new })).toBeHidden();

  // The keyboard goes on from the field, which was not there a moment ago.
  await removeButton(page, 'Vana 10').click();
  await page.getByRole('button', { name: habits.confirmRemove }).click();
  await expect(page.getByRole('group')).toHaveCount(9);
  await expect(page.getByRole('textbox', { name: habits.new })).toBeFocused();
});

test('en vana som redan är borta försvinner från sidan', async ({ page, context }) => {
  await start(page);
  await openHabits(page);
  await addHabit(page, 'Läsa');
  await addHabit(page, 'Promenad');

  // The answer is lost on the way back.
  await page.route(HABITS_API, async route => {
    if (route.request().method() !== 'DELETE') return route.continue();
    await route.fetch();
    return route.abort();
  });
  await removeButton(page, 'Läsa').click();
  await page.getByRole('button', { name: habits.confirmRemove }).click();
  await expect(page.getByText(habits.notSaved)).toBeVisible();
  await expect(page.getByRole('group')).toHaveCount(1);
  await page.unroute(HABITS_API);

  // Removed on another device.
  const phone = await context.newPage();
  await phone.goto('/#habits');
  await removeButton(phone, 'Promenad').click();
  await phone.getByRole('button', { name: habits.confirmRemove }).click();
  await expect(phone.getByText(habits.empty)).toBeVisible();
  await removeButton(page, 'Promenad').click();
  await page.getByRole('button', { name: habits.confirmRemove }).click();
  await expect(page.getByText(habits.removed)).toBeVisible();
  await expect(page.getByText(habits.empty)).toBeVisible();
});

test('ett dubbelklick tar bort vanan utan felmeddelande', async ({ page }) => {
  await start(page);
  await openHabits(page);
  await addHabit(page, 'Läsa');
  const removals = [];
  await page.route(HABITS_API, async route => {
    if (route.request().method() === 'DELETE') {
      removals.push(route.request().url());
      await new Promise(resolve => { setTimeout(resolve, 500); });
    }
    await route.continue();
  });
  await removeButton(page, 'Läsa').click();
  await page.getByRole('button', { name: habits.confirmRemove }).dblclick();
  await expect(page.getByText(habits.empty)).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(removals).toHaveLength(1);
  await expect(page.getByText(habits.notSaved)).toBeHidden();
});

test('det som bockas av i kvällens frågor syns på sidan bakom, även när det tar tid att spara', async ({ page }) => {
  await start(page);
  await openHabits(page);
  await addHabit(page, 'Läsa');
  await openPage(page, 'more');
  await page.getByRole('main').getByRole('button', { name: endDay.open }).click();
  await expect(dialog(page).getByRole('heading', { name: endDay.score.title })).toBeVisible();
  await page.goBack(); // the habits are behind the questions now
  await pressInDialog(page, questions.next);
  await expect(dialog(page).getByRole('heading', { name: endDay.mood.title })).toBeVisible();
  await pressInDialog(page, questions.next);
  await expect(dialog(page).getByRole('heading', { name: endDay.habits })).toBeVisible();
  await page.route(HABITS_API, async route => {
    if (route.request().method() === 'PUT') await new Promise(resolve => { setTimeout(resolve, 1000); });
    await route.continue();
  });
  await dialogButton(page, 'Läsa').click();
  await dialogButton(page, common.close).click();
  await expect(day(page, 'Läsa', MONDAY)).toHaveAttribute('aria-pressed', 'true');
});
