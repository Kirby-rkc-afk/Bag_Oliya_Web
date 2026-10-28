import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const base = process.env.BAGOLIYA_TEST_URL || 'http://127.0.0.1:4182';
const root = fileURLToPath(new URL('../../', import.meta.url));
const password = process.env.APP_SEED_PASSWORD || 'BagOliya2026!';

class Client {
  constructor(email) {
    this.email = email;
    this.cookies = new Map();
    this.csrf = '';
    this.state = null;
    this.lists = null;
  }

  async request(action = 'state', body, csrf = this.csrf) {
    const headers = { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      headers['X-CSRF-Token'] = csrf;
    }
    const response = await fetch(`${base}/api/index.php?action=${action}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual'
    });
    for (const cookie of response.headers.getSetCookie?.() || []) {
      const first = cookie.split(';')[0];
      const position = first.indexOf('=');
      this.cookies.set(first.slice(0, position), first.slice(position + 1));
    }
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); }
    catch { throw new Error(`Non-JSON HTTP ${response.status}: ${raw.slice(0, 500)}`); }
    if (data.csrf) this.csrf = data.csrf;
    if (data.state) this.state = data.state;
    if (data.lists) this.lists = data.lists;
    return { status: response.status, data };
  }

  async refresh() {
    const result = await this.request('state');
    assert.equal(result.status, 200, JSON.stringify(result.data));
    return result.data;
  }

  async login(selectedPassword = password) {
    await this.refresh();
    const result = await this.request('login', { email: this.email, password: selectedPassword });
    assert.equal(result.status, 200, `Login failed for ${this.email}: ${JSON.stringify(result.data)}`);
    return result.data;
  }

  async setBag(cart) {
    const result = await this.request('lists', { cart, savedIds: [] });
    assert.equal(result.status, 200, `Set bag failed: ${JSON.stringify(result.data)}`);
    return result.data;
  }

  async placeOrder(orderId, items, customerInfo) {
    const state = structuredClone(this.state);
    const order = {
      id: orderId,
      payment: 'Cash on delivery',
      customer: customerInfo,
      items
    };
    state.orders = [order, ...(state.orders || [])];
    return this.request('commit', {
      command: 'ORDER_CREATED',
      revision: this.state.revision,
      state
    });
  }
}

test('Backend Concurrency & Inventory Race Stress Test', { timeout: 60000 }, async (t) => {
  const health = await fetch(`${base}/api/index.php?action=health`).then(r => r.json()).catch(() => null);
  if (!health || !health.ready) {
    t.skip('Test server is not running on ' + base);
    return;
  }
  assert.equal(health.testing, true, 'Refusing to run stress test outside APP_ENV=testing');

  // Reset database to pristine fixture state
  execFileSync(process.env.PHP_BINARY || 'C:/xampp/php/php.exe', ['scripts/setup.php', '--reset'], {
    cwd: root,
    env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' },
    stdio: 'pipe'
  });

  await t.test('Overselling prevention: 3 concurrent buyers competing for 4 units of stock', async () => {
    // Product #5 (Hiraya Rattan Handbag) has initial stock = 4
    const maria = new Client('maria@example.com');
    const carlo = new Client('carlo@example.com');
    const dianne = new Client('dianne@example.com');

    await Promise.all([maria.login(), carlo.login(), dianne.login()]);

    // Each buyer puts 2 units of Product #5 in their bag (total requested = 6 units, but only 4 exist!)
    await Promise.all([
      maria.setBag([{ id: 5, quantity: 2 }]),
      carlo.setBag([{ id: 5, quantity: 2 }]),
      dianne.setBag([{ id: 5, quantity: 2 }])
    ]);

    // All 3 buyers fetch the latest state at the exact same snapshot
    await Promise.all([maria.refresh(), carlo.refresh(), dianne.refresh()]);

    const initialRevision = maria.state.revision;
    const initialStock = maria.state.products.find(p => p.id === 5).stock;
    assert.equal(initialStock, 4, 'Product #5 must start with exactly 4 stock');

    const customerInfo = {
      name: 'Test Buyer',
      email: 'buyer@example.com',
      phone: '09171234567',
      address: '123 Mabini St, Manila'
    };

    // Wave 1: All 3 fire order placements simultaneously with the same revision
    const wave1 = await Promise.all([
      maria.placeOrder('BO-2026-RACE-1', [{ productId: 5, quantity: 2 }], customerInfo),
      carlo.placeOrder('BO-2026-RACE-2', [{ productId: 5, quantity: 2 }], customerInfo),
      dianne.placeOrder('BO-2026-RACE-3', [{ productId: 5, quantity: 2 }], customerInfo)
    ]);

    const successesW1 = wave1.filter(r => r.status === 200);
    const conflictsW1 = wave1.filter(r => r.status === 409);

    assert.equal(successesW1.length, 1, `Wave 1: exactly 1 concurrent request should succeed. Got ${successesW1.length}`);
    assert.equal(conflictsW1.length, 2, `Wave 1: the other 2 concurrent requests must get 409 Conflict. Got ${conflictsW1.length}`);

    // Check intermediate stock (should be 4 - 2 = 2)
    const midState = await dianne.refresh();
    const midStock = midState.state.products.find(p => p.id === 5).stock;
    assert.equal(midStock, 2, 'Intermediate stock must be exactly 2 after winner takes 2 units');

    // Wave 2: Carlo and Dianne refresh to obtain new revision and both try to buy the remaining 2 units concurrently
    await Promise.all([carlo.refresh(), dianne.refresh()]);

    const wave2 = await Promise.all([
      carlo.placeOrder('BO-2026-RACE-2B', [{ productId: 5, quantity: 2 }], customerInfo),
      dianne.placeOrder('BO-2026-RACE-3B', [{ productId: 5, quantity: 2 }], customerInfo)
    ]);

    const successesW2 = wave2.filter(r => r.status === 200);
    const conflictsW2 = wave2.filter(r => r.status === 409);

    assert.equal(successesW2.length, 1, `Wave 2: exactly 1 buyer gets the final 2 units. Got ${successesW2.length}`);
    assert.equal(conflictsW2.length, 1, `Wave 2: the remaining buyer receives 409 Conflict. Got ${conflictsW2.length}`);

    // Final check: stock must be exactly 0, never negative!
    const finalData = await maria.refresh();
    const finalProduct = finalData.state.products.find(p => p.id === 5);
    assert.equal(finalProduct.stock, 0, 'Final stock must be exactly 0 (4 units completely sold out)');

    // Now if the losing buyer refreshes and tries to purchase 2 units when stock is 0:
    const loser = conflictsW2[0] === wave2[0] ? carlo : dianne;
    await loser.refresh();
    const emptyAttempt = await loser.placeOrder('BO-2026-RACE-EMPTY', [{ productId: 5, quantity: 2 }], customerInfo);
    assert.equal(emptyAttempt.status, 422, 'Attempt to purchase out-of-stock item must be rejected with 422');
    assert.ok(emptyAttempt.data.error.includes('available'), 'Error message must state item availability limitation');

    // Invariant: stock is still 0
    await maria.refresh();
    assert.equal(maria.state.products.find(p => p.id === 5).stock, 0, 'Stock remains strictly 0');
  });

  await t.test('Idempotency / double-click protection: 5 identical concurrent requests from same client', async () => {
    const maria = new Client('maria@example.com');
    await maria.login();

    // Maria puts 1 unit of Product #1 in bag
    await maria.setBag([{ id: 1, quantity: 1 }]);
    await maria.refresh();

    const orderId = 'BO-2026-DOUBLE-1';
    const items = [{ productId: 1, quantity: 1 }];
    const customerInfo = {
      name: 'Maria Santos',
      email: 'maria@example.com',
      phone: '09171234567',
      address: '123 Mabini St, Manila'
    };

    // Fire 5 identical requests with the same state and revision at the exact same millisecond
    const bursts = await Promise.all([
      maria.placeOrder(orderId, items, customerInfo),
      maria.placeOrder(orderId, items, customerInfo),
      maria.placeOrder(orderId, items, customerInfo),
      maria.placeOrder(orderId, items, customerInfo),
      maria.placeOrder(orderId, items, customerInfo)
    ]);

    const successes = bursts.filter(r => r.status === 200);
    const conflicts = bursts.filter(r => r.status === 409);

    assert.equal(successes.length, 1, 'Only 1 of the 5 duplicate clicks can create an order');
    assert.equal(conflicts.length, 4, 'The other 4 duplicate clicks must be rejected with 409 Conflict');

    // Confirm only 1 order exists with that ID
    await maria.refresh();
    const matchingOrders = maria.state.orders.filter(o => o.id === orderId);
    assert.equal(matchingOrders.length, 1, 'Exactly one order must exist in state');
  });

  await t.test('Stock floor integrity: sequential retry respects stock limits', async () => {
    // Target Product #8: starts with 5 stock
    const maria = new Client('maria@example.com');
    const carlo = new Client('carlo@example.com');
    await Promise.all([maria.login(), carlo.login()]);

    await maria.setBag([{ id: 8, quantity: 3 }]);
    await carlo.setBag([{ id: 8, quantity: 3 }]);

    await maria.refresh();
    await carlo.refresh();

    const customerInfo = {
      name: 'Buyer',
      email: 'buyer@example.com',
      phone: '09171234567',
      address: '123 Mabini St, Manila'
    };

    // Maria buys 3 units -> succeeds (stock becomes 2)
    const mariaOrder = await maria.placeOrder('BO-2026-SEQ-1', [{ productId: 8, quantity: 3 }], customerInfo);
    assert.equal(mariaOrder.status, 200);

    // Carlo refreshes to get latest revision and tries to buy 3 units
    await carlo.refresh();
    const product8 = carlo.state.products.find(p => p.id === 8);
    assert.equal(product8.stock, 2, 'Carlo must see stock reduced to 2');

    // Carlo tries to submit order for 3 units (which exceeds available stock of 2)
    const carloAttempt = await carlo.placeOrder('BO-2026-SEQ-2', [{ productId: 8, quantity: 3 }], customerInfo);
    assert.equal(carloAttempt.status, 422, 'Order exceeding available stock must be rejected with 422');
    assert.ok(carloAttempt.data.error.includes('available'), 'Error message must state stock limitation');

    // Verify stock is still 2 and has not become negative
    await maria.refresh();
    assert.equal(maria.state.products.find(p => p.id === 8).stock, 2, 'Stock must stay exactly 2');
  });
});
