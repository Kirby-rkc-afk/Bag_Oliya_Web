# Copilot testing handoff — 24 October 2026

The user initially assigned testing to Copilot, then authorized Codex to resume all checks on 25 October. See frontend-corrections-2026-10-25.md for current results and the incomplete broader browser run. Codex's implementation is prepared in a separate working copy because this chat did not receive write access to `C:/xampp/htdocs/Bag_Oliya_Web`. Apply the reviewed patch before assuming the original project contains these changes. Do not merge the old Antigravity prototype.

The original project changed concurrently during implementation. The patch was reconciled against that newer source, preserving its glass-header/navigation/hover styling, asset versions and newer shell-mounted event. Duplicate page skeletons were consolidated into one renderer-driven system, and fixed 700ms initial waits / 220ms local-filter waits were omitted so ready content appears immediately. Reduced motion also disables the newly introduced skeleton pulse. Historical results below predate this reconciliation. The newer frontend report distinguishes resumed checks on the merged source.

## Implemented changes

- Admin date/search/select filters update results without replacing their live controls. Date inputs handle input/change, skip incomplete dates, validate reversed ranges, and expose the applied range and order count. Dashboard/order links carry the date range; URL refresh and Back/Forward restore every supported filter. Undated records stay out of date-filtered order results.
- Admin dashboard panels align at their natural heights. Expanding daily figures no longer stretches the neighboring card; the disclosure stays open during filter updates. Its indicator, focus state and touch target were improved. Result updates use a short opacity animation, respect reduced motion and do not replay metric entrances on each keystroke.
- Shared workspace navigation removes its previous global keyboard/viewport listeners before mounting again. Missing reporting dates no longer become the Unix epoch.
- First-paint skeletons for shared navigation and dynamic storefront, account, shopping, Seller and Administrator surfaces. Busy regions release when their actual renderer finishes. Login/register and account forms stay inert until handlers initialize. Reduced-motion placeholders are static.
- Catalog filters initialize at the existing 650px breakpoint before the API-backed modules run. Catalog controls remain inert until ready, preventing lost early selections. This fixes the observed mobile expanded-to-collapsed loading jump.
- Background refresh failures preserve loaded content and current filters, with a nonblocking retry. Initial connection failures retain a real reload/retry path.
- Strict text, product-ID, revision, shopping-list and original JSON-array shape validation. Rejected list bodies preserve stored choices. Account emails support the same 254-byte limit at registration and sign-in. Password NUL/byte-length and phone-length validation return normal errors.
- Duplicate checkout lines cannot bypass the saved-bag comparison. Order totals are bounded to the actual DECIMAL(12,2) storage range before any stock reservation.
- Customer/Admin form limits match server limits. Service and access-denied messages describe the actual behavior.
- Repository writes skip unchanged records. Text/password/JSON/date values compare exactly; numeric normalization uses explicit SQL numeric columns and preserves NULL versus empty text. Explicit INSERT/UPDATE, unique-key behavior, deletions, revision locking, transactions and stock/ownership rules remain intact.
- Testing-only Server-Timing records API phases. Production omits this header. Browser commit artifacts contain status and timings; business assertions read fresh server state separately.
- Backend runner refuses occupied ports before setup and writes PHP diagnostics directly to a file, avoiding a blocked stderr pipe during synchronous fixture runs.

## Existing evidence, without a claim of full browser completion

- `artifacts/logic-final.log`: 52 JavaScript checks passed, exit 0.
- `artifacts/backend-optimized.log`: PHP service/security/static/repository fixtures and all 45 HTTP checks passed, exit 0. Repository fixture measured one UPDATE for unchanged state (the revision), and two for a one-product edit (product plus revision), with its writes rolled back. Actual actions may also change audit entries and their positions.
- `artifacts/sharing-continuation.log`: 13 local authenticated-preview checks passed. No public tunnel was launched.
- `artifacts/browser-continuation.log`: earlier full run finished 25/31 passed, six failed. Traces remain in `artifacts/browser-continuation-full-results`. Subsequent fixes corrected hidden-desktop-skeleton selection, a response-body/navigation race in timing instrumentation, and typing into inert auth forms before readiness.
- `artifacts/browser-profile-seller.log`: focused Seller reply/report workflow passed with its original deadline. This was before the repository optimization. Its server save phases took approximately 1.12 and 2.42 seconds; full HTTP requests took approximately 2.22 and 2.71 seconds.
- `artifacts/browser-final.log`: the later full browser run was interrupted at the user's request. It is NOT a green full-suite result. Early Customer/Admin failures showed unavailable initial content or an initial connection timeout, before the business actions. Preserve the error contexts and investigate request timing; do not infer a business-rule regression or silently extend deadlines.
- `artifacts/performance-before-catalog-fix.json`: earlier local catalog samples measured CLS about 0.00026 desktop and 0.408 mobile before the responsive-filter correction. A post-fix measurement remains required. Do not present the old `performance-local.json` as current evidence unless its timestamp/source matches a new run.

The new static-page navigation-skeleton case was added after the last run started and has not run. Tests do not establish public-network throughput, fixed frame rates, production deployment or an independent-machine installation.

## Copilot's remaining checks

Admin frontend follow-up: both new browser scenarios pass on the latest source. See the newer frontend report for exact coverage and outstanding broader checks. After applying this package, check date picking and typing, single-bound ranges, clearing/reset, reversed ranges, no matching orders, date-preserving metric/status links, reload/Back/Forward, all select/search filters, and repeated mobile navigation. Expand/collapse daily figures while the neighboring fulfillment card remains its natural height; repeat with narrow screens, dark theme, keyboard use and reduced motion. Current operational queues and inventory intentionally remain current rather than date-filtered; the dashboard now explains this beside the period summary.

1. Review/apply the patch against unchanged original hashes. Keep unrelated `.gitignore`, `.agent.md` and `.vscode` work intact. No commit, push, deployment or credential change is requested.
2. Run relevant regression checks on the final installed source, including account/profile/delivery, guest login and registration bag merging, checkout and exact stock/prices, Seller-owned fulfillment/replies, Admin moderation and retained application/issue history.
3. Exercise pending/ready/error/retry skeleton lifecycles across all 21 entries, desktop/mobile and both motion preferences. Check inert form release, keyboard filters, drawer/dialog focus and Settings-only appearance with the homepage-only black footer.
4. Collect current loading/layout and save timings. Inspect `Server-Timing`, PHP diagnostics and browser traces for any slow requests or initial-connection timeout. Keep observed failures in the evidence.
5. Update the checkpoint and verification records with actual results. Rebuild a source package only after source and evidence settle; an older ZIP is not this implementation.

All mutation checks must use `APP_ENV=testing` and `DB_NAME=bagoliya_test_db`. Run resetting suites serially. Never reset development database `bagoliya_db`, alter private credentials, or stop an unrelated server. Runtime credentials, sessions, uploaded media, traces, dependencies and database exports do not belong in the source ZIP.

## Usage and ownership

The older goal counter is frozen at 1,679,484 tokens while that goal remains blocked on installation access; it does not measure this resumed work or current cost. Account-wide usage tools were unavailable; an internal reviewer returned an account usage-limit error. No alternative provider was launched. Codex then continued the implementation directly.

Codex resumed testing under the user's newer instruction; broader browser verification currently awaits memory recovery. No message was sent to an external Copilot session; this file is the handoff.
