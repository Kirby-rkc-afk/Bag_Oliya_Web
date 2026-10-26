<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/bootstrap.php';
require_once __DIR__.'/../../includes/reviews.php';

function review_check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }
$state = ['orders'=>[
    ['customerId'=>1, 'items'=>[['productId'=>6, 'status'=>'Delivered'], ['productId'=>1, 'status'=>'Pending'], ['productId'=>4, 'status'=>'Shipped']]],
    ['customerId'=>4, 'items'=>[['productId'=>5, 'status'=>'Cancelled']]],
]];
review_check(app_review_purchase($state, ['id'=>1], 6), 'A delivered owned product must qualify.');
review_check(!app_review_purchase($state, ['id'=>4], 6), 'Another customer purchase must not qualify.');
review_check(!app_review_purchase($state, ['id'=>1], 1), 'A Pending item must not qualify.');
review_check(!app_review_purchase($state, ['id'=>1], 4), 'A Shipped item must not qualify yet.');
review_check(!app_review_purchase($state, ['id'=>4], 5), 'A Cancelled item must not qualify.');
review_check(!app_review_purchase($state, ['id'=>1], 8), 'An unpurchased product must not qualify.');
review_check(app_review_author('Maria Santos') === 'Maria S.', 'Public reviewer names must omit the full surname.');
review_check(app_review_author('  Maria   Santos  ') === 'Maria S.', 'Whitespace must not change the public name.');
review_check(app_review_author('María Dela Cruz') === 'María C.', 'Unicode first names and final surname initials must remain readable.');
review_check(app_review_author('Maria') === 'Maria', 'Single names must remain readable.');
echo "Review purchase verification and public-name checks passed.\n";
