<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23">
  <title>Account settings — BAG’Oliya</title><script src="assets/js/theme.js"></script>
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
  <link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css"><link rel="stylesheet" href="assets/css/customer.css?v=25">
  <script type="module" src="assets/js/customer-ui.js?v=25"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css">
  <link rel="stylesheet" href="assets/css/theme.css">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="settings">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="container customer-page">
    <nav id="customer-nav" aria-label="Account"></nav>
    <div class="customer-heading"><div><p class="eyebrow">MY ACCOUNT</p><h1>Settings.</h1><p>Make yourself at home.</p></div></div>
    <section class="ui-card customer-detail-card" aria-labelledby="appearance-title">
      <h2 id="appearance-title">Appearance</h2>
      <p class="customer-muted">Choose how BAG’Oliya looks on this device. Changes apply across all pages.</p>
      <form id="appearance-form">
        <div class="appearance-settings">
          <div class="appearance-setting-row"><div><h3 id="dark-mode-title">Dark mode</h3><p id="dark-mode-description">Switch on for soft evening tones. Switch off for a light appearance.</p></div><label class="theme-switch"><input id="appearance-dark" name="darkMode" type="checkbox" role="switch" data-theme-switch aria-labelledby="dark-mode-title" aria-describedby="dark-mode-description"><span class="theme-switch-track" aria-hidden="true"></span></label></div>
          <div class="appearance-setting-row"><div><h3 id="automatic-appearance-title">Follow device appearance</h3><p id="automatic-appearance-description">Match your device automatically. Changing Dark mode turns this off.</p></div><label class="theme-switch"><input id="appearance-system" name="automaticAppearance" type="checkbox" role="switch" data-theme-system aria-labelledby="automatic-appearance-title" aria-describedby="automatic-appearance-description"><span class="theme-switch-track" aria-hidden="true"></span></label></div>
        </div>
        <p id="appearance-summary" class="customer-help"></p><p id="settings-feedback" class="customer-form-feedback appearance-feedback" role="status"></p>
      </form>
    </section>
    <section class="ui-card customer-detail-card" aria-labelledby="password-title">
      <h2 id="password-title">Change password</h2>
      <div class="loading-form-region" data-loading-region aria-busy="true"><div data-loading-placeholder><?php echo app_loading_skeleton('form', 'Preparing your account settings…'); ?></div><div data-loading-content inert><form id="password-form" method="post" novalidate>
        <label class="ui-field">Current password<input name="currentPassword" type="password" autocomplete="current-password" required></label>
        <label class="ui-field">New password<input name="password" type="password" autocomplete="new-password" required minlength="8"><span class="customer-help">At least 8 characters with a letter and a number.</span></label>
        <label class="ui-field">Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" required></label>
        <div class="customer-form-actions"><button class="button button-primary" type="submit" disabled data-handler-pending>Save password</button><p id="password-feedback" class="customer-form-feedback" role="status"></p></div>
      </form></div></div>
    </section>
  </main>
  <div id="site-footer"></div><div id="site-dialogs"></div>
</body>
</html>
