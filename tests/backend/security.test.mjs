import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
const base = process.env.BAGOLIYA_TEST_URL || 'http://127.0.0.1:4182';
class Client {
  cookie = ''; csrf = '';
  async request(action = 'state', body, extra = {}) {
    const headers = { Cookie: this.cookie, ...extra };
    if (body !== undefined) { headers['Content-Type'] ??= 'application/json'; headers['X-CSRF-Token'] = this.csrf; }
    const response = await fetch(`${base}/api/index.php?action=${action}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    for (const cookie of response.headers.getSetCookie()) if (cookie.startsWith('bagoliya_test_session=')) this.cookie = cookie.split(';')[0];
    const data = await response.json(); if (data.csrf) this.csrf = data.csrf;
    return { response, data };
  }
}
test('API security: sessions, forwarded-header trust, request boundaries and persistent throttles', { timeout:120000 }, async (t) => {
  assert.equal((await (await fetch(`${base}/api/index.php?action=health`)).json()).testing, true, 'Security checks require the isolated test server.');
  const client = new Client();
  await t.test('untrusted forwarded HTTPS cannot change the session cookie policy', async () => {
    const { response } = await client.request('state', undefined, { 'X-Forwarded-Proto':'https', 'CF-Connecting-IP':'203.0.113.77' });
    assert.equal(response.status,200);
    const cookie = response.headers.getSetCookie().find((value)=>value.startsWith('bagoliya_test_session='));
    assert.match(cookie,/HttpOnly/i); assert.match(cookie,/SameSite=Lax/i); assert.doesNotMatch(cookie,/;\s*Secure(?:;|$)/i);
  });
  await t.test('mutations reject cross-site fetches and non-JSON/object bodies before persistence', async () => {
    assert.equal((await client.request('logout',{}, { 'Sec-Fetch-Site':'cross-site' })).response.status,403);
    assert.equal((await client.request('logout',{}, { 'Content-Type':'text/plain' })).response.status,415);
    assert.equal((await client.request('logout',[])).response.status,400);
  });
  await t.test('authenticated idle expiry clears private projection and rotates CSRF', async () => {
    const result = await client.request('login',{email:'maria@example.com',password:'BagOliya2026!'});
    assert.equal(result.response.status,200); const before = client.csrf;
    const id = client.cookie.slice('bagoliya_test_session='.length);
    assert.match(id,/^[a-zA-Z0-9,-]+$/);
    const path = fileURLToPath(new URL(`../../storage/sessions-testing/sess_${id}`,import.meta.url));
    const record = readFileSync(path,'utf8'); assert.match(record,/last_seen_at\|i:\d+;/);
    writeFileSync(path,record.replace(/last_seen_at\|i:\d+;/,'last_seen_at|i:1;'));
    const expired = await client.request();
    assert.equal(expired.response.status,200); assert.equal(expired.data.state.session,null);
    assert.deepEqual(expired.data.state.orders,[]); assert.deepEqual(expired.data.state.users,[]);
    assert.notEqual(client.csrf,before);
    assert.equal((await client.request('lists',{cart:[],savedIds:[]})).response.status,401);
  });
  await t.test('failed sign-in limit survives a fresh session and forged client headers', async () => {
    const email = `security-fixture-${randomUUID()}@example.invalid`;
    for (let i=0;i<10;i++) assert.equal((await client.request('login',{email,password:'Incorrect2026!'})).response.status,401);
    const other = new Client(); await other.request();
    const denied = await other.request('login',{email:email.toUpperCase(),password:'Incorrect2026!'}, {'CF-Connecting-IP':'198.51.100.200'});
    assert.equal(denied.response.status,429); assert.match(denied.response.headers.get('retry-after'),/^\d+$/);
  });
});
