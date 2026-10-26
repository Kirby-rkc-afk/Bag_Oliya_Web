import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const base = process.env.BAGOLIYA_TEST_URL || 'http://127.0.0.1:4182';
const root = fileURLToPath(new URL('../../', import.meta.url));
const ok = result => assert.equal(result.status, 200, JSON.stringify(result.data));
class Client {
  cookies = new Map(); csrf = ''; state;
  async request(action = 'state', body, csrf = this.csrf) {
    const headers = { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') };
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = csrf; }
    const response = await fetch(`${base}/api/index.php?action=${action}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const cookie of response.headers.getSetCookie()) { const first = cookie.split(';')[0]; const position = first.indexOf('='); this.cookies.set(first.slice(0, position), first.slice(position + 1)); }
    const data = await response.json();
    if (data.csrf) this.csrf = data.csrf;
    if (data.state) this.state = data.state;
    return { status: response.status, data };
  }
  async refresh() { const result = await this.request(); ok(result); return result.data.state; }
  async login(email) { await this.refresh(); ok(await this.request('login', { email, password: 'BagOliya2026!' })); }
  async commit(command, change) { await this.refresh(); const state = structuredClone(this.state); change(state); return this.request('commit', { command, state, revision: this.state.revision }); }
}

test('verified purchase reviews: validation, ownership, persistence and public privacy', { timeout: 180000 }, async t => {
  const health = await fetch(`${base}/api/index.php?action=health`).then(response => response.json());
  assert.equal(health.testing, true, 'Reviews tests require an isolated testing server.');
  execFileSync(process.env.PHP_BINARY || 'C:/xampp/php/php.exe', ['scripts/setup.php', '--reset'], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe', windowsHide: true });
  const guest = new Client(); const maria = new Client(); const carlo = new Client(); const seller = new Client(); const admin = new Client();
  await guest.refresh(); await maria.login('maria@example.com'); await carlo.login('carlo@example.com'); await seller.login('lina@example.com'); await admin.login('admin@example.com');
  let reviewId; let createdAt;

  await t.test('guests, sellers and customers without a delivered purchase cannot post', async () => {
    assert.deepEqual(guest.state.reviews, []);
    assert.equal((await guest.request('review', { productId: 6, rating: 4, comment: 'A beautiful, useful everyday bag.' })).status, 401);
    assert.equal((await seller.request('review', { productId: 6, rating: 4, comment: 'A beautiful, useful everyday bag.' })).status, 403);
    assert.equal((await carlo.request('review', { productId: 6, rating: 4, comment: 'A beautiful, useful everyday bag.', customerId: 1 })).status, 403);
    assert.equal((await maria.request('review', { productId: 1, rating: 4, comment: 'A beautiful, useful everyday bag.' })).status, 403);
    assert.equal((await carlo.request('review', { productId: 5, rating: 4, comment: 'A beautiful, useful everyday bag.' })).status, 403);
  });

  await t.test('review validation and CSRF reject malformed inputs without creating a review', async () => {
    assert.equal((await maria.request('review', { productId: 6, rating: 4, comment: 'A beautiful, useful everyday bag.' }, 'wrong-token')).status, 403);
    assert.equal((await maria.request('review', { productId: 6, rating: 0, comment: 'A beautiful, useful everyday bag.' })).status, 422);
    assert.equal((await maria.request('review', { productId: 6, rating: 6, comment: 'A beautiful, useful everyday bag.' })).status, 422);
    assert.equal((await maria.request('review', { productId: 6, rating: '4', comment: 'A beautiful, useful everyday bag.' })).status, 422);
    assert.equal((await maria.request('review', { productId: 6, rating: 4, comment: 'Short' })).status, 422);
    assert.equal((await maria.request('review', { productId: 6, rating: 4, comment: 'x'.repeat(1001) })).status, 422);
    assert.equal((await maria.request('review', { productId: 6, rating: 4, comment: ['A beautiful, useful everyday bag.'] })).status, 422);
    assert.equal((await maria.request('review', { productId: 6, rating: 4, comment: 'A null\0 character is invalid.' })).status, 422);
    assert.deepEqual((await guest.refresh()).reviews, []);
  });

  await t.test('delivered buyer creates a review with authoritative identity, timestamps and rating summary', async () => {
    const result = await maria.request('review', { productId: 6, rating: 4, comment: '  A beautiful, useful everyday bag.  ', id: 'FORGED-REVIEW', customerId: 4, authorName: 'Forged author', createdAt: '1970-01-01T00:00:00Z', verifiedPurchase: false });
    ok(result);
    assert.equal(result.data.state.reviews.length, 1);
    const review = result.data.state.reviews[0]; reviewId = review.id; createdAt = review.createdAt;
    assert.match(reviewId, /^REV-[a-f0-9]{32}$/);
    assert.equal(review.productId, 6); assert.equal(review.rating, 4); assert.equal(review.comment, 'A beautiful, useful everyday bag.');
    assert.equal(review.authorName, 'Maria S.'); assert.equal(review.isOwn, true); assert.equal(review.verifiedPurchase, true);
    assert.notEqual(createdAt, '1970-01-01T00:00:00Z'); assert.equal(typeof createdAt, 'string');
    assert.deepEqual(result.data.state.reviewSummaries['6'], { count: 1, average: 4 });
    assert.equal(result.data.state.logs.length, 0);
  });

  await t.test('public review projection omits account and order data and remains visible after reload', async () => {
    const state = await guest.refresh();
    assert.deepEqual(state.reviews, [{ id: reviewId, productId: 6, authorName: 'Maria S.', rating: 4, comment: 'A beautiful, useful everyday bag.', createdAt, updatedAt: createdAt, isOwn: false, verifiedPurchase: true }]);
    assert.equal(Object.hasOwn(state.reviews[0], 'customerId'), false);
    assert.equal(Object.hasOwn(state.reviews[0], 'orderId'), false);
    assert.equal(JSON.stringify(state.reviews).includes('maria@example.com'), false);
    assert.deepEqual(state.orders, []); assert.deepEqual(state.users, []);
    assert.equal((await carlo.refresh()).reviews[0].isOwn, false);
    assert.equal((await carlo.request('review', { productId: 6, rating: 1, comment: 'Trying to replace a different review.', id: reviewId, customerId: 1 })).status, 403);
  });

  await t.test('owner editing replaces the same review and unrelated commits cannot overwrite it', async () => {
    ok(await maria.request('review', { productId: 6, rating: 5, comment: 'The weave has held up beautifully after daily use.' }));
    assert.equal(maria.state.reviews.length, 1); assert.equal(maria.state.reviews[0].id, reviewId);
    assert.equal(maria.state.reviews[0].createdAt, createdAt);
    assert.equal(maria.state.reviews[0].rating, 5);
    assert.deepEqual(maria.state.reviewSummaries['6'], { count: 1, average: 5 });
    ok(await maria.commit('PROFILE_UPDATED', state => { state.profile.phone = '09171234567'; state.reviews = []; }));
    const persisted = (await guest.refresh()).reviews[0];
    assert.equal(persisted.id, reviewId); assert.equal(persisted.comment, 'The weave has held up beautifully after daily use.'); assert.equal(persisted.rating, 5);
    await admin.refresh();
    assert.equal(admin.state.logs[0].action, 'PROFILE_UPDATED');
    assert.equal(admin.state.logs.some(log => log.action === 'REVIEW_CREATED'), true);
    assert.equal(admin.state.logs.some(log => log.action === 'REVIEW_UPDATED'), true);
  });

  await t.test('hidden and inactive shops block existing review edits and hide public reviews', async () => {
    ok(await admin.commit('SHOP_HIDDEN', state => { state.creators.find(creator => creator.id === 5).hidden = true; }));
    assert.deepEqual((await guest.refresh()).reviews, []);
    assert.equal((await maria.request('review', { productId: 6, rating: 1, comment: 'Trying to edit while this shop is hidden.' })).status, 404);
    ok(await admin.commit('SHOP_SHOWN', state => { state.creators.find(creator => creator.id === 5).hidden = false; }));
    // There is no public shop-deactivation command. This fixture change is
    // guarded to the isolated database before exercising its HTTP boundary.
    const testEnv = { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' };
    const php = process.env.PHP_BINARY || 'C:/xampp/php/php.exe';
    const guard = 'require "includes/bootstrap.php"; if (getenv("APP_ENV") !== "testing" || app_config()["db_name"] !== "bagoliya_test_db") exit(2); ';
    execFileSync(php, ['-r', guard + 'app_db()->exec("UPDATE creators SET active=0 WHERE id=5");'], { cwd: root, env: testEnv, stdio: 'pipe', windowsHide: true });
    try {
      assert.equal((await maria.request('review', { productId: 6, rating: 1, comment: 'Trying to edit while this shop is inactive.' })).status, 404);
      assert.deepEqual((await guest.refresh()).reviews, []);
    } finally {
      execFileSync(php, ['-r', guard + 'app_db()->exec("UPDATE creators SET active=1 WHERE id=5");'], { cwd: root, env: testEnv, stdio: 'pipe', windowsHide: true });
    }
    const review = (await guest.refresh()).reviews[0];
    assert.equal(review.id, reviewId); assert.equal(review.rating, 5);
    assert.equal(review.comment, 'The weave has held up beautifully after daily use.');
  });

  await t.test('hidden product reviews do not leak through public catalog state', async () => {
    ok(await admin.commit('PRODUCT_HIDDEN', state => { state.products.find(product => product.id === 6).hidden = true; state.products.find(product => product.id === 6).moderationReason = 'Temporarily hidden.'; }));
    const state = await guest.refresh(); assert.deepEqual(state.reviews, []); assert.deepEqual(state.reviewSummaries, {});
    assert.equal((await maria.request('review', { productId: 6, rating: 5, comment: 'A new review for a hidden product.' })).status, 404);
  });
});
