import { expect, test } from '@playwright/test';
import { openExample, show } from './helpers';

test.use({ serviceWorkers: 'allow' });

test('opens without a connection after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright only supports service workers in Chromium');
  await page.goto('./');
  // The page, two scripts, the styles, the engine and the font.
  const stored = async () => (await (await caches.open('droid-bench')).keys()).length;
  await expect.poll(() => page.evaluate(stored)).toBeGreaterThan(5);
  await context.setOffline(true);
  await page.reload();
  await openExample(page, 'Chord follower');
  await show(page, 'simulate');
  await expect(page.getByLabel('O1 value')).toContainText('V');
});
