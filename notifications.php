<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#4a2f23">
  <title>Delivery updates — BAG’Oliya</title><script src="assets/js/theme.js"></script>
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/motion.css"><link rel="stylesheet" href="assets/css/styles.css"><link rel="stylesheet" href="assets/css/workspace.css?v=10"><link rel="stylesheet" href="assets/css/customer.css?v=25"><link rel="stylesheet" href="assets/css/public-shell.css?v=10"><link rel="stylesheet" href="assets/css/theme.css"><link rel="stylesheet" href="assets/css/notifications.css?v=10">
  <script type="module" src="assets/js/customer-ui.js?v=25"></script><script type="module" src="assets/js/notifications.js?v=10"></script>
</head>
<body data-page="notifications">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?></div>
  <main id="main" class="container customer-page">
    <nav id="customer-nav" class="customer-nav" aria-label="Account navigation"></nav>
    <div class="customer-heading"><div><p class="eyebrow">FOLLOW YOUR BAG’S JOURNEY</p><h1>Delivery updates.</h1><p>New milestones, saved in one place.</p></div><span id="notifications-unread" class="customer-list-count" aria-live="polite">Loading updates…</span></div>
    <p id="notifications-feedback" class="notifications-feedback" role="status" aria-live="polite" hidden></p>
    <section id="notifications-content" class="ui-card notifications-card" data-loading-region aria-busy="true" aria-label="Your delivery updates"><?php echo app_loading_skeleton('form', 'Loading your delivery updates…'); ?></section>
    <noscript><p>Enable JavaScript to view your account’s delivery updates.</p></noscript>
  </main>
  <div id="site-footer"></div><div id="site-dialogs"></div>
</body>
</html>
