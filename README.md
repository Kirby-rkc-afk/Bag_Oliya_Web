# BAG’Oliya

BAG’Oliya is a Filipino bag marketplace and maker showcase for a Web Systems and Applications finals project, due **October 27, 2026**. Its 21 PHP page entries cover the storefront, customer account, Seller studio, and Administrator workspace, connected to **PHP 8 and MySQL/MariaDB**.

Sellers manage their own shops/products and fulfill owned order items. Administrators approve sellers, moderate products/shops, oversee orders, and resolve reported issues with a required note. See [dashboard and role alignment](docs/dashboard-alignment.md) for the rules and report definitions.

The approved interface retains contextual search without a dropdown, a separate Our Story page, an account sidebar/mobile menu, and a black footer only on the homepage. System/Light/Dark appearance switches appear only in Settings and apply across public and workspace pages.

## Run locally

Use PHP 8 with PDO MySQL, mbstring and fileinfo, and MySQL/MariaDB. XAMPP supplies the runtime on Windows. Node.js is optional for the development launcher and is used by the test tools.

To run directly with XAMPP, start **Apache and MySQL**, initialize the database once from the project folder, and open [http://localhost/Bag_Oliya_Web/index.php](http://localhost/Bag_Oliya_Web/index.php):

```powershell
C:\xampp\php\php.exe scripts/setup.php
```

The application itself does not need Node.js. If you prefer the optional Node.js 20+ launcher:

1. Start **MySQL** in XAMPP.
2. Initialize the database from the project folder:

   ```powershell
   npm.cmd run setup
   ```

   Setup creates missing schema and seeds an empty database. It preserves existing records; it is not a development-data reset.

3. Start the application:

   ```powershell
   npm.cmd run dev
   ```

   This launches the **PHP application server** at [http://127.0.0.1:4173](http://127.0.0.1:4173) through Node. Keep the terminal running. The old Node-only static preview is no longer the application runtime.

Open the [homepage](http://127.0.0.1:4173/index.php) or [screen hub](http://127.0.0.1:4173/ui-preview.php). Hub links do not bypass sign-in or role permissions.

All application pages are `.php` files. Shared `includes/pages.php` handles page initialization and authentication/role guards before protected pages output content. JavaScript and CSS remain regular assets for DOM behavior and presentation; PHP page entries do not imply that every dynamic section is rendered on the server. `DirectoryIndex index.php` selects the homepage. Known legacy `.html` page URLs redirect with HTTP 308 to their `.php` equivalents, preserving query strings; no root HTML page files remain. The former `page.php`/`readfile` gateway is removed.

Alternatively, start **Apache and MySQL** in XAMPP and open [http://localhost/Bag_Oliya_Web](http://localhost/Bag_Oliya_Web). Apache must honor `.htaccess` and enable URL rewriting. Include Apache’s port if it differs from the default.

Connection defaults are `127.0.0.1:3306`, database `bagoliya_db`, user `root`, and an empty password. Use `config/local.php` or supported database environment variables for different local credentials; do not commit credentials. Both server addresses use the configured database, while their browser sessions/preferences are separate.

There is **no fallback to browser demo records** when PHP/MySQL is unavailable. Complete setup and inspect the server log if initialization fails. Clearing browser storage does not reset database records, carts, or wishlists.

## Seed accounts

The initial dataset contains ten accounts, including separate linked Seller accounts for all makers. These credentials are for the local project demonstration.

| Role | Email | Password |
| --- | --- | --- |
| Customer | `maria@example.com` | `BagOliya2026!` |
| Seller | `lina@example.com` | `BagOliya2026!` |
| Administrator | `admin@example.com` | `BagOliya2026!` |

Passwords are stored as hashes. Registration always creates a Customer. Seller access comes from an approved application. Admin-created accounts require a password and cannot bypass Seller approval.

## Screens

| Area | Routes | Behavior |
| --- | --- | --- |
| Screen hub | `ui-preview.php` | Public and protected role navigation |
| Storefront | `index.php`, `catalog.php`, `product.php?id=1` | Featured bags, URL filters/search/sort, price bounds, pagination, gallery, quantity, wishlist and bag |
| Story and makers | `our-story.php`, `makers.php`, `maker.php?id=1` | Brand story, maker directory, shop profiles and products |
| Accounts | `login.php`, `register.php`, `account.php`, `delivery.php` | Password sign-in, Customer registration, saved profile/delivery details |
| Wishlist/settings | `wishlist.php`, `settings.php` | Account-owned saved products and browser appearance preferences |
| Customer orders | `orders.php` | Item progress, all-items-Pending cancellation/delivery edits, cancelled-value breakdown, issue reports/threads |
| Seller application | `seller-application.php` | Saved details/photos/private proof, Pending withdrawal, fresh reapplication and retained history |
| Shopping | `cart.php`, `checkout.php`, `confirmation.php` | Persisted account bag, server-calculated checkout, COD/simulated payment, order confirmation |
| Seller studio | `seller.php?view=dashboard`, `products`, `product-form`, `shop`, `orders`, `issues` | Own-shop metrics, product/shop editing, owned-item fulfillment, issue reports/replies |
| Administration | `admin.php?view=dashboard`, `sellers`, `orders`, `issues`, `products`, `categories`, `creators`, `users`, `logs` | Reports, seller review, read-only order oversight, issue resolution, moderation, category/user management, activity |
| Access feedback | `access-denied.php` | Wrong-role recovery guidance |

Append workspace views to `?view=`; for example, `admin.php?view=sellers`.

Sellers advance owned items through **Pending → Packed → Shipped → Delivered**. Customers can cancel or edit delivery only while **every item is Pending**. Admin item changes require an issue resolution with Cancel item, Mark item delivered, or No status change and a required note. Routine Admin fulfillment/order deletion is excluded.

Customers and Sellers can report owned items, including Cancelled items. Reports require **20–500 characters**, with one open issue per item across both roles. Seller replies and Admin notes require **1–500 characters**. Eligible Pending/Packed cancellations restore reserved stock once; dispatched/delivered goods are not automatically restocked.

Customers can withdraw their own Pending seller application and submit a new record later. They can edit the type/description of their own self-reported Open issue; earlier versions and replies remain available. Admin application/issue deletion archives the record with a required reason and server-recorded actor/time. Approved or linked Seller verification records remain protected. Archived reports are read-only and do not block a new report for the same item.

Admin product actions are feature/unfeature, hide/show, and soft-removal with a reason. Shop moderation is hide/show. Sellers retain product details/prices/stock and shop stories; their edits cannot clear Admin moderation. Products with order history cannot be deleted by Sellers and can be unpublished instead. Category-in-use, unique-email, and current/last active Administrator safeguards are enforced server-side.

Admin dashboard date filters drive item-status counts, daily non-cancelled order value, delivered value, and seller performance. Non-cancelled value includes unfulfilled items and does not establish earnings or payouts. Current application/issue/stock/activity figures are separate from selected-period order figures. Seller dashboards show owned Pending/Packed work, sold-out/low-stock alerts, recent orders, and incomplete shop details.

## Implementation

- `api/index.php`: account/state/list/command APIs with PHP sessions, CSRF checks, and server authorization.
- Root `.php` pages and `includes/pages.php`: actual PHP page entries, shared initialization, and protected-page authentication/role guards before output.
- `includes/bootstrap.php`, `repository.php`, `management.php`, `orders.php`: role projections, prepared SQL, normalized relational storage with JSON extras, authoritative management/item/issue rules, and activity records.
- `database/schema.sql`, `scripts/setup.php`: schema and non-destructive initialization. Items retain stable IDs and historical prices.
- `includes/media.php`, `api/media.php`: content/type/size-validated uploads with opaque file identifiers; private proof access is restricted to its owner and Administrators.
- `assets/js/demo-store.js`: API-backed state adapter. Its historical filename does not mean browser-only account data.
- `order-model.js`, `reporting.js`: client presentation rules and report calculations over authorized server records; PHP revalidates mutations.
- Public/workspace shells, DOM utilities, screen modules and CSS: navigation, feedback, responsive presentation and consistent uploads. Appearance is a browser preference.

Transactions cover checkout/stock reservation, item changes, cancellation/restoration, issue resolution and activity. Revision checks reject stale commands instead of overwriting newer records. Cart/wishlist persist per signed-in user. A guest's selected product and quantity are kept in that tab for up to one hour, then merged into the account bag after sign-in or registration, subject to current availability and stock. This keeps one pending selection; bag and checkout pages require an account. Role projections restrict private data and other Sellers’ order lines. Test sessions use a separate cookie and storage directory from development sessions.

Queued bag/wishlist saves preserve the latest draft until its own acknowledgement; earlier saves and stale refresh responses cannot roll it back. A final save failure restores the last confirmed lists and remains retryable. Login/registration use explicit POST forms and enable submit controls only after their API handlers attach.

Hero/catalog images are AI-generated illustrations; maker identities/listings are sample data. Local fonts include licenses. See [asset notes](docs/asset-notes.md). Favicon assets have SVG/ICO/PNG fallbacks. Initial listings use one catalog image; uploaded sets support thumbnails/enlargement. Pagination offers 4, 8, or 12 products.

The proposal/workbook are references, not imported production data. Unmatched workbook issue/order IDs remain documented in [alignment notes](docs/dashboard-alignment.md).

## Verification and remaining work

The 24 October continuation adds motion, connection recovery, guarded previews and delivery/security improvements. **46 JavaScript checks** pass, including serialized session actions, previous-account response fencing and queued-list recovery. PHP order, management, security and asset fixtures pass; the serial backend run passed **39 HTTP tests** (36 scenarios plus three parent tests).

The actual sharing launcher passed **13 local origin checks** without opening a public tunnel. Eight read-only Apache delivery/access checks passed. These checks verify local behavior; they do not establish public Internet latency, a fixed frame rate, a production security audit or an independent-machine installation.

Browser verification is finishing. The full run reported 13 passed and 11 failed; traces identified fixture/readiness waits and overall workflow budgets. Focused reruns retain every ownership, stock, history and quantity assertion. Use [the current checkpoint](docs/checkpoint.md) and [24 October verification](docs/verification-2026-10-24.md) for the completed outcomes and exact logs. The 23 October 116-file ZIP is superseded; a new source package will follow final verification.

Run `npm.cmd test` for logic checks, `npm.cmd run test:backend` for serial PHP/HTTP checks, and `npm.cmd run test:e2e` for browser checks. `npm.cmd run verify` runs these layers and the sharing checks serially. All mutation checks use `APP_ENV=testing` and `bagoliya_test_db`; never reset `bagoliya_db` or run resetting suites concurrently.

COD and simulated payment remain the release scope. Live payments, courier/GPS tracking, chat, reviews, payouts, automated notifications and exports are outside this release. Formal documentation is assigned to Antigravity; see [the technical handoff](docs/antigravity-documentation-handoff.md).

## Private Cloudflared preview

Start MySQL and complete normal setup first. Check the installed PHP and Cloudflared binaries without opening a tunnel:

```powershell
npm.cmd run share -- --check
```

Start a temporary private preview:

```powershell
npm.cmd run share
```

The launcher owns a dedicated project origin on `127.0.0.1:4174`, checks that the port is free, and prints a temporary preview username/password. Share those credentials with the URL. Preview access comes before the normal Customer/Seller/Admin sign-in. Keep the terminal open; Ctrl+C stops its tunnel and PHP origin. It does not run database setup or reset development data. `SHARE_PORT`, `PHP_BINARY`, and `CLOUDFLARED_BINARY` can select another port or installed executable.

`npm.cmd run verify` serializes logic, backend, sharing-origin and browser checks using only `bagoliya_test_db`. Current evidence and any unfinished checks are recorded in [docs/checkpoint.md](docs/checkpoint.md). Antigravity’s documentation task is prepared in [docs/antigravity-documentation-handoff.md](docs/antigravity-documentation-handoff.md). A local proxy simulation does not establish public Internet latency.
