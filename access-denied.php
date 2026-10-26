<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23"><title>Access denied — BAG’Oliya</title><script src="assets/js/theme.js"></script>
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
  <link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css"><link rel="stylesheet" href="assets/css/customer.css"><script type="module" src="assets/js/customer-ui.js"></script>  <link rel="stylesheet" href="assets/css/public-shell.css">
  <link rel="stylesheet" href="assets/css/theme.css">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="access-denied"><div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div><main id="main" class="container customer-auth-page"><section class="ui-card customer-denied-card"><p class="customer-error-code">403</p><h1>Access denied.</h1><p>Your account does not have permission to open this page.</p><div class="customer-denied-actions"><a class="button button-primary" href="index.php">Back to home</a><a class="button button-outline" href="login.php">Log in as another user</a></div><p class="customer-help">Sign in with an account that has access, or return to the storefront.</p></section></main><div id="site-footer"></div><div id="site-dialogs"></div></body></html>
