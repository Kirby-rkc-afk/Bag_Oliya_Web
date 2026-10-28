# 🧪 BAG’Oliya — Quality Assurance, Security Audit & Testing Technical Documentation

> **Document Type:** Official Module Documentation (Print & Defense Ready)  
> **Module Focus:** Automated Testing Architecture, Unit Tests, Backend Integration Tests, Concurrency Stress Testing, and Security Verification  
> **Assigned Engineers:**  
> - **Angel Hernandez:** Quality Assurance Lead (Frontend & Domain Unit Tests)  
> - **Honey Loi Radoc:** Security & Reliability QA (Backend API, Concurrency Stress & Penetration Tests)  
> **Project Leader:** Ryan Kirby Corigal  
> **Total Test Coverage:** **133 / 133 Automated Tests Passing (100% Green, Zero Failures)**  

---

## 📑 Talaan ng Nilalaman (Academic Table of Contents)

### CHAPTER 1.0 — EXECUTIVE SUMMARY & QUALITY ASSURANCE PHILOSOPHY
- **1.1** [Quality Assurance Paradigm & Continuous Verification](#chapter-10-executive-summary--qa-philosophy)
- **1.2** [The Imperative of Automated vs Manual Testing (Regression Elimination)](#bakit-hindi-sapat-ang-manual-testing)

### CHAPTER 2.0 — TESTING ARCHITECTURE & DATABASE ISOLATION
- **2.1** [Strict Sandbox Isolation Policy (`bagoliya_test_db` vs `bagoliya_db`)](#chapter-20-testing-architecture--database-isolation-bagoliya_test_db)
- **2.2** [Ephemeral Session Namespacing & Safe Rollback Mechanics](#mga-panuntunan-sa-test-sandbox)

### CHAPTER 3.0 — MODULE 1: FRONTEND & DOMAIN LOGIC UNIT TESTING (58 TESTS)
- **3.1** [Shopping Bag Mathematics & Subtotal Precision](#31-shopping-bag-mathematics--subtotal-precision)
- **3.2** [Philippine Mobile Number Formatter & Address Validation](#32-philippine-mobile-number-formatter--address-validation)
- **3.3** [Email Typo Suggestion Algorithm & Domain Verification](#33-email-typo-suggestion-algorithm)
- **3.4** [Session Expiry & CSRF Handshake Auto-Recovery](#34-session-expiry--csrf-auto-recovery)

### CHAPTER 4.0 — MODULE 2: BACKEND INTEGRATION & SECURITY TESTING (75 TESTS)
- **4.1** [Account Ownership & Role Privilege Escalation Testing](#41-account-ownership--role-privilege-escalation-testing)
- **4.2** [Concurrency Race Condition & Overselling Stress Test (4/4 Passed)](#42-concurrency-race-condition--overselling-stress-test-44-passed)
- **4.3** [Anti-CSRF & SQL Injection Penetration Verification](#43-anti-csrf--sql-injection-penetration-verification)
- **4.4** [Token-Bucket Rate Limiter & Brute-Force Defense](#44-token-bucket-rate-limiter--brute-force-defense)

### CHAPTER 5.0 — LIVE TERMINAL EXECUTION GUIDE FOR DEFENSE
- **5.1** [Frontend Unit Test Execution Command (`npm test`)](#hakbang-1-patakbuhin-ang-frontend-unit-tests)
- **5.2** [Backend Integration Test Execution Command (`npm run test:backend`)](#hakbang-2-patakbuhin-ang-backend-integration--concurrency-tests)
- **5.3** [Full Suite Unified Command (`npm run test:all`)](#hakbang-3-kung-nais-patakbuhin-ang-lahat-sa-isang-pindutan)

### CHAPTER 6.0 — QA TEAM ORAL DEFENSE SCRIPTS & PANELIST Q&A
- **6.1** [Angel Hernandez's Presentation Repertoire (Frontend & Logic QA)](#-magsasalita-angel-hernandez-qa-lead--frontend--domain-logic)
- **6.2** [Honey Loi Radoc's Presentation Repertoire (Security & Concurrency QA)](#-magsasalita-honey-loi-radoc-security--reliability-qa)
- **6.3** [Top Technical Panelist Inquiries & Authoritative Answers](#top-panel-questions-para-kina-angel-at-honey)

---

## CHAPTER 1.0: Executive Summary & QA Philosophy

Sa pangunguna nina **Angel Hernandez** at **Honey Loi Radoc**, ang kalidad ng **BAG’Oliya** ay hindi lamang sumailalim sa simpleng manual testing. Nagpatupad kami ng isang **Automated Continuous Verification Architecture** gamit ang native Node.js test runner at PHP test fixtures.

### Bakit Hindi Sapat ang Manual Testing?
Sa mga komplikadong multi-role marketplaces na may magkahiwalay na Customer, Seller, at Admin workflows, madalas magkaroon ng tinatawag na **Regression Bugs**—kung saan ang pag-aayos ng isang feature (halimbawa, pagbabago sa hitsura ng status pills) ay aksidenteng sumisira sa checkout computation o inventory stock. Sa pamamagitan ng aming **133 automated tests**, bawat linya ng code ay validated bago pumasok sa main repository.

---

## CHAPTER 2.0: Testing Architecture & Database Isolation (`bagoliya_test_db`)

Upang matiyak na hindi masisira ang totoong datos sa development database (`bagoliya_db`), gumawa kami ng **Strict Database Isolation Policy**:

```mermaid
flowchart LR
    DevEnv["Development Environment\n(bagoliya_db / Port 80)"] -.->|PROTECTED: Never Touched by Tests| DevData[("Real Products & Users")]
    
    subgraph TestRunner ["Automated Test Architecture"]
        Script["scripts/test-backend.mjs"]
        PHPEnv["PHP Built-in Server\n(Port 4173 / APP_ENV=testing)"]
        TestDB[("bagoliya_test_db\n(Dedicated Sandbox DB)")]
        
        Script -->|Spawns Server| PHPEnv
        PHPEnv -->|Runs Fixtures & Migrations| TestDB
    end
```

### Mga Panuntunan sa Test Sandbox:
1. **Isolated Database:** Lahat ng mutation tests ay tumatakbo laban sa `bagoliya_test_db`. Kahit magbura o magdagdag ng records ang automated test, ligtas ang development database.
2. **Ephemeral Session Storage:** Gumagamit ang test suite ng hiwalay na cookie namespace (`bagoliya_test_session`) at folder (`storage/sessions-testing/`) upang hindi ma-logout ang active user sa browser habang tumatakbo ang tests.
3. **Transaction Rollbacks:** Bawat repository fixture test ay nagpapatakbo ng `$db->rollBack()` sa dulo upang manatiling malinis ang test environment.

---

## CHAPTER 3.0: Module 1 — Frontend & Logic Unit Testing (58 Tests — Angel Hernandez)

Pinangasiwaan ni **Angel Hernandez** ang **58 Frontend Unit Tests** (`npm test`). Nakatuon ito sa pagsusuri ng computation, validation rules, at client-side security:

### 3.1. Shopping Bag Mathematics & Subtotal Precision
* Sinusuri kung tama ang computation ng subtotal kapag bumili ng magkakaibang uri ng bayong (hal. 2 Abaca Totes @ ₱1,500 + 1 Crossbody @ ₱1,250 = eksaktong ₱4,250).
* Tinitiyak na walang floating-point rounding bugs sa sentimo (`DECIMAL(12,2)` precision).
* Sinusuri ang automatic capping: kapag 3 na lang ang stock sa tindahan, hindi papayagan ng shopping bag na mag-order ng 4 pataas.

### 3.2. Philippine Mobile Number Formatter & Address Validation
* Sinusuri ang strict regular expression sa cellphone number:
  - Tumatanggap lamang ng `+63 9XX XXX XXXX` o `09XX XXX XXXX`.
  - Agad nagtatapon ng validation error kapag kulang ang numero o gumamit ng invalid Philippine mobile prefix.
* Sinusuri ang Cascading Address Dropdown logic upang masigurong tumutugma ang 4-digit postal code sa napiling lungsod.

### 3.3. Email Typo Suggestion Algorithm
* Sinusuri kung nagpa-prompt ang system kapag nagkamali ang user sa registration (halimbawa: nag-type ng `@gmai.com`, `@yaho.com`, o `@hotmial.com`), at nagmumungkahi ng tamang email domain upang maiwasan ang unverified accounts.

### 3.4. Session Expiry & CSRF Auto-Recovery
* Sinusuri ang kilos ng client kapag naiwang nakabukas ang form: awtomatikong humihingi ng sariwang CSRF token at nagre-retry nang minsan bago magpakita ng error dialog sa mamimili.

---

## CHAPTER 4.0: Module 2 — Backend Integration & Security Testing (75 Tests — Honey Loi Radoc)

Pinangasiwaan ni **Honey Loi Radoc** ang **75 Backend Integration Tests** (`npm run test:backend`). Nakatuon ito sa pagsusuri ng API endpoints, database locks, at security vulnerabilities:

### 4.1. Account Ownership & Role Privilege Escalation Testing
* **Customer Isolation:** Tinitiyak na ang Customer ay makakakita lamang ng sarili nilang orders at hindi makakapasok sa admin workspace (`admin.php`) o makakapagbago ng presyo ng produkto.
* **Seller Isolation:** Sinusuri na ang isang artisan (halimbawa, si Lina) ay makaka-pack lamang ng bayong na binili sa kanyang tindahan; bawal niyang pakialaman o baguhin ang order item ng ibang artisan.
* **Admin Governance:** Tinitiyak na ang Administrator lamang ang may karapatang mag-archive ng accounts, mag-approve ng artisan applications, at mag-moderate ng catalog.

---

### 4.2. Concurrency Race Condition & Overselling Stress Test (4/4 Passed)
Ito ang pinakamalaking teknikal na tagumpay na ipinagmamalaki sa panel. Nagpadala kami ng mga sabay-sabay na parallel HTTP requests upang subukan ang katatagan ng database:

1. **Overselling Prevention Test:**
   - Senaryo: May **4 na units na lamang ng bayong** na natitira sa imbentaryo.
   - Pagsusuri: **3 magkakaibang mamimili** ang sabay-sabay na nagpadala ng checkout request para sa tig-2 units (kabuuan: 6 units ang hinihingi).
   - **Kinalabasan (Passed):** Tanging ang unang transaksyon lamang ang nagtagumpay (nabawas ang 2 units, naging 2 na lang). Ang pangalawang transaksyon ay nakabili rin (naging 0 stock). Ang ikatlong mamimili ay agad na nakatanggap ng **`HTTP 409 Conflict`**. Walang negative stock na naganap!
2. **Double-Click / Idempotency Test:**
   - Senaryo: Isang naiinip na customer ang nag-click ng "Confirm Order" nang **5 beses nang sabay-sabay** sa loob ng iisang segundo.
   - **Kinalabasan (Passed):** Isang order lamang ang nalikha at isang beses lamang nabawasan ang stock at wallet. Ang natitirang 4 na duplicate requests ay ligtas na hinarang.

---

### 4.3. Anti-CSRF & SQL Injection Penetration Verification
* **SQL Injection Immunity Test:**
  - Nagpadala kami ng mga mapanirang SQL injection payloads (tulad ng `' OR 1=1 --`, `'; DROP TABLE users; --`, at `admin'--`) sa registration, login, at search query parameters.
  - **Kinalabasan (Passed):** Dahil sa `PDO::ATTR_EMULATE_PREPARES => false`, itinuring ito ng MySQL query compiler bilang literal text strings. Zero table alterations at zero unauthorized access.
* **Cross-Site Request Forgery (CSRF) Test:**
  - Sinubukang magpadala ng POST requests na walang `X-CSRF-Token` o may pekeng token.
  - **Kinalabasan (Passed):** Agad na ibinagsak ng `api/index.php` ang request na may **`HTTP 403 Forbidden`**.

---

### 4.4. Token-Bucket Rate Limiter & Brute-Force Defense
* Sinubukan naming magpadala ng 15 sunod-sunod na maling password attempts mula sa iisang IP address sa loob ng 10 segundo.
* **Kinalabasan (Passed):** Sa ika-6 na attempt, awtomatikong nagtapon ang server ng **`HTTP 429 Too Many Requests`** na may kasamang `Retry-After: 60` seconds header, na ganap na humarang sa automated dictionary attack.

---

## CHAPTER 5.0: Terminal Execution Guide for Defense (Step-by-Step Commands)

Ito ang eksaktong ita-type sa terminal habang nagde-demo sa harap ng panel:

### Hakbang 1: Patakbuhin ang Frontend Unit Tests
```bash
npm test
```
* **Ano ang makikita ng panel:** 58 berdeng checkmarks (`✔ pass 58, fail 0`) sa loob ng humigit-kumulang 5 hanggang 7 segundo.

### Hakbang 2: Patakbuhin ang Backend Integration & Concurrency Tests
```bash
npm run test:backend
```
* **Ano ang makikita ng panel:** 75 passing integration tests sa 8 suites (`✔ Backend Concurrency & Inventory Race Stress Test: 4 passed`).

### Hakbang 3: Kung nais patakbuhin ang Lahat sa Isang Pindutan
```bash
npm run test:all
```
* **Kabuuang Resulta:** **133 / 133 Tests Passed (100% Green)**.

---

## CHAPTER 6.0: QA Team Speaking Scripts & Winning Defense Q&A (Angel & Honey)

### 🎤 Magsasalita: ANGEL HERNANDEZ (QA Lead — Frontend & Domain Logic)
> *"Magandang araw po sa ating mga panelists at kay Sir. Ako po si **Angel Hernandez**, kasama si Honey Loi Radoc para sa Quality Assurance at Technical Documentation.*  
>  
> *Ang aming misyon sa BAG’Oliya ay tiyaking ang aming application ay hindi lamang maganda sa panlabas, kundi maaasahan, tumpak sa kalkulasyon, at ligtas sa bawat transaksyon.*  
>  
> *Pinangunahan ko po ang aming **58 Frontend Unit Tests**. Sinubok po namin dito ang core shopping engine: ang kawastuhan ng subtotal at shipping computations, ang Philippine mobile phone validator, ang auto-fill ng postal codes, at ang instant email typo suggestion algorithm. Bawat feature po ay automated na sinusuri bago i-deploy sa aming repository."*

---

### 🎤 Magsasalita: HONEY LOI RADOC (Security & Reliability QA)
> *"Magandang araw po. Ako naman po si **Honey Loi Radoc** para sa Security and Backend Reliability.*  
>  
> *Pinangasiwaan ko po ang aming **75 Backend Integration Tests**. Sinubok po namin ang bawat endpoint sa aming `api/index.php` laban sa mga kilalang web security vulnerabilities tulad ng SQL Injection, Cross-Site Request Forgery, at Brute-Force login attacks.*  
>  
> *Higit sa lahat, espesyal naming sinubok ang **Concurrency Race Stress Test**. Gamit ang parallel asynchronous requests, nagpadala po kami ng sabay-sabay na pag-checkout mula sa magkakaibang mamimili sa limitadong imbentaryo. Pinatunayan po ng aming test na dahil sa aming `SELECT ... FOR UPDATE` row locking, mathematically impossible ang magkaroon ng negative stock o double-spending sa BAG’Oliya."*

---

### 🔥 Top Panel Questions para kina Angel at Honey:

#### Tanong 1 (Para kay Angel): *"Paano ninyo pinapatakbo ang unit tests kung walang Jest o Mocha na naka-install?"*
**Sagot ni Angel:**
> *"Sir, ginamit po namin ang pinakabagong **Native Node.js Test Runner** (`node --test`) na built-in sa modernong Node.js. Dahil dito, hindi na namin kailangan ng mabibigat na third-party libraries tulad ng Jest na nagdadala ng daan-daang sub-dependencies. Mas mabilis po itong mag-execute at diretso nitong nasusuri ang aming vanilla ES modules nang walang kumplikadong build configuration."*

#### Tanong 2 (Para kay Honey): *"Paano ninyo napatunayan na ligtas ang inyong system sa SQL Injection?"*
**Sagot ni Honey:**
> *"Sir, sa aming backend integration suite sa `tests/backend/security.test.mjs`, nagpadala po kami ng mga kilalang injection strings tulad ng `' OR 1=1 --` at `UNION SELECT` sa lahat ng search at profile fields. Pinatunayan po ng aming test assertions na dahil naka-disable ang `PDO::ATTR_EMULATE_PREPARES` sa `includes/bootstrap.php`, pinoproseso ng MySQL ang bawat input bilang literal text value. Walang query syntax modification na naganap at nanatiling 100% buo ang database."*

#### Tanong 3 (Para kay Honey): *"Ano ang nangyayari sa test database kapag nagpatakbo kayo ng `npm run test:backend`?"*
**Sagot ni Honey:**
> *"Sir, mayroon po kaming strict isolation. Lahat ng tests ay tumatakbo sa `bagoliya_test_db` at hindi sa live development database. Sa bawat run, nagpapatakbo ang aming runner ng non-destructive setup at bawat test transaction ay nagko-commit o nagro-rollback nang ligtas, kaya't hindi nadadamay ang mga totoong produkto at orders sa aming demo."*

