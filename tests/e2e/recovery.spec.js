import { test, expect } from 'playwright/test';
import { signIn } from './session.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync, lstatSync, unlinkSync } from 'node:fs';
import { resolve, sep } from 'node:path';

test.beforeEach(async ({ request }) => {
  const health = await request.get('/api/index.php?action=health'); expect((await health.json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe', windowsHide: true });
  const directory = resolve('storage/recovery-limits-testing');
  if (existsSync(directory)) {
    const actual = realpathSync(directory); const workspace = realpathSync('.');
    if (!actual.toLowerCase().startsWith((workspace + sep).toLowerCase())) throw new Error('Recovery fixture directory leaves the test workspace.');
    for (const name of readdirSync(actual)) {
      const file = resolve(actual, name);
      if (/^[a-f0-9]{64}\.json$/.test(name) && lstatSync(file).isFile()) unlinkSync(file);
    }
  }
});

test('an administrator verifies recovery, issues a link, and the customer sets a new password', async ({ page, browser }) => {
  test.setTimeout(240000);
  await page.goto('/forgot-password.php');
  const requestForm = page.locator('#recovery-request-form');
  await expect(requestForm.locator('[type="submit"]')).toBeEnabled();
  await requestForm.getByLabel('Email address').fill('maria@example.com');
  await requestForm.getByRole('button', { name: 'Request account recovery', exact: true }).click();
  await expect(page.locator('#recovery-feedback')).toContainText('Contact the administrator to verify your identity');
  await expect(page.locator('#recovery-feedback')).not.toContainText('email sent');

  const adminContext = await browser.newContext();
  try {
    const admin = await adminContext.newPage();
    await signIn(admin, 'admin@example.com', /admin\.php$/);
    await admin.goto('/admin.php?view=recovery');
    await admin.getByRole('button', { name: 'Generate reset link for maria@example.com', exact: true }).click();
    const link = admin.locator('#issued-recovery-link');
    await expect(link).toBeVisible();
    const address = await link.inputValue();
    expect(address).toMatch(/reset-password\.php#token=[a-f0-9]{64}$/);
    await page.goto(address);
    await expect(page).toHaveURL(/reset-password\.php$/);
    const resetForm = page.locator('#recovery-reset-form');
    await expect(resetForm.locator('[type="submit"]')).toBeEnabled();
    await resetForm.getByLabel('New password', { exact: true }).fill('RecoveredBuyer2026!');
    await resetForm.getByLabel('Confirm new password', { exact: true }).fill('DifferentBuyer2026!');
    await resetForm.getByRole('button', { name: 'Set new password', exact: true }).click();
    await expect(resetForm.locator('[name="confirmPassword"]')).toHaveAttribute('aria-invalid', 'true');
    await expect(resetForm.locator('[name="password"]')).toHaveValue('RecoveredBuyer2026!');
    await resetForm.locator('[name="confirmPassword"]').fill('RecoveredBuyer2026!');
    await resetForm.getByRole('button', { name: 'Show new password', exact: true }).click();
    await expect(resetForm.locator('[name="password"]')).toHaveAttribute('type', 'text');
    await resetForm.getByRole('button', { name: 'Set new password', exact: true }).click();
    await expect(page.locator('#recovery-feedback')).toContainText('Your password has been reset');
    await expect(resetForm).toBeHidden();
    await page.getByRole('link', { name: 'Sign in with your new password', exact: true }).click();
    const login = page.locator('#customer-login-form');
    await expect(login.locator('[type="submit"]')).toBeEnabled();
    await login.getByLabel('Email address').fill('maria@example.com');
    await login.locator('[name="password"]').fill('RecoveredBuyer2026!');
    await login.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL(/account\.php$/);
    await admin.reload();
    await expect(admin.locator('[data-recovery-id]')).toContainText('Completed');
    mkdirSync('artifacts/screenshots', { recursive: true });
    await admin.screenshot({ path: 'artifacts/screenshots/recovery-admin-completed.png', fullPage: true });
    await page.goto(address);
    await page.locator('#recovery-reset-form [name="password"]').fill('AnotherBuyer2026!');
    await page.locator('#recovery-reset-form [name="confirmPassword"]').fill('AnotherBuyer2026!');
    await page.getByRole('button', { name: 'Set new password', exact: true }).click();
    await expect(page.locator('#recovery-feedback')).toContainText('invalid or has expired');
  } finally { await adminContext.close(); }
});

test('mobile recovery gives generic guidance and a missing link cannot submit a password', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/forgot-password.php');
  const form = page.locator('#recovery-request-form');
  await expect(form.locator('[type="submit"]')).toBeEnabled();
  await form.getByLabel('Email address').fill('unknown.recovery@example.com');
  await form.getByRole('button', { name: 'Request account recovery', exact: true }).click();
  await expect(page.locator('#recovery-feedback')).toContainText('If this address belongs to an active account');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  mkdirSync('artifacts/screenshots', { recursive: true });
  await page.screenshot({ path: 'artifacts/screenshots/recovery-mobile.png', fullPage: true });
  await page.goto('/reset-password.php');
  await expect(page.locator('#recovery-feedback')).toContainText('Open the complete reset link');
  await expect(page.getByRole('button', { name: 'Set new password', exact: true })).toBeDisabled();
});
