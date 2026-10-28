# BAG’Oliya — Filipino Handcrafted Bag Marketplace

**BAG’Oliya** (*Rooted in tradition. Made for your everyday.*) is a full-stack e-commerce marketplace and artisan showcase built with **PHP 8**, **MySQL / MariaDB (PDO)**, and modular **Vanilla ES Modules**. It connects local Filipino bag artisans and weavers (Abaca, Rattan, Pandan, Buri, Canvas, and Solihiya) with everyday buyers, featuring multi-role workspaces for **Customers**, **Sellers / Artisans**, and **Administrators**.

---

## ✨ Key System Features

### 1. Storefront, Discovery & Direct Checkout
- **Curated Collection (`index.php`, `catalog.php`, `product.php`)**: Filter handcrafted bags by category (*Casual*, *Premium*, *Deluxe*), material, color, artisan shop, and price ceiling with real-time sorting and pagination.
- **Artisan Profiles (`makers.php`, `maker.php`)**: Dedicated studio pages highlighting each Filipino maker’s heritage, location, and active collection.
- **Shopping Bag & Direct `"Buy now"` (`cart.php`, `checkout.php`, `confirmation.php`)**:
  - Add items to the persistent shopping bag or click **`Buy now`** on any product page to jump straight to checkout.
  - **3-Step Checkout Flow**: `01 Your bag` → `02 Delivery & payment` → `03 Order confirmed`.
  - **Simulated Payment Methods**: Supports **Cash on delivery**, **GCash**, **Bank transfer**, and **Credit / debit card** (with live card brand detection for `VISA`, `MASTERCARD`, `JCB`, `AMEX`, expiry validation, and CVV check).

### 2. Smart Philippine Address & GCash-Style Mobile Verification
- **PH Cascading Address Dropdowns (`delivery.php`, `checkout.php`, `seller-application.php`, `seller.php`)**:
  - Cascading **Region → Province → City / Municipality** selectors covering major Philippine regions and provinces.
  - Automatically populates the corresponding **4-digit Philippine Postal Code** while keeping the street/barangay field clean for customer input.
- **GCash-Style `+63` Mobile Input & First-Time SMS OTP Modal (`account.php`)**:
  - Fixed **`PH +63`** badge with automatic `9XX XXX XXXX` spacing and prefix validation (`905`–`999`).
  - Newly registered accounts (created with Full Name + Email + Password) are prompted with a **6-digit SMS OTP Verification Modal** the first time they save a mobile number in their profile (configured via `APP_DEMO_OTP` in `.env`).
- **Smart Live Form Validation**:
  - Email typo suggestions (e.g., `@gmial.com` → `@gmail.com`), 4-bar password strength meter, and live character counters that appear only while typing and automatically hide once saved.

### 3. Verified Purchase Reviews & Dedicated Reviews Page
- **Verified Buyer Ratings (`product.php`, `reviews.php`)**:
  - Only customers with a **`Delivered`** order item for a bag can publish or edit one review (`1` to `5` stars with interactive `★ ★ ★ ★ ★` picker).
  - **Dedicated Reviews Page (`reviews.php?id=<product_id>`)**: Full-page 5-star rating breakdown bars, keyword search, star filter pills (`All`, `5 ★`–`1 ★`), sorting (`Newest first`, `Highest rated`, `Lowest rated`), and pagination.

### 4. Customer Account & Order Tracking
- **Order Lifecycle (`orders.php`, `notifications.php`)**:
  - Track per-item fulfillment stages (`Pending` → `Packed` → `Shipped` → `Delivered` or `Cancelled`).
  - Edit delivery details or cancel an order while all items remain `Pending` (automatically restoring reserved stock).
  - Real-time delivery notifications when sellers pack, ship, or deliver items.
  - Report order/item issues and track seller replies and administrator resolutions.

### 5. Seller Studio & 90/10 Commission Ledger
- **Seller Application (`seller-application.php`)**: Customers can apply to become verified artisans by submitting their shop profile, craft story, pickup address, government ID proof, and sample bag photos.
- **Seller Studio (`seller.php`)**:
  - Manage shop profile, publish/edit bag listings with live **90% Artisan Net Payout / 10% Platform Fee** calculator, fulfill customer order lines, respond to buyer issues, and export CSV / printable Corporate Financial Statements.

### 6. Administrator Workspace & Security
- **Admin Dashboard (`admin.php`)**:
  - Full CRUD and moderation for products, categories, artisan shops, user accounts, seller applications, order issues, and customer reviews.
  - **Admin-Assisted Password Recovery (`forgot-password.php`, `reset-password.php`)**: Issue expiring single-use recovery links without requiring an external SMTP server.
  - Built-in CSRF protection, strict session fingerprinting, idle/absolute session timeouts, and persistent login rate-limiting.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | PHP 8.x (Strict Types, PDO Prepared Statements, Session & CSRF Guard) |
| **Database** | MySQL / MariaDB (`bagoliya_db` for development, isolated `bagoliya_test_db` for QA) |
| **Frontend** | HTML5, Custom CSS3 (Light & Dark Theme support), Vanilla ES Modules (`assets/js/`) |
| **Testing & QA** | Node.js Test Runner (`node --test`), PHP Unit/Integration Fixtures, Playwright E2E |
| **Live Sharing** | Built-in Cloudflare Tunnel launcher (`scripts/share.mjs`) with HTTP Basic Auth gate |

---

## 🚀 Quick Setup Guide (XAMPP / Local Development)

### 1. Prerequisites
- **XAMPP** (with **Apache** and **MySQL** running, PHP 8.0+)
- **Node.js** (v20+)

### 2. Clone & Configure Environment
Place the project inside `C:\xampp\htdocs\Bag_Oliya_Web` and copy `.env.example` to `.env`:
```powershell
cd C:\xampp\htdocs\Bag_Oliya_Web
Copy-Item .env.example .env
npm install
```

### 3. Initialize & Seed the Database
Make sure **MySQL** is running in XAMPP, then run:
```powershell
npm run setup
```
This creates `bagoliya_db` (if not yet created) and seeds the initial catalog, artisan profiles, sample orders, and role accounts.

### 4. Open the Application
- **Via XAMPP Apache**: Open `http://localhost/Bag_Oliya_Web/`
- **Via Built-in Dev Server**: Run `npm run dev` and open `http://127.0.0.1:4173`

---

## 🔐 Role Workspaces & Access Control

The system implements strict Role-Based Access Control (RBAC) across three operational realms. Default seed accounts are initialized according to your private `.env` configuration:

| Role | Workspace | Default Account | Capabilities |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin.php` | `admin@example.com` | Global catalog management, artisan approval, dispute resolution, platform fees, audit logs |
| **Seller / Artisan** | `seller.php` | `lina@example.com` | Product listings, 90/10 commission ledger, packing & delivery status dispatch |
| **Customer** | Storefront | `maria@example.com` | Persistent cart, real-time checkout, delivery tracking, verified purchase reviews |

> [!IMPORTANT]
> **Confidential Credentials Notice**: Passwords and secrets are never committed or exposed in public documentation. All seeded accounts utilize the confidential password configured in `APP_SEED_PASSWORD` in your private server `.env` file during `npm run setup`.

- **First-Time Mobile Verification**: Demo OTP verification is configured via `APP_DEMO_OTP` in your private `.env`.
- **New Account Registration**: Register any email and password at `register.php` and sign in immediately at `login.php`.

---

## 🏗️ Architecture & Security Engineering

BAG’Oliya is engineered with a **zero-unnecessary-dependency** philosophy, delivering sub-5ms response times while enforcing bank-grade safety patterns:

1. **Optimistic Concurrency Control (OCC) & Row Locking:**
   - Critical inventory mutations use an incremental `revision` field and MySQL `FOR UPDATE` transactional locks.
   - Prevents stock exhaustion races, negative inventory, and double-spending even under high concurrent load.
2. **AppSec Defenses & Rate Limiting:**
   - Strict session fingerprinting (User-Agent + Client IP hashing), expiring CSRF tokens on state-changing requests, and persistent token-bucket rate limiting on `/api?action=login` and `/api?action=register`.
   - PDO prepared statements with strict parameter binding throughout `includes/repository.php` eliminate SQL injection risks.
3. **Zero Layout Shift (CLS) Skeleton Hydration:**
   - Server-rendered wireframe skeletons with cascading shimmer beams ensure seamless layout stability before client ES modules hydrate.

---

## 🚀 Production Cloud Deployment (cPanel / Shared Hosting / VPS)

To deploy BAG’Oliya to standard cloud web hosting (e.g., InfinityFree, Hostinger, cPanel, or VPS):

1. **Database Setup:**
   - Create a MySQL database and user in your hosting control panel.
   - In **phpMyAdmin**, click **Import** and select the clean database backup file: `database/bagoliya_production_dump.sql`.
2. **Application Files:**
   - Upload the project files to your web root (`public_html` or `htdocs`).
   - Copy `.env.example` to `.env` on your server and enter your live database credentials (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).
   - Set `APP_ENV=production` in `.env` to enforce secure cookie flags and suppress stack trace leakage.
3. **Storage Directory Safety:**
   - The included `storage/.htaccess` automatically blocks public HTTP access to internal sessions, rate limits, and temporary cache files.

---

## 🌐 Sharing with Teammates (`npm run share`)

To let teammates test your live local instance remotely without deploying to a cloud host:
```powershell
npm run share
```
- Starts a dedicated PHP server on port `4174` protected by a temporary **Share Access Username & Password** printed in your terminal.
- Opens a temporary public `https://*.trycloudflare.com` tunnel (if `cloudflared` is installed). Press `Ctrl + C` at any time to close the tunnel.

---

## 🧪 Running QA & Automated Tests

All automated tests run against the isolated **`bagoliya_test_db`** database and never overwrite your development data in `bagoliya_db`:

```powershell
# 1. Run fast frontend & domain logic unit tests (58 tests)
npm test

# 2. Run PHP & MySQL backend integration & security test suites
npm run test:backend

# 3. Run both unit and backend test suites
npm run test:all

# 4. Run Playwright browser E2E tests (uses Microsoft Edge channel by default)
npm run test:e2e
```

---

## 👥 Project Team & Contributors

| Name | Role | Core Responsibilities |
| :--- | :--- | :--- |
| **Ryan Kirby Corigal** | **Project Leader & Database Architecture Lead** | Overall project direction, System architecture, Database schema & modeling (MySQL 3NF), Concurrency & locking strategy |
| **Erille Rosalin** | **Backend Engineering, REST API & CRUD Operations Lead** | Central REST API controller (`api/index.php`), CRUD service operations, Order lifecycle fulfillment, Differential database persistence |
| **David & Detira** | **Frontend, UI & UX Engineering** | Storefront & workspace interfaces, Zero-CLS wireframe skeletons, responsive layouts, Light/Dark theme system |
| **Angel Hernandez & Honey Loi Radoc** | **Documentation & Quality Assurance** | QA test suite verification (133 tests), security audit, user manuals, technical defense documentation |

