import { expect } from 'playwright/test';

// Storefront scenarios exercise the sign-in form itself. Role workflows use
// the real session/CSRF API as setup so each case focuses on its own UI actions.
export async function signIn(page, email, destination) {
  const initial = await page.request.get('/api/index.php?action=state');
  expect(initial.ok()).toBe(true);
  const { csrf } = await initial.json();
  const response = await page.request.post('/api/index.php?action=login', {
    headers: { 'X-CSRF-Token': csrf },
    data: { email, password: 'BagOliya2026!' },
  });
  expect(response.ok()).toBe(true);
  const { state } = await response.json();
  const role = state.session.role;
  const route = role === 'Administrator' ? 'admin.php' : role === 'Seller' ? 'seller.php' : 'account.php';
  await page.goto(`/${route}`);
  await expect(page).toHaveURL(destination, { timeout: 45000 });
  await expect(page.locator(role === 'Customer' ? '#customer-nav a' : '#workspace-nav a').first()).toBeAttached({ timeout: 45000 });
}
