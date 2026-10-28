# Antigravity to Codex handover

**Date:** October 23, 2026  
**Original author:** Antigravity (Gemini 3.8)  
**Follow-up review:** Codex, October 23, 2026  
**Workspace:** `C:/xampp/htdocs/Bag_Oliya_Web`

This handover records Antigravity's motion/loading work and the follow-up cache/security corrections. Continue from the actual source and [current checkpoint](checkpoint.md); the list below does not replace verification results or the approved role rules.

## Motion and loading changes

Antigravity added the shared `assets/css/motion.css` layer, imported by `styles.css` and `workspace.css`, with skeletons, button loading states, badge feedback, a page progress indicator, card interactions and entrance effects. Public catalog/product/maker templates contain loading placeholders. JavaScript integration is in `site-shell.js`, `app.js`, `customer-ui.js` and `shopping-ui.js`.

The design uses native CSS and JavaScript without adding a motion library. Transform/opacity animation can reduce layout work, but CSS also includes effects such as shadows. There are no measured guarantees of locked 60 fps during streaming, zero layout recalculation or zero cumulative layout shift. The reserved header space and skeleton sizes are layout-stability measures whose results must be observed at actual screen sizes and content lengths.

Reduced-motion behavior and delayed/failed hydration need verification alongside the normal animation state. Loading feedback must preserve retryable forms and keyboard access, and indicate actual application state rather than implying that a timed page sweep measures network completion. See the current source and verification notes for subsequent fixes rather than relying on earlier descriptions of full accessibility compliance.

## Cache policy after Codex review

The user's question about caching every data item was resolved as follows: shared caches can accelerate static assets, while session state, account records, CSRF tokens and changing order/inventory data require private responses. Cloudflare configuration has **not** been applied or verified on a live domain in this workspace.

The original Apache rules gave mutable JavaScript/CSS a seven-day freshness lifetime and also overrode PHP's public-media cache header. The follow-up policy intentionally separates them:

| Resource | Current Apache policy |
| --- | --- |
| All PHP, including application pages, `/api/index.php` and `/api/media.php` | `Cache-Control: no-store, no-cache, must-revalidate, private` |
| CSS and JavaScript, including module imports | `Cache-Control: public, max-age=0, must-revalidate` |
| Static images and fonts | `Cache-Control: public, max-age=604800, stale-while-revalidate=86400` |

Stable CSS/JS URLs revalidate so new frontend releases can be fetched. Static image/font replacements require a new URL/version and updated references; a deployed edge cache may also require a purge. Already-fresh copies from an older seven-day policy can remain in a browser until their previous lifetime expires; a hard reload or release URL change handles that transition.

Both uploaded public photos and private proofs use **`api/media.php?file=<opaque-name>`**. There are no separate `?id=` or `?proof=` endpoints. Media metadata controls private access; owners and Administrators can read private proofs. Because this shared endpoint starts a session even for public files, keep it outside shared caches. Its PHP public-photo branch now also emits private/no-store, consistently with Apache and the development server. A sessionless public-media endpoint is future work, not part of this correction.

Security headers now use Apache `always`, after clearing success-table copies, to cover redirects/errors without duplicate PHP values. `X-Powered-By` is removed from both header tables. See [security controls and limitations](cyber-security.md) and Apache's [header-table documentation](https://httpd.apache.org/docs/2.4/mod/mod_headers.html#header).

## Cloudflare deployment guidance

No domain, DNS records, WAF rules or dashboard settings are claimed as deployed. When an actual host is available:

- Bypass shared caching for all PHP paths, every `/api/` route and the root URL serving `index.php`, adjusted for the deployed base path. Keep the media route bypassed regardless of its query string.
- Limit static caching to `/assets/` and respect origin cache headers. Do not override CSS/JS with a longer browser or edge freshness lifetime. Cloudflare explains the [interaction between origin directives and TTL settings](https://developers.cloudflare.com/cache/concepts/cache-control/).
- Use HTTPS with a valid origin certificate and Full (Strict). Apply WAF/rate-limit rules appropriate to the actual deployment, then verify them; documentation alone does not activate protection.
- Inspect live headers/cache status for static resources, account/API responses and denied proofs. Do not infer cache hits, performance gains or private-data isolation from `.htaccess` source alone.

PHP's development server does not read `.htaccess`, so Apache-specific caching and error headers must be checked through Apache.

## Test evidence and limitations

Antigravity reported 35 JavaScript checks plus passing PHP fixtures/unit checks and 21 HTTP checks (20 lifecycle scenarios plus their parent). These are prior results. The Codex continuation now passes 35 JavaScript checks, PHP services and **34 HTTP tests**: 21 original lifecycle tests (20 scenarios plus parent), followed sequentially by 13 new CRUD tests (12 scenarios plus parent). The backend rerun exited 0; [raw output](../artifacts/backend-resume-final-2026-10-23.log) is retained. **All 20 unique Edge scenarios passed across three runs**: [initial 14/20](../artifacts/browser-resume-full-2026-10-23.log), [targeted 4/6](../artifacts/browser-resume-targeted-2026-10-23.log) and [final 2/2](../artifacts/browser-resume-final-two-2026-10-23.log), exit 0 in 4.1 minutes. This is cumulative coverage, not a single clean 20-case run or an exhaustive visual audit. Use [the verification record](verification-2026-10-23.md) and checkpoint for the newest outcomes. Backend tests target `bagoliya_test_db`, never the development database.

Non-authentication workflow helpers use real API authentication, while dedicated storefront cases still exercise the login/registration UI. Action/navigation budgets are 45 seconds; the long Admin workflow has a 180-second budget. Business assertions were not weakened.

The final frozen source ZIP contains **116 files and 21 PHP entries**, with every ZIP-entry hash verified. Its fresh-copy rehearsal passed **13/13 checks**, exit 0, on the same host; only the test database was reset and the owned port-4184 server stopped. See [package metadata](../artifacts/package-release-2026-10-23.json) and [rehearsal evidence](../artifacts/package-rehearsal-release-2026-10-23.json). The 102 non-documentation source files still match the tested ZIP; newer evidence documents supplement the unchanged archive. Independent-machine installation, team/rubric records and a timed presentation remain manual work.

The backend lifecycle suite timeout was raised to `300000ms` to accommodate the Windows runtime. A longer timeout does not prove performance or rule out failures. The cache/header correction passed 12 read-only local Apache checks, including error/redirect headers, private-proof denial, the resource-specific cache policies and conditional CSS revalidation (HTTP 304). Every checked response had one value per security header and no `X-Powered-By`. This check did not reset a database or run login/order writes. It is not a penetration test, an OWASP certification or proof of a live Cloudflare setup.

## Demo rehearsal using actual seed data

Use an isolated test/demo environment for any write rehearsal; ordinary development data can differ from the initial seed. Open the configured local Apache project URL or the PHP development server described in [README](../README.md).

1. Browse `index.php` and open `product.php?id=1` (seed product: Isla Abaca Tote). As a Guest, choose a quantity and add it to the bag; signing in is required before opening the account bag.
2. Sign in as Customer `maria@example.com` using the confidential password configured in server `.env` (`APP_SEED_PASSWORD`). Confirm that the pending guest selection is merged into the bag, then review quantities and checkout. Payments are Cash on Delivery or simulated confirmation, not a live payment gateway.
3. For an order containing seed product 1, sign in as its owning Seller, `lina@example.com` using the confidential password configured in server `.env`, and move only that Seller's item through Pending -> Packed -> Shipped -> Delivered. If the catalog was edited, select the account owning the actual ordered product.
4. Sign in as Administrator `admin@example.com` using the confidential password configured in server `.env` to review moderation, applications and issue resolution according to [dashboard alignment](dashboard-alignment.md).
5. Review [demo and submission guidance](demo-and-submission.md) before a packaged-copy rehearsal. Do not reset `bagoliya_db` to restore sample records.

These are seeded local demonstration accounts initialized from server `.env`, not public accounts. Plaintext credentials are not committed to source control.
