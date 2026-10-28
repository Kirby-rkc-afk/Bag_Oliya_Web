<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23">
  <title>Profile — BAG’Oliya</title><script src="assets/js/theme.js"></script>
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
  <link rel="stylesheet" href="assets/css/public-shell.css?v=9">
  <link rel="stylesheet" href="assets/css/theme.css">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="account">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="container customer-page">
    <nav id="customer-nav" aria-label="Account"></nav>
    <div class="customer-heading"><div><p class="eyebrow">MY ACCOUNT</p><h1>Your profile.</h1><p>The everyday details that make this account yours.</p></div></div>
      <section class="ui-card profile-card customer-detail-card" aria-labelledby="profile-title"><div class="customer-card-heading"><h2 id="profile-title">Personal information</h2><span id="profile-initials" class="profile-initials" aria-hidden="true">MS</span></div>
        <p class="customer-muted">Keep your contact details up to date.</p>
        <div class="loading-form-region" data-loading-region aria-busy="true"><div data-loading-placeholder><?php echo app_loading_skeleton('form', 'Loading your profile…'); ?></div><div data-loading-content inert><form id="profile-form" method="post" data-otp-code="<?php echo htmlspecialchars((string)(getenv('APP_DEMO_OTP') ?: '123456'), ENT_QUOTES, 'UTF-8'); ?>" novalidate><div class="ui-form-grid">
          <label class="ui-field">Full name<input name="name" autocomplete="name" required></label>
          <label class="ui-field">Email address<input name="email" type="email" autocomplete="email" required></label>
          <label class="ui-field">Mobile number<input name="phone" type="tel" autocomplete="tel" placeholder="09XXXXXXXXX" required></label>
        </div><div class="customer-form-actions"><button class="button button-primary" type="submit">Save profile</button><p id="profile-feedback" class="customer-form-feedback" role="status"></p></div></form></div></div>
      </section>
  </main><div id="site-footer"></div><div id="site-dialogs"></div>
</body></html>
