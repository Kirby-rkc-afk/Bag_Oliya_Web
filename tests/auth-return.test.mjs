import test from 'node:test';
import assert from 'node:assert/strict';
import { authReturnPath } from '../assets/js/auth-return.js';

test('sign-in retains known account and product review destinations', () => {
  assert.equal(authReturnPath('orders.php'), 'orders.php');
  assert.equal(authReturnPath('checkout.html'), 'checkout.php');
  assert.equal(authReturnPath('product.php?id=6#product-reviews'), 'product.php?id=6#product-reviews');
  assert.equal(authReturnPath('product.php?id=6'), 'product.php?id=6');
});

test('sign-in rejects external, traversal and unexpected query destinations', () => {
  assert.equal(authReturnPath('https://example.com'), null);
  assert.equal(authReturnPath('//example.com'), null);
  assert.equal(authReturnPath('../admin.php'), null);
  assert.equal(authReturnPath('product.php?id=6&next=https://example.com'), null);
  assert.equal(authReturnPath('product.php?id=-1'), null);
  assert.equal(authReturnPath(null), null);
});
