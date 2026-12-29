import { test, expect } from '@playwright/test';
import { login, openAdd, openPage, resetGoogleRequests, sentRequests, uniqueUser } from './helpers';

// Headless Chromium does not render audio reliably (on macOS a tone records as 0 bytes), so the
// test replaces the browser's recording layer: the microphone and MediaRecorder hand the app a
// short recording. Everything after that runs for real: upload, Whisper, interpretation, review,
// approval and the mirror to Google Tasks. The browser's own audio capture is not covered.
async function useRecordedAudio(page) {
  await page.addInitScript(() => {
    window.microphones = [];
    navigator.mediaDevices.getUserMedia = async () => {
      const microphone = { isOn: true, stop() { this.isOn = false; } };
      window.microphones.push(microphone);
      return { getTracks: () => [microphone] };
    };
    window.MediaRecorder = class {
      static isTypeSupported(type) {
        return type === 'audio/webm';
      }

      constructor(_stream, options) {
        this.mimeType = options?.mimeType || 'audio/webm';
        this.state = 'inactive';
      }

      start() {
        this.state = 'recording';
      }

      stop() {
        this.state = 'inactive';
        const recording = new Blob([new Uint8Array(2048).fill(1)], { type: this.mimeType });
        this.ondataavailable?.({ data: recording });
        this.onstop?.();
      }
    };
  });
}

const microphonesOn = (page) => page.evaluate(() => window.microphones.filter(({ isOn }) => isOn).length);

test('ett röstkommando granskas, godkänns och blir en uppgift i Google Tasks', async ({ page, request }) => {
  await resetGoogleRequests(request);
  await useRecordedAudio(page);
  await login(page, uniqueUser('rost'));

  await openAdd(page);
  await page.getByRole('button', { name: 'Spela in röstkommando' }).click();
  await expect(page.getByText('Spelar in...')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Stoppa inspelning' }).click();
  expect(await microphonesOn(page)).toBe(0);

  // Whisper transcribes, Ollama interprets, and nothing is saved before approval.
  await expect(page.getByRole('heading', { name: 'Granska röstkommando' })).toBeVisible({ timeout: 30000 });
  await expect(page.getByText('Lägg till att köpa mjölk')).toBeVisible();
  await expect(page.getByPlaceholder('Beskrivning')).toHaveValue('Köpa mjölk');
  expect(await sentRequests(request, 'POST', '/tasks/v1/lists/@default/tasks')).toHaveLength(0);
  const [whisper] = await sentRequests(request, 'POST', '/whisper/v1/audio/transcriptions');
  expect(whisper).toBeTruthy();

  await page.getByRole('button', { name: 'Godkänn', exact: true }).click();
  await expect(page.getByText('Att göra-post har sparats')).toBeVisible();
  await openPage(page, 'tasks');
  await expect(page.getByRole('listitem').filter({ hasText: 'Köpa mjölk' })).toBeVisible();
  const created = await sentRequests(request, 'POST', '/tasks/v1/lists/@default/tasks');
  expect(created.map(entry => entry.body.title)).toEqual(['Köpa mjölk']);
});

test('mikrofonen stängs av och inspelningen kastas när rutan stängs', async ({ page, request }) => {
  await resetGoogleRequests(request);
  await useRecordedAudio(page);
  await login(page, uniqueUser('mikrofon'));

  const dialog = await openAdd(page);
  await dialog.getByRole('button', { name: 'Spela in röstkommando' }).click();
  await expect(dialog.getByText('Spelar in...')).toBeVisible();
  expect(await microphonesOn(page)).toBe(1);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await microphonesOn(page)).toBe(0);
  await openAdd(page);
  await expect(dialog.getByRole('button', { name: 'Spela in röstkommando' })).toBeEnabled();
  await expect(dialog.getByText('Spelar in...')).toHaveCount(0);
  expect(await sentRequests(request, 'POST', '/whisper/v1/audio/transcriptions')).toHaveLength(0);
});

test('ett röstkommando som blir klart när något annat visas väntar på granskning', async ({ page }) => {
  await useRecordedAudio(page);
  await login(page, uniqueUser('rostvantar'));
  let answer;
  const answering = new Promise(resolve => { answer = resolve; });
  await page.route('**/voice-command/preview', async route => {
    await answering;
    await route.continue();
  });

  const dialog = await openAdd(page);
  await dialog.getByRole('button', { name: 'Spela in röstkommando' }).click();
  await dialog.getByRole('button', { name: 'Stoppa inspelning' }).click();
  await dialog.getByRole('button', { name: 'Text', exact: true }).click();
  await dialog.getByRole('button', { name: 'Stäng' }).click();
  answer();
  await expect(page.getByText('Röstkommando redo för granskning')).toBeVisible({ timeout: 30000 });

  await page.getByRole('navigation').getByRole('button', { name: 'Lägg till' }).click();
  await expect(dialog.getByRole('heading', { name: 'Granska röstkommando' })).toBeVisible();
});

test.describe('Jobb i ett röstkommando', () => {
  const TASKS = '/tasks/v1/lists/@default/tasks';
  const chosen = (dialog, name) => expect(dialog.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');

  test.beforeEach(async ({ page, request }) => {
    await resetGoogleRequests(request);
    await useRecordedAudio(page);
    await login(page, uniqueUser('rostjobb'));
  });

  const record = async (dialog) => {
    await dialog.getByRole('button', { name: 'Spela in röstkommando' }).click();
    await dialog.getByRole('button', { name: 'Stoppa inspelning' }).click();
  };
  const review = (dialog) => expect(dialog.getByRole('heading', { name: 'Granska röstkommando' })).toBeVisible({ timeout: 30000 });

  test('valet följer med inspelningen fast något annat sparas under tiden', async ({ page, request }) => {
    let answer;
    const answering = new Promise(resolve => { answer = resolve; });
    await page.route('**/voice-command/preview', async route => {
      await answering;
      await route.continue();
    });
    const dialog = await openAdd(page);
    await dialog.getByRole('button', { name: 'Jobb', exact: true }).click();
    await record(dialog);
    await dialog.getByRole('button', { name: 'Privat', exact: true }).click();
    await dialog.getByPlaceholder('Vad ska du göra?').fill('Köp blommor');
    await dialog.getByRole('button', { name: 'Spara' }).click();
    await expect(dialog).toBeHidden();
    answer();
    await expect(page.getByText('Röstkommando redo för granskning')).toBeVisible();

    await page.getByRole('navigation').getByRole('button', { name: 'Lägg till' }).click();
    await review(dialog);
    await chosen(dialog, 'Jobb');
    await dialog.getByRole('button', { name: 'Godkänn', exact: true }).click();
    await expect(dialog).toBeHidden();
    await openPage(page, 'tasks');
    await expect(page.getByRole('listitem').filter({ hasText: 'Köpa mjölk' })).toContainText('Jobb · Stannar i planeraren');
    expect((await sentRequests(request, 'POST', TASKS)).map(entry => entry.body.title)).toEqual(['Köp blommor']);
  });

  test('valet finns kvar när granskningen avbryts och texten ändras för hand', async ({ page }) => {
    const dialog = await openAdd(page);
    await record(dialog);
    await review(dialog);
    await chosen(dialog, 'Privat');
    await dialog.getByRole('button', { name: 'Jobb', exact: true }).click();
    await dialog.getByRole('button', { name: 'Avbryt' }).click();
    await expect(dialog.getByPlaceholder('Vad ska du göra?')).toHaveValue('lägg till att köpa mjölk');
    await chosen(dialog, 'Jobb');
  });

  test('en halvskriven jobbuppgift är fortfarande jobb när röstkommandot har godkänts', async ({ page }) => {
    const dialog = await openAdd(page);
    await dialog.getByPlaceholder('Vad ska du göra?').fill('Offert till kunden');
    await dialog.getByRole('button', { name: 'Jobb', exact: true }).click();
    await record(dialog);
    await review(dialog);
    await dialog.getByRole('button', { name: 'Godkänn', exact: true }).click();
    await expect(dialog).toBeHidden();

    await openAdd(page);
    await expect(dialog.getByPlaceholder('Vad ska du göra?')).toHaveValue('Offert till kunden');
    await chosen(dialog, 'Jobb');
  });
});
