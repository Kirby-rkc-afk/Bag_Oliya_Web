# 🎨 BAG’Oliya — Frontend, UI & UX Engineering Technical Documentation

> **Document Type:** Official Module Documentation (Print & Defense Ready)  
> **Module Focus:** Presentation Layer, Client-Side Architecture, UI Components & User Experience (UX)  
> **Assigned Engineers:**  
> - **David:** Frontend Architecture & ES Modules  
> - **Detira:** UI/UX Design, Visual Styling & Accessibility  
> **Project Leader:** Ryan Kirby Corigal  

---

## 📑 Talaan ng Nilalaman (Academic Table of Contents)

### CHAPTER 1.0 — EXECUTIVE SUMMARY & FRONTEND PHILOSOPHY
- **1.1** [Technical Stack & Presentation Architecture](#chapter-10-executive-summary--technical-stack)
- **1.2** [The "No-Build-Tool" Advantage (Vanilla ES Modules vs Heavy Frameworks)](#12-frontend-architectural-philosophy-the-no-build-tool-advantage)

### CHAPTER 2.0 — KEY UI/UX MODULES & ENGINEERING IMPLEMENTATIONS
- **2.1** [Zero-CLS (Cumulative Layout Shift) Skeleton Shimmer Engine](#21-zero-cls-cumulative-layout-shift-skeleton-shimmer-engine)
- **2.2** [Real-Time Multi-Facet Catalog Filtering & Search](#22-real-time-multi-facet-catalog-filtering--search)
- **2.3** [Cascading Philippine Address & Mobile Number Formatter](#23-cascading-philippine-address--mobile-number-formatter)
- **2.4** [Modern Indicator Pills & Status Dot Visual Hierarchy](#24-modern-indicator-pills--status-dot-visual-hierarchy)
- **2.5** [Universal Theme Engine (Light & Dark Mode)](#25-universal-theme-engine-light--dark-mode)

### CHAPTER 3.0 — CLIENT-SIDE DATA HYDRATION & API COMMUNICATION
- **3.1** [State Hydration & Network Transport (`assets/js/backend.js`)](#chapter-30-client-side-data-hydration--api-communication-assetsjsbackendjs)
- **3.2** [BroadcastChannel Real-Time Multi-Tab Synchronization](#chapter-30-client-side-data-hydration--api-communication-assetsjsbackendjs)
- **3.3** [Idle Session Auto-Recovery & CSRF Resilience](#chapter-30-client-side-data-hydration--api-communication-assetsjsbackendjs)

### CHAPTER 4.0 — QUALITY ASSURANCE & UNIT TEST VERIFICATION
- **4.1** [58 Frontend & Domain Logic Automated Unit Tests](#chapter-40-frontend-quality-assurance--unit-test-verification-58-tests)
- **4.2** [Regression Prevention & Client Verification Summary](#chapter-40-frontend-quality-assurance--unit-test-verification-58-tests)

### CHAPTER 5.0 — ORAL DEFENSE STRATEGY & TALKING POINTS (DAVID & DETIRA)
- **5.1** [David's Architecture & ES Module Defense Scripts](#tanong-1-para-kay-david-bakit-hindi-kayo-gumamit-ng-react-nextjs-o-vite-sa-frontend)
- **5.2** [Detira's UI/UX, Visual Styling & Accessibility Defense Scripts](#tanong-2-para-kay-detira-paano-ninyo-siniguro-na-accessible-at-maayos-ang-ux-ng-inyong-light-at-dark-modes)

---

## CHAPTER 1.0: Executive Summary & Technical Stack

Ang Frontend at UI/UX ng **BAG’Oliya** ay binuo upang magbigay ng moderno, mabilis, at de-kalidad na karanasan sa pamimili ng mga tradisyunal na likhang-kamay na bayong ng Pilipinas.

### Technology Stack:
- **Language / Scripting:** Vanilla Modern JavaScript (ES2022+ Native ES Modules).
- **Styling Architecture:** Vanilla Modern CSS with CSS Custom Properties (CSS Variables), Fluid Flexbox & Responsive CSS Grid.
- **Rendering Model:** Server-Rendered Skeletons (PHP First-Paint) + Client-Side Progressive Hydration (DOM manipulation).
- **Build Overhead:** **0 Kilobytes** (Walang Webpack, walang Vite, walang Babel, walang npm bundle step).

### 1.2. Frontend Architectural Philosophy (The "No-Build-Tool" Advantage)

Sa halip na gumamit ng mabibigat na single-page app frameworks tulad ng React, Vue, o Angular na nangangailangan ng daan-daang megabytes ng `node_modules`, pinili ng team ang **Native ES Modules**:

1. **Native Browser Compatibility:** Lahat ng modernong browsers (Google Chrome, Microsoft Edge, Mozilla Firefox, Safari) ay natively sumusuporta sa `import` at `export` syntax.
2. **Instant Reloads & Zero Compilation Lag:** Walang bundler na naghihintay mag-compile; bawat pag-edit sa JavaScript at CSS ay agarang lumalabas sa browser.
3. **Magaan sa Mahihinang Devices:** Ang buong frontend bundle ay wala pang **150 Kilobytes**, na nagbibigay-daan sa instant loading kahit sa mabagal na mobile data sa mga probinsya.

---

## CHAPTER 2.0: Key UI/UX Modules & Feature Implementations

### 2.1. Zero-CLS (Cumulative Layout Shift) Skeleton Shimmer Engine
* **Ang Suliranin:** Sa tradisyunal na web apps, kapag naglo-load pa ang data, biglang tumatalon ang layout kapag pumasok na ang mga litrato at presyo (mataas na CLS score na nakakainis sa user).
* **Ating Solusyon:**
  - Bago pa man mag-execute ang JavaScript, naglalabas na ang PHP server ng wireframe placeholder gamit ang `app_loading_skeleton()` sa [`includes/loading.php`](file:///c:/xampp/htdocs/Bag_Oliya_Web/includes/loading.php).
  - May makinis na **shimmer sweep animation** na tumatakbo via [`assets/css/motion.css`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/css/motion.css).
  - Pagdating ng totoong data mula sa API, maayos itong pinapalitan na may banayad na 250ms fade-in reveal nang walang kurap o pagtalon ng layout.

---

### 2.2. Real-Time Multi-Facet Catalog Filtering & Search
* **Lokasyon ng Code:** [`catalog.php`](file:///c:/xampp/htdocs/Bag_Oliya_Web/catalog.php) & [`assets/js/catalog-data.js`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/js/catalog-data.js)
* **Kilos ng Interface:**
  - Pinapayagan ang mamimili na mag-filter batay sa:
    1. **Materyal:** Abaca, Rattan, Pandan, Tikog.
    2. **Kategorya:** Casual Everyday, Premium Woven, Deluxe Artisan.
    3. **Kulay at Presyo:** Dynamic price ceiling slider at color badges.
  - **Zero Page Reload:** Ang pag-filter ay nagaganap sa memory arrays gamit ang optimized search predicates, kaya't wala pang 2 milliseconds ang rendering ng filtered cards.

---

### 2.3. Cascading Philippine Address & Mobile Number Formatter
* **Lokasyon ng Code:** [`checkout.php`](file:///c:/xampp/htdocs/Bag_Oliya_Web/checkout.php) & [`assets/js/shopping-ui.js`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/js/shopping-ui.js) & [`assets/js/ui-utils.js`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/js/ui-utils.js)
* **Kilos ng Interface:**
  - **Cascading Dropdowns:** Kapag pinili ng customer ang **Province** (hal. *Laguna* o *Albay*), awtomatikong magfi-filter ang **City / Municipality** dropdown.
  - **Automatic Postal Code:** Sa pagpili ng lungsod, kusa nang ilalagay ng system ang tamang 4-digit Philippine Postal Code.
  - **Smart Mobile Number Formatting:** Automatic na nililinis ang input ng cellphone number upang maging compliant sa Philippine standard (`+63 9XX XXX XXXX` o `09XXXXXXXXX`). Kapag kulang o mali ang format, may interactive inline error feedback agad.

---

### 2.4. Modern Indicator Pills & Status Dot Visual Hierarchy
* **Lokasyon ng Code:** [`assets/css/workspace.css`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/css/workspace.css) & [`assets/css/admin.css`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/css/admin.css) & [`assets/js/admin-ui.js`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/js/admin-ui.js)
* **Kilos ng Interface:**
  - Sa Admin at Seller workspaces, ang bawat produkto at order item ay may **Status Pill** na may **6px circular indicator dot** (`::before` pseudoelement gamit ang `currentColor`).
  - **Pina-upgrade na Color Hierarchy:**
    - **Visible / Active:** Warm Forest Emerald Green (`#e6f4ea`, border `#b7e1cd`, text `#137333`).
    - **Low Stock:** Saturated Warm Amber Gold (`#fae8cc`, border `#f0cb95`, text `#8c4c00`)—**inayos at inalis ang dating washed-out off-white** upang maging malinaw at kapansin-pansin sa parehong Light at Dark modes.
    - **Hidden / Suspended:** Slate Charcoal (`#f1f3f4`, border `#dadce0`, text `#5f6368`).
  - **Clean Vertical Stock Stacking:** Sa moderation table, ang stock count ay naka-stack sa itaas ng status indicator pill para madaling ma-scan ng mga mata ng Administrator.

---

### 2.5. Universal Theme Engine (Light & Dark Mode)
* **Lokasyon ng Code:** [`assets/css/tokens.css`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/css/tokens.css) & [`assets/js/theme.js`](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/js/theme.js)
* **Kilos ng Interface:**
  - Ganap na suporta sa **One-Click Theme Switcher** (Sun/Moon icon).
  - Gumagamit ng CSS Custom Properties:
    - *Light Mode:* Natural cream canvas (`--bg-surface: #faf7f2`), warm wood accents, at malinaw na dark typography.
    - *Dark Mode:* Deep obsidian tones (`--bg-surface: #141312`) na may WCAG AAA contrast compliant text para hindi nakakasilaw sa gabi.
  - Naka-persist ang preference sa browser storage (`localStorage`) upang hindi bumalik sa default kapag nagpalit ng page.

---

## CHAPTER 3.0: Client-Side Data Hydration & API Communication (`assets/js/backend.js`)

Ang [**`assets/js/backend.js`**](file:///c:/xampp/htdocs/Bag_Oliya_Web/assets/js/backend.js) ang tulay ng frontend papuntang backend PHP:

1. **In-Memory State Snapshot:**
   - Ikinakarga ang JSON state mula sa `api/index.php?action=state` sa memory ng browser para sa mabilis na DOM updates.
2. **Automatic CSRF Token Injection:**
   - Bawat `POST` command (add to cart, checkout, profile update, product save) ay kusang nilalagyan ng header:
     ```javascript
     headers: { 'X-CSRF-Token': csrf }
     ```
3. **Anti-Stale Revision Guard:**
   - Tinitingnan ang `revision` number na dumarating mula sa network. Kung may naunang natapos na write transaction, ibinabasura ang mas lumang background response upang maiwasan ang UI overwrite.
4. **Multi-Tab Synchronization (`BroadcastChannel`):**
   - Gumagamit ng modernong browser `BroadcastChannel('bagoliya:records')`.
   - Kapag nag-login o nag-order ang user sa Tab 1, awtomatikong mag-a-update ang bag at cart counter sa Tab 2 nang hindi kailangang manu-manong i-refresh ang page!
5. **Idle Session Auto-Recovery:**
   - Kung naiwang nakabukas ang form at nag-expire ang CSRF token ng session, awtomatikong kukuha ang client ng sariwang session handshake at uulitin ang sign-in nang minsan bago magpakita ng error sa user.

---

## CHAPTER 4.0: Frontend Quality Assurance & Unit Test Verification (58 Tests)

Ang buong frontend logic ay sinubok at pinatunayan sa pamamagitan ng **58 Automated Unit Tests** gamit ang Node.js test runner (`npm test`):

```
======================================================================
FRONTEND UNIT TEST RESULTS (58 / 58 PASSING - 100% GREEN)
======================================================================
✔ sign-in retains known account and product review destinations (3.78ms)
✔ PH mobile number formatter and validator enforce 10-digit +63 9XX prefixes (1.03ms)
✔ queued cart and wishlist saves retain newer edits through intermediate responses (45.4ms)
✔ catalog combines category, material, price, and maker search (5.76ms)
✔ sort orders and saved-only filtering preserve original catalog (1.09ms)
✔ two abaca totes and one crossbody total 4250 pesos and three pieces (1.97ms)
✔ cart sanitizes missing products and invalid quantities and caps stock (0.70ms)
✔ duplicate saved cart lines combine and an empty cart has no fees (0.48ms)
✔ first-paint placeholders expose loading text without interactive leak (1375ms)
✔ order placeholders remain valid noninteractive table-row fragments (165ms)
✔ catalog first-paint setup follows the 650px breakpoint (5.86ms)
✔ pre-dispatch issue cancellation restores stock once; shipped goods do not auto-restock (0.61ms)
✔ reports count item lines separately from units and use historical non-cancelled values (84.8ms)
✔ seller and reporting date filters retain only matching historical order lines (134.5ms)
----------------------------------------------------------------------
TOTAL: 58 passed, 0 failed, 0 skipped (Exit Code: 0)
======================================================================
```

---

## CHAPTER 5.0: Frontend Defense Q&A & Talking Points (Para kina David at Detira)

### Tanong 1 (Para kay David): *"Bakit hindi kayo gumamit ng React, Next.js, o Vite sa frontend?"*
**Sagot ni David:**
> *"Magandang tanong po, Sir. Karaniwan sa mga modern web development projects, madalas na ginagamit ang React o Next.js dahil sa hype, ngunit nagdadala ito ng mabigat na bundle size (karaniwan ay 300KB hanggang 1MB) at nangangailangan ng komplikadong build step tulad ng Webpack o Vite.*  
>  
> *Sa BAG’Oliya, pinatunayan po namin na gamit ang **Native ES Modules** at standard browser APIs, nakamit namin ang parehong reactivity at modularity sa loob lamang ng wala pang **150KB total bundle size**. Walang build step na kailangan, instant ang reloads sa development, at napakabilis nitong mag-load kahit sa mahihinang mobile devices ng ating mga mamimili."*

---

### Tanong 2 (Para kay Detira): *"Paano ninyo siniguro na accessible at maayos ang UX ng inyong Light at Dark modes?"*
**Sagot ni Detira:**
> *"Sir, ang aming theme engine ay hindi lamang basta nagpapalit ng kulay ng background. Bawat color token sa aming `assets/css/tokens.css` ay maingat na pinili upang pumasa sa **WCAG Contrast Accessibility Standards**.*  
>  
> *Halimbawa po sa aming Product Moderation Table, ang dating kulay ng 'Low Stock' pill ay napansin naming medyo maputla sa light background. In-upgrade po namin ito sa warm golden-amber (`#fae8cc` background na may `#8c4c00` text) at nilagyan ng 6px live status indicator dot. Dahil dito, agad itong nakikita ng Administrator sa isang tingin pa lamang, maging sa maliwanag na opisina o madilim na kwarto."*

---

### Tanong 3 (Para kay Detira): *"Ano ang ibig sabihin ng Zero-CLS at bakit ito importante sa inyong bayong marketplace?"*
**Sagot ni Detira:**
> *"Ang Cumulative Layout Shift o CLS po ay ang hindi inaasahang pagtalon ng layout ng pahina habang naglo-load ang mga imahe at datos. Kapag pumipili ang customer ng bayong sa catalog at biglang tumalon ang pindutan, maaari silang mapindot sa maling produkto.*  
>  
> *Niresolba po namin ito sa pamamagitan ng **Server-Rendered Wireframe Skeletons** sa `loading.php`. Bago pa man dumating ang JavaScript at mga imahe mula sa database, may eksaktong placeholder na ang bawat card na may banayad na shimmer animation. Walang kurap, walang talon, at zero layout shift ang nararanasan ng mamimili."*

