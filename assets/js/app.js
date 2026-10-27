import { finishLoading } from './loading.js';
import { products as catalogProducts, filterProducts, cartTotals, paginateProducts } from './catalog-data.js';
import { readLists, saveLists, flushLists, getSaveError } from './backend.js';
import { mountSiteShell } from './site-shell.js';
import { getDemoState, isProductVisible } from './demo-store.js';
import { rememberCartIntent, resumeCartIntent } from './cart-intent.js';
import { pulseFeedback, closeWithMotion } from './motion.js';
import { bundledImageUrl, isCatalogSprite } from './image-assets.js';

mountSiteShell();

function mapWorkspaceProducts(source) {
return source.products.filter((product) => isProductVisible(source, product)).map((product) => {
  const original = catalogProducts.find((item) => item.id === product.id);
  const creator = source.creators.find((item) => item.id === product.creatorId);
  return { ...product, badge: product.featured ? 'Featured' : product.badge, regularPrice: Number(product.price), price: product.salePrice > 0 && product.salePrice < product.price ? product.salePrice : product.price, creator: creator?.name || product.creator, maker: creator?.name || product.creator, location: creator?.location || product.location || '', image: product.image || original?.image || 'assets/images/hero-bags.png', imagePosition: product.imagePosition || '', details: Array.isArray(product.details) ? product.details : [`Material: ${product.material}`, `Color: ${product.color}`, 'See the maker’s story for more about this design.'], story: creator?.story || product.story || 'A sample design from the BAG’Oliya collection.' };
}).sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
}
let workspace = getDemoState();
let products = mapWorkspaceProducts(workspace);

let priceCeiling = Math.max(4000, ...products.map((product) => Math.ceil(Number(product.price) / 500) * 500));
const STORAGE_KEY = 'bagoliya:frontend:v1';
const CATALOG_URL_KEY = 'bagoliya:catalog-url:v1';
const page = document.body.dataset.page || 'home';
const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const productMap = new Map(products.map((product) => [product.id, product]));
const defaults = { search: '', category: 'All', material: 'All', color: 'All', creator: 'All', minPrice: 0, maxPrice: priceCeiling, sort: 'featured', savedOnly: false, page: 1, pageSize: 8 };
const resumedCart = page === 'cart' && workspace.session ? await resumeCartIntent({
  userId: workspace.session.userId, products, readLists, saveLists,
  ownedSellerIds: workspace.creators.filter((creator) => String(creator.userId) === String(workspace.session.userId)).map((creator) => creator.sellerId),
}) : { status: 'none' };
const state = { ...readStoredState(), filters: page === 'catalog' ? readCatalogFilters() : { ...defaults }, selectedProduct: null, selectedQuantity: 1, accountMode: 'login' };
const previousFocus = new WeakMap();
const gallerySignatures = new WeakMap();
let toastTimer;
let pendingRemoval = null;
let catalogSignature = null;

function node(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null) continue;
    if (key === 'class') element.className = value;
    else if (key === 'text') element.textContent = value;
    else if (key === 'disabled' || key === 'hidden' || key === 'checked') element[key] = Boolean(value);
    else if (key === 'open') { if (value) element.setAttribute(key, ''); }
    else element.setAttribute(key, String(value));
  }
  for (const child of children.flat()) {
    if (child != null) element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return element;
}

function icon(name) {
  const paths = {
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
    plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
    arrow: 'M5 12h14m-5-5 5 5-5 5',
    bag: 'M6 7h12l2 14H4L6 7Zm3 0V6a3 3 0 0 1 6 0v1',
    trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    close: 'm6 6 12 12M6 18 18 6',
  };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(key, value);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', paths[name] || paths.plus);
  svg.append(path);
  return svg;
}

function readStoredState() {
  try {
    const value = readLists();
    // readLists already protects pending saves. A catalog refresh must not cap
    // or discard those queued choices against a newer inventory snapshot.
    const cart = (Array.isArray(value?.cart) ? value.cart : []).map((item) => ({ id: Number(item.id), quantity: Number(item.quantity) }))
      .filter((item) => Number.isInteger(item.id) && item.id > 0 && Number.isInteger(item.quantity) && item.quantity > 0);
    const saved = Array.isArray(value?.savedIds) ? value.savedIds.map(Number).filter((id) => Number.isInteger(id) && id > 0) : [];
    return { cart, saved: new Set(saved) };
  } catch {
    return { cart: [], saved: new Set() };
  }
}

function persist() {
  saveLists({ cart: state.cart, savedIds: [...state.saved] }).then(() => window.dispatchEvent(new Event('bagoliya:cart-updated')));
}

function readCatalogFilters() {
  const parameters = new URLSearchParams(window.location.search);
  const filters = { ...defaults, search: parameters.get('q') || '', savedOnly: parameters.get('saved') === '1' };
  for (const key of ['category', 'material', 'color', 'creator']) {
    const value = parameters.get(key);
    if (value === 'All' || products.some((product) => product[key] === value)) filters[key] = value;
  }
  const price = parameters.get('maxPrice');
  if (price !== null && price.trim() !== '' && Number.isFinite(Number(price))) filters.maxPrice = Math.max(0, Math.min(priceCeiling, Math.floor(Number(price))));
  const minimum = parameters.get('minPrice');
  if (minimum !== null && minimum.trim() !== '' && Number.isFinite(Number(minimum))) filters.minPrice = Math.max(0, Math.min(priceCeiling, Math.floor(Number(minimum))));
  const sort = parameters.get('sort');
  if (['featured', 'price-asc', 'price-desc', 'price-low', 'price-high', 'name', 'name-asc', 'newest'].includes(sort)) filters.sort = sort;
  if ([4, 8, 12].includes(Number(parameters.get('pageSize')))) filters.pageSize = Number(parameters.get('pageSize'));
  if (/^[1-9]\d*$/.test(parameters.get('page') || '')) filters.page = Number(parameters.get('page'));
  return filters;
}

function syncCatalogUrl() {
  if (page !== 'catalog') return;
  const parameters = new URLSearchParams();
  if (state.filters.search.trim()) parameters.set('q', state.filters.search.trim());
  for (const key of ['category', 'material', 'color', 'creator']) if (state.filters[key] !== 'All') parameters.set(key, state.filters[key]);
  if (Number(state.filters.minPrice) > 0) parameters.set('minPrice', String(state.filters.minPrice));
  if (state.filters.maxPrice !== '' && Number(state.filters.maxPrice) !== defaults.maxPrice) parameters.set('maxPrice', String(state.filters.maxPrice));
  if (state.filters.sort !== defaults.sort) parameters.set('sort', state.filters.sort);
  if (state.filters.savedOnly) parameters.set('saved', '1');
  if (state.filters.pageSize !== defaults.pageSize) parameters.set('pageSize', String(state.filters.pageSize));
  if (state.filters.page > 1) parameters.set('page', String(state.filters.page));
  const query = parameters.toString();
  const suffix = `${query ? `?${query}` : ''}${window.location.hash}`;
  const relativeUrl = `catalog.php${suffix}`;
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${suffix}`);
  try { sessionStorage.setItem(CATALOG_URL_KEY, relativeUrl); } catch { /* Navigation still works without session storage. */ }
}

function safeCatalogReturn(value) {
  if (typeof value === 'string') value = value.replace(/^catalog\.html(?=[?#]|$)/, 'catalog.php');
  if (typeof value !== 'string' || !/^catalog\.php(?:[?#]|$)/.test(value)) return null;
  try {
    const url = new URL(value, window.location.href);
    const expected = new URL('catalog.php', window.location.href);
    return url.origin === expected.origin && url.pathname === expected.pathname ? `catalog.php${url.search}${url.hash}` : null;
  } catch { return null; }
}

function catalogReturnUrl() {
  const requested = safeCatalogReturn(new URLSearchParams(window.location.search).get('return'));
  if (requested) return requested;
  try { return safeCatalogReturn(sessionStorage.getItem(CATALOG_URL_KEY)) || 'catalog.php'; }
  catch { return 'catalog.php'; }
}

function toast(message) {
  const target = $('#toast');
  if (!target) return;
  clearTimeout(toastTimer);
  target.textContent = message;
  target.hidden = false;
  target.classList.add('is-visible');
  toastTimer = setTimeout(() => { target.classList.remove('is-visible'); target.hidden = true; }, 4200);
}

function renderCounts() {
  const total = cartTotals(state.cart, products);
  const nextCart = String(total.itemCount);
  const nextSaved = String(state.saved.size);
  $$('[data-cart-count]').forEach((target) => {
    if (target.textContent !== nextCart) {
      target.textContent = nextCart;
      pulseFeedback(target);
    }
  });
  $$('[data-saved-count]').forEach((target) => {
    if (target.textContent !== nextSaved) {
      target.textContent = nextSaved;
      pulseFeedback(target);
    }
  });
  const savedToggle = $('#saved-toggle');
  if (savedToggle) {
    savedToggle.removeAttribute('aria-pressed');
    savedToggle.setAttribute('aria-label', `Wishlist, ${state.saved.size} saved bags`);
    savedToggle.classList.toggle('is-active', page === 'wishlist');
  }
  const selected = productMap.get(state.selectedProduct);
  if (selected) $$('#product-page-details [data-action="save"]').forEach((button) => {
    const saved = state.saved.has(selected.id);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', `${saved ? 'Unsave' : 'Save'} ${selected.name}`);
    button.classList.toggle('is-saved', saved);
  });
}

function saveButton(product, extraClass = '') {
  const saved = state.saved.has(product.id);
  return node('button', { type: 'button', class: `save-button ${saved ? 'is-saved' : ''} ${extraClass}`.trim(), 'data-action': 'save', 'data-id': product.id, 'aria-label': `${saved ? 'Unsave' : 'Save'} ${product.name}`, 'aria-pressed': saved }, icon('heart'));
}

function productPhoto(product, extraClass = '') {
  return node('span', {
    class: `product-photo ${extraClass}`.trim(),
    role: 'img',
    'aria-label': product.name,
    style: `background-image:url('${bundledImageUrl(product.image)}');background-position:${product.imagePosition || 'center'};${isCatalogSprite(product.image) ? '' : 'background-size:cover'}`,
  });
}

function createProductGallery(product) {
  const supplied = Array.isArray(product.images) ? product.images : [];
  const sources = [...new Set([product.image, ...supplied.map((image) => typeof image === 'string' ? image : image?.dataUrl)].filter((source) => typeof source === 'string' && (/^assets\/images\/[a-zA-Z0-9_./-]+$/.test(source) || (/^api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)$/.test(source) || /^data:image\/(?:jpeg|png|webp);base64,/.test(source)))))];
  if (!sources.length) sources.push('assets/images/hero-bags.png');
  let selected = 0;
  const photo = (index) => productPhoto({ ...product, image: sources[index], imagePosition: sources[index] === product.image ? product.imagePosition : 'center' });
  const main = node('button', { type: 'button', class: 'product-detail-image product-gallery-main', 'aria-label': `Enlarge photo of ${product.name}` }, photo(0));
  const caption = node('p', { class: 'product-gallery-caption', text: `Photo 1 of ${sources.length} · Select the image to enlarge` });
  const thumbnails = sources.map((source, index) => {
    const button = node('button', { type: 'button', class: 'product-gallery-thumbnail', 'aria-label': `View photo ${index + 1} of ${sources.length}`, 'aria-pressed': index === 0 }, photo(index));
    button.addEventListener('click', () => {
      selected = index;
      main.replaceChildren(photo(index));
      thumbnails.forEach((thumbnail, number) => thumbnail.setAttribute('aria-pressed', String(number === index)));
      caption.textContent = `Photo ${index + 1} of ${sources.length} · Select the image to enlarge`;
    });
    return button;
  });
  main.addEventListener('click', () => {
    const close = node('button', { type: 'button', class: 'icon-button floating-close', 'data-close-dialog': '', 'aria-label': 'Close enlarged photo' }, icon('close'));
    const dialog = node('dialog', { class: 'product-image-dialog', 'aria-label': `Enlarged photo of ${product.name}` }, close, node('div', { class: 'product-image-preview' }, photo(selected)), node('p', { class: 'product-gallery-caption', text: `${product.name} · Photo ${selected + 1} of ${sources.length}` }));
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeDialog(dialog); });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog(dialog);
    });
    dialog.addEventListener('close', () => { dialog.remove(); if (!document.querySelector('dialog[open]')) document.body.classList.remove('dialog-open'); main.focus({ preventScroll: true }); }, { once: true });
    document.body.append(dialog);
    openDialog(dialog);
  });
  const gallery = node('div', { class: 'product-gallery' }, main, node('div', { class: 'product-gallery-thumbnails', role: 'group', 'aria-label': 'Product photos' }, ...thumbnails), caption);
  gallerySignatures.set(gallery, gallerySignature(product));
  return gallery;
}

function gallerySignature(product) {
  return JSON.stringify([product.name, product.image, product.images, product.imagePosition]);
}

function productCard(product) {
  const soldOut = Number(product.stock) <= 0;
  const sale = Number(product.regularPrice) > Number(product.price);
  const badge = soldOut ? 'Sold out' : sale ? 'On sale' : product.badge;
  return node('article', { class: 'product-card', 'data-product-id': product.id },
    node('div', { class: 'product-image' },
      node('a', { href: `product.php?id=${product.id}`, class: 'product-image-button', 'data-action': 'view', 'data-id': product.id, 'aria-label': `View ${product.name}` },
        productPhoto(product)),
      badge ? node('span', { class: `product-badge${sale && !soldOut ? ' sale-badge' : ''}`, text: badge }) : null,
      saveButton(product)),
    node('div', { class: 'product-info' },
      node('div', { class: 'product-category', text: `${product.category} · ${product.material}` }),
      node('h3', { class: 'product-name' }, node('a', { href: `product.php?id=${product.id}`, 'data-action': 'view', 'data-id': product.id, text: product.name })),
      node('p', { class: 'product-maker' }, 'by ', node('a', { href: `maker.php?id=${product.creatorId || 1}`, text: product.creator })),
      node('div', { class: 'product-bottom' },
        node('span', { class: 'product-price' }, money.format(product.price), sale ? node('del', { class: 'original-price', 'aria-label': `Regular price ${money.format(product.regularPrice)}`, text: money.format(product.regularPrice) }) : null),
        node('button', { type: 'button', class: 'quick-add', 'data-action': 'add', 'data-id': product.id, disabled: soldOut, 'aria-label': soldOut ? `${product.name} is sold out` : `Add ${product.name} to bag`, title: soldOut ? 'Sold out' : 'Add to bag' }, icon('plus')))));
}

function renderCatalog() {
  if (page !== 'catalog') { renderSecondaryGrids(); renderCounts(); return; }
  const grid = $('#product-grid');
  const visible = filterProducts(products, state.filters, state.saved);
  const priceError = $('#catalog-price-error');
  if (priceError) priceError.hidden = !(Number(state.filters.minPrice || 0) > Number(state.filters.maxPrice === '' ? priceCeiling : state.filters.maxPrice));
  const signature = JSON.stringify(Object.fromEntries(Object.entries(state.filters).filter(([key]) => key !== 'page')));
  if (catalogSignature !== null && signature !== catalogSignature) state.filters.page = 1;
  catalogSignature = signature;
  const listing = paginateProducts(visible, state.filters.page, state.filters.pageSize);
  state.filters.page = listing.page;
  if (grid) { grid.replaceChildren(...listing.items.map(productCard)); finishLoading(grid); }
  const count = $('#result-count');
  if (count) count.textContent = listing.pageCount > 1 ? `Showing ${listing.from}–${listing.to} of ${listing.total} bags` : `${visible.length} ${visible.length === 1 ? 'bag' : 'bags'}`;
  const empty = $('#catalog-empty');
  if (empty) empty.hidden = visible.length > 0;
  syncFilterControls();
  renderFilterChips();
  renderCounts();
  syncCatalogUrl();
  renderPagination(listing);
}

function renderPagination(listing) {
  const target = $('#catalog-pagination');
  if (!target) return;
  target.hidden = listing.total === 0;
  const signature = JSON.stringify([listing.page, listing.pageCount, listing.total, state.filters.pageSize]);
  if (target.dataset.pagination === signature) return;
  target.dataset.pagination = signature;
  let sizes = $('#page-size-filter', target);
  if (!sizes) {
    sizes = node('select', { id: 'page-size-filter', 'aria-label': 'Bags per page' }, ...[4, 8, 12].map((size) => node('option', { value: size, text: size })));
    sizes.addEventListener('change', () => { state.filters.pageSize = Number(sizes.value); state.filters.page = 1; renderCatalog(); sizes.focus({ preventScroll: true }); });
    target.replaceChildren(node('label', { class: 'pagination-size' }, 'Bags per page', sizes), node('div', { class: 'pagination-pages', role: 'group', 'aria-label': 'Catalog pages' }), node('span', { class: 'pagination-label' }));
  }
  sizes.value = String(state.filters.pageSize);
  const pageButtons = [];
  for (let number = Math.max(1, listing.page - 2); number <= Math.min(listing.pageCount, listing.page + 2); number += 1) {
    pageButtons.push(node('button', { type: 'button', 'data-action': 'catalog-page', 'data-page-number': number, 'aria-label': `Page ${number}`, 'aria-current': number === listing.page ? 'page' : null, text: number }));
  }
  $('.pagination-pages', target).replaceChildren(node('button', { type: 'button', 'data-action': 'catalog-page', 'data-page-number': listing.page - 1, disabled: listing.page === 1, 'aria-label': 'Previous page', text: '←' }), ...pageButtons, node('button', { type: 'button', 'data-action': 'catalog-page', 'data-page-number': listing.page + 1, disabled: listing.page === listing.pageCount, 'aria-label': 'Next page', text: '→' }));
  $('.pagination-label', target).textContent = `Page ${listing.page} of ${listing.pageCount}`;
}

function renderSecondaryGrids() {
  const featured = $('#featured-grid');
  if (featured) { featured.replaceChildren(...products.slice(0, 4).map(productCard)); finishLoading(featured); }
  const related = $('#related-grid');
  const current = productMap.get(state.selectedProduct);
  if (related && current) {
    const others = products.filter((product) => product.id !== current.id);
    const picks = [...others.filter((product) => product.category === current.category), ...others.filter((product) => product.category !== current.category)].slice(0, 3);
    related.replaceChildren(...picks.map(productCard));
    finishLoading(related);
  } else if (related) {
    related.replaceChildren();
    finishLoading(related);
  }
}

function syncFilterControls() {
  const fields = { '#catalog-search': 'search', '#material-filter': 'material', '#color-filter': 'color', '#creator-filter': 'creator', '#price-filter': 'maxPrice', '#minimum-price': 'minPrice', '#maximum-price': 'maxPrice', '#sort-filter': 'sort' };
  for (const [selector, key] of Object.entries(fields)) {
    const control = $(selector);
    const value = selector === '#price-filter' && state.filters[key] === '' ? priceCeiling : state.filters[key];
    if (control && control.value !== String(value)) control.value = value;
  }
  $$('#category-filters [data-category]').forEach((button) => {
    const active = button.dataset.category === state.filters.category;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('is-active', active);
    button.classList.toggle('active', active);
  });
  const priceValue = $('#price-value');
  if (priceValue) priceValue.textContent = money.format(state.filters.maxPrice === '' ? priceCeiling : state.filters.maxPrice);
}

function renderFilterChips() {
  const target = $('#active-filters');
  if (!target) return;
  const active = [];
  for (const key of ['category', 'material', 'color', 'creator']) if (state.filters[key] !== 'All') active.push([key, state.filters[key]]);
  if (state.filters.search.trim()) active.push(['search', `“${state.filters.search.trim()}”`]);
  if (Number(state.filters.minPrice) > 0) active.push(['minPrice', `From ${money.format(state.filters.minPrice)}`]);
  if (state.filters.maxPrice !== '' && Number(state.filters.maxPrice) < defaults.maxPrice) active.push(['maxPrice', `Up to ${money.format(state.filters.maxPrice)}`]);
  if (state.filters.savedOnly) active.push(['savedOnly', 'Saved bags']);
  target.replaceChildren(...active.map(([key, label]) => node('button', { type: 'button', class: 'filter-chip', 'data-action': 'clear-filter', 'data-filter': key, 'aria-label': `Remove filter: ${label}` }, label, icon('close'))));
  target.hidden = active.length === 0;
}

function resetFilters() {
  state.filters = { ...defaults };
  renderCatalog();
}

function toggleSaved(id) {
  if (!getDemoState().session) { location.assign('login.php'); return; }
  const product = productMap.get(id);
  if (!product) return;
  const sourceFocus = document.activeElement;
  const sourceGrid = sourceFocus?.closest('#product-grid, #featured-grid, #related-grid')?.id;
  if (state.saved.has(id)) { state.saved.delete(id); toast(`${product.name} removed from saved bags.`); }
  else { state.saved.add(id); toast(`${product.name} saved for later.`); }
  persist();
  renderCatalog();
  if (state.selectedProduct === id) {
    $$('#product-page-details [data-action="save"]').forEach((button) => {
      const saved = state.saved.has(id);
      button.setAttribute('aria-pressed', String(saved));
      button.setAttribute('aria-label', `${saved ? 'Unsave' : 'Save'} ${product.name}`);
      button.classList.toggle('is-saved', saved);
    });
  }
  const replacement = sourceGrid ? $(`#${sourceGrid} [data-action="save"][data-id="${id}"]`) : null;
  (sourceFocus?.isConnected ? sourceFocus : replacement || $('#saved-toggle'))?.focus({ preventScroll: true });
}

function addToCart(id, amount = 1) {
  const product = productMap.get(id);
  if (!product) return;
  const desired = Math.max(1, Math.floor(Number(amount) || 1));
  if (!getDemoState().session) {
    if (desired > product.stock) { toast('This quantity is no longer available. Choose a smaller quantity.'); return; }
    if (!rememberCartIntent(id, desired)) { toast('Your browser could not keep this bag choice. Allow site storage and try again, or sign in first.'); return; }
    location.assign('login.php?next=cart.php'); return;
  }
  const line = state.cart.find((item) => item.id === id);
  const current = line?.quantity || 0;
  if (current + desired > product.stock) {
    toast(current >= product.stock ? `All ${product.stock} available ${product.name} bags are already in your bag.` : `Only ${product.stock - current} more ${product.name} ${product.stock - current === 1 ? 'bag is' : 'bags are'} available.`);
    return;
  }
  if (line) line.quantity += desired;
  else state.cart.push({ id, quantity: desired });
  persist(); renderCounts(); renderCart();
  toast(`${product.name}${desired > 1 ? ` × ${desired}` : ''} added to your bag.`);
  syncProductQuantity();
}

async function buyNow(id, amount = 1) {
  const product = productMap.get(id);
  if (!product || Number(product.stock) <= 0) return;
  const desired = Math.max(1, Math.min(Number(product.stock), Math.floor(Number(amount) || 1)));
  if (!getDemoState().session) {
    if (!rememberCartIntent(id, desired)) { toast('Your browser could not keep this bag choice. Allow site storage and try again, or sign in first.'); return; }
    location.assign('login.php?next=checkout.php');
    return;
  }
  const line = state.cart.find((item) => item.id === id);
  const current = line?.quantity || 0;
  if (!line) state.cart.push({ id, quantity: desired });
  else line.quantity = Math.min(Number(product.stock), current + desired <= Number(product.stock) ? current + desired : Math.max(current, desired));
  persist(); renderCounts(); renderCart(); syncProductQuantity();
  if (!await flushLists()) { toast(getSaveError()); return; }
  window.location.assign('checkout.php');
}

function quantityControl(product, quantity, context) {
  return node('div', { class: 'quantity-control', role: 'group', 'aria-label': `Quantity for ${product.name}` },
    node('button', { type: 'button', 'data-action': `${context}-decrease`, 'data-id': product.id, disabled: quantity <= 1, 'aria-label': `Decrease quantity of ${product.name}` }, icon('minus')),
    node('span', { class: 'quantity-value', text: quantity, 'aria-live': 'polite' }),
    node('button', { type: 'button', 'data-action': `${context}-increase`, 'data-id': product.id, disabled: quantity >= product.stock, 'aria-label': `Increase quantity of ${product.name}` }, icon('plus')));
}

function renderCart() {
  const totals = cartTotals(state.cart, products);
  const target = $('#cart-items');
  if (target) target.replaceChildren(...totals.items.map(({ product, quantity, lineTotal }) => node('article', { class: 'cart-item' },
    productPhoto(product, 'cart-item-image'),
    node('div', { class: 'cart-item-info' },
      node('h3', { class: 'cart-item-title', text: product.name }),
      node('p', { class: 'cart-item-material', text: `${product.material} · ${product.color}` }),
      node('p', { class: 'cart-item-price', text: `${money.format(product.price)} each` }),
      quantityControl(product, quantity, 'cart')),
    node('div', { class: 'cart-item-end' },
      node('strong', { class: 'cart-line-total', text: money.format(lineTotal) }),
      node('button', { type: 'button', class: 'cart-remove', 'data-action': 'remove', 'data-id': product.id, 'aria-label': `Remove ${product.name} from bag` }, icon('trash'))))));
  const empty = $('#cart-empty');
  if (empty) empty.hidden = totals.itemCount > 0;
  const summary = $('#cart-summary');
  if (summary) summary.hidden = totals.itemCount === 0;
  for (const selector of ['#cart-subtotal', '#cart-total']) {
    const element = $(selector);
    if (element) element.textContent = money.format(selector === '#cart-subtotal' ? totals.subtotal : totals.total);
  }
  const checkout = $('#checkout-open');
  if (checkout) checkout.disabled = totals.itemCount === 0;
}

function updateCartQuantity(id, change) {
  const product = productMap.get(id);
  const item = state.cart.find((line) => line.id === id);
  if (!item || !product) return;
  const next = item.quantity + change;
  if (next < 1 || next > product.stock) return;
  item.quantity = next;
  persist(); renderCart(); renderCounts(); syncProductQuantity();
  const sameAction = $(`#cart-items [data-action="cart-${change > 0 ? 'increase' : 'decrease'}"][data-id="${id}"]`);
  const otherAction = $(`#cart-items [data-action="cart-${change > 0 ? 'decrease' : 'increase'}"][data-id="${id}"]`);
  (sameAction && !sameAction.disabled ? sameAction : otherAction)?.focus({ preventScroll: true });
}

function requestRemoval(id) {
  const product = productMap.get(id);
  if (!product) return;
  const dialog = $('#confirm-dialog');
  if (dialog && $('#confirm-accept')) {
    pendingRemoval = id;
    const message = $('#confirm-message');
    if (message) message.textContent = `Remove ${product.name} from your bag?`;
    openDialog(dialog);
  } else if (window.confirm(`Remove ${product.name} from your bag?`)) removeFromCart(id);
}

function removeFromCart(id) {
  const product = productMap.get(id);
  state.cart = state.cart.filter((item) => item.id !== id);
  persist(); renderCart(); renderCounts(); syncProductQuantity();
  if ($('#cart-dialog')?.open) {
    const nextControl = $('#cart-items .quantity-control button:not(:disabled)')
      || $('#checkout-open:not(:disabled)') || $('#cart-empty button');
    nextControl?.focus({ preventScroll: true });
  }
  if (product) toast(`${product.name} removed from your bag.`);
}

function renderProduct(id, preserveSelection = false) {
  const product = productMap.get(id);
  const target = $('#product-page-details');
  if (!product || !target) return;
  const sameProduct = state.selectedProduct === id;
  const existingGallery = $('.product-gallery', target);
  const gallery = preserveSelection && sameProduct && existingGallery && gallerySignatures.get(existingGallery) === gallerySignature(product) ? existingGallery : createProductGallery(product);
  state.selectedProduct = id;
  state.selectedQuantity = preserveSelection && sameProduct ? state.selectedQuantity : 1;
  const qty = quantityControl(product, state.selectedQuantity, 'product');
  const value = $('.quantity-value', qty);
  value.id = 'product-quantity';
  target.replaceChildren(node('div', { class: 'product-detail-layout' },
    gallery,
    node('div', { class: 'product-detail-copy' },
      node('p', { class: 'detail-eyebrow', text: `${product.category} collection · ${product.material}` }),
      node('h1', { id: 'product-page-title', text: product.name }),
      node('p', { class: 'product-maker' }, 'Handcrafted by ', node('a', { href: `maker.php?id=${product.creatorId || 1}`, class: 'maker-profile-link', text: product.creator }), ` · ${product.location}`),
      node('p', { class: 'detail-price product-price' }, money.format(product.price), product.regularPrice > product.price ? node('del', { class: 'original-price', 'aria-label': `Regular price ${money.format(product.regularPrice)}`, text: money.format(product.regularPrice) }) : null),
      node('p', { class: 'detail-description', text: product.description }),
      node('dl', { class: 'detail-meta' },
        node('div', {}, node('dt', { text: 'Material' }), node('dd', { text: product.material })),
        node('div', {}, node('dt', { text: 'Color' }), node('dd', { text: product.color })),
        node('div', {}, node('dt', { text: 'Availability' }), node('dd', { 'data-product-availability': '', text: `${product.stock} pieces available` }))),
      node('div', { class: 'product-purchase' }, qty,
        node('button', { type: 'button', class: 'button button-primary detail-add', 'data-action': 'product-add', 'data-id': product.id }, icon('bag'), 'Add to bag'),
        node('button', { type: 'button', class: 'button button-outline detail-buy-now', 'data-action': 'product-buy-now', 'data-id': product.id }, 'Buy now'),
        saveButton(product)),
      node('p', { class: 'detail-stock-note', id: 'product-stock-note' }),
      node('details', { class: 'product-accordion', open: true }, node('summary', { text: 'The details' }), node('ul', {}, product.details.map((detail) => node('li', { text: detail })))),
      node('details', { class: 'product-accordion' }, node('summary', { text: 'Meet the maker' }), node('p', { text: product.story }), node('p', { class: 'maker-studio-link-wrap' }, node('a', { href: `maker.php?id=${product.creatorId || 1}`, class: 'text-button', text: `Visit ${product.creator}’s studio →` }))),
      node('p', { class: 'demo-note', text: 'Initial catalog images and maker profiles are illustrative.' }))));
  syncProductQuantity();
}

function renderProductPage(preserveSelection = false) {
  const rawId = new URLSearchParams(window.location.search).get('id');
  const product = rawId && /^[1-9]\d*$/.test(rawId) ? productMap.get(Number(rawId)) : null;
  const missing = $('#product-not-found');
  const details = $('#product-page-details');
  const relatedSection = $('#related-grid')?.closest('section');
  const back = $('#back-to-catalog');
  if (back) back.setAttribute('href', catalogReturnUrl());
  if (missing) missing.hidden = Boolean(product);
  if (details) details.hidden = !product;
  if (relatedSection) relatedSection.hidden = !product;
  if (!product) {
    $$('.product-image-dialog[open]').forEach(closeDialog);
    state.selectedProduct = null;
    details?.replaceChildren();
    finishLoading(details);
    const name = $('#product-breadcrumb-name');
    if (name) name.textContent = 'Bag not found';
    document.title = 'Bag not found | BAG’Oliya';
    return;
  }
  const name = $('#product-breadcrumb-name');
  const category = $('#product-breadcrumb-category');
  if (name) name.textContent = product.name;
  if (category) {
    category.textContent = product.category;
    category.setAttribute('href', `catalog.php?category=${encodeURIComponent(product.category)}`);
  }
  document.title = `${product.name} | BAG’Oliya`;
  renderProduct(product.id, preserveSelection);
  finishLoading(details);
  renderSecondaryGrids();
}

function syncProductQuantity() {
  const product = productMap.get(state.selectedProduct);
  if (!product) return;
  const inCart = state.cart.find((item) => item.id === product.id)?.quantity || 0;
  const available = Math.max(0, Number(product.stock) - inCart);
  state.selectedQuantity = Math.max(1, Math.min(state.selectedQuantity, available));
  const target = $('#product-quantity');
  if (target) target.textContent = String(state.selectedQuantity);
  const decrease = $('#product-page-details [data-action="product-decrease"]');
  const increase = $('#product-page-details [data-action="product-increase"]');
  const add = $('#product-page-details [data-action="product-add"]');
  const buyNowBtn = $('#product-page-details [data-action="product-buy-now"]');
  if (decrease) decrease.disabled = state.selectedQuantity <= 1 || available === 0;
  if (increase) increase.disabled = state.selectedQuantity >= available;
  if (add) add.disabled = available === 0;
  if (buyNowBtn) buyNowBtn.disabled = Number(product.stock) <= 0;
  const note = $('#product-stock-note');
  const availability = $('[data-product-availability]');
  if (availability) availability.textContent = `${product.stock} pieces available`;
  if (note) note.textContent = Number(product.stock) <= 0 ? 'This piece is sold out. Save it to check back later.' : available === 0 ? 'All available pieces are in your bag.' : `${available} ${available === 1 ? 'piece' : 'pieces'} available to add${inCart ? ` · ${inCart} in your bag` : ''}.`;
}

function openDialog(dialog) {
  if (!dialog || typeof dialog.showModal !== 'function' || dialog.open) return;
  previousFocus.set(dialog, document.activeElement);
  dialog.showModal();
  document.body.classList.add('dialog-open');
}

function closeDialog(dialog) {
  return closeWithMotion(dialog);
}

function resolveDialog(value) {
  return document.getElementById(String(value || '').replace(/^#/, ''));
}

function openCheckout() { window.location.assign('checkout.php'); }

function formField(form, ...names) {
  for (const name of names) {
    const control = form.elements.namedItem(name);
    if (control instanceof HTMLElement) return control;
  }
  return null;
}

function clearFieldError(field) {
  if (!field) return;
  const id = field.dataset.errorId;
  if (id) document.getElementById(id)?.remove();
  const descriptions = (field.getAttribute('aria-describedby') || '').split(' ').filter((value) => value && value !== id);
  if (descriptions.length) field.setAttribute('aria-describedby', descriptions.join(' '));
  else field.removeAttribute('aria-describedby');
  field.removeAttribute('aria-invalid');
  delete field.dataset.errorId;
}

function fieldError(field, message) {
  if (!field) return;
  clearFieldError(field);
  const id = `${field.form?.id || 'form'}-${field.name || field.id}-error`;
  const error = node('p', { class: 'field-error', id, text: message });
  field.insertAdjacentElement('afterend', error);
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), id].filter(Boolean).join(' '));
  field.dataset.errorId = id;
}

function clearFormErrors(form) {
  $$('input, textarea, select', form).forEach(clearFieldError);
}

function valueOf(field) { return String(field?.value || '').trim(); }
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validPhone = (value) => /^(?:0|\+?63)9\d{9}$/.test(value.replace(/[\s()-]/g, ''));

function checkoutSubmit(event) { event.preventDefault(); window.location.assign('checkout.php'); }

function setAccountMode(mode) {
  state.accountMode = mode === 'register' ? 'register' : 'login';
  const form = $('#account-form');
  if (form) clearFormErrors(form);
  const feedback = $('#account-feedback');
  if (feedback) { feedback.textContent = ''; feedback.classList.remove('is-success'); }
  $$('[data-account-mode], [data-account-tab]').forEach((button) => {
    const selected = (button.dataset.accountMode || button.dataset.accountTab) === state.accountMode;
      if (button.getAttribute('role') === 'tab') button.setAttribute('aria-selected', String(selected));
      else button.removeAttribute('aria-selected');
      button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('is-active', selected);
      button.classList.toggle('active', selected);
  });
  $$('[data-account-register-only], [data-register-fields]').forEach((element) => {
    element.hidden = state.accountMode !== 'register';
    $$('input, select, textarea', element).forEach((input) => { input.disabled = state.accountMode !== 'register'; });
  });
  const modeInput = $('#account-mode');
  if (modeInput) modeInput.value = state.accountMode;
  const password = form && formField(form, 'password');
  if (password) password.autocomplete = state.accountMode === 'register' ? 'new-password' : 'current-password';
  const submit = form && $('[type="submit"]', form);
  if (submit) submit.textContent = state.accountMode === 'register' ? 'Preview registration' : 'Preview sign in';
  syncSellerFields();
}

function syncSellerFields() {
  const form = $('#account-form');
  if (!form) return;
  const seller = valueOf(formField(form, 'role')).toLowerCase() === 'seller' && state.accountMode === 'register';
  $$('[data-seller-only], [data-seller-fields]').forEach((element) => {
    element.hidden = !seller;
    $$('input, select, textarea', element).forEach((input) => { input.disabled = !seller; });
  });
}

function accountSubmit(event) { event.preventDefault(); window.location.assign('login.php'); }

function closeMobileMenu() {
  const toggle = $('#mobile-menu-toggle');
  const nav = $('#primary-nav');
  toggle?.setAttribute('aria-expanded', 'false');
  nav?.classList.remove('is-open');
  document.body.classList.remove('menu-open');
}

async function handleClick(event) {
  const target = event.target instanceof Element ? event.target : event.target.parentElement;
  const button = target?.closest('button, a, [data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const id = Number(button.dataset.id);
  if (action === 'catalog-page') {
    state.filters.page = Number(button.dataset.pageNumber);
    renderCatalog();
    $('#collection')?.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth' });
    $('#collection-title')?.focus({ preventScroll: true });
  }
  else if (action === 'save') toggleSaved(id);
  else if (action === 'add') addToCart(id);
  else if (action === 'product-add') addToCart(id, state.selectedQuantity);
  else if (action === 'product-buy-now') { await buyNow(id, state.selectedQuantity); return; }
  else if (action === 'product-increase') { state.selectedQuantity += 1; syncProductQuantity(); }
  else if (action === 'product-decrease') { state.selectedQuantity -= 1; syncProductQuantity(); }
  else if (action === 'cart-increase') updateCartQuantity(id, 1);
  else if (action === 'cart-decrease') updateCartQuantity(id, -1);
  else if (action === 'remove') requestRemoval(id);
  else if (action === 'reset-filters' || button.id === 'reset-filters') resetFilters();
  else if (action === 'clear-filter') {
    const key = button.dataset.filter;
    if (key in defaults) {
      state.filters[key] = defaults[key];
      renderCatalog();
      ($('#active-filters .filter-chip') || $('#reset-filters'))?.focus({ preventScroll: true });
    }
  }

  if (page === 'catalog' && button.matches('#category-filters [data-category]')) { state.filters.category = button.dataset.category; renderCatalog(); }
  const plainNavigation = !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && button.getAttribute('target') !== '_blank';
  if (page === 'catalog' && plainNavigation && button.matches('[data-category-link]')) {
    const category = button.dataset.categoryLink;
    if (['All', 'Casual', 'Premium', 'Deluxe'].includes(category)) { event.preventDefault(); state.filters.category = category; renderCatalog(); }
  }
  if (page === 'catalog' && plainNavigation && button.hasAttribute('data-maker-link') && products.some((product) => product.creator === button.dataset.makerLink)) {
    event.preventDefault();
    state.filters = { ...defaults, creator: button.dataset.makerLink };
    renderCatalog();
  }
  if (button.id === 'cart-open') { renderCart(); openDialog($('#cart-dialog')); }
  if (button.id === 'checkout-open') {
    event.preventDefault();
    const saved = await flushLists();
    if (!saved) { toast(getSaveError()); return; }
    window.location.assign('checkout.php');
    return;
  }
  if (button.hasAttribute('data-open-dialog')) {
    const dialog = resolveDialog(button.dataset.openDialog);
    if (dialog?.id === 'checkout-dialog') openCheckout();
    else { if (dialog?.id === 'cart-dialog') renderCart(); openDialog(dialog); }
  }
  if (button.hasAttribute('data-close-dialog')) closeDialog(resolveDialog(button.dataset.closeDialog) || button.closest('dialog'));
  if (button.id === 'confirm-accept' && pendingRemoval != null) {
    const removeId = pendingRemoval;
    pendingRemoval = null;
    closeDialog($('#confirm-dialog'));
    removeFromCart(removeId);
  }
  if (button.hasAttribute('data-account-mode') || button.hasAttribute('data-account-tab')) setAccountMode(button.dataset.accountMode || button.dataset.accountTab);
  if (button.id === 'account-password-toggle') {
    const password = formField($('#account-form'), 'password');
    if (password) {
      const showing = password.type === 'password';
      password.type = showing ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(showing));
      button.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
    }
  }
  if (button.id === 'mobile-menu-toggle') {
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    $('#primary-nav')?.classList.toggle('is-open', expanded);
    document.body.classList.toggle('menu-open', expanded);
  }
  if (button.matches('#primary-nav a')) closeMobileMenu();
  if (button.matches('a[href]') && plainNavigation && !event.defaultPrevented && !button.hasAttribute('download')) {
    const destination = new URL(button.href, location.href);
    if (destination.origin === location.origin && destination.pathname.endsWith('.php')) {
      event.preventDefault();
      if (!await flushLists()) { toast(getSaveError()); return; }
      location.assign(destination.href);
    }
  }
}

function reducedMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

function renderHomeSections() {
  const categoryTarget = $('.home-categories');
  if (categoryTarget) {
    const categories = workspace.categories.filter((category) => category.active !== false && category.name && products.some((product) => product.category === category.name));
    categoryTarget.replaceChildren(...categories.map((category) => {
      const pieces = products.filter((product) => product.category === category.name);
      const image = pieces.find((product) => product.image) || pieces[0];
      return node('a', { class: 'home-category', href: `catalog.php?${new URLSearchParams({ category: category.name })}` },
        node('div', {}, node('span', { class: 'eyebrow', text: `${pieces.length} ${pieces.length === 1 ? 'PIECE' : 'PIECES'} TO DISCOVER` }), node('h3', { text: category.name }), node('p', { text: category.description || 'Thoughtful pieces for the way you carry.' }), node('span', { class: 'category-shop-link' }, `Shop ${category.name.toLocaleLowerCase()} `, node('span', { 'aria-hidden': 'true', text: '↗' }))),
        productPhoto(image, 'category-photo'));
    }));
    $('#category-title')?.closest('section')?.toggleAttribute('hidden', categories.length === 0);
  }
  const makersTarget = $('.maker-grid');
  if (makersTarget) {
    const creators = workspace.creators.filter((creator) => creator.active !== false && !creator.hidden).slice(0, 3);
    makersTarget.replaceChildren(...creators.map((creator) => {
      const name = creator.name || creator.shopName || 'Our maker';
      const initials = name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('');
      const photo = typeof creator.profilePhoto === 'string' && (/^assets\/images\/[a-zA-Z0-9_./-]+$/.test(creator.profilePhoto) || (/^api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)$/.test(creator.profilePhoto) || /^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(creator.profilePhoto))) ? creator.profilePhoto : '';
      const portrait = node('div', { class: 'maker-monogram' }, photo ? node('img', { src: photo, alt: name, loading: 'lazy' }) : node('span', { class: 'maker-initials', 'aria-hidden': 'true', text: initials }));
      if (!photo) portrait.setAttribute('aria-hidden', 'true');
      return node('article', { class: 'maker-card' }, portrait, node('p', { class: 'eyebrow', text: creator.location || 'PHILIPPINES' }), node('h3', { text: creator.shopName || name }), node('p', { class: 'home-maker-byline', text: `By ${name}` }), node('p', { text: creator.tagline || 'Thoughtful pieces, carefully made by hand.' }), node('div', { class: 'maker-card-links' }, node('a', { href: `maker.php?id=${creator.id}` }, 'Visit the shop ', node('span', { 'aria-hidden': 'true', text: '↗' }))));
    }));
    $('#makers')?.toggleAttribute('hidden', creators.length === 0);
  }
}

function refreshFilterChoices() {
  for (const selector of ['#price-filter', '#minimum-price', '#maximum-price']) { const input = $(selector); if (input) input.max = String(priceCeiling); }
  for (const [selector, key] of Object.entries({ '#material-filter': 'material', '#color-filter': 'color', '#creator-filter': 'creator' })) {
    const control = $(selector);
    if (control) {
      const selected = state.filters[key];
      const values = [...new Set([...products.map((product) => product[key]), selected === 'All' ? '' : selected].filter(Boolean))].sort();
      if (JSON.stringify([...control.options].map((option) => option.value)) !== JSON.stringify(['All', ...values])) {
        control.replaceChildren(node('option', { value: 'All', text: `All ${key === 'creator' ? 'makers' : `${key}s`}` }), ...values.map((value) => node('option', { value, text: value })));
      }
      control.value = selected;
    }
  }
  const categories = $('#category-filters');
  if (categories) {
    const names = [...new Set([...workspace.categories.map((category) => category.name), ...products.map((product) => product.category), state.filters.category === 'All' ? '' : state.filters.category].filter(Boolean))];
    if (JSON.stringify([...categories.children].map((button) => button.dataset.category)) !== JSON.stringify(['All', ...names])) {
      categories.replaceChildren(node('button', { type: 'button', 'data-category': 'All' }, 'All bags ', node('span', { text: String(products.length).padStart(2, '0') })), ...names.map((category) => node('button', { type: 'button', 'data-category': category, text: category })));
    } else $('[data-category="All"] span', categories).textContent = String(products.length).padStart(2, '0');
  }
}

function productDetailSignature(product) {
  if (!product) return '';
  return JSON.stringify(['id', 'name', 'category', 'material', 'color', 'description', 'price', 'regularPrice', 'creator', 'creatorId', 'location', 'details', 'story', 'image', 'images', 'imagePosition'].map((key) => product[key]));
}

let refreshQueued = false;
function refreshStorefront() {
  if (refreshQueued) return;
  refreshQueued = true;
  queueMicrotask(() => {
    refreshQueued = false;
    const next = getDemoState();
    const mapped = mapWorkspaceProducts(next);
    const productsChanged = JSON.stringify(mapped) !== JSON.stringify(products);
    const sectionsChanged = JSON.stringify([next.categories, next.creators]) !== JSON.stringify([workspace.categories, workspace.creators]);
    const previousProduct = productMap.get(state.selectedProduct);
    const active = document.activeElement;
    const focusedProductControl = $('#product-page-details')?.contains(active) ? active : null;
    const nextLists = readStoredState();
    const listsChanged = JSON.stringify([nextLists.cart, [...nextLists.saved]]) !== JSON.stringify([state.cart, [...state.saved]]);
    workspace = next;
    if (productsChanged) {
      const fullRange = state.filters.maxPrice === defaults.maxPrice;
      products = mapped;
      productMap.clear(); products.forEach((product) => productMap.set(product.id, product));
      priceCeiling = Math.max(4000, ...products.map((product) => Math.ceil(Number(product.price) / 500) * 500));
      defaults.maxPrice = priceCeiling;
      if (fullRange) state.filters.maxPrice = priceCeiling;
    }
    if (listsChanged) Object.assign(state, nextLists);
    if (!productsChanged && !sectionsChanged && !listsChanged) return;
    if (productsChanged || sectionsChanged) refreshFilterChoices();
    if (page === 'home' && (productsChanged || sectionsChanged)) renderHomeSections();
    if (page === 'product') {
      const current = productMap.get(state.selectedProduct);
      if (!current || productDetailSignature(current) !== productDetailSignature(previousProduct)) renderProductPage(true);
      else syncProductQuantity();
    }
    renderCatalog(); renderCart(); syncProductQuantity();
    if (focusedProductControl && document.activeElement === document.body) {
      const replacement = focusedProductControl.isConnected ? focusedProductControl : focusedProductControl.dataset.action
        ? $(`#product-page-details [data-action="${focusedProductControl.dataset.action}"]`) : null;
      if (replacement && !replacement.disabled) replacement.focus({ preventScroll: true });
    }
  });
}

function init() {
  if (page === 'home') renderHomeSections();
  refreshFilterChoices();
  const controls = page === 'catalog' ? { '#catalog-search': ['search', 'input'], '#material-filter': ['material', 'change'], '#color-filter': ['color', 'change'], '#creator-filter': ['creator', 'change'], '#price-filter': ['maxPrice', 'input'], '#minimum-price': ['minPrice', 'input'], '#maximum-price': ['maxPrice', 'input'], '#sort-filter': ['sort', 'change'] } : {};
  for (const [selector, [key, eventName]] of Object.entries(controls)) $(selector)?.addEventListener(eventName, (event) => {
    state.filters[key] = selector === '#price-filter' ? Number(event.target.value) : event.target.value;
    renderCatalog();
  });
  if (page === 'catalog') $('#search-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      state.filters.search = $('#catalog-search')?.value || '';
      renderCatalog();
      $('#collection')?.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth' });
  });
  else if (page !== 'makers') $('#search-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const destination = new URL(form.action, location.href);
    destination.search = new URLSearchParams(new FormData(form)).toString();
    if (!await flushLists()) { toast(getSaveError()); return; }
    location.assign(destination.href);
  });
  window.addEventListener('bagoliya:server-error', (event) => toast(event.detail));
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMobileMenu(); });
  $$('dialog').forEach((dialog) => {
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeDialog(dialog); });
    dialog.addEventListener('close', () => {
      if (dialog.id === 'confirm-dialog') pendingRemoval = null;
      if (!document.querySelector('dialog[open]')) document.body.classList.remove('dialog-open');
      const focus = previousFocus.get(dialog);
      if (focus instanceof HTMLElement && focus.isConnected && !focus.closest('dialog:not([open])')) focus.focus({ preventScroll: true });
      else if (document.activeElement === document.body) {
        const activeDialog = $$('dialog[open]').at(-1);
        const fallback = activeDialog ? $('button:not(:disabled), input:not(:disabled), [tabindex="0"]', activeDialog) : $('#cart-open');
        fallback?.focus({ preventScroll: true });
      }
    });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog(dialog);
    });
  });
  const checkoutForm = $('#checkout-form');
  if (checkoutForm) { checkoutForm.noValidate = true; checkoutForm.addEventListener('submit', checkoutSubmit); }
  const accountForm = $('#account-form');
  if (accountForm) { accountForm.noValidate = true; accountForm.addEventListener('submit', accountSubmit); accountForm.addEventListener('change', syncSellerFields); }
  const passwordToggle = $('#account-password-toggle');
  if (passwordToggle?.matches('input[type="checkbox"]')) passwordToggle.addEventListener('change', () => {
    const password = accountForm && formField(accountForm, 'password');
    if (password) password.type = passwordToggle.checked ? 'text' : 'password';
  });
  for (const form of [checkoutForm, accountForm].filter(Boolean)) form.addEventListener('input', (event) => clearFieldError(event.target));
  window.addEventListener('storage', (event) => {
    if ([STORAGE_KEY, 'bagoliya:workspace:v1', null].includes(event.key)) refreshStorefront();
  });
  window.addEventListener('bagoliya:cart-updated', refreshStorefront);
  window.addEventListener('popstate', () => {
    if (page === 'catalog') { state.filters = readCatalogFilters(); renderCatalog(); }
  });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    refreshStorefront();
  });
  if (page === 'product') renderProductPage();
  renderCatalog(); renderCart(); setAccountMode('login');
  if (resumedCart.status === 'added') toast(resumedCart.adjusted ? `${resumedCart.name} added up to the available stock. Please review your bag.` : `${resumedCart.name} added to your bag.`);
  else if (resumedCart.status === 'full') toast('Your selected quantity is already in your bag.');
  else if (resumedCart.status === 'unavailable') toast('Your selected bag is unavailable for this account. Please choose another piece.');
  else if (resumedCart.status === 'failed') toast('You are signed in, but your selected bag could not be saved. Refresh this page to try again.');
  if (page === 'catalog') $('#main').inert = false;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
