<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23"><title>Create an account — BAG’Oliya</title><script src="assets/js/theme.js"></script>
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
  <link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css"><link rel="stylesheet" href="assets/css/customer.css"><script type="module" src="assets/js/customer-ui.js?v=19"></script>  <link rel="stylesheet" href="assets/css/public-shell.css">
  <link rel="stylesheet" href="assets/css/theme.css">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="register"><div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div><main id="main" class="container customer-auth-page"><section class="ui-card customer-auth-card"><p class="eyebrow">COME CARRY A LITTLE HERITAGE</p><h1>Make yourself at home.</h1><p class="customer-muted">Create a Customer profile to explore your everyday finds.</p><div id="register-feedback" class="customer-alert" role="alert" hidden></div><noscript><p class="customer-alert">Enable JavaScript to create an account and use your BAG’Oliya account.</p></noscript><div class="loading-form-region" data-loading-region aria-busy="true"><div data-loading-placeholder><?php echo app_loading_skeleton('form', 'Preparing account registration…'); ?></div><div data-loading-content inert><form id="customer-register-form" method="post" novalidate><label class="ui-field">Full name<input name="name" autocomplete="name" required placeholder="Your full name"></label><label class="ui-field">Email address<input name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label><label class="ui-field">Password<input name="password" type="password" autocomplete="new-password" required placeholder="Choose a password"><span class="customer-help">At least 8 characters with a letter and a number.</span></label><label class="ui-field">Confirm password<input name="confirmPassword" type="password" autocomplete="new-password" required placeholder="Enter your password again"></label><button class="button button-primary full-width" type="submit" disabled data-handler-pending>Create account</button></form></div></div><p class="customer-auth-switch">Already part of the story? <a href="login.php">Log in</a></p><div class="customer-demo-note"><p>Want to sell your own pieces? Apply from your account after registering.</p></div></section><a class="customer-back-home" href="index.php">← Back to BAG’Oliya</a></main><div id="site-footer"></div><div id="site-dialogs"></div></body></html>
