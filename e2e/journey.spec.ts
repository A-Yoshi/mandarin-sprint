import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

const DAY = 86_400_000;
const passages = JSON.parse(readFileSync('public/data/passages.json', 'utf8')) as {
  id: string;
  title: string;
  wordIds: string[];
  questions: unknown[];
}[];

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** Imports events: words learned three days ago, reviewed on each of the next two days. */
async function importHistory(page: Page, wordIds: string[]) {
  await page.goto('/#/settings');
  const start = Date.now() - 3 * DAY;
  const events = wordIds.flatMap((wordId, i) => [
    { id: `l${i}`, at: start + i * 1000, type: 'learned', wordId },
    {
      id: `r${i}`,
      at: start + DAY + i * 1000,
      type: 'review',
      cardId: `recognition:${wordId}`,
      rating: 3,
      ms: 8000,
    },
    {
      id: `s${i}`,
      at: start + 2 * DAY + i * 1000,
      type: 'review',
      cardId: `recognition:${wordId}`,
      rating: i % 5 ? 3 : 1,
      ms: 8000,
    },
  ]);
  const file = {
    app: 'mandarin-sprint',
    format: 1,
    eventSchema: 1,
    exportedAt: Date.now(),
    events,
  };
  await page.locator('input[type=file]').setInputFiles({
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('button', { name: 'Replace my progress' }).click();
  await expect(page.getByTestId('event-count')).toHaveText(String(events.length));
}

test('journey: a fresh start is day 1, with regions and landmarks', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/#/journey');
  await expect(page.getByText(/^Day 1 of 30/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sound Garden' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Night Train' })).toBeAttached();
  await expect(page.getByRole('button', { name: /^Day 1, Sound Garden: today/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Mission: Introduce yourself/ })).toBeAttached();
  await page.getByRole('button', { name: /^Day 12,/ }).click();
  await expect(page.getByText('Not reached yet.', { exact: false })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test('stats and journey reflect imported progress', async ({ page }) => {
  const errors = trackErrors(page);
  const ids = Array.from({ length: 40 }, (_, i) => `w${String(i).padStart(4, '0')}`);
  await importHistory(page, ids);

  await page.goto('/#/journey');
  await expect(page.getByText(/^Day 4 of 30/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Day 1, Sound Garden: \d of 3 stars/ }),
  ).toBeVisible();

  await page.goto('/#/stats');
  await expect(page.getByRole('heading', { name: 'Stats' })).toBeVisible();
  await expect(page.getByText('Words learned').first()).toBeVisible();
  await expect(
    page.getByRole('application', { name: /^Words learned\. learned: 40/ }),
  ).toBeVisible();
  await expect(page.getByText('First word', { exact: true })).toBeVisible();
  await expect(page.getByText('Word → meaning')).toBeVisible();
  await page.getByText('Show as a table').first().click();
  await expect(page.getByRole('rowheader', { name: 'Day 1', exact: true })).toBeVisible();
  // Keyboard: arrow keys read the chart.
  await page.getByRole('application', { name: /^Words learned/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    page.locator('[aria-live="polite"]').filter({ hasText: 'Day 1' }).first(),
  ).toBeAttached();
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test('finishing a first reading celebrates the achievement once', async ({ page }) => {
  const errors = trackErrors(page);
  const p = passages[0]!;
  await importHistory(page, p.wordIds);
  await page.goto(`/#/reading/${p.id}`);
  await expect(page.locator('fieldset')).toHaveCount(p.questions.length);
  for (const group of await page.locator('fieldset').all())
    await group.getByRole('button').first().click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('Achievement: First read')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: p.title })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText('Achievement: First read')).toHaveCount(0);
  expect(errors).toEqual([]);
});
