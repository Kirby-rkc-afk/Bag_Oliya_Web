import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = fileURLToPath(new URL('../storage/tmp/', import.meta.url));
mkdirSync(temporary, { recursive: true });
const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
const env = { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db', PHP_BINARY: php, BAGOLIYA_TEST_URL: 'http://127.0.0.1:4182' };
const run = (command, args) => { const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit', windowsHide: true }); if (result.error) throw result.error; if (result.status !== 0) throw new Error(`Checks failed (${result.status}).`); };
let server;
try {
  // Setup never resets the development database; tests reset only the isolated DB.
  run(php, ['scripts/setup.php']);
  server = spawn(php, ['-d', `sys_temp_dir=${temporary}`, '-d', `upload_tmp_dir=${temporary}`, '-d', 'display_errors=0', '-d', 'post_max_size=24M', '-S', '127.0.0.1:4182', 'router.php'], { cwd: root, env, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let startupError;
  server.on('error', (error) => { startupError = error; });
  server.stderr.on('data', (data) => { if (data.toString().includes('Failed to listen')) startupError = new Error(data.toString()); });
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (startupError) throw startupError;
    try { const response = await fetch(`${env.BAGOLIYA_TEST_URL}/api/index.php?action=health`); const data = await response.json(); if (response.ok && data.testing === true) { ready = true; break; } } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  if (!ready) throw new Error('The isolated PHP test server could not start.');
  run(php, ['tests/backend/orders_test.php']);
  run(php, ['tests/backend/management_unit_test.php']);
  run(php, ['tests/backend/security_test.php']);
  run(php, ['tests/backend/assets_test.php']);
  run(process.execPath, ['--test', 'tests/backend/api.test.mjs']);
  // Each HTTP file owns a guarded fixture reset; never run these in parallel.
  run(process.execPath, ['--test', 'tests/backend/workflow-crud.test.mjs']);
  run(process.execPath, ['--test', 'tests/backend/security.test.mjs']);
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { server?.kill(); }
