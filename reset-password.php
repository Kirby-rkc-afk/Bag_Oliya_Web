<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
header('Referrer-Policy: no-referrer');
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23">
  <title>Choose a new password — BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/motion.css"><link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css"><link rel="stylesheet" href="assets/css/customer.css"><link rel="stylesheet" href="assets/css/public-shell.css"><link rel="stylesheet" href="assets/css/theme.css"><link rel="stylesheet" href="assets/css/recovery.css">
  <script type="module" src="assets/js/recovery.js"></script>
</head>
<body data-page="recovery-reset">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?></div>
  <main id="main" class="container customer-auth-page">
    <section class="ui-card customer-auth-card recovery-card">
      <p class="eyebrow">A FRESH START</p><h1>Choose a new password.</h1>
      <p class="customer-muted">Your reset link works once and expires 30 minutes after your administrator creates it.</p>
      <div id="recovery-feedback" class="customer-alert" role="status" hidden></div>
      <div class="loading-form-region" data-loading-region aria-busy="true">
        <div data-loading-placeholder><?php echo app_loading_skeleton('form', 'Preparing password reset…'); ?></div>
        <div data-loading-content inert>
          <form id="recovery-reset-form" method="post" novalidate>
            <label class="ui-field">New password<input name="password" type="password" autocomplete="new-password" required maxlength="72"><span class="customer-help">Use 8–72 bytes with a letter and a number.</span></label>
            <label class="ui-field">Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" required maxlength="72"></label>
            <button class="button button-primary full-width" type="submit" disabled>Set new password</button>
          </form>
        </div>
      </div>
      <a id="recovery-sign-in" class="button button-primary full-width" href="login.php" hidden>Sign in with your new password</a>
      <p class="customer-auth-switch"><a href="forgot-password.php">Request another recovery link</a></p>
      <noscript><p class="customer-alert">Enable JavaScript to set your new password.</p></noscript>
    </section>
  </main>
  <div id="site-footer"></div><div id="site-dialogs"></div>
</body></html>
