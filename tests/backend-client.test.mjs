import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as tick } from 'node:timers/promises';

const empty = { cart: [], savedIds: [] };
const reply = (lists) => ({ state: { revision: 1, session: { role: 'Customer', userId: 1 } }, lists, csrf: 'client-test-token' });
let instance = 0;

// Exercise the real adapter with controlled HTTP completion order, without a
// browser, database, or fake replacement for the adapter's queue/accept logic.
async function client(t) {
  const keys = ['window', 'document', 'fetch', 'BroadcastChannel', 'CustomEvent'];
  const originals = new Map(keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const requests = [];
  const events = [];
  globalThis.window = { location: { assign() {}, replace() {} }, addEventListener() {}, dispatchEvent(event) { events.push(event); } };
  globalThis.document = { body: { dataset: { page: 'catalog' } } };
  globalThis.BroadcastChannel = class { postMessage() {} close() {} };
  globalThis.CustomEvent = class extends Event { constructor(type, options = {}) { super(type); this.detail = options.detail; } };
  let initial = true;
  globalThis.fetch = (url, options) => {
    if (initial) {
      initial = false;
      return Promise.resolve({ ok: true, status: 200, json: async () => reply(empty) });
    }
    let resolve;
    let reject;
    const promise = new Promise((resolveRequest, rejectRequest) => { resolve = resolveRequest; reject = rejectRequest; });
    options.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    requests.push({
      action: new URL(url, 'http://client.test/').searchParams.get('action'),
      body: options.body ? JSON.parse(options.body) : null,
      headers: { ...options.headers },
      respond(lists, state = {}, csrf = 'client-test-token') { resolve({ ok: true, status: 200, json: async () => ({ ...reply(lists), state: { ...reply(lists).state, ...state }, csrf }) }); },
      httpError(status, error) { resolve({ ok: false, status, json: async () => ({ error }) }); },
      reject(message) { reject(new Error(message)); },
    });
    return promise;
  };
  const adapter = await import(`../assets/js/backend.js?client-regression=${++instance}`);
  return { adapter, requests, events };
}

test('queued cart and wishlist saves retain newer edits through intermediate responses', async (t) => {
  const { adapter, requests } = await client(t);
  const first = adapter.saveLists({ cart: [{ id: 1, quantity: 1 }], savedIds: [2] });
  const second = adapter.saveLists({ cart: [{ id: 1, quantity: 2 }], savedIds: [2, 7] });
  await tick();
  assert.equal(requests.length, 1);
  requests[0].respond({ cart: [{ id: 1, quantity: 1 }], savedIds: [2] });
  assert.equal(await first, true);
  await tick();
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 1, quantity: 2 }], savedIds: [2, 7] });

  // Simulate another Add click based on the adapter's currently visible bag.
  const next = adapter.readLists();
  next.cart[0].quantity += 1;
  next.savedIds = [7];
  const third = adapter.saveLists(next);
  requests[1].respond({ cart: [{ id: 1, quantity: 2 }], savedIds: [2, 7] });
  assert.equal(await second, true);
  await tick();
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 1, quantity: 3 }], savedIds: [7] });
  assert.deepEqual(requests[2].body, { cart: [{ id: 1, quantity: 3 }], savedIds: [7] });
  requests[2].respond({ cart: [{ id: 1, quantity: 3 }], savedIds: [7] });
  assert.equal(await third, true);
  assert.equal(await adapter.flushLists(), true);
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 1, quantity: 3 }], savedIds: [7] });
});

test('overlapping refresh triggers share one server read', async (t) => {
  const { adapter, requests } = await client(t);
  const first = adapter.refreshBackend();
  const second = adapter.refreshBackend();
  assert.equal(requests.length, 1);
  requests[0].respond(empty);
  await Promise.all([first, second]);
});

test('sign-in recovers an expired form session once using a fresh CSRF token', async (t) => {
  const { adapter, requests } = await client(t);
  const login = adapter.requestApi('login', { email: 'buyer@example.com', password: 'Fixture2026!' });
  const outcome = login.then(result => ({ result }), error => ({ error }));
  requests[0].httpError(403, 'Your session changed. Refresh the page and try again.');
  await tick();
  assert.equal(requests[1]?.action, 'state');
  requests[1].respond(empty, { session: null }, 'fresh-form-token');
  await tick();
  assert.equal(requests[2].action, 'login');
  assert.equal(requests[2].headers['X-CSRF-Token'], 'fresh-form-token');
  assert.deepEqual(requests[2].body, { email: 'buyer@example.com', password: 'Fixture2026!' });
  requests[2].respond(empty, { revision: 2, session: { role: 'Customer', userId: 7 } }, 'signed-in-token');
  assert.equal((await outcome).error, undefined);
  assert.deepEqual(adapter.backendState().session, { role: 'Customer', userId: 7 });
  assert.equal(requests.length, 3);
});

test('sign-in does not retry incorrect credentials or a disabled account', async (t) => {
  const { adapter, requests } = await client(t);
  const wrongPassword = adapter.requestApi('login', { email: 'buyer@example.com', password: 'Wrong2026!' });
  const wrongOutcome = assert.rejects(wrongPassword, /Email or password is incorrect/);
  requests[0].httpError(401, 'Email or password is incorrect.');
  await wrongOutcome;
  const disabled = adapter.requestApi('login', { email: 'buyer@example.com', password: 'Fixture2026!' });
  const disabledOutcome = assert.rejects(disabled, /account is disabled/);
  await tick();
  requests[1].httpError(403, 'This account is disabled. Please contact the administrator.');
  await disabledOutcome;
  assert.equal(requests.length, 2);
});

test('sign-in stops if session recovery is rejected a second time', async (t) => {
  const { adapter, requests } = await client(t);
  const login = adapter.requestApi('login', { email: 'buyer@example.com', password: 'Fixture2026!' });
  const outcome = login.then(result => ({ result }), error => ({ error }));
  requests[0].httpError(403, 'Your session changed. Refresh the page and try again.');
  await tick();
  assert.equal(requests[1]?.action, 'state');
  requests[1].respond(empty, { session: null }, 'fresh-form-token');
  await tick();
  requests[2].httpError(403, 'Your session changed. Refresh the page and try again.');
  assert.equal((await outcome).error.status, 403);
  await tick();
  assert.equal(requests.length, 3);
});

test('a delayed older state cannot replace a confirmed newer revision', async (t) => {
  const { adapter, requests } = await client(t);
  const oldRefresh = adapter.refreshBackend();
  const save = adapter.requestApi('commit', { revision: 1, command: 'PROFILE_UPDATED' });
  requests[1].respond(empty, { revision: 2, profile: { name: 'Updated name' } });
  await save;
  requests[0].respond(empty, { revision: 1, profile: { name: 'Old name' } });
  await oldRefresh;
  assert.equal(adapter.backendState().revision, 2);
  assert.equal(adapter.backendState().profile.name, 'Updated name');
});

test('network failures explain connection recovery without exposing local setup details', async (t) => {
  const { adapter, requests } = await client(t);
  const request = adapter.requestApi('state');
  requests[0].reject('Failed to fetch');
  await assert.rejects(request, /connection|connect/i);
});

test('a committed revision wins over an older read that began after the write', async (t) => {
  const { adapter, requests } = await client(t);
  const save = adapter.requestApi('commit', { revision: 1, command: 'PROFILE_UPDATED' });
  const refresh = adapter.refreshBackend();
  requests[1].respond(empty, { revision: 1, profile: { name: 'Old name' } });
  await refresh;
  requests[0].respond(empty, { revision: 2, profile: { name: 'Updated name' } });
  await save;
  assert.equal(adapter.backendState().revision, 2);
  assert.equal(adapter.backendState().profile.name, 'Updated name');
});

test('a stalled mutation times out once and asks for confirmation before retrying', async (t) => {
  const { adapter, requests } = await client(t);
  await assert.rejects(adapter.requestApi('commit', { revision: 1 }, { timeoutMs: 20 }), /Refresh to check whether your change was saved/);
  assert.equal(requests.length, 1);
});

test('a response from before sign-in cannot restore the previous account even with a higher revision', async (t) => {
  const { adapter, requests } = await client(t);
  const oldRefresh = adapter.refreshBackend();
  const login = adapter.requestApi('login', { email: 'other@example.com', password: 'Fixture2026!' });
  requests[1].respond(empty, { revision: 2, session: { role: 'Customer', userId: 7 } });
  await login;
  requests[0].respond(empty, { revision: 99, session: { role: 'Customer', userId: 1 } });
  await assert.rejects(oldRefresh, /Your session changed/);
  assert.deepEqual(adapter.backendState().session, { role: 'Customer', userId: 7 });
  assert.equal(adapter.backendState().revision, 2);
});

test('sign-in replaces an older identity even when a prior read observed a newer global revision', async (t) => {
  const { adapter, requests } = await client(t);
  const login = adapter.requestApi('login', {});
  const oldRefresh = adapter.refreshBackend();
  requests[1].respond(empty, { revision: 99 });
  await oldRefresh;
  requests[0].respond({ cart: [], savedIds: [3] }, { revision: 2, session: { role: 'Customer', userId: 7 } });
  await login;
  assert.deepEqual(adapter.backendState().session, { role: 'Customer', userId: 7 });
  assert.deepEqual(adapter.readLists(), { cart: [], savedIds: [3] });
});

test('an account switch cancels queued bag intents from the previous account', async (t) => {
  const { adapter, requests } = await client(t);
  const first = adapter.saveLists({ cart: [{ id: 1, quantity: 1 }], savedIds: [] });
  const second = adapter.saveLists({ cart: [{ id: 1, quantity: 2 }], savedIds: [] });
  await tick();
  const login = adapter.requestApi('login', {});
  requests[1].respond({ cart: [], savedIds: [3] }, { revision: 2, session: { role: 'Customer', userId: 7 } });
  await login;
  requests[0].respond({ cart: [{ id: 1, quantity: 1 }], savedIds: [] });
  assert.equal(await first, false); assert.equal(await second, false);
  assert.equal(requests.length, 2);
  assert.deepEqual(adapter.readLists(), { cart: [], savedIds: [3] });
});

test('session-changing requests wait for password rotation before sending logout', async (t) => {
  const { adapter, requests } = await client(t);
  const password = adapter.requestApi('password', { currentPassword: 'Fixture2026!', password: 'UpdatedFixture2026!' });
  const logout = adapter.requestApi('logout', {});
  // Observe the outcome immediately so the deliberately failing baseline still
  // drains both requests and cannot leave an unhandled promise or timeout.
  const logoutOutcome = logout.then(() => ({ ok: true }), (error) => ({ ok: false, error }));
  await tick();
  const sentBeforePasswordFinished = requests.length;
  assert.equal(requests[0].action, 'password');
  assert.equal(requests[0].headers['X-CSRF-Token'], 'client-test-token');
  requests[0].respond(empty, { revision: 2 }, 'password-rotated-token');
  await password;
  await tick();
  const logoutRequest = requests.find((request) => request.action === 'logout');
  assert.ok(logoutRequest);
  logoutRequest.respond(empty, { revision: 3, session: null }, 'logout-rotated-token');
  const outcome = await logoutOutcome;
  assert.equal(sentBeforePasswordFinished, 1, 'Logout must wait until the password request settles.');
  assert.equal(logoutRequest.headers['X-CSRF-Token'], 'password-rotated-token');
  assert.equal(outcome.ok, true, outcome.error?.message);
  assert.equal(adapter.backendState().session, null);
  assert.deepEqual(adapter.readLists(), { cart: [], savedIds: [] });
});

test('failed session-changing requests release the queue for a successful logout', async (t) => {
  const { adapter, requests } = await client(t);
  const password = adapter.requestApi('password', { currentPassword: 'Fixture2026!', password: 'UpdatedFixture2026!' });
  const failure = assert.rejects(password, /Password update rejected/);
  const logout = adapter.requestApi('logout', {});
  await tick();
  const sentBeforePasswordFinished = requests.length;
  requests[0].reject('Password update rejected.');
  await failure;
  await tick();
  const logoutRequest = requests.find((request) => request.action === 'logout');
  assert.ok(logoutRequest);
  logoutRequest.respond(empty, { revision: 2, session: null });
  await logout;
  assert.equal(sentBeforePasswordFinished, 1, 'A failed password update must still run before the queued logout.');
  assert.equal(logoutRequest.headers['X-CSRF-Token'], 'client-test-token');
  assert.equal(adapter.backendState().session, null);
});

test('a state refresh cannot replace an account bag while its edits are queued', async (t) => {
  const { adapter, requests } = await client(t);
  const save = adapter.saveLists({ cart: [{ id: 2, quantity: 2 }], savedIds: [7] });
  await tick();
  const refresh = adapter.refreshBackend();
  requests[1].respond({ cart: [], savedIds: [] });
  await refresh;
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 2, quantity: 2 }], savedIds: [7] });
  const delayedRefresh = adapter.refreshBackend();
  requests[0].respond({ cart: [{ id: 2, quantity: 2 }], savedIds: [7] });
  assert.equal(await save, true);
  assert.equal(await adapter.flushLists(), true);
  requests[2].respond({ cart: [], savedIds: [] });
  await delayedRefresh;
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 2, quantity: 2 }], savedIds: [7] });
});

test('a refresh begun before an edit cannot restore its old lists after the save finishes', async (t) => {
  const { adapter, requests } = await client(t);
  const oldRefresh = adapter.refreshBackend();
  const save = adapter.saveLists({ cart: [{ id: 2, quantity: 1 }], savedIds: [2, 7] });
  await tick();
  requests[1].respond({ cart: [{ id: 2, quantity: 1 }], savedIds: [2, 7] });
  assert.equal(await save, true);
  requests[0].respond({ cart: [], savedIds: [] });
  await oldRefresh;
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 2, quantity: 1 }], savedIds: [2, 7] });
});

test('an earlier failed save refreshes without discarding a newer cart or wishlist intent', async (t) => {
  const { adapter, requests, events } = await client(t);
  const first = adapter.saveLists({ cart: [{ id: 1, quantity: 1 }], savedIds: [2] });
  const second = adapter.saveLists({ cart: [{ id: 1, quantity: 2 }], savedIds: [7] });
  await tick();
  requests[0].reject('The first bag save failed.');
  await tick();
  assert.equal(requests[1].action, 'state');
  requests[1].respond({ cart: [], savedIds: [] });
  assert.equal(await first, false);
  await tick();
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 1, quantity: 2 }], savedIds: [7] });
  assert.deepEqual(requests[2].body, { cart: [{ id: 1, quantity: 2 }], savedIds: [7] });
  assert.equal(events[1].type, 'bagoliya:server-error');
  requests[2].respond({ cart: [{ id: 1, quantity: 2 }], savedIds: [7] });
  assert.equal(await second, true);
  assert.equal(await adapter.flushLists(), true);
});

test('a final failed save restores confirmed lists even if recovery refresh fails, then permits retry', async (t) => {
  const { adapter, requests } = await client(t);
  const first = adapter.saveLists({ cart: [{ id: 1, quantity: 1 }], savedIds: [2] });
  await tick();
  requests[0].respond({ cart: [{ id: 1, quantity: 1 }], savedIds: [2] });
  assert.equal(await first, true);

  const failed = adapter.saveLists({ cart: [{ id: 1, quantity: 2 }], savedIds: [7] });
  await tick();
  requests[1].reject('The bag save failed.');
  await tick();
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 1, quantity: 1 }], savedIds: [2] });
  requests[2].reject('The recovery connection failed.');
  assert.equal(await failed, false);
  assert.equal(await adapter.flushLists(), false);
  assert.equal(adapter.getSaveError(), 'The bag save failed.');
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 1, quantity: 1 }], savedIds: [2] });

  const retry = adapter.saveLists({ cart: [{ id: 1, quantity: 3 }], savedIds: [2, 7] });
  await tick();
  requests[3].respond({ cart: [{ id: 1, quantity: 3 }], savedIds: [2, 7] });
  assert.equal(await retry, true);
  assert.equal(await adapter.flushLists(), true);
  assert.deepEqual(adapter.readLists(), { cart: [{ id: 1, quantity: 3 }], savedIds: [2, 7] });
});
