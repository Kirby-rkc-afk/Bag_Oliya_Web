import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, closeSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createConnection } from 'node:net';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
const installed = 'C:/Program Files (x86)/cloudflared/cloudflared.exe';
const cloudflared = process.env.CLOUDFLARED_BINARY || (existsSync(installed) ? installed : 'cloudflared');
const check = process.argv.includes('--check');
const originOnly = process.argv.includes('--origin-only');
const port = Number(process.env.SHARE_PORT || 4174);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('SHARE_PORT must be a port between 1024 and 65535.');
for (const [binary, args] of [[php, ['-v']], ...(!originOnly ? [[cloudflared, ['--version']]] : [])]) {
  const result = spawnSync(binary, args, { encoding: 'utf8', windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(`Cannot run ${binary}. Install it or set its binary environment variable.`);
  console.log(result.stdout.split(/\r?\n/)[0]);
}
if (check) {
  console.log('Sharing prerequisites found. No server or public tunnel was started.');
} else {
  const occupied = await new Promise(resolve => {
    const socket = createConnection({ host: '127.0.0.1', port });
    socket.setTimeout(2000);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
    socket.once('timeout', () => { socket.destroy(); resolve(true); });
  });
  if (occupied) throw new Error(`Sharing port ${port} is already in use. Stop its owner or choose another SHARE_PORT.`);
  const username = process.env.APP_SHARE_USER || 'reviewer';
  const password = process.env.APP_SHARE_PASSWORD || randomBytes(18).toString('base64url');
  const origin = `http://127.0.0.1:${port}`;
  const environment = process.env.APP_ENV === 'testing' ? 'testing' : 'sharing';
  const env = { ...process.env, APP_ENV: environment, APP_SHARE_MODE: '1', PORT: String(port), APP_TRUSTED_PROXY_IPS: '127.0.0.1', APP_SHARE_USER: username, APP_SHARE_PASSWORD: password };
  // This router exposes the project only. Never tunnel the whole XAMPP root.
  const temporary = fileURLToPath(new URL('../storage/tmp/', import.meta.url));
  mkdirSync(temporary, { recursive: true });
  const diagnosticPath = `${temporary}share-server-${port}-${process.pid}.log`;
  const diagnosticFd = openSync(diagnosticPath, 'a', 0o600);
  // Own PHP directly, so stopping this launcher also stops its origin on Windows.
  const server = spawn(php, ['-d', `sys_temp_dir=${temporary}`, '-d', `upload_tmp_dir=${temporary}`, '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'post_max_size=24M', '-S', `127.0.0.1:${port}`, 'router.php'], { cwd: root, env, windowsHide: true, stdio: ['ignore', 'ignore', diagnosticFd] });
  server.on('close', () => closeSync(diagnosticFd));
  let tunnel;
  let stopping = false;
  let serverError;
  server.on('error', error => { serverError = error; });
  const stop = () => { if (stopping) return; stopping = true; tunnel?.kill(); server.kill(); if (process.connected) process.disconnect(); };
  // An embedding parent can request the same graceful cleanup as Ctrl+C.
  process.on('message', message => { if (message === 'stop') stop(); });
  if (process.connected) process.once('disconnect', stop);
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
  server.on('exit', code => { if (!stopping) { process.exitCode = code || 1; stop(); } });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 30 && !stopping; attempt++) {
      if (serverError) throw serverError;
      if (server.exitCode !== null) throw new Error('The dedicated sharing origin could not start. Check whether port 4174 is in use.');
      try {
        const response = await fetch(`${origin}/api/index.php?action=health`, { headers: { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` }, signal: AbortSignal.timeout(2000) });
        const data = await response.json();
        if (response.ok && data.ready === true && data.testing === (environment === 'testing')) {
          const anonymous = await fetch(`${origin}/api/index.php?action=health`, { signal: AbortSignal.timeout(2000) });
          if (anonymous.status === 401 && /^Basic /.test(anonymous.headers.get('www-authenticate') || '')) { ready = true; break; }
        }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    if (stopping) throw new Error('Sharing stopped during startup.');
    if (!ready) throw new Error('Sharing origin is not ready. Start MySQL and run normal project setup first; no database was reset.');
    console.log(`PHP diagnostics: ${diagnosticPath}`);
    console.log(`\nShare access username: ${username}\nShare access password: ${password}\nThese credentials are held in this process, never written to source files. Application accounts are a separate sign-in.\n`);
    if (originOnly) console.log(`Local sharing origin: ${origin} (no public tunnel). Press Ctrl+C to stop.`);
    else {
      console.log('Starting a temporary Cloudflare URL. Keep this terminal open; press Ctrl+C to stop sharing.');
      tunnel = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', origin], { cwd: root, windowsHide: true, stdio: 'inherit' });
      tunnel.on('error', error => { console.error(error.message); process.exitCode = 1; stop(); });
      tunnel.on('exit', code => { if (!stopping) { process.exitCode = code || 0; stop(); } });
    }
  } catch (error) { if (!stopping) { console.error(error.message); process.exitCode = 1; } stop(); }
}
