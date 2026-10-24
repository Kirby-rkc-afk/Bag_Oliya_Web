# BAG’Oliya agent handoff

Authoritative workspace: C:/xampp/htdocs/Bag_Oliya_Web. Deadline: October 27, 2026. Read [checkpoint.md](checkpoint.md) first for current process handles, ownership and evidence. Antigravity’s motion/security work is recorded in [codex-handover.md](codex-handover.md); Codex has continued from those actual files.

## Authorization and model

The user authorizes continuing the existing implementation. Antigravity continuation must explicitly use a verified **Gemini 3.8** model. The authenticated catalog previously listed gemini-3.8-flash-high, gemini-3.8-flash-medium and gemini-3.8-flash-low. Do not use a default or substitute model. A listing alone does not prove quota or a completed run.

An old headless read-only review had restricted permissions and returned only a documentation review; see [agent-review.md](agent-review.md). Those historical read-only instructions do not restrict later user-authorized implementation. Use normal interactive permissions when required; never bypass a denied command. A checkpoint does not automatically launch another provider after a service limit.

## Preserve the approved system

- Work on the current 21 PHP entries, PHP/MySQL APIs and existing vanilla JS/CSS. The older .worktrees/antigravity prototype is not authoritative; do not merge it wholesale.
- Retain the ZALORA-inspired cream/brown/terracotta styling, separate home/catalog/product/Our Story, contextual search, account sidebar, Settings-only appearance controls and homepage-only black footer.
- Server authorization, ownership, historical item prices, stock reservation/restoration and revision checks remain authoritative. Seller fulfillment is Pending → Packed → Shipped → Delivered on owned items. Customer cancellation/delivery edits require all items Pending. Admin exceptional item changes require issue resolution with a note.
- Customer Pending application withdrawal and own Open report editing are now included. Admin application/issue deletion is soft archive with a required reason. Retain submitted details, proof ownership, previous report versions, replies, resolutions and audits. Protect Approved/linked Seller applications; archived records remain read-only and do not count as open or block new reports.
- CSS/JS revalidate; all PHP/media are private/no-store. Cloudflare configuration is pending. Do not promise fixed frame rates, zero CLS, OWASP certification or production deployment based on local checks.
- Keep COD/simulated payment scope. Do not add live payments, payouts, courier integration, chat, reviews or notifications.

## Runtime and safe verification

XAMPP URL: http://localhost/Bag_Oliya_Web/index.php. Optional launcher npm.cmd run dev uses port 4173. PHP: C:/xampp/php/php.exe. Local demonstration accounts: see [README](../README.md).

All mutation tests must use APP_ENV=testing and bagoliya_test_db. **Never reset development database bagoliya_db.** Coordinate database ownership before resetting; backend and browser suites must run serially.

- npm.cmd test: JavaScript logic checks.
- npm.cmd run test:backend: PHP fixtures and two HTTP suites, sequential on port 4182.
- npm.cmd run test:e2e: separate PHP server on port 4183; installed Edge can be selected with PLAYWRIGHT_CHANNEL=msedge.

Read [verification-2026-10-23.md](verification-2026-10-23.md) and the current checkpoint before claiming a pass. A timeout, source inspection or test discovery is not a completed browser run. The earlier clean-copy package rehearsal covers an older candidate; rebuild only after source and documentation settle.

## Next handoff duties

Finish any active verification, fix demonstrated failures, update the checkpoint and evidence documents, then rebuild the clean submission package. Preserve traces/logs under ignored artifacts. Do not commit, push, deploy, alter credentials, reset development data or claim external review work that was not performed.
