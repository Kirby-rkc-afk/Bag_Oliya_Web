# BAG’Oliya demonstration and submission guide

Prepared October 23, 2026, for the October 27 deadline. This guide records automated/package evidence and provides the team's remaining rehearsal checklist. It does not claim a completed team presentation, selected final screenshots or independent-machine installation. Record actual outcomes in [verification notes](verification-2026-10-23.md) and [the checkpoint](checkpoint.md).

Automated evidence now records **35 JavaScript checks, PHP service checks and 34 HTTP tests passing**, plus **20 unique Edge scenarios passing across three runs**: 14/20 initially, 4/6 in the follow-up and 2/2 in the final follow-up (exit 0, 4.1 minutes). This was not one clean 20-case run. The [final two-case log](../artifacts/browser-resume-final-two-2026-10-23.log) and verification record preserve that distinction. These checks do not replace a timed team presentation, school-rubric review or independent-machine installation.

## Before presenting

Use one chosen base URL throughout: XAMPP Apache at `http://localhost/Bag_Oliya_Web/`, or the optional PHP launcher at `http://127.0.0.1:4173/`. The browser sessions and appearance preferences differ between these addresses. The routes below are relative to the chosen base.

Start MySQL and the chosen web server. Confirm the homepage loads actual catalog data, then sign in to each role once. Use only illustrative contact details and approved sample images. Have a JPG/PNG/WebP under 2 MB ready for an upload demonstration. Keep an internet-independent copy of the source and local assets.

| Presenter role | Local sample account | Password Reference |
| --- | --- | --- |
| Customer | `maria@example.com` | `[Configured in server .env (APP_SEED_PASSWORD)]` |
| Seller, Bicol Loom Collective | `lina@example.com` | `[Configured in server .env (APP_SEED_PASSWORD)]` |
| Administrator | `admin@example.com` | `[Configured in server .env (APP_SEED_PASSWORD)]` |

These credentials apply to an initial seed configured via `APP_SEED_PASSWORD` in your private `.env` file (defaults to server configuration). In compliance with data security and thesis submission standards, plaintext passwords are never committed to public documentation. Normal setup does not restore a changed password or reset demonstration records. Sign out before changing roles, or use separate browser profiles so sessions do not overwrite one another. Two ordinary tabs on the same origin share a session; they are not separate role sessions.

Check the current catalog before rehearsing. On a fresh seed, `product.php?id=1` is Lina’s **Isla Abaca Tote**, priced at ₱1,200. Use one available Lina-owned product consistently if the current dataset has changed. Record its actual starting stock and displayed effective price. Never reset `bagoliya_db` to reproduce a screenshot or a scripted result.

Use this short run sheet during rehearsal:

| Reference | Record during the run |
| --- | --- |
| Product and starting stock | ______________________________ |
| Order A: fulfill and discuss an issue | ______________________________ |
| Order B: Customer cancels while Pending | ______________________________ |
| Issue on Order A and its original/edited descriptions | ______________________________ |
| Application withdrawn and new submission ID, if demonstrated | ______________________________ |
| Application/issue archived with reason, if demonstrated | ______________________________ |
| Base URL, browser, date and viewport | ______________________________ |

## Main demonstration: Customer → Seller → Administrator

Allow about 15–20 minutes, adjusted to the actual presentation time. The expected results below are the behavior to verify, not pre-recorded outcomes.

### 1. Introduce discovery and the interface

1. Open `index.php`. Explain that BAG’Oliya connects Filipino bag buyers with makers. Show the homepage’s black footer and the separate `our-story.php` page.
2. Open `catalog.php`; search for the selected bag, apply a relevant category/material filter, then open its product page. Show the price, stock, quantity controls and maker link. Return to the catalog to check the selected filters remain.
3. Open `makers.php` and search for a maker using its contextual header search. Open a maker profile. The header search changes context; there is no additional search dropdown to configure.
4. Return to the selected product while signed out. Choose one item and Add to bag. Complete sign-in as Maria in the same tab. The selected item should reach the account bag; refresh once to confirm it was not merged twice. If Maria already has items, remove unrelated lines and set the chosen quantity to one before checkout. Guest continuity retains one choice in that tab for up to one hour.

### 2. Customer validation, checkout and cancellation

1. At `wishlist.php`, demonstrate saving a product and its persistence after reload. Continue to `cart.php`; verify the selected product, quantity, unit price and total.
2. At `checkout.php`, use an invalid email once while keeping the other valid fields filled. Submit and show the field error and retained values. Correct it with illustrative details, such as Maria Santos, `maria@example.com`, `09171234567`, `123 Sample Street, Barangay Uno`, Quezon City, Metro Manila, `1100`.
3. Keep **Cash on delivery** selected and place **Order A**. Record its actual reference from `confirmation.php`. Explain that this stores a project order; no gateway is contacted and no money is collected. Simulated card is also available and charges nothing.
4. Open Order A from `orders.php`. While every item is Pending, show the delivery-edit control and save a small illustrative address correction. Create an issue for its selected item with a description such as: “Please confirm the expected dispatch date for this sample bag before delivery.” Record the issue reference. While this self-reported issue is Open, choose **Edit report**, change only its type/20–500 character description, save and reload. Expand its edit history to show the earlier version; the item reference and replies remain attached to the same issue. One unarchived open issue per item applies across both reporting roles. Customers cannot edit another reporter's, resolved or archived report.
5. Create **Order B** with one unit of the same product through the normal bag/checkout flow. While every item remains Pending, cancel Order B from `orders.php`. Confirm its Cancelled status and that only its reserved unit returns to available stock. Do not use Order A for this cancellation; it is needed for the next role’s fulfillment demonstration.

### 3. Seller ownership, uploads and fulfillment

1. Sign in as Lina and open `seller.php?view=dashboard`. Explain Pending/Packed work queues, own-stock alerts, recent orders and relevant issues. These figures describe her shop, not the entire marketplace.
2. Open `seller.php?view=products`. Edit the selected owned product’s description, save and refresh to check persistence. Keep its price and stock unchanged during this run so the checkout/stock explanation stays easy to follow. Preview its public product/shop page.
3. If demonstrating an upload, create a separate sample product at `seller.php?view=product-form`: a unique piece name, an existing category, material/color, positive price, integer stock, description and a permitted image under 2 MB. Save and open its public page. The image is stored on the PHP server, rather than as a permanent browser-only preview. Do not replace the main demonstration product solely to demonstrate a file control.
4. At `seller.php?view=issues`, locate Order A’s issue and send a reply such as: “The sample bag is being prepared. We will record each fulfillment step here.” The Seller responds; the Administrator records the resolution.
5. At `seller.php?view=orders`, open Order A and advance its owned item **Pending → Packed → Shipped → Delivered**, checking the visible result after each save. Show that there is no routine Seller cancellation control. For a mixed-shop order, only Lina’s item lines and their value belong in her workspace.
6. Return as Maria to Order A. Confirm item progress is visible and Customer cancellation/delivery editing is unavailable once an item has left Pending. Order B remains Cancelled. Explain that cancellation does not erase historical order values.

### 4. Administrator oversight and issue resolution

1. Sign in as Admin at `admin.php?view=dashboard`. Select a date range that includes the new demonstration orders. Explain item lines versus units, non-cancelled order value versus Delivered value, and current operational figures such as unresolved issues. Order value is not proof of received payment, profit or Seller payouts.
2. At `admin.php?view=orders`, open Order A. Show its item states and delivery information. Routine fulfillment stays with Sellers; this screen is oversight.
3. At `admin.php?view=issues`, open Order A’s issue, read the Customer report and Seller reply, then choose **Resolve without changing item status**. First submit with no note to show the required-note validation. Enter “Seller response and recorded fulfillment reviewed; no item status change is needed for this sample issue.” Resolve it and inspect the recorded note. Admin notes require 1–500 characters. Order A remains Delivered.
4. At `admin.php?view=products`, hide the separate sample product, confirm it disappears from public shopping, then show it again. Admin manages visibility/feature flags; Seller prices, stock, descriptions and photos remain Seller responsibilities. If no separate product was created, use an agreed sample listing and restore its original visibility after the demonstration.
5. At `admin.php?view=sellers`, review a Pending Seller application. A fresh seed includes Carlo’s **Amihan Weaves / APP-1001**, with three sample photos; inspect the actual current record before approving. Approval changes that applicant’s access to Seller and creates the linked shop. A rejected application needs a review note. Do not imply that an already-approved application can be approved again or that an incomplete application can bypass photo/story requirements.
6. At `admin.php?view=logs`, locate the demonstration’s real fulfillment, issue-edit, issue-resolution and moderation activity. Return as Maria to the resolved issue to show the same decision and retained edit history in the Customer view. Use the optional archive demonstrations below on prepared records; the Admin Delete controls archive history rather than erase records or change stock.

### 5. Finish with appearance and access boundaries

1. Open `settings.php`. Select Dark, reload, and navigate to public and workspace pages to check persistence; switch back to Light or Follow device as desired. Appearance switches belong only in Settings. The homepage footer remains black in both modes; other pages do not display it.
2. Show the account sidebar and its mobile menu at a narrow viewport. Check the homepage/catalog navigation and readable form feedback without horizontal clipping.
3. As a Customer, open `seller.php` or `admin.php` and show access feedback. Signed-out protected pages should return to sign-in. Explain that PHP/API authorization enforces access in addition to the visible navigation.
4. State the release boundary: discovery, accounts, applications, owned shop/product management, persistent lists, simulated checkout, fulfillment, issues, moderation and reports. Live payments, courier/GPS tracking, chat, reviews, payouts, automated notifications and application export features are outside this release.

## Optional focused demonstrations

Use these only if the presentation time and prepared data allow them.

| Scenario | Preparation and steps | Expected evidence |
| --- | --- | --- |
| New Seller application | Sign in as a Customer without an approved shop. At `seller-application.php`, supply a shop name, craft story of at least 100 characters, valid contact number, pickup address, at least three permitted photos and accepted terms. Proof is optional and private. Review as Admin, then sign in as the approved applicant. | Pending application → recorded approval → linked Seller workspace. Use synthetic proof only; do not include proof contents in screenshots or the package. |
| Withdraw and reapply | As the applicant, open your own active Pending application, record its ID, choose **Withdraw application** and confirm. Inspect Application history, then complete a new valid submission with all required fields/photos and record its new ID. Use this before any approval and only when no other active Pending/Approved application or linked shop exists. | Original record remains Withdrawn with its submitted details; a distinct new Pending record is created. Withdrawal does not grant Seller access or overwrite the first application. |
| Admin application archive | On a separate eligible Pending/Rejected/Withdrawn application, choose **Delete application**. Submit an empty reason once to show validation, then enter a 1–500 character reason. Select the **Archived** filter and open **View history**; let its applicant inspect their history. Also inspect an Approved or linked Seller record. | Eligible record leaves active queues but keeps submitted/proof/review history and archive actor/time/reason. Archived records are read-only. Approved or linked Seller verification records cannot be archived. |
| Admin issue archive | On a separate prepared issue, note its order/item status and stock, choose **Delete issue**, and supply a 1–500 character reason. View **Archived** history as Admin and the relevant Seller, then open the Customer's order thread. If needed, submit a fresh report for the same item afterward. | Original report, edit versions, replies and any resolution remain available read-only. The archive changes no order status, total or stock; it is excluded from open counts and duplicate-open blocking. A later report receives its own record. |
| Admin item exception | Create a third sample order, have its Seller pack its item, then report that item. As Admin resolve with **Cancel item** and a specific note. Use only the isolated rehearsal data. | Reported Packed item becomes Cancelled; eligible reserved stock restores once and activity records the actor. Cancelling a Shipped/Delivered item does not automatically restock it. |
| Historical price | After a sample order is placed, edit the product’s current price as its owning Seller. Compare the existing order item. Restore the catalog price if required for the remaining run. | Order keeps the historical unit price; new shopping uses the current effective price. |
| Invalid upload | Select an unsupported or oversized sample file through a product/application upload control. | Clear validation and retained form values. File extensions alone do not establish allowed content. |
| Loading and reduced motion | On an isolated rehearsal server, observe catalog hydration and a valid form save with normal motion, then enable reduced motion and repeat. Also inspect an ordinary failed/retryable save. | Loading feedback follows the real operation and allows recovery. Content and controls stay usable with reduced motion. Record actual results; no fixed frame-rate or zero-layout-shift claim is made. |

If cache behavior is discussed, explain the implemented policy: session-aware PHP/API/media responses stay private/noncacheable, mutable CSS/JS revalidate, and static images/fonts use a longer lifetime with URL changes when replaced. The local Apache header checks passed separately; they do not prove Cloudflare is deployed. There is no live Cloudflare dashboard configuration or performance benchmark to present as completed. See [security/deployment notes](cyber-security.md).

## Clean XAMPP installation rehearsal

The final 116-file source ZIP/21 PHP entries passed all entry-hash checks and **13/13 fresh-copy rehearsal checks**, exit 0, on the same host. Only `bagoliya_test_db` was reset; the owned port-4184 server stopped afterward. [Rehearsal evidence](../artifacts/package-rehearsal-release-2026-10-23.json) records the result. This is a same-host packaged-copy verification; the checklist below remains available for an independent-machine/team rehearsal.

Do this on an independent clean XAMPP environment or a deliberately isolated rehearsal copy. Existing development and automated-test databases are not substitutes for a clean-machine record. Do not reset an occupied database to make it look clean.

- [ ] Record Windows/XAMPP/PHP/MySQL versions and the date. Use PHP 8 with PDO MySQL, mbstring and fileinfo; confirm the loaded modules with `C:\xampp\php\php.exe -m`.
- [ ] Extract the source as `C:\xampp\htdocs\Bag_Oliya_Web`. Include the root `.htaccess` and `storage/.htaccess`; enable Apache rewriting and `.htaccess` overrides.
- [ ] Start Apache and MySQL. Check their actual ports; use those ports in the URL and local configuration if they differ from defaults.
- [ ] On this clean environment, configure the database connection. Defaults are host `127.0.0.1`, port `3306`, database `bagoliya_db`, user `root`, empty password. If needed, copy `config/example.php` to `config/local.php` on the recipient machine and edit it locally. Do not distribute a private `config/local.php`.
- [ ] Open PowerShell in the extracted project folder and run the installation command below. It creates missing schema and seeds an empty users table. Installation does not require Node.js and does not use `--reset`.

  ```powershell
  C:\xampp\php\php.exe scripts/setup.php
  ```

- [ ] Record the actual successful setup output. A fresh seed should contain 13 tables, ten illustrative accounts, eight products and five historical sample orders before demonstration writes. Inspect using the local database tool; do not publish a dump containing private runtime data.
- [ ] Open `http://localhost/Bag_Oliya_Web/index.php`. Confirm PHP runs, fonts/images load, and the favicon appears. If Apache uses a non-default port, include it.
- [ ] Sign in with each sample role. Complete one Customer checkout, one owned Seller fulfillment action and one Admin review action. Record the actual order/issue/application IDs and outcomes.
- [ ] Run the same normal setup command again. Verify the demonstrated order, account changes and relevant counts remain; setup should report that existing records were preserved. Capture the before/after evidence.
- [ ] Verify a signed-out visitor cannot open protected workspaces, private proof is owner/Admin-only, and direct private paths such as `config/local.php`, `database/seed.json` and `storage/` are denied. Do not put private contents into screenshots.
- [ ] Reopen after an Apache/MySQL restart and confirm saved records persist. Document any extra installation step or unresolved failure exactly as observed.

On the development machine, automated checks must continue to use only `bagoliya_test_db` and its testing session namespace. Coordinate HTTP/browser tests so one run cannot reset another run’s database. Never run a test reset against `bagoliya_db`.

## Submission package manifest

The frozen release is [bagoliya-source-20261023-123502-d2cc534364264f04a490632e2b1fd15b.zip](../artifacts/bagoliya-source-20261023-123502-d2cc534364264f04a490632e2b1fd15b.zip): **116 files, 21 PHP page entries, all ZIP-entry hashes verified**. [Package metadata](../artifacts/package-release-2026-10-23.json) identifies it. The 102 non-documentation source files still match the tested ZIP; newer evidence documents supplement that frozen release without changing it. No separate database data export is claimed. The manifest below explains the included source; do not replace the reviewed release with an unrestricted workspace ZIP.

| Include | Purpose |
| --- | --- |
| All 21 root application `.php` page entries; `legacy.php`, `router.php`, root `.htaccess` | Current PHP pages, protected routing and legacy redirects. |
| `api/` and `includes/` | Session/API services, authorization, validation, database and media handling. |
| `assets/`, including local font licenses and favicon variants | Styles, JavaScript DOM modules, fonts and illustrative image assets. |
| `database/schema.sql`, `database/seed.json`, `database/README.md` | Reproducible schema and illustrative data source. Setup hashes the sample passwords; seed JSON has no stored credentials/hashes. |
| `scripts/`, `tests/`, `package.json`, `playwright.config.js`; the dependency lockfile if one is generated and reviewed before packaging | Setup and optional development/verification tooling. The current source has no `package-lock.json`; do not list a missing lockfile as delivered. |
| `config/example.php` and `storage/.htaccess` | Recipient configuration template and storage access protection. Runtime storage folders/files are created locally. |
| `README.md`, current `docs/` and `.gitignore` | Installation, architecture/ERD, roles, release limits, recorded evidence, AI log and handoff context. Read docs locally; Apache intentionally denies direct `docs/` requests. |
| Final selected screenshots and a concise actual test report | Human-readable evidence captured from the final version. Copy only reviewed evidence into a dedicated submission folder; raw `artifacts/` stays excluded. |

The included SQL schema plus seed and setup script recreate the sample system. This guide does not generate a database dump. If a separate SQL data export is explicitly required for submission, prepare and review it from an approved illustrative dataset, reconcile uploaded-media references, and verify its restore independently. Do not export the active private database or add an in-app export feature to meet packaging needs.

Exclude these from the archive:

- `config/local.php`, `.env*`, local credentials, tokens, connection secrets and environment-specific overrides.
- Everything under `storage/` except `storage/.htaccess`: active sessions, testing sessions, uploaded media, metadata and private proofs. Do not ship live uploaded proof documents. Use the bundled seed/assets for a reproducible package.
- `artifacts/`, `test-results/`, `playwright-report/`, root `*.log` files and crash/debug logs. Extract only reviewed, non-private verification summaries or selected final screenshots.
- `node_modules/`, `.git/`, `.worktrees/`, `.agents/`, `.codex/`, `.superpowers/` and other machine/agent caches. Optional Node tooling dependencies are declared in `package.json`; use a reviewed lockfile if one is added to the final package.
- Working database dumps, browser profiles/cookies, editor history, temporary uploads and copies of private original documents. Include reference documents only when authorized and actually required.

After extraction into the clean environment, confirm every manifest item exists and the exclusions did not break required bundled asset paths. Do not treat `.gitignore` as a complete archive filter; ignored/untracked files can still enter a manual ZIP.

## Final screenshots and deadline run sheet

Capture from the final running version after interaction defects are resolved. Use illustrative data and readable browser sizes; record the route, date, role, appearance and viewport for each selected image. Keep local passwords, private proofs and sensitive browser/terminal content outside the frame.

| Evidence to capture | What it should show |
| --- | --- |
| Homepage, catalog/product, maker/story | Separate pages, contextual search, catalog controls and homepage-only footer. |
| Customer | Validation/confirmation, order restrictions, own Open report editing with earlier versions, withdrawn/new-ID application history and persisted account data. |
| Seller | Own dashboard/products, upload feedback, owned item progression, issue reply and read-only Archived history. |
| Administrator | Date-filtered reports, Seller review, moderation, required-note resolution, required-reason archives, protected approved/linked applications and activity. |
| Responsive/appearance | Mobile navigation/account menu, readable narrow layout and Settings Light/Dark with reload persistence. |
| Installation and checks | Actual setup/rerun results and dated verification summary, distinguishing passed tests from pending or failed scenarios. |

- **October 23–24:** complete the focused interaction review and record defects; draft scope, architecture, role/CRUD matrix, ERD/data dictionary and business rules from current sources.
- **October 25:** fix observed defects and repeat only the affected checks; stabilize demonstration data and role transitions.
- **October 26:** use the verified frozen source package for any required independent-machine installation, select final screenshots, complete AI/member records and run a timed full rehearsal. Each presenter should explain the actual module they worked on; do not infer authorship from a generated file or sample log.
- **October 27:** reserve time for installation verification and critical fixes. Confirm the final archive opens, source/docs match the demonstrated behavior, sample sign-ins work and the offline copy is available.

Record actual results against [documentation readiness](documentation-readiness.md), rather than checking these items off because instructions exist. Preserve the [Gemini handoff’s](agent-handoff.md) exact Gemini 3.8-only restriction and the external review’s documented source-access limitation.

## Source basis

This guide follows [README](../README.md), [database setup](../database/README.md), the [13-table schema](../database/schema.sql), [setup implementation](../scripts/setup.php), [system overview](system-overview.md), [dashboard/role alignment](dashboard-alignment.md), [delivery roadmap](frontend-roadmap.md) and the current Customer/Seller/Admin/shopping DOM modules under `assets/js/`. Current check counts and their limits belong in [verification notes](verification-2026-10-23.md); this plan does not supersede fresh runtime evidence.
