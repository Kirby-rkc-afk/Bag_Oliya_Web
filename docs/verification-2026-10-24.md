# Technical verification evidence - 24 October 2026

Status: **verification and packaging remain in progress**. This is an engineering evidence record, not the formal project report. Times/dates are interpreted in Asia/Shanghai; artifact directory names retain their original UTC timestamps.

## Recorded results

| Layer | Recorded evidence | Status for the current working tree |
| --- | --- | --- |
| JavaScript logic | 44 checks passed before the latest authentication-response concurrency correction. | Final count and regression result after that correction: **pending**. |
| PHP services and HTTP | Pure PHP fixtures and 39 HTTP checks passed in `artifacts/verification-2026-10-23T22-53-21-828Z/backend.log`. | Recorded backend evidence; do not infer a completed browser run from it. |
| Actual preview launcher | 13 checks passed in `artifacts/sharing-local-verification.json`; `actualLauncher: true`, `publicTunnelStarted: false`. | Local launcher/gate/process checks passed. No public Cloudflare tunnel was opened by this verification. |
| Apache delivery | 8 checks passed in `artifacts/apache-sharing-verification.json`. | Local Apache evidence; not a public-network latency measurement. |
| Full browser run | All 24 cases executed: **13 passed, 11 failed**, exit 1. Root session `73513`. | Failed-run evidence retained; not a green full-suite result. |
| Focused browser rerun | Root session `53533`, log `artifacts/browser-sharing-targeted-20261024.log`. The initial observation was two passing cases. | Remaining outcomes and terminal exit: **pending**. |
| New source package | The earlier 116-file archive predates the current changes. | Superseded archive; replacement ZIP/hash/rehearsal: **pending**. |

Raw full-run traces are preserved under `artifacts/browser-sharing-full-results-20261024`. Artifact files are local verification outputs and are excluded from the distributable source package.

## Browser failure interpretation and harness corrections

Failure traces were inspected before changing the harness. Several assertions ran while saves or subsequent navigation were still pending. For example, seller approval returned HTTP 200 in 21.64 seconds after a 20-second dialog assertion had expired; another report returned 200 in 18.59 seconds with the following page navigation still pending at the assertion deadline. Other cases exhausted their total workflow budget or failed during repeated login setup before reaching the feature under test. These observations do not establish that every failed case is only a timing problem.

The focused rerun retains ownership, privacy, historical-price, stock, issue-history, exact cart-quantity and reload assertions. Corrections wait for successful form/dialog completion or navigation within the existing 45-second interaction budget. One long Seller workflow uses the existing long-workflow 180-second budget. Selected setup steps use real session/CSRF APIs rather than repeating unrelated UI login actions. The guest merge scenario still performs the actual guest selection, UI sign-in, exact five-plus-one merge and reload check. Product API read/write deadlines were not increased to accommodate host delays.

The latest authentication-response concurrency correction requires its own final regression evidence; the earlier 44-check result must not be relabeled as verification of that later change.

## Windows browser-server cleanup

After all 24 full-run cases finished, Playwright's Windows web-server cleanup stalled. Root stopped only the proven owned PHP child; the final report then completed with exit 1. Cleanup is recorded separately from the 24 business-case outcomes.

Installed Playwright code launches its configured web-server command through a shell, rejects graceful shutdown on Windows, falls back to `taskkill`, and then waits for process closure without a deadline. The observed shell/Node/PHP chain remained alive. This supports a teardown limitation; the available logs do not establish the precise reason the fallback failed to close that chain.

A replacement using a directly owned PHP process is implemented in `scripts/e2e-global-setup.mjs` and configured through Playwright global setup. It refuses an occupied test port before database setup and bounds its own child's shutdown without a process-tree kill. Its first real browser startup/teardown verification is **pending**. The actual preview launcher uses a separate process lifecycle and must not be described as having the same demonstrated failure.

## Delivery measurements and limits

| Bundled illustration | Original PNG bytes | WebP bytes |
| --- | ---: | ---: |
| Hero bags | 2,875,217 | 397,882 |
| Catalog bags | 2,667,506 | 340,194 |

Both WebP images retain the original 1536 x 1024 dimensions. PNG originals remain. Display aliases preserve stored records and uploaded image URLs. Static delivery adds gzip negotiation, representation validators and conditional requests; source CSS/JS revalidate, sharing-mode assets remain private, and API/HTML/proof responses remain no-store.

These byte measurements establish smaller payloads. They do not establish public-tunnel throughput, a fixed frame rate, zero layout shift, production readiness or an independent-machine installation.

## Root finalization fields

- Authentication-response correction: final logic count, result and log **pending**.
- Focused browser rerun: all outcomes and final exit **pending**.
- New direct-PHP global setup: real browser startup/teardown result **pending**.
- Any required final integrated checks: result and log **pending**.
- Replacement source ZIP: path, file count, SHA-256 and clean-copy rehearsal **pending**.

Keep resetting suites serial and restricted to `APP_ENV=testing` / `bagoliya_test_db`. No development-database reset or public-tunnel result is implied by this record.
