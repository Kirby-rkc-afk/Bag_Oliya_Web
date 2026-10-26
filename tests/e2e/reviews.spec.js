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

test('a delivered buyer publishes and edits one review while guests see the saved rating', async ({ page, browser }) => {
  test.setTimeout(180000);
  await signIn(page, 'maria@example.com', /account\.php$/);
  await page.goto('/product.php?id=6');
  const reviews = page.locator('#product-reviews');
  await expect(reviews).toBeVisible();
  await expect(page.locator('#product-review-summary')).toHaveText('No ratings yet');
  const form = page.locator('#product-review-form');
  await form.locator('[name="rating"]').selectOption('5');
  await form.locator('[name="comment"]').fill('Nice');
  await form.getByRole('button', { name: 'Publish review', exact: true }).click();
  await expect(form.locator('[name="comment"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('[name="rating"]')).toHaveValue('5');
  await expect(form.locator('[name="comment"]')).toHaveValue('Nice');
  await form.locator('[name="comment"]').fill('A lovely everyday bag with careful stitching and plenty of space.');
  await form.getByRole('button', { name: 'Publish review', exact: true }).click();
  await expect(page.locator('#review-feedback')).toContainText('Your review is saved');
  await expect(page.locator('#product-review-summary')).toHaveText('5.0out of 5 · 1 review');
  await expect(page.locator('#product-review-list .product-review')).toHaveCount(1);
  await expect(page.locator('#product-review-list')).toContainText('Verified purchase');
  await page.reload();
  await expect(page.locator('#review-comment')).toHaveValue('A lovely everyday bag with careful stitching and plenty of space.');
  await page.locator('#review-rating').selectOption('4');
  await page.locator('#review-comment').fill('Still a lovely everyday bag. The strap could be a little longer.');
  await page.getByRole('button', { name: 'Save review changes', exact: true }).click();
  await expect(page.locator('#product-review-summary')).toHaveText('4.0out of 5 · 1 review');
  await expect(page.locator('#product-review-list .product-review')).toHaveCount(1);

  mkdirSync('artifacts/screenshots', { recursive: true });
  // Keep the entire section inside Edge's capture viewport. Capturing a tall
  // element across its viewport edge can leave a blank strip in the PNG.
  await page.setViewportSize({ width: 1280, height: 1200 });
  await reviews.evaluate(element => element.scrollIntoView({ behavior: 'instant', block: 'start' }));
  await expect(page.getByRole('button', { name: 'Save review changes', exact: true })).toBeInViewport();
  await reviews.screenshot({ path: 'artifacts/screenshots/reviews-desktop.png' });
  const guestContext = await browser.newContext({ viewport: { width: 375, height: 667 } });
  try {
    const guest = await guestContext.newPage();
    await guest.goto(page.url());
    await expect(guest.locator('#product-review-summary')).toHaveText('4.0out of 5 · 1 review');
    await expect(guest.locator('#product-review-list')).toContainText('The strap could be a little longer.');
    await expect(guest.locator('#product-review-form')).toHaveCount(0);
    await expect(guest.getByRole('link', { name: 'Sign in to review', exact: true })).toBeVisible();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await guest.locator('#product-reviews').screenshot({ path: 'artifacts/screenshots/reviews-mobile.png' });
  } finally { await guestContext.close(); }
});

test('reviews require a delivered item and are hidden for an unknown bag', async ({ page }) => {
  await signIn(page, 'maria@example.com', /account\.php$/);
  await page.goto('/product.php?id=1');
  await expect(page.locator('#product-reviews')).toBeVisible();
  await expect(page.locator('#product-review-compose')).toContainText('once your order item is marked Delivered');
  await expect(page.locator('#product-review-form')).toHaveCount(0);
  await page.goto('/product.php?id=999999');
  await expect(page.locator('#product-not-found')).toBeVisible();
  await expect(page.locator('#product-reviews')).toBeHidden();
});
