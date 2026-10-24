// Read-only per-directory Apache checks; no authentication or commerce commands.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = 'http://127.0.0.1/Bag_Oliya_Web/';
const checks = [];
try {
  const css = await fetch(`${base}assets/css/styles.css`, { headers: { 'Accept-Encoding': 'gzip' }, signal: AbortSignal.timeout(120000) });
  assert.equal(css.status, 200); assert.equal(css.headers.get('content-encoding'), 'gzip');
  assert.equal(css.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.match(css.headers.get('vary'), /Accept-Encoding/);
  assert.match(await css.text(), /--cream/); checks.push('Apache rewrite delivers compressed stylesheet');
  const cached = await fetch(`${base}assets/css/styles.css`, { headers: { 'Accept-Encoding': 'gzip', 'If-None-Match': css.headers.get('etag') }, signal: AbortSignal.timeout(120000) });
  assert.equal(cached.status, 304); checks.push('Apache conditional stylesheet read returns 304');
  for (const path of ['config/example.php', 'includes/security.php', 'storage/.htaccess', 'assets/js/payload.php']) {
    const response = await fetch(`${base}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(120000) });
    assert.equal(response.status, 403); assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.match(response.headers.get('cache-control'), /no-store/); checks.push(`${path} denied before source disclosure`);
  }
  const image = await fetch(`${base}assets/images/catalog-bags.webp`, { signal: AbortSignal.timeout(120000) });
  assert.equal(image.status, 200); assert.equal(image.headers.get('content-type'), 'image/webp');
  assert.ok((await image.arrayBuffer()).byteLength < 400000); checks.push('Apache serves the optimized sprite');
  const legacy = await fetch(`${base}catalog.html`, { redirect: 'manual', signal: AbortSignal.timeout(120000) });
  assert.equal(legacy.status, 308); assert.match(legacy.headers.get('location'), /catalog\.php$/);
  assert.match(legacy.headers.get('cache-control'), /no-store/); checks.push('Legacy redirect stays uncached');
} catch (error) { console.error(error); process.exitCode = 1; }
finally {
  mkdirSync(new URL('../artifacts/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../artifacts/apache-sharing-verification.json', import.meta.url), JSON.stringify({ timestamp: new Date().toISOString(), passed: !process.exitCode, readOnly: true, checks }, null, 2));
  console.log(`${checks.length} Apache delivery checks passed.`);
}
