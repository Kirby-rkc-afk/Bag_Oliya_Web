import { test, expect } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

test.beforeEach(async ({ request }) => {
  expect((await (await request.get('/api/index.php?action=health')).json()).testing).toBe(true);
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  execFileSync(php, ['scripts/setup.php', '--reset'], { env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe' });
});

test('product photo dialogs stay centered on desktop and mobile with either motion preference', async ({ page, request }) => {
  expect((await (await request.get('/api/index.php?action=health')).json()).testing).toBe(true);
  await page.goto('/product.php?id=1');
  for (const preference of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion: preference });
    for (const viewport of [
      { width: 1280, height: 800, centerX: 640, centerY: 400 },
      { width: 375, height: 667, centerX: 187.5, centerY: 333.5 },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const enlarge = page.getByRole('button', { name: 'Enlarge photo of Isla Abaca Tote', exact: true });
      await enlarge.click();
      const dialog = page.locator('.product-image-dialog');
      await expect(dialog).toBeVisible();
      await expect.poll(async () => {
        const box = await dialog.boundingBox();
        return box ? box.x + box.width / 2 : 0;
      }).toBeCloseTo(viewport.centerX, 0);
      await expect.poll(async () => {
        const box = await dialog.boundingBox();
        return box ? box.y + box.height / 2 : 0;
      }).toBeCloseTo(viewport.centerY, 0);
      if (preference === 'reduce') {
        await expect(dialog).toHaveCSS('animation-name', 'none');
        await expect(page.locator('.site-header')).toHaveCSS('animation-name', 'none');
      } else await expect(dialog).toHaveCSS('animation-name', 'bo-dialog-pop');
      expect(await dialog.evaluate((element) => getComputedStyle(element, '::backdrop').backdropFilter)).toBe('none');
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(enlarge).toBeFocused();
    }
  }
});

test('shopping drawer follows the viewport and restores focus without moving the page', async ({ page }) => {
  await page.goto('/catalog.php');
  await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(viewport);
    for (const preference of ['no-preference', 'reduce']) {
      await page.emulateMedia({ reducedMotion: preference });
      const trigger = page.locator('#cart-open');
      const title = page.locator('.page-intro h1');
      const originalX = await title.evaluate((element) => element.getBoundingClientRect().x);
      await trigger.click();
      const drawer = page.locator('#cart-dialog');
      await expect(drawer).toBeVisible();
      await expect(page.locator('body')).toHaveClass(/dialog-open/);
      await expect.poll(async () => {
        const bounds = await drawer.boundingBox();
        return bounds ? bounds.x + bounds.width : 0;
      }).toBeCloseTo(viewport.width, 0);
      expect(await title.evaluate((element) => element.getBoundingClientRect().x)).toBeCloseTo(originalX, 0);
      if (preference === 'reduce') await expect(drawer).toHaveCSS('animation-name', 'none');
      else await expect(drawer).toHaveCSS('animation-name', 'bo-drawer-slide-in');
      await drawer.getByRole('button', { name: 'Close shopping bag', exact: true }).click();
      await expect(drawer).not.toBeVisible();
      await expect(trigger).toBeFocused();
      await expect(page.locator('body')).not.toHaveClass(/dialog-open/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
});

test('connection feedback reflects a real pending request and becomes static with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/index.php?action=state', async (route) => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto('/catalog.php', { waitUntil: 'commit' });
    const status = page.locator('#connection-status');
    await expect(status).toBeVisible();
    await expect(status).toHaveText('Connecting…');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toHaveCSS('pointer-events', 'none');
    expect(await status.evaluate((element) => getComputedStyle(element, '::before').animationName)).toBe('none');
    await expect(page.locator('#bo-page-progress')).toHaveCount(0);
    release();
    await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
    await expect(status).not.toBeVisible();
  } finally { release(); }
});
