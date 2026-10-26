<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/bootstrap.php';
function session_check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }
$state = ['users'=>[['id'=>1,'status'=>'Active','passwordHash'=>'current-hash']]];
$_SESSION = ['user_id'=>1,'auth_fingerprint'=>hash('sha256','current-hash')];
session_check(app_actor($state)['id'] === 1, 'A matching session must remain signed in.');
$state['users'][0]['passwordHash'] = 'new-hash';
session_check(app_actor($state) === null, 'A changed password must invalidate older sessions.');
$_SESSION = ['user_id'=>1];
session_check(app_actor($state)['id'] === 1, 'Existing sessions remain usable before the first password reset.');
$state['users'][0]['passwordResetAt'] = '2026-10-26T10:00:00+08:00';
session_check(app_actor($state) === null, 'A reset must invalidate pre-upgrade sessions too.');
$_SESSION['auth_fingerprint'] = hash('sha256','new-hash');
session_check(app_actor($state)['id'] === 1, 'A new sign-in after reset must work immediately.');
$state['users'][0]['status'] = 'Disabled';
session_check(app_actor($state) === null, 'Password recovery must not enable a disabled account.');
echo "Password-reset session invalidation checks passed.\n";
