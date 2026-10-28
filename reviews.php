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
  <meta name="description" content="Read verified customer reviews and ratings for handcrafted BAG’Oliya pieces.">
  <title>Customer reviews — BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <link rel="modulepreload" href="assets/js/app.js?v=5">
  <link rel="modulepreload" href="assets/js/reviews.js?v=7">
  <link rel="icon" href="assets/images/favicon.ico?v=2" type="image/x-icon" sizes="16x16 32x32 48x48">
  <link rel="icon" href="assets/images/favicon-32.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="assets/images/favicon.svg?v=2" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="assets/images/favicon-180.png?v=2" sizes="180x180">
  <link rel="stylesheet" href="assets/css/motion.css?v=5">
  <link rel="stylesheet" href="assets/css/styles.css?v=5">
  <script type="module" src="assets/js/app.js?v=5"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css?v=4">
  <link rel="stylesheet" href="assets/css/theme.css?v=4">
  <link rel="stylesheet" href="assets/css/reviews.css?v=7">
  <script type="module" src="assets/js/reviews.js?v=7"></script>
</head>
<body data-page="reviews">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="product-page reviews-dedicated-page">
    <div class="container">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <ol>
          <li><a href="index.php">Home</a></li>
          <li><a href="catalog.php">All bags</a></li>
          <li><a id="reviews-breadcrumb-product" href="catalog.php">Bag details</a></li>
          <li><span aria-current="page">Customer reviews</span></li>
        </ol>
      </nav>
      <a id="back-to-product" class="back-link" href="catalog.php"><span aria-hidden="true">←</span> Back to bag details</a>
      <section id="reviews-product-banner" class="reviews-product-banner" aria-label="Reviewed bag"></section>
      <section id="product-not-found" class="empty-state product-not-found" hidden>
        <svg class="icon"><use href="#i-bag"/></svg>
        <p class="eyebrow">LET’S FIND YOUR NEXT FAVORITE</p>
        <h1>This bag couldn’t be found.</h1>
        <p>It may have moved, or the link may be incomplete. There’s more to discover in the collection.</p>
        <a class="button button-primary" href="catalog.php">Explore all bags <svg class="icon"><use href="#i-arrow"/></svg></a>
      </section>
      <section id="product-reviews" class="product-reviews is-dedicated-reviews" aria-labelledby="product-reviews-title" hidden>
        <div class="section-heading">
          <div>
            <p class="eyebrow">VERIFIED CUSTOMER EXPERIENCES</p>
            <h1 id="product-reviews-title">Customer reviews</h1>
          </div>
          <div id="product-review-summary" class="review-summary" aria-live="polite"></div>
        </div>
        <div id="reviews-page-breakdown" class="reviews-page-breakdown"></div>
        <div class="review-layout">
          <div id="product-review-list" aria-label="Customer reviews"></div>
          <div id="product-review-compose" class="review-compose"></div>
        </div>
      </section>
    </div>
  </main>
  <div id="site-footer"></div>
  <div id="site-dialogs"></div>
</body>
</html>

