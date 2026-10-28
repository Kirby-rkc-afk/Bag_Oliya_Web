<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23"><title>My orders — BAG’Oliya</title><script src="assets/js/theme.js"></script>
  <link rel="modulepreload" href="assets/js/customer-ui.js">
  <link rel="modulepreload" href="assets/js/uploads.js">
  <link rel="modulepreload" href="assets/js/loading.js">
  <link rel="modulepreload" href="assets/js/image-assets.js">
  <link rel="modulepreload" href="assets/js/cart-intent.js">
  <link rel="modulepreload" href="assets/js/motion.js">
  <link rel="modulepreload" href="assets/js/connection.js">
  <link rel="modulepreload" href="assets/js/backend.js">
  <link rel="modulepreload" href="assets/js/demo-store.js">
  <link rel="modulepreload" href="assets/js/catalog-data.js">
  <link rel="modulepreload" href="assets/js/order-model.js">
  <link rel="modulepreload" href="assets/js/site-shell.js">
  <link rel="modulepreload" href="assets/js/app.js">
  <link rel="modulepreload" href="assets/js/ui-utils.js">
  <link rel="icon" href="assets/images/favicon.ico?v=2" type="image/x-icon" sizes="16x16 32x32 48x48">
  <link rel="icon" href="assets/images/favicon-32.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180"><link rel="stylesheet" href="assets/css/motion.css">
  <link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css"><link rel="stylesheet" href="assets/css/customer.css?v=25"><script type="module" src="assets/js/customer-ui.js?v=25"></script>  <link rel="stylesheet" href="assets/css/public-shell.css">
  <link rel="stylesheet" href="assets/css/theme.css">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="orders"><div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div><main id="main" class="container customer-page"><nav id="customer-nav" class="customer-nav" aria-label="Customer navigation"></nav><div class="customer-heading"><div><p class="eyebrow">GOOD THINGS ON THEIR WAY</p><h1>My orders.</h1><p>Every bag has a journey. Here’s where yours begins.</p></div><span class="customer-demo-label">ORDER HISTORY</span></div><section class="ui-card customer-orders-card"><div class="table-scroll"><table class="ui-table customer-order-table"><thead><tr><th scope="col">Order ID</th><th scope="col">Placed on</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead><tbody id="customer-orders-body" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('rows', 'Loading your orders…'); ?></tbody></table></div><div id="customer-orders-empty" class="empty-state" hidden><h2>A little discovery awaits.</h2><p>Your orders will appear here. Find a bag you’d love to carry.</p><a class="button button-primary" href="catalog.php">Explore the collection</a></div><p class="customer-table-note">You can cancel an order or edit its delivery details only while every item is Pending. Sellers fulfill their own items.</p></section><section id="order-detail" class="ui-card customer-order-detail" aria-labelledby="order-detail-title" hidden></section></main><div id="site-footer"></div><div id="site-dialogs"></div></body></html>
