import assert from 'node:assert/strict';
import test from 'node:test';
import { products, filterProducts, cartTotals, paginateProducts } from '../assets/js/catalog-data.js';
import { getDemoState, approveSellerApplication } from '../assets/js/demo-store.js';
import { readCartIntent, rememberCartIntent, resumeCartIntent } from '../assets/js/cart-intent.js';

function tabStorage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
}

test('catalog combines category, material, price, and maker search', () => {
  assert.deepEqual(filterProducts(products, { category: 'Premium', material: 'Abaca', maxPrice: 1700, search: 'lina' }).map((product) => product.id), [7]);
  assert.deepEqual(filterProducts(products, { search: '  RATTAN  ' }).map((product) => product.id), [2, 5]);
  assert.deepEqual(filterProducts(products, { search: 'unavailable bag' }), []);
});

test('sort orders and saved-only filtering preserve the original catalog', () => {
  assert.deepEqual(filterProducts(products, { sort: 'price-asc' }).map((product) => product.id), [6, 3, 1, 7, 2, 4, 8, 5]);
  assert.deepEqual(filterProducts(products, { sort: 'price-desc' }).map((product) => product.id), [5, 8, 4, 2, 7, 1, 3, 6]);
  assert.deepEqual(filterProducts(products, { savedOnly: true }, [1, 5]).map((product) => product.id), [1, 5]);
  assert.deepEqual(filterProducts(products, { savedOnly: true }, new Set([7])).map((product) => product.id), [7]);
  assert.deepEqual(products.map((product) => product.id), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('color, maker, price ceiling, and empty saved collection return exact matches', () => {
  assert.deepEqual(filterProducts(products, { color: 'Natural', creator: 'Lina Mendoza', maxPrice: 1200 }).map((product) => product.id), [1]);
  assert.deepEqual(filterProducts(products, { maxPrice: 850 }).map((product) => product.id), [6]);
  assert.deepEqual(filterProducts(products, { savedOnly: true }, []), []);
});

test('two abaca totes and one crossbody total 4250 pesos and three pieces', () => {
  const totals = cartTotals([{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }], products);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.subtotal, 4250);
  assert.equal(totals.shipping, 0);
  assert.equal(totals.total, 4250);
  assert.deepEqual(totals.items.map(({ product, quantity, lineTotal }) => ({ id: product.id, quantity, lineTotal })), [
    { id: 1, quantity: 2, lineTotal: 2400 },
    { id: 2, quantity: 1, lineTotal: 1850 },
  ]);
});

test('cart sanitizes missing products and invalid quantities and caps stock', () => {
  const totals = cartTotals([{ id: 1, quantity: 30 }, { id: 2, quantity: 0 }, { id: 3, quantity: -1 }, { id: 99, quantity: 1 }, null], products);
  assert.equal(totals.itemCount, 12);
  assert.equal(totals.subtotal, 14400);
  assert.deepEqual(totals.items.map(({ product, quantity }) => ({ id: product.id, quantity })), [{ id: 1, quantity: 12 }]);
});

test('duplicate saved cart lines combine and an empty cart has no fees', () => {
  const totals = cartTotals([{ id: 2, quantity: 1 }, { id: 2, quantity: 2 }], products);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.total, 5550);
  assert.deepEqual(cartTotals([], products), { items: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0 });
});

test('catalog pages retain ordered products and clamp invalid page numbers', () => {
  const second = paginateProducts(products, 2, 4);
  assert.deepEqual(second.items.map((product) => product.id), [5, 6, 7, 8]);
  assert.equal(second.page, 2);
  assert.equal(second.pageCount, 2);
  assert.equal(second.from, 5);
  assert.equal(second.to, 8);
  assert.equal(paginateProducts(products, 99, 4).page, 2);
  assert.deepEqual(paginateProducts([], 3, 4), { items: [], page: 1, pageCount: 1, total: 0, from: 0, to: 0 });
});

test('seller approval creates the applicant shop without publishing pickup details or enabling a disabled user', () => {
  const state = getDemoState();
  state.users.find((user) => user.id === 4).status = 'Disabled';
  const application = state.applications[0];
  const shop = approveSellerApplication(state, application);
  assert.equal(shop.id, 6);
  assert.equal(shop.userId, 4);
  assert.equal(shop.sellerId, 'seller-6');
  assert.equal(shop.shopName, 'Amihan Weaves');
  assert.equal(shop.location, 'Location not added yet');
  assert.equal(application.status, 'Approved');
  assert.equal(state.users.find((user) => user.id === 4).role, 'Seller');
  assert.equal(state.users.find((user) => user.id === 4).status, 'Disabled');
  approveSellerApplication(state, application);
  assert.equal(state.creators.length, 6);
});

test('a guest choice keeps its quantity in this tab and expires after an hour', () => {
  const storage = tabStorage();
  assert.equal(rememberCartIntent(1, 3, storage, 1000), true);
  assert.deepEqual(readCartIntent(storage, 2000), { id: 1, quantity: 3, createdAt: 1000 });
  assert.equal(rememberCartIntent(2, 0, storage, 2000), false);
  assert.equal(readCartIntent(storage, 3601001), null);
  assert.equal(storage.getItem('bagoliya:cart-intent:v1'), null);
});

test('signing in merges the guest quantity with existing bag lines and preserves the wishlist', async () => {
  const storage = tabStorage();
  rememberCartIntent(1, 3, storage, 1000);
  let lists = { cart: [{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }], savedIds: [3] };
  const result = await resumeCartIntent({ userId: 1, products, storage, now: 2000, readLists: () => lists, saveLists: async (next) => { lists = next; return true; } });
  assert.deepEqual(lists, { cart: [{ id: 1, quantity: 5 }, { id: 2, quantity: 1 }], savedIds: [3] });
  assert.deepEqual(result, { status: 'added', name: 'Isla Abaca Tote', added: 3, adjusted: false });
  assert.equal(readCartIntent(storage, 2000), null);
});

test('the resumed choice respects current stock and is consumed before a refresh can add again', async () => {
  const storage = tabStorage();
  rememberCartIntent(1, 3, storage, 1000);
  let lists = { cart: [{ id: 1, quantity: 11 }], savedIds: [] };
  const options = { userId: 1, products, storage, now: 2000, readLists: () => lists, saveLists: async (next) => { lists = next; return true; } };
  assert.deepEqual(await resumeCartIntent(options), { status: 'added', name: 'Isla Abaca Tote', added: 1, adjusted: true });
  assert.deepEqual(lists.cart, [{ id: 1, quantity: 12 }]);
  assert.deepEqual(await resumeCartIntent(options), { status: 'none' });
});

test('a lost save response retries the absolute target without adding the guest quantity twice', async () => {
  const storage = tabStorage();
  rememberCartIntent(1, 3, storage, 1000);
  let lists = { cart: [{ id: 1, quantity: 2 }], savedIds: [] };
  const options = { userId: 1, products, storage, now: 2000, readLists: () => lists, saveLists: async (next) => { lists = next; return false; } };
  assert.deepEqual(await resumeCartIntent(options), { status: 'failed' });
  assert.deepEqual(lists.cart, [{ id: 1, quantity: 5 }]);
  assert.deepEqual(await resumeCartIntent(options), { status: 'full', name: 'Isla Abaca Tote' });
  assert.deepEqual(lists.cart, [{ id: 1, quantity: 5 }]);
  assert.equal(readCartIntent(storage, 2000), null);
});

test('a failed choice is bound to its signed-in account and cannot be added to a switched account', async () => {
  const storage = tabStorage();
  rememberCartIntent(1, 3, storage, 1000);
  const options = { products, storage, now: 2000, readLists: () => ({ cart: [], savedIds: [] }), saveLists: async () => false };
  assert.deepEqual(await resumeCartIntent({ ...options, userId: 1 }), { status: 'failed' });
  assert.deepEqual(await resumeCartIntent({ ...options, userId: 4 }), { status: 'different-account' });
  assert.equal(readCartIntent(storage, 2000), null);
});

test('a removed product or a seller own-shop choice is cleared without saving', async () => {
  const storage = tabStorage();
  const options = { userId: 2, storage, now: 2000, readLists: () => { throw new Error('Unavailable products must not change the bag.'); }, saveLists: async () => { throw new Error('Unexpected save.'); } };
  rememberCartIntent(1, 2, storage, 1000);
  assert.deepEqual(await resumeCartIntent({ ...options, products: [] }), { status: 'unavailable' });
  rememberCartIntent(1, 2, storage, 1000);
  assert.deepEqual(await resumeCartIntent({ ...options, products: [{ ...products[0], sellerId: 'seller-1' }], ownedSellerIds: ['seller-1'] }), { status: 'unavailable' });
  assert.equal(readCartIntent(storage, 2000), null);
});
