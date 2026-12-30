import { expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WIREMOCK = 'http://localhost:8089/__admin';

const LOCALES_DIR = join(process.cwd(), 'src/i18n/locales');

// The app's own language files: { sv: {...}, en: {...} }
export const LANGUAGES = Object.fromEntries(readdirSync(LOCALES_DIR).map(file => [
  file.replace('.json', ''),
  JSON.parse(readFileSync(join(LOCALES_DIR, file), 'utf8')),
]));

// A fresh user per test keeps the tests independent: every todo belongs to its owner.
export function uniqueUser(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

// Signs in through the fake OpenID Connect provider, the same redirects a Google login makes.
export async function login(page, username, texts = LANGUAGES.sv) {
  await page.goto('/');
  await page.getByRole('button', { name: texts.auth.login }).click();
  await page.locator('input[name="username"]').fill(username);
  await page.locator('textarea[name="claims"]').fill(JSON.stringify({
    email: `${username}@example.com`,
    name: `Testperson ${username}`,
  }));
  await page.getByRole('button', { name: 'Sign-in' }).click();
  await expect(page.getByRole('navigation', { name: texts.nav.label })).toBeVisible();
}

// name: today, calendar, tasks or more.
export async function openPage(page, name, texts = LANGUAGES.sv) {
  const link = page.getByRole('navigation').getByRole('link', { name: texts.nav[name], exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
}

// way: task, text or photo.
export async function openAdd(page, way = 'task', texts = LANGUAGES.sv) {
  await page.getByRole('navigation').getByRole('button', { name: texts.common.add }).click();
  const dialog = page.getByRole('dialog', { name: texts.common.add });
  await dialog.getByRole('button', { name: texts.add.ways[way], exact: true }).click();
  return dialog;
}

export async function addTask(page, title, texts = LANGUAGES.sv) {
  const dialog = await openAdd(page, 'task', texts);
  await dialog.getByPlaceholder(texts.add.titlePlaceholder).fill(title);
  await dialog.getByRole('button', { name: texts.common.save, exact: true }).click();
  await expect(dialog).toBeHidden();
}

export async function resetGoogleRequests(request) {
  await request.delete(`${WIREMOCK}/requests`);
}

// Requests the backend sent to the fake Google, Ollama or Whisper since the last reset.
export async function sentRequests(request, method, urlPathPattern) {
  const response = await request.post(`${WIREMOCK}/requests/find`, {
    data: { method, urlPathPattern },
  });
  const { requests } = await response.json();
  return requests.map(entry => ({
    url: entry.url,
    body: entry.body ? safeJson(entry.body) : null,
  }));
}

function safeJson(body) {
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

export const dialog = (page) => page.getByRole('dialog');
export const dialogButton = (page, name) => dialog(page).getByRole('button', { name, exact: true });

// For tests with page.clock. Two clicks on the same spot right after each other are taken as a double click.
export async function pressInDialog(page, name) {
  await page.clock.runFor(1000);
  await dialogButton(page, name).click();
}
