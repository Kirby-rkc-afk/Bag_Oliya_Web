// Serialize the suites that own the isolated database. Keep raw evidence per run.
import { spawn } from 'node:child_process';
import { mkdirSync, createWriteStream, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const runId = new Date().toISOString().replace(/[:.]/g, '-');
const artifact = fileURLToPath(new URL(`../artifacts/verification-${runId}/`, import.meta.url));
mkdirSync(artifact, { recursive: true });
const env = { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db', PLAYWRIGHT_CHANNEL: process.env.PLAYWRIGHT_CHANNEL || 'msedge' };
const results = [];
const steps = [
  ['logic', ['--test', 'tests/frontend.test.mjs', 'tests/order-model.test.mjs', 'tests/backend-client.test.mjs', 'tests/share-launcher.test.mjs', 'tests/loading.test.mjs']],
  ['backend', ['scripts/test-backend.mjs']],
  ['sharing', ['scripts/test-sharing.mjs']],
  ['browser', ['node_modules/playwright/cli.js', 'test']],
];
for (const [name, args] of steps) {
  const start = Date.now();
  console.log(`Verification: ${name}`);
  const log = createWriteStream(`${artifact}/${name}.log`, { flags: 'wx' });
  const child = spawn(process.execPath, args, { cwd: root, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { process.stdout.write(data); log.write(data); });
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
  await new Promise(resolve => log.end(resolve));
  results.push({ name, exitCode: code, milliseconds: Date.now() - start });
  writeFileSync(`${artifact}/summary.json`, JSON.stringify({ timestamp: new Date().toISOString(), environment: 'testing', database: 'bagoliya_test_db', results }, null, 2));
  if (code !== 0) { process.exitCode = code || 1; break; }
}
console.log(`Verification evidence: ${artifact}`);
