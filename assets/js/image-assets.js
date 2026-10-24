// Display-only aliases preserve existing seed records and uploaded image URLs.
const bundledImages = Object.freeze({
  'assets/images/hero-bags.png': 'assets/images/hero-bags.webp',
  'assets/images/catalog-bags.png': 'assets/images/catalog-bags.webp',
});

export function bundledImageUrl(value) {
  return typeof value === 'string' ? (bundledImages[value] || value) : value;
}

export function isCatalogSprite(value) {
  return typeof value === 'string' && /^assets\/images\/catalog-bags\.(?:png|webp)$/.test(value);
}
