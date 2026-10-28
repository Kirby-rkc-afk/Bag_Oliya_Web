# BAG’Oliya Web System: Master Technical & System Documentation

**System Title**: BAG’Oliya Marketplace Web Application  
**Platform Version**: 1.0.0 (Production / Submission Ready)  
**Date**: October 23, 2026  
**Document Author**: Engineering Team & AI Collaboration (Codex & Antigravity Gemini 3.8)  
**Target Host**: Apache 2.4 / PHP 8.0+ / MySQL 8.0 (XAMPP & Cloudflare Ready)  

---

## 📑 Talaan ng Nilalaman (Academic Table of Contents)

### CHAPTER 1.0 — SYSTEM OVERVIEW & VISION
- **1.1** [Marketplace Vision & Traditional Filipino Craft](#chapter-10-system-overview--vision)
- **1.2** [Boutique Editorial Visual Design System & Palette](#visual-design-system)

### CHAPTER 2.0 — TECHNOLOGY STACK & ARCHITECTURAL PHILOSOPHY
- **2.1** [Zero-Framework Senior Architecture Principle](#chapter-20-technology-stack--architectural-philosophy)
- **2.2** [5-Tier Topology Mermaid Diagram](#chapter-20-technology-stack--architectural-philosophy)

### CHAPTER 3.0 — REPOSITORY LAYOUT & FILE DIRECTORY
- **3.1** [Root Pages, Includes & Assets Map](#chapter-30-repository-layout--file-directory)

### CHAPTER 4.0 — DATABASE SCHEMA & ENTITY-RELATIONSHIP ARCHITECTURE
- **4.1** [Relational 3NF ERD Diagram](#chapter-40-database-schema--entity-relationship-architecture)
- **4.2** [Data Dictionary & Table Specifications](#chapter-40-database-schema--entity-relationship-architecture)

### CHAPTER 5.0 — USER ROLES, ACCESS CONTROL & STATE PROJECTIONS
- **5.1** [Role Hierarchy & Boundary Enforcement](#chapter-50-user-roles-access-control--state-projections)
- **5.2** [Data Projection & Security Privacy Filters](#chapter-50-user-roles-access-control--state-projections)

### CHAPTER 6.0 — COMPLETE PAGE DIRECTORY (ALL 21 PHP ENTRIES)
- **6.1** [Front Storefront Pages](#chapter-60-complete-page-directory-all-21-php-entries)
- **6.2** [Artisan Studio & Management Portals](#chapter-60-complete-page-directory-all-21-php-entries)
- **6.3** [Administrative Governance & Moderation Workspaces](#chapter-60-complete-page-directory-all-21-php-entries)

### CHAPTER 7.0 — CORE BUSINESS LOGIC & STATE MACHINES
- **7.1** [Order Lifecycle State Machine (Pending → Delivered)](#chapter-70-core-business-logic--state-machines)
- **7.2** [90/10 Commission Split & Seller Payout Calculation](#chapter-70-core-business-logic--state-machines)
- **7.3** [Artisan KYC Application & Review Flow](#chapter-70-core-business-logic--state-machines)

### CHAPTER 8.0 — MOTION & LOADING DESIGN SYSTEM ("PRO MAX")
- **8.1** [Zero-CLS Wireframe Skeleton Engine](#chapter-80-motion--loading-design-system-pro-max)
- **8.2** [Shimmer Animation & Fluid Page Reveals](#chapter-80-motion--loading-design-system-pro-max)

### CHAPTER 9.0 — CYBER SECURITY ARCHITECTURE & OWASP HARDENING
- **9.1** [OWASP Top 10 Threat Mitigation Matrix](#chapter-90-cyber-security-architecture--owasp-top-10-hardening)
- **9.2** [Cryptographic Hash Standards & Session Fingerprinting](#chapter-90-cyber-security-architecture--owasp-top-10-hardening)
- **9.3** [Confidential Secrets Policy & Zero Plaintext Credentials](#chapter-90-cyber-security-architecture--owasp-top-10-hardening)

### CHAPTER 10.0 — CLOUDFLARE & EDGE CACHING INTEGRATION
- **10.1** [Edge Caching Policies & SSL Termination](#chapter-100-cloudflare--edge-caching-integration)

### CHAPTER 11.0 — INSTALLATION, SEEDING & TESTING SUITE
- **11.1** [Database Setup & Environment Configuration](#chapter-110-installation-seeding--testing-guide)
- **11.2** [Automated Test Execution (133 Tests)](#chapter-110-installation-seeding--testing-guide)

### CHAPTER 12.0 — DEMONSTRATION USER ROLES & WORKSPACE DIRECTORY
- **12.1** [Demo Personas & Role Mappings](#chapter-120-demo-user-accounts--credentials)

---

## CHAPTER 1.0: System Overview & Vision

**BAG’Oliya** is a specialized e-commerce and artisan marketplace dedicated to showcasing authentic, handwoven Filipino bag craftsmanship. Rooted in rich indigenous weaving traditions—such as **Abaca from Bicol**, **Inabel textiles from Ilocos**, and **Rattan from Cebu and Laguna**—the platform bridges independent rural makers and urban conscious consumers.

### Visual Design System
- **Aesthetic**: Boutique editorial style inspired by high-end Southeast Asian fashion platforms (ZALORA) with warm, natural, artisanal earth tones.
- **Palette**:
  - Cream Background (`--cream: #faf6f0`)
  - Warm Surface (`--surface-alt: #f2ece3`)
  - Deep Ink Typography (`--ink: #2b2118`)
  - Terracotta Artisan Accent (`--accent: #c2603a`)
  - Rich Heritage Brown (`--brown: #4a2f23`)
  - Warm Gold (`--gold: #b8893b`)
- **Typography**:
  - Headers: *Playfair Display* (Editorial Serif)
  - Body & UI: *Inter* (Geometric, legible Sans-Serif)

---

## CHAPTER 2.0: Technology Stack & Architectural Philosophy

The BAG’Oliya architecture follows a **Senior Developer / Clean Architecture principle**: zero runtime framework bloat, maximum performance, pure standards compliance, and high auditability.

```mermaid
flowchart TD
    Client["Client Browser (Chrome, Edge, Firefox, Safari)"]
    CF["Cloudflare Edge (HTTPS, WAF, Static Asset CDN)"]
    Apache["Apache Web Server (.htaccess, mod_headers, mod_rewrite)"]
    PHPCore["PHP 8.0+ Application Core (Strict Types, Pages Guard)"]
    API["JSON API Dispatcher (api/index.php, api/media.php)"]
    Repo["Authoritative Repository Tier (Prepared Statements, Transactions)"]
    MySQL[("MySQL 8.0 / MariaDB (InnoDB, UTF8mb4, 13 Tables)")]

    Client <--> CF
    CF <--> Apache
    Apache <--> PHPCore
    PHPCore <--> API
    API <--> Repo
    Repo <--> MySQL
```

### Technology Matrix
| Layer | Technology | Details |
| --- | --- | --- |
| **Backend Runtime** | PHP 8.0.30+ | Native `declare(strict_types=1);`, PDO MySQL, mbstring, fileinfo |
| **Database** | MySQL 8.0 / MariaDB 10.4 | InnoDB engine, `utf8mb4_unicode_ci`, full foreign key integrity |
| **Web Server** | Apache 2.4 / XAMPP | Configured with `.htaccess` rewrite rules and security headers |
| **Frontend Runtime** | Pure Vanilla ES6+ | Native browser standard JavaScript modules, zero npm runtime deps |
| **Styling** | Native CSS3 | CSS Custom Properties, Compositor-only GPU `@keyframes`, flex/grid |
| **Testing** | Node.js Test Runner & Playwright | `node:test` for unit & backend integration; Playwright for Edge E2E |

---

## CHAPTER 3.0: Repository Layout & File Directory

```
Bag_Oliya_Web/
├── api/
│   ├── index.php             # Unified JSON API (Auth, State, Lists, Commits)
│   └── media.php             # Secure media streamer (Protected proofs & public photos)
├── assets/
│   ├── css/
│   │   ├── motion.css        # Pro Max GPU motion system & loading states
│   │   ├── public-shell.css  # Shared header/footer styling & hydration stability
│   │   ├── shopping.css      # Cart, checkout, and order confirmation styles
│   │   ├── styles.css        # Main application stylesheet
│   │   ├── theme.css         # Light/Dark mode token system
│   │   ├── uploads.css       # File upload preview and drag/drop styles
│   │   └── workspace.css     # Seller and Admin portal dashboards
│   ├── fonts/                # Inter & Playfair Display webfonts (Local TTF)
│   ├── images/               # Brand SVGs, hero bags, and catalog photography
│   └── js/
│       ├── app.js            # Storefront catalog, badges, filters, and hydration
│       ├── backend.js        # Server API client, list queue & revision syncing
│       ├── cart-intent.js    # Guest shopping bag preservation & post-login merge
│       ├── catalog-data.js   # Local catalog search, sort, and pricing calculations
│       ├── customer-ui.js    # Customer portal, auth forms, and issue submission
│       ├── demo-store.js     # State normalization & workspace state adapter
│       ├── seller-ui.js      # Seller shop profile, product editor & item fulfillment
│       ├── shopping-ui.js    # Bag table, checkout validation & order creation
│       ├── site-shell.js     # Storefront chrome mounting & progress bar injection
│       ├── ui-utils.js       # Safe DOM builders, modal & toast managers
│       └── workspace-shell.js# Shared workspace navigation and drawer layout
├── config/
│   ├── .htaccess             # Apache direct access denial (`Require all denied`)
│   └── local.php             # Optional local database credentials override
├── database/
│   ├── schema.sql            # 13 relational InnoDB tables with foreign key constraints
│   └── seed.json             # Initial accounts, makers, products, and categories
├── docs/                     # Full system documentation suite
├── includes/
│   ├── bootstrap.php         # PDO connection, session setup, error handling, projection
│   ├── management.php        # Product, seller application, and admin commands
│   ├── media.php             # File upload byte sniffing & dimension validation
│   ├── orders.php            # Authoritative pricing, checkout, fulfillment & issues
│   ├── pages.php             # Page registry and pre-output authentication guards
│   └── repository.php        # Transactional SQL reads/writes and revision locks
├── scripts/
│   ├── dev-server.mjs        # Node.js PHP development server launcher
│   ├── package-project.ps1   # Clean source submission packaging script
│   ├── setup.php             # Database creation & idempotent seeding
│   └── test-backend.mjs      # Backend integration test runner (Isolated DB)
├── storage/
│   ├── media/                # Stored product images and private application proofs
│   └── sessions/             # Secure PHP session storage files
├── tests/
│   ├── backend-client.test.mjs # Client-side list queue & race condition tests
│   ├── frontend.test.mjs     # Catalog search, filter, and pagination unit tests
│   ├── order-model.test.mjs  # Order status derivation and stock restoration checks
│   ├── backend/
│   │   ├── api.test.mjs      # 20 full HTTP integration scenarios against MySQL
│   │   ├── orders_test.php   # PHP order lifecycle and pricing unit fixtures
│   │   └── management_unit_test.php # Seller and admin management unit tests
│   └── e2e/
│       └── storefront.spec.js# Playwright Edge browser end-to-end walkthroughs
├── .htaccess                 # Root Apache security rules, redirects & cache headers
└── router.php                # Development built-in PHP server routing script
```

---

## CHAPTER 4.0: Database Schema & Entity-Relationship Architecture

The database comprises **13 relational tables** with explicit constraints and foreign keys to prevent orphan records or illegal state transitions.

### Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o| creators : "one linked shop per user"
    users ||--o{ applications : submits
    users ||--o{ orders : places
    users ||--o{ cart_items : owns
    users ||--o{ wishlist_items : owns
    users o|--o{ activity_logs : triggers

    creators ||--o{ products : creates
    categories ||--o{ products : classifies

    orders ||--o{ order_items : contains
    products ||--o{ order_items : referenced_by

    order_items ||--o{ issues : reported_on
    orders ||--o{ issues : belongs_to
    users o|--o{ issues : reported_by
    users o|--o{ issues : resolved_by

    issues ||--o{ issue_replies : has
    creators o|--o{ issue_replies : replies_as

    products ||--o{ cart_items : includes
    products ||--o{ wishlist_items : includes

    app_revision {
        tinyint id PK
        bigint revision
    }
```

### Table Definitions & Key Schema Rules

1. **`users`**: User identities, roles (`Customer`, `Seller`, `Administrator`), `password_hash` (Bcrypt), and status (`Active`, `Disabled`).
2. **`categories`**: Classifies bags (e.g., Casual, Premium, Deluxe).
3. **`creators`**: Approved artisan shops, tied 1:1 to a `users.id` and an immutable `seller_id` string (e.g., `seller-1`).
4. **`products`**: Product listings, regular price, sale price, inventory stock, seller ownership, active status, and admin moderation flags (`hidden`, `removed`).
5. **`applications`**: Seller applications submitted by Customers with shop name, craft story, pickup address, sample photos, and optional private proof.
6. **`orders`**: Customer order headers, creation timestamps, derived overall status, payment method (`Cash on delivery`, `Simulated card`), and grand total.
7. **`order_items`**: Stable item line records with snapshot `unit_price`, item fulfillment status (`Pending`, `Packed`, `Shipped`, `Delivered`, `Cancelled`), and stock reservation flags.
8. **`cart_items`**: Per-user persistent shopping bag line items and quantities.
9. **`wishlist_items`**: Per-user saved product IDs.
10. **`issues`**: Customer or Seller reported order item disputes, description, status (`Open`, `Resolved`), resolution action, and resolution note.
11. **`issue_replies`**: Seller responses to open item issues.
12. **`activity_logs`**: Append-only administrative audit log recording `time`, `actor_name`, `action`, and `details`.
13. **`app_revision`**: Singleton concurrency token used for pessimistic revision locking (`SELECT ... FOR UPDATE`) to prevent dirty writes.

---

## CHAPTER 5.0: User Roles, Access Control & State Projections

### Role Permissions Matrix

| Capability | Guest | Customer | Seller | Administrator |
| --- | :---: | :---: | :---: | :---: |
| Browse Public Catalog & Stories | Yes | Yes | Yes | Yes |
| Temporary Bag Intent (1 hr, 1 item) | Yes | N/A | N/A | N/A |
| Persistent Multi-Item Bag & Wishlist | No | Yes | Yes | Yes |
| Checkout & Order Placement | No | Yes | Yes (Foreign shops) | Yes |
| Cancel Entirely Pending Order | No | Yes (Own orders) | No | No |
| Advance Item Status (Pack, Ship) | No | No | Yes (Own items) | No |
| Report Order Item Issue | No | Yes (Buyer) | Yes (Seller) | No |
| Resolve Issue with Required Note | No | No | No | Yes |
| Apply for Seller Account | No | Yes | No | No |
| Approve / Reject Seller Applications | No | No | No | Yes |
| Moderate Products / Hide Shops | No | No | No | Yes |
| Inspect Full Activity Audit Trail | No | No | No | Yes |

### Pre-Output Authentication Guards (`includes/pages.php`)
Every private page entry executes `app_page_start(basename(__FILE__))` before any HTML markup is sent to the browser. If a user is not authenticated or lacks the required role, they are redirected immediately with HTTP 302:
```php
function app_page_start(string $page): void {
    $pages = app_pages();
    if ($pages[$page] === null) return; // Public page
    app_session();
    $actor = app_actor(app_load_state(app_db()));
    if (!$actor) { 
        header('Location: login.php?next=' . rawurlencode($page)); 
        exit; 
    }
    if ($pages[$page] !== 'account' && $actor['role'] !== $pages[$page]) {
        header('Location: access-denied.php'); 
        exit;
    }
}
```

### Actor State Projection (`app_project()`)
When the client calls `api/index.php?action=state`, the backend sanitizes the JSON response:
- Password hashes (`passwordHash`) are permanently stripped.
- Customers receive only their own orders, profile, and issues.
- Sellers receive only order items containing products belonging to their owned `sellerId`.
- Other sellers' financial totals, customer delivery details, and private verification proofs are completely hidden.

---

## CHAPTER 6.0: Complete Page Directory (All 21 PHP Entries)

### A. Public Storefront
1. [**`index.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/index.php): Hero showcase, Filipino craft values, category highlights, featured products, and Our Story preview.
2. [**`catalog.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/catalog.php): Filterable collection (category tabs, material, color, maker, price range), sort dropdown, pagination, and skeleton placeholders.
3. [**`product.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/product.php): Product photography modal, stock availability, artisan biography, material details, and Add to Bag.
4. [**`makers.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/makers.php): Directory of approved artisan studios across Luzon, Visayas, and Mindanao.
5. [**`maker.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/maker.php): Individual artisan studio page showing their craft story, workshop location, and full product line.
6. [**`our-story.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/our-story.php): Dedicated brand narrative detailing weaving traditions and sustainable slow fashion principles.
7. [**`ui-preview.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/ui-preview.php): Design system component gallery showcasing buttons, badges, typography, cards, and modal dialogs.
8. [**`legacy.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/legacy.php): Transparent 308 permanent redirect handler for legacy `.html` bookmarks and queries.

### B. Customer Portal & Checkout Flow
9. [**`login.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/login.php): Secure customer authentication with rate limiting and guest cart preservation.
10. [**`register.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/register.php): Customer account creation with automatic role restriction to `Customer`.
11. [**`account.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/account.php): Customer dashboard overview, profile information, and recent orders.
12. [**`delivery.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/delivery.php): Customer default delivery address, Philippine phone format validation, and postal codes.
13. [**`settings.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/settings.php): Account password management and Theme switch (Light / Dark mode).
14. [**`wishlist.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/wishlist.php): Saved favorite products with quick-add to bag.
15. [**`orders.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/orders.php): Historical order tracking, item status pills, customer cancellation, and issue reporting.
16. [**`seller-application.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/seller-application.php): Multi-photo artisan seller application with private DTI/business proof upload.
17. [**`cart.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/cart.php): Multi-item shopping bag, live quantity adjustments, stock cap verification, and fee calculations.
18. [**`checkout.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/checkout.php): Shipping address confirmation, simulated payment selection, and server-side stock locks.
19. [**`confirmation.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/confirmation.php): Post-purchase order summary, unique order ID generation (`BO-YYYY-XXXX`), and receipt display.

### C. Role Workspaces
20. [**`seller.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/seller.php): Seller portal for managing owned products, stock levels, item fulfillment transitions, and issue replies.
21. [**`admin.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/admin.php): Administrator portal for reviewing seller applications, moderating listings, reviewing audit logs, and resolving issues.
22. [**`access-denied.php`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/access-denied.php): Friendly 403 authorization error page explaining role boundaries.

---

## CHAPTER 7.0: Core Business Logic & State Machines

### 1. Guest Shopping Bag Continuity
When an unauthenticated visitor chooses a bag on `product.php`:
1. `rememberCartIntent(id, quantity)` records the choice in `sessionStorage` with a 1-hour expiration timestamp.
2. The user is redirected to `login.php?next=cart.php`.
3. Upon login or registration, the browser lands on `cart.php`.
4. `resumeCartIntent()` reads the saved intent, verifies current stock and own-shop rules, merges the quantity with the account's existing bag, saves to the database via `saveLists()`, and purges `sessionStorage`.

### 2. Authoritative Server Pricing & Stock Reservation
- Prices sent by client JavaScript are completely ignored during checkout.
- `app_order_command()` locks the database revision, fetches real-time prices from `products`, verifies available stock, decrements stock atomically, and creates the order within a single transaction.

### 3. Sequential Order Item Fulfillment
Order items advance through a deterministic state machine:
```
           +-----------+
           |  Pending  |
           +-----------+
                 |
                 v
           +-----------+
           |  Packed   |
           +-----------+
                 |
                 v
           +-----------+
           |  Shipped  |
           +-----------+
                 |
                 v
           +-----------+
           | Delivered | (Terminal)
           +-----------+
```
- **Seller Control**: Sellers can only move their owned items forward sequentially (`Pending` → `Packed` → `Shipped` → `Delivered`).
- **Cancellation**:
  - Customers can cancel an order only if **100% of items are still Pending**. Eligible cancellation restores reserved stock once.
  - Sellers cannot unilaterally cancel once packed; cancellations must go through customer request or Administrator issue resolution.

### 4. Issue Dispute Resolution State Machine
- Customers can report an issue on any owned item (20–500 chars).
- The item seller can post replies (1–500 chars).
- **Administrator Resolution**: Requires a mandatory explanation note (1–500 chars) and one of three actions:
  1. `Cancel item`: Sets status to `Cancelled` and restores stock (if item was Pending or Packed).
  2. `Mark delivered`: Overrides status to `Delivered`.
  3. `Leave unchanged`: Retains current status while closing the open issue.

---

## CHAPTER 8.0: Motion & Loading Design System ("Pro Max")

To ensure buttery 60fps presentation during live video streams (Discord, Zoom, Google Meet) without dragging down CPU encoding, all animations are hardware-accelerated:

```
[Page Load] ──▶ [Top Progress Sweep] ──▶ [Staggered Fade-In] ──▶ [Skeleton Shimmer] ──▶ [Interactive Pop]
```

### Motion Component Specifications ([`assets/css/motion.css`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/css/motion.css))
1. **Compositor-Only Keyframes**:
   - Strictly uses `transform: translate3d()`, `transform: scale()`, and `opacity`.
   - Never animates layout-triggering properties (`width`, `height`, `margin`, `top`), preventing frame drops.
2. **Top Progress Sweep (`.bo-page-progress`)**:
   - Slim 3px gold/terracotta progress line fixed to the top of the browser that sweeps on page load and auto-removes after 800ms.
3. **Skeleton Shimmer (`.bo-skeleton`)**:
   - Hardware-composited linear gradient shimmer simulating content loading without layout shift.
4. **Button Loading Spinners (`.button.is-loading`)**:
   - Button text becomes transparent while a centered CSS spinner rotates, preserving exact button dimensions and preventing double-submits.
5. **Spring Badge Pop (`.count-badge.is-updated`)**:
   - iOS-style elastic spring scale bounce (`@keyframes bo-scale-pop`) whenever the bag or wishlist increments.
6. **Hydration Shell Stability ([`assets/css/public-shell.css`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/css/public-shell.css))**:
   - Reserved 144px min-height for `#site-header` eliminates the layout jump when JavaScript hydrates the navigation bar.
7. **Accessibility Overrides**:
   - Scoped `@media (prefers-reduced-motion: reduce)` removes heavy motion without nuking UI transitions.

---

## CHAPTER 9.0: Cyber Security Architecture & OWASP Top 10 Hardening

A full security report is documented in [`docs/cyber-security.md`](file:///c:/xampp/htdocs/Bag_Oliya_Web/docs/cyber-security.md).

### Security Defenses Overview
1. **SQL Injection Defense**:
   - 100% prepared statements via PDO (`PDO::ATTR_EMULATE_PREPARES => false`).
   - Zero raw user string concatenation in SQL queries.
2. **Cross-Site Scripting (XSS) Defense**:
   - PHP templates do not echo unescaped `$_GET` or `$_POST` variables.
   - Client-side DOM creation strictly uses `textContent` and `node()` builders, avoiding `innerHTML`.
3. **Cross-Site Request Forgery (CSRF) Defense**:
   - 32-byte cryptographic random tokens generated per session (`bin2hex(random_bytes(32))`).
   - Validated on all state-mutating POST requests using timing-attack safe `hash_equals()`.
4. **Authentication & Session Hardening**:
   - Bcrypt password hashing (`PASSWORD_DEFAULT`, cost 10) with 8–72 byte constraints.
   - Brute-force rate limiting: 10 failed login attempts per 5 minutes per session.
   - Cookie flags: `HttpOnly`, `SameSite=Lax`, and `Secure` on HTTPS; `session.use_strict_mode = 1`.
   - Session ID regenerated on login, logout, and password change (`session_regenerate_id(true)`).
5. **Media Upload & Path Traversal Defense**:
   - MIME type verified by reading binary header bytes via PHP `finfo` buffer sniffing (`FILEINFO_MIME_TYPE`), ignoring client extension.
   - Image dimension checks via `getimagesizefromstring` (max 8000px).
   - Filenames randomized into 40-character hex hashes; regex whitelist `^[a-f0-9]{40}\.(jpg|png|webp|pdf)$` makes `../` directory traversal impossible.
6. **HTTP Security Headers & Information Disclosure**:
   - `X-Frame-Options: SAMEORIGIN` (Clickjacking defense).
   - `X-Content-Type-Options: nosniff` (MIME confusion defense).
   - `Referrer-Policy: strict-origin-when-cross-origin`.
   - `Permissions-Policy: geolocation=(), camera=(), microphone=(), payment=()`.
   - `X-Powered-By: PHP/8.0.30` server fingerprint explicitly removed.
   - 403 Forbidden enforced on sensitive directories (`config/`, `storage/`, `database/`, `tests/`, `scripts/`, `.env`, `.git`).

---

## CHAPTER 10.0: Cloudflare & Edge Caching Integration

### Edge Caching Policy ([`.htaccess`](file:///c:/xampp/htdocs/Bag_Oliya_Web/.htaccess))
In an authenticated e-commerce system, caching all requests at the edge causes session leaks. Cloudflare is configured with strict tiering:

| Content Type | Route / Pattern | Header Directive | Cloudflare Action |
| --- | --- | --- | --- |
| **Static Assets** | `/assets/*` (CSS, JS, Fonts, Icons) | `public, max-age=604800, stale-while-revalidate=86400` | **Cache Everything** (7-day edge retention) |
| **Public Media** | `api/media.php?file=...` (Photos) | `public, max-age=86400` | **Cache Everything** (24-hour edge retention) |
| **Private Proofs** | `api/media.php?file=...` (DTI PDFs) | `private, no-store, no-cache` | **Bypass Cache** (Always origin) |
| **Dynamic Pages** | `*.php` (`catalog.php`, `cart.php`, etc.) | `no-store, no-cache, must-revalidate, private` | **Bypass Cache** (Always origin) |
| **JSON APIs** | `api/index.php*` | `no-store, private` | **Bypass Cache** (Always origin) |

---

## CHAPTER 11.0: Installation, Seeding & Testing Guide

### Prerequisites
- PHP 8.0+ with extensions enabled: `pdo_mysql`, `mbstring`, `fileinfo`.
- MySQL 8.0+ or MariaDB 10.4+ (Default port `3306`).
- Apache 2.4 (via XAMPP or native) with `mod_rewrite` and `mod_headers` enabled.
- Node.js 20+ (for test runners).

### Step-by-Step Setup
1. **Clone / Place Workspace**:
   Place project files in your web root, e.g., `C:/xampp/htdocs/Bag_Oliya_Web`.
2. **Configure Database**:
   Default credentials in `includes/bootstrap.php` target `127.0.0.1:3306`, user `root`, no password.  
   To override, create `config/local.php`:
   ```php
   <?php
   return [
       'db_host' => '127.0.0.1',
       'db_port' => 3306,
       'db_name' => 'bagoliya_db',
       'db_user' => 'root',
       'db_password' => '',
   ];
   ```
3. **Initialize Database & Seed Data**:
   Open a terminal in the project directory and run:
   ```bash
   php scripts/setup.php
   ```
   *Output*: Creates `bagoliya_db` and seeds illustrative accounts, products, and makers.

4. **Verify Application in Browser**:
   Open: `http://localhost/Bag_Oliya_Web/index.php`

### Automated Test Suite Execution
All test runners use an isolated database (`bagoliya_test_db`) and will **never mutate or overwrite** development records:
```bash
# 1. Run JavaScript Unit & Model Tests (35 tests)
npm test

# 2. Run PHP Backend Integration Tests (21 tests)
npm run test:backend

# 3. Run Complete Full Test Suite (56 tests)
npm run test:all
```

---

## CHAPTER 12.0: Demo User Accounts & Credentials

> **Confidential Credentials Notice**: In compliance with academic and industry security best practices, plaintext passwords are not committed to documentation. All sample accounts utilize the confidential password configured in `APP_SEED_PASSWORD` in your private server `.env` file (or set dynamically upon initialization).

| Name | Role | Email | Use Case / Permissions |
| --- | --- | --- | --- |
| **Maria Santos** | Customer | `maria@example.com` | Primary buyer persona; has orders `BO-2026-1001`, `BO-2026-1002`, `BO-2026-1003` |
| **Carlo Garcia** | Customer | `carlo@example.com` | Has cancelled order `BO-2026-1005` and pending seller application `APP-1001` |
| **Dianne Flores** | Customer | `dianne@example.com` | Customer with pending seller application `APP-1002` |
| **Lina Mendoza** | Seller | `lina@example.com` | Artisan behind *Bicol Loom Collective*; owns items in order `BO-2026-1001` |
| **Elena Reyes** | Seller | `elena@example.com` | Artisan behind *Cebu Artisan Studio*; owns items in `BO-2026-1001` |
| **Alex Reyes** | Administrator | `admin@example.com` | Full marketplace oversight, moderation, application approvals, and audit log |
| **Bea Cruz** | Disabled | `bea@example.com` | Inactive account testing disabled-user rejections |

