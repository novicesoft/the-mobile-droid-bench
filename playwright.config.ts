import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/the-mobile-droid-bench/';
// The app is made for Safari first. WebKit is not available on every development machine.
const touchBrowser = process.env.CI ? 'webkit' : 'chromium';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: url, trace: 'retain-on-failure', serviceWorkers: 'block' },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: true,
  },
  projects: [
    { name: 'phone', use: { ...devices['iPhone 15'], browserName: touchBrowser } },
    { name: 'tablet', use: { ...devices['iPad Pro 11 landscape'], browserName: touchBrowser } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1512, height: 900 } },
    },
  ],
});
