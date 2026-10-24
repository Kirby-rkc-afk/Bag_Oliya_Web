# Antigravity documentation handoff

Updated: 24 October 2026 (Asia/Shanghai). Deadline: 27 October 2026.

The user assigned the formal project documentation to Antigravity. Describe the implemented Customer, Seller and Administrator workflows from the current source and existing role/alignment documents. Antigravity continuation remains restricted to explicitly verified Gemini 3.8 models. This file is a technical handoff, not the final school report.

## Current status

The new security, delivery, motion and connection work is implemented, with coordinated verification **in progress** under root verification session `73513`. Do not describe this run as passed or reuse the earlier counts as verification of the new source. Root will finalize the evidence and package after the run finishes.

The 23 October checkpoint and 116-file ZIP are historical baselines. That ZIP is superseded by the current working tree and is not the current submission package. Preserve the old evidence; do not rewrite it as a new result.

## Changes to document

- **Image delivery:** original-size WebP versions of the two bundled illustrations reduce hero bytes from 2,875,217 to 397,882 and catalog bytes from 2,667,506 to 340,194. PNG originals remain. Homepage/story pictures use format fallbacks; `image-assets.js` maps known bundled paths for display without altering stored records or uploaded URLs. Sprite positioning is preserved.
- **Static delivery:** `includes/assets.php`, `api/assets.php`, `.htaccess` and `router.php` share an extension/path allowlist, gzip negotiation, representation ETags, conditional 304 responses and HEAD handling. Stable CSS/JS revalidate. Sharing-mode assets use private caches; HTML, API records and uploaded proof/media responses remain no-store. All 21 page heads load motion CSS directly and preload common modules. These changes do not guarantee a particular remote connection speed.
- **Sharing/security:** a dedicated loopback origin exposes this project through a temporary Cloudflared tunnel. A separate HTTP Basic preview gate covers pages, assets and APIs before application sign-in. Launch credentials stay in process environment; never put them in documentation, screenshots or source. Forwarded HTTPS/client headers are accepted only from explicitly trusted loopback proxy addresses. Session expiry, JSON request validation, server-side sign-in throttling and existing CSRF/role/ownership checks remain authoritative. The preview gate does not replace account permissions or establish production readiness.
- **Motion/feedback:** shared motion helpers support dialog/drawer dismissal and feedback tied to real actions. Reduced-motion preferences are honored. Connection/busy indicators track requests rather than implying artificial navigation progress. Do not claim a fixed frame rate or zero layout shift.
- **Network recovery:** API reads and writes have bounded waits and plain-language connection errors. Write timeouts tell users to refresh and check whether a change saved before retrying. Revision/request ordering prevents stale responses from replacing newer state; cart/wishlist saves remain serialized. These rules are not a promise of offline checkout or automatic replay of every mutation.

Relevant implementation starts at `includes/security.php`, `includes/assets.php`, `assets/js/backend.js`, `assets/js/connection.js`, `assets/js/motion.js`, `assets/css/motion.css`, `scripts/share.mjs` and `scripts/verify-system.mjs`.

## Commands and evidence

From the project folder, with MySQL running and normal setup already completed:

```powershell
npm.cmd run share -- --check
```

This checks PHP/Cloudflared prerequisites only. It starts neither a server nor a public tunnel.

```powershell
npm.cmd run share
```

This starts the project origin on `127.0.0.1:4174` and prints temporary preview access credentials and a Cloudflare URL. Enter the preview credentials first, then sign in with an application account. Keep the terminal open; Ctrl+C stops its owned origin/tunnel. Share only the intended project preview, not the whole XAMPP web root. Launching the preview is separate from preparing documentation.

```powershell
npm.cmd run verify
```

The unified runner executes logic, backend, sharing and browser checks **serially**, using `APP_ENV=testing` and `bagoliya_test_db` for mutation checks. It saves per-stage logs and `summary.json` under `artifacts/verification-<run-id>/`. Coordinate with root before running it: another resetting suite must not run concurrently. Never reset `bagoliya_db`.

Use root's completed summary/logs for final counts, current ZIP metadata and screenshots. Local checks do not establish an independent-machine installation, a completed public-tunnel rehearsal or a production security audit. Live payment, courier, chat, payout and notification integrations remain outside the implemented release.
