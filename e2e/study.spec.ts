import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** Steps through one new word (word → sentence → check) and answers the check. */
async function learnOneWord(page: Page) {
  const check = page.getByText('Quick check');
  for (let i = 0; i < 3 && !(await check.isVisible()); i++) {
    await page.getByRole('button', { name: /^(See it in a sentence|Continue)/ }).click();
  }
  await expect(check).toBeVisible();
  await page.getByRole('group', { name: 'Meanings' }).getByRole('button').first().click();
  await expect(page.getByRole('status').filter({ hasText: /Correct|Not quite/ })).toBeVisible();
}

test('daily session: learn a word, review it, undo, and it is all saved', async ({ page }) => {
  const errors = trackErrors(page);
  // Flashcards for the first review (the lesson is tested in exercises.spec).
  await page.goto('/#/settings');
  await page.getByRole('checkbox', { name: /Lesson after new words/ }).uncheck();
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Today’s session' })).toBeVisible();
  await page.getByRole('link', { name: 'Start today' }).click();

  await expect(page.getByRole('heading', { name: /New words: \d+/ })).toBeVisible();
  await expect(page.getByText('New word 1 of')).toBeVisible();
  await expectNoA11yViolations(page);
  await learnOneWord(page);
  await expectNoA11yViolations(page);

  // Skip the rest of the new words; the first review of the learned word comes next.
  await page.getByRole('button', { name: 'Skip this part' }).click();
  await expect(page.getByRole('heading', { name: /First review/ })).toBeVisible();
  await page.getByRole('button', { name: /Show answer/ }).click();
  const good = page.getByRole('button', { name: /^Good, next in/ });
  await expect(good).toBeVisible();
  await expectNoA11yViolations(page);
  await good.click();
  await expect(page.getByRole('button', { name: /Show answer/ })).toBeVisible();

  // Undo brings the card back.
  await page.keyboard.press('z');
  await expect(page.getByText('Undid the last rating.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Show answer/ })).toBeVisible();

  await page.goto('/#/');
  await page.reload();
  const words = page.getByRole('group', { name: 'Progress' }).or(page.getByLabel('Progress'));
  await expect(words.getByText(/^1\s*· 0 remembered/)).toBeVisible();
  await expect(page.getByText(/New words left/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('just reviews with nothing due says so', async ({ page }) => {
  await page.goto('/#/session?mode=reviews');
  await expect(page.getByText('Nothing due in this mode right now.')).toBeVisible();
  await expectNoA11yViolations(page);
});
