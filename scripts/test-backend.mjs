import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = fileURLToPath(new URL('../storage/tmp/', import.meta.url));
mkdirSync(temporary, { recursive: true });
const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
const env = { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db', PHP_BINARY: php, BAGOLIYA_TEST_URL: 'http://127.0.0.1:4182', APP_SEED_PASSWORD: 'BagOliya2026!' };
const diagnostics = `${temporary}/backend-server-${process.pid}-${Date.now()}.log`;
const run = (command, args) => { const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit', windowsHide: true }); if (result.error) throw result.error; if (result.status !== 0) throw new Error(`Checks failed (${result.status}).`); };
let server;
try {
  // Refuse unrelated listeners before running even the isolated DB setup.
  const probe = createServer(socket => socket.destroy());
  try {
    await new Promise((resolve, reject) => {
      probe.once('error', reject);
      probe.listen({ host: '127.0.0.1', port: 4182, exclusive: true }, resolve);
    });
  } catch (error) {
    throw new Error('Backend test port 4182 is unavailable. No database setup was attempted.', { cause: error });
  } finally {
    if (probe.listening) await new Promise(resolve => probe.close(resolve));
  }
  // Setup never resets the development database; tests reset only the isolated DB.
  run(php, ['scripts/setup.php', '--reset']);
  // Synchronous fixture runners block Node's event loop. Direct PHP diagnostics
  // to a file so its stderr pipe cannot fill and stall a valid HTTP request.
  const diagnosticFd = openSync(diagnostics, 'a');
  try {
    server = spawn(php, ['-d', `sys_temp_dir=${temporary}`, '-d', `upload_tmp_dir=${temporary}`, '-d', 'display_errors=0', '-d', 'post_max_size=24M', '-S', '127.0.0.1:4182', 'router.php'], { cwd: root, env, windowsHide: true, stdio: ['ignore', 'ignore', diagnosticFd] });
  } finally { closeSync(diagnosticFd); }
  let startupError;
  server.on('error', (error) => { startupError = error; });
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (startupError) throw startupError;
    if (server.exitCode !== null) throw new Error(`The isolated PHP test server exited before readiness. See ${diagnostics}.`);
    try { const response = await fetch(`${env.BAGOLIYA_TEST_URL}/api/index.php?action=health`, { signal: AbortSignal.timeout(2000) }); const data = await response.json(); if (response.ok && data.ready === true && data.testing === true) { ready = true; break; } } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  if (!ready) throw new Error('The isolated PHP test server could not start.');
  run(php, ['tests/backend/orders_test.php']);
  run(php, ['tests/unit/reviews_test.php']);
  run(php, ['tests/unit/recovery-session_test.php']);
  run(php, ['tests/backend/management_unit_test.php']);
  run(php, ['tests/backend/security_test.php']);
  run(php, ['tests/backend/assets_test.php']);
  run(php, ['tests/backend/repository_test.php']);
  run(process.execPath, ['--test', 'tests/backend/api.test.mjs']);
  // Each HTTP file owns a guarded fixture reset; never run these in parallel.
  run(process.execPath, ['--test', 'tests/backend/workflow-crud.test.mjs']);
  run(process.execPath, ['--test', 'tests/backend/security.test.mjs']);
  run(process.execPath, ['--test', 'tests/backend/reviews.test.mjs']);
  run(process.execPath, ['--test', 'tests/backend/recovery.test.mjs']);
  run(process.execPath, ['--test', 'tests/backend/review-moderation.test.mjs']);
  run(process.execPath, ['--test', 'tests/backend/notifications.test.mjs']);
  run(process.execPath, ['--test', 'tests/backend/concurrency-stress.test.mjs']);
} catch (error) { console.error(error.message); console.error(`Backend diagnostics: ${diagnostics}`); process.exitCode = 1; }
finally { server?.kill(); }
