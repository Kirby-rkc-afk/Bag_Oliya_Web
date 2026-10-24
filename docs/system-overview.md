# BAG’Oliya system overview

Source review: October 23, 2026 (Asia/Shanghai). This document describes the current implementation and approved release scope. Verification status is recorded separately in [documentation readiness](documentation-readiness.md) and the [checkpoint](checkpoint.md).

## Purpose and release scope

BAG’Oliya is a marketplace for Filipino bags and the makers behind them. Guests discover bags and maker stories; Customers manage their account and purchases; approved Sellers operate their shops; Administrators oversee marketplace participation, content and reported order problems.

The release includes product discovery, accounts, seller applications, products/shops, cart/wishlist, checkout, item fulfillment, order issues, moderation and dashboards. Checkout supports Cash on delivery and Simulated card. No live card charge, payment gateway, courier/GPS service, chat, reviews, payouts or automated notification service is included.

The proposal and sample workbook are reference material. Workbook orders/issues have not been imported into the application. Maker identities and the initial catalog are illustrative data; local asset origins are listed in [asset notes](asset-notes.md).

## How the application works

The application has **21 PHP page entries**. PHP initializes pages and checks protected-page access before output. JavaScript builds and updates dynamic page sections through the DOM; CSS controls presentation. Converting page entries to PHP does not mean all content is rendered on the server.

```mermaid
flowchart LR
    Browser[Browser: PHP page markup, JavaScript DOM, CSS]
    Pages[PHP page entries and shared page guards]
    API[JSON API: session, CSRF, authorization, validation]
    Commands[Management and order commands]
    Repository[Prepared SQL repository and transactions]
    Database[(MySQL / MariaDB)]
    Media[Validated media and protected proof access]
    Browser --> Pages
    Browser <--> API
    API --> Commands
    Commands --> Repository
    Repository <--> Database
    API --> Media
```

The browser requests an authorized state projection from `api/index.php?action=state`. It keeps that response in memory for rendering. A save sends a named command and proposed changes; PHP reloads authoritative records, verifies the actor, validates permitted fields and applies the command. Client-calculated totals or submitted role/ownership fields do not establish authorization.

Marketplace commands run inside a transaction. A revision row is locked, and stale command revisions are rejected with HTTP 409. The repository saves the authoritative state into related tables and increments the marketplace revision. Cart/wishlist have account-specific rows and a separate save path. Browser saves are queued so checkout can wait for pending bag updates. The list adapter retains the newest draft while older acknowledgements arrive, rejects stale refresh snapshots, and restores the last confirmed lists if the final save fails. Five deferred-response regressions cover that coordination. This is a state-snapshot command design, rather than one independent API endpoint per database row.

Browser account data does not fall back to demo records when PHP/MySQL is unavailable. Appearance preferences remain local to the browser. The historical filename `demo-store.js` is retained as an adapter; the normal browser runtime uses `backend.js` and server data.

Source references:

- [Page registry and pre-output guards](../includes/pages.php), `app_pages()` and `app_page_start()`.
- [API dispatch](../api/index.php), state/login/register/list/commit actions.
- [Client API adapter](../assets/js/backend.js), `requestApi()`, `saveBackend()` and `flushLists()`; [deferred-response regressions](../tests/backend-client.test.mjs).
- [State repository](../includes/repository.php), `app_load_state()`, `app_lock_revision()`, `app_save_state()` and account list functions.

## Roles and boundaries

| Role | Main responsibilities | Boundaries |
| --- | --- | --- |
| Guest | Browse/search/filter bags, view product/maker stories and public information; carry one selected product/quantity into sign-in or registration. | Selection is tab-scoped and expires after one hour; it is not a full anonymous cart. Private accounts, orders and workspaces still require sign-in. |
| Customer | Register/sign in, maintain profile/delivery details, save products, shop, track owned orders, submit/update/withdraw a Pending Seller application, and report/edit owned order issues. | Withdrawal requires their own active Pending application. Issue edits require their own self-reported Open, unarchived report. Order cancellation/delivery edits require every item Pending. Cannot change fulfillment or resolve issues. |
| Seller | Maintain own shop/products/photos/prices/stock, fulfill own order items, report owned items and reply to relevant issues. May purchase from other shops. | Cannot edit other Sellers’ records, buy own products, cancel fulfillment directly, remove Admin moderation or delete products with order history. |
| Administrator | Review Seller applications, archive eligible applications/issues with a reason, moderate products/shops, manage categories/users, inspect orders/reports/activity and resolve reported issues. | Approved or linked Seller applications are protected. Archives retain history and do not change orders/stock. No routine fulfillment, order deletion, or editing Seller prices/stock/product details/shop stories. Item changes occur only through issue resolution with a note. |

Registration creates a Customer regardless of submitted role. Seller access comes from an approved application linked to one shop. PHP sessions identify the active account; account status is checked against database records. API responses omit password hashes and restrict private records and other Sellers’ order items. Public catalog visibility respects Seller publication and Admin moderation separately.

Source references: [session and role projection](../includes/bootstrap.php), `app_session()` and `app_project()`; [management authorization](../includes/management.php), `app_mgmt_role()` and `app_management_command()`; [order authorization](../includes/orders.php), `app_order_command()`.

## Main workflows and rules

**Guest selection and sign-in:** Add to bag stores one product/quantity choice in the current tab’s `sessionStorage`, then opens sign-in with a return path to the account bag. Switching to registration preserves that return path. The choice expires after one hour. After authentication, it is merged into the account bag subject to current stock, product/shop visibility and own-shop restrictions. A stored absolute target prevents retrying a lost save response from adding the same choice twice. This provides sign-in continuity for one choice, not an anonymously editable bag of multiple products. Focused logic and browser continuity checks passed; the [checkpoint](checkpoint.md) records the earlier runtime delays and subsequent successful runs. Source: [choice handling](../assets/js/cart-intent.js), `rememberCartIntent()` and `resumeCartIntent()`; [storefront integration](../assets/js/app.js), `addToCart()`.

**Authentication form readiness:** Login and registration forms explicitly use POST and initially disable their submit buttons. The Customer module enables those buttons after attaching the page handlers. This prevents early interaction from taking the native default GET path before the API-backed handlers are ready. The browser suite includes a delayed-handler regression; its actual run evidence is separate from this source description. Source: [login markup](../login.php), [registration markup](../register.php) and [handler initialization](../assets/js/customer-ui.js).

**Seller onboarding:** Customer submits shop/contact/story information and required photos, plus optional private proof. They can update or withdraw only their own active Pending application. Withdrawal records the server-derived actor/time and keeps the submitted record. A later submission receives a new application ID, provided there is no other active Pending/Approved application or linked shop. Admin approves or rejects an active Pending application. Approval links a shop to that Customer account and assigns Seller access. Account administration cannot bypass this approval path.

**Product lifecycle:** Seller creates or edits owned products and can publish/unpublish them. Admin can feature/unfeature, hide/show or soft-remove a listing with a reason, and hide/show shops. A Seller edit cannot clear Admin hidden/removed flags. A product referenced by historical order items cannot be deleted; unpublishing preserves that history.

**Checkout:** PHP compares the requested items to the account’s saved bag, rechecks availability/ownership/stock, calculates prices from current records, records historical unit prices and reserves stock. The order and stock changes are saved together, and the account bag is cleared after successful creation. Simulated payment does not confirm a real transfer of money.

**Fulfillment:** Seller advances an owned item through **Pending → Packed → Shipped → Delivered**. Cancelled and Delivered are terminal for routine Seller fulfillment. An overall order status is derived from its items: all Cancelled gives Cancelled; remaining all Pending gives Pending; remaining all Delivered gives Delivered; any remaining Pending/Packed gives Processing; otherwise Shipped. Cancelled items do not delay remaining items.

**Customer cancellation/delivery:** Only the buyer can cancel or edit delivery, and every item must still be Pending. Eligible cancellation restores reserved stock once. Admin issue cancellation can restore stock for Pending/Packed items; dispatched/delivered goods are not automatically returned to inventory.

**Issues:** A buyer or owning Seller can report an item, including a Cancelled item. Reports require 20–500 characters; one unarchived open issue per item applies across both reporter roles. A Customer can edit only the type and description of their own self-reported Open, unarchived issue. Each save retains the previous version in `editHistory`, with server-derived actor/time; order/item ownership, replies and resolution fields remain unchanged. The owning Seller can reply with 1–500 characters. Admin resolution requires a 1–500 character note and one action: cancel the reported item, mark it delivered, or leave its status unchanged. A Cancelled item cannot be reopened by a status-changing resolution. Resolutions and fulfillment actions record the actual actor in activity logs.

**Application and issue archives:** Admin controls labelled Delete perform a history-preserving archive with a required 1–500 character reason and server-derived actor/time. Approved applications or records linked to a Seller/shop cannot be archived. Archived applications keep submitted/proof/review details; archived issues keep the report, edit versions, replies and any resolution. The records remain in authorized state projections and history views, while active queues and operational counts exclude them. Archived issues are read-only: edits, replies and resolutions are rejected. They do not block a later report for the same item. Archiving does not change any order item, total or stock. Application withdrawal also retains the original record rather than physically deleting it.

Source references: [product/application commands](../includes/management.php), including `app_mgmt_application_verified()` and `app_management_command()`; [authoritative order rules](../includes/orders.php), including `app_order_issue_update()`, `app_order_issue_delete()` and `app_order_command()`; [Customer history UI](../assets/js/customer-ui.js), [Admin archive UI](../assets/js/admin-ui.js) and [Seller issue history](../assets/js/seller-ui.js).

## Database structure

The [schema](../database/schema.sql) defines **13 InnoDB tables**, using `utf8mb4`. Explicit columns store identifiers, ownership, statuses, prices and stock. JSON payloads retain extra presentation fields such as stories and image references. The payloads do not replace the relational foreign keys.

| Table | Purpose and important relationships | Schema line |
| --- | --- | --- |
| `users` | Account details, hashed password, role/status; unique email. | 3 |
| `categories` | Product classification; unique name. | 16 |
| `creators` | Seller shop; unique linked `user_id` and `seller_id`. | 24 |
| `products` | Shop/category ownership, prices, stock, publication and moderation flags. | 38 |
| `applications` | Customer-owned Seller application/review status; payload retains withdrawal/archive actor, time and reason alongside submitted details. | 60 |
| `orders` | Buyer, original total, date, payment label and derived overall status. | 71 |
| `order_items` | Order/product/Seller links, stable item ID, quantity, historical unit price and item status. | 85 |
| `issues` | Links one reported item to buyer/Seller, reporter, status and resolution; payload retains edit versions and archive metadata. | 105 |
| `issue_replies` | Seller responses linked to an issue and Seller shop. | 130 |
| `activity_logs` | Actor/action/details and timestamp; actor reference can be retained as null after allowed deletion. | 145 |
| `cart_items` | Product quantity and ordering per account. | 158 |
| `wishlist_items` | Saved product ordering per account. | 169 |
| `app_revision` | Singleton marketplace revision used for transaction locking/conflict checks. | 178 |

Order items retain links to their original products and Sellers. Foreign keys prevent deleting referenced historical products. Shop/product identities use combined foreign keys so an item cannot silently switch to a different Seller. Application commands enforce the single-open-issue rule while holding the revision lock; this rule is not a separate database unique constraint.

The ERD below reflects those 13 tables. Nullable actor references are shown as optional; combined identity checks are described in relation labels. `app_revision` has no foreign key to another table.

```mermaid
erDiagram
    users ||--o| creators : "one linked shop per user"
    users ||--o{ applications : submits
    users ||--o{ orders : buys
    creators ||--o{ products : "creator_id and seller_id"
    categories ||--o{ products : classifies
    orders ||--o{ order_items : contains
    products ||--o{ order_items : "product_id and seller_id"
    order_items ||--o{ issues : "item_id, order_id, seller_id"
    orders ||--o{ issues : "order_id and customer_id"
    users o|--o{ issues : reported_by
    users o|--o{ issues : resolved_by
    issues ||--o{ issue_replies : has
    creators o|--o{ issue_replies : seller_id
    users o|--o{ activity_logs : actor_user_id
    users ||--o{ cart_items : owns
    products ||--o{ cart_items : selected
    users ||--o{ wishlist_items : owns
    products ||--o{ wishlist_items : saved
    app_revision {
        tinyint id PK
        bigint revision
    }
```

## Reports and dashboard meaning

Admin date filters select historical order lines for status counts, daily non-cancelled order value, Delivered value and Seller performance. Current pending applications, open issues, stock alerts and activity are separate operational figures. Archived applications/issues are excluded from active counts; withdrawn applications are no longer Pending. Seller dashboards show only owned work, products, stock alerts, relevant issues and item values.

An order line is one item row; units are summed quantities. Non-cancelled order value includes unfulfilled lines, calculated from historical quantity × unit price. Neither that value nor Delivered value proves payment receipt, profit or Seller payout eligibility. Full definitions and stock/status decisions are in [dashboard alignment](dashboard-alignment.md).

## Media, sessions and runtime

The shared motion layer provides skeletons, loading buttons, badges, progress/entrance effects and card feedback through native CSS/JavaScript. Loading feedback and reduced-motion behavior must be checked against actual network and accessibility states. Reserved header space and placeholders aim to reduce shifts; they do not establish zero CLS or a guaranteed streaming frame rate. Current verification belongs in the [verification record](verification-2026-10-23.md).

PHP page/API/media responses, including `api/media.php?file=...`, stay private/noncacheable; Apache also enforces that policy. Under Apache, mutable JavaScript/CSS revalidate, static images/fonts have a seven-day freshness lifetime and require changed URLs/versions when replaced, and security headers cover errors/redirects. Cloudflare rules are deployment guidance only: cache origin-respecting static assets and bypass PHP/API/root pages. No live domain integration has been applied or verified. The development server does not process `.htaccess` and therefore does not reproduce Apache's static/error-header policy; see [security controls and deployment limits](cyber-security.md).

Uploads are checked by actual content type, allowed format, size and image dimensions. Images are limited to JPG/PNG/WebP; proof uploads can additionally be PDF. Files use opaque identifiers. Private proof reads require its owner or an Administrator. Server/config/storage paths are blocked from normal public access. Source: [media validation](../includes/media.php), [media access](../api/media.php), [Apache rules](../.htaccess) and [development router](../router.php).

Development retains the `bagoliya_session` cookie and `storage/sessions` directory. `APP_ENV=testing` uses the separate `bagoliya_test_session` cookie and `storage/sessions-testing` directory, because cookies are shared across ports on the same host. The coordinated HTTP regression verifies that a development-named cookie does not authenticate against the test server. Root `.log` files are denied by Apache rules; the development router also rejects them. The existing root `debug.log` is an unverified-provenance Crashpad diagnostic, not application content or test evidence.

Run with PHP 8 plus PDO MySQL, mbstring and fileinfo, and MySQL/MariaDB. XAMPP Apache serves `http://localhost/Bag_Oliya_Web/index.php`; the optional Node launcher starts PHP on port 4173. Node is used for tooling and is not required by Apache to serve the application.

`scripts/setup.php` creates missing schema and seeds an empty database. Repeating normal setup preserves existing records. Destructive reset is explicitly restricted to `APP_ENV=testing`, `bagoliya_test_db` and `--reset`. Initial accounts and configuration instructions are in [README](../README.md) and [database setup](../database/README.md).

The current continuation has passed **35 JavaScript checks, PHP order/management service checks and 34 HTTP tests**: the original lifecycle suite passed 21 tests (20 scenarios plus parent), followed sequentially by 13 CRUD tests (12 scenarios plus parent). The backend rerun completed with exit code 0; raw output is in [the backend log](../artifacts/backend-resume-final-2026-10-23.log). **All 20 unique Edge scenarios passed across three runs:** the initial run passed 14/20, its six-case follow-up passed 4/6, and the final two-case follow-up passed 2/2 with exit code 0 in 4.1 minutes. This is cumulative coverage, not a single clean 20-case run. See the [verification record](verification-2026-10-23.md) and [final two-case log](../artifacts/browser-resume-final-two-2026-10-23.log) for evidence and runtime limits.

The final frozen source ZIP contains **116 files and 21 PHP page entries**, with all ZIP-entry hashes verified. Its fresh-copy rehearsal passed **13/13 checks**, exit code 0, on the same host; only the test database was reset and the owned port-4184 server was stopped. [Package metadata](../artifacts/package-release-2026-10-23.json) and [rehearsal evidence](../artifacts/package-rehearsal-release-2026-10-23.json) identify that release. The 102 non-documentation source files still match the tested ZIP; these evidence documents are newer by design and do not change the frozen archive. Independent-machine installation, team/rubric records and timed presentation rehearsal remain manual submission work.
