import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { importPatch, openExample, show } from './helpers';

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'What should your DROID do?' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('plays an example with keyboard and knobs', async ({ page }) => {
  await openExample(page, 'Chord follower');
  await show(page, 'simulate');
  // The key knob starts in the middle at F sharp. Fully left is C.
  await page.getByRole('slider', { name: 'P1.1 KEY' }).press('Home');
  await page.getByRole('slider', { name: 'P1.2 MODE' }).press('Home');
  await page.getByRole('button', { name: 'D0', exact: true }).click();
  await expect(page.getByLabel('O1 value')).toContainText('D0');
  await expect(page.getByLabel('O2 value')).toContainText('F0');
  await expect(page.getByLabel('O3 value')).toContainText('A0');
});

test('a tap on a button reaches the patch', async ({ page }) => {
  await importPatch(page, '# Toggle\n[p10]\n[p10]\n[p2b8]\n[button]\nbutton = B3.1\noutput = G1');
  await show(page, 'simulate');
  await expect(page.getByLabel('G1 value')).toHaveText('off');
  await page.getByRole('button', { name: 'B3.1' }).click();
  await expect(page.getByLabel('G1 value')).toHaveText('on');
});

test('explains problems and recovers after a fix', async ({ page }) => {
  await importPatch(page, '# Broken\n[lfo]\nspeed = 2\nsine = O1');
  await show(page, 'simulate');
  await expect(page.getByRole('heading', { name: 'The patch cannot start' })).toBeVisible();
  await page.getByRole('button', { name: 'Show the problem' }).click();
  await page.getByRole('button', { name: /^Line 3/ }).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('# Fixed\n[lfo]\nhz = 2\nsine = O1');
  await expect(page.getByText('Ready for the module')).toBeVisible();
  await show(page, 'simulate');
  await expect(page.getByLabel('O1 value')).toContainText('V');
});

test('keeps patches after a reload', async ({ page }) => {
  await openExample(page, 'Four attenuverters');
  await page.reload();
  await expect(page.getByRole('button', { name: /^Patches/ })).toContainText('Four attenuverters');
});

test('adds a circuit from the manual', async ({ page }) => {
  await show(page, 'patch');
  await page.getByRole('button', { name: 'Add circuit' }).click();
  await page.getByLabel('Search circuits').fill('envelope');
  await page.getByRole('button', { name: /^contour/ }).click();
  await page.getByRole('button', { name: 'Add to the patch' }).click();
  await expect(page.getByLabel('Patch text')).toContainText('[contour]');
});

test('saves the patch as droid.ini', async ({ page, isMobile }) => {
  await openExample(page, 'Slider sequencer');
  if (isMobile) {
    // The share sheet belongs to the system, so the test only checks what it would receive.
    await page.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = async ({ files }: ShareData) => {
        document.title = `${files![0]!.name}|${await files![0]!.text()}`;
      };
    });
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('button', { name: 'Save droid.ini' }).click();
    await expect(page).toHaveTitle(/^droid\.ini\|# Slider sequencer/);
  } else {
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save droid.ini' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('droid.ini');
    const expected = await readFile('src/examples/slider-sequencer.ini', 'utf8');
    expect(await readFile(await file.path(), 'utf8')).toBe(expected);
  }
});

test('turns a description into a running patch', async ({ page }) => {
  const patch = '# Wave\n[lfo]\n    hz = P1.1 * 4\n    sine = O1';
  const call = (name: string, args: object) => ({
    content: null,
    tool_calls: [
      { id: name, type: 'function', function: { name, arguments: JSON.stringify(args) } },
    ],
  });
  const answers = [
    call('check_patch', { patch }),
    call('deliver_patch', {
      title: 'Slow wave',
      patch,
      summary: 'One wave with a speed knob.',
      controls: [{ register: 'O1', short: 'WAVE', text: 'Sine wave' }],
      limits: [],
      ideas: [],
    }),
    { content: 'Turn the knob.' },
  ];
  const keys = new Set<string | undefined>();
  await page.route('https://api.deepseek.com/chat/completions', async (route) => {
    keys.add(route.request().headers().authorization);
    await route.fulfill({
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      json: { choices: [{ message: { role: 'assistant', ...answers.shift() } }] },
    });
  });

  await page.getByLabel('DeepSeek API key').fill('test-key');
  await page.getByRole('button', { name: 'Connect' }).click();
  await page.getByLabel('Your idea').fill('A slow wave');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('Turn the knob.')).toBeVisible();
  await page.getByRole('button', { name: 'Try it' }).click();
  await expect(page.getByRole('button', { name: /^Patches/ })).toContainText('Slow wave');
  await expect(page.getByLabel('O1 value')).toContainText('V');
  expect(keys).toContain('Bearer test-key');
});

test('opens without a connection after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot switch WebKit offline with a worker');
  await page.waitForFunction(
    async () => (await (await caches.open('droid-bench')).keys()).length > 5,
  );
  await context.setOffline(true);
  await page.reload();
  await openExample(page, 'Chord follower');
  await show(page, 'simulate');
  await expect(page.getByLabel('O1 value')).toContainText('V');
});
