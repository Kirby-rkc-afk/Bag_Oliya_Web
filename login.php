<?php
require_once __DIR__.'/includes/pages.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23"><title>Log in — BAG’Oliya</title><script src="assets/js/theme.js"></script>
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
<body data-page="login"><div id="site-header"></div><main id="main" class="container customer-auth-page"><section class="ui-card customer-auth-card"><p class="eyebrow">A LITTLE MORE CONNECTED</p><h1>Welcome back.</h1><p class="customer-muted">Your everyday favorites are waiting.</p><div id="login-feedback" class="customer-alert" role="alert" hidden></div><form id="customer-login-form" method="post" novalidate><label class="ui-field">Email address<input name="email" type="email" autocomplete="username" required placeholder="maria@example.com"></label><label class="ui-field">Password<input name="password" type="password" autocomplete="current-password" required placeholder="Your password"></label><button class="button button-primary full-width" type="submit" disabled data-handler-pending>Log in</button></form><p class="customer-auth-switch">New here? <a href="register.php">Create an account</a></p><div class="customer-demo-note"><strong>Just trying things out?</strong><p>For the local demonstration, use <span id="demo-login-email">maria@example.com</span> and password <strong>BagOliya2026!</strong>. Seller: lina@example.com | Administrator: admin@example.com.</p></div></section><a class="customer-back-home" href="index.php">← Back to BAG’Oliya</a></main><div id="site-footer"></div><div id="site-dialogs"></div></body></html>
