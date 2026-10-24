# Verification record — October 23, 2026

## Codex continuation after Antigravity

All mutation/reset checks use APP_ENV=testing and bagoliya_test_db. Development data was not reset. Backend port 4182 and browser port 4183 run separately and must not share resetting suites concurrently.

| Layer | Actual evidence in this continuation |
| --- | --- |
| JavaScript | 35 passed, 0 failed/skipped. Latest npm.cmd test exit 0 after archived-report counting fix. Raw output: artifacts/logic-resume-2026-10-23.log. |
| PHP services | Order fixtures and management unit checks passed in the coordinated runner. Includes ownership, immutable history and application/issue CRUD safeguards. |
| Original HTTP lifecycle | Rerun passed21/21 (20 scenarios+parent), exit 0. First run timed out after 18 scenarios; assertions were unchanged. The completed rerun took about89 seconds for the parent, within the bounded600 seconds limit. |
| New CRUD HTTP | Passed13/13 (12 scenarios+parent), exit 0, in about24 seconds. Ran sequentially after the original API suite with its own guarded test DB reset. |
| Apache headers/cache | 12 read-only checks passed: public page200, health200, protected redirect302, CSS/JS/font/image200, blocked config403, missing static404, public uploaded image200, anonymous private proof403 and conditional CSS 304. Security headers appeared exactly once; no X-Powered-By. |
| Browser | All 20 unique scenarios passed across three runs: full run 14/20, targeted retry 4/6, final retry 2/2 (exit 0). The earlier failures and traces remain preserved; no single clean full run is claimed. |
| Package | Current 116-file ZIP passed manifest/entry hash checks and all 13 same-host fresh-copy checks, exit 0. The archive stayed unchanged; all non-document source files still match it. Metadata: artifacts/package-release-2026-10-23.json; rehearsal: artifacts/package-rehearsal-release-2026-10-23.json. Independent-machine installation remains a team check. |

The completed backend rerun is artifacts/backend-resume-final-2026-10-23.log; its server stopped. See [checkpoint](checkpoint.md) for the final browser evidence. The earlier failed coordinated run is artifacts/checks-resume-2026-10-23.log.

## Implemented and covered scope

The original HTTP lifecycle covers authentication/CSRF, PHP role guards, separate testing session namespaces, role projections, Seller approval/uploads, owned lists, authoritative checkout/prices/stock, cancellation/restoration, Seller fulfillment, issue replies/resolution, private proof access, revision conflicts, passwords/logout and public moderation.

The new HTTP suite verifies own Pending application withdrawal and fresh-ID reapplication, other-actor rejection, required-reason Admin archives, Approved/linked Seller protection, own self-reported Open report edits, retained versions/replies/resolutions, authoritative audit metadata, archived read-only rules, new reports after archival, and unchanged order/stock values. All expected business values are fixed from deterministic fixtures.

Codex completed Customer UI actions and added tests/e2e/workflow-crud.spec.js Customer cases; Admin/Seller archive cases were retained. Report versions are visible to Customer, Seller and Admin. Reporting totals exclude archived issues. Failed queued bag saves now keep the user on the current page with feedback.

## Motion and cache corrections

Native dialogs were already centered by the browser; the added motion keyframe incorrectly translated them by another half-width/height. The corrected animation uses a small relative entrance and ends at zero translation. Reduced motion now disables the named card, drawer, toast, badge, header and loading effects. The progress sweep uses scaleX rather than animated width. The passing motion case exercised both preferences at 1280×800 and 375×667; no frame-rate or zero-CLS claim is made.

Mutable CSS/JS now require revalidation. Images/fonts retain a seven-day cache policy and need versioned URLs or purging when replaced. All session-bearing PHP/media responses remain private/no-store, including the built-in development server’s media endpoint. Apache security headers also cover errors/redirects without duplicates. Cloudflare rules, HTTPS deployment, WAF and edge behavior remain unconfigured/unverified.

Workspace workflow retries use the real CSRF/session sign-in API as setup; the dedicated storefront cases continue to test authentication forms, registration, delayed handlers and Guest handoff through the UI. Tests explicitly wait for pending handlers to enable submit controls. The long Admin walkthroughs have bounded180 seconds budgets. PHP test-server diagnostics now go to storage/tmp/browser-server-*.log; the ordinary development launcher still logs live. This changes test setup/logging, not application authorization or business assertions.

## Runtime delay investigation

The first browser retry stalled during initial login. Server connection acceptance to completion spanned 56 seconds, but trace evidence shows its POST began 20 seconds after connection acceptance; this span alone does not measure PHP execution. A single isolated test-only profile measured state save 266ms, COMMIT 62ms, password verification 93ms, state read 15ms and session operations about 10ms. It did not reproduce a consistent SQL/session bottleneck. No persistence rewrite or MySQL configuration change was made. If the delay recurs, capture request-phase timings before inferring a cause.

## Historical evidence

Antigravity’s handover reported 35 JS checks and the original21 HTTP tests passing. These are prior results, distinct from the continuation runs above. Earlier integrated Edge coverage passed11/13; a targeted follow-up passed Customer delivery/cancellation/report, Admin moderation and appearance. Those partial results do not establish a final all-browser pass.

The final Guest login merge and Admin resolution run passed 2/2, exit 0: artifacts/browser-resume-final-two-2026-10-23.log. Its Guest assertions verified quantities 5+1, count 6, and no extra addition after reload. The earlier full run passed 14/20; a focused retry passed another four previously failing scenarios. Artifacts from those runs remain under browser-resume-full-results-2026-10-23 and browser-resume-targeted-results-2026-10-23.

The six-case retry initially retained the prior 15-second action cap. Its two remaining failures were click dispatch timeouts on visible, enabled controls, rather than failed business assertions. The final run used 45-second action/navigation budgets and passed both cases. All literal data, ownership, history, stock and UI validation assertions remained.
