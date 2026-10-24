<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once dirname(__DIR__) . '/includes/bootstrap.php';
require_once dirname(__DIR__) . '/includes/repository.php';

try {
    $config = app_config();
    $databaseName = (string) $config['db_name'];
    if (!preg_match('/\A[a-zA-Z0-9_]+\z/', $databaseName)) throw new RuntimeException('The configured database name must contain only letters, numbers, and underscores.');
    $reset = in_array('--reset', $argv, true);
    if ($reset && (getenv('APP_ENV') !== 'testing' || $databaseName !== 'bagoliya_test_db')) {
        throw new RuntimeException('--reset is permitted only with APP_ENV=testing and DB_NAME=bagoliya_test_db.');
    }
    $server = new PDO('mysql:host=' . $config['db_host'] . ';port=' . $config['db_port'] . ';charset=utf8mb4', (string) $config['db_user'], (string) $config['db_password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]);
    if ($reset) $server->exec("DROP DATABASE IF EXISTS `$databaseName`");
    $server->exec("CREATE DATABASE IF NOT EXISTS `$databaseName` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $db = app_db();
    $schema = file_get_contents(dirname(__DIR__) . '/database/schema.sql');
    if ($schema === false) throw new RuntimeException('The database schema could not be read.');
    foreach (preg_split('/;\s*(?:\r?\n|$)/', $schema) as $statement) {
        if (trim($statement) !== '') $db->exec($statement);
    }
    $db->beginTransaction();
    app_lock_revision($db);
    if ((int) $db->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0) {
        $db->commit();
        fwrite(STDOUT, "Database $databaseName is ready. Existing records were preserved.\n");
        exit(0);
    }
    $seedFile = dirname(__DIR__) . '/database/seed.json';
    if (!is_file($seedFile)) throw new RuntimeException('Missing database/seed.json. Run node scripts/seed-data.mjs first.');
    $state = json_decode((string) file_get_contents($seedFile), true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($state) || !isset($state['users'], $state['creators'])) throw new RuntimeException('The seed data is incomplete.');
    $samplePassword = getenv('APP_SEED_PASSWORD') ?: 'BagOliya2026!';
    if (strlen($samplePassword) < 8) throw new RuntimeException('APP_SEED_PASSWORD must contain at least 8 characters.');
    foreach ($state['users'] as &$user) {
        $user['passwordHash'] = app_password($samplePassword);
        if ($user['passwordHash'] === false) throw new RuntimeException('A sample password could not be hashed.');
    }
    unset($user);
    app_save_state($db, $state);
    $db->commit();
    fwrite(STDOUT, "Database $databaseName is ready with " . count($state['users']) . " illustrative accounts.\n");
    fwrite(STDOUT, "Sample account details are documented in database/README.md. No plaintext passwords were stored.\n");
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    fwrite(STDERR, 'Setup failed: ' . $error->getMessage() . "\n");
    exit(1);
}
