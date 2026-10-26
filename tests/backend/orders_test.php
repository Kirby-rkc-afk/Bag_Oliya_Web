<?php
declare(strict_types=1);

// Pure server-service fixtures. These tests do not connect to a database.
if (!function_exists('app_fail')) {
    function app_fail(string $message, int $status = 422): void { throw new RuntimeException($message, $status); }
    function app_id($left, $right): bool { return $left !== null && $right !== null && (string) $left === (string) $right; }
    function app_now(): string { return '2026-10-23T12:00:00+08:00'; }
}
require_once dirname(__DIR__, 2) . '/includes/orders.php';

function orders_fixture(): array
{
    return [
        'users' => [], 'logs' => [], 'issues' => [],
        'creators' => [
            ['id' => 1, 'userId' => 2, 'sellerId' => 'seller-1', 'name' => 'Lina', 'active' => true],
            ['id' => 2, 'userId' => 5, 'sellerId' => 'seller-2', 'name' => 'Elena', 'active' => true],
        ],
        'products' => [
            ['id' => 1, 'creatorId' => 1, 'sellerId' => 'seller-1', 'name' => 'Isla Abaca Tote', 'price' => 1200, 'salePrice' => 1000, 'stock' => 12, 'active' => true],
            ['id' => 2, 'creatorId' => 2, 'sellerId' => 'seller-2', 'name' => 'Sinta Rattan Crossbody', 'price' => 1850, 'stock' => 8, 'active' => true],
        ],
        'orders' => [[
            'id' => 'BO-2026-1001', 'customerId' => 1, 'status' => 'Pending', 'total' => 4250,
            'customer' => ['name' => 'Maria Santos', 'email' => 'maria@example.com', 'phone' => '09171234567', 'address' => '123 Mabini Street, Quezon City'],
            'items' => [
                ['id' => 'BO-2026-1001-item-1', 'productId' => 1, 'sellerId' => 'seller-1', 'name' => 'Isla Abaca Tote', 'quantity' => 2, 'unitPrice' => 1200, 'status' => 'Pending', 'stockReserved' => true, 'stockRestored' => false],
                ['id' => 'BO-2026-1001-item-2', 'productId' => 2, 'sellerId' => 'seller-2', 'name' => 'Sinta Rattan Crossbody', 'quantity' => 1, 'unitPrice' => 1850, 'status' => 'Pending', 'stockReserved' => true, 'stockRestored' => false],
            ],
        ]],
    ];
}
function orders_assert($actual, $expected, string $message): void
{
    if ($actual !== $expected) throw new RuntimeException($message . ': expected ' . json_encode($expected) . ', got ' . json_encode($actual));
}
function orders_reject(callable $command, string $message): void
{
    try { $command(); } catch (RuntimeException $error) { return; }
    throw new RuntimeException($message);
}

$buyer = ['id' => 1, 'name' => 'Maria Santos', 'role' => 'Customer', 'status' => 'Active'];
$seller = ['id' => 2, 'name' => 'Lina', 'role' => 'Seller', 'status' => 'Active'];
$otherSeller = ['id' => 5, 'name' => 'Elena', 'role' => 'Seller', 'status' => 'Active'];
$admin = ['id' => 3, 'name' => 'Alex', 'role' => 'Administrator', 'status' => 'Active'];

$state = orders_fixture();
$submitted = $state;
$submitted['orders'][] = ['id' => 'DEMO-1792713600000', 'total' => 1, 'customerId' => 999, 'payment' => 'Cash on delivery', 'customer' => $state['orders'][0]['customer'], 'items' => [
    ['productId' => 1, 'quantity' => 2, 'unitPrice' => 1, 'name' => 'Tampered', 'sellerId' => 'seller-2', 'status' => 'Delivered'],
    ['productId' => 2, 'quantity' => 1, 'unitPrice' => 1],
]];
$created = app_order_command($state, $submitted, $buyer, 'ORDER_CREATED');
orders_assert($created['orders'][0]['total'], 3850, 'Checkout must calculate two sale-price totes and one crossbody');
orders_assert($created['orders'][0]['customerId'], 1, 'Checkout buyer comes from the session');
orders_assert($created['orders'][0]['items'][0]['unitPrice'], 1000, 'Checkout uses the current server sale price');
orders_assert($created['orders'][0]['items'][0]['sellerId'], 'seller-1', 'Checkout derives the true seller');
orders_assert($created['orders'][0]['items'][0]['status'], 'Pending', 'Checkout starts items Pending');
orders_assert($created['products'][0]['stock'], 10, 'Checkout reserves two totes');
orders_assert($created['products'][1]['stock'], 7, 'Checkout reserves one crossbody');
orders_assert($created['orders'][1]['items'][0]['unitPrice'], 1200, 'Earlier price snapshots stay unchanged');
orders_reject(function () use ($state, $submitted, $seller) { app_order_command($state, $submitted, $seller, 'ORDER_CREATED'); }, 'Seller must not purchase own product');
$hidden = $state; $hidden['products'][0]['hidden'] = true;
orders_reject(function () use ($hidden, $submitted, $buyer) { app_order_command($hidden, $submitted, $buyer, 'ORDER_CREATED'); }, 'Hidden products must not be purchased');

$maximum = orders_fixture();
$maximum['products'][0]['price'] = 999999999;
$maximum['products'][0]['salePrice'] = null;
$maximum['products'][0]['stock'] = 10;
$maximum['products'][1]['price'] = 9.99;
$maximum['products'][1]['stock'] = 1;
$maximumSubmission = $maximum;
$maximumSubmission['orders'][] = ['id'=>'BO-2026-MAXIMUM', 'payment'=>'Cash on delivery', 'customer'=>$maximum['orders'][0]['customer'], 'items'=>[['productId'=>1,'quantity'=>10],['productId'=>2,'quantity'=>1]]];
$maximumCreated = app_order_command($maximum, $maximumSubmission, $buyer, 'ORDER_CREATED');
orders_assert((int)round($maximumCreated['orders'][0]['total'] * 100), 999999999999, 'Maximum DECIMAL(12,2) order total must retain exact cents');
orders_assert($maximumCreated['products'][0]['stock'], 0, 'Maximum-value order reserves first line stock');
orders_assert($maximumCreated['products'][1]['stock'], 0, 'Maximum-value order reserves second line stock');
$overMaximum = $maximum;
$overMaximum['products'][1]['price'] = 10;
$beforeOverflow = $overMaximum;
orders_reject(fn()=>app_order_command($overMaximum, $maximumSubmission, $buyer, 'ORDER_CREATED'), 'One cent above storage precision must be rejected');
orders_assert($overMaximum, $beforeOverflow, 'Rejected maximum-value checkout must retain input stock and orders');

$submitted = $state; $submitted['orders'][0]['status'] = 'Cancelled';
$cancelled = app_order_command($state, $submitted, $buyer, 'ORDER_CANCELLED');
orders_assert($cancelled['products'][0]['stock'], 14, 'Buyer cancellation restores two reserved totes');
orders_assert($cancelled['products'][1]['stock'], 9, 'Buyer cancellation restores one reserved crossbody');
orders_assert($cancelled['orders'][0]['status'], 'Cancelled', 'Cancellation derives overall status');
orders_reject(function () use ($cancelled, $submitted, $buyer) { app_order_command($cancelled, $submitted, $buyer, 'ORDER_CANCELLED'); }, 'Cancellation cannot be repeated to create stock');

$submitted = $state; $submitted['orders'][0]['items'][0]['status'] = 'Packed';
$packed = app_order_command($state, $submitted, $seller, 'ORDER_ITEM_PACKED');
orders_assert($packed['orders'][0]['status'], 'Processing', 'Mixed Packed/Pending lines aggregate to Processing');
orders_assert($packed['orders'][0]['items'][1]['status'], 'Pending', 'Seller cannot change another shop line indirectly');
orders_reject(function () use ($state, $submitted, $otherSeller) { app_order_command($state, $submitted, $otherSeller, 'ORDER_ITEM_PACKED'); }, 'Wrong seller must not fulfill a line');
orders_reject(function () use ($state, $submitted, $admin) { app_order_command($state, $submitted, $admin, 'ORDER_ITEM_PACKED'); }, 'Administrator has no routine fulfillment permission');
$cancelPacked = $packed; $cancelPacked['orders'][0]['status'] = 'Cancelled';
orders_reject(function () use ($packed, $cancelPacked, $buyer) { app_order_command($packed, $cancelPacked, $buyer, 'ORDER_CANCELLED'); }, 'Buyer cancellation requires every item Pending');

$submitted = $state; $submitted['issues'] = [[
    'id' => 'ISSUE-test-1', 'orderId' => 'BO-2026-1001', 'itemId' => 'BO-2026-1001-item-1', 'type' => 'Other',
    'description' => 'Please confirm the planned packing and dispatch date.', 'reporterRole' => 'Customer', 'reporterName' => 'Forged', 'customerId' => 999,
]];
$reported = app_order_command($state, $submitted, $buyer, 'ORDER_ISSUE_REPORTED');
orders_assert($reported['issues'][0]['customerId'], 1, 'Issue owner comes from the order');
orders_assert($reported['issues'][0]['reporterName'], 'Maria Santos', 'Issue reporter comes from the session');
$duplicate = $reported; $duplicate['issues'][] = array_merge($reported['issues'][0], ['id' => 'ISSUE-test-2']);
orders_reject(function () use ($reported, $duplicate, $seller) { app_order_command($reported, $duplicate, $seller, 'ORDER_ISSUE_REPORTED'); }, 'One open issue per line applies across buyer and seller');
$resolved = $reported;
$resolved['issues'][0]['status'] = 'Resolved'; $resolved['issues'][0]['resolutionAction'] = 'cancel-item'; $resolved['issues'][0]['resolutionNote'] = 'The buyer and seller agreed to cancel this unshipped item.';
$result = app_order_command($reported, $resolved, $admin, 'ORDER_ISSUE_RESOLVED');
orders_assert($result['products'][0]['stock'], 14, 'Unshipped issue cancellation restores reserved stock');
orders_assert($result['orders'][0]['items'][0]['status'], 'Cancelled', 'Admin resolution affects the reported line');
orders_assert($result['orders'][0]['items'][1]['status'], 'Pending', 'Admin resolution preserves unrelated lines');
orders_assert($result['orders'][0]['status'], 'Pending', 'Remaining Pending line determines overall status');
orders_assert($result['issues'][0]['resolvedBy'], 3, 'Resolution records the real administrator');
$shipped = $reported; $shipped['orders'][0]['items'][0]['status'] = 'Shipped';
$shippedResult = app_order_command($shipped, $resolved, $admin, 'ORDER_ISSUE_RESOLVED');
orders_assert($shippedResult['products'][0]['stock'], 12, 'Dispatched goods do not automatically return to stock');

$editable = $reported;
$editable['issues'][0]['responses'] = [['id' => 'REPLY-history', 'authorRole' => 'Seller', 'sellerId' => 'seller-1', 'authorName' => 'Lina', 'message' => 'Checking the dispatch date.', 'createdAt' => '2026-10-23T11:00:00+08:00']];
$edit = $editable;
$edit['issues'][0] = array_merge($edit['issues'][0], ['type' => 'Damaged item', 'description' => 'The handle stitching appears loose; please help confirm a replacement.', 'customerId' => 999, 'reportedBy' => 5, 'reporterRole' => 'Seller', 'orderId' => 'BO-forged', 'itemId' => 'forged', 'responses' => [], 'status' => 'Resolved', 'resolutionNote' => 'Forged resolution', 'editHistory' => [], 'editedAt' => '1900-01-01', 'editedBy' => 999]);
$edit['products'][0]['stock'] = 999; $edit['orders'][0]['items'][0]['status'] = 'Cancelled';
$edited = app_order_command($editable, $edit, $buyer, 'ORDER_ISSUE_UPDATED');
orders_assert($edited['issues'][0]['type'], 'Damaged item', 'Customer can update the issue type');
orders_assert($edited['issues'][0]['typeCode'], 'damaged', 'Issue type code comes from the server');
orders_assert($edited['issues'][0]['editedAt'], '2026-10-23T12:00:00+08:00', 'Edit time comes from the server');
orders_assert($edited['issues'][0]['editedBy'], 1, 'Edit actor comes from the session');
orders_assert($edited['issues'][0]['editHistory'], [['type' => 'Other', 'description' => 'Please confirm the planned packing and dispatch date.', 'editedAt' => '2026-10-23T12:00:00+08:00', 'editedBy' => 1]], 'Previous report version is preserved');
orders_assert($edited['issues'][0]['customerId'], 1, 'Issue edit cannot transfer ownership');
orders_assert($edited['issues'][0]['reportedBy'], 1, 'Issue edit cannot change the reporter');
orders_assert($edited['issues'][0]['orderId'], 'BO-2026-1001', 'Issue edit cannot move the report');
orders_assert($edited['issues'][0]['status'], 'Open', 'Issue edit cannot resolve the report');
orders_assert($edited['issues'][0]['resolutionNote'], '', 'Issue edit cannot forge resolution');
orders_assert($edited['issues'][0]['responses'][0]['message'], 'Checking the dispatch date.', 'Issue edit preserves seller replies');
orders_assert($edited['products'][0]['stock'], 12, 'Issue edit cannot change stock');
orders_assert($edited['orders'][0]['items'][0]['status'], 'Pending', 'Issue edit cannot change fulfillment');
orders_assert($edited['logs'][0]['action'], 'ORDER_ISSUE_UPDATED', 'Issue edit records an audit event');
orders_reject(function () use ($editable, $edit, $seller) { app_order_command($editable, $edit, $seller, 'ORDER_ISSUE_UPDATED'); }, 'Seller cannot edit a Customer report');
orders_reject(function () use ($editable, $edit, $admin) { app_order_command($editable, $edit, $admin, 'ORDER_ISSUE_UPDATED'); }, 'Admin cannot rewrite a Customer report');
$otherBuyer = ['id' => 4, 'name' => 'Carlo', 'role' => 'Customer', 'status' => 'Active'];
orders_reject(function () use ($editable, $edit, $otherBuyer) { app_order_command($editable, $edit, $otherBuyer, 'ORDER_ISSUE_UPDATED'); }, 'A different Customer cannot edit the report');
$sellerReported = $editable; $sellerReported['issues'][0]['reporterRole'] = 'Seller'; $sellerReported['issues'][0]['reportedBy'] = 2;
orders_reject(function () use ($sellerReported, $edit, $buyer) { app_order_command($sellerReported, $edit, $buyer, 'ORDER_ISSUE_UPDATED'); }, 'Buyer cannot rewrite a Seller report');
$invalidEdit = $editable; $invalidEdit['issues'][0]['description'] = 'Too short.';
orders_reject(function () use ($editable, $invalidEdit, $buyer) { app_order_command($editable, $invalidEdit, $buyer, 'ORDER_ISSUE_UPDATED'); }, 'Edited description requires 20 characters');
$invalidEdit['issues'][0]['description'] = str_repeat('x', 501);
orders_reject(function () use ($editable, $invalidEdit, $buyer) { app_order_command($editable, $invalidEdit, $buyer, 'ORDER_ISSUE_UPDATED'); }, 'Edited description cannot exceed 500 characters');
$resolvedEdit = $editable; $resolvedEdit['issues'][0]['status'] = 'Resolved';
orders_reject(function () use ($resolvedEdit, $edit, $buyer) { app_order_command($resolvedEdit, $edit, $buyer, 'ORDER_ISSUE_UPDATED'); }, 'Resolved reports cannot be rewritten');

$archive = $edited;
$archive['issues'][0] = array_merge($archive['issues'][0], ['deletedAt' => '1900-01-01', 'deletedBy' => 999, 'deletionReason' => 'Duplicate support record retained for audit.', 'description' => 'Forged replacement text.', 'responses' => [], 'editHistory' => [], 'status' => 'Resolved']);
$archive['products'][0]['stock'] = 999; $archive['orders'][0]['items'][0]['status'] = 'Cancelled';
$archived = app_order_command($edited, $archive, $admin, 'ORDER_ISSUE_DELETED');
orders_assert($archived['issues'][0]['deletedAt'], '2026-10-23T12:00:00+08:00', 'Archive time comes from the server');
orders_assert($archived['issues'][0]['deletedBy'], 3, 'Archive actor comes from the session');
orders_assert($archived['issues'][0]['description'], 'The handle stitching appears loose; please help confirm a replacement.', 'Archive preserves the report');
orders_assert($archived['issues'][0]['status'], 'Open', 'Archive does not resolve the report');
orders_assert(count($archived['issues'][0]['editHistory']), 1, 'Archive preserves edit history');
orders_assert($archived['issues'][0]['responses'][0]['message'], 'Checking the dispatch date.', 'Archive preserves seller replies');
orders_assert($archived['products'][0]['stock'], 12, 'Archive cannot restore or change stock');
orders_assert($archived['orders'][0]['items'][0]['status'], 'Pending', 'Archive cannot change fulfillment');
orders_assert($archived['logs'][0]['action'], 'ORDER_ISSUE_DELETED', 'Archive records an audit event');
orders_reject(function () use ($edited, $archive, $buyer) { app_order_command($edited, $archive, $buyer, 'ORDER_ISSUE_DELETED'); }, 'Customer cannot archive a report');
$invalidArchive = $edited; $invalidArchive['issues'][0]['deletedAt'] = 'requested'; $invalidArchive['issues'][0]['deletionReason'] = '';
orders_reject(function () use ($edited, $invalidArchive, $admin) { app_order_command($edited, $invalidArchive, $admin, 'ORDER_ISSUE_DELETED'); }, 'Archive requires a reason');
$invalidArchive['issues'][0]['deletionReason'] = str_repeat('x', 501);
orders_reject(function () use ($edited, $invalidArchive, $admin) { app_order_command($edited, $invalidArchive, $admin, 'ORDER_ISSUE_DELETED'); }, 'Archive reason cannot exceed 500 characters');
orders_reject(function () use ($archived, $edit, $buyer) { app_order_command($archived, $edit, $buyer, 'ORDER_ISSUE_UPDATED'); }, 'Archived reports cannot be edited');
$replyArchived = $archived; $replyArchived['issues'][0]['responses'][] = ['id' => 'REPLY-new', 'message' => 'Must be rejected.'];
orders_reject(function () use ($archived, $replyArchived, $seller) { app_order_command($archived, $replyArchived, $seller, 'ISSUE_REPLIED'); }, 'Archived reports cannot receive replies');
$resolveArchived = $archived; $resolveArchived['issues'][0]['status'] = 'Resolved'; $resolveArchived['issues'][0]['resolutionAction'] = 'cancel-item'; $resolveArchived['issues'][0]['resolutionNote'] = 'Must be rejected.';
orders_reject(function () use ($archived, $resolveArchived, $admin) { app_order_command($archived, $resolveArchived, $admin, 'ORDER_ISSUE_RESOLVED'); }, 'Archived reports cannot trigger resolution side effects');
$reportAfterArchive = $archived; $reportAfterArchive['issues'][] = ['id' => 'ISSUE-after-archive', 'orderId' => 'BO-2026-1001', 'itemId' => 'BO-2026-1001-item-1', 'type' => 'Other', 'description' => 'Please confirm the planned packing and dispatch date.'];
$replacement = app_order_command($archived, $reportAfterArchive, $buyer, 'ORDER_ISSUE_REPORTED');
orders_assert(count($replacement['issues']), 2, 'A new report is allowed after archival without removing history');
orders_assert($replacement['issues'][1]['deletedBy'], 3, 'Archived report remains in history');
$archiveResolved = $result; $archiveResolved['issues'][0]['deletedAt'] = 'requested'; $archiveResolved['issues'][0]['deletionReason'] = 'Resolved record archived for audit.';
$archivedResolved = app_order_command($result, $archiveResolved, $admin, 'ORDER_ISSUE_DELETED');
orders_assert($archivedResolved['issues'][0]['resolutionNote'], 'The buyer and seller agreed to cancel this unshipped item.', 'Archive preserves resolution notes');
orders_assert($archivedResolved['issues'][0]['resolvedBy'], 3, 'Archive preserves resolution actor');
orders_assert($archivedResolved['issues'][0]['status'], 'Resolved', 'Archive preserves resolved status');
orders_assert($archivedResolved['products'][0]['stock'], 14, 'Archiving a resolved cancellation does not restore stock twice');

echo "Order service fixtures passed.\n";
