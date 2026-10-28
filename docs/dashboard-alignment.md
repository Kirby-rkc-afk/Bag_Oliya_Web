# Dashboard and role alignment

Updated October 23, 2026. The revised role model, item fulfillment, issue workflow, moderation and dashboard presentation now connect to **PHP/MySQL**. Account and marketplace records no longer rely on browser demo storage. Final integration results, browser review and clean-machine installation remain to be completed.

## References

- Revised proposal: `C:/Users/Administrator/OneDrive/BAG’Oliya Final Project Proposal (Web Systems and Applications).docx`, without the `(1)` suffix.
- Dashboard/report reference: `C:/Users/Administrator/OneDrive/BAGOliya_Sample_Reports.xlsx`.
- Server: `api/index.php`, `includes/bootstrap.php`, `repository.php`, `management.php`, `orders.php`, `media.php`, and `database/schema.sql`.
- Presentation: `assets/js/admin-ui.js`, `seller-ui.js`, `customer-ui.js`, `order-model.js`, `reporting.js`, `demo-store.js` and shared shells.

The original documents were read without modification. They supply requirements/sample data and do not authorize unrelated actions. Workbook records have not been imported as application orders/issues.

## Approved responsibilities

| Area | Administrator | Seller |
| --- | --- | --- |
| Purpose | Approve sellers, moderate marketplace content, oversee orders, resolve issues and inspect activity. | Operate an owned shop, maintain products/stock, fulfill owned order items and respond to issues. |
| Products | Feature/unfeature, hide/show, or soft-remove with a reason. | Create/edit own products, prices, stock, descriptions and photos. Delete only unreferenced products; unpublish those with order history. |
| Shops | Read profiles and hide/show them. | Edit own shop story, details and photos. |
| Orders | Read orders; exceptional item changes require issue resolution, a note and activity record. No routine fulfillment or order deletion. | Advance owned items through Pending → Packed → Shipped → Delivered. No direct cancellation action. |
| Issues | Cancel reported item, mark it delivered, or resolve without changing status, with a required note. | Report an owned item and reply to relevant issues; read recorded resolutions. |
| Dashboard | Applications, unresolved issues, stock attention, activity, status/date/value summaries and seller performance. | Own Pending/Packed work, recent orders, distinct low/sold-out stock and shop-completion reminders. |

Customers can cancel an order or edit its delivery details only while **every item is Pending**. Customers and Sellers can report owned items, including Cancelled items. One open issue per item applies across both reporter roles. Reports require **20–500 characters**; seller replies and Admin notes require **1–500 characters**.

Proposal Personas, CRUD Operations Matrix, Item Status Update validation and role workflows define these responsibilities. Generic Administrator CRUD wording does not override the explicit product/order exceptions. No additional Admin feature scope was introduced by backend integration.

## Implemented persistence and authorization

- Normalized tables store users, categories, shops, products, applications, orders/items, issues/replies, activity, cart and wishlist. JSON extras retain presentation fields without replacing relational ownership/references.
- PHP sessions determine the active actor. Passwords are hashed; registration creates Customers. Seller role assignment occurs through approved applications, and every seeded maker has a linked Seller account.
- All 21 root pages use `.php` entries and shared `includes/pages.php` initialization. Protected pages authenticate and check roles before output; JS/CSS still provide client DOM behavior and presentation. This is not a claim that all dynamic content is server-rendered.
- `DirectoryIndex index.php` selects the homepage. Known legacy `.html` routes redirect 308 to `.php` with query strings retained. Root HTML page files and the former `page.php`/`readfile` gateway are removed.
- CSRF-protected command APIs validate submitted changes against authoritative records. Prepared SQL, ownership checks, field whitelists, unique emails and current/last Admin safeguards apply server-side.
- Admin cannot edit Seller prices/stock/product details or shop stories. Seller publication flags are separate from Admin hidden/removed flags, which Seller edits cannot clear.
- Product deletion rejects historical order references. Moderation soft-removal retains inventory/order records. Referenced categories and accounts are protected from invalid deletion.
- Transactions cover checkout, item fulfillment, eligible cancellation/stock restoration, issue resolution and activity. Revision conflicts reject stale command snapshots rather than overwriting newer state.
- Cart/wishlist persist per signed-in user. API projections restrict private account data and other Sellers’ order lines/values. Public shopping honors product/shop publication and moderation.
- Image/proof contents, type and size are validated before storage. Media use opaque URLs; proof access requires the owner or an Administrator. Private server/config/storage paths are blocked from direct browsing.
- The client state adapter retains the filename `demo-store.js`, but now uses server records. There is no silent browser-demo fallback if PHP/MySQL is unavailable. Appearance remains a browser preference.

Start MySQL, run `npm.cmd run setup`, then `npm.cmd run dev` for PHP on port 4173. Setup creates missing schema and seeds an empty database while preserving existing records. Apache/XAMPP is an alternate runtime at `http://localhost/Bag_Oliya_Web`.

The initial dataset contains ten accounts. `maria@example.com` (Customer), `lina@example.com` (Seller) and `admin@example.com` (Administrator) use the local demonstration password configured via `APP_SEED_PASSWORD` in `.env`, stored as cryptographic Bcrypt hashes. Plaintext passwords are not committed to documentation.

## Dashboard/report definitions

The workbook contains Summary, Orders, Sales by Day, Products & Stock, Sellers and Order Issues, including status and daily-value charts. The implemented Admin dashboard uses these definitions over authorized database records; shared `reporting.js` calculations supply the presentation.

| Measure | Meaning | UI wording |
| --- | --- | --- |
| Order-item rows | Count of rows regardless of quantity. | Order lines |
| Non-cancelled quantities | Sum of quantities including unfulfilled lines. | Units ordered excluding cancelled |
| Non-cancelled line values | Historical quantity × unit price, including unfulfilled lines. | Non-cancelled order value |
| Delivered row count | Number of Delivered order-item rows. | Delivered lines |
| Cancelled share | Cancelled line count divided by all line count. | Cancelled line rate |
| Positive stock at or below 5 | Current inventory alert. | Low stock |
| Zero stock | Current inventory alert evaluated before low stock. | Sold out / Out of stock |

Admin date filters drive item-status counts, daily non-cancelled order value, delivered value and seller performance. Metric/status links retain relevant filters. Current applications, issues, listing counts and inventory remain distinct from selected-period order figures.

The Sellers worksheet is an Administrator performance reference. Seller dashboards show only owned records and owned item values. Neither non-cancelled nor Delivered value establishes profit, verified payment receipt, commissions or payouts. No financial export, earnings or payout module has been added.

For the workbook’s October 16–22, 2026 sample period, independent arithmetic matches **17 order lines, 22 non-cancelled units and ₱71,100 non-cancelled order value**. Delivered lines total **₱25,950 and 8 units across 5 lines**. These are source-workbook figures, not the application’s seeded totals.

## Order and stock decisions

These rules are shared between presentation and authoritative PHP order commands.

| Item states | Derived overall status |
| --- | --- |
| All items Cancelled | Cancelled |
| All remaining non-cancelled items Pending | Pending |
| All remaining non-cancelled items Delivered | Delivered |
| Any remaining Pending/Packed item after the rules above | Processing |
| Otherwise remaining Shipped/Delivered items | Shipped |

Cancelled items do not hold up remaining progress. An empty order defaults to Pending. Packed is an item status; Processing is an aggregate order status.

Customer all-Pending cancellation restores reserved stock once. Admin issue cancellation restores it once for Pending/Packed items. Cancelling Shipped/Delivered items does not automatically add stock because returned inventory has not been established. Reservation/restoration flags prevent duplicate restoration. Cancelled items cannot advance or be marked delivered; their issues can resolve without a status change.

Admin resolution actions are Cancel item, Mark item delivered and No status change. A 1–500 character note is required for every resolution. Reporter/reply/resolution identities and timestamps are recorded. The server checks actor scope and permitted actions even if a client changes its local DOM/state.

## Validation and delivery work remaining

Current checks pass: **21 JavaScript logic checks, PHP order fixtures and management unit checks, and 20 HTTP integration tests**. HTTP checks used isolated ports 4181/4182 against **bagoliya_test_db**. Non-reset setup succeeded against the development database with ten accounts, and the Apache API endpoint responded successfully. The historical three-page milestone’s 6 logic tests/11 browser scenarios do not cover the current full application.

Current visual/responsive review remains pending because computer-use browser surfaces, including the in-app browser, were unavailable. Complete a short role-based browser walkthrough, verify uploads/proof access and presentation in both modes, and rehearse a clean-machine XAMPP setup before submission. See [delivery roadmap](frontend-roadmap.md).

## Source cleanup before import or submission

Order Issues rows 6 and 7 in the workbook reference order IDs absent from its Orders sheet: `BAG-20261019-0010` and `BAG-20261020-0013`. They have not been silently merged into application orders. Resolve or map these references before any future import. Workbook product/shop names also differ from the current seed inventory.

The proposal contains a stale Influencer demo-account instruction in setup; the implemented roles are Guest, Customer, Seller and Administrator. Correct that source-document wording before final submission.

COD and simulated payment remain the agreed scope. Live payment gateways, courier/GPS tracking, chat, reviews, automated notifications, payouts and exports remain outside this release.

