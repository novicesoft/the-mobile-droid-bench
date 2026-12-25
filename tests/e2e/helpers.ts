import type { Page } from '@playwright/test';

/** Opens a view. Larger screens already show it, so there may be no tab for it. */
export async function show(page: Page, view: 'describe' | 'patch' | 'simulate') {
  const tab = page.locator(`[data-tab="${view}"]`);
  if (await tab.isVisible()) await tab.click();
}

export async function importPatch(page: Page, text: string) {
  await page.getByRole('button', { name: /^Patches/ }).click();
  await page
    .getByLabel('Import a file')
    .setInputFiles({ name: 'droid.ini', mimeType: 'text/plain', buffer: Buffer.from(text) });
}

export async function openExample(page: Page, name: string) {
  await page.getByRole('button', { name: /^Patches/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
}
