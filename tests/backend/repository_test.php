<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/bootstrap.php';
require_once __DIR__.'/../../includes/repository.php';
function repo_check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }
repo_check(app_repo_row_matches('products', ['price'=>'1200.00','stock'=>'12','payload'=>'{"name":"01"}'], ['price'=>1200.0,'stock'=>12,'payload'=>'{"name":"01"}'], ['price','stock','payload']), 'Equivalent SQL numeric forms must match.');
repo_check(!app_repo_row_matches('users', ['phone'=>'001'], ['phone'=>'1'], ['phone']), 'Numeric-looking text must remain exact.');
repo_check(!app_repo_row_matches('users', ['password_hash'=>'old'], ['password_hash'=>'new'], ['password_hash']), 'Changed password hashes must persist.');
repo_check(!app_repo_row_matches('products', ['sale_price'=>null], ['sale_price'=>''], ['sale_price']), 'NULL and empty text must remain distinct.');
repo_check(!app_repo_row_matches('activity_logs', ['position'=>'1'], ['position'=>2], ['position']), 'Changed history ordering must persist.');
repo_check(app_repo_numeric_value(1.005, true) === null && app_repo_numeric_value('1e3', true) === null, 'Noncanonical values must take the normal SQL update path.');
repo_check(app_repo_numeric_value('9999999999.99', true) === '9999999999.99', 'Full SQL decimal precision must remain supported.');

if (getenv('APP_ENV') !== 'testing' || app_config()['db_name'] !== 'bagoliya_test_db') throw new RuntimeException('Repository checks require the isolated testing database.');
$db = app_db();
$updates = static function () use ($db): int { $row = $db->query("SHOW SESSION STATUS LIKE 'Com_update'")->fetch(PDO::FETCH_NUM); return (int) $row[1]; };
$db->beginTransaction();
try {
    app_lock_revision($db);
    app_save_state($db, app_load_state($db)); // Normalize the pre-existing fixture payloads once.
    $state = app_load_state($db);
    $before = $updates();
    app_save_state($db, $state);
    $unchanged = $updates() - $before;
    repo_check($unchanged === 1, 'An unchanged state should update only its revision, got '.$unchanged.'.');
    $state = app_load_state($db);
    $state['products'][0]['stock'] = $state['products'][0]['stock'] > 0 ? $state['products'][0]['stock'] - 1 : 1;
    $expectedStock = $state['products'][0]['stock'];
    $before = $updates();
    app_save_state($db, $state);
    $changed = $updates() - $before;
    repo_check($changed === 2, 'A one-product edit should update that product and revision, got '.$changed.'.');
    repo_check(app_load_state($db)['products'][0]['stock'] === $expectedStock, 'The changed product was not persisted.');
    echo "Repository checks passed: unchanged state = $unchanged UPDATE; one product = $changed UPDATEs; all fixture writes rolled back.\n";
} finally { $db->rollBack(); }
