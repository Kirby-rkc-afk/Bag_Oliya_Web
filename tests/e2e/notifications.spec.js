import { test, expect } from 'playwright/test';
import { signIn } from './session.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

test.beforeEach(async ({ request }) => {
  const health = await request.get('/api/index.php?action=health');
  expect((await health.json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe', windowsHide: true });
});

test('a buyer reads a real delivery update on mobile and its read state survives reload', async ({ page, browser }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signIn(page, 'maria@example.com', /account\.php$/);
  const seller = await browser.newContext();
  try {
    const initial = await seller.request.get(new URL('/api/index.php?action=state', page.url()).href);
    const { csrf } = await initial.json();
    const signed = await seller.request.post(new URL('/api/index.php?action=login', page.url()).href, { headers: { 'X-CSRF-Token': csrf }, data: { email: 'lina@example.com', password: 'BagOliya2026!' } });
    expect(signed.ok()).toBe(true);
    const signedState = await signed.json();
    const state = structuredClone(signedState.state);
    state.orders.find(order => order.id === 'BO-2026-1001').items.find(item => item.productId === 1).status = 'Packed';
    const packed = await seller.request.post(new URL('/api/index.php?action=commit', page.url()).href, { headers: { 'X-CSRF-Token': signedState.csrf }, data: { command: 'ORDER_ITEM_PACKED', revision: state.revision, state } });
    expect(packed.ok()).toBe(true);
  } finally { await seller.close(); }
  await page.goto('/notifications.php');
  await expect(page.getByRole('heading', { name: 'Delivery updates.', exact: true })).toBeVisible();
  await expect(page.locator('#notifications-unread')).toHaveText('1 unread');
  await expect(page.locator('.notification-card')).toHaveCount(1);
  await expect(page.locator('.notification-card')).toContainText('Your bag is packed');
  await expect(page.locator('.notification-message')).toHaveText('Isla Abaca Tote in order BO-2026-1001 is now Packed.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  mkdirSync('artifacts/screenshots', { recursive: true });
  await page.screenshot({ path: 'artifacts/screenshots/notifications-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Mark as read', exact: true }).click();
  await expect(page.locator('#notifications-unread')).toHaveText('All caught up');
  await page.reload();
  await expect(page.locator('#notifications-unread')).toHaveText('All caught up');
  await expect(page.locator('.notification-unread-label')).toHaveCount(0);
  await page.getByRole('link', { name: 'View order', exact: true }).click();
  await expect(page).toHaveURL(/orders\.php\?id=BO-2026-1001$/);
});

test('new notification inbox is empty and private routes require a session', async ({ page }) => {
  await page.goto('/notifications.php');
  await expect(page).toHaveURL(/login\.php\?next=notifications\.php$/);
  await signIn(page, 'carlo@example.com', /account\.php$/);
  await page.goto('/notifications.php');
  await expect(page.locator('.notification-empty')).toContainText('Your updates will arrive here.');
  await expect(page.locator('#notifications-unread')).toHaveText('All caught up');
});
