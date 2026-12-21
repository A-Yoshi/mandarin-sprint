import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('works offline once it has been opened', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  // Wait for the service worker to finish installing (it precaches the app
  // and the course data), then reload so it controls the page.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
  await page.reload();
  await expect.poll(() => page.evaluate('!!navigator.serviceWorker.controller')).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Progress' })).toBeVisible();
  await expect(page.getByText(/Couldn’t load the course data/)).toHaveCount(0);

  // Lazy pages and their data load from the cache too.
  for (const [hash, heading] of [
    ['#/journey', 'Journey'],
    ['#/stats', 'Stats'],
    ['#/missions', 'Missions'],
    ['#/settings', 'Settings'],
  ] as const) {
    await page.goto(`/${hash}`);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await expect(page.getByRole('alert')).toHaveCount(0);

  // A session starts offline.
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Start today' }).click();
  await expect(page.getByText('New word 1 of')).toBeVisible();

  await context.setOffline(false);
  expect(errors).toEqual([]);
});
