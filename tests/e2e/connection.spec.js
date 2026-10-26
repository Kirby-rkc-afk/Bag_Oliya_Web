import { test, expect } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

test.beforeEach(async ({ request }) => {
  expect((await (await request.get('/api/index.php?action=health')).json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe' });
});

test('fresh server records update the catalog and product without losing current choices', async ({ page, request }) => {
  test.setTimeout(180000);
  // Override only this browser's GET response: the isolated database is unchanged.
  const initial = await request.get('/api/index.php?action=state');
  expect(initial.ok()).toBe(true);
  const fixture = await initial.json();
  let stage = 0;
  await page.route('**/api/index.php?action=state', async (route) => {
    const json = structuredClone(fixture);
    json.state.revision = [1, 2, 3, 4, 5][stage];
    if (stage >= 1) {
      Object.assign(json.state.products.find((product) => product.id === 1), {
        price: 1450, stock: 6, images: ['assets/images/hero-bags.png', 'assets/images/catalog-bags.png'],
      });
    }
    if (stage >= 2) json.state.products.find((product) => product.id === 2).price = 1950;
    if (stage >= 3) json.state.products.find((product) => product.id === 1).stock = 0;
    if (stage >= 4) json.state.products.find((product) => product.id === 1).hidden = true;
    await route.fulfill({ status: 200, json });
  });
  await page.goto('/catalog.php');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
  await page.locator('#material-filter').selectOption('Abaca');
  await page.locator('#sort-filter').selectOption('price-asc');
  const search = page.locator('#catalog-search');
  await search.fill('Isla');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(1);
  await search.evaluate((element) => { window.__liveSearch = element; element.focus(); element.setSelectionRange(2, 2); });
  stage = 1;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#product-grid [data-product-id="1"] .product-price')).toHaveText('₱1,450');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('Isla');
  await expect(page.locator('#material-filter')).toHaveValue('Abaca');
  await expect(page.locator('#sort-filter')).toHaveValue('price-asc');
  expect(await search.evaluate((element) => element === window.__liveSearch && element.selectionStart === 2)).toBe(true);

  await page.goto('/product.php?id=1');
  await expect(page.locator('#product-stock-note')).toHaveText('6 pieces available to add.');
  await page.getByRole('button', { name: 'View photo 2 of 2', exact: true }).click();
  await page.locator('[data-action="product-increase"]').click();
  await page.locator('[data-action="product-increase"]').click();
  await expect(page.locator('#product-quantity')).toHaveText('3');
  await page.evaluate(() => {
    window.__liveProductCopy = document.querySelector('.product-detail-copy');
    window.__liveProductGallery = document.querySelector('.product-gallery');
  });
  stage = 2;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect.poll(() => page.evaluate(async () => (await import('/assets/js/backend.js')).backendState().revision)).toBe(3);
  expect(await page.evaluate(() => document.querySelector('.product-detail-copy') === window.__liveProductCopy)).toBe(true);
  await expect(page.locator('#product-quantity')).toHaveText('3');
  await expect(page.getByRole('button', { name: 'View photo 2 of 2', exact: true })).toHaveAttribute('aria-pressed', 'true');

  stage = 3;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#product-stock-note')).toHaveText('This piece is sold out. Save it to check back later.');
  await expect(page.locator('[data-action="product-add"]')).toBeDisabled();
  await expect(page.locator('[data-action="product-increase"]')).toBeDisabled();
  await expect(page.locator('[data-action="product-decrease"]')).toBeDisabled();
  await expect(page.locator('[data-product-availability]')).toHaveText('0 pieces available');
  expect(await page.evaluate(() => document.querySelector('.product-gallery') === window.__liveProductGallery)).toBe(true);
  await expect(page.getByRole('button', { name: 'View photo 2 of 2', exact: true })).toHaveAttribute('aria-pressed', 'true');

  stage = 4;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#product-not-found')).toBeVisible();
  await expect(page.locator('#product-page-details')).toBeHidden();
  await expect(page.locator('[data-action="product-add"]')).toHaveCount(0);
});

test('a failed initial connection offers a real retry that restores the storefront', async ({ page, request }) => {
  const initial = await request.get('/api/index.php?action=state');
  expect(initial.ok()).toBe(true);
  const fixture = await initial.json();
  let failFirst = true;
  await page.route('**/api/index.php?action=state', async (route) => {
    if (!failFirst) { await route.fulfill({ status: 200, json: structuredClone(fixture) }); return; }
    failFirst = false;
    await route.fulfill({ status: 503, json: { error: 'The demonstration connection paused. Please reconnect.' } });
  });
  await page.goto('/catalog.php');
  const recovery = page.locator('.connection-recovery');
  await expect(recovery).toBeVisible();
  await expect(recovery).toContainText('BAG’Oliya needs a connection');
  await expect(recovery).toContainText('The demonstration connection paused. Please reconnect.');
  await recovery.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
  await expect(recovery).toHaveCount(0);
  await expect(page.locator('#cart-open')).toBeVisible();
});

test('background connection failure preserves filters and recovers through an explicit retry', async ({ page, request }) => {
  const response = await request.get('/api/index.php?action=state');
  const fixture = await response.json();
  let offline = false;
  await page.route('**/api/index.php?action=state', async route => {
    await route.fulfill(offline
      ? { status: 503, json: { error: 'Connection interrupted. Please try again.' } }
      : { status: 200, json: structuredClone(fixture) });
  });
  await page.goto('/catalog.php');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
  await page.locator('#catalog-search').fill('Isla');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(1);
  offline = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  const notice = page.locator('#connection-warning');
  await expect(notice).toContainText('Updates paused. Connection interrupted.');
  await expect(notice).toHaveAttribute('role', 'status');
  await expect(page.locator('#catalog-search')).toHaveValue('Isla');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(1);
  await notice.getByRole('button', { name: 'Retry connection' }).click();
  await expect(notice).toBeVisible();
  await expect(notice.getByRole('button', { name: 'Retry connection' })).toBeEnabled();
  offline = false;
  await notice.getByRole('button', { name: 'Retry connection' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.locator('#catalog-search')).toHaveValue('Isla');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(1);
});
