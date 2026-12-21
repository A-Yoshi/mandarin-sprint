import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

const DAY = 86_400_000;
const read = <T>(name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as T;
const missions =
  read<{ id: string; title: string; wordIds: string[]; dialogue: unknown[] }[]>('missions');
const passages =
  read<{ id: string; title: string; wordIds: string[]; questions: unknown[] }[]>('passages');

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** Imports the given words as learned two days ago. */
async function importLearned(page: Page, wordIds: string[]) {
  await page.goto('/#/settings');
  const at = Date.now() - 2 * DAY;
  const file = {
    app: 'mandarin-sprint',
    format: 1,
    eventSchema: 1,
    exportedAt: Date.now(),
    events: wordIds.map((wordId, i) => ({ id: `l${i}`, at: at + i, type: 'learned', wordId })),
  };
  await page.locator('input[type=file]').setInputFiles({
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('button', { name: 'Replace my progress' }).click();
  await expect(page.getByTestId('event-count')).toHaveText(String(wordIds.length));
}

/** Plays every line of a role-play: reply to the partner, self-grade your own lines. */
async function playLines(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    const reply = page.getByRole('button', { name: /^Reply/ });
    const show = page.getByRole('button', { name: /I said it: show the answer/ });
    await expect(reply.or(show)).toBeVisible();
    if (await reply.isVisible()) await reply.click();
    else {
      await show.click();
      await page.getByRole('button', { name: /✓ I said it/ }).click();
    }
  }
}

test('missions: locked until their words are learned', async ({ page }) => {
  await page.goto('/#/missions');
  const first = missions[0]!;
  await expect(page.getByLabel(`${first.title} (locked)`)).toBeVisible();
  await expect(
    page.getByText(`0 of ${first.wordIds.length} words learned`, { exact: false }).first(),
  ).toBeVisible();
  await expectNoA11yViolations(page);
});

test('missions: phrases, listen, role-play and final run, then it is saved', async ({ page }) => {
  const errors = trackErrors(page);
  const m = missions[0]!;
  await importLearned(page, m.wordIds);
  await page.goto('/#/missions');
  await page.getByRole('link', { name: new RegExp(m.title) }).click();
  await expect(page.getByRole('heading', { name: m.title })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /Next: hear the conversation/ }).click();
  await expect(page.getByRole('button', { name: /Play the conversation/ })).toBeVisible();
  await expect(page.getByText('Unreviewed').first()).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /Next: your turn/ }).click();
  await expect(page.getByText(/^Role-play/)).toBeVisible();
  await expectNoA11yViolations(page);
  await playLines(page, m.dialogue.length);
  await expect(page.getByText(/^Final run/)).toBeVisible();
  await playLines(page, m.dialogue.length);
  await expect(page.getByText('Mission complete')).toBeVisible();
  // The first mission earns an achievement; check accessibility once its toast has settled.
  await expect(page.getByText('Achievement: First conversation')).toBeVisible();
  await page.waitForTimeout(600);
  await expectNoA11yViolations(page);
  await page.goto('/#/missions');
  await expect(page.getByText('Done ✓ 100%')).toBeVisible();
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText(String(m.wordIds.length + 1));
  expect(errors).toEqual([]);
});

test('reading: tap a word, answer the questions, and it is saved', async ({ page }) => {
  const errors = trackErrors(page);
  const p = passages[0]!;
  await importLearned(page, p.wordIds);
  await page.goto('/#/reading');
  await page.getByRole('link', { name: new RegExp(p.title) }).click();
  await expect(page.getByRole('heading', { name: p.title })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /朋友/ }).first().click();
  await expect(page.getByText('friend', { exact: false }).first()).toBeVisible();
  await page.getByRole('group', { name: 'Pinyin' }).getByRole('button', { name: 'Off' }).click();
  await page.getByRole('button', { name: /English off/ }).click();
  await expect(
    page.getByText(p.title === 'A new friend' ? 'I have a new friend.' : /./).first(),
  ).toBeVisible();
  await expect(page.locator('fieldset')).toHaveCount(p.questions.length);
  for (const group of await page.locator('fieldset').all())
    await group.getByRole('button').first().click();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('Passage complete')).toBeVisible();
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText(String(p.wordIds.length + 1));
  expect(errors).toEqual([]);
});
