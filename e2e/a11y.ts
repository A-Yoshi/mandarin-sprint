import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * Waits for finite (entrance) animations so contrast is measured at full
 * opacity. Repeats, since a late re-render can start a new fade-in.
 */
export async function settleAnimations(page: Page) {
  await page.evaluate(`(async () => {
    const running = () => document.getAnimations()
      .filter((a) => a.playState === 'running' && a.effect && a.effect.getTiming().iterations !== Infinity);
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 120));
      const list = running();
      if (!list.length) return;
      await Promise.all(list.map((a) => a.finished.catch(() => undefined)));
    }
  })()`);
}

export async function expectNoA11yViolations(page: Page) {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
}
