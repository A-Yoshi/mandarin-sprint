import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

const DAY = 86_400_000;

/** Imports five words learned three days ago, so their sentences have unlocked. */
async function importLearnedWords(page: Page) {
  await page.goto('/#/settings');
  const at = Date.now() - 3 * DAY;
  const file = {
    app: 'mandarin-sprint',
    format: 1,
    eventSchema: 1,
    exportedAt: Date.now(),
    events: ['w0000', 'w0001', 'w0002', 'w0003', 'w0004'].map((wordId, i) => ({
      id: `l${i}`,
      at: at + i,
      type: 'learned',
      wordId,
    })),
  };
  await page.locator('input[type=file]').setInputFiles({
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('button', { name: 'Replace my progress' }).click();
  await expect(page.getByTestId('event-count')).toHaveText('5');
}

test('listening: with nothing learned it explains when sentences unlock', async ({ page }) => {
  await page.goto('/#/practice/listen');
  await expect(page.getByText('No sentences to practise yet.')).toBeVisible();
});

test('listening: reveal in steps, answer, and it is saved', async ({ page }) => {
  const errors = trackErrors(page);
  await importLearnedWords(page);
  await page.goto('/#/practice/listen');
  await expect(page.getByText(/^Sentence 1 of \d+/)).toBeVisible();
  await expect(page.getByText('Listen first. The text is hidden.')).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /Show pinyin/ }).click();
  await page.getByRole('button', { name: /Show characters/ }).click();
  await page.getByRole('button', { name: /Show English/ }).click();
  await page
    .getByRole('group', { name: 'Did you understand it?' })
    .getByRole('button', { name: /Yes/ })
    .click();
  await expect(page.getByRole('button', { name: /Next sentence|Finish/ })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /Next sentence|Finish/ }).click();
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText('6');
  expect(errors).toEqual([]);
});

test('shadowing: plays, records from the mic, and saves a self-grade', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'fake mic is Chromium-only');
  const errors = trackErrors(page);
  await importLearnedWords(page);
  await page.goto('/#/practice/shadow');
  await expect(page.getByText(/^Sentence 1 of \d+/)).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /Play and shadow/ }).click();
  // The fake mic beeps without pause, so the take runs to its time limit.
  await expect(page.getByRole('group', { name: 'How close was it?' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: 'Mine', exact: true })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /Close match/ }).click();
  await expect(page.getByText(/^Sentence 2 of \d+/)).toBeVisible();
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText('6');
  expect(errors).toEqual([]);
});

test('speaking: meaning first, then record-and-compare and a self-grade', async ({ page }) => {
  const errors = trackErrors(page);
  await importLearnedWords(page);
  await page.goto('/#/practice/speak');
  await expect(page.getByText('Word 1 of 5')).toBeVisible();
  await expect(page.getByText('How do you say…')).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /I said it: show the answer/ }).click();
  await page.getByRole('button', { name: /I said it right/ }).click();
  await expect(page.getByText('Word 2 of 5')).toBeVisible();
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText('6');
  expect(errors).toEqual([]);
});

test('listening: hands-free plays through and shows the text', async ({ page }) => {
  const errors = trackErrors(page);
  await importLearnedWords(page);
  await page.goto('/#/practice/listen');
  await page.getByRole('radio', { name: 'Hands-free' }).click();
  await page.getByRole('button', { name: /^Play/ }).click();
  await expect(page.getByRole('button', { name: /Pause/ })).toBeVisible();
  await expect(page.getByText('Listening…')).toBeVisible();
  // Normal, slow, then normal again with the text and English shown.
  await expect(page.locator('[class*="english"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /Pause/ })).toBeVisible();
  await page.getByRole('button', { name: /Pause/ }).click();
  await expect(page.getByRole('button', { name: /Resume|Play/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('speaking: with speech recognition on, shows what was heard per syllable', async ({
  page,
}) => {
  // A stand-in recogniser that "hears" 我 (wǒ), so no audio leaves the test.
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          const alt = [{ transcript: '我', confidence: 0.9 }];
          this.onresult?.({ results: [Object.assign(alt, { isFinal: true })] });
          this.onend?.();
        }, 100);
      }
      stop() {}
      abort() {}
    }
    // e2e code is typed without the DOM library, so reach the page's globals loosely.
    const page = globalThis as unknown as {
      SpeechRecognition: unknown;
      webkitSpeechRecognition: unknown;
      localStorage: { setItem: (k: string, v: string) => void };
    };
    page.SpeechRecognition = FakeRecognition;
    page.webkitSpeechRecognition = FakeRecognition;
    page.localStorage.setItem(
      'mandarin-sprint.settings',
      JSON.stringify({ state: { useRecognition: true }, version: 1 }),
    );
  });
  const errors = trackErrors(page);
  await importLearnedWords(page);
  await page.goto('/#/practice/speak');
  await expect(page.getByText(/Speech recognition hears whole words/)).toBeVisible();
  await page.getByRole('button', { name: /^Say it/ }).click();
  await expect(page.getByText(/^Heard:/)).toBeVisible();
  await expect(page.getByRole('listitem').first()).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /I said it right/ }).click();
  await expect(page.getByText('Word 2 of 5')).toBeVisible();
  expect(errors).toEqual([]);
});
