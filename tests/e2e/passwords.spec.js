import { test, expect } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

test.beforeEach(async ({ request }) => {
  const health = await request.get('/api/index.php?action=health');
  expect((await health.json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe' });
});

test('login shows and hides a password and recovers a replaced session before returning to reviews', async ({ page }) => {
  await page.goto('/login.php?next=product.php%3Fid%3D6%23product-reviews');
  const form = page.locator('#customer-login-form');
  await expect(form.locator('[type="submit"]')).toBeEnabled();
  await form.getByLabel('Email address').fill('maria@example.com');
  const password = form.locator('[name="password"]');
  await password.fill('BagOliya2026!');
  await expect(form.getByRole('button', { name: 'Show password', exact: true }).locator('svg')).toBeVisible();
  await expect(form.getByRole('button', { name: 'Show password', exact: true })).toHaveText('');
  await form.getByRole('button', { name: 'Show password', exact: true }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('BagOliya2026!');
  await form.getByRole('button', { name: 'Hide password', exact: true }).click();
  await expect(password).toHaveAttribute('type', 'password');

  // Replace the browser cookie without updating this open form's in-memory token.
  const state = await page.request.get('/api/index.php?action=state');
  const { csrf } = await state.json();
  const logout = await page.request.post('/api/index.php?action=logout', { headers: { 'X-CSRF-Token': csrf }, data: {} });
  expect(logout.ok()).toBe(true);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/product\.php\?id=6#product-reviews$/);
});

test('a newly registered customer can log out, sign back in, and use independent password controls', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/register.php');
  const form = page.locator('#customer-register-form');
  await expect(form.locator('[type="submit"]')).toBeEnabled();
  await form.getByLabel('Full name').fill('Login Check Buyer');
  await form.getByLabel('Email address').fill('login.check@example.com');
  await form.locator('[name="password"]').fill('BuyerLogin2026!');
  await form.locator('[name="confirmPassword"]').fill('BuyerLogin2026!');
  await form.getByRole('button', { name: 'Show password', exact: true }).click();
  await expect(form.locator('[name="password"]')).toHaveAttribute('type', 'text');
  await expect(form.locator('[name="confirmPassword"]')).toHaveAttribute('type', 'password');
  await form.getByRole('button', { name: 'Show confirm password', exact: true }).click();
  await expect(form.locator('[name="confirmPassword"]')).toHaveAttribute('type', 'text');
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 375);
  mkdirSync('artifacts/screenshots', { recursive: true });
  await page.screenshot({ path: 'artifacts/screenshots/password-register-mobile.png', fullPage: true });
  await form.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(/account\.php$/);
  await page.goto('/settings.php');
  const passwordForm = page.locator('#password-form');
  await expect(passwordForm.getByRole('button', { name: 'Show current password', exact: true })).toBeVisible();
  const state = await page.request.get('/api/index.php?action=state');
  const { csrf } = await state.json();
  expect((await page.request.post('/api/index.php?action=logout', { headers: { 'X-CSRF-Token': csrf }, data: {} })).ok()).toBe(true);
  await page.goto('/login.php');
  const login = page.locator('#customer-login-form');
  await expect(login.locator('[type="submit"]')).toBeEnabled();
  await login.getByLabel('Email address').fill('login.check@example.com');
  await login.locator('[name="password"]').fill('BuyerLogin2026!');
  await login.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/account\.php$/);
});

test('the documented admin account can sign in from a wishlist return link', async ({ page }) => {
  await page.goto('/login.php?next=wishlist.php');
  const form = page.locator('#customer-login-form');
  await expect(form.locator('[type="submit"]')).toBeEnabled();
  await form.getByLabel('Email address').fill('admin@example.com');
  await form.locator('[name="password"]').fill('BagOliya2026!');
  await form.getByRole('button', { name: 'Show password', exact: true }).click();
  await expect(form.locator('[name="password"]')).toHaveValue('BagOliya2026!');
  await expect(form.getByRole('button', { name: 'Hide password', exact: true }).locator('svg')).toBeVisible();
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/wishlist\.php$/);
  await expect(page.locator('#customer-nav').getByRole('link', { name: 'Administration', exact: true })).toBeVisible();
  const response = await page.request.get('/api/index.php?action=state');
  const { state } = await response.json();
  expect(state.session.role).toBe('Administrator');
});
