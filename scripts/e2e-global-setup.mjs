import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, closeSync } from 'node:fs';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = fileURLToPath(new URL('../storage/tmp/', import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.BAGOLIYA_E2E_PORT || 4183);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Use a valid browser test port between 1024 and 65535.');
const origin = `http://${host}:${port}`;

async function refuseOccupiedPort() {
  const probe = createServer(socket => socket.destroy());
  try {
    await new Promise((resolve, reject) => {
      probe.once('error', reject);
      probe.listen({ host, port, exclusive: true }, resolve);
    });
  } catch (error) {
    throw new Error(`Browser test origin ${origin} is unavailable. No database setup or server shutdown was attempted.`, { cause: error });
  } finally {
    if (probe.listening) await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  }
}

export default async function setupBrowserOrigin() {
  // Refuse an unrelated listener before touching even the isolated database.
  await refuseOccupiedPort();
  const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  const env = { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db', PORT: String(port), APP_SHARE_MODE: '0' };
  const setup = spawnSync(php, ['scripts/setup.php'], { cwd: root, env, stdio: 'inherit', windowsHide: true, timeout: 60000 });
  if (setup.error) throw new Error('The isolated browser database setup could not finish.', { cause: setup.error });
  if (setup.status !== 0) throw new Error(`The isolated browser database setup failed (exit ${setup.status}).`);

  mkdirSync(temporary, { recursive: true });
  const diagnostics = `${temporary}/browser-server-${port}-${process.pid}-${Date.now()}.log`;
  let diagnosticFd = openSync(diagnostics, 'a');
  const closeDiagnostics = () => {
    if (diagnosticFd === null) return;
    const fd = diagnosticFd;
    diagnosticFd = null;
    closeSync(fd);
  };
  let server;
  try {
    // Own PHP directly: no shell, wrapper process or Windows taskkill tree.
    server = spawn(php, [
      '-d', `sys_temp_dir=${temporary}`, '-d', `upload_tmp_dir=${temporary}`,
      '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'post_max_size=24M',
      '-S', `${host}:${port}`, 'router.php',
    ], { cwd: root, env, windowsHide: true, stdio: ['ignore', 'ignore', diagnosticFd] });
  } catch (error) {
    closeDiagnostics();
    throw error;
  }

  let startupError;
  let hasClosed = false;
  let exitCode;
  let resolveClosed;
  const closed = new Promise(resolve => { resolveClosed = resolve; });
  server.on('error', error => { startupError = error; });
  server.once('close', code => {
    hasClosed = true;
    exitCode = code;
    closeDiagnostics();
    resolveClosed();
  });
  const waitForClose = async milliseconds => {
    if (hasClosed) return true;
    return new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), milliseconds);
      closed.then(() => { clearTimeout(timer); resolve(true); });
    });
  };
  let stopping;
  const stopOwnedOrigin = () => stopping ||= (async () => {
    if (hasClosed) return;
    try { server.kill('SIGTERM'); } catch {}
    if (await waitForClose(5000)) return;
    try { server.kill('SIGKILL'); } catch {}
    if (await waitForClose(2000)) return;
    // A failed close must report a bounded failure rather than pin the runner.
    // The handle belongs to this setup; no unrelated PID is queried or killed.
    server.unref();
    closeDiagnostics();
    throw new Error(`Owned PHP browser origin (PID ${server.pid ?? 'unavailable'}) did not close within 7 seconds. See ${diagnostics}. No other process was stopped.`);
  })();

  try {
    const deadline = Date.now() + 60000;
    let ready = false;
    while (Date.now() < deadline) {
      if (startupError) throw new Error('The owned PHP browser origin could not start.', { cause: startupError });
      if (hasClosed) throw new Error(`The owned PHP browser origin exited before readiness (exit ${exitCode}). See ${diagnostics}.`);
      try {
        const response = await fetch(`${origin}/api/index.php?action=health`, { signal: AbortSignal.timeout(2000), cache: 'no-store' });
        const health = await response.json();
        if (response.ok && health.ready === true && health.testing === true) {
          if (startupError || hasClosed) continue;
          ready = true;
          break;
        }
      } catch {}
      await delay(150);
    }
    if (!ready) throw new Error(`The isolated PHP browser origin was not ready within 60 seconds. See ${diagnostics}.`);
    console.log(`PHP browser origin: ${origin} (owned PID ${server.pid})`);
    console.log(`PHP test diagnostics: ${diagnostics}`);
    return stopOwnedOrigin;
  } catch (error) {
    try { await stopOwnedOrigin(); }
    catch (cleanupError) { throw new AggregateError([error, cleanupError], 'Browser origin startup and cleanup failed.'); }
    throw error;
  }
}
