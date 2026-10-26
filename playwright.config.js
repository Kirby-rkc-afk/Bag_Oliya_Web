import { defineConfig } from 'playwright/test';

const port = Number(process.env.BAGOLIYA_E2E_PORT || 4183);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Use a valid browser test port between 1024 and 65535.');

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 120000,
  expect: { timeout: 20000 },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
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
