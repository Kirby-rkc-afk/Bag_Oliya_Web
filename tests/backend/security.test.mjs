import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
const base = process.env.BAGOLIYA_TEST_URL || 'http://127.0.0.1:4182';
class Client {
  cookie = ''; csrf = '';
  async request(action = 'state', body, extra = {}) {
    const started = performance.now();
    const headers = { Cookie: this.cookie, ...extra };
    if (body !== undefined) { headers['Content-Type'] ??= 'application/json'; headers['X-CSRF-Token'] = this.csrf; }
    const response = await fetch(`${base}/api/index.php?action=${action}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    for (const cookie of response.headers.getSetCookie()) if (cookie.startsWith('bagoliya_test_session=')) this.cookie = cookie.split(';')[0];
    const data = await response.json(); if (data.csrf) this.csrf = data.csrf;
    if (process.env.BAGOLIYA_PROFILE_SECURITY === '1') console.log(JSON.stringify({ action, status: response.status, elapsedMs: Math.round(performance.now() - started), serverTiming: response.headers.get('server-timing') }));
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
  const validated = new Client();
  const longEmail = `security-${randomUUID()}@${'a'.repeat(60)}.${'b'.repeat(60)}.${'c'.repeat(30)}.invalid`;
  const accountPassword = 'Validation2026!';
  await t.test('registration rejects malformed fields and null bytes without creating records', async () => {
    const before = (await validated.request()).data.state.revision;
    for (const fields of [{ name:['Unexpected'] }, { email:['invalid@example.com'] }, { password:['Invalid2026!'] }, { password:'Valid2026!\0suffix' }]) {
      const result = await validated.request('register',{ name:'Validation Buyer', email:`validation-${randomUUID()}@example.invalid`, password:accountPassword, ...fields });
      assert.equal(result.response.status,422,JSON.stringify(result.data));
      const state = (await validated.request()).data.state;
      assert.equal(state.revision,before); assert.equal(state.session,null);
    }
  });
  await t.test('valid account emails above 190 characters remain usable for sign-in', async () => {
    assert.ok(longEmail.length>190 && longEmail.length<=254);
    const created = await validated.request('register',{name:'Validation Buyer',email:longEmail,password:accountPassword});
    assert.equal(created.response.status,200,JSON.stringify(created.data));
    assert.equal(created.data.state.profile.email,longEmail);
    assert.equal((await validated.request('logout',{})).response.status,200);
    const signedIn = await validated.request('login',{email:longEmail.toUpperCase(),password:accountPassword});
    assert.equal(signedIn.response.status,200,JSON.stringify(signedIn.data));
    assert.equal(signedIn.data.state.profile.email,longEmail);
  });
  await t.test('malformed list requests preserve saved shopping lists', async () => {
    const state = (await validated.request()).data.state;
    const product = state.products.find((item)=>item.active && !item.hidden && !item.removed && item.stock>0);
    assert.ok(product,'A public in-stock product is required for list validation.');
    const lists = {cart:[{id:product.id,quantity:1}],savedIds:[product.id]};
    assert.equal((await validated.request('lists',lists)).response.status,200);
    for (const invalid of [
      {}, {cart:'invalid',savedIds:[]}, {cart:[],savedIds:'invalid'},
      {cart:{},savedIds:[]}, {cart:[],savedIds:{}},
      {cart:{0:{id:product.id,quantity:1}},savedIds:[]},
      {cart:[],savedIds:{0:product.id}},
      {cart:[null],savedIds:[]}, {cart:[{id:true,quantity:1}],savedIds:[]},
      {cart:[{id:[product.id],quantity:1}],savedIds:[]},
      {cart:[{id:`${product.id}wrong`,quantity:1}],savedIds:[]},
      {cart:[],savedIds:[true]}, {cart:[],savedIds:[[product.id]]},
      {cart:[{id:product.id,quantity:1.5}],savedIds:[]}
    ]) {
      const result = await validated.request('lists',invalid);
      assert.equal(result.response.status,422,JSON.stringify(result.data));
      assert.deepEqual((await validated.request()).data.lists,lists,'Rejected input changed saved lists.');
    }
    const empty = await validated.request('lists',{cart:[],savedIds:[]});
    assert.equal(empty.response.status,200,JSON.stringify(empty.data));
    assert.deepEqual(empty.data.lists,{cart:[],savedIds:[]},'Explicit empty JSON arrays must still clear shopping lists.');
    assert.equal((await validated.request('lists',lists)).response.status,200);
  });
  await t.test('profile and password validation reject coercion and storage-overflow input', async () => {
    const initial = (await validated.request()).data.state;
    const profile = {...initial.profile,phone:'09170000001'};
    for (const change of [{name:['Bad name']},{phone:'('.repeat(40)+'09170000001'}]) {
      const state = structuredClone(initial); state.profile={...profile,...change};
      const result = await validated.request('commit',{command:'PROFILE_UPDATED',revision:initial.revision,state});
      assert.equal(result.response.status,422,JSON.stringify(result.data));
      assert.deepEqual((await validated.request()).data.state.profile,initial.profile);
    }
    const state = structuredClone(initial); state.profile={...profile};
    assert.equal((await validated.request('commit',{command:'PROFILE_UPDATED',revision:String(initial.revision),state})).response.status,409);
    const password = await validated.request('password',{currentPassword:accountPassword,password:'Changed2026!\0suffix'});
    assert.equal(password.response.status,422,JSON.stringify(password.data));
    assert.equal((await validated.request()).data.state.revision,initial.revision);
  });
  await t.test('duplicate checkout lines cannot bypass the saved bag comparison', async () => {
    const initial = (await validated.request()).data;
    const productId = initial.lists.cart[0].id;
    const beforeProduct = initial.state.products.find((product)=>product.id===productId);
    const state = structuredClone(initial.state);
    state.orders.unshift({id:`BO-2026-SECURITY-${randomUUID()}`,customer:{name:'Validation Buyer',email:longEmail,phone:'09170000001',address:'123 Sample Street, Quezon City, Metro Manila 1100'},payment:'Cash on delivery',items:[{productId,quantity:1},{productId,quantity:1}]});
    const result = await validated.request('commit',{command:'ORDER_CREATED',revision:initial.state.revision,state});
    assert.equal(result.response.status,422,JSON.stringify(result.data));
    const after = (await validated.request()).data;
    assert.equal(after.state.revision,initial.state.revision);
    assert.deepEqual(after.lists,initial.lists);
    assert.deepEqual(after.state.orders,initial.state.orders);
    assert.equal(after.state.products.find((product)=>product.id===productId).stock,beforeProduct.stock);
  });
  await t.test('checkout rejects totals beyond database precision without reserving stock', async () => {
    const seller = new Client(); await seller.request();
    const signedIn = await seller.request('login',{email:'lina@example.com',password:process.env.APP_SEED_PASSWORD || 'BagOliya2026!'});
    assert.equal(signedIn.response.status,200,JSON.stringify(signedIn.data));
    const shop = signedIn.data.state.creators.find((creator)=>creator.userId===signedIn.data.state.profile.id);
    const original = signedIn.data.state.products.find((product)=>product.sellerId===shop.sellerId && product.active && !product.hidden && !product.removed);
    assert.ok(original,'The seller needs a public product for the precision boundary check.');
    const initialLists = (await validated.request()).data.lists;
    const updateProduct = async (changes) => {
      const state = (await seller.request()).data.state;
      Object.assign(state.products.find((product)=>product.id===original.id),changes);
      const result = await seller.request('commit',{command:'PRODUCT_UPDATED',revision:state.revision,state});
      assert.equal(result.response.status,200,JSON.stringify(result.data));
    };
    try {
      await updateProduct({price:999999999,salePrice:null,stock:11});
      assert.equal((await validated.request('lists',{cart:[{id:original.id,quantity:11}],savedIds:initialLists.savedIds})).response.status,200);
      const before = (await validated.request()).data;
      const state = structuredClone(before.state);
      state.orders.unshift({id:`BO-2026-OVERFLOW-${randomUUID()}`,customer:{name:'Validation Buyer',email:longEmail,phone:'09170000001',address:'123 Sample Street, Quezon City, Metro Manila 1100'},payment:'Cash on delivery',items:[{productId:original.id,quantity:11}]});
      const result = await validated.request('commit',{command:'ORDER_CREATED',revision:before.state.revision,state});
      assert.equal(result.response.status,422,JSON.stringify(result.data));
      assert.match(result.data.error,/supported total/i);
      const after = (await validated.request()).data;
      assert.equal(after.state.revision,before.state.revision);
      assert.deepEqual(after.state.orders,before.state.orders);
      assert.deepEqual(after.lists,before.lists);
      assert.equal(after.state.products.find((product)=>product.id===original.id).stock,11);
    } finally {
      await updateProduct({price:original.price,salePrice:original.salePrice,stock:original.stock});
      assert.equal((await validated.request('lists',initialLists)).response.status,200);
    }
  });
  await t.test('authenticated idle expiry clears private projection and rotates CSRF', async () => {
    const result = await client.request('login',{email:'maria@example.com',password:process.env.APP_SEED_PASSWORD || 'BagOliya2026!'});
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
