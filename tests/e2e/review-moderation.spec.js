import { test, expect } from 'playwright/test';
import { signIn } from './session.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

test.beforeEach(async ({ request }) => {
  const health = await request.get('/api/index.php?action=health');
  expect((await health.json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe' });
});

test('admin hides and restores a customer review with retained reasons on mobile', async ({ page, browser }) => {
  test.setTimeout(180000);
  await signIn(page, 'maria@example.com', /account\.php$/);
  const state = await page.request.get('/api/index.php?action=state').then(response => response.json());
  const publish = await page.request.post('/api/index.php?action=review', { headers: { 'X-CSRF-Token': state.csrf }, data: { productId: 6, rating: 5, comment: 'A lovely everyday bag with careful stitching.' } });
  expect(publish.ok()).toBe(true);
  const adminContext = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const guestContext = await browser.newContext();
  try {
    const admin = await adminContext.newPage();
    await signIn(admin, 'admin@example.com', /admin\.php$/);
    await admin.goto('/admin.php?view=reviews');
    const card = admin.locator('.admin-review-card');
    await expect(card).toHaveCount(1);
    await card.getByRole('button', { name: 'Hide review', exact: true }).click();
    const dialog = admin.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Hide review', exact: true }).click();
    await expect(dialog.locator('[name="reason"]')).toHaveAttribute('aria-invalid', 'true');
    await dialog.locator('[name="reason"]').fill('This review includes promotional content.');
    await dialog.getByRole('button', { name: 'Hide review', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(card.locator('.status-pill')).toHaveText('Hidden');
    await expect(card).toContainText('This review includes promotional content.');
    await admin.reload();
    await expect(card.locator('.status-pill')).toHaveText('Hidden');
    await card.getByText('Moderation history (1)', { exact: true }).click();
    await expect(card.locator('.admin-review-history')).toContainText('A lovely everyday bag with careful stitching.');
    expect(await admin.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    mkdirSync('artifacts/screenshots', { recursive: true });
    await admin.screenshot({ path: 'artifacts/screenshots/review-moderation-mobile.png', fullPage: true });

    const guest = await guestContext.newPage();
    await guest.goto(page.url().replace(/account\.php.*$/, 'product.php?id=6'));
    await expect(guest.locator('#product-review-summary')).toHaveText('No ratings yet');
    await expect(guest.locator('#product-review-list .product-review')).toHaveCount(0);
    await page.goto('/product.php?id=6');
    await expect(page.locator('#product-review-compose')).toContainText('This review includes promotional content.');
    await expect(page.locator('#review-comment')).toHaveValue('A lovely everyday bag with careful stitching.');
    await page.locator('#review-comment').fill('The stitching is lovely and the bag holds my everyday essentials.');
    await page.getByRole('button', { name: 'Save review changes', exact: true }).click();
    await expect(page.locator('#review-feedback')).toContainText('Your review is saved');
    await guest.reload();
    await expect(guest.locator('#product-review-summary')).toHaveText('No ratings yet');

    await admin.reload();
    await card.getByRole('button', { name: 'Restore review', exact: true }).click();
    await admin.getByRole('dialog').locator('[name="reason"]').fill('The customer revised this review to follow our guidelines.');
    await admin.getByRole('dialog').getByRole('button', { name: 'Restore review', exact: true }).click();
    await expect(card.locator('.status-pill')).toHaveText('Visible');
    await expect(card.getByText('Moderation history (2)', { exact: true })).toBeVisible();
    await guest.reload();
    await expect(guest.locator('#product-review-summary')).toHaveText('5.0out of 5 · 1 review');
    await expect(guest.locator('#product-review-list')).toContainText('The stitching is lovely and the bag holds my everyday essentials.');
  } finally { await adminContext.close(); await guestContext.close(); }
});
