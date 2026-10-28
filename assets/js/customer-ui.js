import { finishPageLoading } from './loading.js';
import './app.js';
import { bundledImageUrl, isCatalogSprite } from './image-assets.js';
import { requestApi, readLists, getSaveError } from './backend.js';
import { getDemoState, saveDemoState, logActivity, isProductVisible } from './demo-store.js';
import { allItemsPending, canCancelOrder, cancelCustomerOrder, createOrderIssue, canEditCustomerIssue, updateCustomerIssue, ISSUE_TYPES } from './order-model.js';
import { el, money, iconSvg, showToast, setFieldError, clearFieldErrors, confirmAction, withButtonBusy, enhanceAddressFields, enhancePhoneField, enhanceEmailField, enhancePasswordFields, enhanceTextareaCounters, resetFormValidationHints, verifyPhoneOtpModal, validatePhMobile, formatPhMobileInput } from './ui-utils.js';
import { readCartIntent } from './cart-intent.js';
import { initPasswordVisibility } from './password-visibility.js';
import { authReturnPath } from './auth-return.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const page = document.body.dataset.page;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const emailValid = (value) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const phoneValid = (value) => validatePhMobile(value).valid;
const passwordValid = (value) => {
  const bytes = new TextEncoder().encode(value).length;
  return bytes >= 8 && bytes <= 72 && !value.includes('\0') && /[A-Za-z]/.test(value) && /\d/.test(value);
};
let draftPhotos = [];
let draftProof = null;
let preparingPhotos = false;
let ordersSnapshot = '';
let ordersDraftDirty = false;

function field(form, name) { return form.elements.namedItem(name); }
function value(form, name) {
  const raw = String(field(form, name)?.value || '').trim();
  return name === 'phone' && raw ? formatPhMobileInput(raw) : raw;
}
function statusPill(status) { return el('span', { class: 'status-pill', 'data-status': status }, status); }
function firstError(form) { $('[aria-invalid="true"]', form)?.focus(); return Boolean($('[aria-invalid="true"]', form)); }
function clearInputError(input) {
  const descriptions = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  descriptions.filter((id) => id.startsWith('ui-error-')).forEach((id) => document.getElementById(id)?.remove());
  const help = descriptions.filter((id) => !id.startsWith('ui-error-')).join(' ');
  if (help) input.setAttribute('aria-describedby', help); else input.removeAttribute('aria-describedby');
  input.removeAttribute('aria-invalid');
  if (input.id === 'sample-photos') input.setAttribute('aria-describedby', 'sample-photos-help');
  if (input.id === 'maker-proof') input.setAttribute('aria-describedby', 'maker-proof-help');
}
function setFeedback(id, message, error = false) {
  const target = document.getElementById(id);
  if (!target) return;
  target.textContent = message;
  target.hidden = !message;
  target.style.color = error ? 'var(--error)' : '';
}
let persistPending = false;
async function persist(state, message, feedbackId) {
  if (persistPending) return false;
  persistPending = true;
  const form = feedbackId ? document.getElementById(feedbackId)?.closest('form') : null;
  const buttons = [...(form?.querySelectorAll('button[type="submit"]:not(:disabled)') || [])];
  buttons.forEach((button) => { button.disabled = true; });
  try {
  if (!await saveDemoState(state)) {
    const failure = getSaveError();
    if (feedbackId) setFeedback(feedbackId, failure, true);
    showToast(failure, 'error');
    return false;
  }
  if (feedbackId) setFeedback(feedbackId, message);
  if (form) resetFormValidationHints(form);
  showToast(message);
  return true;
  } finally { persistPending = false; buttons.forEach((button) => { button.disabled = false; }); }
}
function dateLabel(date) {
  const parsed = new Date(String(date || '').slice(0, 10) + 'T12:00:00');
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}
function applicationFor(state) {
  const userId = state.profile?.id ?? state.session?.userId ?? 1;
  const mirror = state.sellerApplication;
  const owned = (item) => item && String(item.userId ?? item.customerId) === String(userId);
  const active = (item) => !item.deletedAt && item.status !== 'Withdrawn';
  const ownedRecords = (state.applications || []).filter(owned);
  const matching = ownedRecords.filter(active);
  if (matching.length) return matching.sort((a, b) => {
    const priority = (item) => ['Pending', 'Approved'].includes(item.status) ? 1 : 0;
    return priority(b) - priority(a) || String(b.submittedAt || b.applied || '').localeCompare(String(a.submittedAt || a.applied || ''));
  })[0];
  // A retained inactive row takes precedence over any stale convenience mirror.
  return !ownedRecords.length && owned(mirror) && active(mirror) ? mirror : null;
}
function customerNav() {
  const nav = $('#customer-nav');
  if (!nav) return;
  const state = getDemoState();
  const links = [
    ['account.php', 'Profile', 'account', 'user'],
    ['delivery.php', 'Delivery details', 'delivery', 'truck'],
    ['orders.php', 'My orders', 'orders', 'package'],
    ['wishlist.php', 'Wishlist', 'wishlist', 'heart'],
    ['seller-application.php', 'Seller application', 'seller-application', 'store'],
    ['notifications.php', 'Notifications', 'notifications', 'bell'],
    ['settings.php', 'Settings', 'settings', 'settings'],
  ];
  if (state.session?.role === 'Seller') links[4] = ['seller.php', 'Seller studio', 'seller', 'store'];
  else if (state.session?.role === 'Administrator') links[4] = ['admin.php', 'Administration', 'admin', 'shield'];
  nav.className = 'customer-sidebar';
  nav.setAttribute('aria-label', 'Account');
  nav.replaceChildren(
    el('div', { class: 'customer-sidebar-heading' },
      el('p', { class: 'eyebrow' }, 'MY ACCOUNT'),
      el('p', { id: 'account-nav-name', class: 'customer-sidebar-name' }, state.profile?.name || 'Your account')
    ),
    el('div', { class: 'customer-sidebar-links' },
      ...links.map(([href, label, key, icon]) => el('a', { href, ...(page === key ? { 'aria-current': 'page' } : {}) }, iconSvg(icon, 16), el('span', { text: label })))
    )
  );
  const signout = el('button', { type: 'button', class: 'customer-signout' }, iconSvg('log-out'), el('span', { text: 'Log out' }));
  signout.addEventListener('click', async () => {
    signout.disabled = true;
    try { await requestApi('logout', {}); window.location.assign('login.php'); }
    catch (error) { showToast(error.message, 'error'); signout.disabled = false; }
  });
  const closeBtn = el('button', { type: 'button', class: 'customer-sidebar-close', 'aria-label': 'Close account menu' }, '×');
  nav.prepend(closeBtn);
  nav.append(signout);
  const main = nav.closest('main');
  const backdrop = el('div', { class: 'customer-sidebar-backdrop', 'aria-hidden': 'true' });
  const content = el('div', { class: 'customer-account-content' }, ...[...main.children].filter((child) => child !== nav));
  const toggle = el('button', { type: 'button', class: 'customer-menu-toggle', 'aria-controls': 'customer-nav', 'aria-expanded': 'false' }, el('span', {}, 'Account menu'), el('span', { class: 'customer-menu-indicator', 'aria-hidden': 'true' }, '+'));
  const mobile = window.matchMedia('(max-width: 800px)');
  let expanded = false;
  const closeSidebar = () => {
    expanded = false;
    document.body.classList.remove('customer-nav-open');
    document.getElementById('customer-menu-toggle')?.setAttribute('aria-expanded', 'false');
    syncMenu();
  };
  closeBtn.addEventListener('click', closeSidebar);
  backdrop.addEventListener('click', closeSidebar);
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) closeSidebar();
  });
  const syncMenu = () => {
    toggle.hidden = !mobile.matches;
    nav.hidden = mobile.matches && !expanded && !document.body.classList.contains('customer-nav-open');
    toggle.setAttribute('aria-expanded', String(mobile.matches && expanded));
    $('.customer-menu-indicator', toggle).textContent = expanded ? '−' : '+';
  };
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    document.body.classList.toggle('customer-nav-open', expanded);
    syncMenu();
  });
  nav.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && (expanded || document.body.classList.contains('customer-nav-open'))) {
      closeSidebar();
      toggle.focus();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('customer-nav-open')) closeSidebar();
  });
  mobile.addEventListener('change', syncMenu);
  main.classList.add('customer-account-page');
  main.replaceChildren(toggle, el('div', { class: 'customer-account-layout' }, nav, content), backdrop);
  syncMenu();
}

function initProfile() {
  const form = $('#profile-form');
  for (const [key, maximum] of Object.entries({name:100,email:254,phone:30})) field(form, key).maxLength = maximum;
  const state = getDemoState();
  const profile = state.profile || {};
  for (const key of ['name', 'email', 'phone']) field(form, key).value = profile[key] || '';
  enhancePhoneField(form);
  enhanceEmailField(form);
  $('#profile-initials').textContent = String(profile.name || 'You').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form); setFeedback('profile-feedback', '');
    if (value(form, 'name').length < 2 || value(form, 'name').length > 100) setFieldError(field(form, 'name'), 'Enter your full name in 2–100 characters.');
    if (!emailValid(value(form, 'email'))) setFieldError(field(form, 'email'), 'Enter a valid email address.');
    if (!phoneValid(value(form, 'phone'))) setFieldError(field(form, 'phone'), 'Use 09XXXXXXXXX or +639XXXXXXXXX.');
    const next = getDemoState();
    if ((next.users || []).some((user) => String(user.id) !== String(next.profile.id) && String(user.email).toLowerCase() === value(form, 'email').toLowerCase())) setFieldError(field(form, 'email'), 'That email is already used by another demo profile.');
    if (firstError(form)) { setFeedback('profile-feedback', 'Check the highlighted fields. Your other details have been kept.', true); return; }
    const beforePhone = String(next.profile.phone || '').trim();
    const needsOtp = !beforePhone && Boolean(value(form, 'phone'));
    if (needsOtp) {
      const verified = await verifyPhoneOtpModal(value(form, 'phone'), form.dataset.otpCode || '123456');
      if (!verified) {
        setFeedback('profile-feedback', 'OTP verification is required to add your mobile number.', true);
        return;
      }
    }
    const beforeEmail = next.profile.email;
    const updates = Object.fromEntries(['name', 'email', 'phone'].map((key) => [key, value(form, key)]));
    next.profile = { ...next.profile, ...updates };
    next.users = (next.users || []).map((user) => String(user.id) === String(next.profile.id) ? { ...user, ...updates } : user);
    next.orders = (next.orders || []).map((order) => {
      if (order.customerId == null && order.customer?.email === beforeEmail) return { ...order, customerId: next.profile.id };
      return order;
    });
    logActivity(next, 'PROFILE_UPDATED', 'Updated the browser Customer profile.');
    const savedMsg = needsOtp ? 'Mobile number verified via OTP and your profile has been saved.' : 'Your profile has been saved.';
    if (await persist(next, savedMsg, 'profile-feedback')) {
      $('#profile-initials').textContent = updates.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
      $('#account-nav-name').textContent = updates.name;
    }
  });
}

function initDelivery() {
  const form = $('#delivery-form');
  const keys = ['address', 'city', 'province', 'postalCode'];
  const profile = getDemoState().profile || {};
  keys.forEach((key) => { field(form, key).value = profile[key] || ''; });
  enhanceAddressFields(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form); setFeedback('delivery-feedback', '');
    if (value(form, 'address').length < 10) setFieldError(field(form, 'address'), 'Enter your complete street address (at least 10 characters).');
    if (value(form, 'city').length < 2) setFieldError(field(form, 'city'), 'Enter your city or municipality.');
    if (value(form, 'province').length < 2) setFieldError(field(form, 'province'), 'Enter your province or Metro Manila.');
    if (!/^\d{4}$/.test(value(form, 'postalCode'))) setFieldError(field(form, 'postalCode'), 'Enter a 4-digit Philippine postal code.');
    if (firstError(form)) { setFeedback('delivery-feedback', 'Check the highlighted fields. Your other details have been kept.', true); return; }
    const state = getDemoState();
    const updates = Object.fromEntries(keys.map((key) => [key, value(form, key)]));
    state.profile = { ...state.profile, ...updates };
    state.users = (state.users || []).map((user) => String(user.id) === String(state.profile.id) ? { ...user, ...updates } : user);
    logActivity(state, 'DELIVERY_DETAILS_UPDATED', 'Updated the address for future browser checkouts.');
    await persist(state, 'Your delivery details have been saved.', 'delivery-feedback');
  });
}

function initSettings() {
  const form = $('#appearance-form');
  const theme = window.BagoliyaTheme;
  const syncAppearance = () => {
    const preference = theme?.getPreference?.() || 'system';
    const active = document.documentElement.dataset.theme === 'dark' ? 'Dark' : 'Light';
    $('#appearance-dark').checked = active === 'Dark';
    $('#appearance-system').checked = preference === 'system';
    $('#appearance-summary').textContent = preference === 'system' ? `Following your device · ${active.toLowerCase()} appearance` : `${active} appearance selected`;
  };
  syncAppearance();
  form.addEventListener('change', (event) => {
    if (!event.target.matches('[data-theme-switch], [data-theme-system]')) return;
    if (!theme?.setPreference) { setFeedback('settings-feedback', 'Appearance settings could not be loaded. Refresh this page to try again.', true); return; }
    syncAppearance();
    setFeedback('settings-feedback', 'Appearance updated.');
  });
  form.addEventListener('submit', async (event) => event.preventDefault());
  window.addEventListener('bagoliya:theme-changed', syncAppearance);
}

function wishlistPhoto(product) {
  const source = bundledImageUrl(/^assets\/images\/[a-z0-9_./-]+$/i.test(product.image || '') || (/^api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)$/.test(product.image || '') || /^data:image\/(?:jpeg|png|webp);base64,/i.test(product.image || '')) ? product.image : 'assets/images/hero-bags.png');
  const photo = el('span', { class: 'product-photo', role: 'img', 'aria-label': product.name });
  photo.style.backgroundImage = `url("${source}")`;
  photo.style.backgroundPosition = product.imagePosition || 'center';
  if (!isCatalogSprite(source)) photo.style.backgroundSize = 'cover';
  return photo;
}
function renderWishlist(preserveFocus = false) {
  const target = $('#wishlist-grid');
  const saved = readLists().savedIds.map(Number);
  const state = getDemoState();
  const products = state.products.filter((product) => isProductVisible(state, product) && saved.includes(Number(product.id)));
  const focused = preserveFocus && target.contains(document.activeElement) ? document.activeElement.closest('[data-action]') : null;
  const focusId = focused?.dataset.id;
  const focusAction = focused?.dataset.action;
  target.replaceChildren(...products.map((product) => {
    const creator = state.creators.find((item) => String(item.id) === String(product.creatorId));
    const sale = Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price);
    const soldOut = Number(product.stock) <= 0;
    const href = `product.php?id=${encodeURIComponent(product.id)}`;
    const remove = el('button', { type: 'button', class: 'save-button is-saved wishlist-save', 'data-action': 'save', 'data-id': product.id, 'aria-label': `Remove ${product.name} from wishlist`, 'aria-pressed': 'true' }, el('span', { 'aria-hidden': 'true' }, '♥'));
    return el('article', { class: 'product-card', 'data-product-id': product.id }, el('div', { class: 'product-image' }, el('a', { href, class: 'product-image-button', 'aria-label': `View ${product.name}` }, wishlistPhoto(product)), soldOut || sale ? el('span', { class: `product-badge${sale && !soldOut ? ' sale-badge' : ''}` }, soldOut ? 'Sold out' : 'On sale') : null, remove), el('div', { class: 'product-info' }, el('div', { class: 'product-category' }, `${product.category} · ${product.material}`), el('h2', { class: 'product-name' }, el('a', { href }, product.name)), el('p', { class: 'product-maker' }, 'by ', el('a', { href: `maker.php?id=${encodeURIComponent(product.creatorId || 1)}` }, creator?.name || product.creator || 'Local maker')), el('div', { class: 'product-bottom' }, el('span', { class: 'product-price' }, money(sale ? product.salePrice : product.price), sale ? el('del', { class: 'original-price' }, money(product.price)) : null), el('button', { type: 'button', class: 'button button-outline wishlist-add', 'data-action': 'add', 'data-id': product.id, disabled: soldOut, 'aria-label': soldOut ? `${product.name} is sold out` : `Add ${product.name} to bag` }, soldOut ? 'Sold out' : 'Add to bag'))));
  }));
  $('#wishlist-count').textContent = `${products.length} ${products.length === 1 ? 'saved bag' : 'saved bags'}`;
  $('#wishlist-empty').hidden = products.length > 0;
  target.hidden = !products.length;
  if (focused) ($(`[data-action="${focusAction}"][data-id="${focusId}"]`, target) || $('[data-action="save"]', target) || $('#wishlist-empty-title'))?.focus({ preventScroll: true });
}
function initWishlist() {
  renderWishlist();
  window.addEventListener('bagoliya:cart-updated', () => queueMicrotask(() => renderWishlist(true)));
  window.addEventListener('storage', (event) => { if (event.key === null || ['bagoliya:frontend:v1', 'bagoliya:workspace:v1'].includes(event.key)) renderWishlist(true); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) renderWishlist(); });
}

function ownOrders(state) {
  const id = state.profile?.id ?? 1;
  return (state.orders || []).filter((order) => order.customerId != null ? String(order.customerId) === String(id) : order.userId != null ? String(order.userId) === String(id) : order.customer?.email === state.profile?.email);
}
function orderValueSummary(order, compact = false) {
  const items = order.items || [];
  const original = items.reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.quantity), 0);
  const cancelled = items.filter((item) => item.status === 'Cancelled').reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.quantity), 0);
  const remaining = items.filter((item) => item.status !== 'Cancelled').reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.quantity), 0);
  if (!items.some((item) => item.status === 'Cancelled')) return compact ? el('span', {}, money(original)) : el('div', { class: 'customer-order-total' }, el('span', {}, 'Order value'), el('strong', {}, money(original)));
  return el('dl', { class: `customer-order-values${compact ? ' is-compact' : ''}` }, ...[
    ['Original order value', original], ['Cancelled item value', cancelled], ['Non-cancelled item value', remaining],
  ].map(([label, amount]) => el('div', {}, el('dt', {}, label), el('dd', {}, money(amount)))));
}
function ordersSignature(state) {
  const orders = ownOrders(state);
  const ids = new Set(orders.map((order) => String(order.id)));
  return JSON.stringify({ orders, issues: (state.issues || []).filter((issue) => ids.has(String(issue.orderId))) });
}
function refreshOrdersIfChanged() {
  const state = getDemoState();
  if (ordersSignature(state) === ordersSnapshot) return;
  const visibleForm = ['shipping-edit-form', 'customer-issue-form', 'customer-issue-edit-form'].some((id) => { const form = document.getElementById(id); return form && !form.hidden; });
  if (!visibleForm && !ordersDraftDirty) { renderOrders(); return; }
  if (!$('#customer-orders-update-notice')) {
    const notice = el('p', { id: 'customer-orders-update-notice', class: 'customer-orders-update-notice', role: 'status' }, 'Order updates are available. Your current form has been kept. Save or submit it to load the latest details, or reopen this order when you are ready.');
    $('.customer-orders-card')?.before(notice);
  }
}
function initOrders() {
  renderOrders();
  window.addEventListener('storage', (event) => { if (event.key === null || event.key === 'bagoliya:workspace:v1') refreshOrdersIfChanged(); });
  window.addEventListener('focus', refreshOrdersIfChanged);
  window.addEventListener('pageshow', (event) => { if (event.persisted) refreshOrdersIfChanged(); });
  document.addEventListener('input', (event) => { if (event.target instanceof HTMLElement && event.target.closest('#shipping-edit-form, #customer-issue-form, #customer-issue-edit-form')) ordersDraftDirty = true; });
}
async function cancelOrder(id) {
  const state = getDemoState();
  const order = ownOrders(state).find((item) => String(item.id) === String(id));
  const customerId = state.profile?.id;
  if (!order || !canCancelOrder(order, customerId)) { showToast('You can cancel only when every item in your order is Pending.'); renderOrders(); return; }
  if (!await confirmAction(`Cancel all items in order ${order.id}? Reserved stock will be returned to the shops.`, { title: 'Cancel order', danger: true })) return;
  const result = cancelCustomerOrder(state, { orderId: order.id, customerId });
  if (!result.ok) { showToast(result.error, 'error'); renderOrders(); return; }
  logActivity(state, 'ORDER_CANCELLED', `Customer cancelled all Pending items in ${order.id}.`);
  if (await persist(state, `Order ${order.id} has been cancelled.`)) { renderOrders(); $('#order-detail-title')?.focus({ preventScroll: true }); }
}
function orderProgress(order) {
  const counts = new Map();
  for (const item of order.items || []) counts.set(item.status, (counts.get(item.status) || 0) + 1);
  const status = order.status;
  const messages = {
    Pending: allItemsPending(order) ? 'Every item is awaiting packing. You can still edit the delivery details or cancel the whole order.' : 'The remaining items are awaiting packing. Check each line for any cancelled items.',
    Processing: 'Your sellers are preparing or sending your pieces. Check the status beside each item below.',
    Packed: 'Your pieces have been packed by their sellers and are awaiting shipment.',
    Shipped: 'Your pieces have been marked as shipped. Check each item for its latest status.',
    Delivered: 'All remaining items have been marked as delivered. Thank you for supporting local craft.',
    Cancelled: 'This order was cancelled. You can continue exploring the collection whenever you are ready.',
  };
  const progress = el('section', { class: 'customer-order-progress', 'aria-label': 'Order progress' });
  if (counts.size === 1 && status !== 'Cancelled') {
    const steps = ['Pending', 'Packed', 'Shipped', 'Delivered'];
    const current = steps.indexOf(order.items[0]?.status);
    if (current >= 0) progress.append(el('ol', { class: 'order-progress-steps' }, ...steps.map((step, index) => el('li', {
      class: index < current ? 'is-complete' : index === current ? 'is-current' : '',
      ...(index === current ? { 'aria-current': 'step' } : {}),
    }, el('span', { class: 'order-progress-number', 'aria-hidden': 'true' }, index < current ? '✓' : String(index + 1)), el('span', {}, step), el('span', { class: 'visually-hidden' }, index < current ? ' completed' : index === current ? ' current status' : ' upcoming')))));
  }
  progress.append(el('p', { class: 'order-progress-message' }, messages[status] || `Current order status: ${status}.`));
  if (counts.size > 1) progress.append(el('div', { class: 'customer-item-status-summary', 'aria-label': 'Order line statuses' }, ...[...counts].map(([itemStatus, count]) => el('span', {}, statusPill(itemStatus), `${count} ${count === 1 ? 'line' : 'lines'}`))), el('p', { class: 'customer-help' }, 'This order contains items at different stages. Each seller updates their own items; the overall status summarises the whole order. Delivery details and cancellation are available only while every item is Pending.'));
  return progress;
}
function renderOrders() {
  const state = getDemoState();
  const orders = ownOrders(state);
  ordersSnapshot = ordersSignature(state);
  ordersDraftDirty = false;
  $('#customer-orders-update-notice')?.remove();
  const body = $('#customer-orders-body');
  body.replaceChildren(...orders.map((order) => {
    const actions = el('div', { class: 'customer-order-actions' }, el('a', { class: 'button button-outline', href: `orders.php?id=${encodeURIComponent(order.id)}#order-detail` }, 'View'));
    if (canCancelOrder(order, state.profile?.id)) {
      const cancel = el('button', { type: 'button', class: 'button button-primary' }, 'Cancel order');
      cancel.addEventListener('click', () => cancelOrder(order.id)); actions.append(cancel);
    } else actions.append(el('span', { class: 'customer-cannot-cancel' }, 'Cannot cancel'));
    const itemStatuses = new Set((order.items || []).map((item) => item.status));
    return el('tr', {}, el('td', {}, el('strong', {}, String(order.id))), el('td', {}, dateLabel(order.date || order.createdAt)), el('td', {}, orderValueSummary(order, true)), el('td', {}, statusPill(order.status), itemStatuses.size > 1 ? el('small', { class: 'customer-order-mixed' }, 'Items at different stages') : null), el('td', {}, actions));
  }));
  $('#customer-orders-empty').hidden = orders.length > 0;
  body.closest('.table-scroll').hidden = orders.length === 0;
  const id = new URLSearchParams(window.location.search).get('id');
  const order = orders.find((item) => String(item.id) === id);
  const detail = $('#order-detail');
  detail.hidden = !id;
  if (!id) return;
  if (!order) {
    detail.replaceChildren(el('h2', { id: 'order-detail-title' }, 'This order could not be found.'), el('p', { class: 'customer-order-empty-error' }, 'Choose an order from your list to see its details.'));
    return;
  }
  const title = el('div', { class: 'customer-order-title' }, el('div', {}, el('h2', { id: 'order-detail-title', tabindex: '-1' }, `Order ${order.id}`), el('p', {}, `${dateLabel(order.date || order.createdAt)} · ${order.payment || order.paymentMethod || 'Cash on delivery'}`)), statusPill(order.status));
  const items = el('ul', { class: 'customer-order-items' }, ...(order.items || []).map((item) => {
    const creator = state.creators.find((maker) => String(maker.sellerId) === String(item.sellerId));
    const content = el('div', { class: 'customer-order-item-copy' }, el('strong', {}, String(item.name || 'Sample bag')), el('small', {}, `${money(item.unitPrice)} × ${item.quantity}`), creator ? el('small', {}, creator.shopName || creator.name) : null, statusPill(item.status));
    return el('li', {}, content, el('strong', {}, money(Number(item.unitPrice) * Number(item.quantity))));
  }));
  const delivery = el('div', { class: 'customer-order-delivery' }, el('h3', {}, 'Deliver to'), el('p', {}, [order.customer?.name, order.customer?.address, order.customer?.phone].filter(Boolean).join('\n')));
  if (allItemsPending(order)) {
    const edit = el('button', { type: 'button', class: 'button button-outline', 'aria-expanded': 'false', 'aria-controls': 'shipping-edit-form' }, 'Edit delivery details');
    edit.addEventListener('click', () => { const form = $('#shipping-edit-form'); form.hidden = !form.hidden; edit.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) field(form, 'name').focus(); });
    delivery.append(edit);
  } else delivery.append(el('p', { class: 'customer-help' }, 'Delivery details are fixed once any item leaves Pending.'));
  detail.replaceChildren(title, orderProgress(order), el('div', { class: 'customer-order-layout' }, el('div', {}, items, orderValueSummary(order)), delivery));
  if (allItemsPending(order)) detail.append(shippingForm(order));
  detail.append(orderIssues(state, order));
}
function shippingForm(order) {
  const makeField = (label, name, type = 'text') => el('label', { class: 'ui-field' }, label, el(name === 'address' ? 'textarea' : 'input', { name, ...(name === 'address' ? { rows: 2 } : { type }), required: true }));
  const form = el('form', { id: 'shipping-edit-form', class: 'shipping-edit-form', hidden: true, novalidate: true }, el('h3', {}, 'A little change of address'), el('div', { class: 'ui-form-grid' }, makeField('Full name', 'name'), makeField('Contact number', 'phone', 'tel'), makeField('Delivery address', 'address')), el('div', { class: 'customer-form-actions' }, el('button', { type: 'submit', class: 'button button-primary' }, 'Save delivery details'), el('p', { id: 'shipping-feedback', class: 'customer-form-feedback', role: 'status' })));
  for (const key of ['name', 'phone', 'address']) field(form, key).value = order.customer?.[key] || '';
  enhancePhoneField(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (value(form, 'name').length < 2) setFieldError(field(form, 'name'), 'Enter the recipient’s full name.');
    if (!phoneValid(value(form, 'phone'))) setFieldError(field(form, 'phone'), 'Use 09XXXXXXXXX or +639XXXXXXXXX.');
    if (value(form, 'address').length < 10) setFieldError(field(form, 'address'), 'Enter a complete delivery address.');
    if (firstError(form)) return;
    const state = getDemoState();
    const current = ownOrders(state).find((item) => item.id === order.id);
    if (!current || !allItemsPending(current)) { setFeedback('shipping-feedback', 'An item has left Pending. Delivery details can no longer be edited. Refresh to see the latest statuses.', true); return; }
    current.customer = { ...current.customer, name: value(form, 'name'), phone: value(form, 'phone'), address: value(form, 'address') };
    logActivity(state, 'ORDER_DELIVERY_UPDATED', `Updated delivery details for ${order.id}.`);
    if (await persist(state, 'Delivery details saved.', 'shipping-feedback')) { renderOrders(); $('#order-detail-title')?.focus({ preventScroll: true }); }
  });
  return form;
}

function issueDateLabel(date) {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleString('en-PH', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function issueEditForm(issue, article, trigger) {
  const existing = $('#customer-issue-edit-form');
  if (existing) {
    field(existing, 'description')?.focus();
    showToast('Save or cancel your current report changes first.');
    return;
  }
  const typeSelect = el('select', { name: 'type', required: true }, ...ISSUE_TYPES.map((type) => el('option', { value: type }, type)));
  typeSelect.value = issue.type;
  const description = el('textarea', { name: 'description', rows: '4', minlength: '20', maxlength: '500', required: true, 'aria-describedby': 'issue-edit-help' });
  description.value = issue.description || '';
  const cancel = el('button', { type: 'button', class: 'button button-outline' }, 'Cancel editing');
  const form = el('form', { id: 'customer-issue-edit-form', class: 'customer-issue-form', novalidate: true, 'data-issue-id': issue.id },
    el('h4', {}, 'Edit your report'),
    el('p', { id: 'issue-edit-help', class: 'customer-help' }, 'Update the issue type or description using 20–500 characters. Earlier versions and seller replies remain in the history.'),
    el('div', { class: 'ui-form-grid' }, el('label', { class: 'ui-field' }, 'Issue type', typeSelect), el('label', { class: 'ui-field customer-span-full' }, 'Description', description)),
    el('p', { id: 'issue-edit-feedback', class: 'customer-form-feedback', role: 'status' }),
    el('div', { class: 'customer-form-actions' }, el('button', { type: 'submit', class: 'button button-primary' }, 'Save issue changes'), cancel));
  cancel.addEventListener('click', () => { form.remove(); trigger.setAttribute('aria-expanded', 'false'); trigger.focus(); });
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form); setFeedback('issue-edit-feedback', '');
    const type = value(form, 'type');
    const message = value(form, 'description');
    if (!ISSUE_TYPES.includes(type)) setFieldError(typeSelect, 'Choose an issue type.');
    if (message.length < 20 || message.length > 500) setFieldError(description, 'Describe the issue using 20–500 characters.');
    if (firstError(form)) { setFeedback('issue-edit-feedback', 'Check the highlighted fields. Your changes have been kept.', true); return; }
    const next = getDemoState();
    const result = updateCustomerIssue(next, { issueId: issue.id, customerId: next.profile?.id, type, description: message });
    if (!result.ok) { setFeedback('issue-edit-feedback', result.error, true); return; }
    logActivity(next, 'ORDER_ISSUE_UPDATED', `${issue.id}: Customer updated the report; earlier versions retained.`);
    if (await persist(next, 'Your report changes have been saved.', 'issue-edit-feedback')) { renderOrders(); $('#customer-issues-title')?.focus({ preventScroll: true }); }
  });
  article.append(form);
  trigger.setAttribute('aria-expanded', 'true');
  description.focus();
}
function issueEditHistory(issue) {
  if (!issue.editHistory?.length) return null;
  return el('details', { class: 'customer-issue-history', 'data-issue-history': issue.id },
    el('summary', {}, `Edit history (${issue.editHistory.length})`),
    el('ol', { class: 'customer-issue-replies', 'aria-label': 'Earlier report versions' }, ...issue.editHistory.map((version) => el('li', {},
      el('strong', {}, version.type || 'Previous issue type'),
      el('p', {}, version.description || ''),
      version.editedAt ? el('time', { class: 'customer-help', datetime: version.editedAt }, issueDateLabel(version.editedAt)) : null))));
}
function orderIssues(state, order) {
  const customerId = state.profile?.id;
  const issues = (state.issues || []).filter((issue) => String(issue.orderId) === String(order.id) && String(issue.customerId) === String(customerId));
  const eligibleItems = order.items || [];
  const section = el('section', { class: 'customer-issues', 'aria-labelledby': 'customer-issues-title' });
  const heading = el('div', { class: 'customer-issues-heading' }, el('div', {}, el('p', { class: 'eyebrow' }, 'HERE TO HELP'), el('h3', { id: 'customer-issues-title', tabindex: '-1' }, 'Order support'), el('p', { class: 'customer-help' }, 'Report a problem with a specific item. Its seller can reply, and an administrator will review the resolution.')));
  section.append(heading);
  if (issues.length) section.append(el('div', { class: 'customer-issue-list' }, ...issues.map((issue) => {
    const item = order.items.find((entry) => String(entry.id) === String(issue.itemId));
    const reporterRole = issue.reporterRole === 'Seller' ? 'Seller' : 'Customer';
    const reporter = issue.reporterName || (reporterRole === 'Seller' ? state.creators.find((creator) => String(creator.sellerId) === String(issue.sellerId))?.name : order.customer?.name) || reporterRole;
    const article = el('article', { class: 'customer-issue-card', 'data-issue-id': issue.id }, el('div', { class: 'customer-issue-card-heading' }, el('div', {}, el('h4', {}, issue.type), el('p', { class: 'customer-help' }, `${item?.name || 'Order item'} · ${issue.id}`)), statusPill(issue.deletedAt ? 'Archived' : issue.status)), el('p', { class: 'customer-help' }, `Reported by ${reporter} · ${reporterRole}`), el('p', { class: 'customer-issue-description' }, issue.description), el('time', { class: 'customer-help', datetime: issue.createdAt }, issueDateLabel(issue.createdAt)));
    if (issue.editedAt) article.append(el('p', { class: 'customer-help' }, `Last edited ${issueDateLabel(issue.editedAt)}`));
    const history = issueEditHistory(issue);
    if (history) article.append(history);
    if (issue.responses?.length) article.append(el('ol', { class: 'customer-issue-replies', 'aria-label': 'Issue responses' }, ...issue.responses.map((response) => el('li', {}, el('div', { class: 'customer-issue-reply-heading' }, el('strong', {}, `${response.authorName || response.authorRole || 'Seller'} · ${response.authorRole || 'Seller'}`), el('time', { datetime: response.createdAt }, issueDateLabel(response.createdAt))), el('p', {}, response.message)))));
    if (issue.status === 'Resolved') {
      const actionLabels = { 'cancel-item': 'Item cancelled', 'mark-delivered': 'Item marked delivered', 'no-change': 'Resolved without changing item status' };
      const action = actionLabels[issue.resolutionAction] || 'Resolution recorded';
      article.append(el('div', { class: 'customer-issue-resolution' }, el('strong', {}, `Administrator resolution · ${action}`), el('p', {}, issue.resolutionNote || 'This issue has been resolved.'), el('time', { class: 'customer-help', datetime: issue.resolvedAt }, issueDateLabel(issue.resolvedAt))));
    } else if (!issue.deletedAt) article.append(el('p', { class: 'customer-issue-awaiting' }, 'Open · Awaiting review'));
    if (issue.deletedAt) article.append(el('div', { class: 'customer-issue-resolution' }, el('strong', {}, 'Archived by an administrator'), el('p', {}, issue.deletionReason || 'This report has been archived. Its original details and replies are retained.'), el('time', { class: 'customer-help', datetime: issue.deletedAt }, issueDateLabel(issue.deletedAt))));
    if (state.session?.role === 'Customer' && canEditCustomerIssue(issue, customerId)) {
      const edit = el('button', { type: 'button', class: 'button button-outline', 'data-issue-edit': issue.id, 'aria-expanded': 'false', 'aria-controls': 'customer-issue-edit-form' }, 'Edit report');
      edit.addEventListener('click', () => issueEditForm(issue, article, edit));
      article.append(edit);
    }
    return article;
  })));
  else section.append(el('p', { class: 'customer-issues-empty' }, 'No issues have been reported for this order.'));
  if (eligibleItems.length) {
    const toggle = el('button', { type: 'button', class: 'button button-outline', 'aria-expanded': 'false', 'aria-controls': 'customer-issue-form' }, 'Report an item');
    const itemSelect = el('select', { id: 'issue-item', name: 'itemId', required: true }, ...eligibleItems.map((item) => el('option', { value: item.id }, `${item.name || 'Order item'} · ${item.status}`)));
    const typeSelect = el('select', { id: 'issue-type', name: 'type', required: true }, el('option', { value: '' }, 'Choose an issue type'), ...ISSUE_TYPES.map((type) => el('option', { value: type }, type)));
    const description = el('textarea', { id: 'issue-description', name: 'description', rows: '4', minlength: '20', maxlength: '500', required: true, 'aria-describedby': 'issue-description-help', placeholder: 'Tell us what happened and what help you need.' });
    const form = el('form', { id: 'customer-issue-form', class: 'customer-issue-form', hidden: true, novalidate: true }, el('h4', {}, 'Tell us about the item'), el('div', { class: 'ui-form-grid' }, el('label', { class: 'ui-field' }, 'Item', itemSelect), el('label', { class: 'ui-field' }, 'Issue type', typeSelect), el('label', { class: 'ui-field customer-span-full' }, 'Description', description, el('small', { id: 'issue-description-help', class: 'customer-help' }, 'Use 20–500 characters. One open issue is allowed for each item.'))), el('p', { id: 'issue-feedback', class: 'customer-form-feedback', role: 'status' }), el('div', { class: 'customer-form-actions' }, el('button', { type: 'submit', class: 'button button-primary' }, 'Submit issue')));
    toggle.addEventListener('click', () => { form.hidden = !form.hidden; toggle.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) itemSelect.focus(); });
    form.addEventListener('submit', async (event) => {
      event.preventDefault(); clearFieldErrors(form); setFeedback('issue-feedback', '');
      const itemId = value(form, 'itemId');
      const type = value(form, 'type');
      const message = value(form, 'description');
      if (!eligibleItems.some((item) => String(item.id) === itemId)) setFieldError(itemSelect, 'Choose an item from your order.');
      if (!ISSUE_TYPES.includes(type)) setFieldError(typeSelect, 'Choose an issue type.');
      if (message.length < 20 || message.length > 500) setFieldError(description, 'Describe the issue using 20–500 characters.');
      if (firstError(form)) { setFeedback('issue-feedback', 'Check the highlighted fields. Your description has been kept.', true); return; }
      const next = getDemoState();
      const result = createOrderIssue(next, { orderId: order.id, itemId, customerId: next.profile?.id, type, description: message });
      if (!result.ok) { setFeedback('issue-feedback', result.error, true); return; }
      logActivity(next, 'ORDER_ISSUE_REPORTED', `${order.id}: ${type}.`);
      if (await persist(next, 'Your issue has been recorded for review.', 'issue-feedback')) { renderOrders(); $('#customer-issues-title')?.focus({ preventScroll: true }); }
    });
    heading.append(toggle); section.append(form);
  } else section.append(el('p', { class: 'customer-help' }, 'This order has no items to report. Existing issue records remain available above.'));
  return section;
}

function safePhotoSource(photo) {
  const source = photo?.dataUrl || photo?.url || '';
  return (/^api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)$/.test(source) || /^data:image\/(jpeg|png|webp);base64,/i.test(source)) || /^assets\/images\/[a-z0-9_./-]+$/i.test(source) ? bundledImageUrl(source) : '';
}
function renderPhotoPreviews() {
  const target = $('#sample-photo-previews');
  target.replaceChildren(...draftPhotos.map((photo, index) => {
    const figure = el('figure', { class: 'sample-photo' });
    const source = safePhotoSource(photo);
    if (source) figure.append(el('img', { src: source, alt: `Sample piece ${index + 1}: ${photo.name || 'product photo'}` }));
    else figure.append(el('div', { class: 'customer-demo-note' }, 'Saved sample photo'));
    const remove = el('button', { type: 'button', 'aria-label': `Remove sample photo ${index + 1}` }, '×');
    remove.addEventListener('click', () => { draftPhotos.splice(index, 1); renderPhotoPreviews(); });
    figure.append(remove, el('figcaption', {}, photo.name || `Sample photo ${index + 1}`)); return figure;
  }));
}
function renderProof() {
  const target = $('#proof-preview');
  target.replaceChildren();
  if (!draftProof) return;
  const remove = el('button', { type: 'button' }, 'Remove');
  remove.addEventListener('click', () => { draftProof = null; $('#maker-proof').value = ''; renderProof(); });
  target.append(el('span', {}, `${draftProof.name} · ${draftProof.dataUrl?.startsWith('data:') ? 'ready to upload' : 'uploaded file'}`), remove);
}
function fileDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('This file could not be read.')); reader.readAsDataURL(file);
  });
}
async function imagePreview(file) {
  const dataUrl = await fileDataUrl(file);
  const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('This image could not be opened.')); img.src = dataUrl; });
  const scale = Math.min(1, 600 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not prepare the image preview.');
  context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { name: file.name, type: file.type, size: file.size, dataUrl: canvas.toDataURL('image/jpeg', .76) };
}
function fileError(file, proof = false) {
  if (!IMAGE_TYPES.has(file.type) && !(proof && file.type === 'application/pdf')) return `Choose ${proof ? 'a JPG, PNG, WebP, or PDF' : 'JPG, PNG, or WebP photos'} only.`;
  if (file.size === 0 || file.size > MAX_FILE_SIZE) return 'Each file must be greater than 0 bytes and no larger than 2 MB.';
  return '';
}
function renderApplicationStatus(application) {
  const target = $('#application-status');
  target.replaceChildren();
  target.removeAttribute('data-status');
  $('#seller-application-form').hidden = application?.status === 'Approved';
  $('#application-submit').textContent = application?.status === 'Pending' ? 'Save application changes' : application?.status === 'Rejected' ? 'Submit application again' : 'Submit application';
  if (!application) return;
  target.dataset.status = application.status;
  if (application.status === 'Approved') {
    target.append(statusPill('Approved'), el('h2', {}, 'Your story has a new home.'), el('p', {}, 'Your shop application has been approved. Open your seller workspace to start shaping your collection.'), el('a', { class: 'button button-primary', href: 'seller.php' }, 'Open seller workspace'));
  } else if (application.status === 'Rejected') {
    target.append(statusPill('Rejected'), el('h2', {}, 'A few details to revisit.'), el('p', {}, application.reason || application.rejectionReason || 'Please review your shop details and sample photos, then submit your application again.'));
  } else {
    target.append(statusPill('Pending'), el('h2', {}, 'Your craft is under review.'), el('p', {}, 'An administrator will review your application. You can update the details below while it is Pending.'));
    const withdraw = el('button', { id: 'application-withdraw', type: 'button', class: 'button button-outline' }, 'Withdraw application');
    withdraw.addEventListener('click', async () => {
      if (persistPending || preparingPhotos) return;
      const next = getDemoState();
      const current = applicationFor(next);
      if (!current || String(current.id) !== String(application.id) || current.status !== 'Pending' || current.deletedAt) { showToast('Only your own Pending application can be withdrawn.', 'error'); loadApplication(); return; }
      if (!await confirmAction('Withdraw this Pending application? Its submitted details will stay in your application history. You can submit a new application later.', { title: 'Withdraw application' })) return;
      withdraw.disabled = true;
      current.status = 'Withdrawn';
      next.sellerApplication = applicationFor(next);
      logActivity(next, 'APPLICATION_WITHDRAWN', `${current.id}: Customer withdrew the Pending application; history retained.`);
      try {
        if (await persist(next, 'Your application has been withdrawn. Its history has been kept.', 'application-feedback')) { loadApplication(); $('#application-history')?.focus({ preventScroll: true }); }
      } finally { withdraw.disabled = false; }
    });
    target.append(withdraw);
  }
}
function renderApplicationHistory(state) {
  const userId = state.profile?.id ?? state.session?.userId;
  const records = (state.applications || []).filter((application) => String(application.userId ?? application.customerId) === String(userId)
    && (application.deletedAt || ['Rejected', 'Withdrawn'].includes(application.status)))
    .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
  $('#application-history')?.remove();
  if (!records.length) return;
  const history = el('section', { id: 'application-history', class: 'customer-issues', tabindex: '-1', 'aria-labelledby': 'application-history-title' },
    el('h2', { id: 'application-history-title' }, 'Application history'),
    el('p', { class: 'customer-help' }, 'Earlier applications remain available here. A new submission keeps its own record.'),
    el('div', { class: 'customer-issue-list' }, ...records.map((application) => {
      const status = application.deletedAt ? 'Archived' : application.status;
      const action = application.deletedAt ? `Archived ${issueDateLabel(application.deletedAt)}` : application.status === 'Withdrawn' ? `Withdrawn ${issueDateLabel(application.withdrawnAt || application.updatedAt)}` : `Reviewed ${issueDateLabel(application.reviewedAt || application.updatedAt)}`;
      const note = application.deletedAt ? application.deletionReason : application.status === 'Rejected' ? application.reason || application.rejectionReason : 'You withdrew this application while it was Pending.';
      return el('article', { class: 'customer-issue-card', 'data-application-id': application.id },
        el('div', { class: 'customer-issue-card-heading' }, el('h3', {}, application.shopName || 'Shop application'), statusPill(status)),
        el('p', { class: 'customer-help' }, `${application.id} · Submitted ${dateLabel(application.submittedAt || application.applied)}`),
        el('p', { class: 'customer-help' }, action),
        note ? el('p', {}, note) : null,
        el('details', {}, el('summary', {}, 'View submitted details'), el('p', {}, application.craftStory || application.story || ''),
          el('p', { class: 'customer-help' }, [application.phone, application.pickupAddress].filter(Boolean).join(' · '))));
    })));
  $('#seller-application-form').after(history);
}
function loadApplication() {
  const form = $('#seller-application-form');
  const state = getDemoState();
  const application = applicationFor(state);
  renderApplicationStatus(application);
  renderApplicationHistory(state);
  for (const key of ['shopName', 'craftStory', 'phone', 'pickupAddress', 'socialUrl']) field(form, key).value = application?.[key] || (key === 'craftStory' ? application?.story : '') || (key === 'phone' ? state.profile?.phone : '') || '';
  field(form, 'terms').checked = Boolean(application?.termsAccepted);
  draftPhotos = Array.isArray(application?.samplePhotos) ? [...application.samplePhotos] : [];
  draftProof = application?.proof || null;
  $('#sample-photos').value = ''; $('#maker-proof').value = '';
  $('#craft-character-count').textContent = String(value(form, 'craftStory').length);
  renderPhotoPreviews(); renderProof();
}
function initApplication() {
  const form = $('#seller-application-form');
  loadApplication();
  enhancePhoneField(form);
  enhanceTextareaCounters(form, [['craftStory', 100, 1500], ['pickupAddress', 10, 250]]);
  field(form, 'craftStory').addEventListener('input', () => { $('#craft-character-count').textContent = String(value(form, 'craftStory').length); });
  $('#sample-photos').addEventListener('change', async (event) => {
    const files = [...event.target.files];
    if (!files.length) return;
    const error = files.map((file) => fileError(file)).find(Boolean);
    if (error) { setFieldError(event.target, error); setFeedback('application-feedback', error, true); return; }
    clearInputError(event.target);
    preparingPhotos = true; $('#application-submit').disabled = true; setFeedback('application-feedback', 'Preparing your local photo previews…');
    try { draftPhotos.push(...await Promise.all(files.map(imagePreview))); renderPhotoPreviews(); event.target.value = ''; setFeedback('application-feedback', `${draftPhotos.length} sample photos ready. They have not been uploaded.`); }
    catch (failure) { setFieldError(event.target, failure.message); setFeedback('application-feedback', failure.message, true); }
    finally { preparingPhotos = false; $('#application-submit').disabled = false; }
  });
  $('#maker-proof').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const error = fileError(file, true);
    if (error) { setFieldError(event.target, error); return; }
    clearInputError(event.target);
    $('#application-submit').disabled = true; preparingPhotos = true;
    try { draftProof = IMAGE_TYPES.has(file.type) ? await imagePreview(file) : { name: file.name, type: file.type, size: file.size, dataUrl: await fileDataUrl(file) }; renderProof(); }
    catch (failure) { setFieldError(event.target, failure.message); }
    finally { $('#application-submit').disabled = false; preparingPhotos = false; }
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); if (preparingPhotos) return;
    clearFieldErrors(form); setFeedback('application-feedback', '');
    if (value(form, 'shopName').length < 2) setFieldError(field(form, 'shopName'), 'Enter your shop name (at least 2 characters).');
    if (value(form, 'craftStory').length < 100) setFieldError(field(form, 'craftStory'), 'Tell your craft story in at least 100 characters.');
    if (!phoneValid(value(form, 'phone'))) setFieldError(field(form, 'phone'), 'Use 09XXXXXXXXX or +639XXXXXXXXX.');
    if (value(form, 'pickupAddress').length < 10) setFieldError(field(form, 'pickupAddress'), 'Enter a complete pickup address (at least 10 characters).');
    if (draftPhotos.length < 3) setFieldError(field(form, 'samplePhotos'), 'Choose at least 3 sample product photos.');
    const socialUrl = value(form, 'socialUrl');
    if (socialUrl) { try { const url = new URL(socialUrl); if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.')) throw new Error(); } catch { setFieldError(field(form, 'socialUrl'), 'Enter a complete http:// or https:// shop link.'); } }
    if (!field(form, 'terms').checked) setFieldError(field(form, 'terms'), 'Confirm the application statement to continue.');
    if (firstError(form)) { setFeedback('application-feedback', 'Check the highlighted fields. Your other details have been kept.', true); return; }
    const next = getDemoState();
    const existing = applicationFor(next);
    if (existing?.status === 'Approved') { renderApplicationStatus(existing); showToast('Your application has already been approved.'); return; }
    const editing = existing?.status === 'Pending' ? existing : null;
    const now = new Date().toISOString();
    const record = { ...(editing || {}), id: editing?.id || `APP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, userId: next.profile?.id ?? 1, name: next.profile?.name || 'Customer', email: next.profile?.email || '', shopName: value(form, 'shopName'), craftStory: value(form, 'craftStory'), story: value(form, 'craftStory'), phone: value(form, 'phone'), pickupAddress: value(form, 'pickupAddress'), socialUrl, termsAccepted: true, samplePhotos: draftPhotos.map((photo) => ({ ...photo })), proof: draftProof ? { ...draftProof } : null, status: 'Pending', submittedAt: editing?.submittedAt || now, updatedAt: now, reason: '', rejectionReason: '' };
    next.sellerApplication = record;
    const applications = next.applications || [];
    const found = editing ? applications.findIndex((item) => String(item.id) === String(editing.id)) : -1;
    if (found >= 0) applications[found] = record; else applications.push(record);
    next.applications = applications;
    logActivity(next, editing ? 'SELLER_APPLICATION_UPDATED' : 'SELLER_APPLICATION_SUBMITTED', `${record.shopName}: Pending review.`);
    if (await persist(next, 'Your application is saved and pending review.', 'application-feedback')) { loadApplication(); $('#application-status').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); }
  });
}

function initLogin() {
  const form = $('#customer-login-form');
  field(form, 'email').maxLength = 254;
  field(form, 'password').maxLength = 72;
  enhanceEmailField(form);
  if (readCartIntent()) setFeedback('login-feedback', 'Sign in to keep your selected bag and quantity. You can also create an account below.');
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form); setFeedback('login-feedback', '');
    if (!emailValid(value(form, 'email'))) setFieldError(field(form, 'email'), 'Enter a valid email address.');
    if (!field(form, 'password').value) setFieldError(field(form, 'password'), 'Enter your password.');
    if (firstError(form)) return;
    const submit = form.querySelector('[type="submit"]');
    try {
      const result = await withButtonBusy(submit, () => requestApi('login', { email: value(form, 'email'), password: field(form, 'password').value }), 'Signing in');
      field(form, 'password').value = '';
      const role = result.state.session.role;
      const next = authReturnPath(new URLSearchParams(location.search).get('next'));
      window.location.assign(readCartIntent() ? 'cart.php' : next || (role === 'Administrator' ? 'admin.php' : role === 'Seller' ? 'seller.php' : 'account.php'));
    } catch (error) { setFeedback('login-feedback', error.message, true); }
  });
}
function initRegistration() {
  const form = $('#customer-register-form');
  for (const [key, maximum] of Object.entries({name:100,email:254,password:72,confirmPassword:72})) field(form, key).maxLength = maximum;
  enhanceEmailField(form);
  enhancePasswordFields(form);
  if (readCartIntent()) setFeedback('register-feedback', 'Create your account to keep your selected bag and quantity.');
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form); setFeedback('register-feedback', '');
    if (value(form, 'name').length < 2 || value(form, 'name').length > 100) setFieldError(field(form, 'name'), 'Enter your full name in 2–100 characters.');
    if (!emailValid(value(form, 'email'))) setFieldError(field(form, 'email'), 'Enter a valid email address.');
    if (!passwordValid(field(form, 'password').value)) setFieldError(field(form, 'password'), 'Use 8–72 bytes with a letter and a number.');
    if (field(form, 'confirmPassword').value !== field(form, 'password').value) setFieldError(field(form, 'confirmPassword'), 'Enter the same password in both fields.');
    if (firstError(form)) return;
    const submit = form.querySelector('[type="submit"]');
    try {
      await withButtonBusy(submit, () => requestApi('register', { name: value(form, 'name'), email: value(form, 'email'), password: field(form, 'password').value }), 'Creating your account');
      field(form, 'password').value = ''; field(form, 'confirmPassword').value = '';
      window.location.assign(readCartIntent() ? 'cart.php' : authReturnPath(new URLSearchParams(location.search).get('next')) || 'account.php');
    } catch (error) { setFeedback('register-feedback', error.message, true); }
  });
}

function initPassword() {
  const form = $('#password-form'); if (!form) return;
  for (const key of ['currentPassword','password','confirmPassword']) field(form, key).maxLength = 72;
  enhancePasswordFields(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form); setFeedback('password-feedback', '');
    if (!value(form, 'currentPassword')) setFieldError(field(form, 'currentPassword'), 'Enter your current password.');
    if (!passwordValid(field(form, 'password').value)) setFieldError(field(form, 'password'), 'Use 8–72 bytes with a letter and a number.');
    if (field(form, 'password').value !== field(form, 'confirmPassword').value) setFieldError(field(form, 'confirmPassword'), 'Enter the same new password in both fields.');
    if (firstError(form)) return;
    const submit = form.querySelector('[type="submit"]');
    try { await withButtonBusy(submit, () => requestApi('password', { currentPassword: field(form, 'currentPassword').value, password: field(form, 'password').value }), 'Changing your password'); form.reset(); setFeedback('password-feedback', 'Your password has been changed.'); }
    catch (error) { setFeedback('password-feedback', error.message, true); }
  });
}

initPasswordVisibility();
const authNext = authReturnPath(new URLSearchParams(location.search).get('next'));
if (authNext && ['login', 'register'].includes(page)) {
  const switchLink = $(page === 'login' ? '.customer-auth-switch a[href="register.php"]' : '.customer-auth-switch a[href="login.php"]');
  if (switchLink) switchLink.href = `${page === 'login' ? 'register.php' : 'login.php'}?next=${encodeURIComponent(authNext)}`;
}
customerNav();
if (page === 'account') initProfile();
else if (page === 'delivery') initDelivery();
else if (page === 'settings') { initSettings(); initPassword(); }
else if (page === 'wishlist') initWishlist();
else if (page === 'orders') initOrders();
else if (page === 'seller-application') initApplication();
else if (page === 'login') initLogin();
else if (page === 'register') initRegistration();

finishPageLoading();

// Static account forms can appear before the API-backed module finishes loading.
// Enable submission only after the page's handlers have been attached.
$$('[data-handler-pending]').forEach((button) => {
  button.disabled = false;
  button.removeAttribute('data-handler-pending');
});

document.addEventListener('input', (event) => {
  if (event.target instanceof HTMLElement && event.target.closest('#profile-form, #delivery-form, #shipping-edit-form, #customer-issue-form, #customer-issue-edit-form, #seller-application-form, #customer-login-form, #customer-register-form')) clearInputError(event.target);
});
