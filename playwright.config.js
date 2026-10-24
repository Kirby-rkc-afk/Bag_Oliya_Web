import { defineConfig } from 'playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 120000,
  expect: { timeout: 20000 },
  use: {
    baseURL: 'http://127.0.0.1:4183',
    browserName: 'chromium',
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    actionTimeout: 45000,
    navigationTimeout: 45000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  globalSetup: './scripts/e2e-global-setup.mjs',
});
