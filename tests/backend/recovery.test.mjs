import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync, readdirSync, realpathSync, lstatSync, unlinkSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const base = process.env.BAGOLIYA_TEST_URL || 'http://127.0.0.1:4182';
const root = fileURLToPath(new URL('../../', import.meta.url));
const php = process.env.PHP_BINARY || 'C:/xampp/php/php.exe';
const ok = result => assert.equal(result.status, 200, JSON.stringify(result.data));

function clearIsolatedRecoveryLimits() {
  const directory = resolve(root, 'storage/recovery-limits-testing');
  if (!existsSync(directory)) return;
  const actual = realpathSync(directory); const workspace = realpathSync(root);
  if (!actual.toLowerCase().startsWith((workspace + sep).toLowerCase())) throw new Error('Recovery fixture directory leaves the test workspace.');
  for (const name of readdirSync(actual)) {
    const file = resolve(actual, name);
    if (/^[a-f0-9]{64}\.json$/.test(name) && lstatSync(file).isFile()) unlinkSync(file);
  }
}
class Client {
  cookies = new Map(); csrf = ''; state;
  async request(action = 'state', body, csrf = this.csrf) {
    const headers = { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') };
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = csrf; }
    const response = await fetch(`${base}/api/index.php?action=${action}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const cookie of response.headers.getSetCookie()) { const first = cookie.split(';')[0]; const position = first.indexOf('='); this.cookies.set(first.slice(0, position), first.slice(position + 1)); }
    const data = await response.json(); if (data.csrf) this.csrf = data.csrf; if (data.state) this.state = data.state;
    return { status: response.status, data };
  }
  async refresh() { const result = await this.request(); ok(result); return result.data.state; }
  async login(email, password = 'BagOliya2026!') { await this.refresh(); return this.request('login', { email, password }); }
}

function fixture(statement, read = false) {
  const encoded = Buffer.from(statement).toString('base64');
  const code = `require 'includes/bootstrap.php'; if(getenv('APP_ENV')!=='testing'||app_config()['db_name']!=='bagoliya_test_db')exit(9); $q=base64_decode('${encoded}'); ` + (read ? 'echo json_encode(app_db()->query($q)->fetchAll(PDO::FETCH_ASSOC));' : 'app_db()->exec($q);');
  const result = execFileSync(php, ['-r', code], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, encoding: 'utf8', windowsHide: true });
  return read ? JSON.parse(result) : undefined;
}

test('administrator-issued recovery: private requests, expiring single-use links and session revocation', { timeout: 180000 }, async t => {
  const health = await fetch(`${base}/api/index.php?action=health`).then(response => response.json());
  assert.equal(health.testing, true, 'Recovery tests require the isolated testing server.');
  execFileSync(php, ['scripts/setup.php', '--reset'], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe', windowsHide: true });
  clearIsolatedRecoveryLimits();
  const guest = new Client(); const maria = new Client(); const admin = new Client(); const resetter = new Client(); const carlo = new Client();
  await guest.refresh(); ok(await maria.login('maria@example.com')); ok(await admin.login('admin@example.com')); await resetter.refresh();
  let requestId; let token; let replacement;

  await t.test('public requests do not reveal whether an account exists or expose a token', async () => {
    const known = await guest.request('recovery-request', { email: 'maria@example.com' }); ok(known);
    const unknown = await guest.request('recovery-request', { email: 'nobody.recovery@example.com' }); ok(unknown);
    const disabled = await guest.request('recovery-request', { email: 'bea@example.com' }); ok(disabled);
    assert.equal(known.data.message, 'If this address belongs to an active account, your recovery request is ready for an administrator. Contact the administrator to verify your identity and receive a secure reset link.');
    assert.equal(unknown.data.message, known.data.message); assert.equal(disabled.data.message, known.data.message);
    assert.equal(Object.hasOwn(known.data, 'resetToken'), false); assert.deepEqual(known.data.state.recoveryRequests, []);
    ok(await guest.request('recovery-request', { email: 'maria@example.com' }));
    await admin.refresh(); assert.equal(admin.state.recoveryRequests.length, 1);
    assert.equal(admin.state.recoveryRequests[0].email, 'maria@example.com'); assert.equal(admin.state.recoveryRequests[0].status, 'Pending');
    requestId = admin.state.recoveryRequests[0].id; assert.match(requestId, /^REC-[a-f0-9]{32}$/);
    assert.deepEqual((await maria.refresh()).recoveryRequests, []);
  });

  await t.test('only administrators can issue links and the stored token is a hash', async () => {
    assert.equal((await guest.request('recovery-issue', { requestId })).status, 401);
    assert.equal((await maria.request('recovery-issue', { requestId })).status, 403);
    assert.equal((await admin.request('recovery-issue', { requestId }, 'invalid-csrf')).status, 403);
    const result = await admin.request('recovery-issue', { requestId }); ok(result); token = result.data.resetToken;
    assert.match(token, /^[a-f0-9]{64}$/); assert.equal(result.data.state.recoveryRequests[0].status, 'Issued');
    assert.equal(JSON.stringify(result.data.state).includes(token), false);
    assert.equal(Object.hasOwn(result.data.state.recoveryRequests[0], 'tokenHash'), false);
    const stored = fixture('SELECT token_hash FROM password_recovery_requests', true);
    assert.equal(stored.length, 1); assert.match(stored[0].token_hash, /^[a-f0-9]{64}$/); assert.notEqual(stored[0].token_hash, token);
  });

  await t.test('replaced, expired and malformed links cannot change a password', async () => {
    const result = await admin.request('recovery-issue', { requestId }); ok(result); replacement = result.data.resetToken;
    assert.notEqual(replacement, token);
    assert.equal((await resetter.request('recovery-reset', { token, password: 'RecoveredBuyer2026!' })).status, 422);
    fixture("UPDATE password_recovery_requests SET expires_at='2000-01-01 00:00:00' WHERE status='Issued'");
    assert.equal((await resetter.request('recovery-reset', { token: replacement, password: 'RecoveredBuyer2026!' })).status, 422);
    assert.equal((await resetter.request('recovery-reset', { token: 'invalid', password: 'RecoveredBuyer2026!' })).status, 422);
    await admin.refresh(); assert.equal(admin.state.recoveryRequests[0].status, 'Expired');
    const fresh = await admin.request('recovery-issue', { requestId }); ok(fresh); replacement = fresh.data.resetToken;
    assert.equal((await resetter.request('recovery-reset', { token: replacement, password: 'short' })).status, 422);
    assert.equal((await resetter.request('recovery-reset', { token: replacement, password: 'RecoveredBuyer2026!' }, 'invalid-csrf')).status, 403);
  });

  await t.test('a valid reset changes only its account, revokes old sessions and consumes the token once', async () => {
    const result = await resetter.request('recovery-reset', { token: replacement, password: 'RecoveredBuyer2026!', userId: 4 }); ok(result);
    assert.equal(result.data.message, 'Your password has been reset. Sign in with your new password.');
    assert.equal(result.data.state.session, null);
    assert.equal((await maria.refresh()).session, null);
    assert.equal((await resetter.request('recovery-reset', { token: replacement, password: 'AnotherBuyer2026!' })).status, 422);
    assert.equal((await maria.login('maria@example.com', 'BagOliya2026!')).status, 401);
    ok(await maria.login('maria@example.com', 'RecoveredBuyer2026!'));
    ok(await carlo.login('carlo@example.com'));
    await admin.refresh(); assert.equal(admin.state.session.role, 'Administrator');
    assert.equal(admin.state.recoveryRequests[0].status, 'Completed'); assert.notEqual(admin.state.recoveryRequests[0].usedAt, '');
    assert.deepEqual(fixture('SELECT token_hash FROM password_recovery_requests', true), [{ token_hash: null }]);
  });

  await t.test('a normal password change invalidates an outstanding reset link while preserving its caller session', async () => {
    ok(await guest.request('recovery-request', { email: 'maria@example.com' }));
    await admin.refresh();
    const pending = admin.state.recoveryRequests.find(request => request.status === 'Pending');
    assert.equal(pending.email, 'maria@example.com');
    const issued = await admin.request('recovery-issue', { requestId: pending.id }); ok(issued);
    ok(await maria.request('password', { currentPassword: 'RecoveredBuyer2026!', password: 'RecoveredAgain2026!' }));
    assert.equal(maria.state.session.role, 'Customer');
    assert.equal((await resetter.request('recovery-reset', { token: issued.data.resetToken, password: 'StaleReset2026!' })).status, 422);
    await admin.refresh();
    assert.equal(admin.state.recoveryRequests.find(request => request.id === pending.id).status, 'Superseded');
    ok(await maria.login('maria@example.com', 'RecoveredAgain2026!'));
  });

  await t.test('an unpurchased customer with recovery history cannot be hard-deleted', async () => {
    const account = new Client(); await account.refresh();
    ok(await account.request('register', { name: 'Recovery History Buyer', email: 'recovery.history@example.com', password: 'RecoveryHistory2026!' }));
    assert.equal(account.state.session.userId, 11);
    assert.deepEqual(account.state.orders, []);
    assert.deepEqual(account.state.applications, []);
    ok(await account.request('recovery-request', { email: 'recovery.history@example.com' }));
    await admin.refresh();
    assert.equal(admin.state.recoveryRequests.find(request => request.userId === 11).status, 'Pending');
    assert.equal(Object.hasOwn(admin.state, 'accountRecoveryReferences'), false);
    const state = structuredClone(admin.state);
    state.users = state.users.filter(user => user.id !== 11);
    const result = await admin.request('commit', { command: 'USER_DELETED', revision: admin.state.revision, state });
    assert.equal(result.status, 422);
    assert.equal(result.data.error, 'This account has review or recovery history. Disable it instead of deleting it.');
    await admin.refresh();
    assert.equal(admin.state.users.find(user => user.id === 11).email, 'recovery.history@example.com');
    assert.deepEqual(fixture('SELECT email, status FROM users WHERE id = 11', true), [{ email: 'recovery.history@example.com', status: 'Active' }]);
  });
});
