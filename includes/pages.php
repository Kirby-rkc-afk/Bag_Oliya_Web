<?php
declare(strict_types=1);

require_once __DIR__.'/bootstrap.php';
require_once __DIR__.'/repository.php';

/** Canonical page names are shared by entry guards and legacy redirects. */
function app_pages(): array {
    return [
        'index.php'=>null, 'catalog.php'=>null, 'product.php'=>null, 'reviews.php'=>null,
        'makers.php'=>null, 'maker.php'=>null, 'our-story.php'=>null,
        'login.php'=>null, 'register.php'=>null, 'access-denied.php'=>null,
        'forgot-password.php'=>null, 'reset-password.php'=>null,
        'ui-preview.php'=>null,
        'account.php'=>'account', 'delivery.php'=>'account',
        'settings.php'=>'account', 'wishlist.php'=>'account',
        'orders.php'=>'account', 'seller-application.php'=>'account', 'notifications.php'=>'account',
        'cart.php'=>'account', 'checkout.php'=>'account',
        'confirmation.php'=>'account', 'seller.php'=>'Seller',
        'admin.php'=>'Administrator',
    ];
}

/** Each PHP entry runs its access check before emitting any page markup. */
function app_page_start(string $page): void {
    $pages=app_pages();
    if(!array_key_exists($page,$pages)) { http_response_code(404); exit; }
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    if($pages[$page]===null) return;
    app_session();
    try {
        $actor=app_actor(app_load_state(app_db()));
        if(!$actor) { header('Location: login.php?next='.rawurlencode($page)); exit; }
        if($pages[$page]!=='account' && $actor['role']!==$pages[$page]) {
            header('Location: access-denied.php'); exit;
        }
        session_write_close();
    } catch(Throwable $error) {
        error_log((string)$error);
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'BAG’Oliya is temporarily unavailable. Please try again shortly.';
        exit;
    }
}
