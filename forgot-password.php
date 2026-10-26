<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23">
  <title>Recover your account — BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/motion.css"><link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css"><link rel="stylesheet" href="assets/css/customer.css"><link rel="stylesheet" href="assets/css/public-shell.css"><link rel="stylesheet" href="assets/css/theme.css"><link rel="stylesheet" href="assets/css/recovery.css">
  <script type="module" src="assets/js/recovery.js"></script>
</head>
<body data-page="recovery-request">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?></div>
  <main id="main" class="container customer-auth-page">
    <section class="ui-card customer-auth-card recovery-card">
      <p class="eyebrow">LET’S GET YOU BACK IN</p><h1>Recover your account.</h1>
      <p class="customer-muted">Enter your account email. An administrator will verify your identity and give you a secure link to choose a new password.</p>
      <div id="recovery-feedback" class="customer-alert" role="status" hidden></div>
      <div class="loading-form-region" data-loading-region aria-busy="true">
        <div data-loading-placeholder><?php echo app_loading_skeleton('form', 'Preparing account recovery…'); ?></div>
        <div data-loading-content inert>
          <form id="recovery-request-form" method="post" novalidate>
            <label class="ui-field">Email address<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label>
            <button class="button button-primary full-width" type="submit" disabled>Request account recovery</button>
          </form>
        </div>
      </div>
      <p class="customer-help recovery-help">This local website uses administrator-issued recovery links. Contact your administrator after submitting; a link will not be emailed automatically.</p>
      <p class="customer-auth-switch"><a href="login.php">Back to sign in</a></p>
      <noscript><p class="customer-alert">Enable JavaScript to request account recovery.</p></noscript>
    </section>
  </main>
  <div id="site-footer"></div><div id="site-dialogs"></div>
</body></html>
