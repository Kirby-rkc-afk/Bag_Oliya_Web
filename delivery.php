<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23">
  <title>Delivery details — BAG’Oliya</title><script src="assets/js/theme.js"></script>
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
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180">
  <link rel="stylesheet" href="assets/css/motion.css">
  <link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css?v=18"><link rel="stylesheet" href="assets/css/customer.css?v=25">
  <script type="module" src="assets/js/customer-ui.js?v=25"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css">
  <link rel="stylesheet" href="assets/css/theme.css?v=18">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="delivery">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="container customer-page">
    <nav id="customer-nav" aria-label="Account"></nav>
    <div class="customer-heading"><div><p class="eyebrow">MY ACCOUNT</p><h1>Delivery details.</h1><p>A saved address for your next discovery.</p></div></div>
    <section class="ui-card customer-detail-card" aria-labelledby="delivery-title">
      <h2 id="delivery-title">Your delivery address</h2>
      <p class="customer-muted">Used to prefill future checkouts. To change an existing Pending order, open My orders.</p>
      <div class="loading-form-region" data-loading-region aria-busy="true"><div data-loading-placeholder><?php echo app_loading_skeleton('form', 'Loading your delivery details…'); ?></div><div data-loading-content inert><form id="delivery-form" method="post" novalidate>
        <div class="ui-form-grid">
          <label class="ui-field customer-span-full">Street address<textarea name="address" rows="3" autocomplete="street-address" required placeholder="House or building, street, barangay"></textarea></label>
          <label class="ui-field">City / municipality<input name="city" autocomplete="address-level2" required></label>
          <label class="ui-field">Province<input name="province" autocomplete="address-level1" required></label>
          <label class="ui-field">Postal code<input name="postalCode" inputmode="numeric" autocomplete="postal-code" maxlength="4" required></label>
        </div>
        <div class="customer-form-actions"><button class="button button-primary" type="submit">Save delivery details</button><p id="delivery-feedback" class="customer-form-feedback" role="status"></p></div>
      </form></div></div>
    </section>
  </main>
  <div id="site-footer"></div><div id="site-dialogs"></div>
</body>
</html>
