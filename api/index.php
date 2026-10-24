<?php
declare(strict_types=1);
require_once __DIR__.'/../includes/bootstrap.php';
require_once __DIR__.'/../includes/repository.php';
require_once __DIR__.'/../includes/media.php';
require_once __DIR__.'/../includes/management.php';
require_once __DIR__.'/../includes/orders.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function app_reply(array $state, ?array $actor, ?string $csrf = null): array {
    return ['state'=>app_project($state,$actor),'lists'=>$actor ? app_load_lists(app_db(),$actor['id']) : ['cart'=>[],'savedIds'=>[]],'csrf'=>$csrf ?? $_SESSION['csrf']];
}
try {
    app_session();
    $action = $_GET['action'] ?? 'state';
    $method = $_SERVER['REQUEST_METHOD'];
    if($method==='GET' && $action==='health') {
        session_write_close();
        app_db()->query('SELECT 1');
        echo json_encode(['ready'=>true,'testing'=>getenv('APP_ENV')==='testing']); exit;
    }
    if ($method === 'GET' && $action === 'state') {
        $csrf = $_SESSION['csrf'];
        session_write_close();
        $state = app_load_state(app_db());
        echo json_encode(app_reply($state,app_actor($state),$csrf), JSON_THROW_ON_ERROR); exit;
    }
    if ($method !== 'POST') { header('Allow: GET, POST'); app_fail('Method not allowed.',405); }
    if (!is_string($action) || !in_array($action, ['login','register','logout','lists','password','commit'], true)) app_fail('Unknown action.',404);
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') app_fail('Cross-site updates are not allowed.',403);
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) app_fail('Your session changed. Refresh the page and try again.',403);
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 24000000) app_fail('The submitted files are too large.',413);
    $body = app_json_body(file_get_contents('php://input', false, null, 0, 24000001), (string)($_SERVER['CONTENT_TYPE'] ?? ''));
    if ($action === 'login') {
        $rateEmail = strtolower(trim((string)($body['email'] ?? '')));
        $rateClient = app_client_ip($_SERVER, app_config()['trusted_proxy_ips']);
        $rateTicket = app_login_rate($rateClient, $rateEmail);
        if (strlen((string)($body['password'] ?? '')) < 8 || strlen((string)($body['password'] ?? '')) > 72 || strlen($rateEmail) > 190) app_fail('Email or password is incorrect.',401);
    }
    $db = app_db(); $db->beginTransaction();
    $revision = app_lock_revision($db);
    $state = app_load_state($db); $actor = app_actor($state);
    if ($action === 'login') {
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $user = null; foreach ($state['users'] as $candidate) if (strtolower($candidate['email']) === $email) $user = $candidate;
        $validPassword = app_login_password_valid((string)($body['password'] ?? ''), $user['passwordHash'] ?? null);
        if (!$user || !$validPassword) app_fail('Email or password is incorrect.',401);
        if ($user['status'] !== 'Active') app_fail('This account is disabled. Please contact the administrator.',403);
        app_login_rate($rateClient, $rateEmail, true, $rateTicket);
        $newLoginId = $user['id'];
        $actor = $user; app_log($state,$actor,'LOGIN','Signed in.'); app_save_state($db,$state);
    } elseif ($action === 'register') {
        $name = trim((string)($body['name'] ?? '')); $email = strtolower(trim((string)($body['email'] ?? '')));
        if (mb_strlen($name) < 2 || mb_strlen($name) > 100) app_fail('Enter a full name in 2–100 characters.');
        if (!filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($email)>190) app_fail('Enter a valid email address.');
        foreach ($state['users'] as $user) if (strtolower($user['email']) === $email) app_fail('This email address is already in use.');
        $id = 1; foreach ($state['users'] as $user) $id = max($id,(int)$user['id']+1);
        $actor = ['id'=>$id,'name'=>$name,'email'=>$email,'phone'=>'','address'=>'','city'=>'','province'=>'','postalCode'=>'','role'=>'Customer','status'=>'Active','passwordHash'=>app_password((string)($body['password'] ?? ''))];
        $state['users'][] = $actor;
        $newLoginId = $id;
        app_log($state,$actor,'CUSTOMER_REGISTERED','Created a Customer account.'); app_save_state($db,$state);
    } elseif ($action === 'logout') {
        if ($actor) { app_log($state,$actor,'LOGOUT','Signed out.'); app_save_state($db,$state); }
        app_reset_session(); $actor=null;
    } elseif ($action === 'lists') {
        $actor=app_require_actor($state);
        $cart=[]; $ids=[];
        foreach (($body['cart'] ?? []) as $line) {
            if (count($cart)>=100) app_fail('Your bag can contain up to 100 different products.');
            $id=(int)($line['id'] ?? 0); $quantity=$line['quantity'] ?? 0;
            if (!is_int($quantity) || $quantity<1) app_fail('Choose a whole quantity of at least one.');
            if (isset($ids[$id])) app_fail('A product appears more than once in your bag.'); $ids[$id]=true;
            $product=null; foreach($state['products'] as $candidate) if(app_id($candidate['id'],$id)) $product=$candidate;
            if (!$product || !($product['active'] ?? true) || !empty($product['hidden']) || !empty($product['removed']) || $quantity>$product['stock']) app_fail('A product is unavailable or its stock changed. Refresh your bag.');
            $creator=null; foreach($state['creators'] as $candidate) if(app_id($candidate['sellerId'],$product['sellerId'])) $creator=$candidate;
            if (!$creator || empty($creator['active']) || !empty($creator['hidden'])) app_fail('This shop is currently unavailable.');
            if (app_id($creator['userId'] ?? '',$actor['id'])) app_fail('You cannot buy your own products.');
            $cart[]=['id'=>$id,'quantity'=>$quantity];
        }
        $saved=array_values(array_unique(array_map('intval',is_array($body['savedIds']??null)?$body['savedIds']:[])));
        if (count($saved)>200) app_fail('Your wishlist can contain up to 200 products.');
        $known=array_column($state['products'],'id'); $saved=array_values(array_intersect($saved,$known));
        app_save_lists($db,$actor['id'],$cart,$saved);
    } elseif ($action === 'password') {
        $actor=app_require_actor($state);
        if(!password_verify((string)($body['currentPassword']??''),$actor['passwordHash'])) app_fail('Your current password is incorrect.');
        $actor['passwordHash']=app_password((string)($body['password']??''));
        foreach($state['users'] as &$user) if(app_id($user['id'],$actor['id'])) $user=$actor; unset($user);
        app_log($state,$actor,'PASSWORD_CHANGED','Changed account password.'); app_save_state($db,$state); session_regenerate_id(true);
    } elseif ($action === 'commit') {
        $actor=app_require_actor($state);
        if ((int)($body['revision']??-1) !== $revision) app_fail('Records changed since you opened this page. Refresh to see the latest records, then try again.',409);
        $submitted=$body['state']??null; if(!is_array($submitted)) app_fail('Invalid update.');
        $command=strtoupper((string)($body['command']??''));
        $count=count($state['logs']);
        if(in_array($command,['PROFILE_UPDATED','DELIVERY_DETAILS_UPDATED'],true)) {
            $keys=$command==='PROFILE_UPDATED'?['name','email','phone']:['address','city','province','postalCode']; $updates=[];
            foreach($keys as $key) $updates[$key]=trim((string)($submitted['profile'][$key]??''));
            if ($command==='PROFILE_UPDATED') {
                if(mb_strlen($updates['name'])<2||mb_strlen($updates['name'])>100||!filter_var($updates['email'],FILTER_VALIDATE_EMAIL)||!preg_match('/^(?:0|\+?63)9\d{9}$/',preg_replace('/[\s()-]/','',$updates['phone']))) app_fail('Enter a valid name, email, and Philippine mobile number.');
                foreach($state['users'] as $user) if(!app_id($user['id'],$actor['id'])&&strtolower($user['email'])===strtolower($updates['email'])) app_fail('This email address is already in use.');
            } elseif(mb_strlen($updates['address'])<10||mb_strlen($updates['city'])<2||mb_strlen($updates['province'])<2||!preg_match('/^\d{4}$/',$updates['postalCode'])) app_fail('Enter a complete Philippine delivery address and four-digit postal code.');
            foreach($updates as $value) if(mb_strlen($value)>500) app_fail('A profile field is too long.');
            foreach($state['users'] as &$user) if(app_id($user['id'],$actor['id'])) $user=array_merge($user,$updates); unset($user);
        } elseif (str_starts_with($command,'ORDER_') || $command==='ISSUE_REPLIED') {
            if($command==='ORDER_CREATED') {
                $existing=array_column($state['orders'],'id'); $new=array_values(array_filter($submitted['orders']??[],fn($order)=>!in_array($order['id']??'', $existing,true)));
                if(count($new)!==1) app_fail('Submit exactly one order.');
                $lists=app_load_lists($db,$actor['id']); $requested=[]; foreach($new[0]['items']??[] as $line) $requested[(string)$line['productId']]=(int)$line['quantity']; ksort($requested);
                $cart=[]; foreach($lists['cart'] as $line) $cart[(string)$line['id']]=(int)$line['quantity']; ksort($cart);
                if(!$cart || $cart!==$requested) app_fail('Your bag changed. Refresh checkout before placing your order.',409);
            }
            $state=app_order_command($state,$submitted,$actor,$command);
            if($command==='ORDER_CREATED') { $lists=app_load_lists($db,$actor['id']); app_save_lists($db,$actor['id'],[],$lists['savedIds']); }
        } else $state=app_management_command($state,$submitted,$actor,$command);
        if(count($state['logs'])===$count) app_log($state,$actor,$command,'Saved '.strtolower(str_replace('_',' ',$command)).'.');
        app_save_state($db,$state);
    } else app_fail('Unknown action.',404);
    $db->commit();
    if(isset($newLoginId)) {
        app_reset_session((int)$newLoginId);
    }
    $state=app_load_state($db); $actor=app_actor($state);
    echo json_encode(app_reply($state,$actor),JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    $status=$error instanceof AppError ? $error->status : ($error instanceof JsonException ? 400 : 500);
    http_response_code($status);
    if($status===500) error_log((string)$error);
    echo json_encode(['error'=>$status===500 ? 'The database is not ready or the server could not complete this request. Run the setup command and check the server log.' : $error->getMessage()]);
}
