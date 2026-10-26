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
}

test('review moderation: authorization, retained text, public ratings and restoration', { timeout: 180000 }, async t => {
  const health = await fetch(`${base}/api/index.php?action=health`).then(response => response.json());
  assert.equal(health.testing, true, 'Review moderation tests require an isolated testing server.');
  execFileSync(process.env.PHP_BINARY || 'C:/xampp/php/php.exe', ['scripts/setup.php', '--reset'], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe', windowsHide: true });
  const guest = new Client(); const maria = new Client(); const carlo = new Client(); const seller = new Client(); const admin = new Client();
  await guest.refresh(); await maria.login('maria@example.com'); await carlo.login('carlo@example.com'); await seller.login('lina@example.com'); await admin.login('admin@example.com');
  ok(await maria.request('review', { productId: 6, rating: 5, comment: 'A lovely everyday bag with careful stitching.' }));
  const reviewId = maria.state.reviews[0].id;

  await t.test('only an administrator can moderate and a complete reason is required', async () => {
    assert.equal((await guest.request('review-moderate', { reviewId, hidden: true, reason: 'This review includes promotional content.' })).status, 401);
    assert.equal((await maria.request('review-moderate', { reviewId, hidden: true, reason: 'This review includes promotional content.' })).status, 403);
    assert.equal((await seller.request('review-moderate', { reviewId, hidden: true, reason: 'This review includes promotional content.' })).status, 403);
    assert.equal((await admin.request('review-moderate', { reviewId, hidden: true, reason: 'This review includes promotional content.' }, 'incorrect-token')).status, 403);
    assert.equal((await admin.request('review-moderate', { reviewId, hidden: true, reason: 'Short' })).status, 422);
    assert.equal((await admin.request('review-moderate', { reviewId, hidden: 'true', reason: 'This review includes promotional content.' })).status, 422);
    assert.equal((await admin.request('review-moderate', { reviewId: 'REV-00000000000000000000000000000000', hidden: true, reason: 'This review includes promotional content.' })).status, 404);
    assert.equal((await guest.refresh()).reviews.length, 1);
  });

  await t.test('hiding removes public text and ratings while retaining owner status and the reason', async () => {
    ok(await admin.request('review-moderate', { reviewId, hidden: true, reason: 'This review includes promotional content.' }));
    assert.equal(admin.state.reviews[0].hidden, true);
    assert.equal(admin.state.reviews[0].comment, 'A lovely everyday bag with careful stitching.');
    assert.equal(admin.state.reviews[0].moderationReason, 'This review includes promotional content.');
    assert.equal(admin.state.reviewModerationHistory.length, 1);
    assert.equal(admin.state.reviewModerationHistory[0].comment, 'A lovely everyday bag with careful stitching.');
    assert.equal(admin.state.reviewModerationHistory[0].rating, 5);
    assert.equal(admin.state.reviewModerationHistory[0].moderatedBy, 3);
    assert.equal(admin.state.logs[0].action, 'REVIEW_HIDDEN');
    assert.deepEqual((await guest.refresh()).reviews, []);
    assert.deepEqual(guest.state.reviewSummaries, {});
    assert.deepEqual(guest.state.reviewModerationHistory || [], []);
    assert.deepEqual((await carlo.refresh()).reviews, []);
    const own = (await maria.refresh()).reviews[0];
    assert.equal(own.isOwn, true); assert.equal(own.hidden, true);
    assert.equal(own.moderationReason, 'This review includes promotional content.');
    assert.equal(Object.hasOwn(own, 'moderatedBy'), false);
    assert.equal((await admin.request('review-moderate', { reviewId, hidden: true, reason: 'A duplicate hidden decision should not add history.' })).status, 409);
  });

  await t.test('an owner edit cannot restore visibility or rewrite moderation history', async () => {
    ok(await maria.request('review', { productId: 6, rating: 4, comment: 'The stitching is lovely and the bag holds my everyday essentials.' }));
    assert.equal(maria.state.reviews[0].hidden, true);
    assert.deepEqual((await guest.refresh()).reviews, []);
    const current = await admin.refresh();
    assert.equal(current.reviews[0].comment, 'The stitching is lovely and the bag holds my everyday essentials.');
    assert.equal(current.reviewModerationHistory.length, 1);
    assert.equal(current.reviewModerationHistory[0].comment, 'A lovely everyday bag with careful stitching.');
    assert.equal(current.reviewModerationHistory[0].rating, 5);
  });

  await t.test('restoring returns the edited rating and preserves both audit decisions', async () => {
    ok(await admin.request('review-moderate', { reviewId, hidden: false, reason: 'The customer revised this review to follow our guidelines.' }));
    assert.equal(admin.state.reviews[0].hidden, false);
    assert.equal(admin.state.reviewModerationHistory.length, 2);
    assert.equal(admin.state.reviewModerationHistory[0].hidden, false);
    assert.equal(admin.state.reviewModerationHistory[0].rating, 4);
    assert.equal(admin.state.reviewModerationHistory[1].hidden, true);
    assert.equal(admin.state.reviewModerationHistory[1].comment, 'A lovely everyday bag with careful stitching.');
    assert.equal(admin.state.logs[0].action, 'REVIEW_RESTORED');
    const visible = (await guest.refresh()).reviews;
    assert.equal(visible.length, 1); assert.equal(visible[0].rating, 4);
    assert.equal(visible[0].comment, 'The stitching is lovely and the bag holds my everyday essentials.');
    assert.deepEqual(guest.state.reviewSummaries['6'], { count: 1, average: 4 });
    assert.equal(Object.hasOwn(visible[0], 'moderationReason'), false);
    assert.deepEqual(guest.state.reviewModerationHistory || [], []);
  });
});
