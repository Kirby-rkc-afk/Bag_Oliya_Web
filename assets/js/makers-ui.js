import { finishLoading } from './loading.js';
import './app.js';
import { bundledImageUrl, isCatalogSprite } from './image-assets.js';
import { getDemoState, isProductVisible } from './demo-store.js';
import { el, money } from './ui-utils.js';

const $ = (selector) => document.querySelector(selector);
const page = document.body.dataset.page;
const parameters = new URLSearchParams(location.search);
const filters = { search: parameters.get('q') || '', location: parameters.get('location') || 'All', sort: parameters.get('sort') || 'name', material: 'All', category: 'All' };
const visibleProducts = (state, creator) => state.products.filter((product) => product.sellerId === creator.sellerId && isProductVisible(state, product));
const activeCreators = (state) => state.creators.filter((creator) => creator.active !== false && !creator.hidden);
let currentCreator = null;

function imageUrl(value) {
  return typeof value === 'string' && (/^assets\/[a-zA-Z0-9_./-]+$/.test(value) || (/^api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)$/.test(value) || /^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(value))) ? bundledImageUrl(value) : '';
}
function photo(product) {
  const src = imageUrl(product.image || product.images?.[0]);
  if (src && product.imagePosition && isCatalogSprite(src)) return el('span', { class: 'product-photo', role: 'img', 'aria-label': product.name, style: `background-image:url('${src}');background-position:${product.imagePosition}` });
  return src ? el('img', { src, alt: product.name, loading: 'lazy' }) : el('span', { class: 'maker-bag-placeholder', role: 'img', 'aria-label': 'Product photo unavailable', text: 'BAG’Oliya' });
}
function avatar(creator, large = false) {
  const url = imageUrl(creator.profilePhoto);
  return el('div', { class: `maker-avatar ${large ? 'maker-avatar-large' : ''}` }, url ? el('img', { src: url, alt: creator.name }) : el('span', { 'aria-hidden': 'true', text: (creator.name || creator.shopName || 'BO').split(/\s+/).map((part) => part[0]).slice(0, 2).join('') }));
}
function cover(creator, extra = '') {
  const url = imageUrl(creator.coverPhoto);
  return el('div', { class: `maker-studio-cover ${extra}` }, url ? el('img', { src: url, alt: '', loading: 'lazy' }) : el('div', { class: 'maker-cover-pattern', 'aria-hidden': 'true' }, el('span', { text: '✦' }), el('span', { text: 'MADE WITH HEART' })));
}
function makerCard(creator, state) {
  const products = visibleProducts(state, creator);
  const materials = [...new Set(products.map((product) => product.material))].slice(0, 3);
  const card = el('article', { class: 'maker-directory-card', 'data-maker-id': creator.id },
    el('a', { href: `maker.php?id=${creator.id}`, class: 'maker-cover-link', 'aria-label': `Visit ${creator.shopName || creator.name}` }, cover(creator)),
    el('div', { class: 'maker-directory-card-body' }, avatar(creator),
      el('p', { class: 'maker-card-location', text: creator.location || 'Philippines' }),
      el('h2', {}, el('a', { href: `maker.php?id=${creator.id}`, text: creator.shopName || creator.name })),
      el('p', { class: 'maker-card-person', text: `with ${creator.name}` }),
      el('p', { class: 'maker-card-tagline', text: creator.tagline || 'Thoughtful pieces, carefully made by hand.' }),
      el('div', { class: 'maker-materials' }, ...materials.map((material) => el('span', { text: material }))),
      el('div', { class: 'maker-card-bottom' }, el('span', { text: `${products.length} ${products.length === 1 ? 'piece' : 'pieces'}` }), el('a', { href: `maker.php?id=${creator.id}`, text: 'Meet the maker ↗' }))));
  card.addEventListener('click', (event) => {
    if (event.target.closest('a')) return;
    window.location.assign(`maker.php?id=${creator.id}`);
  });
  return card;
}
function renderDirectory() {
  const state = getDemoState();
  const creators = activeCreators(state);
  const location = $('#maker-location');
  if (location && location.options.length === 1) {
    [...new Set(creators.map((creator) => creator.location).filter(Boolean))].sort().forEach((value) => location.append(el('option', { value, text: value })));
    if ([...location.options].some((option) => option.value === filters.location)) location.value = filters.location;
    else filters.location = 'All';
  }
  const query = filters.search.trim().toLocaleLowerCase();
  const results = creators.filter((creator) => {
    const products = visibleProducts(state, creator);
    return (filters.location === 'All' || creator.location === filters.location) && (!query || [creator.name, creator.shopName, creator.tagline, creator.location, ...products.map((product) => product.material)].join(' ').toLocaleLowerCase().includes(query));
  });
  if (filters.sort === 'products') results.sort((a, b) => visibleProducts(state, b).length - visibleProducts(state, a).length || (a.shopName || a.name).localeCompare(b.shopName || b.name));
  else if (filters.sort === 'newest') results.sort((a, b) => String(b.memberSince || '').localeCompare(String(a.memberSince || '')) || b.id - a.id);
  else results.sort((a, b) => (a.shopName || a.name).localeCompare(b.shopName || b.name));
  $('#maker-directory-grid')?.replaceChildren(...results.map((creator) => makerCard(creator, state)));
  finishLoading($('#maker-directory-grid'));
  const count = $('#maker-result-count');
  if (count) count.textContent = `${results.length} ${results.length === 1 ? 'maker' : 'makers'}${filters.search.trim() ? ` matching “${filters.search.trim()}”` : ' to discover'}`;
  if ($('#makers-clear-search')) $('#makers-clear-search').hidden = !filters.search.trim();
  if ($('#makers-empty')) $('#makers-empty').hidden = results.length > 0;
  const queryParameters = new URLSearchParams();
  if (filters.search.trim()) queryParameters.set('q', filters.search.trim());
  if (filters.location !== 'All') queryParameters.set('location', filters.location);
  if (filters.sort !== 'name') queryParameters.set('sort', filters.sort);
  history.replaceState(history.state, '', `${locationPath()}${queryParameters.size ? `?${queryParameters}` : ''}`);
}
function locationPath() { return window.location.pathname; }
function textParagraphs(value) {
  const paragraphs = Array.isArray(value) ? value : String(value || '').split(/\n\s*\n/);
  return paragraphs.filter(Boolean).map((paragraph) => el('p', { text: paragraph }));
}
function collectionCard(product) {
  const effectivePrice = product.salePrice || product.price;
  return el('article', { class: 'product-card maker-collection-card', 'data-product-id': product.id },
    el('a', { href: `product.php?id=${product.id}`, class: 'maker-product-image', 'aria-label': `View ${product.name}` }, photo(product)),
    el('div', { class: 'product-info' }, el('p', { class: 'product-category', text: `${product.category} · ${product.material}` }), el('h3', { class: 'product-name' }, el('a', { href: `product.php?id=${product.id}`, text: product.name })), el('div', { class: 'maker-product-bottom' }, el('span', { class: 'product-price', text: money(effectivePrice) }), product.salePrice ? el('del', { text: money(product.price) }) : null, el('span', { class: 'maker-stock', text: product.stock ? 'Small batch' : 'Out of stock' }))));
}
function renderMakerCollection() {
  if (!currentCreator) return;
  const state = getDemoState();
  const search = filters.search.trim().toLocaleLowerCase();
  const products = visibleProducts(state, currentCreator).filter((product) => (filters.material === 'All' || product.material === filters.material) && (filters.category === 'All' || product.category === filters.category) && (!search || [product.name, product.material, product.color].join(' ').toLocaleLowerCase().includes(search)));
  if (filters.sort === 'price-asc') products.sort((a, b) => (a.salePrice || a.price) - (b.salePrice || b.price));
  else if (filters.sort === 'price-desc') products.sort((a, b) => (b.salePrice || b.price) - (a.salePrice || a.price));
  else if (filters.sort === 'name') products.sort((a, b) => a.name.localeCompare(b.name));
  $('#maker-product-grid')?.replaceChildren(...products.map(collectionCard));
  const count = $('#maker-product-count'); if (count) count.textContent = `${products.length} thoughtful ${products.length === 1 ? 'piece' : 'pieces'}`;
  if ($('#maker-products-empty')) $('#maker-products-empty').hidden = products.length > 0;
}
function renderMakerProfile() {
  const id = parameters.get('id');
  const state = getDemoState();
  const creator = id && /^[1-9]\d*$/.test(id) ? activeCreators(state).find((item) => item.id === Number(id)) : null;
  const missing = $('#maker-not-found'); const target = $('#maker-profile-content');
  if (missing) missing.hidden = Boolean(creator);
  if (!target) return;
  if (!creator) { target.replaceChildren(); finishLoading(target); document.title = 'Maker not found | BAG’Oliya'; return; }
  currentCreator = creator;
  document.title = `${creator.shopName || creator.name} | BAG’Oliya`;
  $('#maker-breadcrumb-name').textContent = creator.shopName || creator.name;
  const products = visibleProducts(state, creator);
  const materials = [...new Set(products.map((product) => product.material))];
  const categories = [...new Set(products.map((product) => product.category))];
  const material = el('select', { 'aria-label': 'Filter maker products by material' }, el('option', { value: 'All', text: 'All materials' }), ...materials.map((value) => el('option', { value, text: value })));
  const category = el('select', { 'aria-label': 'Filter maker products by category' }, el('option', { value: 'All', text: 'All collections' }), ...categories.map((value) => el('option', { value, text: value })));
  const sort = el('select', { 'aria-label': 'Sort maker products' }, el('option', { value: 'featured', text: 'Featured pieces' }), el('option', { value: 'price-asc', text: 'Price: low to high' }), el('option', { value: 'price-desc', text: 'Price: high to low' }), el('option', { value: 'name', text: 'Name: A–Z' }));
  if (!['featured', 'price-asc', 'price-desc', 'name'].includes(filters.sort)) filters.sort = 'featured';
  if (!materials.includes(filters.material)) filters.material = 'All';
  if (!categories.includes(filters.category)) filters.category = 'All';
  material.value = filters.material; category.value = filters.category; sort.value = filters.sort;
  target.replaceChildren(
    el('header', { class: 'maker-profile-hero' }, cover(creator, 'maker-profile-cover'),
      el('div', { class: 'maker-profile-identity' }, avatar(creator, true), el('div', { class: 'maker-profile-title' }, el('p', { class: 'eyebrow', text: 'A SMALL STUDIO. A PERSONAL STORY.' }), el('h1', { text: creator.shopName || creator.name }), el('p', { class: 'maker-profile-person', text: `Handcrafted by ${creator.name}` }), el('p', { class: 'maker-profile-tagline', text: creator.tagline || 'Thoughtful pieces, made with care.' })), el('div', { class: 'maker-profile-facts' }, el('span', { text: creator.location || 'Philippines' }), el('span', { text: `${products.length} pieces in this collection` }), el('span', { text: `Making with BAG’Oliya since ${String(creator.memberSince || '2026').slice(0, 4)}` })))),
    el('div', { class: 'maker-story-layout' }, el('section', { class: 'maker-story-copy' }, el('p', { class: 'eyebrow', text: 'GET TO KNOW THE MAKER' }), el('h2', { text: 'A story in every stitch.' }), ...textParagraphs(creator.story || 'Every piece in this studio begins with a love for local craft and the everyday things we carry.')), el('aside', { class: 'maker-process-card' }, el('p', { class: 'eyebrow', text: 'FROM MATERIAL TO MEANING' }), el('h2', { text: 'Made with intention.' }), ...textParagraphs(creator.process || 'Prepared with care, brought together by hand, and finished one piece at a time.'), el('div', { class: 'maker-materials' }, ...materials.map((value) => el('span', { text: value }))))),
    el('section', { class: 'maker-collection', 'aria-labelledby': 'maker-collection-title' }, el('div', { class: 'section-heading' }, el('div', {}, el('p', { class: 'eyebrow', text: 'FROM THIS MAKER’S HANDS' }), el('h2', { id: 'maker-collection-title', text: 'Find your next companion.' })), el('a', { href: 'catalog.php', class: 'text-button', text: 'Explore all bags ↗' })), el('div', { class: 'maker-shop-filters' }, material, category, sort), el('p', { id: 'maker-product-count', class: 'maker-product-count', role: 'status', 'aria-live': 'polite' }), el('div', { id: 'maker-product-grid', class: 'maker-product-grid' }), el('div', { id: 'maker-products-empty', class: 'empty-state', hidden: true }, el('h3', { text: 'More good things are on their way.' }), el('p', { text: 'Try another filter, or explore the other makers in our community.' }), el('a', { href: 'makers.php', class: 'button button-outline', text: 'Meet another maker' }))),
    el('p', { class: 'maker-illustrative-note', text: 'Initial maker profiles and catalog images are illustrative. Checkout uses cash on delivery or simulated payment.' }));
  finishLoading(target);
  material.addEventListener('change', () => { filters.material = material.value; renderMakerCollection(); });
  category.addEventListener('change', () => { filters.category = category.value; renderMakerCollection(); });
  sort.addEventListener('change', () => { filters.sort = sort.value; renderMakerCollection(); });
  renderMakerCollection();
}

function bindControls() {
  const search = $('#catalog-search');
  const location = $('#maker-location');
  const sort = $('#maker-sort');
  if (search) {
    search.value = filters.search;
    search.oninput = () => { filters.search = search.value; renderDirectory(); };
  }
  if (location) {
    location.onchange = () => { filters.location = location.value; renderDirectory(); };
  }
  if (sort) {
    if (['name', 'products', 'newest'].includes(filters.sort)) sort.value = filters.sort; else filters.sort = 'name';
    sort.onchange = () => { filters.sort = sort.value; renderDirectory(); };
  }
  const form = $('#maker-directory-filters');
  if (form) form.onsubmit = (event) => { event.preventDefault(); renderDirectory(); };
  const resetBtn = $('#makers-reset');
  if (resetBtn) resetBtn.onclick = () => {
    Object.assign(filters, { search: '', location: 'All', sort: 'name' });
    const s = $('#catalog-search'); if (s) s.value = '';
    const l = $('#maker-location'); if (l) l.value = 'All';
    const so = $('#maker-sort'); if (so) so.value = 'name';
    renderDirectory();
    s?.focus();
  };
  const clearBtn = $('#makers-clear-search');
  if (clearBtn) clearBtn.onclick = () => {
    filters.search = '';
    const s = $('#catalog-search'); if (s) s.value = '';
    renderDirectory();
    s?.focus();
  };
}

if (page === 'makers') {
  bindControls();
  renderDirectory();
  window.addEventListener('bagoliya:shell-mounted', bindControls);
} else if (page === 'maker') renderMakerProfile();

window.addEventListener('storage', (event) => {
  if (event.key !== 'bagoliya:workspace:v1' && event.key !== null) return;
  if (page === 'makers') renderDirectory(); else if (page === 'maker') renderMakerProfile();
});
