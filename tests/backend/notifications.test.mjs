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

test('delivery notifications: real transitions, recipient isolation and persisted read state', { timeout: 180000 }, async t => {
  const health = await fetch(`${base}/api/index.php?action=health`).then(response => response.json());
  assert.equal(health.testing, true, 'Notifications tests require the isolated testing server.');
  execFileSync(process.env.PHP_BINARY || 'C:/xampp/php/php.exe', ['scripts/setup.php', '--reset'], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe', windowsHide: true });
  const guest = new Client(); const maria = new Client(); const seller = new Client(); const carlo = new Client(); const admin = new Client();
  await guest.refresh(); await maria.login('maria@example.com'); await seller.login('lina@example.com'); await carlo.login('carlo@example.com'); await admin.login('admin@example.com');
  let firstId; let firstReadAt;

  await t.test('historical seeded orders do not create backdated notifications', async () => {
    assert.deepEqual(maria.state.notifications, []);
    assert.deepEqual(guest.state.notifications, []);
    ok(await maria.commit('PROFILE_UPDATED', state => { state.profile.phone = '09171234567'; }));
    assert.deepEqual(maria.state.notifications, []);
  });

  await t.test('a seller packing a real item notifies only its buyer once', async () => {
    ok(await seller.commit('ORDER_ITEM_PACKED', state => { state.orders.find(order => order.id === 'BO-2026-1001').items.find(item => item.productId === 1).status = 'Packed'; }));
    await maria.refresh();
    assert.equal(maria.state.notifications.length, 1);
    const notification = maria.state.notifications[0]; firstId = notification.id;
    assert.match(firstId, /^NTF-[a-f0-9]{64}$/);
    assert.equal(notification.orderId, 'BO-2026-1001');
    assert.equal(notification.itemId, 'BO-2026-1001-item-1');
    assert.equal(notification.status, 'Packed');
    assert.equal(notification.title, 'Your bag is packed');
    assert.equal(notification.message, 'Isla Abaca Tote in order BO-2026-1001 is now Packed.');
    assert.equal(notification.readAt, null);
    assert.equal(Object.hasOwn(notification, 'userId'), false);
    assert.deepEqual((await carlo.refresh()).notifications, []);
    assert.deepEqual((await admin.refresh()).notifications, []);
    assert.deepEqual((await seller.refresh()).notifications, []);
    assert.deepEqual((await guest.refresh()).notifications, []);
    const repeated = await seller.commit('ORDER_ITEM_PACKED', () => {});
    assert.equal(repeated.status, 422);
    assert.equal((await maria.refresh()).notifications.length, 1);
  });

  await t.test('guest, CSRF and foreign-recipient updates are rejected', async () => {
    assert.equal((await guest.request('notifications-read', { all: true })).status, 401);
    assert.equal((await carlo.request('notifications-read', { id: firstId })).status, 404);
    assert.equal((await admin.request('notifications-read', { id: firstId })).status, 404);
    assert.equal((await maria.request('notifications-read', { id: firstId }, 'incorrect-token')).status, 403);
    assert.equal((await maria.request('notifications-read', { all: false })).status, 422);
    assert.equal((await maria.request('notifications-read', { all: true, id: firstId })).status, 422);
    assert.equal((await maria.request('notifications-read', { id: ['invalid'] })).status, 422);
    assert.equal((await maria.refresh()).notifications[0].readAt, null);
  });

  await t.test('reading an update persists and repeated reads leave its first timestamp unchanged', async () => {
    ok(await maria.request('notifications-read', { id: firstId, userId: 4, message: 'Forged text.' }));
    firstReadAt = maria.state.notifications[0].readAt;
    assert.equal(typeof firstReadAt, 'string');
    assert.equal(maria.state.notifications[0].message, 'Isla Abaca Tote in order BO-2026-1001 is now Packed.');
    ok(await maria.request('notifications-read', { id: firstId }));
    assert.equal((await maria.refresh()).notifications[0].readAt, firstReadAt);
    ok(await carlo.request('notifications-read', { all: true }));
    assert.deepEqual(carlo.state.notifications, []);
  });

  await t.test('shipped and delivered transitions append distinct saved updates and mark-all reads only the owner', async () => {
    ok(await seller.commit('ORDER_ITEM_SHIPPED', state => { state.orders.find(order => order.id === 'BO-2026-1001').items.find(item => item.productId === 1).status = 'Shipped'; }));
    ok(await seller.commit('ORDER_ITEM_DELIVERED', state => { state.orders.find(order => order.id === 'BO-2026-1001').items.find(item => item.productId === 1).status = 'Delivered'; }));
    await maria.refresh();
    assert.equal(maria.state.notifications.length, 3);
    assert.equal(maria.state.notifications.find(item => item.status === 'Shipped').title, 'Your bag has shipped');
    assert.equal(maria.state.notifications.find(item => item.status === 'Delivered').title, 'Your bag was delivered');
    assert.equal(maria.state.notifications.find(item => item.status === 'Packed').readAt, firstReadAt);
    assert.equal(maria.state.notifications.filter(item => !item.readAt).length, 2);
    ok(await maria.request('notifications-read', { all: true }));
    assert.equal((await maria.refresh()).notifications.filter(item => !item.readAt).length, 0);
  });
});
