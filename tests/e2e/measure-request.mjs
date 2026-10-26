import { expect } from 'playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';

const runs = new WeakMap();
const milliseconds = (value) => Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null;

// The testing API emits only fixed phase names with numeric millisecond values.
export function parseServerTiming(header = '') {
  const phases = {};
  for (const metric of header.split(',')) {
    const match = metric.trim().match(/^([a-z][a-z0-9]*);dur=(\d+(?:\.\d+)?)$/i);
    if (match) phases[match[1]] = Number(match[2]);
  }
  return phases;
}

// Observe the real browser POST before clicking. A failed response fails the
// scenario immediately; the existing UI and persistence assertions still follow.
export async function measureCommit(page, testInfo, label, trigger) {
  const started = performance.now();
  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return response.request().method() === 'POST'
      && url.pathname.endsWith('/api/index.php')
      && url.searchParams.get('action') === 'commit';
  }, { timeout: 45_000 });
  const [response] = await Promise.all([responsePromise, trigger()]);
  const completionError = await response.finished();
  expect(completionError, `${label} response completed`).toBeNull();
  // Redirecting screens can navigate immediately after their fetch finishes.
  // HTTP metadata survives that navigation; CDP response-body handles do not.
  // Each caller retains its UI and fresh server-state persistence assertions.
  expect(response.ok(), `${label}: HTTP ${response.status()}`).toBe(true);
  expect(response.headers()['content-type'], `${label} returns JSON`).toMatch(/^application\/json(?:;|$)/i);
  const timing = response.request().timing();
  const sample = {
    label, command: response.request().postDataJSON().command,
    measuredAt: new Date().toISOString(), status: response.status(),
    requestDurationMs: milliseconds(timing.responseEnd),
    responseStartMs: milliseconds(timing.responseStart),
    responseDownloadMs: timing.responseEnd >= 0 && timing.responseStart >= 0 ? milliseconds(timing.responseEnd - timing.responseStart) : null,
    interactionDurationMs: milliseconds(performance.now() - started),
    serverTimingMs: parseServerTiming(response.headers()['server-timing']),
  };
  let run = runs.get(testInfo);
  if (!run) {
    const directory = join('artifacts', 'request-timings');
    mkdirSync(directory, { recursive: true });
    const name = `${basename(testInfo.file, '.spec.js')}-${testInfo.title}`.replace(/[^a-z0-9]+/gi, '-').slice(0, 100);
    run = {
      path: join(directory, `${name}-${randomUUID()}.json`),
      data: { test: testInfo.title, file: basename(testInfo.file), project: testInfo.project.name, retry: testInfo.retry, scope: 'Successful browser commit requests; request timings and click-to-response timings are separate.', samples: [] },
    };
    runs.set(testInfo, run);
  }
  run.data.samples.push(sample);
  // Persist each completed mutation so a later assertion failure retains it.
  writeFileSync(run.path, JSON.stringify(run.data, null, 2));
  console.info(`Commit timing: ${label} ${sample.requestDurationMs ?? 'unavailable'} ms (${run.path})`);
  return response;
}
