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
  <meta name="description" content="Discover thoughtful bags, natural textures, and stories inspired by Filipino craftsmanship.">
  <title>BAG’Oliya — Carry a little heritage</title>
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
  <link rel="stylesheet" href="assets/css/motion.css?v=5">
  <link rel="stylesheet" href="assets/css/styles.css?v=9">
  <script type="module" src="assets/js/app.js?v=5"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css?v=9">
  <link rel="stylesheet" href="assets/css/theme.css?v=5">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="home">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="home-page">
<section class="hero container" aria-labelledby="hero-title">
      <div class="hero-copy"><p class="eyebrow"><span class="eyebrow-line"></span> WOVEN WITH PURPOSE</p><h1 id="hero-title">A little craft.<br>A lot of <em>character.</em></h1><p class="hero-description">Discover bags that carry more than your essentials. Thoughtful designs, natural textures, and stories of Filipino craftsmanship.</p><a class="button button-primary" href="catalog.php">Find your next favorite <svg class="icon"><use href="#i-arrow"/></svg></a><div class="hero-footnote"><span class="little-star" aria-hidden="true">✳</span><span>Made slowly. Carried for years.</span></div></div>
      <div class="hero-visual"><picture><source srcset="assets/images/hero-bags.webp" type="image/webp"><img class="hero-image" src="assets/images/hero-bags.png" alt="Illustrative woven tote and rattan crossbody bags in warm natural light" width="1200" height="800" fetchpriority="high"></picture><div class="hero-image-label"><span>THE EVERYDAY COLLECTION</span><strong>Natural by design.</strong></div><div class="craft-stamp" aria-label="Inspired by Filipino craftsmanship"><span>FILIPINO</span><svg class="icon"><use href="#i-leaf"/></svg><span>CRAFT & SOUL</span></div></div>
    </section>

<div class="values-strip container"><div><svg class="icon"><use href="#i-hand"/></svg><span>Craft at the heart<small>Inspired by skilled hands</small></span></div><div><svg class="icon"><use href="#i-leaf"/></svg><span>Beautifully natural<small>Textures with a little soul</small></span></div><div><svg class="icon"><use href="#i-bag"/></svg><span>Made for real life<small>From slow mornings to new places</small></span></div></div>

<section class="category-section container" aria-labelledby="category-title">
  <div class="section-heading"><div><p class="eyebrow">A LITTLE SOMETHING FOR EVERY DAY</p><h2 id="category-title">Find your kind of carry.</h2></div></div>
  <div class="home-categories">
    <a class="home-category" href="catalog.php?category=Casual"><div><span class="eyebrow">MADE FOR THE EVERYDAY</span><h3>Casual</h3><p>Easy shapes. Everyday favorites.</p><span class="category-shop-link">Shop casual <span aria-hidden="true">↗</span></span></div><span class="category-photo product-photo" role="img" aria-label="Natural woven everyday tote" style="background-image:url('assets/images/catalog-bags.webp');background-position:0% 0%"></span></a>
    <a class="home-category" href="catalog.php?category=Premium"><div><span class="eyebrow">A LITTLE EXTRA CHARACTER</span><h3>Premium</h3><p>Crafted details, considered style.</p><span class="category-shop-link">Shop premium <span aria-hidden="true">↗</span></span></div><span class="category-photo product-photo" role="img" aria-label="Terracotta woven shoulder bag" style="background-image:url('assets/images/catalog-bags.webp');background-position:100% 0%"></span></a>
    <a class="home-category" href="catalog.php?category=Deluxe"><div><span class="eyebrow">FOR YOUR SPECIAL MOMENTS</span><h3>Deluxe</h3><p>Distinctive pieces to hold onto.</p><span class="category-shop-link">Shop deluxe <span aria-hidden="true">↗</span></span></div><span class="category-photo product-photo" role="img" aria-label="Structured rattan occasion handbag" style="background-image:url('assets/images/catalog-bags.webp');background-position:0% 90%"></span></a>
  </div>
</section>

<section class="featured-section container" aria-labelledby="featured-title">
  <div class="section-heading"><div><p class="eyebrow">YOUR NEXT FAVORITE IS WAITING</p><h2 id="featured-title">Fresh finds. Lasting favorites.</h2></div><a class="section-link" href="catalog.php">View all bags <svg class="icon"><use href="#i-arrow"/></svg></a></div>
  <div id="featured-grid" class="product-grid home-product-grid" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('cards', 'Loading featured bags…'); ?></div>
  <noscript><p>Enable JavaScript to see the sample collection.</p></noscript>
</section>



<section id="makers" class="makers-section container" aria-labelledby="makers-title"><div class="section-heading"><div><p class="eyebrow">THE PEOPLE BEHIND THE PIECES</p><h2 id="makers-title">Made with heart.</h2></div><a class="section-link" href="makers.php">Meet all makers <svg class="icon"><use href="#i-arrow"/></svg></a></div><div class="maker-grid"><article class="maker-card"><div class="maker-monogram">LM<span aria-hidden="true">✳</span></div><p class="eyebrow">BICOL · ABACA WEAVING</p><h3>Lina Mendoza</h3><p>Natural fibers, patient hands, and a love for the everyday. Meet the inspiration behind our abaca pieces.</p><div class="maker-card-links"><a href="maker.php?id=1">Visit the shop <span aria-hidden="true">↗</span></a></div></article><article class="maker-card"><div class="maker-monogram maker-monogram-rattan">ER<span aria-hidden="true">✳</span></div><p class="eyebrow">CEBU · RATTAN CRAFT</p><h3>Elena Reyes</h3><p>Warm honey tones and sculptural shapes. A celebration of the possibilities woven into rattan.</p><div class="maker-card-links"><a href="maker.php?id=2">Visit the shop <span aria-hidden="true">↗</span></a></div></article><article class="maker-card"><div class="maker-monogram maker-monogram-loom">RV<span aria-hidden="true">✳</span></div><p class="eyebrow">ILOCOS · HERITAGE TEXTILES</p><h3>Rosa Villanueva</h3><p>Patterns that tell stories. Traditional textile inspiration finds a place in a modern wardrobe.</p><div class="maker-card-links"><a href="maker.php?id=4">Visit the shop <span aria-hidden="true">↗</span></a></div></article></div></section>


  </main>
  <div id="site-footer"></div>
  <div id="site-dialogs"></div>
</body>
</html>
