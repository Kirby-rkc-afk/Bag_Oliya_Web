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
  <meta name="description" content="Discover the details, material, maker, and availability of your next BAG’Oliya favorite.">
  <title>Bag details — BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <link rel="modulepreload" href="assets/js/app.js?v=4">
  <link rel="modulepreload" href="assets/js/uploads.js">
  <link rel="modulepreload" href="assets/js/loading.js">
  <link rel="modulepreload" href="assets/js/cart-intent.js">
  <link rel="modulepreload" href="assets/js/motion.js">
  <link rel="modulepreload" href="assets/js/image-assets.js">
  <link rel="modulepreload" href="assets/js/connection.js">
  <link rel="modulepreload" href="assets/js/backend.js">
  <link rel="modulepreload" href="assets/js/demo-store.js">
  <link rel="modulepreload" href="assets/js/catalog-data.js">
  <link rel="modulepreload" href="assets/js/order-model.js">
  <link rel="modulepreload" href="assets/js/site-shell.js">
  <link rel="icon" href="assets/images/favicon.ico?v=2" type="image/x-icon" sizes="16x16 32x32 48x48">
  <link rel="icon" href="assets/images/favicon-32.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180">
  <link rel="stylesheet" href="assets/css/motion.css?v=4">
  <link rel="stylesheet" href="assets/css/styles.css?v=5">
  <script type="module" src="assets/js/app.js?v=5"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css?v=4">
  <link rel="stylesheet" href="assets/css/theme.css?v=4">
  <link rel="stylesheet" href="assets/css/reviews.css?v=7">
  <script type="module" src="assets/js/reviews.js?v=7"></script>
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="product">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="product-page">
<div class="container">
  <nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="index.php">Home</a></li><li><a href="catalog.php">All bags</a></li><li><a id="product-breadcrumb-category" href="catalog.php">Collection</a></li><li><span id="product-breadcrumb-name" aria-current="page">Bag details</span></li></ol></nav>
  <a id="back-to-catalog" class="back-link" href="catalog.php"><span aria-hidden="true">←</span> Back to the collection</a>
  <section id="product-page-details" class="product-page-details" aria-label="Product details" data-loading-region aria-busy="true"><div class="product-detail-layout skeleton-detail" aria-hidden="true"><div class="product-detail-image bo-skeleton" style="aspect-ratio:3/4;min-height:360px"></div><div class="product-detail-copy"><span class="skeleton-line bo-skeleton" style="width:30%;height:12px;margin-bottom:14px"></span><span class="skeleton-line bo-skeleton" style="width:75%;height:38px;margin-bottom:16px"></span><span class="skeleton-line bo-skeleton" style="width:45%;height:14px;margin-bottom:20px"></span><span class="skeleton-line bo-skeleton" style="width:32%;height:28px;margin-bottom:24px"></span><span class="skeleton-line bo-skeleton" style="width:90%;height:14px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:85%;height:14px;margin-bottom:28px"></span><div style="display:flex;gap:12px"><span class="skeleton-line bo-skeleton" style="width:110px;height:44px;border-radius:6px"></span><span class="skeleton-line bo-skeleton" style="width:160px;height:44px;border-radius:6px"></span></div></div></div></section>
  <section id="product-not-found" class="empty-state product-not-found" hidden><svg class="icon"><use href="#i-bag"/></svg><p class="eyebrow">LET’S FIND YOUR NEXT FAVORITE</p><h1>This bag couldn’t be found.</h1><p>It may have moved, or the link may be incomplete. There’s more to discover in the collection.</p><a class="button button-primary" href="catalog.php">Explore all bags <svg class="icon"><use href="#i-arrow"/></svg></a></section>
  <section id="product-reviews" class="product-reviews" aria-labelledby="product-reviews-title" hidden>
    <div class="section-heading"><div><p class="eyebrow">FROM EVERYDAY CARRIERS</p><h2 id="product-reviews-title">Customer reviews</h2></div><div id="product-review-summary" class="review-summary" aria-live="polite"></div></div>
    <div class="review-layout"><div id="product-review-list" aria-label="Customer reviews"></div><div id="product-review-compose" class="review-compose"></div></div>
  </section>
  <section class="related-section" aria-labelledby="related-title"><div class="section-heading"><div><p class="eyebrow">THERE’S MORE TO DISCOVER</p><h2 id="related-title">You might also love.</h2></div><a class="section-link" href="catalog.php">View all bags <svg class="icon"><use href="#i-arrow"/></svg></a></div><div id="related-grid" class="product-grid related-grid" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('cards', 'Loading related bags…', 3); ?></div></section>
  <noscript><p class="empty-state">Enable JavaScript to view this sample bag and its shopping controls. <a href="catalog.php">Back to the collection</a>.</p></noscript>
</div>
  </main>
  <div id="site-footer"></div>
  <div id="site-dialogs"></div>
</body>
</html>
