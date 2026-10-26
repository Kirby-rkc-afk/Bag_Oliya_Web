<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#4a2f23">
  <title>Explore the UI — BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <link rel="modulepreload" href="assets/js/app.js">
  <link rel="modulepreload" href="assets/js/uploads.js">
  <link rel="modulepreload" href="assets/js/loading.js">
  <link rel="modulepreload" href="assets/js/cart-intent.js">
  <link rel="modulepreload" href="assets/js/motion.js">
  <link rel="modulepreload" href="assets/js/image-assets.js">
  <link rel="modulepreload" href="assets/js/connection.js">
  <link rel="modulepreload" href="assets/js/backend.js">
  <link rel="modulepreload" href="assets/js/demo-store.js">
  <link rel="modulepreload" href="assets/js/catalog-data.js">
  <link rel="modulepreload" href="assets/js/order-model.js">
  <link rel="modulepreload" href="assets/js/site-shell.js">
  <link rel="icon" href="assets/images/favicon.ico?v=2" type="image/x-icon" sizes="16x16 32x32 48x48">
  <link rel="icon" href="assets/images/favicon-32.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180">
  <link rel="stylesheet" href="assets/css/motion.css">
  <link rel="stylesheet" href="assets/css/styles.css">
  <link rel="stylesheet" href="assets/css/workspace.css">
  <script type="module" src="assets/js/app.js"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css">
  <link rel="stylesheet" href="assets/css/theme.css">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="ui-preview">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="preview-hub container">
    <div class="page-intro"><p class="eyebrow">THE BAG’OLIYA EXPERIENCE</p><h1>One craft. Three perspectives.</h1><p>Explore the customer journey, seller studio, and administrator workspace. These screens use shared database records. Sign in with the appropriate account to open a workspace.</p></div>
    <div class="preview-role-grid">
      <section class="ui-card preview-role-card"><span class="preview-role-number">01 / DISCOVER & CARRY</span><h2>For the customer.</h2><p>Find a favorite, meet its maker, and follow its journey to your door.</p><nav aria-label="Customer screens"><a href="index.php">Homepage <span>↗</span></a><a href="catalog.php">Shop the collection <span>↗</span></a><a href="makers.php">Meet the makers <span>↗</span></a><a href="cart.php">Shopping bag <span>↗</span></a><a href="checkout.php">Checkout <span>↗</span></a><a href="orders.php">My orders & order details <span>↗</span></a><a href="our-story.php">Our story <span>↗</span></a><a href="account.php">My account <span>↗</span></a><a href="delivery.php">Delivery details <span>↗</span></a><a href="wishlist.php">Wishlist <span>↗</span></a><a href="settings.php">Appearance settings <span>↗</span></a><a href="seller-application.php">Become a seller <span>↗</span></a><a href="login.php">Sign in <span>↗</span></a><a href="register.php">Create a customer account <span>↗</span></a></nav></section>
      <section class="ui-card preview-role-card"><span class="preview-role-number">02 / CREATE & SHARE</span><h2>For the maker.</h2><p>A thoughtful workspace for your products, your shop, and the orders that include your craft.</p><nav aria-label="Seller screens"><a href="seller.php">Seller overview <span>↗</span></a><a href="seller.php?view=products">My products <span>↗</span></a><a href="seller.php?view=product-form">Add a product <span>↗</span></a><a href="seller.php?view=shop">Edit shop profile <span>↗</span></a><a href="maker.php?id=1">Public shop page <span>↗</span></a><a href="seller.php?view=orders">Fulfill my order items <span>↗</span></a><a href="seller.php?view=issues">My order issues <span>↗</span></a></nav><p class="preview-card-note">The seller workspace opens only for an approved Seller account.</p></section>
      <section class="ui-card preview-role-card"><span class="preview-role-number">03 / GUIDE & GROW</span><h2>For the administrator.</h2><p>Keep the collection organized, review makers, and resolve reported order issues.</p><nav aria-label="Administrator screens"><a href="admin.php">Administrator overview <span>↗</span></a><a href="admin.php?view=sellers">Review seller applications <span>↗</span></a><a href="admin.php?view=orders">Order oversight <span>↗</span></a><a href="admin.php?view=issues">Resolve order issues <span>↗</span></a><a href="admin.php?view=products">Moderate products <span>↗</span></a><a href="admin.php?view=categories">Manage categories <span>↗</span></a><a href="admin.php?view=creators">Moderate shops <span>↗</span></a><a href="admin.php?view=users">Manage users <span>↗</span></a><a href="admin.php?view=logs">Activity logs <span>↗</span></a></nav></section>
    </div>
    <p class="preview-hub-note">Accounts, uploads, and orders are connected to PHP/MySQL. Card payments remain simulated. <a href="access-denied.php">View the access-denied screen</a>.</p>
  </main>
  <div id="site-footer"></div>
  <div id="site-dialogs"></div>
</body>
</html>
