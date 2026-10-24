<?php
declare(strict_types=1);

// Pure management checks: no database, session, file upload, or HTTP mutations.
// The integration runner must still use APP_ENV=testing / bagoliya_test_db.
require_once __DIR__ . '/../../includes/bootstrap.php';
function app_store_media(string $value, bool $private = false): string
{
    if (!str_starts_with($value, 'data:')) app_fail('Expected upload bytes.');
    return $private ? 'api/media.php?file=private-test.pdf' : 'api/media.php?file=public-test.png';
}
require_once __DIR__ . '/../../includes/management.php';

function mg_fixture(): array
{
    return [
        'products' => [
            ['id' => 1, 'sellerId' => 'seller-1', 'creatorId' => 1, 'creator' => 'Lina', 'name' => 'Abaca Tote', 'category' => 'Casual', 'material' => 'Abaca', 'color' => 'Natural', 'description' => 'A handmade everyday abaca tote.', 'price' => 1200, 'salePrice' => null, 'stock' => 12, 'active' => true, 'hidden' => true, 'removed' => false, 'featured' => true, 'image' => 'assets/images/hero-bags.png'],
            ['id' => 2, 'sellerId' => 'seller-2', 'creatorId' => 2, 'creator' => 'Elena', 'name' => 'Rattan Bag', 'category' => 'Casual', 'price' => 1850, 'stock' => 8, 'active' => true, 'hidden' => true, 'removed' => false],
            ['id' => 3, 'sellerId' => 'seller-1', 'creatorId' => 1, 'creator' => 'Lina', 'name' => 'Pandan Bag', 'category' => 'Premium', 'price' => 950, 'stock' => 15, 'active' => true, 'hidden' => false, 'removed' => false],
        ],
        'creators' => [
            ['id' => 1, 'userId' => 2, 'sellerId' => 'seller-1', 'name' => 'Lina', 'shopName' => 'Lina Weaves', 'tagline' => 'Handmade bags', 'location' => 'Bicol', 'story' => 'A family workshop making handmade bags.', 'process' => 'We weave and finish every piece by hand.', 'profilePhoto' => '', 'coverPhoto' => '', 'active' => true, 'hidden' => true],
            ['id' => 2, 'userId' => 4, 'sellerId' => 'seller-2', 'name' => 'Elena', 'shopName' => 'Cebu Craft', 'active' => true],
        ],
        'users' => [
            ['id' => 1, 'name' => 'Maria', 'email' => 'maria@example.com', 'phone' => '09171234567', 'role' => 'Customer', 'status' => 'Active', 'passwordHash' => 'preserved-customer-hash'],
            ['id' => 2, 'name' => 'Lina', 'email' => 'lina@example.com', 'role' => 'Seller', 'status' => 'Active', 'passwordHash' => 'preserved-seller-hash'],
            ['id' => 3, 'name' => 'Alex', 'email' => 'admin@example.com', 'role' => 'Administrator', 'status' => 'Active', 'passwordHash' => 'preserved-admin-hash'],
            ['id' => 4, 'name' => 'Elena', 'email' => 'elena@example.com', 'role' => 'Seller', 'status' => 'Active'],
        ],
        'categories' => [['id' => 1, 'name' => 'Casual', 'description' => 'Daily bags'], ['id' => 2, 'name' => 'Premium', 'description' => 'Special bags']],
        'orders' => [['id' => 'BO-1001', 'customerId' => 1, 'items' => [['id' => 'BO-1001-item-1', 'productId' => 1, 'sellerId' => 'seller-1', 'name' => 'Abaca Tote', 'quantity' => 2, 'unitPrice' => 1200, 'status' => 'Pending']]]],
        'applications' => [], 'issues' => [], 'logs' => [], 'profile' => ['id' => 1, 'name' => 'Maria'],
    ];
}

function mg_same($actual, $expected, string $message): void
{
    if ($actual !== $expected) throw new RuntimeException($message . ': ' . json_encode($actual));
}
function mg_reject(callable $operation, int $status = 422): void
{
    try { $operation(); } catch (AppError $error) { mg_same($error->status, $status, 'Wrong error status'); return; }
    throw new RuntimeException('An invalid management operation was accepted.');
}

$state = mg_fixture(); $seller = $state['users'][1]; $admin = $state['users'][2]; $customer = $state['users'][0];
$state['products'][0]['price'] = 1200.0; $state['products'][2]['price'] = 950.0;
$next = $state; $next['products'][0]['price'] = 1300; $next['products'][2]['price'] = 950;
$saved = app_management_command($state, $next, $seller, 'PRODUCT_UPDATED');
mg_same($saved['products'][0]['price'], 1300.0, 'Browser integer prices target only the edited database float record');
mg_same($saved['products'][2]['price'], 950.0, 'Unchanged browser numeric representations remain unchanged');
$next = $state; $next['products'][0]['price'] = 1100; $next['products'][0]['hidden'] = false; $next['products'][0]['featured'] = false; $next['products'][0]['sellerId'] = 'seller-2'; $next['orders'][0]['items'][0]['unitPrice'] = 1;
$saved = app_management_command($state, $next, $seller, 'PRODUCT_UPDATED');
mg_same($saved['products'][0]['price'], 1100.0, 'Seller product price');
mg_same($saved['products'][0]['hidden'], true, 'Seller cannot clear moderation');
mg_same($saved['products'][0]['featured'], true, 'Seller cannot change featured status');
mg_same($saved['products'][0]['sellerId'], 'seller-1', 'Seller cannot transfer ownership');
mg_same($saved['orders'][0]['items'][0]['unitPrice'], 1200, 'Historical prices remain immutable');
mg_reject(static function () use ($state, $next, $admin) { app_management_command($state, $next, $admin, 'PRODUCT_UPDATED'); }, 403);
mg_reject(static function () use ($state, $next, $customer) { app_management_command($state, $next, $customer, 'PRODUCT_UPDATED'); }, 403);

$next = $state; $next['products'][0]['stock'] = 1.5;
mg_reject(static function () use ($state, $next, $seller) { app_management_command($state, $next, $seller, 'PRODUCT_UPDATED'); });
$next = $state; $next['products'][0]['price'] = 0.001;
mg_reject(static function () use ($state, $next, $seller) { app_management_command($state, $next, $seller, 'PRODUCT_UPDATED'); });
$next = $state; $next['products'][1]['stock'] = 100;
mg_reject(static function () use ($state, $next, $seller) { app_management_command($state, $next, $seller, 'PRODUCT_UPDATED'); });
$next = $state; $next['products'] = [$state['products'][2]];
mg_reject(static function () use ($state, $next, $seller) { app_management_command($state, $next, $seller, 'PRODUCT_DELETED'); });
$next = ['products' => [$state['products'][0]]];
$saved = app_management_command($state, $next, $seller, 'PRODUCT_DELETED');
mg_same(count($saved['products']), 2, 'Only one own unreferenced product deleted');
mg_same($saved['products'][1]['id'], 2, 'Missing hidden records from another shop are preserved');

$next = $state; $next['products'][0]['removed'] = true; $next['products'][0]['moderationReason'] = 'Wrong listing'; $next['products'][0]['stock'] = 999;
$saved = app_management_command($state, $next, $admin, 'PRODUCT_REMOVED');
mg_same($saved['products'][0]['removed'], true, 'Admin soft removal');
mg_same($saved['products'][0]['stock'], 12, 'Admin cannot alter seller stock');
mg_same($saved['orders'][0]['items'][0]['unitPrice'], 1200, 'Admin cannot rewrite order history');
$next['products'][0]['moderationReason'] = '';
mg_reject(static function () use ($state, $next, $admin) { app_management_command($state, $next, $admin, 'PRODUCT_REMOVED'); });

$next = $state; $next['categories'] = [$state['categories'][1]];
mg_reject(static function () use ($state, $next, $admin) { app_management_command($state, $next, $admin, 'CATEGORY_DELETED'); });
$next = $state; $next['categories'][0]['name'] = 'Everyday';
$saved = app_management_command($state, $next, $admin, 'CATEGORY_UPDATED');
mg_same($saved['products'][0]['category'], 'Everyday', 'Category rename follows catalog references');
mg_same($saved['orders'][0]['items'][0]['name'], 'Abaca Tote', 'Category rename preserves historical snapshots');

$next = $state; $next['users'][2]['status'] = 'Disabled';
mg_reject(static function () use ($state, $next, $admin) { app_management_command($state, $next, $admin, 'USER_STATUS_UPDATED'); });
$next = $state; $next['users'][0]['role'] = 'Seller';
mg_reject(static function () use ($state, $next, $admin) { app_management_command($state, $next, $admin, 'USER_UPDATED'); });
$next = $state; $next['users'][] = ['id' => 5, 'name' => 'New Customer', 'email' => 'new@example.com', 'phone' => '', 'role' => 'Customer', 'status' => 'Active', 'password' => 'Example123'];
$saved = app_management_command($state, $next, $admin, 'USER_ADDED');
mg_same(password_verify('Example123', $saved['users'][4]['passwordHash']), true, 'New user password is hashed');
mg_same(isset($saved['users'][4]['password']), false, 'No plaintext password persisted');
mg_same($saved['users'][0]['passwordHash'], 'preserved-customer-hash', 'Other account passwords remain intact');
$next['users'][4]['email'] = 'MARIA@example.com';
mg_reject(static function () use ($state, $next, $admin) { app_management_command($state, $next, $admin, 'USER_ADDED'); });

$application = ['id' => 'APP-1', 'userId' => 1, 'shopName' => 'Maria Weaves', 'craftStory' => 'Our family carefully selects natural fibers and weaves practical bags for everyday use. Every piece is prepared and finished in our small local workshop.', 'phone' => '09171234567', 'pickupAddress' => '10 Sample Street, Quezon City', 'samplePhotos' => [['name' => 'One', 'dataUrl' => 'assets/images/hero-bags.png'], ['name' => 'Two', 'dataUrl' => 'assets/images/catalog-bags.png'], ['name' => 'Three', 'dataUrl' => 'assets/images/hero-bags.png']], 'termsAccepted' => true, 'status' => 'Pending'];
$state['applications'] = [$application]; $next = $state; $next['applications'][0]['status'] = 'Approved'; $next['users'][0]['role'] = 'Administrator';
$saved = app_management_command($state, $next, $admin, 'SELLER_APPROVED');
mg_same($saved['users'][0]['role'], 'Seller', 'Approval assigns only Seller access');
mg_same($saved['creators'][2]['userId'], 1, 'Approved shop belongs to applicant');
mg_same($saved['creators'][2]['sellerId'], 'seller-3', 'Shop identity is generated by server');
mg_same($saved['creators'][2]['location'], 'Location not added yet', 'Private pickup address is not published');
mg_same($saved['users'][0]['passwordHash'], 'preserved-customer-hash', 'Approval preserves password');

$applications = mg_fixture();
$application['proof'] = ['name' => 'Original proof', 'dataUrl' => 'api/media.php?file=original-proof.pdf'];
$application['submittedAt'] = '2026-10-21T10:00:00+08:00';
$applications['applications'] = [$application];
$next = $applications;
$next['applications'][0] = array_merge($application, ['status' => 'Withdrawn', 'userId' => 2, 'shopName' => 'Forged shop', 'withdrawnAt' => '1970-01-01T00:00:00Z', 'withdrawnBy' => 3, 'proof' => null]);
$withdrawn = app_management_command($applications, $next, $customer, 'APPLICATION_WITHDRAWN');
mg_same($withdrawn['applications'][0]['status'], 'Withdrawn', 'Applicant can withdraw a Pending application');
mg_same($withdrawn['applications'][0]['userId'], 1, 'Withdrawal preserves ownership');
mg_same($withdrawn['applications'][0]['shopName'], 'Maria Weaves', 'Withdrawal cannot rewrite application details');
mg_same($withdrawn['applications'][0]['proof']['dataUrl'], 'api/media.php?file=original-proof.pdf', 'Withdrawal preserves private proof reference');
mg_same($withdrawn['applications'][0]['submittedAt'], '2026-10-21T10:00:00+08:00', 'Withdrawal preserves original submission time');
mg_same($withdrawn['applications'][0]['withdrawnBy'], 1, 'Withdrawal actor is server-derived');
mg_same($withdrawn['applications'][0]['withdrawnAt'] === '1970-01-01T00:00:00Z', false, 'Withdrawal time is server-derived');
mg_same($withdrawn['sellerApplication'], null, 'Withdrawn application is excluded from active mirror');
mg_same($withdrawn['logs'][0]['action'], 'APPLICATION_WITHDRAWN', 'Withdrawal is audited');
mg_same($withdrawn['logs'][0]['userId'], 1, 'Withdrawal audit uses applicant');
mg_reject(static function () use ($applications, $next, $seller) { app_management_command($applications, $next, $seller, 'APPLICATION_WITHDRAWN'); }, 403);
mg_reject(static function () use ($applications, $next, $admin) { app_management_command($applications, $next, $admin, 'APPLICATION_WITHDRAWN'); }, 403);
$foreign = ['id' => 5, 'name' => 'Another buyer', 'role' => 'Customer', 'status' => 'Active'];
mg_reject(static function () use ($applications, $next, $foreign) { app_management_command($applications, $next, $foreign, 'APPLICATION_WITHDRAWN'); });
mg_reject(static function () use ($withdrawn, $next, $customer) { app_management_command($withdrawn, $next, $customer, 'APPLICATION_WITHDRAWN'); });
$next = $withdrawn; $next['applications'][0]['shopName'] = 'Cannot edit withdrawn';
mg_reject(static function () use ($withdrawn, $next, $customer) { app_management_command($withdrawn, $next, $customer, 'SELLER_APPLICATION_UPDATED'); });
$next = $withdrawn; $next['applications'][0]['status'] = 'Approved';
mg_reject(static function () use ($withdrawn, $next, $admin) { app_management_command($withdrawn, $next, $admin, 'SELLER_APPROVED'); });

$next = $applications;
$next['applications'][0] = array_merge($application, ['deletedAt' => '1970-01-01T00:00:00Z', 'deletedBy' => 1, 'deletionReason' => '  Duplicate record retained for history.  ', 'status' => 'Approved', 'proof' => null]);
$archived = app_management_command($applications, $next, $admin, 'APPLICATION_DELETED');
mg_same(count($archived['applications']), 1, 'Archive retains original application');
mg_same($archived['applications'][0]['status'], 'Pending', 'Archive does not rewrite original review status');
mg_same($archived['applications'][0]['proof']['dataUrl'], 'api/media.php?file=original-proof.pdf', 'Archive preserves proof');
mg_same($archived['applications'][0]['deletedBy'], 3, 'Archive actor is server-derived');
mg_same($archived['applications'][0]['deletedAt'] === '1970-01-01T00:00:00Z', false, 'Archive time is server-derived');
mg_same($archived['applications'][0]['deletionReason'], 'Duplicate record retained for history.', 'Archive reason is validated and trimmed');
mg_same($archived['logs'][0]['action'], 'APPLICATION_DELETED', 'Archive is audited');
mg_same($archived['logs'][0]['userId'], 3, 'Archive audit uses Administrator');
mg_reject(static function () use ($applications, $next, $customer) { app_management_command($applications, $next, $customer, 'APPLICATION_DELETED'); }, 403);
$next['applications'][0]['deletionReason'] = '';
mg_reject(static function () use ($applications, $next, $admin) { app_management_command($applications, $next, $admin, 'APPLICATION_DELETED'); });
$next['applications'][0]['deletionReason'] = str_repeat('x', 501);
mg_reject(static function () use ($applications, $next, $admin) { app_management_command($applications, $next, $admin, 'APPLICATION_DELETED'); });
$protected = $applications; $protected['applications'][0]['status'] = 'Approved';
$next = $protected; $next['applications'][0]['deletedAt'] = 'requested'; $next['applications'][0]['deletionReason'] = 'Cannot remove verification';
mg_reject(static function () use ($protected, $next, $admin) { app_management_command($protected, $next, $admin, 'APPLICATION_DELETED'); });
$protected['applications'][0]['status'] = 'Rejected'; $protected['applications'][0]['userId'] = 2;
$next = $protected; $next['applications'][0]['deletedAt'] = 'requested'; $next['applications'][0]['deletionReason'] = 'Cannot remove linked Seller verification';
mg_reject(static function () use ($protected, $next, $admin) { app_management_command($protected, $next, $admin, 'APPLICATION_DELETED'); });

$newApplication = array_merge($application, ['id' => 'APP-CLIENT-REAPPLY', 'userId' => 999, 'submittedAt' => '1970-01-01T00:00:00Z', 'samplePhotos' => [['name' => 'One', 'dataUrl' => 'data:image/png;base64,AA=='], ['name' => 'Two', 'dataUrl' => 'data:image/png;base64,AA=='], ['name' => 'Three', 'dataUrl' => 'data:image/png;base64,AA==']], 'proof' => null]);
$next = $withdrawn; $next['applications'][] = $newApplication;
$reapplied = app_management_command($withdrawn, $next, $customer, 'SELLER_APPLICATION_SUBMITTED');
mg_same(count($reapplied['applications']), 2, 'Reapplication creates a new historical record');
mg_same($reapplied['applications'][0]['status'], 'Withdrawn', 'Reapplication retains withdrawn history');
mg_same($reapplied['applications'][1]['userId'], 1, 'Reapplication ownership is server-derived');
mg_same($reapplied['applications'][1]['status'], 'Pending', 'New application begins Pending');
mg_same((bool) preg_match('/^APP-[a-f0-9]{20}$/', $reapplied['applications'][1]['id']), true, 'Reapplication ID is server-generated');
mg_same($reapplied['applications'][1]['submittedAt'] === '1970-01-01T00:00:00Z', false, 'New submission time ignores client');
mg_same($reapplied['sellerApplication']['status'], 'Pending', 'Mirror selects current application despite retained history');
$next = $reapplied; $next['applications'][] = array_merge($newApplication, ['id' => 'APP-DUPLICATE']);
mg_reject(static function () use ($reapplied, $next, $customer) { app_management_command($reapplied, $next, $customer, 'SELLER_APPLICATION_SUBMITTED'); });
$next = $reapplied; $next['applications'][1]['shopName'] = 'Updated Maria Weaves'; $next['applications'][1]['deletedAt'] = 'forged';
$updated = app_management_command($reapplied, $next, $customer, 'SELLER_APPLICATION_UPDATED');
mg_same($updated['applications'][1]['shopName'], 'Updated Maria Weaves', 'Active Pending application can be updated with history present');
mg_same(isset($updated['applications'][1]['deletedAt']), false, 'Customer cannot archive through an update');
mg_same($updated['applications'][0]['status'], 'Withdrawn', 'Pending update does not rewrite historical application');
$next = $archived; $next['applications'][] = $newApplication;
$afterArchive = app_management_command($archived, $next, $customer, 'SELLER_APPLICATION_SUBMITTED');
mg_same(count($afterArchive['applications']), 2, 'Reapplication after archive is allowed');
mg_same(isset($afterArchive['applications'][0]['deletedAt']), true, 'Reapplication preserves archived history');
$rejected = $applications; $rejected['applications'][0]['status'] = 'Rejected';
$next = $rejected; $next['applications'][] = $newApplication;
$afterRejection = app_management_command($rejected, $next, $customer, 'SELLER_APPLICATION_SUBMITTED');
mg_same(count($afterRejection['applications']), 2, 'Reapplication after rejection creates a fresh record');
$next = $rejected; $next['applications'][0]['shopName'] = 'Cannot rewrite rejection';
mg_reject(static function () use ($rejected, $next, $customer) { app_management_command($rejected, $next, $customer, 'SELLER_APPLICATION_UPDATED'); });

$projection = $afterArchive; $projection['revision'] = 1;
$projection['applications'][] = array_merge($application, ['id' => 'APP-FOREIGN', 'userId' => 5]);
$own = app_project($projection, $customer);
mg_same(count($own['applications']), 2, 'Projection retains owned archived and current applications');
mg_same($own['sellerApplication']['status'], 'Pending', 'Projection mirror skips archived history');
$all = app_project($projection, $admin);
mg_same(count($all['applications']), 3, 'Admin retains all historical applications for scoped commands');
mg_same($all['sellerApplication'], null, 'Admin mirror cannot expose an unrelated applicant');
mg_same(app_project($projection, null)['applications'], [], 'Guest receives no application history');

echo "Management unit checks passed.\n";
