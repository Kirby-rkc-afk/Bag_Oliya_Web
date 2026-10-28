<?php
declare(strict_types=1);

/**
 * ============================================================================
 * BAG'OLIYA — ORDER FULFILLMENT & LIFECYCLE ENGINE (includes/orders.php)
 * ============================================================================
 * Dito pinapatakbo ang buong order processing at inventory reservation rules:
 * 1. CHECKOUT VALIDATION: Server-side pricing check, stock availability, at anti-own-purchase.
 * 2. EXACT CENTS COMPUTATION: Integer cents arithmetic para maiwasan ang floating-point rounding errors.
 * 3. MULTI-VENDOR DISPATCH: 1-to-Many relational structure para bawat artisan ay sariling bayong lang ang i-fulfill.
 * 4. ATOMIC STOCK DEDUCTION: Nababawasan agad ang stock sa database pagka-place ng order.
 * 5. SAFE CANCELLATION: Ibabalik ang reserved stock sa imbentaryo kapag kinansela ang order.
 * 6. STATE TRANSITIONS: Strict progression: Pending → Packed → Shipped → Delivered.
 * ============================================================================
 */
function app_order_rows($value): array
{
    return is_array($value) ? array_values(array_filter($value, 'is_array')) : [];
}

function app_order_text($value): string
{
    return is_string($value) || is_numeric($value) ? trim((string) $value) : '';
}

function app_order_length(string $value): int
{
    if (function_exists('mb_strlen')) return mb_strlen($value, 'UTF-8');
    $length = preg_match_all('/./us', $value);
    return $length === false ? 0 : $length;
}

function app_order_required($value, string $label, int $minimum, int $maximum): string
{
    $text = app_order_text($value);
    $length = app_order_length($text);
    if ($length < $minimum || $length > $maximum) app_fail($label . ' must contain ' . $minimum . ' to ' . $maximum . ' characters.');
    return $text;
}

function app_order_index(array $rows, $id): int
{
    foreach ($rows as $index => $row) {
        if (is_array($row) && isset($row['id']) && app_id($row['id'], $id)) return $index;
    }
    return -1;
}

function app_order_status(array $items): string
{
    if (!$items) return 'Pending';
    $active = array_values(array_filter($items, function ($item) { return ($item['status'] ?? 'Pending') !== 'Cancelled'; }));
    if (!$active) return 'Cancelled';
    $statuses = array_column($active, 'status');
    if (count(array_filter($statuses, function ($status) { return $status !== 'Pending'; })) === 0) return 'Pending';
    if (count(array_filter($statuses, function ($status) { return $status !== 'Delivered'; })) === 0) return 'Delivered';
    foreach ($statuses as $status) if (in_array($status, ['Pending', 'Packed'], true)) return 'Processing';
    return 'Shipped';
}

function app_order_all_pending(array $order): bool
{
    $items = app_order_rows($order['items'] ?? []);
    if (!$items) return false;
    foreach ($items as $item) if (($item['status'] ?? '') !== 'Pending') return false;
    return true;
}

function app_validate_customer(array $customer): array
{
    $name = app_order_required($customer['name'] ?? '', 'Full name', 2, 100);
    $address = app_order_required($customer['address'] ?? '', 'Complete delivery address', 10, 500);
    $phone = app_order_text($customer['phone'] ?? '');
    $compactPhone = preg_replace('/[\s()\-]/u', '', $phone);
    if (!is_string($compactPhone) || !preg_match('/^(?:0|\+?63)9\d{9}$/D', $compactPhone)) app_fail('Enter a Philippine mobile number using 09XXXXXXXXX or +639XXXXXXXXX.');
    $email = app_order_text($customer['email'] ?? '');
    if ($email !== '' && (strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false)) app_fail('Enter a valid email address.');
    return ['name' => $name, 'email' => $email, 'phone' => $compactPhone, 'address' => $address];
}

function app_order_creator(array $state, array $actor): ?array
{
    foreach (app_order_rows($state['creators'] ?? []) as $creator) {
        if (isset($creator['userId']) && app_id($creator['userId'], $actor['id'] ?? null)) return $creator;
    }
    return null;
}

function app_order_visible(array $state, array $product): bool
{
    if (($product['active'] ?? true) === false || !empty($product['hidden']) || !empty($product['removed']) || ($product['status'] ?? '') === 'hidden') return false;
    foreach (app_order_rows($state['creators'] ?? []) as $creator) {
        if ((isset($product['creatorId']) && app_id($creator['id'] ?? null, $product['creatorId'])) || (isset($product['sellerId']) && app_id($creator['sellerId'] ?? null, $product['sellerId']))) {
            return ($creator['active'] ?? true) !== false && empty($creator['hidden']);
        }
    }
    return false;
}

function app_order_new_id(string $prefix): string
{
    return $prefix . '-' . bin2hex(random_bytes(12));
}

function app_order_client_id($value, string $prefix): string
{
    $id = app_order_text($value);
    if (!preg_match('/^' . preg_quote($prefix, '/') . '-[A-Za-z0-9_-]{1,100}$/D', $id)) app_fail('The record reference is invalid. Refresh and try again.');
    return $id;
}

function app_order_log(array &$state, array $actor, string $action, string $details): void
{
    $logs = app_order_rows($state['logs'] ?? []);
    array_unshift($logs, ['id' => app_order_new_id('LOG'), 'time' => app_now(), 'userId' => $actor['id'], 'user' => $actor['name'] ?? 'Account', 'action' => $action, 'details' => $details]);
    $state['logs'] = $logs;
}

function app_order_one(array $matches, string $message): array
{
    if (count($matches) !== 1) app_fail($message);
    return $matches[0];
}

function app_order_item_location(array $state, $orderId, $itemId): array
{
    $orderIndex = app_order_index($state['orders'] ?? [], $orderId);
    if ($orderIndex < 0) app_fail('That order could not be found.', 404);
    $itemIndex = app_order_index($state['orders'][$orderIndex]['items'] ?? [], $itemId);
    if ($itemIndex < 0) app_fail('That order item could not be found.', 404);
    return [$orderIndex, $itemIndex];
}

/**
 * Stock Restoration Helper
 * Kapag kinansela ang Pending/Packed item o na-resolve ng Admin ang dispute,
 * ligtas na ibinabalik ang reserved quantity pabalik sa products table minsan lamang
 * gamit ang `stockRestored` idempotent guard flag.
 */
function app_order_restore_stock(array &$state, array &$item): void
{
    if (!empty($item['stockRestored']) || ($item['stockReserved'] ?? true) === false || !in_array($item['status'] ?? '', ['Pending', 'Packed'], true)) return;
    $productIndex = app_order_index($state['products'] ?? [], $item['productId'] ?? null);
    if ($productIndex >= 0) $state['products'][$productIndex]['stock'] = max(0, (int) ($state['products'][$productIndex]['stock'] ?? 0)) + max(0, (int) ($item['quantity'] ?? 0));
    $item['stockRestored'] = true;
}

/**
 * Order Creation & Inventory Reservation Engine
 * Isinasagawa ang opisyal na pag-checkout ng mamimili:
 * 1. Role verification: Customer o Seller account lang ang pinapayagan.
 * 2. Delivery Validation: Philippine mobile number regex check (+639... / 09...).
 * 3. Product Integrity: Sinusuri sa database ang authoritative prices (hindi sa client input).
 * 4. Own-shop prevention: Bawal bilhin ng artisan ang sarili niyang produkto.
 * 5. Stock sufficiency: Kung kulang ang stock sa database, magtatapon ng error at hindi magtutuloy.
 * 6. Multi-vendor line items: Gumagawa ng hiwalay na sub-items na may 'sellerId' para sa bawat artisan.
 * 7. Stock deduction: Ibabawas ang quantity sa products table bago mag-commit.
 */
function app_order_create(array $state, array $submitted, array $actor): array
{
    if (!in_array($actor['role'] ?? '', ['Customer', 'Seller'], true)) app_fail('A Customer or Seller account is required to place an order.', 403);
    $added = [];
    foreach (app_order_rows($submitted['orders'] ?? []) as $candidate) {
        if (app_order_index($state['orders'] ?? [], $candidate['id'] ?? null) < 0) $added[] = $candidate;
    }
    $candidate = app_order_one($added, 'Submit one new order at a time.');
    $orderId = app_order_text($candidate['id'] ?? '');
    if (!preg_match('/^(?:DEMO-\d{10,16}|BO-\d{4}-[A-Za-z0-9-]{1,60})$/D', $orderId)) app_fail('The order reference is invalid. Refresh checkout and try again.');
    $customer = app_validate_customer(is_array($candidate['customer'] ?? null) ? $candidate['customer'] : []);
    $payment = app_order_text($candidate['payment'] ?? '');
    if (!in_array($payment, ['Cash on delivery', 'Simulated card'], true)) app_fail('Choose Cash on delivery or Simulated card.');
    $requested = [];
    foreach (app_order_rows($candidate['items'] ?? []) as $line) {
        $productId = $line['productId'] ?? null;
        $quantity = $line['quantity'] ?? null;
        if ((!is_int($productId) && !is_string($productId)) || !preg_match('/^[1-9]\d*$/D', (string) $productId)) app_fail('Choose a valid product for your order.');
        if ((!is_int($quantity) && !is_string($quantity)) || !preg_match('/^[1-9]\d*$/D', (string) $quantity) || strlen((string) $quantity) > 9) app_fail('Order quantities must be positive whole numbers.');
        $key = (string) $productId;
        $requested[$key] = ($requested[$key] ?? 0) + (int) $quantity;
    }
    if (!$requested) app_fail('Your shopping bag is empty.');
    $ownShop = app_order_creator($state, $actor);
    $items = [];
    $reservations = [];
    $totalCents = 0;
    // orders.total and order_items.unit_price use DECIMAL(12,2): ten whole
    // digits and two cents digits. Keep every comparison exact in cents.
    $maximumTotalCents = 999999999999;
    foreach ($requested as $productId => $quantity) {
        $productIndex = app_order_index($state['products'] ?? [], $productId);
        if ($productIndex < 0) app_fail('A product is no longer available. Review your shopping bag.');
        $product = $state['products'][$productIndex];
        if (!app_order_visible($state, $product)) app_fail('A product is currently unavailable. Review your shopping bag.');
        if ($ownShop && app_id($ownShop['sellerId'] ?? null, $product['sellerId'] ?? null)) app_fail('You cannot purchase products from your own shop.');
        $stock = max(0, (int) ($product['stock'] ?? 0));
        if ($quantity > $stock) app_fail(($product['name'] ?? 'This product') . ' has only ' . $stock . ' available. Review your bag.');
        $price = (float) ($product['price'] ?? 0);
        $salePrice = (float) ($product['salePrice'] ?? 0);
        if ($salePrice > 0 && $salePrice < $price) $price = $salePrice;
        if (!is_finite($price) || $price <= 0) app_fail('A product price is unavailable. Review your bag.');
        $unitCents = (int) round($price * 100);
        if ($unitCents <= 0 || $unitCents > intdiv(PHP_INT_MAX, max(1, $quantity))) app_fail('The order value is invalid.');
        $lineCents = $unitCents * $quantity;
        if ($lineCents > $maximumTotalCents - $totalCents) app_fail('This order exceeds the supported total. Reduce the quantity before trying again.');
        $totalCents += $lineCents;
        $items[] = ['id' => $orderId . '-ITEM-' . (count($items) + 1), 'productId' => $product['id'], 'sellerId' => $product['sellerId'], 'name' => $product['name'], 'quantity' => $quantity, 'unitPrice' => $unitCents / 100, 'status' => 'Pending', 'stockReserved' => true, 'stockRestored' => false];
        $reservations[$productIndex] = $quantity;
    }
    // Reserve only after every line and the complete total have been validated.
    foreach ($reservations as $productIndex => $quantity) $state['products'][$productIndex]['stock'] -= $quantity;
    $now = app_now();
    $order = ['id' => $orderId, 'customerId' => $actor['id'], 'date' => (new DateTimeImmutable($now))->setTimezone(new DateTimeZone('Asia/Shanghai'))->format('Y-m-d'), 'createdAt' => $now, 'status' => 'Pending', 'payment' => $payment, 'total' => $totalCents / 100, 'customer' => $customer, 'items' => $items];
    $state['orders'] = app_order_rows($state['orders'] ?? []);
    array_unshift($state['orders'], $order);
    app_order_log($state, $actor, 'ORDER_CREATED', $orderId . ': ' . count($items) . ' order lines created; item prices and stock checked by the server.');
    return $state;
}

function app_order_cancel(array $state, array $submitted, array $actor): array
{
    if (!in_array($actor['role'] ?? '', ['Customer', 'Seller'], true)) app_fail('Only the buyer can cancel an order.', 403);
    $matches = [];
    foreach (app_order_rows($submitted['orders'] ?? []) as $candidate) {
        $index = app_order_index($state['orders'] ?? [], $candidate['id'] ?? null);
        if ($index >= 0 && ($state['orders'][$index]['status'] ?? '') !== 'Cancelled' && ($candidate['status'] ?? '') === 'Cancelled') $matches[] = [$index, $candidate];
    }
    list($index) = app_order_one($matches, 'Choose one Pending order to cancel.');
    $order = $state['orders'][$index];
    if (!app_id($order['customerId'] ?? null, $actor['id'])) app_fail('You can cancel only your own order.', 403);
    if (!app_order_all_pending($order)) app_fail('An order can be cancelled only while every item is Pending.');
    foreach ($order['items'] as &$item) {
        app_order_restore_stock($state, $item);
        $item['status'] = 'Cancelled';
        $item['updatedAt'] = app_now();
    }
    unset($item);
    $order['status'] = app_order_status($order['items']);
    $state['orders'][$index] = $order;
    app_order_log($state, $actor, 'ORDER_CANCELLED', $order['id'] . ': buyer cancelled all Pending items; reserved stock restored once.');
    return $state;
}

function app_order_delivery(array $state, array $submitted, array $actor): array
{
    if (!in_array($actor['role'] ?? '', ['Customer', 'Seller'], true)) app_fail('Only the buyer can edit delivery details.', 403);
    $matches = [];
    foreach (app_order_rows($submitted['orders'] ?? []) as $candidate) {
        $index = app_order_index($state['orders'] ?? [], $candidate['id'] ?? null);
        if ($index < 0) continue;
        foreach (['name', 'phone', 'address'] as $key) {
            if (($candidate['customer'][$key] ?? '') !== ($state['orders'][$index]['customer'][$key] ?? '')) { $matches[] = [$index, $candidate]; break; }
        }
    }
    list($index, $candidate) = app_order_one($matches, 'Choose one order to update its delivery details.');
    $order = $state['orders'][$index];
    if (!app_id($order['customerId'] ?? null, $actor['id'])) app_fail('You can edit delivery details only for your own order.', 403);
    if (!app_order_all_pending($order)) app_fail('Delivery details are fixed once any item leaves Pending.');
    $input = is_array($candidate['customer'] ?? null) ? $candidate['customer'] : [];
    $input['email'] = $order['customer']['email'] ?? '';
    $order['customer'] = array_merge($order['customer'] ?? [], app_validate_customer($input));
    $state['orders'][$index] = $order;
    app_order_log($state, $actor, 'ORDER_DELIVERY_UPDATED', $order['id'] . ': buyer updated delivery details while every item was Pending.');
    return $state;
}

/**
 * Order Item Fulfillment Progression
 * Pinapayagan ang artisan seller na i-advance ang status ng item sa kanilang tindahan:
 * - Ownership check: Bawal galawin ng isang artisan ang order item ng ibang tindahan.
 * - Workflow progression: Mahigpit na sumusunod sa Pending → Packed → Shipped → Delivered.
 * - Auto-aggregates parent order status: Kapag nai-ship na ang lahat ng items, nagiging 'Shipped' ang order.
 */
function app_order_advance(array $state, array $submitted, array $actor, string $next): array
{
    if (($actor['role'] ?? '') !== 'Seller') app_fail('Only the owning seller can fulfill an order item.', 403);
    $creator = app_order_creator($state, $actor);
    if (!$creator) app_fail('Your seller shop could not be found.', 403);
    $matches = [];
    foreach (app_order_rows($submitted['orders'] ?? []) as $candidate) {
        $orderIndex = app_order_index($state['orders'] ?? [], $candidate['id'] ?? null);
        if ($orderIndex < 0) continue;
        foreach (app_order_rows($candidate['items'] ?? []) as $line) {
            $itemIndex = app_order_index($state['orders'][$orderIndex]['items'] ?? [], $line['id'] ?? null);
            if ($itemIndex >= 0 && ($line['status'] ?? '') === $next && ($state['orders'][$orderIndex]['items'][$itemIndex]['status'] ?? '') !== $next) $matches[] = [$orderIndex, $itemIndex];
        }
    }
    list($orderIndex, $itemIndex) = app_order_one($matches, 'Choose one order item for its next fulfillment step.');
    $order = $state['orders'][$orderIndex];
    $item = $order['items'][$itemIndex];
    if (!app_id($item['sellerId'] ?? null, $creator['sellerId'])) app_fail('You can fulfill only items belonging to your shop.', 403);
    $steps = ['Pending' => 'Packed', 'Packed' => 'Shipped', 'Shipped' => 'Delivered'];
    if (($steps[$item['status'] ?? ''] ?? null) !== $next) app_fail('Follow Pending → Packed → Shipped → Delivered. Finished or cancelled items cannot advance.');
    $old = $item['status'];
    $item['status'] = $next;
    $item['updatedAt'] = app_now();
    $order['items'][$itemIndex] = $item;
    $order['status'] = app_order_status($order['items']);
    $state['orders'][$orderIndex] = $order;
    app_order_log($state, $actor, 'ORDER_ITEM_' . strtoupper($next), $order['id'] . ' / ' . $item['name'] . ': ' . $old . ' → ' . $next . '.');
    return $state;
}

function app_order_issue_create(array $state, array $submitted, array $actor): array
{
    if (!in_array($actor['role'] ?? '', ['Customer', 'Seller'], true)) app_fail('Only the buyer or owning seller can report an issue.', 403);
    $added = [];
    foreach (app_order_rows($submitted['issues'] ?? []) as $candidate) if (app_order_index($state['issues'] ?? [], $candidate['id'] ?? null) < 0) $added[] = $candidate;
    $candidate = app_order_one($added, 'Report one order item at a time.');
    $id = app_order_client_id($candidate['id'] ?? '', 'ISSUE');
    list($orderIndex, $itemIndex) = app_order_item_location($state, $candidate['orderId'] ?? null, $candidate['itemId'] ?? null);
    $order = $state['orders'][$orderIndex];
    $item = $order['items'][$itemIndex];
    $creator = app_order_creator($state, $actor);
    $buyer = app_id($order['customerId'] ?? null, $actor['id']);
    $seller = ($actor['role'] ?? '') === 'Seller' && $creator && app_id($item['sellerId'] ?? null, $creator['sellerId'] ?? null);
    if (!$buyer && !$seller) app_fail('You can report only an item that belongs to you as buyer or seller.', 403);
    $reporterRole = $seller && (!$buyer || ($candidate['reporterRole'] ?? '') === 'Seller') ? 'Seller' : 'Customer';
    $types = ['Item not received' => 'not_received', 'Damaged item' => 'damaged', 'Wrong item' => 'wrong_item', 'Seller not responding' => 'seller_not_responding', 'Other' => 'other'];
    $type = app_order_text($candidate['type'] ?? '');
    if (!isset($types[$type])) app_fail('Choose a valid issue type.');
    $description = app_order_required($candidate['description'] ?? '', 'Issue description', 20, 500);
    foreach (app_order_rows($state['issues'] ?? []) as $issue) {
        if (empty($issue['deletedAt']) && app_id($issue['orderId'] ?? null, $order['id']) && app_id($issue['itemId'] ?? null, $item['id']) && ($issue['status'] ?? '') !== 'Resolved') app_fail('An open issue already exists for this item. Follow its updates instead.');
    }
    $issue = ['id' => $id, 'orderId' => $order['id'], 'itemId' => $item['id'], 'customerId' => $order['customerId'], 'sellerId' => $item['sellerId'], 'reporterRole' => $reporterRole, 'reporterName' => $actor['name'] ?? $reporterRole, 'reportedBy' => $actor['id'], 'type' => $type, 'typeCode' => $types[$type], 'description' => $description, 'status' => 'Open', 'createdAt' => app_now(), 'responses' => [], 'resolutionNote' => '', 'resolutionAction' => '', 'resolvedAt' => '', 'resolvedBy' => null];
    $state['issues'] = app_order_rows($state['issues'] ?? []);
    array_unshift($state['issues'], $issue);
    app_order_log($state, $actor, 'ORDER_ISSUE_REPORTED', $id . ' / ' . $order['id'] . ': ' . $type . ' reported by ' . strtolower($reporterRole) . '.');
    return $state;
}

function app_order_issue_update(array $state, array $submitted, array $actor): array
{
    if (($actor['role'] ?? '') !== 'Customer') app_fail('Only a Customer can edit their own issue report.', 403);
    $matches = [];
    foreach (app_order_rows($submitted['issues'] ?? []) as $candidate) {
        $index = app_order_index($state['issues'] ?? [], $candidate['id'] ?? null);
        if ($index >= 0 && (($candidate['type'] ?? '') !== ($state['issues'][$index]['type'] ?? '') || ($candidate['description'] ?? '') !== ($state['issues'][$index]['description'] ?? ''))) $matches[] = [$index, $candidate];
    }
    list($index, $candidate) = app_order_one($matches, 'Choose one issue report to update.');
    $issue = $state['issues'][$index];
    if (!app_id($issue['customerId'] ?? null, $actor['id']) || ($issue['reporterRole'] ?? 'Customer') !== 'Customer' || !app_id($issue['reportedBy'] ?? $issue['customerId'] ?? null, $actor['id'])) app_fail('You can edit only an issue you reported for your own order.', 403);
    if (!empty($issue['deletedAt']) || ($issue['status'] ?? '') !== 'Open') app_fail('Only an open, unarchived issue report can be edited.');
    list($orderIndex) = app_order_item_location($state, $issue['orderId'], $issue['itemId']);
    if (!app_id($state['orders'][$orderIndex]['customerId'] ?? null, $actor['id'])) app_fail('You can edit only an issue for your own order.', 403);
    $types = ['Item not received' => 'not_received', 'Damaged item' => 'damaged', 'Wrong item' => 'wrong_item', 'Seller not responding' => 'seller_not_responding', 'Other' => 'other'];
    $type = app_order_text($candidate['type'] ?? '');
    if (!isset($types[$type])) app_fail('Choose a valid issue type.');
    $description = app_order_required($candidate['description'] ?? '', 'Issue description', 20, 500);
    if ($type === ($issue['type'] ?? '') && $description === ($issue['description'] ?? '')) app_fail('Change the issue type or description before saving.');
    $history = app_order_rows($issue['editHistory'] ?? []);
    $history[] = ['type' => $issue['type'], 'description' => $issue['description'], 'editedAt' => $issue['editedAt'] ?? $issue['createdAt'] ?? '', 'editedBy' => $issue['editedBy'] ?? $issue['reportedBy'] ?? $issue['customerId']];
    $state['issues'][$index] = array_merge($issue, ['type' => $type, 'typeCode' => $types[$type], 'description' => $description, 'editHistory' => $history, 'editedAt' => app_now(), 'editedBy' => $actor['id']]);
    app_order_log($state, $actor, 'ORDER_ISSUE_UPDATED', $issue['id'] . ' / ' . $issue['orderId'] . ': Customer edited their report; the previous version was retained.');
    return $state;
}

function app_order_issue_delete(array $state, array $submitted, array $actor): array
{
    if (!in_array($actor['role'] ?? '', ['Administrator', 'Admin'], true)) app_fail('Only an Administrator can archive an issue.', 403);
    $matches = [];
    foreach (app_order_rows($submitted['issues'] ?? []) as $candidate) {
        $index = app_order_index($state['issues'] ?? [], $candidate['id'] ?? null);
        if ($index >= 0 && (($candidate['deletedAt'] ?? '') !== ($state['issues'][$index]['deletedAt'] ?? '') || ($candidate['deletionReason'] ?? '') !== ($state['issues'][$index]['deletionReason'] ?? ''))) $matches[] = [$index, $candidate];
    }
    list($index, $candidate) = app_order_one($matches, 'Choose one issue to archive.');
    $issue = $state['issues'][$index];
    if (!empty($issue['deletedAt'])) app_fail('This issue has already been archived.');
    $reason = app_order_required($candidate['deletionReason'] ?? '', 'Issue archive reason', 1, 500);
    $state['issues'][$index] = array_merge($issue, ['deletedAt' => app_now(), 'deletedBy' => $actor['id'], 'deletionReason' => $reason]);
    app_order_log($state, $actor, 'ORDER_ISSUE_DELETED', $issue['id'] . ' / ' . $issue['orderId'] . ': issue archived; report and resolution history retained. Reason: ' . $reason);
    return $state;
}

function app_order_issue_reply(array $state, array $submitted, array $actor): array
{
    if (($actor['role'] ?? '') !== 'Seller') app_fail('Only the owning seller can reply to an issue.', 403);
    $creator = app_order_creator($state, $actor);
    if (!$creator) app_fail('Your seller shop could not be found.', 403);
    $matches = [];
    foreach (app_order_rows($submitted['issues'] ?? []) as $candidate) {
        $index = app_order_index($state['issues'] ?? [], $candidate['id'] ?? null);
        if ($index < 0) continue;
        foreach (app_order_rows($candidate['responses'] ?? []) as $response) {
            if (app_order_index($state['issues'][$index]['responses'] ?? [], $response['id'] ?? null) < 0) $matches[] = [$index, $response];
        }
    }
    list($index, $response) = app_order_one($matches, 'Send one issue reply at a time.');
    $issue = $state['issues'][$index];
    if (!empty($issue['deletedAt'])) app_fail('Archived issues are read-only.');
    list($orderIndex, $itemIndex) = app_order_item_location($state, $issue['orderId'], $issue['itemId']);
    $item = $state['orders'][$orderIndex]['items'][$itemIndex];
    if (!app_id($item['sellerId'] ?? null, $creator['sellerId']) || !app_id($issue['sellerId'] ?? null, $creator['sellerId'])) app_fail('You can reply only to issues about your own items.', 403);
    if (($issue['status'] ?? '') !== 'Open') app_fail('This issue has already been resolved.');
    $message = app_order_required($response['message'] ?? '', 'Seller reply', 1, 500);
    $issue['responses'] = app_order_rows($issue['responses'] ?? []);
    $issue['responses'][] = ['id' => app_order_new_id('REPLY'), 'authorRole' => 'Seller', 'sellerId' => $creator['sellerId'], 'authorName' => $actor['name'] ?? 'Seller', 'message' => $message, 'createdAt' => app_now()];
    $state['issues'][$index] = $issue;
    app_order_log($state, $actor, 'ISSUE_REPLIED', $issue['id'] . ' / ' . $issue['orderId'] . ': owning seller replied.');
    return $state;
}

function app_order_issue_resolve(array $state, array $submitted, array $actor): array
{
    if (!in_array($actor['role'] ?? '', ['Administrator', 'Admin'], true)) app_fail('Only an Administrator can resolve an order issue.', 403);
    $matches = [];
    foreach (app_order_rows($submitted['issues'] ?? []) as $candidate) {
        $index = app_order_index($state['issues'] ?? [], $candidate['id'] ?? null);
        if ($index >= 0 && ($state['issues'][$index]['status'] ?? '') === 'Open' && ($candidate['status'] ?? '') === 'Resolved') $matches[] = [$index, $candidate];
    }
    list($index, $candidate) = app_order_one($matches, 'Choose one open issue to resolve.');
    $issue = $state['issues'][$index];
    if (!empty($issue['deletedAt'])) app_fail('Archived issues are read-only.');
    $action = app_order_text($candidate['resolutionAction'] ?? '');
    if (!in_array($action, ['cancel-item', 'mark-delivered', 'no-change'], true)) app_fail('Choose a valid issue resolution action.');
    $note = app_order_required($candidate['resolutionNote'] ?? '', 'Administrator resolution note', 1, 500);
    list($orderIndex, $itemIndex) = app_order_item_location($state, $issue['orderId'], $issue['itemId']);
    $order = $state['orders'][$orderIndex];
    $item = $order['items'][$itemIndex];
    if ($action !== 'no-change' && ($item['status'] ?? '') === 'Cancelled') app_fail('A cancelled item cannot change status. Resolve without changing its status.');
    $now = app_now();
    if ($action === 'cancel-item') {
        app_order_restore_stock($state, $item);
        $item['status'] = 'Cancelled';
        $item['updatedAt'] = $now;
    } elseif ($action === 'mark-delivered') {
        $item['status'] = 'Delivered';
        $item['updatedAt'] = $now;
    }
    $order['items'][$itemIndex] = $item;
    $order['status'] = app_order_status($order['items']);
    $state['orders'][$orderIndex] = $order;
    $state['issues'][$index] = array_merge($issue, ['status' => 'Resolved', 'resolutionAction' => $action, 'resolutionNote' => $note, 'resolvedBy' => $actor['id'], 'resolvedAt' => $now]);
    app_order_log($state, $actor, 'ORDER_ISSUE_RESOLVED', $issue['id'] . ' / ' . $order['id'] . ' / ' . $item['name'] . ': ' . $action . '. Note: ' . $note);
    return $state;
}

function app_order_command(array $state, array $submitted, array $actor, string $action): array
{
    if (!isset($actor['id']) || ($actor['status'] ?? 'Active') === 'Disabled') app_fail('Sign in with an active account to continue.', 403);
    switch ($action) {
        case 'ORDER_CREATED': return app_order_create($state, $submitted, $actor);
        case 'ORDER_CANCELLED': return app_order_cancel($state, $submitted, $actor);
        case 'ORDER_DELIVERY_UPDATED': return app_order_delivery($state, $submitted, $actor);
        case 'ORDER_ITEM_PACKED': return app_order_advance($state, $submitted, $actor, 'Packed');
        case 'ORDER_ITEM_SHIPPED': return app_order_advance($state, $submitted, $actor, 'Shipped');
        case 'ORDER_ITEM_DELIVERED': return app_order_advance($state, $submitted, $actor, 'Delivered');
        case 'ORDER_ISSUE_REPORTED': return app_order_issue_create($state, $submitted, $actor);
        case 'ORDER_ISSUE_UPDATED': return app_order_issue_update($state, $submitted, $actor);
        case 'ORDER_ISSUE_DELETED': return app_order_issue_delete($state, $submitted, $actor);
        case 'ISSUE_REPLIED': return app_order_issue_reply($state, $submitted, $actor);
        case 'ORDER_ISSUE_RESOLVED': return app_order_issue_resolve($state, $submitted, $actor);
        default: app_fail('This order action is not supported.', 422);
    }
    return $state;
}
