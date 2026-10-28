import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// The server on 4181 must be started with APP_ENV=testing. This fixture reset is
// guarded again by setup.php: it cannot reset a development database.
const base = process.env.BAGOLIYA_TEST_URL || 'http://127.0.0.1:4181';
const root = fileURLToPath(new URL('../../', import.meta.url));
const password = process.env.APP_SEED_PASSWORD || 'BagOliya2026!';
const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+nD1UAAAAASUVORK5CYII=';
const proof = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Count 0 /Kids [] >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n').toString('base64');
const delivery = { name: 'Integration Buyer', email: 'buyer.integration@example.com', phone: '09170000001', address: '123 Sample Street, Quezon City, Metro Manila 1100' };

class Client {
  cookies = new Map();
  csrf = '';
  state = null;
  async request(action = 'state', body, csrf = this.csrf) {
    const headers = { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') };
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = csrf; }
    const response = await fetch(`${base}/api/index.php?action=${action}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    for (const cookie of response.headers.getSetCookie()) {
      const first = cookie.split(';')[0]; const position = first.indexOf('=');
      this.cookies.set(first.slice(0, position), first.slice(position + 1));
    }
    const raw = await response.text();
    let data; try { data = JSON.parse(raw); } catch { throw new Error(`Non-JSON HTTP ${response.status}: ${raw.slice(0, 500)}`); }
    if (data.csrf) this.csrf = data.csrf;
    if (data.state) this.state = data.state;
    return { status: response.status, data };
  }
  async refresh() { const result = await this.request(); assert.equal(result.status, 200, JSON.stringify(result.data)); return result.data; }
  async login(email, selectedPassword = password) { await this.refresh(); return this.request('login', { email, password: selectedPassword }); }
  async commit(command, change) {
    await this.refresh();
    const state = structuredClone(this.state); change(state);
    return this.request('commit', { command, revision: this.state.revision, state });
  }
  async page(path) { return fetch(`${base}/${path}`, { redirect: 'manual', headers: { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') } }); }
}

const find = (rows, id) => rows.find((entry) => entry.id === id);
const ok = (result) => assert.equal(result.status, 200, JSON.stringify(result.data));

test('PHP/MySQL API: accounts, ownership, orders and issue lifecycle', { timeout: 600000 }, async (t) => {
  const health = await fetch(`${base}/api/index.php?action=health`).then((response) => response.json());
  assert.equal(health.testing, true, 'Refusing to test a server outside APP_ENV=testing.');
  execFileSync(process.env.PHP_BINARY || 'C:/xampp/php/php.exe', ['scripts/setup.php', '--reset'], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe' });
  const guest = new Client(); const buyer = new Client(); const maria = new Client(); const seller = new Client(); const elena = new Client(); const admin = new Client(); const carlo = new Client();

  await t.test('guests receive public catalog data and cannot read private routes', async () => {
    const data = await guest.refresh();
    assert.equal(data.state.products.length, 8);
    assert.equal(data.state.creators.length, 5);
    assert.deepEqual(data.state.users, []);
    assert.deepEqual(data.state.orders, []);
    assert.deepEqual(data.state.issues, []);
    assert.deepEqual(data.state.logs, []);
    assert.equal(JSON.stringify(data).includes('passwordHash'), false);
    assert.equal((await guest.page('database/seed.json')).status, 404);
    assert.equal((await guest.page('includes/repository.php')).status, 404);
    assert.equal((await guest.page('scripts/setup.php')).status, 404);
    assert.equal((await guest.page('debug.log')).status, 404);
    for (const path of ['index.php','catalog.php?q=abaca','product.php?id=1','makers.php','maker.php?id=1','our-story.php','login.php','register.php','access-denied.php','ui-preview.php']) {
      const rendered = await guest.page(path);
      assert.equal(rendered.status, 200, path);
      assert.match(rendered.headers.get('content-type'), /text\/html/);
      const html = await rendered.text();
      assert.match(html, /<!doctype html>/i);
      assert.equal(html.includes('<?php'), false);
    }
    for (const path of ['account.php','delivery.php','settings.php','wishlist.php','orders.php','seller-application.php','cart.php','checkout.php','confirmation.php','seller.php']) {
      const blocked = await guest.page(path);
      assert.equal(blocked.status, 302, path);
      assert.equal(blocked.headers.get('location'), 'login.php?next='+path);
    }
    const catalogLegacy = await guest.page('catalog.html?q=abaca&category=Casual');
    assert.equal(catalogLegacy.status, 308);
    assert.equal(catalogLegacy.headers.get('location'), 'catalog.php?q=abaca&category=Casual');
    assert.equal((await guest.page('unknown-page.html')).status, 404);
    assert.equal((await guest.page('page.php')).status, 404);
    const legacy = await guest.page('admin.html');
    assert.equal(legacy.status, 308);
    assert.equal(legacy.headers.get('location'), 'admin.php');
    const page = await guest.page('admin.php');
    assert.equal(page.status, 302);
    assert.equal(page.headers.get('location'), 'login.php?next=admin.php');
    const denied = await guest.request('lists', { cart: [], savedIds: [] });
    assert.equal(denied.status, 401);
  });

  await t.test('password, disabled-account and CSRF checks are enforced', async () => {
    const wrong = await guest.login('maria@example.com', 'Incorrect2026!');
    assert.equal(wrong.status, 401);
    assert.equal(wrong.data.error, 'Email or password is incorrect.');
    const disabled = await guest.login('bea@example.com');
    assert.equal(disabled.status, 403);
    const csrf = await guest.request('login', { email: 'maria@example.com', password }, 'incorrect-token');
    assert.equal(csrf.status, 403);
    ok(await maria.login('maria@example.com'));
    ok(await seller.login('lina@example.com'));
    ok(await elena.login('elena@example.com'));
    ok(await admin.login('admin@example.com'));
    assert.equal(admin.state.users.length, 10);
    assert.equal(JSON.stringify(admin.state).includes('passwordHash'), false);
    assert.equal((await maria.page('admin.php')).headers.get('location'), 'access-denied.php');
    assert.equal((await maria.page('seller.php')).headers.get('location'), 'access-denied.php');
    assert.equal((await seller.page('seller.php')).status, 200);
    assert.equal((await seller.page('admin.php')).headers.get('location'), 'access-denied.php');
    assert.equal((await admin.page('admin.php')).status, 200);
    assert.equal((await maria.page('account.php')).status, 200);
  });

  await t.test('testing sessions use separate cookie and storage namespaces', async () => {
    const details = JSON.parse(execFileSync(process.env.PHP_BINARY || 'C:/xampp/php/php.exe', ['-r', "require 'includes/bootstrap.php'; app_session(); $details=['name'=>session_name(),'directory'=>basename(session_save_path())]; session_destroy(); echo json_encode($details);"], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, encoding: 'utf8', windowsHide: true }));
    assert.deepEqual(details, { name: 'bagoliya_test_session', directory: 'sessions-testing' });
    assert.equal(maria.cookies.has('bagoliya_session'), false);
    assert.equal(typeof maria.cookies.get('bagoliya_test_session'), 'string');

    // A cookie sent to another port under the development name must not sign in.
    const developmentCookie = new Client();
    developmentCookie.cookies.set('bagoliya_session', maria.cookies.get('bagoliya_test_session'));
    const ignored = await developmentCookie.refresh();
    assert.equal(ignored.state.session, null);
    assert.deepEqual(ignored.state.users, []);
    assert.notEqual(developmentCookie.cookies.get('bagoliya_test_session'), maria.cookies.get('bagoliya_test_session'));
    assert.equal((await developmentCookie.page('account.php')).headers.get('location'), 'login.php?next=account.php');
    assert.equal((await maria.refresh()).state.session.userId, 1);
  });

  await t.test('registration creates only a Customer and rejects duplicate email', async () => {
    await buyer.refresh();
    const tooLong = await guest.request('register', { name: 'Long Password', email: 'long.password@example.com', password: 'LongPassword123!'.repeat(8) });
    assert.equal(tooLong.status, 422);
    assert.equal((await guest.refresh()).state.session, null);
    const result = await buyer.request('register', { name: 'Integration Buyer', email: 'buyer.integration@example.com', password: 'BuyerStart2026!', role: 'Administrator' });
    ok(result);
    assert.deepEqual(result.data.state.session, { role: 'Customer', userId: 11 });
    assert.equal(result.data.state.users[0].role, 'Customer');
    assert.equal(JSON.stringify(result.data).includes('BuyerStart2026!'), false);
    const duplicate = await guest.request('register', { name: 'Duplicate Buyer', email: 'buyer.integration@example.com', password: 'OtherBuyer2026!' });
    assert.equal(duplicate.status, 422);
  });

  await t.test('ownership and roles block administrative changes and foreign fulfillment', async () => {
    const deniedCategory = await buyer.commit('CATEGORY_ADDED', (state) => state.categories.push({ id: 99, name: 'Forbidden', description: 'Not permitted' }));
    assert.equal(deniedCategory.status, 403);
    const deniedProduct = await seller.commit('PRODUCT_UPDATED', (state) => { find(state.products, 2).price = 1; });
    assert.equal(deniedProduct.status, 422);
    const deniedFulfillment = await seller.commit('ORDER_ITEM_PACKED', (state) => { find(state.orders, 'BO-2026-1001').items.push({ id: 'BO-2026-1001-item-2', status: 'Packed' }); });
    assert.equal(deniedFulfillment.status, 403);
    const deniedAdminFulfillment = await admin.commit('ORDER_ITEM_PACKED', (state) => { find(state.orders, 'BO-2026-1001').items[0].status = 'Packed'; });
    assert.equal(deniedAdminFulfillment.status, 403);
    await guest.refresh();
    assert.equal(find(guest.state.products, 2).price, 1850);
  });

  await t.test('Seller projection hides other sellers and customers private records', async () => {
    await seller.refresh();
    const mixed = find(seller.state.orders, 'BO-2026-1001');
    assert.equal(mixed.items.length, 1);
    assert.equal(mixed.items[0].sellerId, 'seller-1');
    assert.equal(mixed.total, 2400);
    assert.equal(seller.state.users.length, 1);
    assert.equal(seller.state.users[0].id, 2);
    assert.deepEqual(seller.state.logs, []);
    assert.equal(find(seller.state.orders, 'BO-2026-1003'), undefined);
    assert.equal(find(seller.state.issues, 'ISSUE-1002'), undefined);
  });

  await t.test('Admin approves a complete application and creates its linked Seller shop', async () => {
    const result = await admin.commit('SELLER_APPROVED', (state) => { find(state.applications, 'APP-1001').status = 'Approved'; });
    ok(result);
    assert.equal(find(result.data.state.users, 4).role, 'Seller');
    const creator = find(result.data.state.creators, 6);
    assert.equal(creator.userId, 4);
    assert.equal(creator.sellerId, 'seller-6');
    assert.equal(creator.shopName, 'Amihan Weaves');
    assert.equal(creator.location, 'Location not added yet');
    ok(await carlo.login('carlo@example.com'));
    assert.equal(carlo.state.session.role, 'Seller');
  });

  await t.test('approved Seller publishes a validated photo-backed product', async () => {
    const result = await carlo.commit('PRODUCT_CREATED', (state) => state.products.push({ id: 9001, creatorId: 1, sellerId: 'seller-1', name: 'Integration Pandan Tote', category: 'Casual', material: 'Pandan', color: 'Natural', price: 700, salePrice: 650, stock: 3, description: 'A carefully woven pandan tote for this sample shop.', active: true, image: photo, images: [photo] }));
    ok(result);
    const product = find(result.data.state.products, 9);
    assert.equal(product.sellerId, 'seller-6');
    assert.equal(product.creatorId, 6);
    assert.equal(product.price, 700);
    assert.equal(product.salePrice, 650);
    assert.equal(product.stock, 3);
    assert.match(product.image, /^api\/media\.php\?file=[a-f0-9]{40}\.png$/);
    await guest.refresh();
    assert.equal(find(guest.state.products, 9).name, 'Integration Pandan Tote');
    const invalidSale = await carlo.commit('PRODUCT_UPDATED', (state) => { find(state.products, 9).salePrice = 700; });
    assert.equal(invalidSale.status, 422);
  });

  await t.test('cart and wishlist persist per user with stock and own-product validation', async () => {
    ok(await buyer.request('lists', { cart: [{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }], savedIds: [2, 7] }));
    const data = await buyer.refresh();
    assert.deepEqual(data.lists.cart, [{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }]);
    assert.deepEqual(data.lists.savedIds, [2, 7]);
    assert.equal((await buyer.request('lists', { cart: [{ id: 1, quantity: 99 }], savedIds: [] })).status, 422);
    assert.equal((await buyer.request('lists', { cart: [{ id: 1, quantity: 0 }], savedIds: [] })).status, 422);
    assert.equal((await carlo.request('lists', { cart: [{ id: 9, quantity: 1 }], savedIds: [] })).status, 422);
    assert.deepEqual((await maria.refresh()).lists.cart, []);
  });

  await t.test('checkout uses server prices, ownership and stock and clears only the cart', async () => {
    const result = await buyer.commit('ORDER_CREATED', (state) => state.orders.unshift({ id: 'BO-2026-INTEGRATION-1', customerId: 1, status: 'Delivered', total: 1, customer: delivery, payment: 'Cash on delivery', items: [{ productId: 1, quantity: 2, unitPrice: 0.01, sellerId: 'seller-6' }, { productId: 2, quantity: 1, unitPrice: 0.01, sellerId: 'seller-6' }] }));
    ok(result);
    const order = find(result.data.state.orders, 'BO-2026-INTEGRATION-1');
    assert.equal(order.customerId, 11);
    assert.equal(order.status, 'Pending');
    assert.equal(order.total, 4250);
    assert.equal(order.items[0].id, 'BO-2026-INTEGRATION-1-ITEM-1');
    assert.equal(order.items[0].unitPrice, 1200);
    assert.equal(order.items[0].sellerId, 'seller-1');
    assert.equal(order.items[1].unitPrice, 1850);
    assert.equal(find(result.data.state.products, 1).stock, 10);
    assert.equal(find(result.data.state.products, 2).stock, 7);
    assert.deepEqual(result.data.lists.cart, []);
    assert.deepEqual(result.data.lists.savedIds, [2, 7]);
  });

  await t.test('buyer cancellation restores reserved stock once and rejects another buyer', async () => {
    ok(await buyer.request('lists', { cart: [{ id: 1, quantity: 1 }], savedIds: [2, 7] }));
    ok(await buyer.commit('ORDER_CREATED', (state) => state.orders.unshift({ id: 'BO-2026-INTEGRATION-CANCEL', customer: delivery, payment: 'Simulated card', items: [{ productId: 1, quantity: 1 }] })));
    const cancelled = await buyer.commit('ORDER_CANCELLED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-CANCEL').status = 'Cancelled'; });
    ok(cancelled);
    assert.equal(find(cancelled.data.state.orders, 'BO-2026-INTEGRATION-CANCEL').items[0].status, 'Cancelled');
    assert.equal(find(cancelled.data.state.products, 1).stock, 10);
    const repeated = await buyer.commit('ORDER_CANCELLED', () => {});
    assert.equal(repeated.status, 422);
    const foreign = await buyer.commit('ORDER_CANCELLED', (state) => state.orders.push({ id: 'BO-2026-1001', status: 'Cancelled' }));
    assert.equal(foreign.status, 403);
    await buyer.refresh();
    assert.equal(find(buyer.state.products, 1).stock, 10);
  });

  await t.test('item fulfillment follows Seller-owned steps and preserves historical prices', async () => {
    const skip = await seller.commit('ORDER_ITEM_DELIVERED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-1').items[0].status = 'Delivered'; });
    assert.equal(skip.status, 422);
    const packed = await seller.commit('ORDER_ITEM_PACKED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-1').items[0].status = 'Packed'; });
    ok(packed);
    assert.equal(find(packed.data.state.orders, 'BO-2026-INTEGRATION-1').items[0].status, 'Packed');
    const lateCancel = await buyer.commit('ORDER_CANCELLED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-1').status = 'Cancelled'; });
    assert.equal(lateCancel.status, 422);
    ok(await seller.commit('PRODUCT_UPDATED', (state) => { find(state.products, 1).price = 1300; }));
    await buyer.refresh();
    assert.equal(find(buyer.state.orders, 'BO-2026-INTEGRATION-1').items[0].unitPrice, 1200);
    assert.equal(find(buyer.state.orders, 'BO-2026-INTEGRATION-1').total, 4250);
    assert.equal(find(buyer.state.products, 1).price, 1300);
    assert.equal(find(buyer.state.products, 1).stock, 10);
    const deleted = await seller.commit('PRODUCT_DELETED', (state) => { state.products = state.products.filter((product) => product.id !== 1); });
    assert.equal(deleted.status, 422);
  });

  await t.test('buyer reports an owned item, duplicate reports are blocked, and only its Seller replies', async () => {
    const reported = await buyer.commit('ORDER_ISSUE_REPORTED', (state) => state.issues.unshift({ id: 'ISSUE-INTEGRATION-1', orderId: 'BO-2026-INTEGRATION-1', itemId: 'BO-2026-INTEGRATION-1-ITEM-1', customerId: 1, sellerId: 'seller-6', reporterRole: 'Seller', type: 'Seller not responding', description: 'Please confirm when this handmade piece will be dispatched to my delivery address.' }));
    ok(reported);
    const issue = find(reported.data.state.issues, 'ISSUE-INTEGRATION-1');
    assert.equal(issue.customerId, 11);
    assert.equal(issue.sellerId, 'seller-1');
    assert.equal(issue.reporterRole, 'Customer');
    assert.equal(issue.reportedBy, 11);
    const duplicate = await buyer.commit('ORDER_ISSUE_REPORTED', (state) => state.issues.unshift({ id: 'ISSUE-INTEGRATION-DUPLICATE', orderId: 'BO-2026-INTEGRATION-1', itemId: 'BO-2026-INTEGRATION-1-ITEM-1', type: 'Other', description: 'This is another report about the same item and should be refused.' }));
    assert.equal(duplicate.status, 422);
    const foreignReply = await elena.commit('ISSUE_REPLIED', (state) => state.issues.push({ id: 'ISSUE-INTEGRATION-1', responses: [{ id: 'REPLY-FOREIGN', message: 'I am not the owning seller.' }] }));
    assert.equal(foreignReply.status, 403);
    const replied = await seller.commit('ISSUE_REPLIED', (state) => { find(state.issues, 'ISSUE-INTEGRATION-1').responses.push({ id: 'REPLY-INTEGRATION-1', authorName: 'Forged Administrator', message: 'Your piece is packed. I will confirm the dispatch details shortly.' }); });
    ok(replied);
    const response = find(replied.data.state.issues, 'ISSUE-INTEGRATION-1').responses[0];
    assert.equal(response.authorName, 'Lina Mendoza');
    assert.equal(response.authorRole, 'Seller');
    assert.equal(response.sellerId, 'seller-1');
    await maria.refresh();
    assert.equal(find(maria.state.issues, 'ISSUE-INTEGRATION-1'), undefined);
  });

  await t.test('Admin resolution requires a note and restores Packed item stock once', async () => {
    const invalid = await admin.commit('ORDER_ISSUE_RESOLVED', (state) => { Object.assign(find(state.issues, 'ISSUE-INTEGRATION-1'), { status: 'Resolved', resolutionAction: 'cancel-item', resolutionNote: '' }); });
    assert.equal(invalid.status, 422);
    const resolved = await admin.commit('ORDER_ISSUE_RESOLVED', (state) => { Object.assign(find(state.issues, 'ISSUE-INTEGRATION-1'), { status: 'Resolved', resolutionAction: 'cancel-item', resolutionNote: 'Buyer requested cancellation before dispatch; owning seller confirmed the piece remains packed.' }); });
    ok(resolved);
    const issue = find(resolved.data.state.issues, 'ISSUE-INTEGRATION-1');
    assert.equal(issue.status, 'Resolved');
    assert.equal(issue.resolvedBy, 3);
    assert.equal(find(resolved.data.state.orders, 'BO-2026-INTEGRATION-1').items[0].status, 'Cancelled');
    assert.equal(find(resolved.data.state.products, 1).stock, 12);
    assert.equal(find(resolved.data.state.products, 2).stock, 7);
    const repeated = await admin.commit('ORDER_ISSUE_RESOLVED', () => {});
    assert.equal(repeated.status, 422);
    await admin.refresh();
    assert.equal(find(admin.state.products, 1).stock, 12);
  });

  await t.test('remaining Seller completes own item while cancelled item stays terminal', async () => {
    ok(await elena.commit('ORDER_ITEM_PACKED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-1').items[0].status = 'Packed'; }));
    ok(await elena.commit('ORDER_ITEM_SHIPPED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-1').items[0].status = 'Shipped'; }));
    const delivered = await elena.commit('ORDER_ITEM_DELIVERED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-1').items[0].status = 'Delivered'; });
    ok(delivered);
    await buyer.refresh();
    const order = find(buyer.state.orders, 'BO-2026-INTEGRATION-1');
    assert.equal(order.status, 'Delivered');
    assert.equal(order.items[0].status, 'Cancelled');
    assert.equal(order.items[1].status, 'Delivered');
    const terminal = await seller.commit('ORDER_ITEM_SHIPPED', (state) => { find(state.orders, 'BO-2026-INTEGRATION-1').items[0].status = 'Shipped'; });
    assert.equal(terminal.status, 422);
  });

  await t.test('seller can report own cancelled item and keeps reporter identity', async () => {
    const result = await seller.commit('ORDER_ISSUE_REPORTED', (state) => state.issues.unshift({ id: 'ISSUE-INTEGRATION-SELLER', orderId: 'BO-2026-INTEGRATION-1', itemId: 'BO-2026-INTEGRATION-1-ITEM-1', reporterRole: 'Seller', type: 'Other', description: 'The item was cancelled before dispatch. Please confirm this record for my shop.' }));
    ok(result);
    const issue = find(result.data.state.issues, 'ISSUE-INTEGRATION-SELLER');
    assert.equal(issue.reporterRole, 'Seller');
    assert.equal(issue.reportedBy, 2);
    assert.equal(issue.customerId, 11);
    assert.equal(issue.sellerId, 'seller-1');
  });

  await t.test('application proof stays private to applicant and Administrator', async () => {
    const result = await buyer.commit('SELLER_APPLICATION_SUBMITTED', (state) => state.applications.push({ id: 'APP-INTEGRATION', userId: 11, shopName: 'Integration Weaves', craftStory: 'Our family makes thoughtful handwoven bags using locally sourced pandan and abaca. Each piece is prepared carefully, woven in small batches, and finished by hand in our home workshop.', phone: '09170000001', pickupAddress: '123 Sample Street, Quezon City, Metro Manila', socialUrl: '', termsAccepted: true, samplePhotos: [{ name: 'First sample', dataUrl: photo }, { name: 'Second sample', dataUrl: photo }, { name: 'Third sample', dataUrl: photo }], proof: { name: 'Sample proof.pdf', dataUrl: proof } }));
    ok(result);
    assert.equal(result.data.state.applications.length, 1);
    const privatePath = result.data.state.applications[0].proof.dataUrl;
    assert.match(privatePath, /^api\/media\.php\?file=[a-f0-9]{40}\.pdf$/);
    assert.equal((await buyer.page(privatePath)).status, 200);
    assert.equal((await admin.page(privatePath)).status, 200);
    assert.equal((await guest.page(privatePath)).status, 403);
    assert.equal((await seller.page(privatePath)).status, 403);
    await guest.refresh();
    assert.deepEqual(guest.state.applications, []);
  });

  await t.test('stale snapshots are rejected and audits retain the real actors', async () => {
    await buyer.refresh();
    const staleState = structuredClone(buyer.state);
    ok(await admin.commit('PRODUCT_FEATURED', (state) => { find(state.products, 9).featured = true; }));
    staleState.profile = { name: 'Stale Buyer', email: 'buyer.integration@example.com', phone: '09170000001' };
    const stale = await buyer.request('commit', { command: 'PROFILE_UPDATED', revision: staleState.revision, state: staleState });
    assert.equal(stale.status, 409);
    await admin.refresh();
    assert.ok(admin.state.logs.some((log) => log.action === 'ORDER_CREATED' && log.userId === 11 && log.user === 'Integration Buyer'));
    assert.ok(admin.state.logs.some((log) => log.action === 'ISSUE_REPLIED' && log.userId === 2 && log.user === 'Lina Mendoza'));
    assert.ok(admin.state.logs.some((log) => log.action === 'ORDER_ISSUE_RESOLVED' && log.userId === 3 && log.user === 'Alex Reyes'));
    assert.equal(JSON.stringify(admin.state).includes('passwordHash'), false);
  });

  await t.test('password changes persist, old passwords fail, and logout clears private state', async () => {
    const wrong = await buyer.request('password', { currentPassword: 'Incorrect2026!', password: 'BuyerChanged2026!' });
    assert.equal(wrong.status, 422);
    ok(await buyer.request('password', { currentPassword: 'BuyerStart2026!', password: 'BuyerChanged2026!' }));
    ok(await buyer.request('logout', {}));
    assert.equal((await buyer.login('buyer.integration@example.com', 'BuyerStart2026!')).status, 401);
    ok(await buyer.login('buyer.integration@example.com', 'BuyerChanged2026!'));
    const lists = (await buyer.refresh()).lists;
    assert.deepEqual(lists.savedIds, [2, 7]);
    ok(await buyer.request('logout', {}));
    const data = await buyer.refresh();
    assert.equal(data.state.session, null);
    assert.deepEqual(data.state.orders, []);
    assert.deepEqual(data.state.issues, []);
    assert.deepEqual(data.lists.cart, []);
  });
  await t.test('public catalog excludes hidden shops and internal moderation notes', async () => {
    ok(await admin.commit('PRODUCT_HIDDEN', (state) => { find(state.products, 1).hidden = true; find(state.products, 1).moderationReason = 'Internal product review'; }));
    await guest.refresh();
    assert.equal(guest.state.products.some((product) => product.id === 1), false);
    assert.equal(JSON.stringify(guest.state).includes('Internal product review'), false);
    ok(await admin.commit('PRODUCT_SHOWN', (state) => { find(state.products, 1).hidden = false; }));
    ok(await admin.commit('SHOP_HIDDEN', (state) => { find(state.creators, 1).hidden = true; find(state.creators, 1).moderationReason = 'Internal shop review'; }));
    await guest.refresh();
    assert.equal(guest.state.products.some((product) => product.sellerId === 'seller-1'), false);
    assert.equal(JSON.stringify(guest.state).includes('Internal shop review'), false);
    ok(await admin.commit('SHOP_SHOWN', (state) => { find(state.creators, 1).hidden = false; }));
    await guest.refresh();
    assert.equal(guest.state.products.some((product) => product.id === 1), true);
    assert.equal(guest.state.products.some((product) => 'moderationNote' in product || 'moderatedBy' in product), false);
  });

});
