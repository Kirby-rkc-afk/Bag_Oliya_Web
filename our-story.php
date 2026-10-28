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
  <meta name="description" content="The story behind BAG’Oliya: thoughtful bags, local craftsmanship, and a little heritage for every day.">
  <title>Our Story | BAG’Oliya</title>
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
  <link rel="stylesheet" href="assets/css/styles.css?v=4">
  <script type="module" src="assets/js/app.js?v=4"></script>
  <link rel="stylesheet" href="assets/css/public-shell.css?v=4">
  <link rel="stylesheet" href="assets/css/theme.css?v=4">
  <link rel="stylesheet" href="assets/css/uploads.css">
  <script type="module" src="assets/js/uploads.js"></script>
</head>
<body data-page="story">
  <div id="site-header" data-loading-region aria-busy="true"><?php echo app_loading_skeleton('header', 'Loading BAG’Oliya navigation…'); ?><noscript><a href="index.php">Home</a> · <a href="catalog.php">Shop all bags</a> · <a href="login.php">Sign in</a></noscript></div>
  <main id="main" class="our-story-page">
    <header class="story-page-heading container"><p class="eyebrow">THE STORY BEHIND BAG’OLIYA</p><h1>A little heritage.<br><em>Carried every day.</em></h1><p>Rooted in Filipino craft. Made for the places life takes you.</p></header>
    <section id="our-story" class="story-section container" aria-labelledby="story-title"><div class="story-visual"><picture><source srcset="assets/images/hero-bags.webp" type="image/webp"><img src="assets/images/hero-bags.png" alt="A close view of woven sample bags showing the textures that inspire our collection" width="800" height="900" loading="lazy"></picture><span class="story-image-caption">A CLOSER LOOK AT THE LITTLE THINGS</span></div><div class="story-copy"><p class="eyebrow">MORE THAN SOMETHING YOU CARRY</p><h2 id="story-title">There’s a story<br>in every <em>stitch.</em></h2><p>BAG’Oliya is a space to discover Filipino-inspired bags and the people and traditions behind them. From woven textures to everyday silhouettes, we celebrate the beauty of thoughtful craft.</p><p>Our vision is simple: bring local craftsmanship closer to your everyday.</p><a class="button button-outline" href="makers.php">Get to know our makers <svg class="icon"><use href="#i-arrow"/></svg></a></div></section>
    <section class="story-principles container" aria-labelledby="story-principles-title"><div><p class="eyebrow">WHAT WE BELIEVE IN</p><h2 id="story-principles-title">Thoughtful, from the start.</h2></div><div class="story-principle-grid"><article><span aria-hidden="true">01</span><h3>Craft has a place.</h3><p>Natural fibers, woven textures, and the knowledge passed between skilled hands deserve a place in everyday life.</p></article><article><span aria-hidden="true">02</span><h3>People make the difference.</h3><p>Behind every studio is a person with a story. We make room for those voices alongside the pieces they create.</p></article><article><span aria-hidden="true">03</span><h3>Carry with intention.</h3><p>We look for useful shapes and considered details: pieces to reach for on familiar days and new adventures.</p></article></div></section>
  </main>
  <div id="site-footer"></div>
  <div id="site-dialogs"></div>
</body>
</html>
