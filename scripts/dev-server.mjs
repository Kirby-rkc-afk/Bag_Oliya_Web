import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
mkdirSync(new URL('../storage/tmp/', import.meta.url), { recursive: true });
const temporary = fileURLToPath(new URL('../storage/tmp/', import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
// Keep the full test-server diagnostics without flooding the browser reporter
// with an accepted/closed line for every asset request. Normal dev stays live.
const diagnostics = process.env.APP_ENV === 'testing'
  ? fileURLToPath(new URL(`../storage/tmp/browser-server-${port}-${process.pid}.log`, import.meta.url)) : null;
const diagnosticFd = diagnostics ? openSync(diagnostics, 'a') : null;
const child = spawn(php, ['-d', `sys_temp_dir=${temporary}`, '-d', `upload_tmp_dir=${temporary}`, '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'post_max_size=24M', '-S', `${host}:${port}`, 'router.php'], { cwd: root, stdio: diagnosticFd === null ? 'inherit' : ['ignore', 'ignore', diagnosticFd], env: process.env, windowsHide: true });
child.on('spawn', () => console.log(`BAG’Oliya PHP/MySQL: http://${host}:${port}/index.php`));
if (diagnostics) console.log(`PHP test diagnostics: ${diagnostics}`);
child.on('error', (error) => { console.error(`PHP could not start: ${error.message}. Set PHP_BINARY to your PHP executable.`); process.exitCode = 1; });
child.on('exit', (code) => { process.exitCode = code || 0; });
child.on('close', () => { if (diagnosticFd !== null) closeSync(diagnosticFd); });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill());
