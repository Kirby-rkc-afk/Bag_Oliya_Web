/**
 * Same-host clean-copy rehearsal of an already packaged source staging tree.
 * Usage: node scripts/rehearse-package.mjs artifacts/package-run-2026-10-23.json
 *
 * MUTATES ONLY bagoliya_test_db and the package staging copy's storage folder.
 * Resets the isolated test DB. Run only after all browser/backend test actors
 * have stopped; active test ports are rejected. No commerce commands are sent.
 * The original ZIP is read/hashed, never changed. Staging is retained, including
 * its newly created sample-session files: do not re-archive that runtime copy.
 * JSON stdout omits credentials, cookie/session IDs, CSRF tokens and responses.
 * This is not an independent-machine or browser/visual verification claim.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, readFile, readdir, realpath } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const artifactRoot = path.join(projectRoot, 'artifacts');
const packageResultPath = path.resolve(projectRoot, process.argv[2] || 'artifacts/package-run-2026-10-23.json');
const php = 'C:/xampp/php/php.exe';
const baseUrl = 'http://127.0.0.1:4184';
const testDatabase = 'bagoliya_test_db';
const samplePassword = 'BagOliya2026!';
const environment = {
  ...process.env,
  APP_ENV: 'testing',
  DB_NAME: testDatabase,
  DB_HOST: '127.0.0.1',
  DB_PORT: '3306',
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD ?? '',
  APP_SEED_PASSWORD: samplePassword,
  PHP_BINARY: php,
};
const expectedTables = [
  'activity_logs', 'app_revision', 'applications', 'cart_items', 'categories',
  'creators', 'issue_replies', 'issues', 'order_items', 'orders', 'products',
  'users', 'wishlist_items',
];
const canonicalPages = [
  'index.php', 'catalog.php', 'product.php', 'makers.php', 'maker.php',
  'our-story.php', 'login.php', 'register.php', 'access-denied.php',
  'ui-preview.php', 'account.php', 'delivery.php', 'settings.php',
  'wishlist.php', 'orders.php', 'seller-application.php', 'cart.php',
  'checkout.php', 'confirmation.php', 'seller.php', 'admin.php',
];
const allowedRootFiles = new Set([
  ...canonicalPages, 'legacy.php', 'router.php', '.htaccess', 'README.md',
  'package.json', 'package-lock.json', 'playwright.config.js', '.gitignore',
]);
const allowedDirectories = new Set(['api', 'assets', 'includes', 'database', 'docs', 'scripts', 'tests']);
const excludedSegments = new Set([
  '.git', '.agents', '.codex', '.worktrees', '.superpowers', '.aws', '.gemini',
  '.vscode', '.idea', '.auth', 'browser-profiles', 'node_modules', 'artifacts',
  'test-results', 'playwright-report', 'coverage', 'sessions', 'sessions-testing',
  'uploads', 'proofs', 'private-proofs', 'privateproof', '__pycache__',
]);

class RehearsalFailure extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const requireCondition = (condition, code, message) => {
  if (!condition) throw new RehearsalFailure(code, message);
};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const evidence = {
  kind: 'same-host-clean-package-copy-rehearsal',
  startedUtc: new Date().toISOString(),
  independentMachine: false,
  browserOrVisualReview: false,
  database: testDatabase,
  host: '127.0.0.1',
  port: 4184,
  commerceCommandsSent: 0,
  checks: [],
};
let staging;
let server;
let serverExited;
let startupFailed = false;

async function check(name, action) {
  const started = Date.now();
  try {
    const details = await action();
    evidence.checks.push({ name, status: 'passed', durationMs: Date.now() - started, ...(details ? { details } : {}) });
    return details;
  } catch (error) {
    evidence.checks.push({ name, status: 'failed', durationMs: Date.now() - started, errorCode: error.code || 'CHECK_FAILED' });
    throw error;
  }
}

function assertInside(candidate, boundary, allowBoundary = false) {
  const relative = path.relative(boundary, path.resolve(candidate));
  requireCondition((allowBoundary && relative === '') ||
    (relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)),
  'PATH_OUTSIDE_ARTIFACTS', 'A package path is outside the permitted artifacts directory.');
}

async function assertNoSymlinkAncestors(candidate) {
  assertInside(candidate, projectRoot, true);
  const parts = path.relative(projectRoot, path.resolve(candidate)).split(path.sep).filter(Boolean);
  let current = projectRoot;
  for (const part of ['', ...parts]) {
    if (part) current = path.join(current, part);
    try {
      requireCondition(!(await lstat(current)).isSymbolicLink(), 'SYMLINK_REFUSED', 'A package path contains a symlink or junction.');
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw error;
    }
  }
}

async function safeArtifactPath(candidate) {
  requireCondition(typeof candidate === 'string', 'INVALID_PACKAGE_PATH', 'Package metadata lacks a required path.');
  const resolved = path.resolve(projectRoot, candidate);
  assertInside(resolved, artifactRoot);
  await assertNoSymlinkAncestors(resolved);
  assertInside(await realpath(resolved), artifactRoot);
  return resolved;
}

async function jsonFile(filename) {
  const bytes = await readFile(filename);
  const text = bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString('utf16le') : bytes.toString('utf8');
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new RehearsalFailure('INVALID_METADATA_JSON', 'Package metadata is not valid JSON.'); }
}

async function sha256(filename) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filename)) hash.update(chunk);
  return hash.digest('hex');
}

function assertPackageEntry(relative) {
  requireCondition(typeof relative === 'string' && relative.length > 0 &&
    !relative.includes('\\') && !relative.startsWith('/') && !relative.includes(':'),
  'INVALID_MANIFEST_ENTRY', 'A manifest path is invalid.');
  const segments = relative.split('/');
  const lowerSegments = segments.map((segment) => segment.toLowerCase());
  const filename = lowerSegments.at(-1);
  requireCondition(!segments.some((segment) => !segment || segment === '.' || segment === '..') &&
    !lowerSegments.some((segment) => excludedSegments.has(segment)) &&
    filename !== 'local.php' && !filename.startsWith('.env') &&
    !['auth-state.json', 'storage-state.json'].includes(filename) &&
    !/\.(log|zip|har|bak|tmp|pyc|sqlite|sqlite3|db|pem|key)$/.test(filename) &&
    !/^id_(rsa|ed25519)(\.|$)/.test(filename) &&
    (!/\.(sql|sql\.gz)$/.test(filename) || relative === 'database/schema.sql'),
  'EXCLUDED_MANIFEST_ENTRY', 'The source manifest includes an excluded path.');
  requireCondition(allowedRootFiles.has(relative) ||
    ['config/example.php', 'storage/.htaccess'].includes(relative) ||
    (segments.length > 1 && allowedDirectories.has(segments[0])),
  'UNALLOWLISTED_MANIFEST_ENTRY', 'The source manifest includes a path outside the package allowlist.');
}

async function walkFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    requireCondition(!(await lstat(filename)).isSymbolicLink(), 'SYMLINK_REFUSED', 'The staging tree contains a symlink or junction.');
    if (entry.isDirectory()) files.push(...await walkFiles(filename));
    else {
      requireCondition(entry.isFile(), 'NONREGULAR_FILE', 'The staging tree contains an unsupported filesystem entry.');
      files.push(path.relative(staging, filename).split(path.sep).join('/'));
    }
  }
  return files.sort();
}

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    let finished = false;
    const finish = (open) => { if (!finished) { finished = true; socket.destroy(); resolve(open); } };
    socket.setTimeout(1000);
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.once('timeout', () => finish(false));
  });
}

async function rejectActiveTestActors() {
  // Browser tests reset this same isolated DB; a healthy 4183 must block setup.
  try {
    const response = await fetch('http://127.0.0.1:4183/api/index.php?action=health', { signal: AbortSignal.timeout(1000) });
    if (response.ok && (await response.json()).testing === true) {
      throw new RehearsalFailure('BROWSER_TEST_ACTOR_ACTIVE', 'The browser test server on 4183 is active; wait for its owner to finish.');
    }
  } catch (error) {
    if (error instanceof RehearsalFailure) throw error;
  }
  for (const port of [4181, 4182, 4183, 4184]) {
    requireCondition(!await portOpen(port), 'TEST_PORT_IN_USE', `Test port ${port} is occupied; no database reset was attempted.`);
  }
}

function runPhp(args, label) {
  const result = spawnSync(php, args, {
    cwd: staging, env: environment, windowsHide: true,
    encoding: 'utf8', timeout: 30000, maxBuffer: 2 * 1024 * 1024,
  });
  requireCondition(!result.error && result.status === 0, 'PHP_COMMAND_FAILED', `${label} failed; private process output is omitted.`);
  return result.stdout;
}

function databaseSnapshot() {
  const code = String.raw`
    require 'includes/bootstrap.php';
    $config = app_config();
    if (getenv('APP_ENV') !== 'testing' || $config['db_name'] !== 'bagoliya_test_db' || $config['db_host'] !== '127.0.0.1') exit(9);
    $db = app_db();
    $name = $db->query('SELECT DATABASE()')->fetchColumn();
    if ($name !== 'bagoliya_test_db') exit(10);
    $tables = $db->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN); sort($tables);
    $counts = [];
    foreach ($tables as $table) {
      if (!preg_match('/\A[a-z_]+\z/', $table)) exit(11);
      $counts[$table] = (int)$db->query('SELECT COUNT(*) FROM ' . chr(96) . $table . chr(96))->fetchColumn();
    }
    $revision = (int)$db->query('SELECT revision FROM app_revision WHERE id=1')->fetchColumn();
    echo json_encode(['database'=>$name, 'tables'=>$tables, 'counts'=>$counts, 'revision'=>$revision], JSON_THROW_ON_ERROR);
  `;
  try { return JSON.parse(runPhp(['-r', code], 'Read-only database snapshot')); }
  catch (error) { if (error instanceof RehearsalFailure) throw error; throw new RehearsalFailure('SNAPSHOT_INVALID', 'The database snapshot could not be parsed.'); }
}

class Client {
  cookies = new Map();
  csrf = '';
  state;
  async request(route, body) {
    const headers = { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') };
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = this.csrf; }
    const response = await fetch(`${baseUrl}/${route}`, {
      method: body === undefined ? 'GET' : 'POST', headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: 'manual', signal: AbortSignal.timeout(15000),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [first] = cookie.split(';');
      const position = first.indexOf('=');
      this.cookies.set(first.slice(0, position), first.slice(position + 1));
    }
    return response;
  }
  async api(action = 'state', body) {
    const response = await this.request(`api/index.php?action=${action}`, body);
    let data;
    try { data = await response.json(); }
    catch { throw new RehearsalFailure('API_NON_JSON', 'The local API returned a non-JSON response.'); }
    if (data.csrf) this.csrf = data.csrf;
    if (data.state) this.state = data.state;
    return { status: response.status, data };
  }
  async login(email) {
    assert.equal((await this.api()).status, 200);
    assert.ok(this.csrf);
    return this.api('login', { email, password: samplePassword });
  }
}

async function expectPage(client, route, status, location) {
  const response = await client.request(route);
  assert.equal(response.status, status);
  if (location !== undefined) {
    assert.equal(response.headers.get('location'), location);
    assert.equal((await response.text()).trim(), '', 'Protected-page redirect must occur before output.');
  } else {
    assert.match(response.headers.get('content-type') || '', /text\/html/);
    const html = await response.text();
    assert.match(html, /<!doctype html>/i);
    assert.equal(html.includes('<?php'), false);
  }
}

async function startOwnedServer() {
  const temporary = path.join(staging, 'storage', 'tmp');
  assertInside(temporary, artifactRoot);
  await assertNoSymlinkAncestors(temporary);
  await mkdir(temporary, { recursive: true });
  server = spawn(php, [
    '-d', `sys_temp_dir=${temporary}`, '-d', `upload_tmp_dir=${temporary}`,
    '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'post_max_size=24M',
    '-S', '127.0.0.1:4184', 'router.php',
  ], { cwd: staging, env: environment, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  serverExited = new Promise((resolve) => {
    server.once('error', () => { startupFailed = true; resolve(); });
    server.once('exit', () => resolve());
  });
  server.stderr.on('data', (data) => { if (data.toString().includes('Failed to listen')) startupFailed = true; });
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    requireCondition(!startupFailed && server.exitCode === null, 'OWNED_SERVER_EXITED', 'The owned rehearsal server could not stay running.');
    try {
      const response = await fetch(`${baseUrl}/api/index.php?action=health`, { signal: AbortSignal.timeout(700) });
      const health = await response.json();
      if (response.ok && health.ready === true && health.testing === true) return;
    } catch { /* Bounded readiness wait for this owned child only. */ }
    await delay(150);
  }
  throw new RehearsalFailure('OWNED_SERVER_NOT_READY', 'The owned rehearsal server did not become healthy in time.');
}

async function stopOwnedServer() {
  if (!server) return;
  if (server.exitCode === null && server.signalCode === null) server.kill('SIGTERM');
  await Promise.race([serverExited, delay(3000)]);
  if (server.exitCode === null && server.signalCode === null) {
    server.kill('SIGKILL');
    await Promise.race([serverExited, delay(3000)]);
  }
  requireCondition(!await portOpen(4184), 'OWNED_SERVER_NOT_STOPPED', 'The owned rehearsal server has not released its port.');
}

try {
  requireCondition(process.argv.length <= 3, 'UNEXPECTED_ARGUMENT', 'Supply only the package result JSON path.');
  await check('Verify packaged source, manifest hashes and fresh staging', async () => {
    await safeArtifactPath(packageResultPath);
    const result = await jsonFile(packageResultPath);
    requireCondition(result.mode === 'Packaged' && result.entriesAndHashesVerified === true &&
      result.databaseExported === false && result.canonicalPhpPages === 21,
    'PACKAGE_NOT_VERIFIED', 'The package result is not a verified source-only package.');
    staging = await safeArtifactPath(result.staging);
    requireCondition((await lstat(staging)).isDirectory(), 'STAGING_NOT_DIRECTORY', 'The staging path is not a directory.');
    const manifestPath = await safeArtifactPath(result.manifest);
    const archivePath = await safeArtifactPath(result.archive);
    const manifest = await jsonFile(manifestPath);
    requireCondition(manifest.format === 'bagoliya-source-package-v1' && Array.isArray(manifest.entries) &&
      manifest.canonicalPhpPages === 21 && result.fileCount === manifest.entries.length &&
      manifest.fileCount === manifest.entries.length, 'INVALID_MANIFEST', 'Package manifest metadata is inconsistent.');
    assert.match(result.archiveSha256, /^[a-f0-9]{64}$/);
    assert.equal(await sha256(archivePath), result.archiveSha256);
    const seen = new Set();
    for (const entry of manifest.entries) {
      assertPackageEntry(entry.path);
      requireCondition(!seen.has(entry.path.toLowerCase()), 'DUPLICATE_MANIFEST_ENTRY', 'The package manifest contains duplicate paths.');
      seen.add(entry.path.toLowerCase());
      assert.match(entry.sha256, /^[a-f0-9]{64}$/);
      const filename = path.join(staging, ...entry.path.split('/'));
      assertInside(filename, staging);
      await assertNoSymlinkAncestors(filename);
      const item = await lstat(filename);
      assert.equal(item.isFile(), true);
      assert.equal(item.size, entry.bytes);
      assert.equal(await sha256(filename), entry.sha256);
    }
    for (const required of [...canonicalPages, 'legacy.php', 'router.php', '.htaccess',
      'config/example.php', 'storage/.htaccess', 'scripts/setup.php', 'includes/bootstrap.php',
      'database/schema.sql', 'database/seed.json']) assert.ok(seen.has(required));
    assert.deepEqual(await walkFiles(staging), manifest.entries.map((entry) => entry.path).sort());
    assert.equal(seen.has('config/local.php'), false);
    evidence.package = {
      result: path.relative(projectRoot, packageResultPath).split(path.sep).join('/'),
      staging: path.relative(projectRoot, staging).split(path.sep).join('/'),
      archiveSha256: result.archiveSha256, fileCount: result.fileCount, canonicalPhpPages: 21,
    };
    return { manifestFiles: manifest.entries.length, exactStagingMatch: true, noPrivateConfiguration: true, noSymlinks: true };
  });
  await check('Reject concurrent browser/backend test actors', async () => {
    await rejectActiveTestActors();
    return { checkedPorts: [4181, 4182, 4183, 4184], browserHealthInactive: true };
  });
  await check('Confirm local testing environment and required PHP runtime', async () => {
    assert.equal(environment.APP_ENV, 'testing');
    assert.equal(environment.DB_NAME, 'bagoliya_test_db');
    assert.equal(environment.DB_HOST, '127.0.0.1');
    await lstat(php);
    const runtime = JSON.parse(runPhp(['-r', "echo json_encode(['version'=>PHP_VERSION,'extensions'=>['pdo_mysql'=>extension_loaded('pdo_mysql'),'mbstring'=>extension_loaded('mbstring'),'fileinfo'=>extension_loaded('fileinfo')]]);"], 'PHP runtime check'));
    assert.ok(Number(runtime.version.split('.')[0]) >= 8);
    assert.deepEqual(runtime.extensions, { pdo_mysql: true, mbstring: true, fileinfo: true });
    evidence.phpVersion = runtime.version;
    return { testing: true, localDatabaseOnly: true, requiredExtensions: true };
  });
  let seededSnapshot;
  await check('Initialize the empty isolated database from the packaged copy', async () => {
    await rejectActiveTestActors();
    const output = runPhp(['scripts/setup.php', '--reset'], 'Guarded isolated database setup');
    requireCondition(output.includes('Database bagoliya_test_db is ready with 10 illustrative accounts.'), 'SEED_OUTPUT_UNEXPECTED', 'The first setup did not report the expected illustrative seed.');
    seededSnapshot = databaseSnapshot();
    assert.equal(seededSnapshot.database, 'bagoliya_test_db');
    assert.deepEqual(seededSnapshot.tables, expectedTables);
    assert.equal(seededSnapshot.tables.length, 13);
    assert.equal(seededSnapshot.counts.users, 10);
    assert.equal(seededSnapshot.counts.products, 8);
    assert.equal(seededSnapshot.counts.creators, 5);
    assert.equal(seededSnapshot.counts.orders, 5);
    assert.equal(seededSnapshot.counts.activity_logs, 3);
    assert.equal(seededSnapshot.revision, 1);
    return { tableCount: 13, users: 10, products: 8, shops: 5, orders: 5 };
  });
  await check('Normal setup preserves every table count and revision', async () => {
    const output = runPhp(['scripts/setup.php'], 'Normal setup rerun');
    assert.ok(output.includes('Existing records were preserved.'));
    assert.deepEqual(databaseSnapshot(), seededSnapshot);
    return { unchangedTableCounts: true, unchangedRevision: true };
  });
  await check('Start owned packaged PHP server on 4184', async () => {
    await startOwnedServer();
    return { testingHealth: true, usesPackagedRouter: true };
  });
  const guest = new Client();
  await check('Guest public catalog and private-data projection', async () => {
    const { status, data } = await guest.api();
    assert.equal(status, 200);
    assert.equal(data.state.products.length, 8);
    assert.equal(data.state.creators.length, 5);
    for (const field of ['users', 'orders', 'issues', 'logs', 'applications']) assert.deepEqual(data.state[field], []);
    assert.deepEqual(data.state.profile, []);
    assert.equal(data.state.session, null);
    assert.deepEqual(data.lists, { cart: [], savedIds: [] });
    assert.equal(JSON.stringify(data).includes('passwordHash'), false);
    await expectPage(guest, 'index.php', 200);
    await expectPage(guest, 'catalog.php', 200);
    return { publicProducts: 8, publicShops: 5, privateCollectionsEmpty: true };
  });
  await check('Protected pages redirect before output for a guest', async () => {
    for (const route of ['account.php', 'seller.php', 'admin.php']) await expectPage(guest, route, 302, `login.php?next=${route}`);
    return { protectedPages: 3, redirectsBeforeMarkup: true };
  });
  const roles = [
    { label: 'Customer', email: 'maria@example.com', id: 1, page: 'account.php', denied: ['seller.php', 'admin.php'] },
    { label: 'Seller', email: 'lina@example.com', id: 2, page: 'seller.php', denied: ['admin.php'] },
    { label: 'Administrator', email: 'admin@example.com', id: 3, page: 'admin.php', denied: ['seller.php'] },
  ];
  for (const role of roles) {
    await check(`${role.label}: sample API login, protected page and role boundaries`, async () => {
      const client = new Client();
      const result = await client.login(role.email);
      assert.equal(result.status, 200);
      assert.deepEqual(result.data.state.session, { role: role.label, userId: role.id });
      assert.equal(JSON.stringify(result.data).includes('passwordHash'), false);
      assert.equal(JSON.stringify(result.data).includes(samplePassword), false);
      assert.equal(client.cookies.has('bagoliya_test_session'), true);
      assert.equal(client.cookies.has('bagoliya_session'), false);
      await expectPage(client, role.page, 200);
      for (const denied of role.denied) await expectPage(client, denied, 302, 'access-denied.php');
      return { authenticatedWithCsrf: true, intendedPageStatus: 200, wrongRoleRedirects: role.denied.length };
    });
  }
  await check('Login leaves commerce counts unchanged; setup preserves the resulting state', async () => {
    const afterLogin = databaseSnapshot();
    assert.deepEqual(afterLogin.tables, expectedTables);
    for (const table of expectedTables.filter((table) => table !== 'activity_logs')) {
      assert.equal(afterLogin.counts[table], seededSnapshot.counts[table]);
    }
    assert.equal(afterLogin.counts.activity_logs, 6);
    assert.equal(afterLogin.revision, 4);
    assert.ok(runPhp(['scripts/setup.php'], 'Post-login preserving setup').includes('Existing records were preserved.'));
    assert.deepEqual(databaseSnapshot(), afterLogin);
    return { commerceCountsUnchanged: true, expectedLoginRecordsAdded: 3, allCountsAndRevisionPreservedOnRerun: true };
  });
  evidence.status = 'passed';
} catch (error) {
  evidence.status = 'failed';
  evidence.error = {
    code: error.code || 'REHEARSAL_FAILED',
    message: error instanceof RehearsalFailure ? error.message : 'A named rehearsal check failed; private process and HTTP contents are omitted.',
  };
  process.exitCode = 1;
} finally {
  try {
    await check('Stop only the owned rehearsal PHP server', async () => {
      await stopOwnedServer();
      return { ownedServerStarted: Boolean(server), ownedServerStopped: Boolean(server), otherServersUntouched: true };
    });
  } catch (error) {
    evidence.status = 'failed';
    evidence.error = { code: error.code || 'OWNED_SERVER_CLEANUP_FAILED', message: 'The owned rehearsal server did not finish stopping.' };
    process.exitCode = 1;
  }
  evidence.finishedUtc = new Date().toISOString();
  evidence.packagedArchiveUnchanged = true;
  evidence.runtimeCopyRetained = true;
  evidence.sessionValuesIncluded = false;
  console.log(JSON.stringify(evidence, null, 2));
}
