import { signIn } from './session.mjs';
import { measureCommit } from './measure-request.mjs';
import { test, expect } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

test.beforeEach(async ({ request }) => {
  const health = await request.get('/api/index.php?action=health');
  expect((await health.json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], {
    env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' },
    stdio: 'pipe',
  });
});


async function stateFor(request) {
  const response = await request.get('/api/index.php?action=state');
  expect(response.ok()).toBe(true);
  return (await response.json()).state;
}

async function capture(page, name) {
  mkdirSync('artifacts/screenshots', { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({ path: `artifacts/screenshots/${name}.png`, fullPage: true });
}

test('Customer edits Pending delivery, cancels once, and reports a Cancelled item with validation', async ({ page }, testInfo) => {
  test.setTimeout(180000);
  await signIn(page, 'maria@example.com', /account\.php$/);
  await page.locator('#customer-nav').getByRole('link', { name: 'My orders', exact: true }).click();
  const row = page.locator('#customer-orders-body tr').filter({ hasText: 'BO-2026-1001' });
  await expect(row.locator('[data-status="Pending"]')).toBeVisible();
  await row.getByRole('link', { name: 'View', exact: true }).click();
  await expect(page.locator('#order-detail-title')).toHaveText('Order BO-2026-1001');
  await page.getByRole('button', { name: 'Edit delivery details', exact: true }).click();
  const shipping = page.locator('#shipping-edit-form');
  await shipping.locator('[name="name"]').fill('Maria Santos Test Delivery');
  await shipping.locator('[name="phone"]').fill('09173334444');
  await shipping.locator('[name="address"]').fill('45 Test Delivery Street, Barangay Dos, Quezon City, Metro Manila 1100');
  await measureCommit(page, testInfo, 'Customer updates Pending delivery details', () => shipping.getByRole('button', { name: 'Save delivery details', exact: true }).click());
  await expect(shipping).toBeHidden({ timeout: 45_000 });
  await expect(page.locator('.customer-order-delivery')).toContainText('Maria Santos Test Delivery');
  await expect(page.locator('.customer-order-delivery')).toContainText('45 Test Delivery Street, Barangay Dos, Quezon City, Metro Manila 1100');
  const edited = await stateFor(page.request);
  expect(edited.orders.find((order) => order.id === 'BO-2026-1001')).toMatchObject({
    status: 'Pending',
    customer: { name: 'Maria Santos Test Delivery', phone: '09173334444', address: '45 Test Delivery Street, Barangay Dos, Quezon City, Metro Manila 1100' },
  });

  page.once('dialog', (dialog) => dialog.accept());
  await measureCommit(page, testInfo, 'Customer cancels a Pending order', () => row.getByRole('button', { name: 'Cancel order', exact: true }).click());
  await expect(row.locator('[data-status="Cancelled"]')).toBeVisible();
  await expect(row.getByRole('button', { name: 'Cancel order', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit delivery details', exact: true })).toHaveCount(0);
  await expect(page.locator('#order-detail .customer-order-items [data-status="Cancelled"]')).toHaveCount(2);
  const cancelled = await stateFor(page.request);
  expect(cancelled.products.find((product) => product.id === 1).stock).toBe(14);
  expect(cancelled.products.find((product) => product.id === 2).stock).toBe(9);
  expect(cancelled.orders.find((order) => order.id === 'BO-2026-1001')).toMatchObject({
    status: 'Cancelled', total: 4250,
    items: [
      { id: 'BO-2026-1001-item-1', quantity: 2, unitPrice: 1200, status: 'Cancelled', stockRestored: true },
      { id: 'BO-2026-1001-item-2', quantity: 1, unitPrice: 1850, status: 'Cancelled', stockRestored: true },
    ],
  });

  await page.getByRole('button', { name: 'Report an item', exact: true }).click();
  const report = page.locator('#customer-issue-form');
  await report.locator('[name="itemId"]').selectOption('BO-2026-1001-item-1');
  await report.locator('[name="type"]').selectOption('Other');
  await report.locator('[name="description"]').fill('Need help');
  await report.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(report.locator('[name="description"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(report.locator('[name="description"]')).toHaveValue('Need help');
  await expect(report.locator('[name="type"]')).toHaveValue('Other');
  await expect(report.locator('[name="itemId"]')).toHaveValue('BO-2026-1001-item-1');
  await report.locator('[name="description"]').fill('Please confirm that the cancelled tote no longer needs delivery.');
  await measureCommit(page, testInfo, 'Customer reports a Cancelled order item', () => report.getByRole('button', { name: 'Submit issue', exact: true }).click());
  await expect(page.locator('.customer-issue-card')).toHaveCount(1);
  await expect(page.locator('.customer-issue-description')).toHaveText('Please confirm that the cancelled tote no longer needs delivery.');
  await expect(page.locator('.customer-issue-card [data-status="Open"]')).toBeVisible();

  await page.getByRole('button', { name: 'Report an item', exact: true }).click();
  await report.locator('[name="itemId"]').selectOption('BO-2026-1001-item-1');
  await report.locator('[name="type"]').selectOption('Other');
  await report.locator('[name="description"]').fill('I am following up about the same cancelled tote delivery.');
  await report.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(page.locator('#issue-feedback')).toHaveText('An open issue already exists for this item. Follow its updates below.');
  await expect(page.locator('.customer-issue-card')).toHaveCount(1);
  const reported = await stateFor(page.request);
  expect(reported.issues.filter((issue) => issue.orderId === 'BO-2026-1001')).toHaveLength(1);
  expect(reported.issues.find((issue) => issue.orderId === 'BO-2026-1001')).toMatchObject({
    itemId: 'BO-2026-1001-item-1', customerId: 1, sellerId: 'seller-1', reporterRole: 'Customer', reportedBy: 1,
    type: 'Other', typeCode: 'other', status: 'Open', description: 'Please confirm that the cancelled tote no longer needs delivery.',
  });
  expect(reported.products.find((product) => product.id === 1).stock).toBe(14);
  expect(reported.products.find((product) => product.id === 2).stock).toBe(9);
  await page.reload();
  await expect(page.locator('.customer-issue-description')).toHaveText('Please confirm that the cancelled tote no longer needs delivery.');
  await expect(page.locator('.customer-order-delivery')).toContainText('Maria Santos Test Delivery');
  await capture(page, 'customer-order-cancelled-desktop');
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture(page, 'customer-order-cancelled-mobile');
});

test('Admin features and moderates visibility while preserving seller content and the guest catalog', async ({ page, playwright, baseURL }) => {
  test.setTimeout(180000);
  const guest = await playwright.request.newContext({ baseURL });
  try {
    const initialGuest = await stateFor(guest);
    expect(initialGuest.session).toBeNull();
    expect(initialGuest.products).toHaveLength(8);
    expect(initialGuest.orders).toEqual([]);
    expect(initialGuest.users).toEqual([]);
    expect(initialGuest.applications).toEqual([]);
    await signIn(page, 'admin@example.com', /admin\.php$/);
    await page.getByRole('link', { name: 'Product moderation', exact: true }).click();
    const product = page.locator('#workspace-content tbody tr').filter({ hasText: 'Isla Abaca Tote' });
    await expect(product.locator('[data-status="Visible"]')).toBeVisible();
    await product.getByRole('button', { name: 'Feature', exact: true }).click();
    await expect(product.locator('[data-status="Featured"]')).toBeVisible();
    const featured = await stateFor(guest);
    expect(featured.products.find((item) => item.id === 1)).toMatchObject({ featured: true, price: 1200, stock: 12 });

    await product.getByRole('button', { name: 'Hide', exact: true }).click();
    const hideProduct = page.getByRole('dialog', { name: 'Hide product', exact: true });
    await hideProduct.locator('[name="reason"]').fill('Review the listing visibility for the local demonstration.');
    page.once('dialog', (dialog) => dialog.accept());
    await hideProduct.getByRole('button', { name: 'Hide product', exact: true }).click();
    await expect(hideProduct).not.toBeVisible();
    await expect(product.locator('[data-status="Hidden by Admin"]')).toBeVisible();
    const hiddenProduct = await stateFor(guest);
    expect(hiddenProduct.products).toHaveLength(7);
    expect(hiddenProduct.products.find((item) => item.id === 1)).toBeUndefined();
    expect(hiddenProduct.products.find((item) => item.id === 7)).toMatchObject({ name: 'Alon Abaca Bucket Bag', price: 1650, stock: 7 });
    await capture(page, 'admin-product-moderation-desktop');

    await product.getByRole('button', { name: 'Show', exact: true }).click();
    const showProduct = page.getByRole('dialog', { name: 'Show product', exact: true });
    await showProduct.locator('[name="reason"]').fill('Listing visibility review is complete.');
    page.once('dialog', (dialog) => dialog.accept());
    await showProduct.getByRole('button', { name: 'Show product', exact: true }).click();
    await expect(showProduct).not.toBeVisible();
    await expect(product.locator('[data-status="Visible"]')).toBeVisible();
    const restoredProduct = await stateFor(guest);
    expect(restoredProduct.products).toHaveLength(8);
    expect(restoredProduct.products.find((item) => item.id === 1)).toMatchObject({ featured: true, price: 1200, stock: 12 });

    await page.getByRole('link', { name: 'Shop moderation', exact: true }).click();
    const shop = page.locator('#workspace-content tbody tr').filter({ hasText: 'Bicol Loom Collective' });
    await shop.getByRole('button', { name: 'Hide shop', exact: true }).click();
    const hideShop = page.getByRole('dialog', { name: 'Hide shop', exact: true });
    await hideShop.locator('[name="reason"]').fill('Temporarily review the public shop visibility.');
    page.once('dialog', (dialog) => dialog.accept());
    await hideShop.getByRole('button', { name: 'Hide shop', exact: true }).click();
    await expect(hideShop).not.toBeVisible();
    await expect(shop.locator('[data-status="Hidden by Admin"]')).toBeVisible();
    const hiddenShop = await stateFor(guest);
    expect(hiddenShop.products).toHaveLength(6);
    expect(hiddenShop.products.find((item) => item.id === 1)).toBeUndefined();
    expect(hiddenShop.products.find((item) => item.id === 7)).toBeUndefined();
    expect(hiddenShop.products.find((item) => item.id === 2)).toMatchObject({ name: 'Sinta Rattan Crossbody', price: 1850, stock: 8 });
    expect(hiddenShop.creators.find((creator) => creator.id === 1)).toMatchObject({ hidden: true, shopName: 'Bicol Loom Collective' });
    await capture(page, 'admin-shop-moderation-desktop');

    await shop.getByRole('button', { name: 'Show shop', exact: true }).click();
    const showShop = page.getByRole('dialog', { name: 'Show shop', exact: true });
    await showShop.locator('[name="reason"]').fill('Shop visibility review is complete.');
    page.once('dialog', (dialog) => dialog.accept());
    await showShop.getByRole('button', { name: 'Show shop', exact: true }).click();
    await expect(showShop).not.toBeVisible();
    await expect(shop.locator('[data-status="Visible"]')).toBeVisible();
    const restoredShop = await stateFor(guest);
    expect(restoredShop.products).toHaveLength(8);
    expect(restoredShop.creators.find((creator) => creator.id === 1)).toMatchObject({ hidden: false, active: true });
    expect(restoredShop.session).toBeNull();
    expect(restoredShop.orders).toEqual([]);
    expect(restoredShop.issues).toEqual([]);

    const saved = await stateFor(page.request);
    expect(saved.products.find((item) => item.id === 1)).toMatchObject({
      name: 'Isla Abaca Tote', price: 1200, stock: 12, featured: true, hidden: false, active: true,
      description: 'A light, easygoing tote with a generous shape and beautifully textured abaca weave. Made for market mornings and everything after.',
      story: 'Lina works with locally sourced abaca in Albay. Each tote celebrates the small variations that make handwoven pieces feel personal.',
    });
    expect(saved.creators.find((creator) => creator.id === 1)).toMatchObject({
      shopName: 'Bicol Loom Collective', tagline: 'Natural fibers. Everyday stories.', location: 'Albay, Bicol', hidden: false, active: true,
      story: 'Bicol Loom Collective is an illustrative maker profile celebrating the textures and traditions that inspire Filipino bag design. We pair familiar materials with practical shapes, making room for the small details that give every piece its own character.',
    });
    await page.reload();
    await expect(shop.locator('[data-status="Visible"]')).toBeVisible();
    await page.setViewportSize({ width: 375, height: 667 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await capture(page, 'admin-shop-moderation-mobile');
  } finally {
    await guest.dispose();
  }
});
