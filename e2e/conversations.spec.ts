import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

const DAY = 86_400_000;

async function importLearned(page: Page, count: number) {
  await page.goto('/#/settings');
  const words = (await (await page.request.get('/data/words.json')).json()) as {
    id: string;
    learnOrder: number;
  }[];
  const start = Date.now() - 12 * DAY;
  const events = words
    .filter((w) => w.learnOrder < count)
    .map((w, i) => ({ id: `l${i}`, at: start + i, type: 'learned', wordId: w.id }));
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

test('conversations: listen hidden, answer three questions, then read along', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await importLearned(page, 200);
  await page.goto('/#/practice');
  await page.getByRole('link', { name: /^Conversations/ }).click();
  await expect(page.getByRole('heading', { name: 'Conversations', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Sound natural (locked)')).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole('link', { name: /Introduce yourself/ }).click();
  await expect(page.getByRole('list', { name: 'Conversation, text hidden' })).toBeVisible();
  // No Chinese on screen while listening.
  await expect(page.getByText('你好')).toHaveCount(0);
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'Next: what did you catch?' }).click();

  for (let i = 1; i <= 3; i++) {
    await expect(page.getByText(`Question ${i} of 3`)).toBeVisible();
    await page.getByRole('group', { name: 'Meanings' }).getByRole('button').first().click();
    if (i === 1) await expectNoA11yViolations(page);
    await page.getByRole('button', { name: /^(Next|See the whole conversation)/ }).click();
  }
  await expect(page.getByText('Conversation done')).toBeVisible();
  await page.getByRole('button', { name: 'Characters' }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByText('Nice to meet you!').first()).toBeVisible();
  await expectNoA11yViolations(page);

  // Saved as one activity, and the list shows it as done.
  await page.goto('/#/practice/conversations');
  await expect(page.getByRole('link', { name: /Introduce yourself/ })).toContainText('Done');
  expect(errors).toEqual([]);
});
