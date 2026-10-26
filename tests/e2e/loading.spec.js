import { test, expect } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { signIn } from './session.mjs';

test.beforeEach(async ({ request }) => {
  expect((await (await request.get('/api/index.php?action=health')).json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe' });
});

async function delayedSurface(page, path, selector, { form, screenshot = false, shimmer = false } = {}) {
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  const pattern = '**/api/index.php?action=state';
  const routeState = async (route) => { await pending; await route.continue(); };
  await page.route(pattern, routeState);
  try {
    await page.goto(path, { waitUntil: 'commit' });
    const region = page.locator(selector);
    await expect(region).toHaveAttribute('aria-busy', 'true');
    // Navigation commit can precede layout CSS and font delivery. Keep the API
    // blocked, but measure the real styled first paint rather than bare HTML.
    // Waiting for load/DOMContentLoaded would wait for that blocked API module.
    await page.waitForFunction(() => [...document.querySelectorAll('link[rel="stylesheet"]')].every(link => link.sheet));
    await page.evaluate(async () => { document.body.getBoundingClientRect(); await document.fonts.ready; });
    const skeleton = region.locator('.bo-skeleton:visible').first();
    await expect(skeleton).toBeVisible();
    await expect.poll(() => skeleton.evaluate((element) => getComputedStyle(element, '::after').animationName)).toBe(shimmer ? 'bo-shimmer' : 'none');
    expect(await region.locator('a[href], button, input, select, textarea').evaluateAll((controls) => controls.every((control) => !!control.closest('[inert]')))).toBe(true);
    if (form) await expect(region.locator('[data-loading-content]')).toHaveAttribute('inert', '');
    const catalog = path === '/catalog.php';
    const mobileFilters = catalog && page.viewportSize().width <= 650;
    let catalogTop;
    if (catalog) {
      await expect(page.locator('#catalog-filters')).toHaveJSProperty('open', !mobileFilters);
      await expect(page.locator('#main')).toHaveAttribute('inert', '');
      expect(await page.locator('#sort-filter').evaluate((element) => { element.focus(); return document.activeElement === element; })).toBe(false);
      catalogTop = await region.evaluate((element) => element.getBoundingClientRect().top);
    }
    if (screenshot) {
      mkdirSync('artifacts/screenshots', { recursive: true });
      await page.screenshot({ path: 'artifacts/screenshots/catalog-loading.png', fullPage: true });
    }
    release();
    await expect(region).toHaveAttribute('aria-busy', 'false');
    await expect(region.locator('.bo-skeleton')).toHaveCount(0);
    await expect(region).not.toHaveAttribute('data-loading-region', '');
    await expect(page.locator('.skeleton-site-header')).toHaveCount(0);
    if (catalog) {
      await expect(page.locator('#main')).not.toHaveAttribute('inert', '');
      const panel = page.locator('#catalog-filters');
      await expect(panel).toHaveJSProperty('open', !mobileFilters);
      expect(Math.abs(await region.evaluate((element) => element.getBoundingClientRect().top) - catalogTop)).toBeLessThan(24);
      if (mobileFilters) {
        const summary = panel.locator('summary');
        await summary.focus();
        await page.keyboard.press('Enter');
        await expect(panel).toHaveJSProperty('open', true);
        await page.locator('#material-filter').selectOption('Abaca');
        await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(2);
        await summary.focus();
        await page.keyboard.press('Enter');
        await expect(panel).toHaveJSProperty('open', false);
        await expect(page.locator('#material-filter')).toHaveValue('Abaca');
        await page.keyboard.press('Enter');
        await expect(panel).toHaveJSProperty('open', true);
        await page.locator('#reset-filters').click();
        await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
        await summary.focus();
        await page.keyboard.press('Enter');
        await expect(panel).toHaveJSProperty('open', false);
      } else await expect(panel.locator('.filter-content')).toBeVisible();
    }
    if (form) {
      await expect(region.locator('[data-loading-content]')).not.toHaveAttribute('inert', '');
      await expect(page.locator(form)).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (screenshot) await page.screenshot({ path: 'artifacts/screenshots/catalog-loaded.png', fullPage: true });
  } finally {
    release();
    // A failed assertion can leave the delayed handler inside route.continue.
    // Drain it before the next navigation or fixture teardown closes the page.
    await page.unrouteAll({ behavior: 'wait' });
  }
}

test('public data surfaces replace their skeletons and release busy state on mobile', async ({ page }) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [path, selector, form] of [
    ['/index.php', '#featured-grid'], ['/catalog.php', '#product-grid'], ['/product.php?id=1', '#product-page-details'],
    ['/makers.php', '#maker-directory-grid'], ['/maker.php?id=1', '#maker-profile-content'],
    ['/login.php', '.loading-form-region', '#customer-login-form'], ['/register.php', '.loading-form-region', '#customer-register-form'],
  ]) await delayedSurface(page, path, selector, { form, screenshot: path === '/catalog.php' });
  await page.goto('/product.php?id=999999');
  await expect(page.locator('#product-page-details')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#product-not-found')).toBeVisible();
  await page.goto('/maker.php?id=999999');
  await expect(page.locator('#maker-profile-content')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#maker-not-found')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await delayedSurface(page, '/catalog.php', '#product-grid', { shimmer: true });
});

test('customer surfaces show skeletons and keep account forms inert until initialization', async ({ page }) => {
  test.setTimeout(300000);
  await signIn(page, 'maria@example.com', /account\.php/);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [path, selector, form] of [
    ['/account.php', '.loading-form-region', '#profile-form'], ['/delivery.php', '.loading-form-region', '#delivery-form'],
    ['/settings.php', '.loading-form-region', '#password-form'], ['/seller-application.php', '.loading-form-region', '#seller-application-form'],
    ['/wishlist.php', '#wishlist-grid'], ['/orders.php', '#customer-orders-body'],
    ['/cart.php', '#shopping-content'], ['/checkout.php', '#shopping-content'], ['/confirmation.php?id=BO-2026-1001', '#shopping-content'],
  ]) await delayedSurface(page, path, selector, { form });
});

for (const [role, email, path] of [['Seller', 'lina@example.com', '/seller.php'], ['Administrator', 'admin@example.com', '/admin.php']]) {
  test(`${role} workspace provides a skeleton before its records arrive`, async ({ page }) => {
    test.setTimeout(180000);
    await signIn(page, email, new RegExp(`${path.slice(1)}$`));
    await page.setViewportSize({ width: 375, height: 667 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await delayedSurface(page, path, '#workspace-shell');
    await expect(page.locator('#workspace-nav a').first()).toBeAttached();
  });
}

test('a delayed connection failure removes skeletons and a successful retry restores the page', async ({ page, request }) => {
  const fixture = await (await request.get('/api/index.php?action=state')).json();
  let release;
  let first = true;
  const pending = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/index.php?action=state', async (route) => {
    if (!first) { await route.fulfill({ status: 200, json: fixture }); return; }
    first = false;
    await pending;
    await route.fulfill({ status: 503, json: { error: 'Connection interrupted while loading the collection.' } });
  });
  try {
    await page.goto('/catalog.php', { waitUntil: 'commit' });
    await expect(page.locator('#product-grid .bo-skeleton').first()).toBeVisible();
    await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy', 'true');
    release();
    const recovery = page.locator('.connection-recovery');
    await expect(recovery).toBeVisible();
    await expect(page.locator('.bo-skeleton, [aria-busy="true"]')).toHaveCount(0);
    await recovery.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
    await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.bo-skeleton')).toHaveCount(0);
    await expect(recovery).toHaveCount(0);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); }
});
