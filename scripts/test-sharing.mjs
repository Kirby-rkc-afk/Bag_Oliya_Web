// Dedicated-origin checks. Every mutation is confined to bagoliya_test_db.
import assert from 'node:assert/strict';
import { fork, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
const port = 4184;
const base = `http://127.0.0.1:${port}`;
const env = { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db', APP_SHARE_MODE: '1', APP_TRUSTED_PROXY_IPS: '127.0.0.1', APP_SHARE_USER: 'fixture-reviewer', APP_SHARE_PASSWORD: 'IsolatedPreview2026!' };
const authorization = `Basic ${Buffer.from('fixture-reviewer:IsolatedPreview2026!').toString('base64')}`;
const checks = [];
let server;
let diagnostics = '';
let launcherReady = false;
async function check(name, run) { await run(); checks.push({ name, passed: true }); console.log(`PASS ${name}`); }
async function request(path, { headers = {}, ...options } = {}) {
  return fetch(`${base}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(10000), ...options, headers: { Authorization: authorization, ...headers } });
}
try {
  const occupied = await new Promise(resolve => {
    const socket = createConnection({ host: '127.0.0.1', port });
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
  });
  assert.equal(occupied, false, 'Port 4184 must be free; never stop an unrelated server.');
  const setup = spawnSync(php, ['scripts/setup.php', '--reset'], { cwd: root, env, encoding: 'utf8', windowsHide: true });
  if (setup.error || setup.status !== 0) throw new Error(setup.stderr || setup.error?.message || 'Isolated setup failed.');
  server = fork(fileURLToPath(new URL('./share.mjs', import.meta.url)), ['--origin-only'], { cwd: root, env: { ...env, SHARE_PORT: String(port), PHP_BINARY: php }, windowsHide: true, silent: true });
  server.stdout.on('data', data => { diagnostics = (diagnostics + data.toString()).slice(-20000); launcherReady = diagnostics.includes('Local sharing origin:'); });
  server.stderr.on('data', data => { diagnostics = (diagnostics + data.toString()).slice(-20000); });
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error('The isolated sharing origin stopped before startup.');
    try { if ((await request('/api/index.php?action=health')).ok && launcherReady) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(ready, true);
  await check('sharing health confirms isolated database', async () => {
    assert.deepEqual(await (await request('/api/index.php?action=health')).json(), { ready: true, testing: true });
  });
  await check('anonymous page, API and image requests require preview credentials', async () => {
    for (const path of ['/index.php', '/api/index.php?action=state', '/assets/images/catalog-bags.webp']) {
      const response = await request(path, { headers: { Authorization: '' } });
      assert.equal(response.status, 401); assert.match(response.headers.get('www-authenticate'), /^Basic /);
      assert.match(response.headers.get('cache-control'), /private.*no-store/);
    }
  });
  await check('incorrect preview credentials fail closed', async () => {
    assert.equal((await request('/index.php', { headers: { Authorization: 'Basic Zm9vOmJhcg==' } })).status, 401);
  });
  await check('authorized HTML preserves origin-only form and module URLs', async () => {
    const response = await request('/index.php'); const html = await response.text();
    assert.equal(response.status, 200); assert.match(response.headers.get('cache-control'), /no-store/);
    assert.match(html, /hero-bags\.webp/); assert.match(html, /rel="modulepreload"/);
    assert.doesNotMatch(html, /http:\/\/localhost/);
    assert.match(response.headers.get('content-security-policy'), /script-src 'self';/);
    assert.match(response.headers.get('content-security-policy'), /object-src 'none'/);
  });
  let etag;
  await check('text assets compress and remain private while gated', async () => {
    const response = await request('/assets/js/backend.js', { headers: { 'Accept-Encoding': 'gzip' } });
    assert.equal(response.status, 200); assert.equal(response.headers.get('content-encoding'), 'gzip');
    assert.match(response.headers.get('vary'), /Accept-Encoding/);
    assert.match(response.headers.get('cache-control'), /private, max-age=0, must-revalidate/);
    const text = await response.text(); assert.match(text, /export (?:async )?function requestApi/);
    assert.ok(Number(response.headers.get('content-length')) < Buffer.byteLength(text));
    etag = response.headers.get('etag'); assert.ok(etag);
  });
  await check('conditional asset reads require authentication before 304', async () => {
    const headers = { 'Accept-Encoding': 'gzip', 'If-None-Match': etag };
    assert.equal((await request('/assets/js/backend.js', { headers })).status, 304);
    assert.equal((await request('/assets/js/backend.js', { headers: { ...headers, Authorization: '' } })).status, 401);
  });
  await check('image delivery is private and the compressed sprite is under 400 KB', async () => {
    const response = await request('/assets/images/catalog-bags.webp');
    assert.equal(response.status, 200); assert.match(response.headers.get('cache-control'), /^private,/);
    assert.equal(response.headers.get('content-type'), 'image/webp');
    assert.ok((await response.arrayBuffer()).byteLength < 400000);
  });
  await check('private files and non-asset extensions stay inaccessible', async () => {
    for (const path of ['/config/example.php', '/docs/checkpoint.md', '/storage/sessions-testing/', '/phpmyadmin/', '/assets/js/backend.php', '/api/assets.php?file=../config/example.php']) assert.equal((await request(path)).status, 404);
  });
  let cookie; let csrf;
  const forwarded = { 'X-Forwarded-Proto': 'https', 'CF-Connecting-IP': '203.0.113.101' };
  await check('trusted tunnel HTTPS sets Secure HttpOnly SameSite cookies', async () => {
    const response = await request('/api/index.php?action=state', { headers: forwarded });
    const setCookie = response.headers.getSetCookie().find(value => value.startsWith('bagoliya_test_session='));
    assert.match(setCookie, /;\s*Secure(?:;|$)/i); assert.match(setCookie, /HttpOnly/i); assert.match(setCookie, /SameSite=Lax/i);
    cookie = setCookie.split(';')[0]; const data = await response.json(); csrf = data.csrf;
    assert.equal(data.state.session, null); assert.deepEqual(data.state.orders, []); assert.deepEqual(data.state.users, []);
  });
  await check('application login remains separate from preview authentication', async () => {
    const response = await request('/api/index.php?action=login', { method: 'POST', headers: { ...forwarded, Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ email: 'maria@example.com', password: 'BagOliya2026!' }) });
    assert.equal(response.status, 200); const data = await response.json(); assert.deepEqual(data.state.session, { role: 'Customer', userId: 1 });
    cookie = response.headers.getSetCookie().find(value => value.startsWith('bagoliya_test_session=')).split(';')[0];
    assert.notEqual(data.csrf, csrf); csrf = data.csrf;
  });
  await check('customer access is guarded before administrator markup', async () => {
    const response = await request('/admin.php', { headers: { ...forwarded, Cookie: cookie } });
    assert.equal(response.status, 302); assert.equal(response.headers.get('location'), 'access-denied.php');
    assert.doesNotMatch(await response.text(), /admin-app/);
  });
  await check('cross-site mutation is denied behind the trusted proxy', async () => {
    const response = await request('/api/index.php?action=logout', { method: 'POST', headers: { ...forwarded, Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, 'Sec-Fetch-Site': 'cross-site' }, body: '{}' });
    assert.equal(response.status, 403);
  });
} catch (error) { console.error(error); console.error(diagnostics); process.exitCode = 1; }
finally {
  if (server && server.exitCode === null) {
    const closed = new Promise(resolve => server.once('close', resolve));
    if (server.connected) server.send('stop', () => {}); else server.kill();
    await closed;
  }
  const released = !server || await new Promise(resolve => {
    const socket = createConnection({ host: '127.0.0.1', port });
    socket.once('connect', () => { socket.destroy(); resolve(false); }); socket.once('error', () => resolve(true));
  });
  if (!released) { console.error('The owned sharing origin did not stop.'); process.exitCode = 1; }
  else if (server && !process.exitCode) { checks.push({ name: 'launcher cleanup stops its owned PHP origin', passed: true }); }
  mkdirSync(new URL('../artifacts/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../artifacts/sharing-local-verification.json', import.meta.url), JSON.stringify({ timestamp: new Date().toISOString(), passed: !process.exitCode, actualLauncher: true, publicTunnelStarted: false, environment: 'testing', database: 'bagoliya_test_db', checks, ownedServerStopped: released }, null, 2));
  console.log(`${checks.length} sharing-origin checks passed.`);
}
