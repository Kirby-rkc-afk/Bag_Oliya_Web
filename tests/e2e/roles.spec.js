import { signIn } from './session.mjs';
import { measureCommit } from './measure-request.mjs';
import { test, expect } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

// The role walkthroughs share the same guarded, deterministic test database as
// storefront.spec.js. One worker prevents scenarios from resetting each other.
test.beforeEach(async ({ request }) => {
  const health = await request.get('/api/index.php?action=health');
  expect((await health.json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], {
    env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' },
    stdio: 'pipe',
  });
});


async function stateFor(page) {
  const response = await page.request.get('/api/index.php?action=state');
  expect(response.ok()).toBe(true);
  return (await response.json()).state;
}

async function capture(page, name) {
  mkdirSync('artifacts/screenshots', { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({ path: `artifacts/screenshots/${name}.png`, fullPage: true });
}

test('Seller edits an owned piece and packs its order line without changing historical prices', async ({ page }, testInfo) => {
  test.setTimeout(180000);
  await signIn(page, 'lina@example.com', /seller\.php$/);
  await page.getByRole('link', { name: 'My products', exact: true }).click();
  await expect(page.locator('#seller-products-table tbody tr')).toHaveCount(2);
  await expect(page.locator('#seller-products-table')).not.toContainText('Sinta Rattan Crossbody');
  await page.getByRole('link', { name: 'Edit Isla Abaca Tote', exact: true }).click();
  const form = page.locator('#seller-product-form');
  await expect(form.locator('[name="price"]')).toHaveValue('1200');
  await expect(form.locator('[name="stock"]')).toHaveValue('12');
  await form.locator('[name="name"]').fill('Isla Abaca Tote Browser Edition');
  await form.locator('[name="price"]').fill('0');
  await form.locator('[name="stock"]').fill('14');
  await form.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(form.locator('[name="price"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('[name="name"]')).toHaveValue('Isla Abaca Tote Browser Edition');
  await expect(form.locator('[name="stock"]')).toHaveValue('14');
  await form.locator('[name="price"]').fill('1300');
  await measureCommit(page, testInfo, 'Seller saves product changes', () => form.getByRole('button', { name: 'Save changes', exact: true }).click());
  await expect(page).toHaveURL(/seller\.php\?view=products&notice=saved$/, { timeout: 45_000 });
  await expect(page.locator('#seller-products-table')).toContainText('Isla Abaca Tote Browser Edition');

  await page.getByRole('link', { name: 'Orders & fulfillment', exact: true }).click();
  await page.getByRole('link', { name: 'BO-2026-1001', exact: true }).click();
  const items = page.getByRole('table', { name: 'Your items in BO-2026-1001', exact: true });
  await expect(items.locator('tbody tr')).toHaveCount(1);
  await expect(items).toContainText('Isla Abaca Tote');
  await expect(items).not.toContainText('Sinta Rattan Crossbody');
  await expect(items.locator('[data-status="Pending"]')).toBeVisible();
  await measureCommit(page, testInfo, 'Seller packs an owned order item', () => page.getByRole('button', { name: 'Mark packed: Isla Abaca Tote', exact: true }).click());
  await expect(items.locator('[data-status="Packed"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark shipped: Isla Abaca Tote', exact: true })).toBeVisible();

  const saved = await stateFor(page);
  expect(saved.products.find((product) => product.id === 1)).toMatchObject({
    name: 'Isla Abaca Tote Browser Edition', price: 1300, stock: 14, sellerId: 'seller-1',
  });
  expect(saved.orders.find((order) => order.id === 'BO-2026-1001')).toMatchObject({
    total: 2400,
    status: 'Processing',
    items: [{ id: 'BO-2026-1001-item-1', name: 'Isla Abaca Tote', quantity: 2, unitPrice: 1200, status: 'Packed' }],
  });
  await page.reload();
  await expect(items.locator('[data-status="Packed"]')).toBeVisible();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.locator('#workspace-title')).toHaveText('Your craft, at a glance.');
  await capture(page, 'seller-dashboard-desktop');
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(page.getByRole('button', { name: 'Toggle workspace navigation', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture(page, 'seller-dashboard-mobile');
});

test('Seller replies to a customer issue and reports a different owned order item', async ({ page }, testInfo) => {
  await signIn(page, 'lina@example.com', /seller\.php$/);
  await page.getByRole('link', { name: 'Order issues', exact: true }).click();
  const customerIssue = page.locator('.seller-issue-card').filter({ hasText: 'ISSUE-1001' });
  await expect(customerIssue).toContainText('Reported by customer');
  await customerIssue.locator('[name="message"]').fill('Your packed bag is ready. Pickup is scheduled for tomorrow morning.');
  await measureCommit(page, testInfo, 'Seller replies to a customer issue', () => customerIssue.getByRole('button', { name: 'Send reply', exact: true }).click());
  await expect(customerIssue.locator('[name="message"]')).toHaveValue('', { timeout: 45_000 });
  await expect(customerIssue.locator('.seller-issue-thread')).toContainText('Your packed bag is ready. Pickup is scheduled for tomorrow morning.');

  await page.getByRole('link', { name: 'Orders & fulfillment', exact: true }).click();
  await page.getByRole('link', { name: 'BO-2026-1001', exact: true }).click();
  const report = page.locator('.seller-report-form');
  await expect(report.locator('[name="itemId"]')).toHaveValue('BO-2026-1001-item-1');
  await report.locator('[name="type"]').selectOption('Other');
  await report.locator('[name="description"]').fill('The delivery pickup requires administrator confirmation before packing.');
  await measureCommit(page, testInfo, 'Seller reports an owned order item', () => report.getByRole('button', { name: 'Report issue', exact: true }).click());
  await expect(page).toHaveURL(/seller\.php\?view=issues&id=ISSUE-/);
  await expect(page.locator('.seller-issue-card')).toHaveCount(1);
  await expect(page.locator('.seller-issue-card')).toContainText('Reported by seller');
  await expect(page.locator('.seller-issue-description')).toHaveText('The delivery pickup requires administrator confirmation before packing.');

  const saved = await stateFor(page);
  expect(saved.issues.find((issue) => issue.id === 'ISSUE-1001').responses).toEqual([
    expect.objectContaining({ authorRole: 'Seller', sellerId: 'seller-1', authorName: 'Lina Mendoza', message: 'Your packed bag is ready. Pickup is scheduled for tomorrow morning.' }),
  ]);
  expect(saved.issues.find((issue) => issue.orderId === 'BO-2026-1001')).toMatchObject({
    itemId: 'BO-2026-1001-item-1', reporterRole: 'Seller', reportedBy: 2, sellerId: 'seller-1',
    type: 'Other', typeCode: 'other', status: 'Open',
    description: 'The delivery pickup requires administrator confirmation before packing.',
  });
  await page.reload();
  await expect(page.locator('.seller-issue-description')).toHaveText('The delivery pickup requires administrator confirmation before packing.');
  await capture(page, 'seller-order-issue-desktop');
});

test('Admin reviews a seller application and requires a note before resolving a reported item', async ({ page }, testInfo) => {
  test.setTimeout(180000);
  await signIn(page, 'admin@example.com', /admin\.php$/);
  await page.getByRole('link', { name: 'Seller applications', exact: true }).click();
  const application = page.locator('#workspace-content tbody tr').filter({ hasText: 'Amihan Weaves' });
  await expect(application.locator('[data-status="Pending"]')).toBeVisible();
  await application.getByRole('button', { name: 'Review application', exact: true }).click();
  const review = page.getByRole('dialog', { name: 'A closer look at their craft', exact: true });
  await expect(review).toContainText('APP-1001');
  await expect(review).toContainText('Carlo Garcia');
  await expect(review.getByRole('img')).toHaveCount(3);
  await review.locator('[name="reason"]').fill('Sample pieces and shop details reviewed for the local demonstration.');
  page.once('dialog', (dialog) => dialog.accept());
  await measureCommit(page, testInfo, 'Admin approves a seller application', () => review.getByRole('button', { name: 'Approve seller', exact: true }).click());
  await expect(review).not.toBeVisible();
  await expect(application.locator('[data-status="Approved"]')).toBeVisible();

  await page.getByRole('link', { name: 'Order issues', exact: true }).click();
  const issueRow = page.locator('#workspace-content tbody tr').filter({ hasText: 'ISSUE-1001' });
  await issueRow.getByRole('button', { name: 'Review issue', exact: true }).click();
  const issue = page.getByRole('dialog', { name: 'Order issue', exact: true });
  await expect(issue).toContainText('Alon Abaca Bucket Bag');
  const resolution = issue.locator('#admin-issue-resolution-form');
  await resolution.locator('[name="action"]').selectOption('cancel-item');
  await resolution.getByRole('button', { name: 'Resolve issue', exact: true }).click();
  await expect(resolution.locator('[name="note"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(resolution.locator('[name="action"]')).toHaveValue('cancel-item');
  await expect(issue).toBeVisible();
  await resolution.locator('[name="note"]').fill('Customer and seller confirmed cancellation before shipping. Restore the reserved piece to available stock.');
  page.once('dialog', (dialog) => dialog.accept());
  await measureCommit(page, testInfo, 'Admin resolves an order issue', () => resolution.getByRole('button', { name: 'Resolve issue', exact: true }).click());
  await expect(issue).not.toBeVisible({ timeout: 45_000 });
  await expect(issueRow.locator('[data-status="Resolved"]')).toBeVisible();

  const saved = await stateFor(page);
  expect(saved.applications.find((item) => item.id === 'APP-1001')).toMatchObject({ status: 'Approved', userId: 4, shopName: 'Amihan Weaves' });
  expect(saved.users.find((user) => user.id === 4)).toMatchObject({ name: 'Carlo Garcia', role: 'Seller', status: 'Active' });
  expect(saved.creators.find((creator) => creator.userId === 4)).toMatchObject({ name: 'Carlo Garcia', shopName: 'Amihan Weaves', active: true });
  expect(saved.issues.find((item) => item.id === 'ISSUE-1001')).toMatchObject({
    status: 'Resolved', resolutionAction: 'cancel-item', resolvedBy: 3,
    resolutionNote: 'Customer and seller confirmed cancellation before shipping. Restore the reserved piece to available stock.',
  });
  expect(saved.orders.find((order) => order.id === 'BO-2026-1002')).toMatchObject({
    status: 'Cancelled', items: [{ id: 'BO-2026-1002-item-1', status: 'Cancelled', unitPrice: 1650, stockRestored: true }],
  });
  expect(saved.products.find((product) => product.id === 7).stock).toBe(8);
  expect(saved.issues.find((item) => item.id === 'ISSUE-1002').status).toBe('Open');
  expect(saved.orders.find((order) => order.id === 'BO-2026-1003').status).toBe('Shipped');
  expect(saved.logs).toContainEqual(expect.objectContaining({ user: 'Alex Reyes', action: 'ORDER_ISSUE_RESOLVED' }));
  await issueRow.getByRole('button', { name: 'View resolution', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Order issue', exact: true })).toContainText('Customer and seller confirmed cancellation before shipping. Restore the reserved piece to available stock.');
  await capture(page, 'admin-issue-resolution-desktop');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.locator('#workspace-title')).toHaveText('Dashboard');
  await capture(page, 'admin-dashboard-desktop');
  await page.setViewportSize({ width: 375, height: 667 });
  const navigation = page.locator('.workspace-menu-button');
  await navigation.click();
  await expect(navigation).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: 'Order issues', exact: true })).toBeVisible();
  await capture(page, 'admin-navigation-mobile');
  await page.getByRole('button', { name: 'Close workspace navigation', exact: true }).click();
  await expect(navigation).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture(page, 'admin-dashboard-mobile');
});
