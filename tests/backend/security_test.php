<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/bootstrap.php';
function sec_check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }
function sec_denied(callable $action, int $status): void {
    try { $action(); } catch (AppError $error) { sec_check($error->status === $status, 'Unexpected denial status.'); return; }
    throw new RuntimeException('Expected denial.');
}
$previousEnvironment = getenv('APP_ENV'); $previousShareMode = getenv('APP_SHARE_MODE');
try {
    putenv('APP_ENV=testing'); putenv('APP_SHARE_MODE');
    sec_check(!app_sharing_enabled(), 'Testing implicitly enabled sharing.');
    putenv('APP_SHARE_MODE=1');
    sec_check(app_sharing_enabled(), 'Explicit sharing mode did not work in testing.');
    putenv('APP_SHARE_MODE'); putenv('APP_ENV=sharing');
    sec_check(app_sharing_enabled(), 'Sharing launch environment did not enable guard.');
} finally {
    putenv($previousEnvironment === false ? 'APP_ENV' : 'APP_ENV='.$previousEnvironment);
    putenv($previousShareMode === false ? 'APP_SHARE_MODE' : 'APP_SHARE_MODE='.$previousShareMode);
}
sec_check(app_share_auth_status([], '', 'secret') === 503, 'Missing share user must fail closed.');
sec_check(app_share_auth_status([], 'reviewer', '') === 503, 'Missing share password must fail closed.');
sec_check(app_share_auth_status([], 'reviewer', 'secret') === 401, 'Anonymous sharing access allowed.');
sec_check(app_share_auth_status(['PHP_AUTH_USER'=>'reviewer','PHP_AUTH_PW'=>'wrong'], 'reviewer', 'secret') === 401, 'Wrong share password accepted.');
sec_check(app_share_auth_status(['PHP_AUTH_USER'=>'wrong','PHP_AUTH_PW'=>'secret'], 'reviewer', 'secret') === 401, 'Wrong share user accepted.');
sec_check(app_share_auth_status(['PHP_AUTH_USER'=>'reviewer','PHP_AUTH_PW'=>'secret'], 'reviewer', 'secret') === 200, 'Valid share credentials rejected.');
sec_check(app_share_auth_status(['HTTP_AUTHORIZATION'=>'Basic '.base64_encode('reviewer:secret:colon')], 'reviewer', 'secret:colon') === 200, 'Basic header password parsing failed.');
sec_check(app_share_auth_status(['HTTP_AUTHORIZATION'=>'Basic !!!'], 'reviewer', 'secret') === 401, 'Malformed Basic header accepted.');
$knownHash = '$2y$10$zJDuf0vAVImWxMFwhIXFWu/OLT0cWYpX6evr1hDhFPLbvjVdufu.O';
sec_check(app_login_password_valid('Dummy2026!', $knownHash), 'Known valid password rejected.');
sec_check(!app_login_password_valid('incorrect', $knownHash), 'Wrong password accepted.');
sec_check(!app_login_password_valid('Dummy2026!', null), 'Dummy password authenticated missing account.');
$spoof = ['REMOTE_ADDR'=>'203.0.113.7','HTTP_X_FORWARDED_PROTO'=>'https','HTTP_CF_CONNECTING_IP'=>'198.51.100.9'];
sec_check(!app_request_https($spoof, ['127.0.0.1']), 'Remote spoof enabled Secure.');
sec_check(app_client_ip($spoof, ['127.0.0.1']) === 'cb007107', 'Remote spoof changed client identity.');
$local = array_merge($spoof, ['REMOTE_ADDR'=>'127.0.0.1']);
sec_check(!app_request_https($local), 'Loopback implicitly trusted.');
sec_check(app_request_https($local, ['127.0.0.1']), 'Configured tunnel HTTPS not recognized.');
sec_check(app_client_ip($local, ['127.0.0.1']) === 'c6336409', 'Configured tunnel client not recognized.');
sec_check(!app_request_https(array_merge($local, ['HTTP_X_FORWARDED_PROTO'=>'https,http']), ['127.0.0.1']), 'Ambiguous forwarded protocol accepted.');
sec_check(app_client_ip(array_merge($local, ['HTTP_CF_CONNECTING_IP'=>'not-an-ip']), ['127.0.0.1']) === '7f000001', 'Invalid forwarded client accepted.');
sec_check(app_request_https(['HTTPS'=>'on']), 'Direct HTTPS not recognized.');
sec_check(!app_session_expired(['user_id'=>1,'last_seen_at'=>1000,'auth_started_at'=>1000], 2799), 'Session expired too early.');
sec_check(app_session_expired(['user_id'=>1,'last_seen_at'=>1000,'auth_started_at'=>1000], 2800), 'Idle expiry missing.');
sec_check(app_session_expired(['user_id'=>1,'last_seen_at'=>29799,'auth_started_at'=>1000], 29800), 'Absolute expiry missing.');
sec_check(!app_session_expired(['csrf'=>'guest'], 50000), 'Anonymous session incorrectly expired.');
sec_check(app_json_body('{"name":"value"}', 'application/json; charset=utf-8') === ['name'=>'value'], 'JSON object failed.');
sec_check(app_json_body('{"cart":[],"savedIds":[]}', 'application/json') === ['cart'=>[], 'savedIds'=>[]], 'Empty JSON shopping arrays must remain valid.');
sec_check(app_json_body('{"cart":[{"id":1,"quantity":1}],"savedIds":[1]}', 'application/json')['cart'][0]['id'] === 1, 'Nonempty JSON shopping arrays must remain valid.');
foreach ([
    '{"cart":{},"savedIds":[]}',
    '{"cart":[],"savedIds":{}}',
    '{"cart":{"0":{"id":1,"quantity":1}},"savedIds":[]}',
    '{"cart":[],"savedIds":{"0":1}}',
    '{"cart":[],"saved\\u0049ds":{}}',
    '{"\\u0063art":{"0":{"id":1,"quantity":1}},"savedIds":[]}'
] as $raw) sec_denied(fn()=>app_json_body($raw,'application/json'),422);
sec_denied(fn()=>app_json_body('[]','application/json'),400);
sec_denied(fn()=>app_json_body('{}','text/plain'),415);
sec_denied(fn()=>app_json_body(str_repeat(' ',24000001),'application/json'),413);
sec_check(app_request_text('Account name', 'Name') === 'Account name', 'Request text changed.');
sec_check(app_array_is_list([]) && app_array_is_list([['id'=>1],['id'=>2]]), 'Valid PHP 8.0 list rejected.');
foreach ([null, 'invalid', ['key'=>'value'], [1=>'gap']] as $invalid) sec_check(!app_array_is_list($invalid), 'Non-list request accepted.');
foreach ([[], null, true, 123] as $invalid) sec_denied(fn()=>app_request_text($invalid, 'Name'),422);
sec_check(app_product_id(1) === 1 && app_product_id('25') === 25, 'Valid product ID rejected.');
foreach ([[], null, true, 1.5, '1wrong', '0', -1, '01', str_repeat('9',30)] as $invalid) sec_denied(fn()=>app_product_id($invalid),422);
sec_denied(fn()=>app_password("Valid2026\0password"),422);
$directory = sys_get_temp_dir().'/bagoliya-security-'.bin2hex(random_bytes(8));
try {
    for ($i=0;$i<10;$i++) app_login_rate('fixture-client','SAME@example.com',false,null,1000,$directory);
    // A new PHP session does not change this server-side bucket.
    $_SESSION = [];
    sec_denied(fn()=>app_login_rate('fixture-client','same@example.com',false,null,1001,$directory),429);
    app_login_rate('fixture-client','same@example.com',false,null,1300,$directory);
    for ($i=0;$i<60;$i++) app_login_rate('aggregate-client','different-'.$i.'@example.com',false,null,2000,$directory);
    sec_denied(fn()=>app_login_rate('aggregate-client','another@example.com',false,null,2001,$directory),429);
    for ($i=0;$i<20;$i++) {
        $ticket = app_login_rate('success-client','valid@example.com',false,null,3000,$directory);
        app_login_rate('success-client','valid@example.com',true,$ticket,3000,$directory);
    }
    sec_check(json_decode(file_get_contents($directory.'/'.hash('sha256','success-client').'.json'),true) === [], 'Successful auth left limiter reservations.');
    $corrupt = $directory.'/'.hash('sha256','corrupt-client').'.json';
    file_put_contents($corrupt,'broken-json');
    sec_denied(fn()=>app_login_rate('corrupt-client','user@example.com',false,null,4000,$directory),503);
} finally {
    // Remove only files created by this unique fixture; no DB/runtime buckets.
    foreach (glob($directory.'/*.json') ?: [] as $file) unlink($file);
    if (is_dir($directory)) rmdir($directory);
}
echo "Security fixtures passed (sharing guard, dummy hash, proxy trust, expiry, JSON and field boundaries, persistent throttling).\n";
