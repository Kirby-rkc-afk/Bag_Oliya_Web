# Local database setup

Run `C:\xampp\php\php.exe scripts/setup.php` from the project directory after configuring the database connection. The script creates the configured database and tables, then seeds illustrative records only when the users table is empty. Running it again preserves existing records.

The npm equivalent is `npm.cmd run setup`, with MySQL running. Start the PHP application with `npm.cmd run dev`, then open `http://127.0.0.1:4173/index.php` or sign in at `login.php`. XAMPP Apache is an alternate runtime at `http://localhost/Bag_Oliya_Web`.

All 21 root application pages are actual `.php` entries. Shared `includes/pages.php` initializes each page and checks authentication/roles before protected-page output. `DirectoryIndex index.php` selects the homepage. Known legacy `.html` URLs redirect 308 to `.php`, preserving query strings; no root HTML page files remain. The former `page.php`/`readfile` gateway is removed. Client JavaScript/CSS remain normal assets for DOM behavior and styling; the entry conversion does not make every dynamic section server-rendered.

> **Confidential Credentials Notice**: In compliance with academic and industry security standards, plaintext passwords are not committed to documentation. Sample accounts are initialized using the password configured in `APP_SEED_PASSWORD` in your private server `.env` file during setup. PHP securely hashes the password using Bcrypt before storing it; `seed.json` contains no passwords or hashes.

| Role | Email |
| --- | --- |
| Administrator | admin@example.com |
| Customer | maria@example.com |
| Seller, Bicol Loom Collective | lina@example.com |
| Seller, Cebu Artisan Studio | elena@example.com |
| Seller, Laguna Leaf & Loom | mila@example.com |
| Seller, Heritage Weave Studio | rosa@example.com |
| Seller, Everyday Carry Studio | ana@example.com |

Carlo and Dianne are customers with pending seller applications. Bea is a disabled sample customer. Every public maker has its own linked Seller account.

`node scripts/seed-data.mjs` refreshes `database/seed.json` from the frontend's default illustrative records. It does not read browser storage or change a database.

Destructive reset is restricted to `APP_ENV=testing`, database name `bagoliya_test_db`, and the explicit `--reset` argument. The setup script refuses a reset for every other database or environment.

The repository keeps users, shops, products, categories, order items, issues, replies, logs, cart items, and wishlist items in related tables. Explicit prices, stock, statuses, ownership, and foreign keys support server validation and reporting. Extra frontend fields, such as image paths and maker stories, are retained in JSON payloads. Foreign keys prevent deleting products referenced by historical order items.

Repository writes require a caller-owned transaction. `app_lock_revision()` obtains the state revision lock; `app_save_state()` saves the complete authorized state and increments it. Shopping lists use `app_save_lists()` and `app_load_lists()` per user without incrementing the marketplace revision. `app_load_state()` returns internal password hashes so authentication can verify them; API projections must omit those hashes.

