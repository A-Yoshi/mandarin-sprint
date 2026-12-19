import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

test('Today page loads, is accessible, and has no console errors', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Start today' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test('deep links work through the hash router', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
});

test('theme setting switches to night (dark) and persists across reloads', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'Night' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expectNoA11yViolations(page);
});

test('keyboard: M toggles mute, ? opens the shortcut sheet', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Start today' })).toBeVisible();
  await page.keyboard.press('m');
  await expect(page.getByRole('button', { name: /Turn sound on/ })).toBeVisible();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('component lab is accessible and feedback works', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/#/lab');
  await page.getByRole('button', { name: 'Answer correctly' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Correct' })).toBeVisible();
  await page.getByRole('button', { name: 'Answer wrong' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Not quite' })).toBeVisible();
  await page.getByRole('button', { name: 'Reveal answer' }).click();
  await expect(page.getByText('question, problem')).toBeVisible();
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});
