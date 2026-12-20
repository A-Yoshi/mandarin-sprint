import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

async function importLearnedWords(page: Page, count: number) {
  await page.goto('/#/settings');
  const at = Date.now() - 2 * 86_400_000;
  const file = {
    app: 'mandarin-sprint',
    format: 1,
    eventSchema: 1,
    exportedAt: Date.now(),
    events: Array.from({ length: count }, (_, i) => ({
      id: `l${i}`,
      at: at + i,
      type: 'learned',
      wordId: `w${String(i).padStart(4, '0')}`,
    })),
  };
  await page.locator('input[type=file]').setInputFiles({
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('button', { name: 'Replace my progress' }).click();
  await expect(page.getByTestId('event-count')).toHaveText(String(count));
}

test('characters: empty until words are learned', async ({ page }) => {
  await page.goto('/#/practice/characters');
  await expect(page.getByText('No characters yet.')).toBeVisible();
});

test('characters: list, parts and stroke practice', async ({ page }) => {
  const errors = trackErrors(page);
  await importLearnedWords(page, 20);
  await page.goto('/#/practice/characters');
  await expect(page.getByRole('heading', { name: /Characters \(\d+\)/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Building blocks/ })).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole('link', { name: /^好/ }).first().click();
  const parts = page.getByRole('list', { name: 'Parts' });
  await expect(parts).toContainText('女');
  await expect(parts).toContainText('子');
  await expect(page.getByText('A woman 女 with a son 子')).toBeVisible();
  // Stroke data loads and draws an SVG.
  await expect(page.getByRole('img', { name: 'Stroke order for 好' }).locator('svg')).toBeVisible();
  await page.getByRole('button', { name: 'Practise writing' }).click();
  await expect(page.getByText('Draw the first stroke.')).toBeVisible();
  await expectNoA11yViolations(page);

  // A part links to the characters that use it.
  await page.goto(`/#/practice/characters/${encodeURIComponent('女')}`);
  await expect(page.getByRole('heading', { name: 'Also a part of' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('characters: a sound-meaning character names its meaning and sound parts', async ({
  page,
}) => {
  await page.goto(`/#/practice/characters/${encodeURIComponent('吗')}`);
  await expect(page.getByText(/口 \(mouth\) hints at the meaning; 马 \(mǎ\)/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Parts' })).toContainText('sound');
});
