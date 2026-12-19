import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const T = Date.parse('2026-12-20T10:00:00Z');
const file = {
  app: 'mandarin-sprint',
  format: 1,
  eventSchema: 1,
  exportedAt: T + 10_000,
  events: [
    { id: 'a1', at: T, type: 'learned', wordId: 'w0001' },
    { id: 'a2', at: T + 1000, type: 'review', cardId: 'recognition:w0001', rating: 3 },
    { id: 'a3', at: T + 2000, type: 'learned', wordId: 'w0002' },
  ],
  settings: { theme: 'dark' },
};

test('import previews, replaces progress, survives reload, exports and keeps a backup', async ({
  page,
}) => {
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText('0');

  await page.locator('input[type=file]').setInputFiles({
    name: 'progress.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  const dialog = page.getByRole('dialog', { name: 'Import progress' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Words learned')).toBeVisible();
  const axe = await new AxeBuilder({ page })
    .include('dialog')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await dialog.getByRole('button', { name: 'Replace my progress' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('event-count')).toHaveText('3');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.reload();
  await expect(page.getByTestId('event-count')).toHaveText('3');
  await expect(page.getByText('Automatic backups (1)')).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export progress' }).click();
  const d = await download;
  expect(d.suggestedFilename()).toMatch(/^mandarin-sprint-progress-\d{4}-\d{2}-\d{2}\.json$/);
  const exported = JSON.parse(await readFile((await d.path())!, 'utf8'));
  expect(exported.events).toEqual(file.events);
  expect(exported.settings.theme).toBe('dark');
});

test('an invalid file is rejected without touching progress', async ({ page }) => {
  await page.goto('/#/settings');
  await page.locator('input[type=file]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"nope":true}'),
  });
  await expect(
    page.getByRole('alert').filter({ hasText: 'isn’t a Mandarin Sprint progress export' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByTestId('event-count')).toHaveText('0');
});
