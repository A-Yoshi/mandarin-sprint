import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** Answers every question of a quiz with the first option, then returns. */
async function clickThroughQuiz(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    await page.getByRole('button', { name: /^(Next|See results)/ }).click();
  }
}

test('bootcamp: day 2 is locked until day 1 is passed; lessons and the test record progress', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto('/#/bootcamp');
  await expect(page.getByText('Locked: pass day 1 first')).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole('link', { name: /Day 1: Four tones/ }).click();
  await expect(page.getByRole('heading', { name: 'Four tones', level: 1 })).toBeVisible();
  await expect(page.getByText('First tone (ā)')).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'Done, next' }).click();
  await expect(page.getByRole('button', { name: /The four tones/ })).toContainText('(done)');

  await page.getByRole('button', { name: 'Start the test' }).click();
  await expect(page.getByText(/Which (tone|one|tone pattern) did you hear\?/)).toBeVisible();
  await expectNoA11yViolations(page);
  await clickThroughQuiz(page, 10);
  await expect(page.getByRole('status').filter({ hasText: '%' }).first()).toBeVisible();

  // The lesson and the test are saved: 2 actions.
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText('2');
  expect(errors).toEqual([]);
});

test('bootcamp: an imported passing score unlocks day 2', async ({ page }) => {
  await page.goto('/#/settings');
  const file = {
    app: 'mandarin-sprint',
    format: 1,
    eventSchema: 1,
    exportedAt: Date.now(),
    events: [
      {
        id: 'p1',
        at: Date.now() - 1000,
        type: 'activity',
        kind: 'bootcamp',
        ref: 'bootcamp-test-1',
        score: 0.9,
      },
    ],
  };
  await page.locator('input[type=file]').setInputFiles({
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('button', { name: 'Replace my progress' }).click();
  await page.goto('/#/bootcamp');
  await expect(page.getByText('Passed · best 90%')).toBeVisible();
  await page.getByRole('link', { name: /Day 2: Puffs of air/ }).click();
  await expect(page.getByRole('heading', { name: 'Puffs of air', level: 1 })).toBeVisible();
  await expect(page.getByText('Words for day 2')).toBeVisible();
});

test('tone trainer: an identify round finishes with a summary', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/#/practice/tones');
  await page.getByRole('radio', { name: 'Tone pairs' }).click();
  await page.getByRole('button', { name: 'Start a round' }).click();
  await clickThroughQuiz(page, 10);
  await expect(page.getByRole('button', { name: 'Another round' })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test('tone trainer: speak mode records from the mic and draws a pitch line', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'fake mic is Chromium-only');
  await page.goto('/#/practice/tones');
  await page.getByRole('radio', { name: /Speak/ }).click();
  await page.getByRole('button', { name: 'Start a round' }).click();
  await page.getByRole('button', { name: /Say it/ }).click();
  await expect(page.getByRole('button', { name: /Stop/ })).toBeVisible();
  // The fake mic beeps continuously, so stop by hand.
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /Stop/ }).click();
  await expect(page.getByRole('button', { name: 'Play mine' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Pitch chart\. Target: tone/ })).toBeVisible();
  await page.getByRole('button', { name: /Sounded right/ }).click();
  await expect(page.getByText('2 / 10')).toBeVisible();
});

test('pinyin chart: choosing a syllable offers its tones', async ({ page }) => {
  await page.goto('/#/practice/chart');
  await page.getByRole('button', { name: 'ma', exact: true }).click();
  await expect(page.getByRole('button', { name: /Play mā/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Play mǎ/ })).toBeEnabled();
  await expectNoA11yViolations(page);
});

test('settings: languages change the sound comparisons', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('checkbox', { name: 'Hindi' }).check();
  await page.goto('/#/bootcamp/1');
  await page.getByRole('button', { name: /Lips: b p m f/ }).click();
  await expect(page.getByText(/Hindi difference between pal and phal/).first()).toBeVisible();
});
