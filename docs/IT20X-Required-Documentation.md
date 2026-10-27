# IT 20X
## WEB SYSTEMS AND APPLICATIONS
### FINALS PROJECT

<br>

# “BAG’Oliya: Web-Based Filipino Artisan Bag Marketplace System”

<br>

**[Your Name]**  
**[Member 1 Name]**  
**[Member 2 Name]**

<br>

**Submitted to:**  
**[Professor’s Name]**

---

## Problem statement

Independent Filipino bag makers and regional weaving studios—producing handwoven abaca, rattan, pandan, and inabel pieces—often rely on scattered social media posts, manual direct messages, and informal spreadsheets to showcase their craft and process orders. Because catalog listings, stock counts, seller verification, and order tracking are handled manually across separate channels, customers struggle to discover authentic local pieces, while artisans and marketplace administrators face stock mismatches, untracked fulfillment updates, and unresolved order disputes.

This project aims to develop an interactive web-based Filipino Artisan Bag Marketplace System (**BAG’Oliya**) that provides a centralized platform for presenting handcrafted bag collections, onboarding verified local makers, and managing multi-seller orders. Through an editorial storefront with skeleton loading states, interactive catalog filters, and role-based workspaces, customers can conveniently browse pieces and track their orders, while sellers and administrators can streamline inventory, fulfillment, moderation, and account care.

The system seeks to address the following problems:

1. How can handcrafted Filipino bags and maker stories be presented in an accessible, responsive, and engaging digital format?
2. How can customers conveniently browse products, manage their shopping bag and wishlist, place orders, and track item-level fulfillment online?
3. How can independent sellers efficiently manage their shop profile, product stock, and order item fulfillment without affecting other sellers’ items?
4. How can administrators verify seller applications, moderate products and customer reviews, resolve order issues, and assist with account recovery while preserving audit history?

The system features an interactive storefront with smooth skeleton loading wireframes, light and dark appearance modes, category and material filtering, maker directories, and verified customer product reviews. It incorporates role-based portals for Customers, Sellers, and Administrators so each user only accesses the tools and records appropriate to their role. Customers can save items to a wishlist, merge guest bag selections upon sign-in, place orders, receive in-app delivery status notifications, and submit order reports or product reviews. Sellers can manage their own product listings and progress their assigned order items from *Pending* to *Packed*, *Shipped*, and *Delivered*, while administrators oversee seller applications, product and review moderation, exception resolution, and manual password recovery links across desktop and mobile devices.

---

## System Personas and CRUD Access

### 1. Administrator (Marketplace Moderator)
Responsible for overseeing the marketplace, reviewing seller applications, moderating products/shops/categories/reviews, resolving reported order issues, managing user accounts, issuing password recovery links, and viewing read-only activity logs.

### 2. Seller (Artisan / Shop Owner)
An approved maker who manages their own public shop profile, creates and updates their own bag listings and stock, updates fulfillment statuses for their own order items, and replies to or reports order issues involving their items.

### 3. Customer (Buyer)
A registered shopper who manages their profile and delivery address, maintains a persistent wishlist and shopping bag, places orders, cancels wholly pending orders, receives in-app delivery updates, submits/edits open order reports, applies to become a seller, and writes verified product reviews for delivered items.

### 4. Guest (Visitor)
An unauthenticated visitor who can browse the storefront, filter the catalog, view maker profiles and public product reviews, temporarily select a bag and quantity (which merges into their bag after signing in), and register or request account recovery.

---

### CRUD Access Matrix

*Legend: **C** = Create, **R** = Read, **U** = Update, **D** = Delete (or Soft-Archive with retained history), **X** = No Access*

- **PUBLIC CATALOG & MAKER PROFILES** – ADMIN – **RU** *(Moderate visibility / feature products)*
- **PUBLIC CATALOG & MAKER PROFILES** – SELLER – **CRUD** *(Own shop & own products only)*
- **PUBLIC CATALOG & MAKER PROFILES** – CUSTOMER – **R**
- **PUBLIC CATALOG & MAKER PROFILES** – GUEST – **R**

- **CATEGORIES** – ADMIN – **CRUD** *(Delete allowed only when category has no products)*
- **CATEGORIES** – SELLER – **R**
- **CATEGORIES** – CUSTOMER – **R**
- **CATEGORIES** – GUEST – **R**

- **SHOPPING BAG & WISHLIST** – ADMIN – **X**
- **SHOPPING BAG & WISHLIST** – SELLER – **CRUD** *(Personal buyer lists; cannot buy own shop’s items)*
- **SHOPPING BAG & WISHLIST** – CUSTOMER – **CRUD**
- **SHOPPING BAG & WISHLIST** – GUEST – **CR** *(Single tab-scoped bag intent merged upon sign-in)*

- **ORDERS & ITEM FULFILLMENT** – ADMIN – **RU** *(Read all orders; status changes only via recorded Order Issue resolution)*
- **ORDERS & ITEM FULFILLMENT** – SELLER – **CRU** *(Create orders as a buyer from other shops; Read own shop’s order lines; Update own item status: Pending → Packed → Shipped → Delivered)*
- **ORDERS & ITEM FULFILLMENT** – CUSTOMER – **CRU** *(Create order at checkout, Read own orders, Update delivery address or Cancel while all items are Pending)*
- **ORDERS & ITEM FULFILLMENT** – GUEST – **X**

- **ORDER ISSUES & DISPUTES** – ADMIN – **RUD** *(Read all, Update via resolution note/action, Soft-Delete/Archive with required reason)*
- **ORDER ISSUES & DISPUTES** – SELLER – **CR** *(Create report on own order item or reply to customer report; Read own shop’s issues)*
- **ORDER ISSUES & DISPUTES** – CUSTOMER – **CRU** *(Create report on own order item, Read own reports, Update own Open report while preserving edit history)*
- **ORDER ISSUES & DISPUTES** – GUEST – **X**

- **SELLER APPLICATIONS** – ADMIN – **RUD** *(Read all, Approve/Reject with review note, Soft-Delete/Archive unapproved applications with reason)*
- **SELLER APPLICATIONS** – SELLER – **R** *(Read own approved application record)*
- **SELLER APPLICATIONS** – CUSTOMER – **CRU** *(Create application, Read status/history, Update or Withdraw own Pending application)*
- **SELLER APPLICATIONS** – GUEST – **X**

- **PRODUCT REVIEWS** – ADMIN – **RU** *(Read all reviews, Hide or Restore public visibility with required moderation reason)*
- **PRODUCT REVIEWS** – SELLER – **R** *(Read public reviews)*
- **PRODUCT REVIEWS** – CUSTOMER – **CRU** *(Create one review per delivered product, Read reviews, Update own review)*
- **PRODUCT REVIEWS** – GUEST – **R** *(Read visible public reviews)*

- **DELIVERY NOTIFICATIONS** – ADMIN – **X** *(The workspace bell shows live counts of pending applications, open issues, and recovery requests; these are not notification records)*
- **DELIVERY NOTIFICATIONS** – SELLER – **RU** *(Read and mark as read own delivery updates for orders placed as a buyer; updating a buyer’s item status automatically creates the buyer’s notification)*
- **DELIVERY NOTIFICATIONS** – CUSTOMER – **RU** *(Read own delivery notifications, Update read/unread status)*
- **DELIVERY NOTIFICATIONS** – GUEST – **X**

- **USER ACCOUNTS & PASSWORD RECOVERY** – ADMIN – **CRUD** *(Manage users/roles/statuses, issue one-time password reset links; protected admins and history-linked accounts cannot be deleted)*
- **USER ACCOUNTS & PASSWORD RECOVERY** – SELLER – **RU** *(Read and update own profile and password)*
- **USER ACCOUNTS & PASSWORD RECOVERY** – CUSTOMER – **CRU** *(Register account, Read and update own profile, delivery details, appearance settings, and password)*
- **USER ACCOUNTS & PASSWORD RECOVERY** – GUEST – **C** *(Register new Customer account or submit password recovery request)*

- **ACTIVITY LOGS** – ADMIN – **R** *(Read-only audit trail of marketplace actions)*
- **ACTIVITY LOGS** – SELLER – **X**
- **ACTIVITY LOGS** – CUSTOMER – **X**
- **ACTIVITY LOGS** – GUEST – **X**

---

## Scope

The **BAG’Oliya** Web-Based Filipino Artisan Bag Marketplace System focuses on providing an interactive storefront and role-based management workspaces for Customers, Sellers, and Administrators. The system includes the following functionalities:

1. **Interactive Storefront & Catalog Discovery** – Displays featured collections, artisan stories, and a filterable bag catalog (by category, material, color, maker, price ceiling, and keyword search) with sorting and pagination.
2. **Skeleton Wireframe Loading & Motion System** – Provides responsive skeleton placeholders during page and section hydration, smooth micro-interactions, and Light/Dark appearance modes that respect device `prefers-reduced-motion` settings.
3. **Maker Directory & Shop Profiles** – Showcases Filipino artisans, their locations, weaving traditions, craft processes, and available pieces.
4. **Account Authentication, Password Visibility & Recovery** – Supports Customer registration, session-guarded sign-in with CSRF protection, independent show/hide password eye toggles, and administrator-verified 30-minute single-use password reset links.
5. **Persistent Shopping Bag, Guest Cart Merge & Wishlist** – Allows signed-in shoppers to save wishlist items and cart quantities to the database, and preserves a guest’s selected bag and quantity across sign-in or registration.
6. **Checkout, Order Tracking & In-App Delivery Notifications** – Validates Philippine mobile numbers and delivery addresses, reserves product stock upon checkout, displays a 4-step order progress tracker, and sends in-app notifications when items are *Packed*, *Shipped*, *Delivered*, or *Cancelled*.
7. **Seller Studio Workspace** – Enables approved sellers to edit their shop profile, add/edit/remove their own products with validated image uploads, monitor low stock, and fulfill their own order items step-by-step. Both the Seller and Administrator workspaces include a notification bell that counts items needing action (orders to fulfill, open issues, pending applications, recovery requests).
8. **Seller Application & Verification Workflow** – Allows customers to submit seller applications with sample craft photos and proof documents, withdraw pending applications, and reapply, while administrators review and approve or reject applications.
9. **Order Issue Reporting, Edit History & Soft Archiving** – Lets buyers and sellers report item-level order issues, preserves edit history when customers update open reports, allows sellers to reply, and lets administrators resolve or archive issues with a required reason without destroying historical records.
10. **Verified Product Reviews & Review Moderation** – Allows customers with a *Delivered* order item to publish and edit one star-rated review per product, while administrators can hide or restore reviews with a recorded moderation reason and snapshot.
11. **Responsive Design** – Ensures accessible navigation, adaptive tables/drawers, and mobile-friendly layouts across desktop computers, tablets, and smartphones.

---

## Out of Scope

The system is limited to a local/self-hosted artisan marketplace demonstration and role-based workflow management. The following functionalities are not included in its current scope:

1. **Live Online Payment Gateway Processing** – The system supports Cash on Delivery (COD) and simulated card checkout for demonstration; it does not process real credit cards, e-wallets (GCash/Maya), or bank transfers.
2. **Automated Seller Payouts & Financial Accounting** – The system tracks order item values and delivered totals for reporting, but does not automate bank disbursements, commission splits, or tax invoicing.
3. **Third-Party Logistics (3PL) & Live Courier Tracking** – Order fulfillment statuses (*Pending*, *Packed*, *Shipped*, *Delivered*) are managed within the marketplace; the system does not integrate with external courier APIs (e.g., LBC, J&T Express, Ninja Van) or real-time GPS fleet dispatch.
4. **Barcode / QR Waybill Printing & Scanner Hardware** – The Order ID (e.g., `BO-2026-1001`, `BO-2026-1006`) is a unique sequential text reference shown on confirmation, customer order history, and workspace tables; the system does not print barcode or QR thermal waybills or connect to handheld scanners.
5. **Multi-Tier Organization Staff Roles (Middlemen / Warehouse Clerks)** – The system defines clear, essential personas (Customer, Artisan Seller, Marketplace Admin). Additional intermediary roles (e.g., procurement agents, packaging staff, physical inspection middlemen) are handled within the existing seller/admin workflow.
6. **Automated External Email, SMS, or Push Delivery** – Delivery updates and password recovery requests are handled in-app and through administrator-issued reset links; the system does not send external SMTP emails or SMS messages.
7. **Real-Time Buyer–Seller Instant Messaging / Chat** – Communication regarding order problems is handled through structured Order Issue threads rather than a live WebSocket chat box.
8. **Social Media OAuth Login & Auto-Sharing** – Accounts use first-party email and bcrypt-hashed password authentication; third-party social login (Google/Facebook OAuth) is not included.

---

# Part II: Defense Q&A Guide (Paano I-de-defense kay Sir)

Dahil sa **Problem Statement**, **Personas & CRUD Matrix**, **Scope**, at **Out of Scope** iikot ang Q&A ng professor ninyo, heto ang mga siguradong itatanong niya at kung paano ninyo sasagutin nang kumpiyansa:

### 1. Tanong sa Problem Statement
- **Q: *"Bakit kailangan ng BAG’Oliya kung meron namang Shopee, Lazada, o Facebook Page?"***
  - **Sagot:** Sa Facebook Page, manual ang pag-track ng stock at orders sa chat kaya madalas nagkaka-double booking o nalilito sa delivery status. Sa malalaking generalist marketplaces naman, nawawala yung storytelling ng local Filipino weavers (gaya ng Abaca ng Bicol o Inabel ng Ilocos). Sa **BAG’Oliya**, pinagsama namin ang **editorial storytelling** (Maker Profiles & Craft Process) at **structured multi-seller inventory & item-level order fulfillment** para protektado ang stock at malinaw ang tracking.
- **Q: *"Paano sinosolusyunan ng system yung Problem #3 at #4 (Multi-seller orders at Admin oversight)?"***
  - **Sagot:** Kapag bumili ang isang Customer ng bag mula sa dalawang magkaibang Seller sa iisang checkout, hinahati ng system ang order into **item-level lines (`order_items`)**. Bawat Seller ay nakikita at napapa-usad lang ang sarili niyang item (*Pending → Packed → Shipped → Delivered*), at hindi niya pwedeng galawin ang item ng ibang shop.

### 2. Tanong sa System Personas at CRUD Access Matrix (Pinaka-madalas itanong!)
- **Q: *"Bakit sa ORDERS, ang Admin ay `RU` lang at walang `C` o `D`, at bakit hindi pwedeng basta-basta magpalit ng order status ang Admin?"***
  - **Sagot:** By design po, ang **Seller** ang nagha-handle ng routine fulfillment (*Pending → Packed → Shipped → Delivered*) dahil sila ang may hawak ng physical bag. Ang **Admin** ay may read-only oversight sa normal orders, at makakapag-override lang ng item status (*Cancel item* o *Mark delivered*) kung may nakapag-file ng **Order Issue** at magre-record ang Admin ng official **Resolution Note**. Para po walang silent tampering ng order records.
- **Q: *"Bakit walang physical Delete (`D`) sa Orders, Activity Logs, o Approved Seller Applications?"***
  - **Sagot:** Para po sa **audit trail at data integrity**. Kapag nag-delete ng Seller Application o Order Issue ang Admin, **Soft-Archive (`deleted_at` + required reason)** ang ginagawa ng system. Natatanggal ito sa active queue pero nananatiling read-only sa *Archived history*. Ang *Activity Logs* naman ay `R` (Read-only) lang kahit sa Admin para hindi pwedeng burahin ang history ng ginawa sa system.
- **Q: *"Bakit ang Customer ay `CRU` lang sa Product Reviews at walang `D` (Delete), at sino lang ang pwedeng mag-review?"***
  - **Sagot:** Pwedeng gumawa (`C`) at mag-edit (`U`) ng review ang Customer, pero **isa lang kada product** at **kailangan `Delivered` na yung item niya** (verified buyer). Kung may abusive review, ang Admin ang pwedeng mag-**Hide** (`U`) na may required moderation reason (10–500 characters) at naka-save ang snapshot ng original review.
- **Q: *"Ano ang ginagawa ng Guest (`CR` sa Shopping Bag) kung hindi pa siya logged in?"***
  - **Sagot:** Kapag nag-click ng *Add to bag* ang Guest, sine-save ng system yung napili niyang bag at quantity bilang **Cart Intent** sa tab niya, tapos dinadala siya sa Sign In / Register. Pagka-login niya, automatic na mine-merge ng system yung napili niya sa account shopping bag niya (hanggang sa available stock).

### 3. Tanong sa Scope & Out of Scope
- **Q: *"Bakit may Order ID gaya ng `BO-2026-1001` o `BO-2026-1006`? Count order ba yan o barcode?"***
  - **Sagot:** Ito po ay ang **Unique Order Reference Number / Tracking ID** ng marketplace (e.g. `BO-[TAON]-[SEQUENCE]`):
    - `BO` = **BAG’Oliya** marketplace identifier.
    - `2026` = **Year** kung kailan na-place ang order.
    - `1001`, `1006` = **Sequential Order Number** (nagsisimula sa 1001 at nag-i-increment sa bawat bagong checkout).
    - Hindi po ito barcode; ito ang human-readable order number na nakikita sa resibo, sa customer order tracker, at sa Admin/Seller oversight tables para madaling hanapin at i-link ang mga Order Issue reports.
    - Ang pag-print ng thermal barcode waybill at hardware scanner integration ay inilagay sa **Out of Scope** para nakatutok ang system sa online order management.
- **Q: *"Bakit walang intermediate staff gaya ng warehouse packager, logistics middle man, o inspection staff?"***
  - **Sagot:** Dahil direktang **Artisan-to-Consumer (D2C) marketplace** ang BAG’Oliya, ang Seller (shop maker) mismo ang nagpa-pack at nag-a-update ng sarili niyang item fulfillment (*Pending → Packed → Shipped → Delivered*), habang ang Admin naman ang nag-o-oversight at nag-a-archive ng exception reports. Ang mga multi-tier physical warehouse staff o middleman agents ay inilagay sa **Out of Scope** para maiwasan ang unnecessary bloat at mapanatili ang malinaw na accountability sa gumawa ng bag.
- **Q: *"Sa Order Issues / Disputes, kaya ba lagyan ng Middleman o bakit Out of Scope muna ito?"***
  - **Sagot:** Sa kasalukuyang architecture, ang **Administrator na mismo ang tumatayong neutral third-party arbitrator / mediator** sa pagitan ng buyer at seller. Nakikita ng Admin ang report ng Customer at sagot ng Seller bago maglabas ng opisyal na *Resolution Note* (e.g. *Cancel item & refund* o *Dismissed*). Ang paglalagay ng hiwalay na "Middleman / Dispute Mediator" role ay inilagay sa **Out of Scope (Future Enhancement)** dahil magre-require ito ng bagong portal tier, escrow fee holding, at complex escalation timer na hindi kailangan sa core capstone workflow.
- **Q: *"Pano natin masisiguro na mag-i-stay nang matagal ang customer sa BAG’Oliya at hindi magiging useless ang system?"***
  - **Sagot:** May 5 engagement at retention mechanisms na built-in sa platform:
    1. **Artisan Storytelling & Maker Profiles (`makers.php` / `maker.php`):** Hindi lang generic product grid ang BAG'Oliya. Binibigyang-diin ang tradisyon, pinagmulan ng materyales (Abaca ng Bicol, Rattan ng Pangasinan, Inabel ng Ilocos), at profile ng gumawa kaya tumataas ang browsing time at emotional connection ng mamimili.
    2. **Saved Favorites / Persistent Wishlist (`wishlist.php`):** Nakakapag-save ang customer ng mga paborito nilang gawa na nananatili sa account nila para balikan sa darating na sahod o okasyon.
    3. **Milestone Order Tracking & Real-Time In-App Notifications:** Nararamdaman ng buyer ang direct care ng maker sa bawat hakbang (*Pending → Packed → Shipped → Delivered*), kasama ang direct issue resolution kapag may problema sa natanggap na produkto.
    4. **Verified Customer Reviews with Actual Photos:** Social proof at tiwala ang nagpapanatili ng customer loyalty—nakikita ng mga mamimili ang totoong gawa ng artisan mula sa kapwa verified buyers.
    5. **Future Roadmap Retention Hooks (Out of Scope):** Para sa susunod na business phase, nakaplano ang *Artisan Craft Points* (loyalty rewards kada bili) at *Maker Drops Notification* (alert kapag may bagong limited batch ang paboritong artisan).
- **Q: *"Paano gumagana ang Forgot Password / Account Recovery kung nasa Out of Scope ang Automated Email?"***
  - **Sagot:** Nilagay po namin sa **Out of Scope** ang external SMTP email para tapat sa local XAMPP architecture, pero buo po ang security flow: magre-request ang user sa `forgot-password.php`, tapos sa **Admin → Password recovery**, ive-verify ng Admin ang account holder at magge-generate ng **one-time reset link na valid for 30 minutes**. Yung token ay naka-SHA-256 hash sa database at binubura agad sa URL bar pagkabukas ng `reset-password.php`, at automatic na nilo-logout ang lumang sessions pagka-reset.
- **Q: *"Paano kumikita si Admin (BAG’Oliya) at paano nakakatulong ang Seller Dashboard sa pagpapalago ng kita ng mga entrepreneur?"***
  - **Sagot:**
    1. **10% Platform Commission / 90% Artisan Partner Payout Model (`reporting.js`):** Sa bawat non-cancelled order, may malinaw na **10% Marketplace Service Fee** na kita ng BAG’Oliya (Admin) para sa platform maintenance, curation, at dispute oversight, habang **90% Net Shop Earnings** naman ang napupunta sa Artisan Seller. Makikita sa Admin Dashboard ang *Platform Commission (10%)*, *Gross Marketplace Sales (GMV)*, at *Partner Shop Settlements Table* (kung magkano ang payout bawat shop).
    2. **Actionable Entrepreneur Dashboard (`seller-ui.js`):** Tinanggal ang mga vanity metrics at pinalitan ng **4 High-Impact Cards** (*Net Shop Earnings 90%*, *Gross Shop Sales GMV*, *Fulfillment Queue*, at *Customer Care & Stock Alerts*) kasama ang **Best-Sellers & Promo Opportunities Card**—kung saan nakikita agad ng seller ang top-earning pieces niya para i-restock at ang mga slow-moving pieces na walang benta na may direct *"Set sale price →"* button para makapag-promo agad.
    3. **Corporate-Designed Excel (`.xls`) & Humanized CSV Statements (`ui-utils.js`):** Ang *Export Excel* at *CSV* sa Admin at Seller ay naglalabas ng executive financial statement na may BAG’Oliya corporate header, reporting period, Executive Summary cards, Partner Shop Payout Breakdown, Itemized Ledger, at Grand Total row. Ang multi-company B2B partner corporation portal at automated bank disbursement ay nasa **Out of Scope (Future Enterprise Roadmap)**, pero handa na ang financial ledger format nito ngayon pa lang.
- **Q: *"Paano malalaman ng Customer na na-pack o na-ship na ang order niya kung walang SMS/Email?"***
  - **Sagot:** Meron po kaming **In-App Delivery Notifications (`notifications.php` at bell badge sa header)**. Tuwing pinapalitan ng Seller ang status ng item into *Packed*, *Shipped*, *Delivered*, o *Cancelled*, automatic na gumagawa ang server ng notification para sa buyer na may link diretso sa order tracker niya.

