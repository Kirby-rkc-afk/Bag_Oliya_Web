<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23"><title>Your shopping bag | BAG’Oliya</title><script src="assets/js/theme.js"></script>
  <link rel="modulepreload" href="assets/js/shopping-ui.js?v=21">
  <link rel="modulepreload" href="assets/js/uploads.js">
  <link rel="modulepreload" href="assets/js/loading.js">
  <link rel="modulepreload" href="assets/js/app.js">
  <link rel="modulepreload" href="assets/js/image-assets.js">
  <link rel="modulepreload" href="assets/js/cart-intent.js">
  <link rel="modulepreload" href="assets/js/motion.js">
  <link rel="modulepreload" href="assets/js/connection.js">
  <link rel="modulepreload" href="assets/js/backend.js">
  <link rel="modulepreload" href="assets/js/demo-store.js">
  <link rel="modulepreload" href="assets/js/catalog-data.js">
  <link rel="modulepreload" href="assets/js/order-model.js">
  <link rel="modulepreload" href="assets/js/site-shell.js">
  <link rel="modulepreload" href="assets/js/app.js?v=4">
  <link rel="modulepreload" href="assets/js/ui-utils.js">
  <link rel="icon" href="assets/images/favicon.ico?v=2" type="image/x-icon" sizes="16x16 32x32 48x48">
  <link rel="icon" href="assets/images/favicon-32.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180"><link rel="stylesheet" href="assets/css/motion.css?v=5">
  <link rel="stylesheet" href="assets/css/styles.css?v=4"><link rel="stylesheet" href="assets/css/workspace.css?v=3"><link rel="stylesheet" href="assets/css/shopping.css?v=18"><script type="module" src="assets/js/shopping-ui.js?v=21"></script>  <link rel="stylesheet" href="assets/css/public-shell.css?v=4">
  <link rel="stylesheet" href="assets/css/theme.css?v=4">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="cart"><div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div><main id="main" class="shopping-page container"><nav class="shopping-breadcrumb" aria-label="Breadcrumb"><a href="index.php">Home</a><span aria-hidden="true">/</span><a href="catalog.php">Shop</a><span aria-hidden="true">/</span><span aria-current="page">Shopping bag</span></nav><ol class="shopping-steps" aria-label="Shopping progress"><li aria-current="step"><span>01</span> Your bag</li><li><span>02</span> Checkout</li><li><span>03</span> Order confirmed</li></ol><header class="shopping-page-heading"><div><p class="eyebrow">GOOD CHOICES. LITTLE TREASURES.</p><h1>Your shopping bag.</h1><p>A little closer to finding their everyday companion.</p></div><a href="catalog.php" class="text-button">Keep exploring ↗</a></header><div id="shopping-content" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('shopping', 'Loading your shopping bag…'); ?></div><noscript><p class="empty-state">Enable JavaScript to view your shopping bag.</p></noscript></main><div id="site-footer"></div><div id="site-dialogs"></div></body></html>
