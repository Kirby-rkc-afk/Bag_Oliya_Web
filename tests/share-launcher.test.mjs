import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('backend tests refuse an occupied port before any database setup', { timeout: 30000 }, async () => {
  const listener = createServer(socket => socket.destroy());
  await new Promise((resolve, reject) => { listener.once('error', reject); listener.listen(4182, '127.0.0.1', resolve); });
  try {
    const child = spawn(process.execPath, ['scripts/test-backend.mjs'], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, PHP_BINARY: 'must-not-execute-php' },
      windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output += chunk; });
    const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
    assert.equal(code, 1);
    assert.match(output, /Backend test port 4182 is unavailable\. No database setup was attempted/);
    assert.doesNotMatch(output, /must-not-execute-php|ENOENT|Database .* is ready/);
  } finally { await new Promise(resolve => listener.close(resolve)); }
});

test('the sharing launcher refuses an occupied origin port without opening a tunnel', { timeout: 60000 }, async () => {
  const listener = createServer(socket => socket.destroy());
  await new Promise((resolve, reject) => { listener.once('error', reject); listener.listen(0, '127.0.0.1', resolve); });
  try {
    const port = listener.address().port;
    const child = spawn(process.execPath, ['scripts/share.mjs', '--origin-only'], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db', SHARE_PORT: String(port) },
      windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output += chunk; });
    const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
    assert.equal(code, 1);
    assert.match(output, /Sharing port \d+ is already in use/);
    assert.doesNotMatch(output, /Share access password|Starting a temporary Cloudflare URL/);
  } finally { await new Promise(resolve => listener.close(resolve)); }
});
