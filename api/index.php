<?php
declare(strict_types=1);

/**
 * ============================================================================
 * BAG'OLIYA — CENTRAL REST API DISPATCHER & CONTROLLER (api/index.php)
 * ============================================================================
 * Ito ang nag-iisang sentral na pinto (Single Entry Point) ng lahat ng API calls.
 * Dito dumadaan ang lahat ng data mutations mula sa browser papuntang MySQL:
 * 1. HTTP METHOD & ROUTING: Tumatanggap ng GET (?action=state) at POST actions.
 * 2. SECURITY HANDSHAKE: Anti-CSRF verification gamit ang constant-time hash_equals().
 * 3. TRANSACTION LIFECYCLE: beginTransaction() -> app_lock_revision() -> commit().
 * 4. ERROR SAFETY: Kapag may anumang failure, automatic rollBack() para walang corrupt data.
 * ============================================================================
 */

$apiTimings = getenv('APP_ENV') === 'testing' ? [] : null;
$apiTimingCheckpoint = $apiTimings === null ? 0.0 : hrtime(true) / 1000000;
require_once __DIR__.'/../includes/bootstrap.php';
require_once __DIR__.'/../includes/repository.php';
require_once __DIR__.'/../includes/media.php';
require_once __DIR__.'/../includes/management.php';
require_once __DIR__.'/../includes/orders.php';
require_once __DIR__.'/../includes/reviews.php';
require_once __DIR__.'/../includes/recovery.php';
require_once __DIR__.'/../includes/notifications.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

/**
 * API Response Packager
 * Binabalot ang projected state, notification badges, at shopping cart para sa browser.
 */
function app_reply(array $state, ?array $actor, ?string $csrf = null): array {
    $projected = app_project($state,$actor);
    $projected['notifications'] = app_notifications(app_db(),$actor);
    $projected['recoveryRequests'] = app_recovery_requests(app_db(),$actor);
    return ['state'=>$projected,'lists'=>$actor ? app_load_lists(app_db(),$actor['id']) : ['cart'=>[],'savedIds'=>[]],'csrf'=>$csrf ?? $_SESSION['csrf']];
}
// Only the isolated test environment exposes fixed phase names and milliseconds.
// No action names, account data, payloads, cookies, or tokens enter this header.
function app_api_timing_mark(?array &$timings, float &$checkpoint, string $phase): void {
    if ($timings === null) return;
    $now = hrtime(true) / 1000000;
    $timings[$phase] = ($timings[$phase] ?? 0.0) + max(0.0, $now - $checkpoint);
    $checkpoint = $now;
}
function app_api_timing_header(?array $timings): void {
    if ($timings === null) return;
    $timings['total'] = array_sum($timings);
    $metrics = [];
    foreach ($timings as $phase => $duration) $metrics[] = $phase.';dur='.number_format($duration, 3, '.', '');
    header('Server-Timing: '.implode(', ', $metrics));
}
function app_api_save_state(PDO $db, array $state, ?array &$timings, float &$checkpoint): void {
    app_api_timing_mark($timings, $checkpoint, 'command');
    $storedHashes = $db->query('SELECT id, password_hash FROM users')->fetchAll(PDO::FETCH_KEY_PAIR);
    foreach ($state['users'] as $user) {
        if (isset($storedHashes[$user['id']], $user['passwordHash']) && !hash_equals($storedHashes[$user['id']], $user['passwordHash'])) {
            $invalidate = $db->prepare("UPDATE password_recovery_requests SET status='Superseded', token_hash=NULL WHERE user_id=? AND status IN ('Pending','Issued')");
            $invalidate->execute([$user['id']]);
        }
    }
    app_save_state($db, $state);
    app_api_timing_mark($timings, $checkpoint, 'save');
}
app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'bootstrap');
try {
    app_session();
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'session');
    $action = $_GET['action'] ?? 'state';
    $method = $_SERVER['REQUEST_METHOD'];
    if($method==='GET' && $action==='health') {
        session_write_close();
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'sessionclose');
        $db = app_db();
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'dbconnect');
        $db->query('SELECT 1');
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'health');
        $json = json_encode(['ready'=>true,'testing'=>getenv('APP_ENV')==='testing']);
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'encode');
        app_api_timing_header($apiTimings);
        echo $json; exit;
    }
    if ($method === 'GET' && $action === 'state') {
        $csrf = $_SESSION['csrf'];
        session_write_close();
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'sessionclose');
        $db = app_db();
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'dbconnect');
        $state = app_load_state($db);
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'load');
        $reply = app_reply($state,app_actor($state),$csrf);
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'reply');
        $json = json_encode($reply, JSON_THROW_ON_ERROR);
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'encode');
        app_api_timing_header($apiTimings);
        echo $json; exit;
    }
    // --- Step 1: Security Handshake & Anti-CSRF Verification ---
    if ($method !== 'POST') { header('Allow: GET, POST'); app_fail('Method not allowed.',405); }
    if (!is_string($action) || !in_array($action, ['login','register','logout','lists','password','commit','review','review-moderate','recovery-request','recovery-issue','recovery-reset','notifications-read'], true)) app_fail('Unknown action.',404);
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') app_fail('Cross-site updates are not allowed.',403);
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) app_fail('Your session changed. Refresh the page and try again.',403);
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 24000000) app_fail('The submitted files are too large.',413);
    $body = app_json_body(file_get_contents('php://input', false, null, 0, 24000001), (string)($_SERVER['CONTENT_TYPE'] ?? ''));
    if ($action === 'login') {
        $rateEmail = strtolower(trim(app_request_text($body['email'] ?? '', 'Email address')));
        $loginPassword = app_request_text($body['password'] ?? '', 'Password');
        $rateClient = app_client_ip($_SERVER, app_config()['trusted_proxy_ips']);
        $rateTicket = app_login_rate($rateClient, $rateEmail);
        if (strlen($loginPassword) < 8 || strlen($loginPassword) > 72 || strlen($rateEmail) > 254 || str_contains($loginPassword, "\0")) app_fail('Email or password is incorrect.',401);
    } elseif ($action === 'register') {
        // Registration shares the sign-in budget and is never released, so one client cannot mass-create accounts.
        app_login_rate(app_client_ip($_SERVER, app_config()['trusted_proxy_ips']), strtolower(trim(app_request_text($body['email'] ?? '', 'Email address'))));
    }
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'validate');
    // --- Step 2: Atomic Transaction Lifecycle & Concurrency Lock ---
    $db = app_db();
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'dbconnect');
    $db->beginTransaction();
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'transaction');
    $revision = app_lock_revision($db);
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'revisionlock');
    $state = app_load_state($db); $actor = app_actor($state);
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'load');
    if ($action === 'login') {
        $email = $rateEmail;
        $user = null; foreach ($state['users'] as $candidate) if (strtolower($candidate['email']) === $email) $user = $candidate;
        $validPassword = app_login_password_valid($loginPassword, $user['passwordHash'] ?? null);
        if (!$user || !$validPassword) app_fail('Email or password is incorrect.',401);
        if ($user['status'] !== 'Active') app_fail('This account is disabled. Please contact the administrator.',403);
        app_login_rate($rateClient, $rateEmail, true, $rateTicket);
        $newLoginId = $user['id'];
        $actor = $user; app_log($state,$actor,'LOGIN','Signed in.'); app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint);
    } elseif ($action === 'register') {
        $name = trim(app_request_text($body['name'] ?? '', 'Full name')); $email = strtolower(trim(app_request_text($body['email'] ?? '', 'Email address')));
        if (mb_strlen($name) < 2 || mb_strlen($name) > 100) app_fail('Enter a full name in 2–100 characters.');
        if (!filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($email)>254) app_fail('Enter a valid email address.');
        foreach ($state['users'] as $user) if (strtolower($user['email']) === $email) app_fail('This email address is already in use.');
        $id = 1; foreach ($state['users'] as $user) $id = max($id,(int)$user['id']+1);
        $actor = ['id'=>$id,'name'=>$name,'email'=>$email,'phone'=>'','address'=>'','city'=>'','province'=>'','postalCode'=>'','role'=>'Customer','status'=>'Active','passwordHash'=>app_password(app_request_text($body['password'] ?? '', 'Password'))];
        $state['users'][] = $actor;
        $newLoginId = $id;
        app_log($state,$actor,'CUSTOMER_REGISTERED','Created a Customer account.'); app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint);
    } elseif ($action === 'logout') {
        if ($actor) { app_log($state,$actor,'LOGOUT','Signed out.'); app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint); }
        app_reset_session(); $actor=null;
    } elseif ($action === 'lists') {
        $actor=app_require_actor($state);
        if (!isset($body['cart'], $body['savedIds']) || !app_array_is_list($body['cart']) || !app_array_is_list($body['savedIds'])) app_fail('Send your bag and wishlist as complete lists.');
        if (count($body['cart'])>100) app_fail('Your bag can contain up to 100 different products.');
        if (count($body['savedIds'])>200) app_fail('Your wishlist can contain up to 200 products.');
        $cart=[]; $ids=[];
        foreach ($body['cart'] as $line) {
            if (!is_array($line)) app_fail('Choose a valid bag item.');
            $id=app_product_id($line['id'] ?? null); $quantity=$line['quantity'] ?? 0;
            if (!is_int($quantity) || $quantity<1) app_fail('Choose a whole quantity of at least one.');
            if (isset($ids[$id])) app_fail('A product appears more than once in your bag.'); $ids[$id]=true;
            $product=null; foreach($state['products'] as $candidate) if(app_id($candidate['id'],$id)) $product=$candidate;
            if (!$product || !($product['active'] ?? true) || !empty($product['hidden']) || !empty($product['removed']) || $quantity>$product['stock']) app_fail('A product is unavailable or its stock changed. Refresh your bag.');
            $creator=null; foreach($state['creators'] as $candidate) if(app_id($candidate['sellerId'],$product['sellerId'])) $creator=$candidate;
            if (!$creator || empty($creator['active']) || !empty($creator['hidden'])) app_fail('This shop is currently unavailable.');
            if (app_id($creator['userId'] ?? '',$actor['id'])) app_fail('You cannot buy your own products.');
            $cart[]=['id'=>$id,'quantity'=>$quantity];
        }
        $saved=array_values(array_unique(array_map('app_product_id',$body['savedIds'])));
        $known=array_column($state['products'],'id'); $saved=array_values(array_intersect($saved,$known));
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'command');
        app_save_lists($db,$actor['id'],$cart,$saved);
        app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'save');
    } elseif (in_array($action, ['recovery-request','recovery-issue','recovery-reset'], true)) {
        if ($action === 'recovery-request') $apiExtra = app_recovery_request($db,$state,$body);
        elseif ($action === 'recovery-issue') $apiExtra = app_recovery_issue($db,$state,app_require_actor($state),$body);
        else { $apiExtra = app_recovery_reset($db,$state,$body); $resetRecoverySession = true; }
        app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint);
    } elseif ($action === 'notifications-read') {
        app_notifications_read($db,app_require_actor($state),$body);
        app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint);
    } elseif ($action === 'review-moderate') {
        app_review_moderate($db,$state,app_require_actor($state),$body);
        app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint);
    } elseif ($action === 'review') {
        $actor=app_require_actor($state);
        app_review_save($db, $state, $actor, $body);
        app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint);
    } elseif ($action === 'password') {
        $actor=app_require_actor($state);
        if(!password_verify(app_request_text($body['currentPassword']??'', 'Current password'),$actor['passwordHash'])) app_fail('Your current password is incorrect.');
        $actor['passwordHash']=app_password(app_request_text($body['password']??'', 'Password'));
        $actor['passwordResetAt']=app_now();
        $updatedSessionHash=$actor['passwordHash'];
        foreach($state['users'] as &$user) if(app_id($user['id'],$actor['id'])) $user=$actor; unset($user);
        app_log($state,$actor,'PASSWORD_CHANGED','Changed account password.'); app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint); session_regenerate_id(true);
    } elseif ($action === 'commit') {
        $actor=app_require_actor($state);
        if (!is_int($body['revision']??null) || $body['revision'] !== $revision) app_fail('Records changed since you opened this page. Refresh to see the latest records, then try again.',409);
        $submitted=$body['state']??null; if(!is_array($submitted)) app_fail('Invalid update.');
        $command=strtoupper(app_request_text($body['command']??'', 'Action'));
        $count=count($state['logs']);
        if(in_array($command,['PROFILE_UPDATED','DELIVERY_DETAILS_UPDATED'],true)) {
            $keys=$command==='PROFILE_UPDATED'?['name','email','phone']:['address','city','province','postalCode']; $updates=[];
            if (!is_array($submitted['profile']??null)) app_fail('Enter a valid profile.');
            foreach($keys as $key) $updates[$key]=trim(app_request_text($submitted['profile'][$key]??'', ucfirst($key)));
            if ($command==='PROFILE_UPDATED') {
                $updates['email']=strtolower($updates['email']);
                if (mb_strlen($updates['phone'])>30) app_fail('Phone number must contain no more than 30 characters.');
                if(mb_strlen($updates['name'])<2||mb_strlen($updates['name'])>100||strlen($updates['email'])>254||!filter_var($updates['email'],FILTER_VALIDATE_EMAIL)||!preg_match('/^(?:0|\+?63)9\d{9}$/',preg_replace('/[\s()-]/','',$updates['phone']))) app_fail('Enter a valid name, email, and Philippine mobile number.');
                foreach($state['users'] as $user) if(!app_id($user['id'],$actor['id'])&&strtolower($user['email'])===strtolower($updates['email'])) app_fail('This email address is already in use.');
            } elseif(mb_strlen($updates['address'])<10||mb_strlen($updates['city'])<2||mb_strlen($updates['province'])<2||!preg_match('/^\d{4}$/',$updates['postalCode'])) app_fail('Enter a complete Philippine delivery address and four-digit postal code.');
            foreach($updates as $value) if(mb_strlen($value)>500) app_fail('A profile field is too long.');
            foreach($state['users'] as &$user) if(app_id($user['id'],$actor['id'])) $user=array_merge($user,$updates); unset($user);
        } elseif (str_starts_with($command,'ORDER_') || $command==='ISSUE_REPLIED') {
            if($command==='ORDER_CREATED') {
                if (!app_array_is_list($submitted['orders']??null)) app_fail('Send a valid order list.');
                $existing=array_column($state['orders'],'id');
                $visibleOrders = app_project($state, $actor)['orders'] ?? [];
                $visibleIds = array_column($visibleOrders, 'id');
                if (count($submitted['orders']) === count($visibleOrders) + 1 && is_array($submitted['orders'][0] ?? null)) {
                    $candId = (string)($submitted['orders'][0]['id'] ?? '');
                    if (in_array($candId, $existing, true) && !in_array($candId, $visibleIds, true)) {
                        $maxSeq = 1000;
                        foreach ($existing as $eid) {
                            if (preg_match('/^BO-\d{4}-(\d{4,6})$/', (string)$eid, $m)) $maxSeq = max($maxSeq, (int)$m[1]);
                        }
                        $newOrderId = 'BO-' . date('Y') . '-' . ($maxSeq + 1);
                        $submitted['orders'][0]['id'] = $newOrderId;
                        if (isset($submitted['orders'][0]['items']) && is_array($submitted['orders'][0]['items'])) {
                            foreach ($submitted['orders'][0]['items'] as $idx => &$lineItem) {
                                if (is_array($lineItem)) $lineItem['id'] = $newOrderId . '-ITEM-' . ($idx + 1);
                            }
                            unset($lineItem);
                        }
                    }
                }
                $new=[];
                foreach($submitted['orders'] as $order) {
                    if (!is_array($order)) app_fail('Send a valid order.');
                    if (!in_array($order['id']??'', $existing,true)) $new[]=$order;
                }
                if(count($new)!==1) app_fail('Submit exactly one order.');
                if (!app_array_is_list($new[0]['items']??null)) app_fail('Send valid order items.');
                $lists=app_load_lists($db,$actor['id']); $requested=[];
                foreach($new[0]['items'] as $line) {
                    if (!is_array($line)) app_fail('Send a valid order item.');
                    $id=app_product_id($line['productId']??null); $quantity=$line['quantity']??null;
                    if ((!is_int($quantity) && !is_string($quantity)) || !preg_match('/^[1-9]\d*$/D',(string)$quantity) || strlen((string)$quantity)>9) app_fail('Order quantities must be positive whole numbers.');
                    if (isset($requested[(string)$id])) app_fail('A product appears more than once in your order.');
                    $requested[(string)$id]=(int)$quantity;
                }
                ksort($requested);
                $cart=[]; foreach($lists['cart'] as $line) $cart[(string)$line['id']]=(int)$line['quantity']; ksort($cart);
                if(!$cart || $cart!==$requested) app_fail('Your bag changed. Refresh checkout before placing your order.',409);
            }
            $beforeOrderState=$state;
            $state=app_order_command($state,$submitted,$actor,$command);
            app_notification_order_changes($db,$beforeOrderState,$state,$actor);
            if($command==='ORDER_CREATED') { $lists=app_load_lists($db,$actor['id']); app_save_lists($db,$actor['id'],[],$lists['savedIds']); }
        } else $state=app_management_command($state,$submitted,$actor,$command);
        if(count($state['logs'])===$count) app_log($state,$actor,$command,'Saved '.strtolower(str_replace('_',' ',$command)).'.');
        app_api_save_state($db,$state,$apiTimings,$apiTimingCheckpoint);
    } else app_fail('Unknown action.',404);
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'command');
    if ($actor && empty($resetRecoverySession)) {
        foreach ($state['users'] as $updatedUser) if (app_id($updatedUser['id'],$actor['id']) && !hash_equals($actor['passwordHash'], $updatedUser['passwordHash'])) $updatedSessionHash=$updatedUser['passwordHash'];
    }
    // --- Step 4: Atomic Database Commit & Session Finalization ---
    // Kapag nakarating dito nang walang exception, matagumpay ang lahat ng validations.
    // Ise-save na nang permanente sa MySQL disk ang mga binagong rows.
    $db->commit();
    if (isset($updatedSessionHash)) $_SESSION['auth_fingerprint']=hash('sha256', $updatedSessionHash);
    if (!empty($resetRecoverySession)) app_reset_session();
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'commit');
    if(isset($newLoginId)) {
        app_reset_session((int)$newLoginId, $actor['passwordHash'] ?? null);
    }
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'sessionupdate');
    // I-reload ang updated snapshot mula sa database para ibalik sa client
    $state=app_load_state($db); $actor=app_actor($state);
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'reload');
    $reply = app_reply($state,$actor);
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'reply');
    $json = json_encode($reply + ($apiExtra ?? []),JSON_THROW_ON_ERROR);
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'encode');
    app_api_timing_header($apiTimings);
    echo $json;
} catch (Throwable $error) {
    // --- Step 5: Automatic Rollback & Structured Error Response ---
    // Kapag nagkaroon ng AppError, validation error, o database exception:
    // 1. Automatic rollBack() upang kanselahin ang anumang pending changes sa database.
    // 2. Ibalik ang nararapat na HTTP Status code (400, 401, 403, 404, 409, 422, o 500).
    // 3. I-log ang critical 500 errors sa server log nang hindi inilalantad ang raw trace sa user.
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'failed');
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'rollback');
    $status=$error instanceof AppError ? $error->status : ($error instanceof JsonException ? 400 : 500);
    http_response_code($status);
    if($status===500) error_log((string)$error);
    $json = json_encode(['error'=>$status===500 ? 'We could not save or load your details right now. Please try again shortly.' : $error->getMessage()]);
    app_api_timing_mark($apiTimings, $apiTimingCheckpoint, 'encode');
    app_api_timing_header($apiTimings);
    echo $json;
}
