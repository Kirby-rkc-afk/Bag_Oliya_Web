import { test, expect } from 'playwright/test';

test('static pages release navigation skeletons while keeping their content', async ({ page, request }) => {
  test.setTimeout(180000);
  expect((await (await request.get('/api/index.php?action=health')).json()).testing).toBe(true);
  for (const path of ['/our-story.php', '/access-denied.php', '/ui-preview.php']) {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/api/index.php?action=state', async route => { await pending; await route.continue(); });
    try {
      await page.goto(path, { waitUntil: 'commit' });
      await expect(page.locator('#site-header')).toHaveAttribute('aria-busy', 'true');
      await expect(page.locator('.skeleton-site-header')).toBeVisible();
      const heading = page.locator('main h1').first();
      await expect(heading).toBeVisible();
      const title = await heading.innerText();
      release();
      await expect(page.locator('.skeleton-site-header')).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'BAG’Oliya home', exact: true })).toBeVisible();
      await expect(heading).toHaveText(title, { useInnerText: true });
      await expect(page.locator('.bo-skeleton, [aria-busy="true"]')).toHaveCount(0);
    } finally { release(); await page.unrouteAll({ behavior: 'wait' }); }
  }
});
