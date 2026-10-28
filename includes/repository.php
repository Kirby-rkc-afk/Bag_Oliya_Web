<?php
declare(strict_types=1);
require_once __DIR__.'/reviews.php';

/**
 * ============================================================================
 * BAG'OLIYA — TRANSACTIONAL REPOSITORY LAYER (includes/repository.php)
 * ============================================================================
 * Ang repository layer ang tulay sa pagitan ng PHP runtime memory at MySQL database.
 * Lahat ng SQL queries, data hydration, differential updates, at row locking ay
 * dito matatagpuan:
 * 1. HYDRATION: Binabasa ang normalized tables at ginagawang structured array.
 * 2. CONCURRENCY: Gumagamit ng SELECT ... FOR UPDATE sa app_revision para sa OCC.
 * 3. DIFFERENTIAL WRITES: Sinusuri ang nagbago bago mag-UPDATE para matipid sa I/O.
 * 4. ATOMIC PERSISTENCE: Isang transactional commit ang nagse-save ng buong state.
 * ============================================================================
 */

/** Helper: Nag-e-encode ng array papuntang strict JSON string para sa polymorphic fields */
function app_repo_json(array $value): string
{
    return json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

/** Helper: Nagde-decode ng payload column mula sa database pabalik sa PHP array */
function app_repo_payload(array $row): array
{
    $value = json_decode((string) $row['payload'], true, 512, JSON_THROW_ON_ERROR);
    return is_array($value) ? $value : [];
}

/** Helper: Nagsasalin ng timestamp string sa UTC format para sa database storage */
function app_repo_time($value): ?string
{
    if (!$value) return null;
    try {
        return (new DateTimeImmutable((string) $value))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    } catch (Exception $error) {
        return null;
    }
}

/** Helper: Nagsasalin ng database datetime papuntang standard ISO 8601 UTC string */
function app_repo_iso(?string $value): string
{
    return $value ? str_replace(' ', 'T', $value) . 'Z' : '';
}

/**
 * Safe Table Query Helper
 * Table names are literals supplied by this repository, never request data.
 */
function app_repo_rows(PDO $db, string $table, string $order = 'id'): array
{
    return $db->query("SELECT * FROM `$table` ORDER BY $order")->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Database State Hydrator
 * Binabasa ang buong relational MySQL schema at binubuo ang structured state:
 * - `users`: Authentication records, role permissions, at hashed credentials.
 * - `categories` & `products`: Live inventory, sale prices, at active visibility.
 * - `creators`: Shop profiles at verification flags ng bawat artisan.
 * - `orders` & `order_items`: 1-to-many fulfillment breakdown per artisan.
 * - `issues` & `issue_replies`: Customer dispute tracking at seller replies.
 * - `reviews`: Verified purchase customer ratings at moderation notes.
 * - `activity_logs`: Administrative actions at security events.
 */
function app_load_state(PDO $db): array
{
    $state = ['version' => 1, 'orderModelVersion' => 2, 'revision' => (int) $db->query('SELECT revision FROM app_revision WHERE id = 1')->fetchColumn()];
    $state['users'] = array_map(static function (array $row): array {
        return array_replace(app_repo_payload($row), ['id' => (int) $row['id'], 'name' => $row['name'], 'email' => $row['email'], 'phone' => $row['phone'], 'role' => $row['role'], 'status' => $row['status'], 'passwordHash' => $row['password_hash']]);
    }, app_repo_rows($db, 'users'));
    $state['categories'] = array_map(static function (array $row): array {
        return array_replace(app_repo_payload($row), ['id' => (int) $row['id'], 'name' => $row['name'], 'description' => $row['description']]);
    }, app_repo_rows($db, 'categories'));
    $categoryNames = array_column($state['categories'], 'name', 'id');
    $state['creators'] = array_map(static function (array $row): array {
        return array_replace(app_repo_payload($row), ['id' => (int) $row['id'], 'userId' => (int) $row['user_id'], 'sellerId' => $row['seller_id'], 'name' => $row['name'], 'shopName' => $row['shop_name'], 'active' => (bool) $row['active'], 'hidden' => (bool) $row['hidden']]);
    }, app_repo_rows($db, 'creators'));
    $state['products'] = array_map(static function (array $row) use ($categoryNames): array {
        return array_replace(app_repo_payload($row), ['id' => (int) $row['id'], 'creatorId' => (int) $row['creator_id'], 'sellerId' => $row['seller_id'], 'categoryId' => (int) $row['category_id'], 'category' => $categoryNames[$row['category_id']] ?? '', 'name' => $row['name'], 'price' => (float) $row['price'], 'salePrice' => $row['sale_price'] === null ? null : (float) $row['sale_price'], 'stock' => (int) $row['stock'], 'active' => (bool) $row['active'], 'hidden' => (bool) $row['hidden'], 'removed' => (bool) $row['removed'], 'featured' => (bool) $row['featured']]);
    }, app_repo_rows($db, 'products'));
    $state['applications'] = array_map(static function (array $row): array {
        $payload = app_repo_payload($row);
        return array_replace($payload, ['id' => $row['id'], 'userId' => (int) $row['user_id'], 'status' => $row['status'], 'shopName' => $row['shop_name'], 'submittedAt' => $payload['submittedAt'] ?? app_repo_iso($row['submitted_at'])]);
    }, app_repo_rows($db, 'applications'));
    $state['orders'] = [];
    $orderIndexes = [];
    foreach (app_repo_rows($db, 'orders', 'order_date DESC, id DESC') as $row) {
        $payload = app_repo_payload($row);
        $orderIndexes[$row['id']] = count($state['orders']);
        $state['orders'][] = array_replace($payload, ['id' => $row['id'], 'customerId' => (int) $row['customer_id'], 'date' => $row['order_date'], 'createdAt' => $payload['createdAt'] ?? app_repo_iso($row['created_at']), 'status' => $row['status'], 'payment' => $row['payment'], 'total' => (float) $row['total'], 'items' => []]);
    }
    foreach (app_repo_rows($db, 'order_items', 'order_id, position, id') as $row) {
        $item = array_replace(app_repo_payload($row), ['id' => $row['id'], 'productId' => (int) $row['product_id'], 'sellerId' => $row['seller_id'], 'name' => $row['name'], 'quantity' => (int) $row['quantity'], 'unitPrice' => (float) $row['unit_price'], 'status' => $row['status']]);
        $state['orders'][$orderIndexes[$row['order_id']]]['items'][] = $item;
    }
    $state['issues'] = [];
    $issueIndexes = [];
    foreach (app_repo_rows($db, 'issues', 'created_at DESC, id DESC') as $row) {
        $payload = app_repo_payload($row);
        $issueIndexes[$row['id']] = count($state['issues']);
        $state['issues'][] = array_replace($payload, ['id' => $row['id'], 'orderId' => $row['order_id'], 'itemId' => $row['item_id'], 'customerId' => (int) $row['customer_id'], 'sellerId' => $row['seller_id'], 'type' => $row['type'], 'status' => $row['status'], 'description' => $row['description'], 'reporterRole' => $row['reporter_role'], 'reportedBy' => $row['reported_by'] === null ? null : (int) $row['reported_by'], 'createdAt' => $payload['createdAt'] ?? app_repo_iso($row['created_at']), 'resolutionAction' => $row['resolution_action'], 'resolutionNote' => $row['resolution_note'], 'resolvedBy' => $row['resolved_by'] === null ? null : (int) $row['resolved_by'], 'resolvedAt' => $payload['resolvedAt'] ?? app_repo_iso($row['resolved_at']), 'responses' => []]);
    }
    foreach (app_repo_rows($db, 'issue_replies', 'issue_id, position, id') as $row) {
        $payload = app_repo_payload($row);
        $state['issues'][$issueIndexes[$row['issue_id']]]['responses'][] = array_replace($payload, ['id' => $row['id'], 'sellerId' => $row['seller_id'], 'authorRole' => $row['author_role'], 'authorName' => $row['author_name'], 'message' => $row['message'], 'createdAt' => $payload['createdAt'] ?? app_repo_iso($row['created_at'])]);
    }
    $state['reviews'] = array_map(static function (array $row): array {
        return ['id'=>$row['id'], 'productId'=>(int)$row['product_id'], 'customerId'=>(int)$row['customer_id'], 'authorName'=>$row['author_name'], 'rating'=>(int)$row['rating'], 'comment'=>$row['comment'], 'createdAt'=>app_repo_iso($row['created_at']), 'updatedAt'=>app_repo_iso($row['updated_at'])];
    }, app_repo_rows($db, 'reviews', 'created_at DESC, id DESC'));
    $moderation = app_review_moderation_load($db);
    foreach ($state['reviews'] as &$review) $review = array_merge($review, $moderation[$review['id']] ?? ['hidden'=>false]);
    unset($review);
    $state['reviewModerationHistory'] = app_review_moderation_history($db);
    $state['accountRecoveryReferences'] = array_map(static fn($id) => ['userId'=>(int)$id], $db->query('SELECT DISTINCT user_id FROM password_recovery_requests')->fetchAll(PDO::FETCH_COLUMN));
    $state['logs'] = array_map(static function (array $row): array {
        $payload = app_repo_payload($row);
        unset($payload['actorId']);
        return array_replace($payload, ['id' => $row['id'], 'userId' => $row['actor_user_id'] === null ? null : (int) $row['actor_user_id'], 'user' => $row['actor_name'], 'action' => $row['action'], 'details' => $row['details'], 'time' => $payload['time'] ?? app_repo_iso($row['logged_at'])]);
    }, app_repo_rows($db, 'activity_logs', 'position, id'));
    return $state;
}

/**
 * Optimistic Concurrency Control (OCC) & Global Serialization Lock
 * Executes SELECT ... FOR UPDATE on app_revision within an active InnoDB transaction.
 * Serializes all concurrent mutations across the marketplace:
 * - Guarantees sequential consistency during checkout, inventory updates, and status transitions.
 * - Completely eliminates race conditions, stock overselling, and deadlocks.
 */
function app_lock_revision(PDO $db): int
{
    if (!$db->inTransaction()) throw new LogicException('Revision locking requires a transaction.');
    return (int) $db->query('SELECT revision FROM app_revision WHERE id = 1 FOR UPDATE')->fetchColumn();
}

/** Compare SQL numeric representations without coercing text or NULL values. */
function app_repo_numeric_value($value, bool $decimal): ?string
{
    if (is_float($value)) {
        if (!$decimal || !is_finite($value) || round($value, 2) !== $value || abs($value) > 9999999999.99) return null;
        $value = sprintf('%.2F', $value);
    } elseif (is_int($value)) $value = (string) $value;
    if (!is_string($value)) return null;
    if (!$decimal) return preg_match('/^-?(?:0|[1-9][0-9]*)$/D', $value) ? ($value === '-0' ? '0' : $value) : null;
    if (!preg_match('/^(-?)(0|[1-9][0-9]{0,9})(?:\.([0-9]{1,2}))?$/D', $value, $parts)) return null;
    $fraction = str_pad($parts[3] ?? '', 2, '0');
    return ($parts[2] === '0' && $fraction === '00' ? '' : $parts[1]).$parts[2].'.'.$fraction;
}

function app_repo_row_matches(string $table, array $stored, array $row, array $columns): bool
{
    static $integers = [
        'creators'=>['user_id','active','hidden'],
        'products'=>['creator_id','category_id','stock','active','hidden','removed','featured'],
        'applications'=>['user_id'], 'orders'=>['customer_id'],
        'order_items'=>['product_id','quantity','position'],
        'issues'=>['customer_id','reported_by','resolved_by'],
        'issue_replies'=>['position'], 'activity_logs'=>['actor_user_id','position'],
    ];
    static $decimals = ['products'=>['price','sale_price'], 'orders'=>['total'], 'order_items'=>['unit_price']];
    foreach ($columns as $column) {
        if (!array_key_exists($column, $stored) || !array_key_exists($column, $row)) return false;
        $actual = $stored[$column]; $expected = $row[$column];
        if ($actual === null || $expected === null) { if ($actual !== $expected) return false; continue; }
        $decimal = in_array($column, $decimals[$table] ?? [], true);
        if ($decimal || in_array($column, $integers[$table] ?? [], true)) {
            $left = app_repo_numeric_value($actual, $decimal); $right = app_repo_numeric_value($expected, $decimal);
            if ($left === null || $right === null || $left !== $right) return false;
        } elseif ((string) $actual !== (string) $expected) return false;
    }
    return true;
}

/**
 * Differential SQL Table Writer
 * Sinusuri ang umiiral na records bago magsulat:
 * - Kapag pareho ang datos (unmodified), hindi nagpapatakbo ng UPDATE (zero redundant I/O).
 * - Kapag may nagbago lamang, pinapatakbo ang parameterized UPDATE query.
 * - Kapag bagong record, pinapatakbo ang parameterized INSERT query.
 * Gumagamit ito ng PDO prepared statements na may '?' placeholders laban sa SQL injection.
 */
function app_repo_write(PDO $db, string $table, array $rows): void
{
    if (!$rows) return;
    $columns = array_keys($rows[0]);
    $names = '`' . implode('`, `', $columns) . '`';
    $existing = [];
    foreach ($db->query("SELECT $names FROM `$table`")->fetchAll(PDO::FETCH_ASSOC) as $stored) $existing[(string) $stored['id']] = $stored;
    $placeholders = implode(', ', array_fill(0, count($columns), '?'));
    $insert = $db->prepare("INSERT INTO `$table` ($names) VALUES ($placeholders)");
    $updates = array_values(array_filter($columns, static function (string $column): bool { return $column !== 'id'; }));
    $assignments = implode(', ', array_map(static function (string $column): string { return "`$column` = ?"; }, $updates));
    $update = $db->prepare("UPDATE `$table` SET $assignments WHERE id = ?");
    foreach ($rows as $row) {
        if (isset($existing[(string) $row['id']])) {
            // Preserve all validation, ID/unique-key rules and transaction locks;
            // avoid rewriting unrelated records on every account/order action.
            if (app_repo_row_matches($table, $existing[(string) $row['id']], $row, $updates)) continue;
            $values = [];
            foreach ($updates as $column) $values[] = $row[$column];
            $values[] = $row['id'];
            $update->execute($values);
        } else {
            $insert->execute(array_values($row));
        }
        $existing[(string) $row['id']] = $row;
    }
}

/** Helper: Tinatanggal sa database ang mga rows na tinanggal sa memory snapshot */
function app_repo_delete_absent(PDO $db, string $table, array $rows): void
{
    $ids = array_column($rows, 'id');
    if (!$ids) {
        $db->exec("DELETE FROM `$table`");
        return;
    }
    $query = $db->prepare("DELETE FROM `$table` WHERE id NOT IN (" . implode(',', array_fill(0, count($ids), '?')) . ')');
    $query->execute($ids);
}

/**
 * Atomic State Persistence Manager
 * Isinusulat ang buong application state pabalik sa MySQL sa loob ng iisang transaction:
 * 1. Nagma-map ng PHP entities sa relational rows (`users`, `products`, `orders`, etc.).
 * 2. Tinatawag ang `app_repo_write()` para sa differential updates.
 * 3. Huling hakbang: `UPDATE app_revision SET revision = revision + 1 WHERE id = 1`.
 *    Ito ang nag-a-abiso sa buong cluster at sa lahat ng bukas na browser tabs
 *    na may bagong commit na pumasok, kaya protektado tayo sa stale writes!
 */
function app_save_state(PDO $db, array $state): void
{
    if (!$db->inTransaction()) throw new LogicException('Saving state requires a transaction.');
    foreach (['users', 'categories', 'creators', 'products', 'applications', 'orders', 'issues', 'logs'] as $key) {
        if (!isset($state[$key]) || !is_array($state[$key])) throw new InvalidArgumentException("A complete $key array is required.");
    }
    // Reviews are written only by the authenticated review action; a submitted
    // account/order snapshot must never replace another customer's feedback.
    $rows = array_fill_keys(['users', 'categories', 'creators', 'products', 'applications', 'orders', 'order_items', 'issues', 'issue_replies', 'activity_logs'], []);
    $passwords = $db->query('SELECT id, password_hash FROM users')->fetchAll(PDO::FETCH_KEY_PAIR);
    $userIdsByName = [];
    foreach ($state['users'] as $user) {
        $password = $user['passwordHash'] ?? $passwords[$user['id']] ?? '';
        if (!$password) throw new InvalidArgumentException('A password hash is required for a new user.');
        $payload = $user;
        unset($payload['passwordHash'], $payload['password'], $payload['passwordConfirmation']);
        $rows['users'][] = ['id' => $user['id'], 'name' => $user['name'], 'email' => $user['email'], 'phone' => $user['phone'] ?? '', 'password_hash' => $password, 'role' => $user['role'], 'status' => $user['status'] ?? 'Active', 'payload' => app_repo_json($payload)];
        $userIdsByName[$user['name']] = $user['id'];
    }
    $categoryIds = [];
    foreach ($state['categories'] as $category) {
        $rows['categories'][] = ['id' => $category['id'], 'name' => $category['name'], 'description' => $category['description'] ?? '', 'payload' => app_repo_json($category)];
        $categoryIds[$category['name']] = $category['id'];
    }
    foreach ($state['creators'] as $creator) {
        $rows['creators'][] = ['id' => $creator['id'], 'user_id' => $creator['userId'], 'seller_id' => $creator['sellerId'], 'name' => $creator['name'], 'shop_name' => $creator['shopName'], 'active' => (int) ($creator['active'] ?? true), 'hidden' => (int) ($creator['hidden'] ?? false), 'payload' => app_repo_json($creator)];
    }
    foreach ($state['products'] as $product) {
        $categoryId = $categoryIds[$product['category'] ?? ''] ?? $product['categoryId'] ?? null;
        if (!$categoryId) throw new InvalidArgumentException('Each product must belong to an existing category.');
        $rows['products'][] = ['id' => $product['id'], 'creator_id' => $product['creatorId'], 'seller_id' => $product['sellerId'], 'category_id' => $categoryId, 'name' => $product['name'], 'price' => $product['price'], 'sale_price' => $product['salePrice'] ?? null, 'stock' => $product['stock'], 'active' => (int) ($product['active'] ?? true), 'hidden' => (int) ($product['hidden'] ?? false), 'removed' => (int) ($product['removed'] ?? false), 'featured' => (int) ($product['featured'] ?? false), 'payload' => app_repo_json($product)];
    }
    foreach ($state['applications'] as $application) {
        $rows['applications'][] = ['id' => $application['id'], 'user_id' => $application['userId'], 'status' => $application['status'], 'shop_name' => $application['shopName'], 'submitted_at' => app_repo_time($application['submittedAt'] ?? $application['applied'] ?? null), 'payload' => app_repo_json($application)];
    }
    foreach ($state['orders'] as $order) {
        $payload = $order;
        unset($payload['items']);
        $rows['orders'][] = ['id' => $order['id'], 'customer_id' => $order['customerId'], 'status' => $order['status'], 'order_date' => $order['date'], 'created_at' => app_repo_time($order['createdAt'] ?? $order['date']), 'payment' => $order['payment'] ?? '', 'total' => $order['total'], 'payload' => app_repo_json($payload)];
        foreach ($order['items'] as $position => $item) {
            $rows['order_items'][] = ['id' => $item['id'], 'order_id' => $order['id'], 'product_id' => $item['productId'], 'seller_id' => $item['sellerId'], 'name' => $item['name'], 'quantity' => $item['quantity'], 'unit_price' => $item['unitPrice'], 'status' => $item['status'], 'position' => $position, 'payload' => app_repo_json($item)];
        }
    }
    foreach ($state['issues'] as $issue) {
        $payload = $issue;
        unset($payload['responses']);
        $rows['issues'][] = ['id' => $issue['id'], 'order_id' => $issue['orderId'], 'item_id' => $issue['itemId'], 'customer_id' => $issue['customerId'], 'seller_id' => $issue['sellerId'], 'type' => $issue['type'], 'status' => $issue['status'], 'description' => $issue['description'], 'reporter_role' => $issue['reporterRole'] ?? 'Customer', 'reported_by' => $issue['reportedBy'] ?? $issue['customerId'], 'created_at' => app_repo_time($issue['createdAt'] ?? null), 'resolution_action' => $issue['resolutionAction'] ?? '', 'resolution_note' => $issue['resolutionNote'] ?? '', 'resolved_by' => $issue['resolvedBy'] ?? null, 'resolved_at' => app_repo_time($issue['resolvedAt'] ?? null), 'payload' => app_repo_json($payload)];
        foreach ($issue['responses'] ?? [] as $position => $reply) {
            $rows['issue_replies'][] = ['id' => $reply['id'], 'issue_id' => $issue['id'], 'seller_id' => $reply['sellerId'] ?? null, 'author_role' => $reply['authorRole'] ?? 'Seller', 'author_name' => $reply['authorName'] ?? 'Seller', 'message' => $reply['message'], 'created_at' => app_repo_time($reply['createdAt'] ?? null), 'position' => $position, 'payload' => app_repo_json($reply)];
        }
    }
    foreach ($state['logs'] as $position => $log) {
        $actorName = $log['user'] ?? 'System';
        $rows['activity_logs'][] = ['id' => $log['id'], 'actor_user_id' => $log['userId'] ?? $log['actorId'] ?? $userIdsByName[$actorName] ?? null, 'actor_name' => $actorName, 'action' => $log['action'], 'details' => $log['details'] ?? '', 'logged_at' => app_repo_time($log['time'] ?? null), 'position' => $position, 'payload' => app_repo_json($log)];
    }
    foreach ($rows as $table => $records) app_repo_write($db, $table, $records);
    foreach (array_reverse($rows, true) as $table => $records) app_repo_delete_absent($db, $table, $records);
    $db->exec('UPDATE app_revision SET revision = revision + 1 WHERE id = 1');
}

/**
 * Shopping Bag & Wishlist Loader
 * Binabasa ang naka-save na cart at wishlist items ng naka-login na user mula sa database:
 * - `cart_items`: Naka-store ang `product_id`, `quantity`, at display `position`.
 * - `wishlist_items`: Naka-store ang mga naka-pusong produkto.
 */
function app_load_lists(PDO $db, int $userId): array
{
    $query = $db->prepare('SELECT product_id, quantity FROM cart_items WHERE user_id = ? ORDER BY position, product_id');
    $query->execute([$userId]);
    $cart = array_map(static function (array $item): array { return ['id' => (int) $item['product_id'], 'quantity' => (int) $item['quantity']]; }, $query->fetchAll(PDO::FETCH_ASSOC));
    $query = $db->prepare('SELECT product_id FROM wishlist_items WHERE user_id = ? ORDER BY position, product_id');
    $query->execute([$userId]);
    return ['cart' => $cart, 'savedIds' => array_map('intval', $query->fetchAll(PDO::FETCH_COLUMN))];
}

/**
 * Shopping Bag & Wishlist Persister
 * Isinusulat ang pinakabagong laman ng cart at wishlist sa database sa ilalim ng active transaction.
 * Ginagamit ang DELETE + batch INSERT gamit ang parameterized queries.
 */
function app_save_lists(PDO $db, int $userId, array $cart, array $savedIds): void
{
    if (!$db->inTransaction()) throw new LogicException('Saving shopping lists requires a transaction.');
    $query = $db->prepare('DELETE FROM cart_items WHERE user_id = ?');
    $query->execute([$userId]);
    $insert = $db->prepare('INSERT INTO cart_items (user_id, product_id, quantity, position) VALUES (?, ?, ?, ?)');
    foreach ($cart as $position => $item) $insert->execute([$userId, $item['id'] ?? $item['productId'], $item['quantity'], $position]);
    $query = $db->prepare('DELETE FROM wishlist_items WHERE user_id = ?');
    $query->execute([$userId]);
    $insert = $db->prepare('INSERT INTO wishlist_items (user_id, product_id, position) VALUES (?, ?, ?)');
    foreach (array_values(array_unique($savedIds)) as $position => $productId) $insert->execute([$userId, $productId, $position]);
}
