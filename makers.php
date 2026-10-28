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
  <meta name="description" content="Meet the people and small studios behind the BAG’Oliya sample collection.">
  <title>Meet our makers | BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <link rel="modulepreload" href="assets/js/makers-ui.js?v=4">
  <link rel="modulepreload" href="assets/js/uploads.js">
  <link rel="modulepreload" href="assets/js/loading.js">
  <link rel="modulepreload" href="assets/js/app.js">
  <link rel="modulepreload" href="assets/js/image-assets.js">
  <link rel="modulepreload" href="assets/js/cart-intent.js">
  <link rel="modulepreload" href="assets/js/motion.js">
  <link rel="modulepreload" href="assets/js/connection.js">
  <link rel="modulepreload" href="assets/js/backend.js">
  <link rel="modulepreload" href="assets/js/demo-store.js">
  <link rel="modulepreload" href="assets/js/catalog-data.js">
  <link rel="modulepreload" href="assets/js/order-model.js">
  <link rel="modulepreload" href="assets/js/site-shell.js">
  <link rel="modulepreload" href="assets/js/app.js?v=4">
  <link rel="modulepreload" href="assets/js/ui-utils.js">
  <link rel="icon" href="assets/images/favicon.ico?v=2" type="image/x-icon" sizes="16x16 32x32 48x48">
  <link rel="icon" href="assets/images/favicon-32.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180">
  <link rel="stylesheet" href="assets/css/motion.css?v=5">
  <link rel="stylesheet" href="assets/css/styles.css?v=4">
  <link rel="stylesheet" href="assets/css/seller.css?v=4">
  <script type="module" src="assets/js/makers-ui.js?v=5"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css?v=8">
  <link rel="stylesheet" href="assets/css/theme.css?v=4">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="makers">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="makers-directory container">
    <nav class="maker-breadcrumb" aria-label="Breadcrumb"><a href="index.php">Home</a><span aria-hidden="true">/</span><span aria-current="page">Our makers</span></nav>
    <header class="makers-intro"><p class="eyebrow">THE HANDS BEHIND THE HERITAGE</p><h1>Good things take<br><em>thoughtful hands.</em></h1><p>Get to know the makers and small studios bringing local materials, everyday ideas, and personal stories together.</p><span class="demo-tag">ILLUSTRATIVE MAKER PROFILES · FRONTEND PREVIEW</span></header>
    <form id="maker-directory-filters" class="maker-directory-filters" aria-label="Filter makers">
      <label class="maker-filter-field">Location<select id="maker-location" name="location"><option value="All">All locations</option></select></label>
      <label class="maker-filter-field">Sort by<select id="maker-sort" name="sort"><option value="name">Shop name, A–Z</option><option value="products">Most pieces</option><option value="newest">Newest makers</option></select></label>
    </form>
    <div class="maker-results-heading"><p id="maker-result-count" role="status" aria-live="polite"></p><button id="makers-clear-search" class="text-button" type="button" hidden>Clear search</button></div>
    <div id="maker-directory-grid" class="maker-directory-grid" data-loading-region aria-busy="true">
      <article class="maker-directory-card skeleton-card" aria-hidden="true"><div class="maker-studio-cover bo-skeleton"></div><div class="maker-directory-card-body"><div class="maker-avatar bo-skeleton" style="border-color:transparent"></div><span class="skeleton-line bo-skeleton" style="width:30%;height:8px;margin-bottom:10px"></span><span class="skeleton-line bo-skeleton" style="width:70%;height:22px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:45%;height:11px;margin-bottom:14px"></span><span class="skeleton-line bo-skeleton" style="width:90%;height:11px;margin-bottom:6px"></span><span class="skeleton-line bo-skeleton" style="width:80%;height:11px;margin-bottom:16px"></span></div></article>
      <article class="maker-directory-card skeleton-card" aria-hidden="true"><div class="maker-studio-cover bo-skeleton"></div><div class="maker-directory-card-body"><div class="maker-avatar bo-skeleton" style="border-color:transparent"></div><span class="skeleton-line bo-skeleton" style="width:25%;height:8px;margin-bottom:10px"></span><span class="skeleton-line bo-skeleton" style="width:65%;height:22px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:40%;height:11px;margin-bottom:14px"></span><span class="skeleton-line bo-skeleton" style="width:85%;height:11px;margin-bottom:6px"></span><span class="skeleton-line bo-skeleton" style="width:75%;height:11px;margin-bottom:16px"></span></div></article>
      <article class="maker-directory-card skeleton-card" aria-hidden="true"><div class="maker-studio-cover bo-skeleton"></div><div class="maker-directory-card-body"><div class="maker-avatar bo-skeleton" style="border-color:transparent"></div><span class="skeleton-line bo-skeleton" style="width:35%;height:8px;margin-bottom:10px"></span><span class="skeleton-line bo-skeleton" style="width:72%;height:22px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:48%;height:11px;margin-bottom:14px"></span><span class="skeleton-line bo-skeleton" style="width:88%;height:11px;margin-bottom:6px"></span><span class="skeleton-line bo-skeleton" style="width:82%;height:11px;margin-bottom:16px"></span></div></article>
    </div>
    <div id="makers-empty" class="empty-state" hidden><h2>No makers found, just yet.</h2><p>Try a different name, material, or location.</p><button id="makers-reset" class="button button-outline" type="button">Show all makers</button></div>
  </main>
  <div id="site-footer"></div><div id="site-dialogs"></div>
</body>
</html>
