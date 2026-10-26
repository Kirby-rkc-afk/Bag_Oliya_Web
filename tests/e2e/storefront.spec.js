import { test, expect } from 'playwright/test';
import { signIn as signInSession } from './session.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

async function capture(page, name) {
  mkdirSync('artifacts/screenshots', { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({ path: `artifacts/screenshots/${name}.png`, fullPage: true });
}

async function readyAuthForm(page, selector) {
  const form = page.locator(selector);
  // A visible static field can exist before its inert wrapper is released.
  // Wait for the real handler boundary before attempting to type credentials.
  await expect(form.locator('[type="submit"]')).toBeEnabled({ timeout: 45000 });
  await expect(form.locator('..')).not.toHaveAttribute('inert', '');
  return form;
}

// Each browser scenario uses only the isolated PHP server and database.
test.beforeEach(async ({ request }) => {
  const health = await request.get('/api/index.php?action=health');
  expect((await health.json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe' });
});

async function signIn(page, email = 'maria@example.com') {
  await page.goto('/login.php');
  await readyAuthForm(page, '#customer-login-form');
  await page.locator('#customer-login-form [name="email"]').fill(email);
  await page.locator('#customer-login-form [name="password"]').fill('BagOliya2026!');
  await expect(page.locator('#customer-login-form [type="submit"]')).toBeEnabled({ timeout: 45000 });
  await page.locator('#customer-login-form [type="submit"]').click();
  await expect(page).toHaveURL(email === 'admin@example.com' ? /admin\.php$/ : email === 'lina@example.com' ? /seller\.php$/ : /account\.php$/, { timeout: 45000 });
}

test('catalog filters and product links retain the PHP return route', async ({ page }) => {
  await page.goto('/catalog.php');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
  await page.locator('#category-filters [data-category="Premium"]').click();
  await page.locator('#material-filter').selectOption('Abaca');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveAttribute('data-product-id', '7');
  await page.locator('#product-grid a[href="product.php?id=7"]').first().click();
  await expect(page.locator('#product-page-title')).toHaveText('Alon Abaca Bucket Bag');
  await capture(page, 'product-desktop');
  await expect(page.locator('#back-to-catalog')).toHaveAttribute('href', /catalog\.php\?category=Premium&material=Abaca/);
  await page.locator('#back-to-catalog').click();
  await expect(page.locator('#material-filter')).toHaveValue('Abaca');
  await capture(page, 'catalog-desktop');
});

test('sign-in waits for its handler and never submits credentials in the URL', async ({ page }) => {
  let release;
  let authPosts = 0;
  let credentialUrlSeen = false;
  const observeRequest = (request) => {
    const url = new URL(request.url());
    if (request.method() === 'POST' && (url.pathname.endsWith('/login.php') || (url.pathname.endsWith('/api/index.php') && url.searchParams.get('action') === 'login'))) authPosts += 1;
    if (url.searchParams.has('email') || url.searchParams.has('password')) credentialUrlSeen = true;
  };
  page.on('request', observeRequest);
  const ready = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/index.php?action=state', async (route) => {
    await ready;
    await route.continue();
  });
  try {
    await page.goto('/login.php', { waitUntil: 'commit' });
    const form = page.locator('#customer-login-form');
    await expect(form).toHaveAttribute('method', 'post');
    await expect(form).toBeHidden();
    await expect(form.locator('..')).toHaveAttribute('inert', '');
    await expect(page.locator('.loading-form-region .bo-skeleton').first()).toBeVisible();
    await expect(form.locator('[type="submit"]')).toBeDisabled();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/login\.php$/);
    expect(authPosts).toBe(0);
    expect(credentialUrlSeen).toBe(false);
    release();
    await expect(form).toBeVisible();
    await expect(form.locator('..')).not.toHaveAttribute('inert', '');
    await form.locator('[name="email"]').fill('maria@example.com');
    await form.locator('[name="password"]').fill('BagOliya2026!');
    await expect(form.locator('[type="submit"]')).toBeEnabled({ timeout: 45000 });
    await form.locator('[type="submit"]').click();
    await expect(page).toHaveURL(/account\.php$/, { timeout: 45000 });
    expect(authPosts).toBe(1);
    expect(credentialUrlSeen).toBe(false);
  } finally {
    release();
    await page.unrouteAll({ behavior: 'wait' });
    page.off('request', observeRequest);
  }
});

test('registration preserves valid fields and creates a Customer account', async ({ page }) => {
  await page.goto('/register.php');
  const form = await readyAuthForm(page, '#customer-register-form');
  await form.locator('[name="name"]').fill('Browser Buyer');
  await form.locator('[name="email"]').fill('browser.buyer@example.com');
  await form.locator('[name="password"]').fill('BrowserBuyer2026!');
  await form.locator('[name="confirmPassword"]').fill('Mismatch2026!');
  await expect(form.locator('[type="submit"]')).toBeEnabled({ timeout: 45000 });
  await form.locator('[type="submit"]').click();
  await expect(form.locator('[name="confirmPassword"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('[name="email"]')).toHaveValue('browser.buyer@example.com');
  await form.locator('[name="confirmPassword"]').fill('BrowserBuyer2026!');
  await expect(form.locator('[type="submit"]')).toBeEnabled({ timeout: 45000 });
  await form.locator('[type="submit"]').click();
  await expect(page).toHaveURL(/account\.php$/, { timeout: 45000 });
  await expect(page.locator('#profile-form [name="name"]')).toHaveValue('Browser Buyer');
});

test('wishlist persists through a reload for the signed-in account', async ({ page }) => {
  await signInSession(page, 'maria@example.com', /account\.php$/);
  await page.goto('/catalog.php');
  await page.locator('#product-grid [data-action="save"][data-id="1"]').click();
  await page.locator('#saved-toggle').click();
  await expect(page).toHaveURL(/wishlist\.php$/);
  await expect(page.locator('#wishlist-grid [data-product-id]')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('#wishlist-grid [data-product-id="1"]')).toBeVisible();
  await page.locator('#wishlist-grid [data-action="save"][data-id="1"]').click();
  await expect(page.locator('#wishlist-grid [data-product-id]')).toHaveCount(0);
});

test('a guest selected quantity survives login and merges once with the existing account bag', async ({ page, playwright, baseURL }) => {
  test.setTimeout(180000);
  // This fixture uses its own cookie jar so the page begins as a real guest.
  const owner = await playwright.request.newContext({ baseURL });
  try {
    const initial = await owner.get('/api/index.php?action=state');
    expect(initial.status()).toBe(200);
    const { csrf } = await initial.json();
    const login = await owner.post('/api/index.php?action=login', {
      headers: { 'X-CSRF-Token': csrf },
      data: { email: 'maria@example.com', password: 'BagOliya2026!' },
      timeout: 60000,
    });
    expect(login.status()).toBe(200);
    const authenticated = await login.json();
    expect(authenticated.state.session).toEqual({ role: 'Customer', userId: 1 });
    const bag = await owner.post('/api/index.php?action=lists', {
      headers: { 'X-CSRF-Token': authenticated.csrf },
      data: { cart: [{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }], savedIds: [] },
      timeout: 60000,
    });
    expect(bag.status()).toBe(200);
    expect((await bag.json()).lists.cart).toEqual([{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }]);
  } finally { await owner.dispose(); }
  await page.goto('/product.php?id=1');
  await page.locator('[data-action="product-increase"]').click();
  await page.locator('[data-action="product-increase"]').click();
  await page.locator('#product-page-details [data-action="product-add"]').click();
  await expect(page).toHaveURL(/login\.php\?next=cart.php$/);
  await readyAuthForm(page, '#customer-login-form');
  await page.locator('#customer-login-form [name="email"]').fill('maria@example.com');
  await page.locator('#customer-login-form [name="password"]').fill('BagOliya2026!');
  await expect(page.locator('#customer-login-form [type="submit"]')).toBeEnabled({ timeout: 45000 });
  await page.locator('#customer-login-form [type="submit"]').click();
  await expect(page).toHaveURL(/cart\.php$/, { timeout: 45000 });
  await expect(page.locator('[data-cart-count]')).toHaveText('6', { timeout: 45000 });
  const saved = await (await page.request.get('/api/index.php?action=state')).json();
  expect(saved.lists.cart).toEqual([{ id: 1, quantity: 5 }, { id: 2, quantity: 1 }]);
  await page.reload();
  await expect(page.locator('[data-cart-count]')).toHaveText('6');
});

test('a guest selected quantity also survives switching from login to registration', async ({ page }) => {
  await page.goto('/product.php?id=2');
  await page.locator('[data-action="product-increase"]').click();
  await page.locator('#product-page-details [data-action="product-add"]').click();
  await expect(page).toHaveURL(/login\.php\?next=cart.php$/);
  await page.locator('.customer-auth-switch a[href="register.php"]').click();
  const form = await readyAuthForm(page, '#customer-register-form');
  await form.locator('[name="name"]').fill('Guest Choice Buyer');
  await form.locator('[name="email"]').fill('guest.choice@example.com');
  await form.locator('[name="password"]').fill('GuestChoice2026!');
  await form.locator('[name="confirmPassword"]').fill('GuestChoice2026!');
  for (const [name, expected] of Object.entries({ name: 'Guest Choice Buyer', email: 'guest.choice@example.com', password: 'GuestChoice2026!', confirmPassword: 'GuestChoice2026!' })) {
    await expect(form.locator(`[name="${name}"]`)).toHaveValue(expected);
  }
  await expect(form.locator('[type="submit"]')).toBeEnabled({ timeout: 45000 });
  await form.locator('[type="submit"]').click();
  await expect(page).toHaveURL(/cart\.php$/, { timeout: 45000 });
  await expect(page.locator('[data-cart-count]')).toHaveText('2');
  const saved = await (await page.request.get('/api/index.php?action=state')).json();
  expect(saved.state.session.role).toBe('Customer');
  expect(saved.state.profile).toMatchObject({ name: 'Guest Choice Buyer', email: 'guest.choice@example.com' });
  expect(saved.lists.cart).toEqual([{ id: 2, quantity: 2 }]);
  await page.reload();
  await expect(page.locator('[data-cart-count]')).toHaveText('2');
});

test('checkout waits for the bag save and keeps valid details after an error', async ({ page }) => {
  await signIn(page);
  await page.goto('/catalog.php');
  await page.locator('#product-grid [data-action="add"][data-id="1"]').click();
  await page.locator('#cart-open').click();
  await page.locator('#checkout-open').click();
  await expect(page).toHaveURL(/checkout\.php$/);
  const form = page.locator('#shopping-checkout-form');
  await form.locator('[name="fullName"]').fill('Browser Buyer');
  await form.locator('[name="email"]').fill('not-an-email');
  await expect(form.locator('[type="submit"]')).toBeEnabled({ timeout: 45000 });
  await form.locator('[type="submit"]').click();
  await expect(form.locator('[name="email"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('[name="fullName"]')).toHaveValue('Browser Buyer');
  await form.locator('[name="email"]').fill('browser.buyer@example.com');
  await form.locator('[name="phone"]').fill('09171234567');
  await form.locator('[name="address"]').fill('123 Sample Street, Barangay Uno');
  await form.locator('[name="city"]').fill('Quezon City');
  await form.locator('[name="province"]').fill('Metro Manila');
  await form.locator('[name="postalCode"]').fill('1100');
  await expect(form.locator('[type="submit"]')).toBeEnabled({ timeout: 45000 });
  await form.locator('[type="submit"]').click();
  await expect(page).toHaveURL(/confirmation\.php\?id=BO-/);
  await expect(page.locator('.shopping-reference')).toContainText('BO-');
  await expect(page.locator('[data-cart-count]')).toHaveText('0');
  await page.reload();
  await expect(page.locator('.shopping-reference')).toContainText('BO-');
  await capture(page, 'customer-confirmation-desktop');
});

test('PHP workspace guards enforce Customer, Seller and Admin access', async ({ page }) => {
  await page.goto('/admin.php');
  await expect(page).toHaveURL(/login\.php\?next=admin.php$/);
  await signInSession(page, 'maria@example.com', /account\.php$/);
  await page.goto('/seller.php');
  await expect(page).toHaveURL(/access-denied\.php$/);
  await signInSession(page, 'lina@example.com', /seller\.php$/);
  await expect(page.locator('#workspace-title')).toHaveText('Your craft, at a glance.');
  await page.goto('/admin.php');
  await expect(page).toHaveURL(/access-denied\.php$/);
  await signInSession(page, 'admin@example.com', /admin\.php$/);
  await expect(page.locator('#workspace-content')).not.toBeEmpty();
});

test('Settings appearance persists and the homepage footer stays black', async ({ page }) => {
  await signIn(page);
  await page.goto('/settings.php');
  await page.locator('#appearance-dark').check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/index.php');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.site-footer')).toHaveCSS('background-color', 'rgb(17, 17, 17)');
  await expect(page.locator('.site-header [data-theme-switch]')).toHaveCount(0);
  await capture(page, 'homepage-dark-desktop');
  await page.goto('/catalog.php');
  await expect(page.locator('.site-footer')).toHaveCount(0);
  await page.goto('/settings.php');
  await page.locator('#appearance-dark').uncheck();
  await page.goto('/index.php');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.site-footer')).toHaveCSS('background-color', 'rgb(17, 17, 17)');
  await capture(page, 'homepage-light-desktop');
});

test('public navigation and the catalog fit a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/index.php');
  await expect(page.locator('#mobile-menu-toggle')).toBeVisible();
  await capture(page, 'homepage-mobile');
  await page.locator('#mobile-menu-toggle').click();
  await expect(page.locator('#mobile-menu-toggle')).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#primary-nav a[href="catalog.php"]').click();
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture(page, 'catalog-mobile');
});
