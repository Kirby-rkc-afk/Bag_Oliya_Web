<?php
declare(strict_types=1);

/**
 * ============================================================================
 * BAG'OLIYA — SYSTEM CORE BOOTSTRAPPER (includes/bootstrap.php)
 * ============================================================================
 * Ito ang pinakapuso ng buong application. Bawat web page at API request ay
 * dito nagsisimula. Dito itinatakda ang:
 * 1. HTTP Security Headers (CSP, Anti-Clickjacking, XSS defense)
 * 2. Environment loader (.env file reader nang walang external vendor package)
 * 3. PDO Database Connection Singleton (MySQL native prepared statements)
 * 4. Secure Session Management (HttpOnly cookies, Idle timeout, Anti-Hijacking)
 * 5. Role-based Data Projection (Pruning sensitive data bago ipadala sa client)
 * ============================================================================
 */

// Itago ang raw PHP errors sa end-users para maiwasan ang information disclosure
ini_set('display_errors', '0');
ini_set('log_errors', '1');
@header_remove('X-Powered-By'); // Alisin ang server signature header

// Mag-inject ng strict security headers sa bawat response
if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff'); // Pigilan ang MIME-sniffing exploits
    header('X-Frame-Options: SAMEORIGIN');     // Pigilan ang Clickjacking sa pamamagitan ng iframes
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'");
}

/**
 * Custom Application Error Exception
 * Naglalaman ng HTTP status code (hal. 400 Bad Request, 401 Unauthorized,
 * 403 Forbidden, 404 Not Found, 409 Conflict, 422 Unprocessable Entity).
 */
final class AppError extends RuntimeException {
    public int $status;
    public function __construct(string $message, int $status = 422) { parent::__construct($message); $this->status = $status; }
}

/**
 * Helper function para magtapon ng AppError na may specific HTTP status code.
 * Sasaluhin ito ng try-catch block sa api/index.php para ligtas na mai-rollback ang database.
 */
function app_fail(string $message, int $status = 422) { throw new AppError($message, $status); }

/** Safe type-coerced identity comparison helper */
function app_id(mixed $left, mixed $right): bool { return (string)$left === (string)$right; }

/** Standardized Asia/Manila ISO timestamp formatter */
function app_now(): string { return (new DateTimeImmutable('now', new DateTimeZone('Asia/Shanghai')))->format(DATE_ATOM); }

require_once __DIR__.'/security.php';

/**
 * Custom Environment Loader (.env reader)
 * Binabasa ang private .env file line-by-line nang walang Composer dependency.
 * Nilalagay ang sensitive values sa putenv(), $_ENV, at $_SERVER para ligtas sa Git repository.
 */
function app_load_env(?string $path = null): void {
    $path ??= dirname(__DIR__).'/.env';
    if (!is_file($path) || !is_readable($path)) return;
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) return;
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) continue;
        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        $value = trim($value);
        if ($key === '') continue;
        // Tanggalin ang enclosing quotes kung meron
        if (strlen($value) >= 2 && (($value[0] === '"' && $value[-1] === '"') || ($value[0] === "'" && $value[-1] === "'"))) {
            $value = substr($value, 1, -1);
        }
        if (getenv($key) === false) {
            putenv("{$key}={$value}");
            $_ENV[$key] = $value;
            $_SERVER[$key] = $value;
        }
    }
}
app_load_env();

// Apache reaches PHP entries directly; the router alone cannot enforce the gate.
if (PHP_SAPI !== 'cli') app_share_guard();

/**
 * Application Configuration Loader
 * Binabasa ang configuration parameters (host, port, database name, credentials).
 * Sinisiguro na sa automated testing, ang 'bagoliya_test_db' lamang ang magagamit.
 */
function app_config(): array {
    static $config;
    if ($config) return $config;
    $local = is_file(__DIR__.'/../config/local.php') ? require __DIR__.'/../config/local.php' : [];
    $testing = getenv('APP_ENV') === 'testing';
    $config = array_merge(['db_host'=>'127.0.0.1', 'db_port'=>3306, 'db_name'=>$testing ? 'bagoliya_test_db' : 'bagoliya_db', 'db_user'=>'root', 'db_password'=>'', 'trusted_proxy_ips'=>[]], is_array($local) ? $local : []);
    foreach (['db_host','db_port','db_name','db_user','db_password'] as $key) { $value = getenv(strtoupper($key)); if ($value !== false) $config[$key] = $value; }
    $trusted = getenv('APP_TRUSTED_PROXY_IPS');
    if ($trusted !== false && !$testing) $config['trusted_proxy_ips'] = array_values(array_filter(array_map('trim', explode(',', $trusted))));
    if (!is_array($config['trusted_proxy_ips']) || array_diff($config['trusted_proxy_ips'], ['127.0.0.1', '::1'])) app_fail('Trusted proxies must be explicitly configured loopback addresses.', 500);
    if ($testing && $config['db_name'] !== 'bagoliya_test_db') app_fail('Testing must use bagoliya_test_db.', 500);
    if (!preg_match('/^[a-zA-Z0-9_]+$/', (string)$config['db_name'])) app_fail('Invalid database configuration.', 500);
    return $config;
}

/**
 * Database Connection Provider (Singleton Pattern)
 * Connects PHP to MySQL via PDO with strict security parameters:
 * 1. ATTR_EMULATE_PREPARES => false: Forces native server-side prepared statements (immunizing against SQL injection).
 * 2. ATTR_ERRMODE => ERRMODE_EXCEPTION: Automatically throws PDOException on query errors for atomic transaction rollbacks.
 * 3. ATTR_DEFAULT_FETCH_MODE => FETCH_ASSOC: Returns clean associative arrays for memory efficiency.
 * 4. charset=utf8mb4: Full Unicode and Philippine dialect character compatibility.
 */
function app_db(): PDO {
    static $db;
    if ($db) return $db;
    $c = app_config();
    $db = new PDO('mysql:host='.$c['db_host'].';port='.$c['db_port'].';dbname='.$c['db_name'].';charset=utf8mb4', $c['db_user'], $c['db_password'], [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES=>false]);
    return $db;
}
/**
 * Session Lifecycle & Hardening Provider
 * Nagpapatakbo ng secure PHP session na may mga sumusunod na panuntunan:
 * - Hiwalay na session storage directory para sa dev, test, at sharing.
 * - HttpOnly = true: Hindi mababasa ng malicious JavaScript (XSS defense).
 * - SameSite = Lax: Proteksyon laban sa cross-site request forgery attacks.
 * - Secure flag: Gumagana sa HTTPS connections.
 * - Idle Timeout: Na-e-expire ang session kapag 30 minuto nang walang aktibidad.
 * - CSRF Token: Gumagawa ng cryptographically secure 32-byte token sa session.
 */
function app_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    // Cookies do not isolate ports: test servers must not reuse development IDs.
    $testing = getenv('APP_ENV') === 'testing';
    $sharing = app_sharing_enabled();
    $directory = __DIR__.'/../storage/'.($testing ? 'sessions-testing' : ($sharing ? 'sessions-sharing' : 'sessions'));
    if (!is_dir($directory)) mkdir($directory, 0700, true);
    session_save_path($directory);
    session_name($testing ? 'bagoliya_test_session' : ($sharing ? 'bagoliya_share_session' : 'bagoliya_session'));
    session_set_cookie_params(['httponly'=>true, 'secure'=>app_request_https($_SERVER, app_config()['trusted_proxy_ips']), 'samesite'=>'Lax', 'path'=>'/']);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_trans_sid', '0');
    session_start();
    $now = time();
    if (app_session_expired($_SESSION, $now)) app_reset_session();
    if (!empty($_SESSION['user_id'])) {
        $_SESSION['auth_started_at'] ??= $now;
        $_SESSION['last_seen_at'] = $now;
    }
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

/**
 * Current Authenticated Actor Resolver
 * Kinukuha ang kasalukuyang naka-login na user mula sa session.
 * Tinitiyak na ang account ay 'Active' at hindi binago ang password sa ibang session
 * gamit ang SHA-256 password hash fingerprint check.
 */
function app_actor(array $state): ?array {
    $id = $_SESSION['user_id'] ?? null;
    foreach ($state['users'] as $user) {
        if (!app_id($user['id'], $id) || ($user['status'] ?? '') !== 'Active') continue;
        $fingerprint = hash('sha256', $user['passwordHash'] ?? '');
        if (isset($_SESSION['auth_fingerprint'])) {
            if (!hash_equals($fingerprint, (string)$_SESSION['auth_fingerprint'])) return null;
        } elseif (!empty($user['passwordResetAt'])) return null;
        return $user;
    }
    return null;
}

/** Guard: Nagtatapon ng HTTP 401 Unauthorized kung walang naka-login */
function app_require_actor(array $state): array { return app_actor($state) ?? app_fail('Please sign in to continue.', 401); }

/** Activity Audit Logger: Nagtatala ng administrative at operational events sa memory/DB */
function app_log(array &$state, array $actor, string $action, string $details): void {
    array_unshift($state['logs'], ['id'=>'LOG-'.bin2hex(random_bytes(10)), 'time'=>app_now(), 'user'=>$actor['name'], 'userId'=>$actor['id'], 'action'=>$action, 'details'=>$details]);
}

/**
 * Password Hasher & Validator
 * Gumagamit ng Bcrypt algorithm (`password_hash(..., PASSWORD_DEFAULT)`).
 * Nagpapatupad ng strict bounds (8–72 bytes para sa Bcrypt compatibility),
 * character complexity (letters + digits), at nagba-block ng null-byte injections (`\0`).
 */
function app_password(string $password): string {
    if (str_contains($password, "\0")) app_fail('Passwords cannot contain a null character.');
    if (strlen($password) < 8 || strlen($password) > 72 || !preg_match('/[a-zA-Z]/', $password) || !preg_match('/[0-9]/', $password)) app_fail('Use a password with 8–72 bytes, a letter, and a number.');
    return password_hash($password, PASSWORD_DEFAULT);
}

/** Prunes actor fields to safe public profile keys */
function app_profile(array $actor): array { return array_intersect_key($actor, array_flip(['id','name','email','phone','address','city','province','postalCode'])); }

/** Finds latest creator application record for an applicant user */
function app_latest_application(array $applications, mixed $userId): ?array {
    $latest = null; $latestTime = -1; $latestPriority = -1;
    foreach ($applications as $application) {
        if ($userId === null || !app_id($application['userId'] ?? null, $userId) || !empty($application['deletedAt']) || ($application['status'] ?? '') === 'Withdrawn') continue;
        $time = strtotime((string)($application['submittedAt'] ?? $application['createdAt'] ?? '')) ?: 0;
        $priority = in_array($application['status'] ?? '', ['Pending', 'Approved'], true) ? 1 : 0;
        if ($time > $latestTime || ($time === $latestTime && $priority > $latestPriority)) {
            $latest = $application; $latestTime = $time; $latestPriority = $priority;
        }
    }
    return $latest;
}

/**
 * State Projection & Role-Based Access Control (RBAC) Engine
 * Ito ang security filter bago ipadala ang data sa browser:
 * 1. PASSWORD PRUNING: Lahat ng `passwordHash` at reset tokens ay tinatanggal.
 * 2. CUSTOMER ISOLATION: Nakikita lamang ng customer ang sarili nilang orders at reviews.
 * 3. SELLER ISOLATION: Nakikita lamang ng artisan ang mga order-items na binili sa kanilang tindahan.
 * 4. ADMIN ELEVATION: Ang administrator lamang ang may access sa global audit logs at user management.
 * 5. REVIEW MODERATION: Itinatago ang flagged reviews sa public maliban kung admin o author ang tumitingin.
 * 6. ZERO-LEAK VERIFICATION: Pinapanatili ang zero information disclosure para sa unverified shoppers.
 */
function app_project(array $state, ?array $actor): array {
    $admin = ($actor['role'] ?? '') === 'Administrator';
    $seller = null;
    foreach ($state['creators'] as $creator) if ($actor && app_id($creator['userId'] ?? '', $actor['id'])) $seller = $creator['sellerId'];
    $orders = $admin ? $state['orders'] : array_values(array_filter($state['orders'], fn($order)=>$actor && (app_id($order['customerId'], $actor['id']) || ($seller && count(array_filter($order['items'], fn($item)=>app_id($item['sellerId'], $seller)))))));
    foreach ($orders as &$order) if (!$admin && !app_id($order['customerId'], $actor['id'])) {
        $order['items'] = array_values(array_filter($order['items'], fn($item)=>app_id($item['sellerId'], $seller)));
        $order['total'] = round(array_sum(array_map(fn($item)=>$item['quantity']*$item['unitPrice'], $order['items'])),2);
        $order = array_intersect_key($order,array_flip(['id','customerId','date','createdAt','status','payment','total','customer','items']));
    }
    unset($order);
    $issues = $admin ? $state['issues'] : array_values(array_filter($state['issues'], fn($issue)=>$actor && (app_id($issue['customerId'], $actor['id']) || ($seller && app_id($issue['sellerId'], $seller)))));
    $users = $admin ? $state['users'] : ($actor ? [$actor] : []);
    foreach ($users as &$user) { unset($user['passwordHash'], $user['password'], $user['passwordResetAt']); } unset($user);
    $applications = $admin ? $state['applications'] : array_values(array_filter($state['applications'], fn($application)=>$actor && app_id($application['userId'], $actor['id'])));
    $publicCreatorKeys = array_flip(['id','sellerId','name','shopName','tagline','location','story','process','memberSince','profilePhoto','coverPhoto','active','hidden']);
    $creators = array_map(fn($creator)=>$admin || ($actor && app_id($creator['userId'] ?? '', $actor['id'])) ? $creator : array_intersect_key($creator, $publicCreatorKeys), $state['creators']);
    $historyIds = [];
    foreach ($orders as $order) foreach ($order['items'] as $item) $historyIds[(string)$item['productId']] = true;
    $products = array_values(array_filter($state['products'], function($product) use ($admin, $seller, $historyIds, $state) {
        if($admin || ($seller && app_id($product['sellerId'], $seller)) || isset($historyIds[(string)$product['id']])) return true;
        if(!($product['active'] ?? true) || !empty($product['hidden']) || !empty($product['removed'])) return false;
        foreach($state['creators'] as $creator) if(app_id($creator['sellerId'],$product['sellerId'])) return ($creator['active'] ?? true) && empty($creator['hidden']);
        return false;
    }));
    $productKeys=array_flip(['id','name','price','salePrice','stock','category','categoryId','material','color','creator','creatorId','sellerId','location','image','images','imagePosition','details','description','story','featured','badge','active','hidden','removed','createdAt']);
    $products=array_map(fn($product)=>$admin || ($seller && app_id($product['sellerId'],$seller)) ? $product : array_intersect_key($product,$productKeys),$products);
    $productIds = array_column($products, 'id');
    $reviews = []; $reviewSummaries = [];
    foreach ($state['reviews'] ?? [] as $review) {
        if (!in_array($review['productId'], $productIds, true)) continue;
        $own = $actor !== null && app_id($review['customerId'], $actor['id']);
        $hidden = !empty($review['hidden']);
        if ($hidden && !$admin && !$own) continue;
        $publicReview = array_intersect_key($review, array_flip(['id','productId','authorName','rating','comment','createdAt','updatedAt']));
        $publicReview['isOwn'] = $own;
        if ($admin || ($own && $hidden)) {
            $publicReview['hidden'] = $hidden;
            $publicReview['moderationReason'] = $review['moderationReason'] ?? '';
            if ($admin) { $publicReview['moderatedBy'] = $review['moderatedBy'] ?? null; $publicReview['moderatedAt'] = $review['moderatedAt'] ?? null; }
        }
        $publicReview['verifiedPurchase'] = true;
        $reviews[] = $publicReview;
        if ($hidden) continue;
        $key = (string)$review['productId'];
        $reviewSummaries[$key] ??= ['count'=>0, 'average'=>0, 'total'=>0];
        $reviewSummaries[$key]['count']++; $reviewSummaries[$key]['total'] += $review['rating'];
    }
    foreach ($reviewSummaries as &$summary) { $summary['average'] = round($summary['total'] / $summary['count'], 1); unset($summary['total']); } unset($summary);
    $maxOrderSeq = 1000;
    foreach ($state['orders'] ?? [] as $existingOrder) {
        if (preg_match('/^BO-\d{4}-(\d{4,6})$/', (string)($existingOrder['id'] ?? ''), $matches)) {
            $maxOrderSeq = max($maxOrderSeq, (int)$matches[1]);
        }
    }
    return ['version'=>1,'revision'=>$state['revision'],'nextOrderSeq'=>$maxOrderSeq + 1, 'products'=>$products,'creators'=>$creators,'categories'=>$state['categories'],'users'=>$users,'applications'=>$applications,'orders'=>$orders,'issues'=>$issues,'reviews'=>$reviews,'reviewSummaries'=>(object)$reviewSummaries,'reviewModerationHistory'=>$admin ? ($state['reviewModerationHistory'] ?? []) : [],'logs'=>$admin ? array_slice($state['logs'],0,300) : [],'profile'=>$actor ? app_profile($actor) : [],'session'=>$actor ? ['role'=>$actor['role'],'userId'=>$actor['id']] : null,'sellerApplication'=>app_latest_application($applications,$actor['id'] ?? null)];
}
