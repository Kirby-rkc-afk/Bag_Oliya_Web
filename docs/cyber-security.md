# BAG'Oliya security controls and deployment notes

**System:** PHP 8 / MySQL / Apache / vanilla JavaScript  
**Reviewed:** October 23, 2026  
**Status:** Implemented local controls with limited verification. This is not a production certification, penetration test, or an OWASP compliance assessment. Cloudflare has not been configured or verified for a live domain in this workspace.

## Trust boundaries and authorization

Browser state is an untrusted proposal. PHP validates the authenticated actor, ownership, allowed fields and workflow transitions before saving. `app_page_start()` guards account and workspace pages before emitting markup. `app_project()` returns role-filtered records; public responses omit private accounts, applications, orders, issues and logs. Sellers receive their own order lines and retain Customer capabilities for purchases from other shops.

Commands calculate checkout prices from persisted products, enforce available stock, preserve historical order prices, and validate ownership. State commits compare revisions under a database transaction and revision-row lock; stale commits receive HTTP 409. Cart/wishlist and authentication routes have their own validation rather than a client revision comparison.

## Sessions, passwords and CSRF

- Passwords use PHP `password_hash(..., PASSWORD_DEFAULT)` and `password_verify()`, with an 8-72 byte input boundary plus a letter and a number. The hash algorithm/cost follows the installed PHP version.
- Session cookies are HttpOnly and SameSite=Lax, and receive Secure when PHP detects an HTTPS request. Strict session mode is enabled. Session IDs regenerate on login, logout and password change. Testing uses a separate cookie name and session directory.
- State-mutating API POST requests validate a session CSRF token generated from 32 random bytes with `hash_equals()`. Disabled users do not resolve to an authenticated actor.
- Sign-in throttling is **session-limited**: ten attempts in a five-minute window, then HTTP 429. A new session or logout resets the counter. It does not protect against attempts distributed across sessions or clients; persistent account/client throttling remains deployment work.

The current HTTP localhost demonstration does not establish HTTPS cookie behavior or a deployed reverse-proxy trust configuration. Confirm these on the actual HTTPS host.

## Persistence, media and audit history

PDO disables emulated prepares. Request values in writes and user-specific queries are bound parameters; fixed internal reads and schema/revision operations also use literal SQL through `query()` or `exec()`. Application routes do not execute OS commands.

Uploads are checked by content MIME, size and image dimensions. Each file is at most 2 MB; the API rejects a declared request body over 24 MB. Images are limited to 8000 pixels on either side. Uploaded names are random opaque identifiers with an allowed extension, not a submitted filesystem path. Private proofs accept images or PDF and require the owner or an Administrator when served. These checks reduce upload risk; they are not a malware scanner or a guarantee against every malformed file.

Both uploaded photos and private proofs use `api/media.php?file=<opaque-name>`. The metadata determines private access. The endpoint deliberately keeps successful public-photo and private-proof responses **private and noncacheable**, consistently with the Apache policy for all PHP. It starts a session even for public photos; do not force it into a shared edge cache. A future sessionless public endpoint needs separate implementation and verification.

Commands preserve activity records and record actor/action/details. Application-generated timestamps are ISO 8601 values with the `Asia/Shanghai` offset (`+08:00`); database datetime columns are normalized to UTC. Logs are visible through the application only to Administrators. The table is protected by command authorization, not a database-level immutable or external audit system.

## Apache headers and cache policy

`.htaccess` requires the relevant Apache modules and AllowOverride settings. It disables directory indexing and blocks hidden paths, private code/data/tooling directories and project metadata. PHP disables displayed errors and removes `X-Powered-By`.

Apache removes success-table copies of the following headers and sets them with `always`, so PHP responses, redirects and Apache error responses receive one policy value:

- `X-Frame-Options: SAMEORIGIN`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(), camera=(), microphone=(), payment=()`

`X-Powered-By` is removed from both header tables. This follows Apache's [documented pattern for avoiding duplicate headers](https://httpd.apache.org/docs/2.4/mod/mod_headers.html#header).

| Resource | Apache Cache-Control | Update rule |
| --- | --- | --- |
| PHP pages and API/media responses | `no-store, no-cache, must-revalidate, private` | Never place authenticated/session-aware responses in shared caches. |
| CSS and JavaScript, including imported modules | `public, max-age=0, must-revalidate` | Stable source URLs revalidate before reuse. |
| Image and font files | `public, max-age=604800, stale-while-revalidate=86400` | Change the URL/version and references when replacing content; purge a deployed edge cache if needed. |

The PHP development server does not process `.htaccess`; PHP provides its own basic headers and private page/API cache controls. It does not reproduce the complete Apache static/error-header policy.

## Cloudflare deployment plan

These are configuration recommendations, not settings applied by this project:

1. Bypass shared caching for every PHP path (including `api/media.php`), all `/api/` routes and the root URL that serves `index.php`. Match the actual deployed base path; do not rely on a query parameter to distinguish private proofs from public photos.
2. Limit static caching to `/assets/` and respect origin Cache-Control. Keep browser/edge TTL overrides from extending mutable CSS/JS freshness. Cloudflare documents how [origin cache directives and browser TTL interact](https://developers.cloudflare.com/cache/concepts/cache-control/); verify actual response headers and cache status after deployment.
3. Use HTTPS with a valid origin certificate and Full (Strict). Configure any WAF/rate-limit rules for the chosen account and actual traffic; none are active merely because this document exists. Do not enable HSTS preload or include all subdomains before validating HTTPS coverage and ownership.
4. Verify anonymous and signed-in responses at the live edge, including denied proofs, before describing the integration as deployed. Record the applied dashboard rules and tested domain separately.

## Verification scope

The October 23 source review found the PHP/media cache override, mutable-source cache lifetime and missing security headers on Apache errors. The focused correction changes Apache headers/cache policy and this documentation; it does not redesign authentication or the media endpoint.

After the correction, **12 read-only local Apache checks passed**: public PHP page, health response, protected account redirect, CSS, JavaScript, font, image, denied source path, missing static file, public uploaded photo, anonymous private-proof denial and conditional CSS revalidation (HTTP 304). Each response contained exactly one value for each of the four security headers and no `X-Powered-By`; the configured cache policy matched where applicable. The private proof returned HTTP 403, and media remained private/noncacheable. These requests made no database changes or login attempts and do not verify a Cloudflare deployment. See the current checkpoint and verification report for broader test-run results and remaining work.
