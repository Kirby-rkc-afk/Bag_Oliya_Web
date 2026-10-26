<?php
declare(strict_types=1);

/** Review identity, purchase verification and timestamps are always server-owned. */
function app_review_author(string $name): string {
    $parts = preg_split('/\s+/u', trim($name), -1, PREG_SPLIT_NO_EMPTY);
    if (!$parts) return 'Customer';
    return $parts[0].(count($parts) > 1 ? ' '.mb_substr($parts[count($parts)-1], 0, 1, 'UTF-8').'.' : '');
}

function app_review_purchase(array $state, array $actor, int $productId): bool {
    foreach ($state['orders'] ?? [] as $order) {
        if (!app_id($order['customerId'], $actor['id'])) continue;
        foreach ($order['items'] ?? [] as $item) {
            if (app_id($item['productId'], $productId) && ($item['status'] ?? '') === 'Delivered') return true;
        }
    }
    return false;
}

function app_review_save(PDO $db, array &$state, array $actor, array $body): void {
    if (!$db->inTransaction()) throw new LogicException('Saving a review requires a transaction.');
    if (($actor['role'] ?? '') !== 'Customer') app_fail('Only customers can review a purchased bag.', 403);
    $productId = app_product_id($body['productId'] ?? null);
    $product = null;
    foreach ($state['products'] as $candidate) if (app_id($candidate['id'], $productId)) $product = $candidate;
    if (!$product || !($product['active'] ?? true) || !empty($product['hidden']) || !empty($product['removed'])) app_fail('This bag is not available for reviews.', 404);
    $creator = null;
    foreach ($state['creators'] as $candidate) if (app_id($candidate['sellerId'], $product['sellerId'])) $creator = $candidate;
    if (!$creator || empty($creator['active']) || !empty($creator['hidden'])) app_fail('This shop is currently unavailable for reviews.', 404);
    if (!app_review_purchase($state, $actor, $productId)) app_fail('You can review this bag after your purchase is delivered.', 403);
    $rating = $body['rating'] ?? null;
    if (!is_int($rating) || $rating < 1 || $rating > 5) app_fail('Choose a rating from 1 to 5 stars.');
    $comment = trim(app_request_text($body['comment'] ?? '', 'Review'));
    if (str_contains($comment, "\0")) app_fail('Review cannot contain a null character.');
    if (mb_strlen($comment, 'UTF-8') < 10 || mb_strlen($comment, 'UTF-8') > 1000) app_fail('Write a review in 10–1000 characters.');
    $existing = null;
    foreach ($state['reviews'] ?? [] as $review) {
        if (app_id($review['customerId'], $actor['id']) && app_id($review['productId'], $productId)) $existing = $review;
    }
    $now = app_now();
    $id = $existing['id'] ?? 'REV-'.bin2hex(random_bytes(16));
    $createdAt = $existing['createdAt'] ?? $now;
    // The revision lock held by the caller serializes create/edit operations.
    $query = $db->prepare('INSERT INTO reviews (id, product_id, customer_id, author_name, rating, comment, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE author_name = VALUES(author_name), rating = VALUES(rating), comment = VALUES(comment), updated_at = VALUES(updated_at)');
    $query->execute([$id, $productId, $actor['id'], app_review_author($actor['name']), $rating, $comment, app_repo_time($createdAt), app_repo_time($now)]);
    app_log($state, $actor, $existing ? 'REVIEW_UPDATED' : 'REVIEW_CREATED', 'Saved a verified purchase review for '.$product['name'].'.');
}

/** Moderation has its own records so editing a review never restores it. */
function app_review_moderation_load(PDO $db): array {
    $result = [];
    foreach ($db->query('SELECT * FROM review_moderation ORDER BY review_id')->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $result[$row['review_id']] = ['hidden'=>(bool)$row['hidden'], 'moderationReason'=>$row['reason'], 'moderatedBy'=>(int)$row['updated_by'], 'moderatedAt'=>app_repo_iso($row['updated_at'])];
    }
    return $result;
}

function app_review_moderation_history(PDO $db): array {
    return array_map(static function (array $row): array {
        return ['id'=>$row['id'], 'reviewId'=>$row['review_id'], 'hidden'=>(bool)$row['hidden'], 'reason'=>$row['reason'], 'moderatedBy'=>(int)$row['moderated_by'], 'createdAt'=>app_repo_iso($row['created_at']), 'rating'=>(int)$row['review_rating'], 'comment'=>$row['review_comment']];
    }, $db->query('SELECT * FROM review_moderation_history ORDER BY sequence DESC')->fetchAll(PDO::FETCH_ASSOC));
}

function app_review_moderate(PDO $db, array &$state, array $actor, array $body): void {
    if (!$db->inTransaction()) throw new LogicException('Review moderation requires a transaction.');
    if (($actor['role'] ?? '') !== 'Administrator') app_fail('Only administrators can moderate reviews.', 403);
    $id = app_request_text($body['reviewId'] ?? '', 'Review reference');
    if (!preg_match('/^REV-[a-f0-9]{32}$/D', $id)) app_fail('Choose a valid review.');
    if (!is_bool($body['hidden'] ?? null)) app_fail('Choose whether to hide or restore this review.');
    $reason = trim(app_request_text($body['reason'] ?? '', 'Moderation reason'));
    if (str_contains($reason, "\0") || mb_strlen($reason, 'UTF-8') < 10 || mb_strlen($reason, 'UTF-8') > 500) app_fail('Enter a moderation reason in 10–500 characters.');
    $review = null;
    foreach ($state['reviews'] ?? [] as $candidate) if ($candidate['id'] === $id) $review = $candidate;
    if (!$review) app_fail('This review could not be found.', 404);
    $hidden = $body['hidden'];
    if ((bool)($review['hidden'] ?? false) === $hidden) app_fail($hidden ? 'This review is already hidden.' : 'This review is already visible.', 409);
    $now = app_repo_time(app_now());
    $save = $db->prepare('INSERT INTO review_moderation (review_id, hidden, reason, updated_by, updated_at) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE hidden=VALUES(hidden), reason=VALUES(reason), updated_by=VALUES(updated_by), updated_at=VALUES(updated_at)');
    $save->execute([$id, (int)$hidden, $reason, $actor['id'], $now]);
    $history = $db->prepare('INSERT INTO review_moderation_history (id, review_id, hidden, reason, moderated_by, created_at, review_rating, review_comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    $history->execute(['RM-'.bin2hex(random_bytes(16)), $id, (int)$hidden, $reason, $actor['id'], $now, $review['rating'], $review['comment']]);
    app_log($state, $actor, $hidden ? 'REVIEW_HIDDEN' : 'REVIEW_RESTORED', ($hidden ? 'Hid' : 'Restored').' review '.$id.'. Reason: '.$reason);
}
