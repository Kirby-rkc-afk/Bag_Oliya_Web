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
  <meta name="description" content="Explore the BAG’Oliya sample collection. Find bags by category, material, color, maker, and price.">
  <title>Shop all bags — BAG’Oliya</title>
  <script src="assets/js/theme.js"></script>
  <script src="assets/js/catalog-layout.js"></script>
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
  <link rel="stylesheet" href="assets/css/motion.css?v=5">
  <link rel="stylesheet" href="assets/css/styles.css?v=10">
  <script type="module" src="assets/js/app.js?v=4"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css?v=9">
  <link rel="stylesheet" href="assets/css/theme.css?v=6">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="catalog">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="catalog-page">
<div class="container">
  <nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="index.php">Home</a></li><li><span aria-current="page">All bags</span></li></ol></nav>
</div>
<section id="collection" class="collection catalog-collection container" aria-labelledby="collection-title">
  <div class="page-intro"><p class="eyebrow">THE BAG’OLIYA COLLECTION</p><h1 id="collection-title" tabindex="-1">All bags<span class="heading-dot">.</span></h1><p>Find your fit. From easy everyday totes to something a little special.</p></div>
<div class="catalog-toolbar"><div class="category-tabs" id="category-filters" role="group" aria-label="Bag category"><button class="active" data-category="All" aria-pressed="true">All bags <span>08</span></button><button data-category="Casual" aria-pressed="false">Casual</button><button data-category="Premium" aria-pressed="false">Premium</button><button data-category="Deluxe" aria-pressed="false">Deluxe <span class="deluxe-star" aria-hidden="true">✦</span></button></div><label class="sort-control">Sort by <select id="sort-filter" aria-label="Sort bags"><option value="featured">Featured</option><option value="newest">Newest arrivals</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name-asc">Name: A to Z</option></select></label></div>
      <div class="catalog-layout"><aside class="catalog-sidebar"><details id="catalog-filters" open><summary>Refine your finds <span aria-hidden="true">+</span></summary><div class="filter-content"><div class="filter-heading"><h3>A little more you</h3><button class="text-button" id="reset-filters">Reset</button></div><label class="filter-field" for="material-filter">Material<select id="material-filter"><option value="All">All materials</option><option>Abaca</option><option>Rattan</option><option>Pandan</option><option>Inabel</option><option>Canvas</option></select></label><label class="filter-field" for="color-filter">Color<select id="color-filter"><option value="All">All colors</option><option>Natural</option><option>Honey</option><option>Terracotta</option><option>Olive</option><option>Cocoa</option></select></label><label class="filter-field" for="creator-filter">Maker<select id="creator-filter"><option value="All">All makers</option></select></label><div class="price-field"><label for="price-filter">Your price range</label><input type="range" id="price-filter" min="0" max="4000" value="4000" step="50"><div class="price-labels"><span>₱0</span><output id="price-value" for="price-filter">₱4,000</output></div><div class="price-bounds"><label for="minimum-price">Minimum<input id="minimum-price" type="number" min="0" step="50" value="0" inputmode="decimal" aria-label="Minimum price in pesos"></label><label for="maximum-price">Maximum<input id="maximum-price" type="number" min="0" step="50" value="4000" inputmode="decimal" aria-label="Maximum price in pesos"></label></div><p id="catalog-price-error" class="catalog-price-error" role="alert" hidden>Minimum price must not be above the maximum.</p></div><div class="sidebar-note"><svg class="icon"><use href="#i-leaf"/></svg><p>A beautiful bag.<br><strong>A story worth carrying.</strong></p><a href="our-story.php">Get to know BAG’Oliya <span aria-hidden="true">↗</span></a></div></div></details></aside><div class="catalog-results"><div class="results-meta"><p id="result-count" role="status" aria-live="polite">8 thoughtful finds</p><span class="demo-tag">SAMPLE COLLECTION</span></div><div id="active-filters" class="active-filters" aria-label="Active filters"></div><div id="product-grid" class="product-grid" data-loading-region aria-busy="true"><article class="product-card skeleton-card" aria-hidden="true"><div class="product-image bo-skeleton"></div><div class="product-info"><span class="skeleton-line bo-skeleton" style="width:36%;height:9px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:82%;height:16px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:48%;height:11px;margin-bottom:12px"></span><span class="skeleton-line bo-skeleton" style="width:28%;height:15px"></span></div></article><article class="product-card skeleton-card" aria-hidden="true"><div class="product-image bo-skeleton"></div><div class="product-info"><span class="skeleton-line bo-skeleton" style="width:32%;height:9px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:76%;height:16px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:52%;height:11px;margin-bottom:12px"></span><span class="skeleton-line bo-skeleton" style="width:34%;height:15px"></span></div></article><article class="product-card skeleton-card" aria-hidden="true"><div class="product-image bo-skeleton"></div><div class="product-info"><span class="skeleton-line bo-skeleton" style="width:40%;height:9px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:85%;height:16px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:44%;height:11px;margin-bottom:12px"></span><span class="skeleton-line bo-skeleton" style="width:30%;height:15px"></span></div></article><article class="product-card skeleton-card" aria-hidden="true"><div class="product-image bo-skeleton"></div><div class="product-info"><span class="skeleton-line bo-skeleton" style="width:30%;height:9px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:78%;height:16px;margin-bottom:8px"></span><span class="skeleton-line bo-skeleton" style="width:50%;height:11px;margin-bottom:12px"></span><span class="skeleton-line bo-skeleton" style="width:32%;height:15px"></span></div></article></div><div id="catalog-empty" class="empty-state" hidden><svg class="icon"><use href="#i-search"/></svg><h3>No bags found, just yet.</h3><p>Try a different search or give your filters a fresh start.</p><button class="button button-outline" data-action="reset-filters">Explore all bags</button></div><noscript><p class="empty-state">Please enable JavaScript to explore the collection and use the shopping bag.</p></noscript><nav id="catalog-pagination" class="catalog-pagination" aria-label="Catalog pagination"></nav><div class="collection-end"><span></span><p>Small details. Lasting impressions.</p><span></span></div></div></div>
    
</section>
  </main>
  <div id="site-footer"></div>
  <div id="site-dialogs"></div>
</body>
</html>
