<?php
declare(strict_types=1);

/** Called after authorization has produced the authoritative order state. */
function app_notification_order_changes(PDO $db, array $before, array $after, array $actor): void {
    if (!$db->inTransaction()) throw new LogicException('Order notifications require a transaction.');
    $oldOrders = [];
    foreach ($before['orders'] ?? [] as $order) $oldOrders[(string)$order['id']] = $order;
    $titles = ['Packed'=>'Your bag is packed', 'Shipped'=>'Your bag has shipped', 'Delivered'=>'Your bag was delivered', 'Cancelled'=>'Order item cancelled'];
    $insert = $db->prepare('INSERT INTO user_notifications (id, user_id, order_id, item_id, status, title, message, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL) ON DUPLICATE KEY UPDATE id = id');
    foreach ($after['orders'] ?? [] as $order) {
        $old = $oldOrders[(string)$order['id']] ?? null;
        // New orders and seeded historical statuses must not generate updates.
        if (!$old || !app_id($old['customerId'], $order['customerId'])) continue;
        $oldItems = [];
        foreach ($old['items'] ?? [] as $item) $oldItems[(string)$item['id']] = $item;
        foreach ($order['items'] ?? [] as $item) {
            $previous = $oldItems[(string)$item['id']] ?? null;
            $status = $item['status'] ?? '';
            if (!$previous || ($previous['status'] ?? '') === $status || !isset($titles[$status])) continue;
            $id = 'NTF-'.hash('sha256', $order['id']."\0".$item['id']."\0".$status);
            $message = ($item['name'] ?? 'Your bag').' in order '.$order['id'].' is now '.$status.'.';
            $insert->execute([$id, $order['customerId'], $order['id'], $item['id'], $status, $titles[$status], $message, app_repo_time(app_now())]);
        }
    }
}

/** Only the signed-in recipient can receive their own delivery updates. */
function app_notifications(PDO $db, ?array $actor): array {
    if (!$actor) return [];
    $query = $db->prepare('SELECT id, order_id, item_id, status, title, message, created_at, read_at FROM user_notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100');
    $query->execute([$actor['id']]);
    return array_map(static function (array $row): array {
        return ['id'=>$row['id'], 'orderId'=>$row['order_id'], 'itemId'=>$row['item_id'], 'status'=>$row['status'], 'title'=>$row['title'], 'message'=>$row['message'], 'createdAt'=>app_repo_iso($row['created_at']), 'readAt'=>$row['read_at'] ? app_repo_iso($row['read_at']) : null];
    }, $query->fetchAll(PDO::FETCH_ASSOC));
}

function app_notifications_read(PDO $db, array $actor, array $body): void {
    if (!$db->inTransaction()) throw new LogicException('Reading notifications requires a transaction.');
    $now = app_repo_time(app_now());
    if (($body['all'] ?? false) === true) {
        if (array_key_exists('id', $body)) app_fail('Choose one notification or mark all as read.');
        $query = $db->prepare('UPDATE user_notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL');
        $query->execute([$now, $actor['id']]);
        return;
    }
    if (array_key_exists('all', $body)) app_fail('Choose one notification or mark all as read.');
    $id = app_request_text($body['id'] ?? '', 'Notification');
    if (!preg_match('/^NTF-[a-f0-9]{64}$/D', $id)) app_fail('Choose a valid notification.');
    $query = $db->prepare('SELECT user_id FROM user_notifications WHERE id = ?');
    $query->execute([$id]);
    $owner = $query->fetchColumn();
    if ($owner === false || !app_id($owner, $actor['id'])) app_fail('That notification is not available.', 404);
    $query = $db->prepare('UPDATE user_notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL');
    $query->execute([$now, $id, $actor['id']]);
}
