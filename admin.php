<?php
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/loading.php';
app_page_start(basename(__FILE__));
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#4a2f23">
  <title>Administration — BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <link rel="modulepreload" href="assets/js/admin-ui.js">
  <link rel="modulepreload" href="assets/js/uploads.js">
  <link rel="modulepreload" href="assets/js/image-assets.js">
  <link rel="modulepreload" href="assets/js/reporting.js">
  <link rel="modulepreload" href="assets/js/loading.js">
  <link rel="modulepreload" href="assets/js/connection.js">
  <link rel="modulepreload" href="assets/js/backend.js">
  <link rel="modulepreload" href="assets/js/demo-store.js">
  <link rel="modulepreload" href="assets/js/catalog-data.js">
  <link rel="modulepreload" href="assets/js/order-model.js">
  <link rel="modulepreload" href="assets/js/workspace-shell.js">
  <link rel="modulepreload" href="assets/js/ui-utils.js">
  <link rel="icon" href="assets/images/favicon.ico?v=2" type="image/x-icon" sizes="16x16 32x32 48x48">
  <link rel="icon" href="assets/images/favicon-32.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180">
  <link rel="stylesheet" href="assets/css/motion.css">
  <link rel="stylesheet" href="assets/css/styles.css">
  <link rel="stylesheet" href="assets/css/workspace.css?v=10">
  <link rel="stylesheet" href="assets/css/admin.css?v=10">
  <link rel="stylesheet" href="assets/css/recovery.css">
  <link rel="stylesheet" href="assets/css/review-moderation.css">
  <script type="module" src="assets/js/admin-ui.js?v=10"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css">
  <link rel="stylesheet" href="assets/css/theme.css">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body class="workspace-page" data-workspace="admin">
  <div id="workspace-shell" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('workspace', 'Loading your administration workspace…'); ?></div>
  <noscript><p class="container">Enable JavaScript to use the administration preview. <a href="catalog.php">Explore the collection</a>.</p></noscript>
</body>
</html>
