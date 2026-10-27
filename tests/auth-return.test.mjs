import test from 'node:test';
import assert from 'node:assert/strict';
import { authReturnPath } from '../assets/js/auth-return.js';
import { validatePhMobile, formatPhMobileInput } from '../assets/js/ui-utils.js';

test('sign-in retains known account and product review destinations', () => {
  assert.equal(authReturnPath('orders.php'), 'orders.php');
  assert.equal(authReturnPath('checkout.html'), 'checkout.php');
  assert.equal(authReturnPath('product.php?id=6#product-reviews'), 'product.php?id=6#product-reviews');
  assert.equal(authReturnPath('product.php?id=6'), 'product.php?id=6');
  assert.equal(authReturnPath('reviews.php?id=6'), 'reviews.php?id=6');
});

test('PH mobile number formatter and validator enforce 10-digit +63 9XX prefixes', () => {
  assert.equal(formatPhMobileInput('917 123 4567'), '09171234567');
  assert.equal(formatPhMobileInput('+63 917 123 4567'), '09171234567');
  assert.equal(validatePhMobile('917 123 4567').valid, true);
  assert.equal(validatePhMobile('917 123 4567').formatted, '+63 917 123 4567');
  assert.equal(validatePhMobile('900 123 4567').valid, false);
  assert.equal(validatePhMobile('917 123').valid, false);
});

test('sign-in rejects external, traversal and unexpected query destinations', () => {
  assert.equal(authReturnPath('https://example.com'), null);
  assert.equal(authReturnPath('//example.com'), null);
  assert.equal(authReturnPath('../admin.php'), null);
  assert.equal(authReturnPath('product.php?id=6&next=https://example.com'), null);
  assert.equal(authReturnPath('product.php?id=-1'), null);
  assert.equal(authReturnPath(null), null);
});
