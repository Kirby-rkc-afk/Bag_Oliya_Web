# BAG’Oliya delivery roadmap

Deadline: **October 27, 2026**. The storefront and role screens now connect to PHP/MySQL. Automated logic/backend, cumulative 20-scenario browser coverage, frozen source packaging and the same-host fresh-copy rehearsal are complete. Independent-machine installation, team/rubric records and presentation rehearsal remain manual work. [Dashboard and role alignment](dashboard-alignment.md) records the implemented permissions and report definitions.

## October 22 — Frontend foundation completed

- [x] Shared visual system, responsive public navigation, workspace sidebars, feedback, and keyboard handling.
- [x] Homepage, separate catalog/product pages, filters/search/sorting, price bounds, pagination, gallery, wishlist and bag controls.
- [x] Maker directory and public maker/shop pages.
- [x] Customer-first registration/login, profile, delivery, order history/details and access feedback.
- [x] Seller application and Seller product/shop forms.
- [x] Admin application review, category/user management, and read-only activity filters.
- [x] Cart, checkout and confirmation screens.
- [x] Dedicated Our Story, Wishlist, Delivery and Settings pages; shared account sidebar/mobile menu.
- [x] Contextual header search without a dropdown; fewer repeated calls to action.
- [x] Homepage-only black footer in both modes.
- [x] System/Light/Dark appearance with iPhone-style switches only in Settings.
- [x] Consistent upload presentation and current-record category/maker highlights.

The original browser-local prototype has been replaced by the API-backed application. There is no fallback demo state when PHP/MySQL is unavailable.

## October 23 — Role alignment and PHP/MySQL implementation

- [x] Seller-owned products, shop profiles and fulfillment: Pending → Packed → Shipped → Delivered.
- [x] Seller Pending/Packed queues, separate sold-out/low-stock alerts, recent orders, shop-completion reminders and issue replies.
- [x] Admin read-only order oversight and required-note exceptional issue resolution; no routine fulfillment/order deletion.
- [x] Admin product feature/hide/show/soft-removal and shop hide/show moderation, without Seller product/shop editing.
- [x] Customer all-items-Pending cancellation/delivery edits and original/remaining/cancelled item values.
- [x] Customer/Seller reports of owned items, including Cancelled items; one unarchived open issue per item across both roles.
- [x] Customer withdrawal of their own active Pending application, preserving its record; later valid submission gets a new ID when no active Pending/Approved application or linked shop exists.
- [x] Customer edits to type/description on their own self-reported Open, unarchived issue, retaining earlier versions and server-derived actor/time.
- [x] Admin application/issue Delete controls perform required-reason archives; submitted/review/report/reply/resolution history remains retained and archived records are read-only. Approved or linked Seller applications are protected.
- [x] Exclude archived issues from open counts/reply queues and duplicate-open detection; archive operations do not change order statuses, totals or stock.
- [x] Reports limited to 20–500 characters; replies/Admin notes to 1–500 characters.
- [x] Shared item IDs/status migration, derived overall status and once-only eligible stock restoration.
- [x] Admin dynamic date filters, status breakdown, daily non-cancelled order value, delivered value and seller performance.
- [x] Normalized MySQL tables with JSON extras for users, categories, shops, products, applications, orders/items, issues/replies, activity, cart and wishlist.
- [x] PHP sessions, hashed passwords, Customer registration, login/logout, saved profile/delivery details and server role/ownership checks.
- [x] CSRF-protected APIs, prepared SQL, authoritative validation, database transactions and revision-conflict responses.
- [x] Persisted account-owned cart/wishlist, server-calculated checkout, historical item prices and stock reservation.
- [x] Validated media storage with opaque URLs; proof documents restricted to owner/Admin.
- [x] Non-destructive setup for missing schema/empty-database seed; ten sample accounts with each maker linked to a Seller.
- [x] PHP development server on port 4173 and Apache/XAMPP routing for protected pages/private paths.
- [x] Convert all 21 root application pages to actual `.php` entries with shared `includes/pages.php` initialization and authentication/role guards before protected-page output.
- [x] Use `DirectoryIndex index.php`; known legacy `.html` page URLs redirect 308 to `.php`, preserving query strings. Remove the old `page.php`/`readfile` gateway and root HTML page files.
- [x] Integrate native CSS/JavaScript skeletons, loading feedback, badge/progress/entrance effects and card interactions; recorded browser checks cover loading/error workflows and normal/reduced-motion dialog behavior.
- [x] Correct Apache security/error/redirect headers and cache policy: PHP/API/media private, mutable CSS/JS revalidated, static images/fonts cached longer with replacement URLs/versioning. Twelve focused read-only Apache header checks pass; Cloudflare deployment is pending.

JavaScript/CSS remain ordinary assets for DOM behavior and styling. PHP page initialization and access guards are server-side; dynamic client-rendered sections remain in the existing DOM modules.

Start MySQL, run `npm.cmd run setup`, then `npm.cmd run dev`. Setup preserves existing records; clearing browser storage does not reset database data. XAMPP Apache is an alternate runtime at `http://localhost/Bag_Oliya_Web`. The screen hub does not bypass authentication.

Seed demonstration accounts: `maria@example.com`, `lina@example.com`, and `admin@example.com`, each initialized with the secure credentials configured in `APP_SEED_PASSWORD` in your server `.env` file and stored as cryptographic hashes.

## October 23–24 — Complete integration verification

The current October 23 continuation has passed **35 JavaScript checks, PHP order/management service checks and 34 HTTP tests**: 21 original lifecycle tests (20 scenarios plus parent), then 13 new CRUD tests (12 scenarios plus parent). The backend rerun completed with exit code 0; [raw output](../artifacts/backend-resume-final-2026-10-23.log) is retained. See [verification evidence](verification-2026-10-23.md) and the [checkpoint](checkpoint.md) for current outcomes. Mutation tests use only **bagoliya_test_db**, sequentially to avoid conflicting resets; never reset the development database.

All **20 unique current Edge scenarios passed across three runs**: [initial 14/20](../artifacts/browser-resume-full-2026-10-23.log), [targeted 4/6](../artifacts/browser-resume-targeted-2026-10-23.log), then [final 2/2](../artifacts/browser-resume-final-two-2026-10-23.log), exit 0 in 4.1 minutes. This includes Guest continuity, Customer/Admin/Seller CRUD and desktop/mobile motion checks. It is cumulative coverage, not one clean 20-case run. Earlier failures remain recorded. Helpers for non-authentication workflows use real API sign-in; dedicated storefront cases retain UI authentication. Runtime budgets changed without weakening business assertions.

- [x] Preserve recorded baseline logic/service/HTTP evidence, including PHP routes and legacy redirects; record current continuation results separately.
- [x] Maintain isolated browser scenarios for PHP storefront/role workflows, including Guest selection through login/registration and the new history-preserving CRUD actions; discovery is separate from passing execution.
- [x] Preserve one Guest product/quantity choice for up to one hour in its tab, merge it into the account bag safely after authentication, and verify stock/retry/account-switch behavior in logic checks.
- [x] Isolate testing session cookies/storage from development, and verify cookie rejection, legitimate login retention and private log-path denial.
- [x] Complete the current isolated HTTP/backend regression for auth, CSRF, role/ownership, persistence and projections.
- [x] Verify checkout/stock reservation, customer all-Pending actions, owned-item fulfillment and issue resolution transaction behavior.
- [x] Verify duplicate-open-issue prevention, once-only stock restoration, and stale revision conflicts.
- [x] Verify public moderation restrictions, private proofs, file validation and protected paths.
- [x] Verify Guest login/registration continuity, bag merge/reload, shopping/checkout and mobile navigation in the recorded browser scenarios.
- [x] Verify Seller editing/owned-item packing, Admin application approval/moderation/issue resolution and relevant backend role/status denials.
- [x] Complete HTTP checks for own-Pending withdrawal/new-ID reapplication, own-Open report editing/history, archive reason validation, protected approved/linked applications, archived read-only state and unchanged order/stock data.
- [x] Complete all four new browser scenarios for withdrawal/edit/archive controls, persisted history and operational feedback.
- [x] Verify the covered catalog/search/mobile-navigation and homepage-only footer behavior; retain the separate-page design in source.
- [x] Verify Settings appearance persistence and the black homepage footer in both modes.
- [x] Verify upload validation through API/service checks, pagination through logic checks and photo-dialog behavior through desktop/mobile browser checks. Final presentation assets still need team selection.
- [x] Verify reporting/status/value rules and archived-issue exclusion through logic/API coverage; Admin/Seller browser scenarios cover their named workflows rather than every metric link.
- [x] Verify covered loading/error recovery and desktop/mobile dialog behavior with both motion preferences. No zero-CLS or fixed streaming-frame-rate guarantee is made.
- [ ] Configure and verify Cloudflare only when an actual deployment is authorized; preserve origin cache directives and bypass all session-aware PHP/API/root routes. Local headers do not establish a deployed edge cache.

## October 25 — Fix integration and presentation defects

Resolve issues found by the isolated checks and browser review. Preserve the approved role model and shared report definitions. Keep Seller publication separate from Admin moderation, and keep Admin order changes inside the recorded issue-resolution path.

Confirm profile/delivery updates preserve unrelated details, carts/wishlists survive sign-out/sign-in, orders retain historical prices, and every maker’s Seller account sees only its own shop/fulfillment data. Do not import the workbook’s unmatched issue/order IDs without resolving them.

## October 26 — Clean installation and submission preparation

- [x] Freeze the final 116-file source ZIP with 21 PHP entries and verify every ZIP-entry hash. The 102 non-documentation source files still match it; newer evidence docs intentionally supplement the unchanged archive. See [package metadata](../artifacts/package-release-2026-10-23.json).
- [x] Complete the final packaged-copy rehearsal: 13/13 checks pass, exit 0, on the same host, including setup/record-preservation checks. Only the test database was reset and the owned port-4184 server stopped. See [rehearsal evidence](../artifacts/package-rehearsal-release-2026-10-23.json).
- [ ] Record independent-machine installation if required by the team's submission process.
- [ ] Team-check the exact rubric and select final screenshots; prepare a separate illustrative database data export only if required. Configuration example, sample accounts and installation instructions are included in the frozen source.
- [x] Draft the actual system architecture, 13-table ERD, roles, business rules, documentation readiness and durable continuation checkpoint.
- [ ] Complete the AI usage log and resolve stale Influencer wording in the source proposal’s setup instructions.
- [ ] Rehearse the role-based demonstration with COD/simulated payment only.

## October 27 — Deadline buffer

Reserve this day for critical fixes, final installation verification and demonstration rehearsal. Show discovery, Customer validation/checkout, Seller product management/owned-item fulfillment, and Admin application review/moderation/issue resolution.

Live gateways, courier/GPS tracking, chat, reviews, automated notifications, recommendations, social login, payouts and exports remain outside this release. No new Admin responsibilities beyond the approved role model are added.

