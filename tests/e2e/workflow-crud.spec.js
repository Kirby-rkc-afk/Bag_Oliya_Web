import { signIn } from './session.mjs';
import { test, expect } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

// All workflow mutations are isolated from the development database.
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

test('Admin deletes a pending application with a reason and retains approved seller verification', async ({ page }) => {
  test.setTimeout(120000);
  await signIn(page, 'admin@example.com', /admin\.php$/);
  await page.getByRole('link', { name: 'Seller applications', exact: true }).click();
  const approved = page.locator('#workspace-content tbody tr').filter({ hasText: 'Amihan Weaves' });
  await approved.getByRole('button', { name: 'Review application', exact: true }).click();
  const review = page.getByRole('dialog', { name: 'A closer look at their craft', exact: true });
  page.once('dialog', (dialog) => dialog.accept());
  await review.getByRole('button', { name: 'Approve seller', exact: true }).click();
  await expect(review).not.toBeVisible({ timeout: 45000 });
  await expect(approved.locator('[data-status="Approved"]')).toBeVisible();
  await expect(approved.getByRole('button', { name: 'Delete application', exact: true })).toHaveCount(0);

  const pending = page.locator('#workspace-content tbody tr').filter({ hasText: 'Habi by Dianne' });
  await pending.getByRole('button', { name: 'Delete application', exact: true }).click();
  const deletion = page.getByRole('dialog', { name: 'Delete application', exact: true });
  const form = deletion.locator('#admin-application-delete-form');
  await form.getByRole('button', { name: 'Delete application', exact: true }).click();
  await expect(form.locator('[name="reason"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(deletion).toBeVisible();
  await form.locator('[name="reason"]').fill('Duplicate demonstration application; retain its original review history.');
  page.once('dialog', (dialog) => dialog.accept());
  await form.getByRole('button', { name: 'Delete application', exact: true }).click();
  await expect(deletion).not.toBeVisible();
  await expect(pending).toHaveCount(0);
  await page.getByLabel('Application status', { exact: true }).selectOption('Archived');
  await expect(pending.locator('[data-status="Archived"]')).toBeVisible();
  await expect(pending.getByRole('button', { name: 'Delete application', exact: true })).toHaveCount(0);
  await pending.getByRole('button', { name: 'View history', exact: true }).click();
  const history = page.getByRole('dialog', { name: 'A closer look at their craft', exact: true });
  await expect(history).toContainText('Archived application');
  await expect(history).toContainText('Duplicate demonstration application; retain its original review history.');
  await expect(history).toContainText('Our bags combine heritage-inspired textile patterns with clean everyday shapes. We source materials locally, sew carefully, and finish every sample piece in our small studio.');
  await expect(history.locator('form')).toHaveCount(0);
  await capture(page, 'admin-application-archived-history');
  const saved = await stateFor(page);
  expect(saved.applications).toHaveLength(2);
  expect(saved.applications.find((application) => application.id === 'APP-1002')).toMatchObject({
    userId: 7, status: 'Pending', shopName: 'Habi by Dianne', phone: '09231234567',
    deletedBy: 3, deletedAt: expect.any(String), deletionReason: 'Duplicate demonstration application; retain its original review history.',
    craftStory: 'Our bags combine heritage-inspired textile patterns with clean everyday shapes. We source materials locally, sew carefully, and finish every sample piece in our small studio.',
    samplePhotos: [],
  });
  expect(saved.applications.find((application) => application.id === 'APP-1001')).toMatchObject({ status: 'Approved', userId: 4 });
  expect(saved.applications.find((application) => application.id === 'APP-1001').deletedAt).toBeFalsy();
  expect(saved.users.find((user) => user.id === 4).role).toBe('Seller');
  expect(saved.users.find((user) => user.id === 7).role).toBe('Customer');
  expect(saved.creators.find((creator) => creator.userId === 7)).toBeUndefined();
  expect(saved.products.find((product) => product.id === 1).stock).toBe(12);
  expect(saved.orders.find((order) => order.id === 'BO-2026-1001').status).toBe('Pending');
  expect(saved.logs).toContainEqual(expect.objectContaining({ user: 'Alex Reyes', action: 'APPLICATION_DELETED' }));
  await history.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await page.getByLabel('Application status', { exact: true }).selectOption('Archived');
  await expect(pending.locator('[data-status="Archived"]')).toBeVisible();
});

test('Admin issue deletion retains the conversation and lets its Seller start a new report', async ({ page }) => {
  test.setTimeout(180000);
  await signIn(page, 'admin@example.com', /admin\.php$/);
  await page.getByRole('link', { name: 'Order issues', exact: true }).click();
  const row = page.locator('#workspace-content tbody tr').filter({ hasText: 'ISSUE-1002' });
  await row.getByRole('button', { name: 'Delete issue', exact: true }).click();
  const deletion = page.getByRole('dialog', { name: 'Delete issue', exact: true });
  const form = deletion.locator('#admin-issue-delete-form');
  await form.getByRole('button', { name: 'Delete issue', exact: true }).click();
  await expect(form.locator('[name="reason"]')).toHaveAttribute('aria-invalid', 'true');
  await form.locator('[name="reason"]').fill('Duplicate support thread; preserve the original report and seller response.');
  page.once('dialog', (dialog) => dialog.accept());
  await form.getByRole('button', { name: 'Delete issue', exact: true }).click();
  await expect(deletion).not.toBeVisible();
  await expect(row).toHaveCount(0);
  await page.getByLabel('Issue status', { exact: true }).selectOption('Archived');
  await expect(row.locator('[data-status="Archived"]')).toBeVisible();
  await row.getByRole('button', { name: 'View history', exact: true }).click();
  const history = page.getByRole('dialog', { name: 'Order issue', exact: true });
  await expect(history).toContainText('Archived issue');
  await expect(history).toContainText('The order is marked as shipped, but the bag has not arrived. Please help confirm its delivery status.');
  await expect(history).toContainText('The piece has been dispatched. I am checking the delivery details for this order.');
  await expect(history).toContainText('Duplicate support thread; preserve the original report and seller response.');
  await expect(history.locator('form')).toHaveCount(0);
  await capture(page, 'admin-issue-archived-history');
  const archived = await stateFor(page);
  expect(archived.issues.find((issue) => issue.id === 'ISSUE-1002')).toMatchObject({
    orderId: 'BO-2026-1003', itemId: 'BO-2026-1003-item-1', status: 'Open', reporterRole: 'Customer',
    deletedBy: 3, deletedAt: expect.any(String), deletionReason: 'Duplicate support thread; preserve the original report and seller response.',
    description: 'The order is marked as shipped, but the bag has not arrived. Please help confirm its delivery status.',
    responses: [{ id: 'REPLY-1001', authorRole: 'Seller', authorName: 'Rosa Villanueva', message: 'The piece has been dispatched. I am checking the delivery details for this order.' }],
    resolutionNote: '', resolutionAction: '',
  });
  expect(archived.orders.find((order) => order.id === 'BO-2026-1003')).toMatchObject({
    status: 'Shipped', total: 2400, items: [{ id: 'BO-2026-1003-item-1', status: 'Shipped', unitPrice: 2400, stockRestored: false }],
  });
  expect(archived.products.find((product) => product.id === 4).stock).toBe(6);
  expect(archived.logs).toContainEqual(expect.objectContaining({ user: 'Alex Reyes', action: 'ORDER_ISSUE_DELETED' }));
  await history.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.locator('.admin-metric-link').filter({ hasText: 'Unresolved issues' }).locator('strong')).toHaveText('1');

  await signIn(page, 'rosa@example.com', /seller\.php$/);
  await page.getByRole('link', { name: 'Order issues', exact: true }).click();
  await expect(page.locator('.seller-issue-card')).toHaveCount(0);
  await page.getByLabel('Filter product issue status', { exact: true }).selectOption('Archived');
  const sellerHistory = page.locator('.seller-issue-card');
  await expect(sellerHistory.locator('[data-status="Archived"]')).toBeVisible();
  await expect(sellerHistory).toContainText('Duplicate support thread; preserve the original report and seller response.');
  await expect(sellerHistory).toContainText('The piece has been dispatched. I am checking the delivery details for this order.');
  await expect(sellerHistory.locator('.seller-issue-reply')).toHaveCount(0);
  await capture(page, 'seller-issue-archived-history');
  await page.getByRole('link', { name: 'Orders & fulfillment', exact: true }).click();
  await page.getByRole('link', { name: 'BO-2026-1003', exact: true }).click();
  const report = page.locator('.seller-report-form');
  await expect(report.getByRole('button', { name: 'Report issue', exact: true })).toBeEnabled();
  await report.locator('[name="type"]').selectOption('Other');
  await report.locator('[name="description"]').fill('Please check the delivery handover details in a new support report.');
  await report.getByRole('button', { name: 'Report issue', exact: true }).click();
  await expect(page).toHaveURL(/seller\.php\?view=issues&id=ISSUE-/, { timeout: 45000 });
  await expect(page.locator('.seller-issue-description')).toHaveText('Please check the delivery handover details in a new support report.');
  const reported = await stateFor(page);
  expect(reported.issues).toHaveLength(2);
  expect(reported.issues.find((issue) => !issue.deletedAt)).toMatchObject({ reporterRole: 'Seller', reportedBy: 9, status: 'Open', orderId: 'BO-2026-1003' });
  expect(reported.issues.find((issue) => issue.id === 'ISSUE-1002').deletionReason).toBe('Duplicate support thread; preserve the original report and seller response.');
  expect(reported.orders.find((order) => order.id === 'BO-2026-1003').status).toBe('Shipped');
  expect(reported.products.find((product) => product.id === 4).stock).toBe(6);
});

test('Customer withdraws a Pending application and reapplies without replacing its history', async ({ page }) => {
  test.setTimeout(180000);
  await signIn(page, 'dianne@example.com', /account\.php$/);
  await page.goto('/seller-application.php');
  const form = page.locator('#seller-application-form');
  await expect(form.locator('[name="shopName"]')).toHaveValue('Habi by Dianne');
  await expect(page.locator('#application-status')).toHaveAttribute('data-status', 'Pending');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#application-withdraw').click();

  const history = page.locator('#application-history [data-application-id="APP-1002"]');
  await expect(history.locator('[data-status="Withdrawn"]')).toBeVisible();
  await expect(page.locator('#application-withdraw')).toHaveCount(0);
  await expect(form.locator('[name="shopName"]')).toHaveValue('');
  await expect(form.locator('[name="craftStory"]')).toHaveValue('');
  await expect(form.locator('[name="pickupAddress"]')).toHaveValue('');
  await expect(form.locator('[name="phone"]')).toHaveValue('09231234567');
  await expect(form.locator('[name="terms"]')).not.toBeChecked();
  await expect(page.locator('#sample-photo-previews figure')).toHaveCount(0);
  await expect(page.locator('#application-submit')).toHaveText('Submit application');
  await history.getByText('View submitted details', { exact: true }).click();
  await expect(history).toContainText('Our bags combine heritage-inspired textile patterns with clean everyday shapes. We source materials locally, sew carefully, and finish every sample piece in our small studio.');
  const withdrawn = await stateFor(page);
  expect(withdrawn.applications).toHaveLength(1);
  expect(withdrawn.applications[0]).toMatchObject({
    id: 'APP-1002', userId: 7, name: 'Dianne Flores', status: 'Withdrawn', shopName: 'Habi by Dianne',
    phone: '09231234567', pickupAddress: '45 Luna Street, Vigan City, Ilocos Sur',
    withdrawnBy: 7, withdrawnAt: expect.any(String), samplePhotos: [], proof: null,
    craftStory: 'Our bags combine heritage-inspired textile patterns with clean everyday shapes. We source materials locally, sew carefully, and finish every sample piece in our small studio.',
  });
  expect(withdrawn.sellerApplication).toBeNull();
  expect(withdrawn.session).toMatchObject({ role: 'Customer', userId: 7 });
  await page.reload();
  await expect(history.locator('[data-status="Withdrawn"]')).toBeVisible();
  await expect(form.locator('[name="shopName"]')).toHaveValue('');

  await form.locator('[name="shopName"]').fill('Dianne Loom Studio');
  await form.locator('[name="craftStory"]').fill('We weave practical everyday bags in small batches using locally sourced fibers. Our family prepares each panel carefully, sews every lining, and finishes the handles by hand in our Vigan workshop.');
  await form.locator('[name="pickupAddress"]').fill('62 Luna Street, Vigan City, Ilocos Sur');
  await form.locator('[name="socialUrl"]').fill('https://example.com/dianne-looms');
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+nD1UAAAAASUVORK5CYII=', 'base64');
  await page.locator('#sample-photos').setInputFiles([
    { name: 'Front sample.png', mimeType: 'image/png', buffer: image },
    { name: 'Side sample.png', mimeType: 'image/png', buffer: image },
    { name: 'Craft sample.png', mimeType: 'image/png', buffer: image },
  ]);
  await expect(page.locator('#sample-photo-previews figure')).toHaveCount(3);
  await form.locator('[name="terms"]').check();
  await page.locator('#application-submit').click();
  await expect(page.locator('#application-status')).toHaveAttribute('data-status', 'Pending');
  await expect(page.locator('#application-submit')).toHaveText('Save application changes');
  await expect(history.locator('[data-status="Withdrawn"]')).toBeVisible();
  const reapplied = await stateFor(page);
  expect(reapplied.applications).toHaveLength(2);
  expect(reapplied.applications.find((application) => application.id === 'APP-1002')).toMatchObject({
    status: 'Withdrawn', shopName: 'Habi by Dianne', withdrawnBy: 7,
    craftStory: 'Our bags combine heritage-inspired textile patterns with clean everyday shapes. We source materials locally, sew carefully, and finish every sample piece in our small studio.',
    samplePhotos: [], pickupAddress: '45 Luna Street, Vigan City, Ilocos Sur',
  });
  const current = reapplied.applications.find((application) => application.id !== 'APP-1002');
  expect(current).toMatchObject({
    userId: 7, status: 'Pending', shopName: 'Dianne Loom Studio', phone: '09231234567',
    pickupAddress: '62 Luna Street, Vigan City, Ilocos Sur', socialUrl: 'https://example.com/dianne-looms', termsAccepted: true,
    craftStory: 'We weave practical everyday bags in small batches using locally sourced fibers. Our family prepares each panel carefully, sews every lining, and finishes the handles by hand in our Vigan workshop.',
  });
  expect(current.samplePhotos).toHaveLength(3);
  expect(current.withdrawnAt).toBeFalsy();
  expect(current.deletedAt).toBeFalsy();
  expect(reapplied.sellerApplication).toMatchObject({ id: current.id, status: 'Pending', shopName: 'Dianne Loom Studio' });
  expect(reapplied.creators.find((creator) => creator.userId === 7)).toBeUndefined();
  await capture(page, 'customer-application-withdraw-reapply-history');
  await page.reload();
  await expect(form.locator('[name="shopName"]')).toHaveValue('Dianne Loom Studio');
  await expect(history.locator('[data-status="Withdrawn"]')).toBeVisible();
});

test('Customer edits their own Open report while retaining its original version and order item', async ({ page }) => {
  test.setTimeout(120000);
  await signIn(page, 'maria@example.com', /account\.php$/);
  await page.goto('/orders.php?id=BO-2026-1002#order-detail');
  const issue = page.locator('.customer-issue-card[data-issue-id="ISSUE-1001"]');
  await expect(issue.locator('.customer-issue-description')).toHaveText('Please confirm when this piece will be handed over for delivery. I have not received an update yet.');
  await issue.locator('[data-issue-edit="ISSUE-1001"]').click();
  const form = issue.locator('#customer-issue-edit-form');
  await expect(form.locator('[name="type"]')).toHaveValue('Seller not responding');
  await form.locator('[name="type"]').selectOption('Other');
  await form.locator('[name="description"]').fill('Too short.');
  await form.getByRole('button', { name: 'Save issue changes', exact: true }).click();
  await expect(form.locator('[name="description"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('[name="description"]')).toHaveValue('Too short.');
  await expect(form.locator('[name="type"]')).toHaveValue('Other');
  await expect(issue.locator('.customer-issue-description')).toHaveText('Please confirm when this piece will be handed over for delivery. I have not received an update yet.');
  const invalid = await stateFor(page);
  expect(invalid.issues.find((entry) => entry.id === 'ISSUE-1001').description).toBe('Please confirm when this piece will be handed over for delivery. I have not received an update yet.');

  await form.locator('[name="description"]').fill('Please confirm the handover date for this bag and share its latest delivery update with me.');
  await form.getByRole('button', { name: 'Save issue changes', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(issue.locator('.customer-issue-description')).toHaveText('Please confirm the handover date for this bag and share its latest delivery update with me.');
  await expect(issue.locator('[data-status="Open"]')).toBeVisible();
  const history = issue.locator('[data-issue-history="ISSUE-1001"]');
  await history.getByText('Edit history (1)', { exact: true }).click();
  await expect(history).toContainText('Seller not responding');
  await expect(history).toContainText('Please confirm when this piece will be handed over for delivery. I have not received an update yet.');
  const saved = await stateFor(page);
  expect(saved.issues.find((entry) => entry.id === 'ISSUE-1001')).toMatchObject({
    orderId: 'BO-2026-1002', itemId: 'BO-2026-1002-item-1', customerId: 1, sellerId: 'seller-1',
    reporterRole: 'Customer', reportedBy: 1, status: 'Open', type: 'Other',
    description: 'Please confirm the handover date for this bag and share its latest delivery update with me.',
    editedBy: 1, editedAt: expect.any(String), responses: [], resolutionNote: '', resolutionAction: '',
    editHistory: [{ type: 'Seller not responding', description: 'Please confirm when this piece will be handed over for delivery. I have not received an update yet.', editedBy: 1 }],
  });
  expect(saved.orders.find((order) => order.id === 'BO-2026-1002')).toMatchObject({
    customerId: 1, status: 'Processing', total: 1650,
    items: [{ id: 'BO-2026-1002-item-1', productId: 7, sellerId: 'seller-1', quantity: 1, unitPrice: 1650, status: 'Packed', stockRestored: false }],
  });
  expect(saved.products.find((product) => product.id === 7).stock).toBe(7);
  await capture(page, 'customer-report-edit-history');
  await page.reload();
  await expect(issue.locator('.customer-issue-description')).toHaveText('Please confirm the handover date for this bag and share its latest delivery update with me.');
  await history.getByText('Edit history (1)', { exact: true }).click();
  await expect(history).toContainText('Please confirm when this piece will be handed over for delivery. I have not received an update yet.');
  await expect(issue.locator('[data-issue-edit="ISSUE-1001"]')).toBeVisible();
});
