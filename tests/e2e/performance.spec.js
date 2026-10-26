import { test, expect } from 'playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

test('record local catalog delivery and layout measurements on desktop and mobile', async ({ browser, baseURL }) => {
  test.setTimeout(180000);
  const samples = [];
  for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 667 }]) {
    const context = await browser.newContext({ baseURL, viewport, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__deliveryMetrics = { cls: 0, longTasks: 0, longTaskMs: 0, lcpMs: null };
        for (const type of ['layout-shift', 'longtask', 'largest-contentful-paint']) {
          try {
            new PerformanceObserver(list => {
              for (const entry of list.getEntries()) {
                if (type === 'layout-shift' && !entry.hadRecentInput) window.__deliveryMetrics.cls += entry.value;
                if (type === 'longtask') { window.__deliveryMetrics.longTasks++; window.__deliveryMetrics.longTaskMs += entry.duration; }
                if (type === 'largest-contentful-paint') window.__deliveryMetrics.lcpMs = entry.startTime;
              }
            }).observe({ type, buffered: true });
          } catch { /* Record unavailable observations as null rather than guessing. */ }
        }
      });
      const response = await page.goto('/catalog.php');
      expect(response.status()).toBe(200);
      await expect(page.locator('#product-grid [data-product-id]')).toHaveCount(8);
      const metrics = await page.evaluate(async () => {
        const dataReadyMs = performance.now();
        // Below-the-fold lazy images are intentionally not part of first-view
        // readiness and may not fetch until the user scrolls to them.
        await Promise.all([...document.images].filter(image => {
          const bounds = image.getBoundingClientRect();
          return image.loading !== 'lazy' || (bounds.top < innerHeight && bounds.bottom > 0);
        }).map(image => image.decode().catch(() => {})));
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const navigation = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        return {
          ...window.__deliveryMetrics, dataReadyMs,
          ttfbMs: navigation.responseStart - navigation.requestStart,
          domContentLoadedMs: navigation.domContentLoadedEventEnd,
          firstContentfulPaintMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
          resourceCount: resources.length,
          transferredBytes: resources.reduce((sum, resource) => sum + resource.transferSize, navigation.transferSize),
          decodedResourceBytes: resources.reduce((sum, resource) => sum + resource.decodedBodySize, navigation.decodedBodySize),
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
          pendingSkeletons: document.querySelectorAll('.bo-skeleton, [data-loading-placeholder]').length,
        };
      });
      expect(metrics.horizontalOverflow).toBe(false);
      expect(metrics.pendingSkeletons).toBe(0);
      samples.push({ viewport, cache: 'new-browser-context', ...metrics });
    } finally { await context.close(); }
  }
  mkdirSync('artifacts', { recursive: true });
  writeFileSync('artifacts/performance-local.json', JSON.stringify({
    measuredAt: new Date().toISOString(), origin: baseURL, samples,
    scope: 'Same-host Edge samples, no network throttling. Not public-tunnel or production performance.',
  }, null, 2));
});
