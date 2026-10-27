import { finishLoading } from './loading.js';
import './app.js';
import { bundledImageUrl, isCatalogSprite } from './image-assets.js';
import { readLists, saveLists, flushLists, getSaveError } from './backend.js';
import { getDemoState, saveDemoState, logActivity, isProductVisible } from './demo-store.js';
import { cartTotals } from './catalog-data.js';
import { el, money, showToast, setFieldError, clearFieldErrors, confirmAction, enhanceAddressFields, validatePhMobile } from './ui-utils.js';

const CART_KEY = 'bagoliya:frontend:v1';
const page = document.body.dataset.page;
const content = document.getElementById('shopping-content');
let placingOrder = false;
let acceptedSignature = '';
let checkoutSummary = null;
let checkoutForm = null;

function readCartEnvelope() { return { version: 1, ...readLists() }; }
async function writeCart(cart) {
  const saved = await saveLists({ ...readLists(), cart });
  if (saved) window.dispatchEvent(new Event('bagoliya:cart-updated'));
  else showToast(getSaveError(), 'error');
  return saved;
}
function effectivePrice(product) {
  const price = Number(product.price);
  const sale = Number(product.salePrice);
  return Number.isFinite(sale) && sale > 0 && sale < price ? sale : price;
}
function snapshot(state = getDemoState()) {
  const envelope = readCartEnvelope();
  const allProducts = state.products.map((product) => ({ ...product, id: Number(product.id), stock: Math.max(0, Math.floor(Number(product.stock) || 0)), price: effectivePrice(product) }));
  const productMap = new Map(allProducts.map((product) => [product.id, product]));
  const validProducts = allProducts.filter((product) => isProductVisible(state, product) && Number.isFinite(product.price) && product.price > 0);
  const totals = cartTotals(envelope.cart, validProducts);
  totals.subtotal = Math.round(totals.subtotal * 100) / 100; totals.total = totals.subtotal;
  const requested = new Map();
  for (const entry of envelope.cart) {
    const id = Number(entry?.id); const quantity = Number(entry?.quantity);
    if (!Number.isInteger(id) || id < 1 || !Number.isFinite(quantity) || quantity < 1) continue;
    requested.set(id, (requested.get(id) || 0) + Math.floor(quantity));
  }
  const issues = [];
  const lines = [...requested].map(([id, quantity]) => {
    const product = productMap.get(id);
    let issue = '';
    if (!product) issue = 'This piece is no longer available.';
    else if (!isProductVisible(state, product) || !Number.isFinite(product.price) || product.price <= 0) issue = 'This piece is currently unavailable.';
    else if (product.stock === 0) issue = 'This piece is out of stock.';
    else if (quantity > product.stock) issue = `Stock changed: ${quantity} requested, ${product.stock} available.`;
    if (issue) issues.push(`${product?.name || `Piece #${id}`}: ${issue}`);
    const available = totals.items.find((item) => item.product.id === id);
    return { id, product, requested: quantity, quantity: available?.quantity || quantity, lineTotal: available?.lineTotal || 0, issue, included: Boolean(available) };
  });
  const signature = totals.items.map(({ product, quantity }) => `${product.id}:${quantity}:${product.price}`).join('|');
  return { state, envelope, totals, lines, issues, signature };
}
function safeImage(value) {
  return typeof value === 'string' && (/^assets\/[a-zA-Z0-9_./-]+$/.test(value) || (/^api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)$/.test(value) || /^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(value))) ? bundledImageUrl(value) : '';
}
function productPhoto(product, extra = '') {
  const image = safeImage(product?.image || product?.images?.[0]);
  if (image && product.imagePosition && isCatalogSprite(image)) return el('span', { class: `shopping-product-photo ${extra}`, role: 'img', 'aria-label': product.name, style: `background-image:url('${image}');background-position:${product.imagePosition}` });
  if (image) return el('img', { class: `shopping-product-photo ${extra}`, src: image, alt: product.name });
  return el('span', { class: `shopping-product-photo shopping-image-placeholder ${extra}`, 'aria-hidden': 'true', text: 'BO' });
}
function emptyState(title, text, back = 'catalog.php', action = 'Find your next companion') {
  return el('section', { class: 'shopping-empty ui-card' }, el('span', { class: 'shopping-empty-mark', 'aria-hidden': 'true', text: '♧' }), el('p', { class: 'eyebrow', text: 'ROOM FOR SOMETHING LOVELY' }), el('h2', { text: title }), el('p', { text }), el('a', { href: back, class: 'button button-primary', text: action }));
}
function issueNotice(data, allowApply = false) {
  if (!data.issues.length) return null;
  const notice = el('div', { class: 'shopping-update-notice', role: 'status' }, el('strong', { text: 'Your bag needs a little update.' }), el('p', { text: 'Some pieces changed since you added them. Totals reflect the quantities currently available. Please review before continuing.' }), el('ul', {}, ...data.issues.map((issue) => el('li', { text: issue }))));
  if (allowApply) {
    const apply = el('button', { type: 'button', class: 'button button-outline', text: 'Apply bag updates' });
    apply.addEventListener('click', async () => {
      const latest = snapshot();
      if (await writeCart(latest.totals.items.map(({ product, quantity }) => ({ id: product.id, quantity })))) showToast('Your bag now matches the available collection.');
    });
    notice.append(apply);
  } else notice.append(el('a', { href: 'cart.php', class: 'text-button', text: 'Review your bag →' }));
  return notice;
}
function summary(data, { checkout = false, confirmation = false } = {}) {
  const totals = data.totals;
  const panel = el('aside', { class: 'shopping-summary ui-card', 'aria-label': 'Order summary' },
    el('p', { class: 'eyebrow', text: 'THOUGHTFULLY CHOSEN' }), el('h2', { text: confirmation ? 'Your order' : 'Order summary' }));
  if (checkout || confirmation) panel.append(el('ul', { class: 'shopping-summary-items' }, ...totals.items.map(({ product, quantity, lineTotal, status }) => el('li', {}, productPhoto(product), el('div', {}, el('strong', { text: product.name }), el('small', { text: `${quantity} × ${money(product.price)}` }), status ? el('span', { class: 'status-pill', 'data-status': status, text: status }) : null), el('span', { text: money(lineTotal) })))));
  panel.append(el('dl', { class: 'shopping-totals' },
    el('div', {}, el('dt', { text: `Subtotal (${totals.itemCount} ${totals.itemCount === 1 ? 'piece' : 'pieces'})` }), el('dd', { 'data-shopping-subtotal': '', text: money(totals.subtotal) })),
    el('div', {}, el('dt', { text: 'Shipping' }), el('dd', { class: 'shopping-free-shipping', text: 'Complimentary' })),
    el('div', { class: 'shopping-grand-total' }, el('dt', { text: 'Total' }), el('dd', { 'data-shopping-total': '', text: money(totals.total) }))));
  if (!checkout && !confirmation) panel.append(el('a', { href: data.issues.length ? 'cart.php' : 'checkout.php', class: `button button-primary full-width ${data.issues.length ? 'shopping-disabled-link' : ''}`, ...(data.issues.length ? { 'aria-disabled': 'true', tabindex: '-1' } : {}), text: 'Continue to checkout →' }));
  panel.append(el('p', { class: 'shopping-demo-note', text: 'Orders are saved to your account. Card payments are simulated; no card is charged.' }));
  return panel;
}
function quantityControl(line) {
  const controls = el('div', { class: 'shopping-quantity', role: 'group', 'aria-label': `Quantity for ${line.product?.name || 'unavailable piece'}` });
  const decrease = el('button', { type: 'button', disabled: line.quantity <= 1 || Boolean(line.issue), 'aria-label': `Decrease ${line.product?.name || 'piece'} quantity`, text: '−' });
  const increase = el('button', { type: 'button', disabled: !line.product || line.quantity >= line.product.stock || Boolean(line.issue), 'aria-label': `Increase ${line.product?.name || 'piece'} quantity`, text: '+' });
  decrease.addEventListener('click', () => changeQuantity(line.id, -1)); increase.addEventListener('click', () => changeQuantity(line.id, 1));
  controls.append(decrease, el('span', { 'aria-live': 'polite', text: line.quantity }), increase);
  return controls;
}
async function changeQuantity(id, change) {
  const data = snapshot(); const line = data.lines.find((item) => item.id === id);
  if (!line || !line.product || line.issue) return;
  const quantity = line.quantity + change;
  if (quantity < 1 || quantity > line.product.stock) return;
  const cart = data.lines.map((item) => ({ id: item.id, quantity: item.id === id ? quantity : item.requested }));
  if (await writeCart(cart)) {
    const row = document.querySelector(`[data-cart-page-product="${id}"]`);
    const buttons = row?.querySelectorAll('.shopping-quantity button');
    const preferred = buttons?.[change > 0 ? 1 : 0];
    (preferred && !preferred.disabled ? preferred : [...buttons || []].find((button) => !button.disabled))?.focus({ preventScroll: true });
  }
}
async function removeLine(line) {
  if (!await confirmAction(`Remove ${line.product?.name || 'this unavailable piece'} from your shopping bag?`, { title: 'Remove piece' })) return;
  const data = snapshot();
  if (await writeCart(data.lines.filter((item) => item.id !== line.id).map((item) => ({ id: item.id, quantity: item.requested })))) {
    showToast('Piece removed from your bag.');
    document.querySelector('#shopping-content .shopping-quantity button:not(:disabled), #shopping-content .shopping-empty .button')?.focus({ preventScroll: true });
  }
}
function renderCartPage() {
  const data = snapshot();
  if (!data.lines.length) { content.replaceChildren(emptyState('Your bag has a little room.', 'Discover a thoughtfully made piece to carry into your everyday.')); return; }
  const rows = data.lines.map((line) => {
    const product = line.product;
    const name = product?.name || `Unavailable piece #${line.id}`;
    const remove = el('button', { type: 'button', class: 'shopping-remove', 'aria-label': `Remove ${name}`, text: 'Remove' });
    remove.addEventListener('click', () => removeLine(line));
    return el('tr', { 'data-cart-page-product': line.id },
      el('td', { class: 'shopping-item-main' }, el('div', { class: 'shopping-product-cell' }, productPhoto(product), el('div', {}, el('p', { class: 'shopping-item-category', text: product ? `${product.category} · ${product.material}` : 'Unavailable listing' }), el('h2', {}, product ? el('a', { href: `product.php?id=${line.id}`, text: name }) : el('span', { text: name })), product ? el('p', { class: 'shopping-item-maker', text: `by ${product.creator || product.maker || 'a local maker'}` }) : null, line.issue ? el('p', { class: 'shopping-line-issue', text: line.issue }) : el('small', { class: 'shopping-stock-note', text: `${product.stock} pieces available` })))),
      el('td', { class: 'shopping-unit-price', 'data-label': 'Price', text: product ? money(product.price) : '—' }),
      el('td', { class: 'shopping-item-quantity', 'data-label': 'Quantity' }, quantityControl(line)),
      el('td', { class: 'shopping-line-total', 'data-label': 'Total', text: line.included ? money(line.lineTotal) : 'Unavailable' }),
      el('td', { class: 'shopping-item-remove' }, remove));
  });
  const table = el('div', { class: 'shopping-cart-table-wrap ui-card' }, el('table', { class: 'shopping-cart-table' }, el('caption', { class: 'visually-hidden', text: 'Pieces in your shopping bag' }), el('thead', {}, el('tr', {}, ...['Your pieces', 'Price', 'Quantity', 'Total', ''].map((heading) => el('th', { scope: 'col', text: heading })))), el('tbody', {}, ...rows)));
  content.replaceChildren(...[issueNotice(data, true), el('div', { class: 'shopping-layout' }, el('section', { class: 'shopping-cart-main' }, table, el('div', { class: 'shopping-bag-footnote' }, el('span', { 'aria-hidden': 'true', text: '✦' }), el('p', { text: 'Handcrafted pieces. A little character in every detail.' }))), summary(data))].filter(Boolean));
}
function formField(label, name, value, attributes = {}, hint) {
  return el('label', { class: 'ui-field shopping-field' }, el('span', { text: label }), el('input', { name, value: value || '', ...attributes }), hint ? el('small', { text: hint }) : null);
}
function checkoutFeedback(message, success = false) {
  const target = document.getElementById('shopping-checkout-feedback');
  if (target) { target.textContent = message; target.classList.toggle('is-success', success); }
}
function updateCheckoutSummary(data) {
  if (checkoutSummary) checkoutSummary.replaceWith(checkoutSummary = summary(data, { checkout: true }));
  const issueTarget = document.getElementById('shopping-checkout-stock-notice');
  const notice = issueNotice(data);
  if (issueTarget) issueTarget.replaceChildren(...(notice ? [notice] : []));
  const submit = checkoutForm?.querySelector('[type="submit"]');
  if (submit && !placingOrder) submit.disabled = !data.totals.itemCount || data.issues.length > 0;
}
function renderCheckoutPage() {
  const data = snapshot(); acceptedSignature = data.signature;
  if (!data.totals.itemCount && !data.lines.length) { content.replaceChildren(emptyState('Choose a piece before checkout.', 'Your shopping bag is empty. Find something with a story worth carrying.')); return; }
  const profile = data.state.profile || {};
  let savedLocalAddr = {};
  try { savedLocalAddr = JSON.parse(localStorage.getItem(`bagoliya:saved-addr:${profile.id || 1}`) || '{}') || {}; } catch {}
  checkoutForm = el('form', { id: 'shopping-checkout-form', class: 'shopping-checkout-form', novalidate: true });
  checkoutForm.append(el('section', { class: 'ui-card shopping-form-section' }, el('div', { class: 'shopping-form-section-heading' }, el('span', { text: '01' }), el('div', {}, el('h2', { text: 'Your delivery details' }), el('p', { text: 'A name and a place for your new companion.' }))), el('div', { class: 'ui-form-grid' }, formField('Full name', 'fullName', profile.name, { autocomplete: 'name', placeholder: 'First and last name', maxlength: 100 }), formField('Email address', 'email', profile.email, { type: 'email', autocomplete: 'email', placeholder: 'you@example.com' }), formField('Mobile number', 'phone', profile.phone, { type: 'tel', autocomplete: 'tel', placeholder: '09XXXXXXXXX' }), el('div', { class: 'shopping-field-spacer' }), el('div', { class: 'shopping-span-full' }, formField('Street address and barangay', 'address', profile.address || savedLocalAddr.address || '', { autocomplete: 'street-address', placeholder: 'House number, street, subdivision, barangay', maxlength: 250 })), formField('City or municipality', 'city', profile.city || savedLocalAddr.city || '', { autocomplete: 'address-level2', placeholder: 'City or municipality', maxlength: 100 }), formField('Province', 'province', profile.province || savedLocalAddr.province || '', { autocomplete: 'address-level1', placeholder: 'Province or Metro Manila', maxlength: 100 }), formField('Postal code', 'postalCode', profile.postalCode || savedLocalAddr.postalCode || '', { inputmode: 'numeric', autocomplete: 'postal-code', placeholder: '4-digit postal code', maxlength: 4 }))));
  const codRadio = el('input', { type: 'radio', name: 'payment', value: 'Cash on delivery', checked: true });
  const cardRadio = el('input', { type: 'radio', name: 'payment', value: 'Simulated card' });
  const cardNameField = formField('Name on card', 'cardName', profile.name || '', { autocomplete: 'cc-name', placeholder: 'Full name as shown on card', maxlength: 100 });
  const cardNumField = formField('Card number', 'cardNumber', '', { inputmode: 'numeric', autocomplete: 'cc-number', placeholder: '4242 4242 4242 4242', maxlength: 19 });
  const cardExpField = formField('Expiry date (MM/YY)', 'cardExpiry', '', { inputmode: 'numeric', autocomplete: 'cc-exp', placeholder: 'MM/YY', maxlength: 5 });
  const cardCvvField = formField('Security code (CVV)', 'cardCvv', '', { inputmode: 'numeric', autocomplete: 'cc-csc', placeholder: '123', maxlength: 4 });
  const cardNumInput = cardNumField.querySelector('input');
  const cardExpInput = cardExpField.querySelector('input');
  const cardCvvInput = cardCvvField.querySelector('input');
  const cardBrandHint = el('small', { 'data-bo-live-hint': 'cardNumber', hidden: true, style: 'display:block;font-size:10px;font-weight:600;margin-top:4px;' });
  cardNumField.append(cardBrandHint);
  const detectCardBrand = (digits) => {
    if (/^4/.test(digits)) return 'VISA';
    if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'MASTERCARD';
    if (/^35/.test(digits)) return 'JCB';
    if (/^3[47]/.test(digits)) return 'AMEX';
    return 'CARD';
  };
  cardNumInput?.addEventListener('input', () => {
    const digits = cardNumInput.value.replace(/\D/g, '').slice(0, 16);
    cardNumInput.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    if (!digits) { cardBrandHint.hidden = true; return; }
    const brand = detectCardBrand(digits);
    cardBrandHint.hidden = false;
    cardBrandHint.textContent = digits.length === 16 ? `✓ ${brand} · 16 digits complete` : `${brand} · ${digits.length}/16 digits`;
    cardBrandHint.style.color = digits.length === 16 ? 'var(--green, #2e6b3e)' : 'var(--muted, #786b5e)';
  });
  cardNumInput?.addEventListener('blur', () => {
    if (cardNumInput.value.replace(/\D/g, '').length === 16) cardBrandHint.hidden = true;
  });
  cardExpInput?.addEventListener('input', () => {
    const digits = cardExpInput.value.replace(/\D/g, '').slice(0, 4);
    cardExpInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  });
  cardCvvInput?.addEventListener('input', () => {
    cardCvvInput.value = cardCvvInput.value.replace(/\D/g, '').slice(0, 4);
  });
  const fillSampleCardBtn = el('button', { type: 'button', class: 'button button-outline button-small', text: 'Use sample card (4242 •••• 4242)' });
  fillSampleCardBtn.addEventListener('click', () => {
    const nameInput = cardNameField.querySelector('input');
    if (nameInput && !nameInput.value.trim()) nameInput.value = checkoutForm.elements.namedItem('fullName')?.value || profile.name || 'Card Holder';
    if (cardNumInput) cardNumInput.value = '4242 4242 4242 4242';
    if (cardExpInput) cardExpInput.value = '12/28';
    if (cardCvvInput) cardCvvInput.value = '123';
    cardBrandHint.hidden = true;
    clearFieldErrors(cardDetailsBox);
  });
  const cardDetailsBox = el('div', { id: 'shopping-card-details', class: 'shopping-card-details', hidden: true },
    el('div', { class: 'shopping-card-details-header' },
      el('div', {}, el('strong', { text: 'Enter card details' }), el('p', { class: 'review-muted', text: 'Simulated checkout — enter a 16-digit card number or click to fill sample card details.' })),
      fillSampleCardBtn
    ),
    el('div', { class: 'ui-form-grid' },
      el('div', { class: 'shopping-span-full' }, cardNameField),
      el('div', { class: 'shopping-span-full' }, cardNumField),
      cardExpField,
      cardCvvField
    )
  );
  const syncPaymentView = () => {
    cardDetailsBox.hidden = !cardRadio.checked;
  };
  codRadio.addEventListener('change', syncPaymentView);
  cardRadio.addEventListener('change', syncPaymentView);
  const payment = el('fieldset', { class: 'shopping-payment-options' }, el('legend', { class: 'visually-hidden', text: 'Choose a payment method' }), el('label', { class: 'shopping-payment-option' }, codRadio, el('span', {}, el('strong', { text: 'Cash on delivery' }), el('small', { text: 'Pay in cash when your bag is delivered to your address.' })), el('span', { class: 'shopping-payment-symbol', 'aria-hidden': 'true', text: '₱' })), el('label', { class: 'shopping-payment-option' }, cardRadio, el('span', {}, el('strong', { text: 'Credit / Debit Card' }), el('small', { text: 'Enter your card details below (simulated — no real charge).' })), el('span', { class: 'shopping-payment-symbol', 'aria-hidden': 'true', text: '▭' })));
  checkoutForm.append(el('section', { class: 'ui-card shopping-form-section' }, el('div', { class: 'shopping-form-section-heading' }, el('span', { text: '02' }), el('div', {}, el('h2', { text: 'How would you like to pay?' }), el('p', { text: 'Choose Cash on delivery or enter your card details.' }))), payment, cardDetailsBox), el('div', { id: 'shopping-checkout-stock-notice' }, issueNotice(data)), el('p', { id: 'shopping-checkout-feedback', role: 'status', 'aria-live': 'polite' }), el('div', { class: 'shopping-checkout-actions' }, el('a', { href: 'cart.php', class: 'text-button', text: '← Back to your bag' }), el('button', { type: 'submit', id: 'place-sample-order', class: 'button button-primary', disabled: !data.totals.itemCount || data.issues.length > 0, text: 'Place order →' })), el('p', { class: 'shopping-submit-note', text: 'Your order is saved to your account. Card payments are simulated.' }));
  checkoutSummary = summary(data, { checkout: true });
  content.replaceChildren(el('div', { class: 'shopping-layout shopping-checkout-layout' }, checkoutForm, checkoutSummary));
  enhanceAddressFields(checkoutForm);
  checkoutForm.addEventListener('submit', placeOrder);
}
function validateCheckout(form) {
  clearFieldErrors(form); const errors = [];
  const value = (name) => String(form.elements.namedItem(name)?.value || '').trim();
  const invalid = (name, message) => { const control = form.elements.namedItem(name); const field = control instanceof RadioNodeList ? control[0] : control; setFieldError(field, message); errors.push(field); };
  if (value('fullName').length < 2) invalid('fullName', 'Enter your full name with at least 2 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email'))) invalid('email', 'Enter a valid email address, such as name@example.com.');
  const phoneCheck = validatePhMobile(value('phone'));
  if (!phoneCheck.valid) invalid('phone', phoneCheck.message);
  if (value('address').length < 10) invalid('address', 'Enter your street address and barangay (at least 10 characters).');
  if (value('city').length < 2) invalid('city', 'Enter your city or municipality.');
  if (value('province').length < 2) invalid('province', 'Enter your province or Metro Manila.');
  if (!/^\d{4}$/.test(value('postalCode'))) invalid('postalCode', 'Enter a 4-digit Philippine postal code.');
  if (!['Cash on delivery', 'Simulated card'].includes(value('payment'))) invalid('payment', 'Choose a payment method.');
  if (value('payment') === 'Simulated card') {
    if (value('cardName').length < 2) invalid('cardName', 'Enter the cardholder name.');
    if (!/^\d{16}$/.test(value('cardNumber').replace(/\s+/g, ''))) invalid('cardNumber', 'Enter a 16-digit card number (or click "Use sample card").');
    const expMatch = value('cardExpiry').match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!expMatch) {
      invalid('cardExpiry', 'Enter expiry date as MM/YY (e.g. 12/28).');
    } else {
      const expM = Number(expMatch[1]);
      const expY = 2000 + Number(expMatch[2]);
      const now = new Date();
      if (expY < now.getFullYear() || (expY === now.getFullYear() && expM < now.getMonth() + 1)) {
        invalid('cardExpiry', 'This card is expired. Enter a future expiry date.');
      }
    }
    if (!/^\d{3,4}$/.test(value('cardCvv'))) invalid('cardCvv', 'Enter a 3 or 4-digit CVV security code.');
  }
  if (errors.length) { errors[0]?.focus(); checkoutFeedback('Check the highlighted details. Your other information is still here.'); return null; }
  try {
    const uid = getDemoState()?.profile?.id || 1;
    localStorage.setItem(`bagoliya:saved-addr:${uid}`, JSON.stringify({
      address: value('address'),
      city: value('city'),
      province: value('province'),
      postalCode: value('postalCode'),
    }));
  } catch {}
  return { name: value('fullName'), email: value('email'), phone: phoneCheck.normalized || value('phone'), address: `${value('address')}, ${value('city')}, ${value('province')} ${value('postalCode')}`, payment: value('payment') };
}
async function placeOrder(event) {
  event.preventDefault(); if (placingOrder) return;
  if (!await flushLists()) { checkoutFeedback(getSaveError()); return; }
  if (placingOrder) return;
  const customer = validateCheckout(checkoutForm); if (!customer) return;
  const latest = snapshot(); updateCheckoutSummary(latest);
  if (!latest.totals.itemCount) { checkoutFeedback('Your bag is empty or its pieces are unavailable. Review your bag before continuing.'); return; }
  if (latest.issues.length) { checkoutFeedback('A piece in your bag changed. Review the updates above before placing a sample order.'); return; }
  if (latest.signature !== acceptedSignature) { acceptedSignature = latest.signature; checkoutFeedback('A price or quantity changed. Your order summary is up to date. Review it, then choose “Place order” again.'); return; }
  placingOrder = true;
  const submit = checkoutForm.querySelector('[type="submit"]'); submit.disabled = true; submit.classList.add('is-loading'); submit.textContent = 'Saving your order…';
  const year = new Date().getFullYear();
  const prefix = `BO-${year}-`;
  let maxSeq = 1000;
  for (const o of latest.state.orders || []) {
    if (typeof o?.id === 'string' && o.id.startsWith(prefix)) {
      const num = parseInt(o.id.slice(prefix.length), 10);
      if (Number.isInteger(num) && num >= maxSeq && num < 999999) maxSeq = num;
    }
  }
  const nextSeq = Math.max(maxSeq + 1, Number(latest.state.nextOrderSeq) || 0);
  const orderId = `${prefix}${nextSeq}`;
  const nextState = structuredClone(latest.state);
  const order = { id: orderId, customerId: nextState.profile.id, createdAt: new Date().toISOString(), date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()), status: 'Pending', payment: customer.payment, total: latest.totals.total, customer: { name: customer.name, email: customer.email, phone: customer.phone, address: customer.address }, items: latest.totals.items.map(({ product, quantity }, index) => ({ id: `${orderId}-ITEM-${index + 1}`, productId: product.id, name: product.name, quantity, unitPrice: product.price, sellerId: product.sellerId, status: 'Pending', stockReserved: true, stockRestored: false })) };
  nextState.orders.unshift(order);
  for (const item of order.items) { const product = nextState.products.find((entry) => Number(entry.id) === item.productId); if (product) product.stock = Math.max(0, Number(product.stock) - item.quantity); }
  logActivity(nextState, 'ORDER_CREATED', `${order.id} · ${order.items.length} product lines · ${money(order.total)}`, customer.name);
  if (!await saveDemoState(nextState)) { placingOrder = false; submit.disabled = false; submit.classList.remove('is-loading'); submit.textContent = 'Place order →'; checkoutFeedback(getSaveError()); return; }
  window.dispatchEvent(new Event('bagoliya:cart-updated'));
  const confirmedOrder = getDemoState().orders?.[0]?.id || order.id;
  location.assign(`confirmation.php?id=${encodeURIComponent(confirmedOrder)}`);
}
function renderConfirmation() {
  const state = getDemoState(); const id = new URLSearchParams(location.search).get('id');
  const order = state.orders.find((item) => item.id === id && Number(item.customerId) === Number(state.profile.id));
  if (!order) { content.replaceChildren(emptyState('We couldn’t find that order.', 'You can check your saved orders or continue shopping in the collection.', 'orders.php', 'View my orders')); return; }
  const products = new Map(state.products.filter((product) => isProductVisible(state, product)).map((product) => [Number(product.id), product]));
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const totals = { itemCount, subtotal: order.total, shipping: 0, total: order.total, items: order.items.map((item) => ({ product: { ...(products.get(Number(item.productId)) || {}), id: item.productId, name: item.name, price: item.unitPrice }, quantity: item.quantity, lineTotal: item.unitPrice * item.quantity, status: item.status })) };
  const paymentDisplay = order.payment === 'Simulated card' ? 'Credit / Debit Card (Paid — Simulated)' : order.payment;
  content.replaceChildren(el('header', { class: 'shopping-success-heading' }, el('span', { class: 'shopping-success-check', 'aria-hidden': 'true', text: '✓' }), el('p', { class: 'eyebrow', text: 'ORDER CONFIRMED' }), el('h1', { text: 'Thank you for your order.' }), el('p', { text: `Thank you, ${order.customer.name.split(' ')[0]}. Your order has been placed and saved to your account.` }), el('span', { class: 'shopping-reference', text: order.id }), el('p', { class: 'shopping-demo-note', text: 'Your order is confirmed. Cash on delivery or simulated card payment applies; no real card has been charged.' })), el('div', { class: 'shopping-layout shopping-confirmation-layout' }, el('div', { class: 'shopping-confirmation-details' }, el('section', { class: 'ui-card shopping-form-section' }, el('h2', { text: 'Order details' }), el('dl', { class: 'shopping-confirmation-meta' }, el('div', {}, el('dt', { text: 'Order reference' }), el('dd', { text: order.id })), el('div', {}, el('dt', { text: 'Placed on' }), el('dd', { text: order.date })), el('div', {}, el('dt', { text: 'Status' }), el('dd', {}, el('span', { class: 'status-pill', 'data-status': order.status, text: order.status }))), el('div', {}, el('dt', { text: 'Payment method' }), el('dd', { text: paymentDisplay })))), el('section', { class: 'ui-card shopping-form-section' }, el('h2', { text: 'Your delivery details' }), el('div', { class: 'shopping-delivery-address' }, el('strong', { text: order.customer.name }), el('p', { text: order.customer.address }), el('p', { text: order.customer.phone }), el('p', { text: order.customer.email })))), summary({ totals }, { confirmation: true })), el('div', { class: 'shopping-confirmation-actions' }, el('a', { href: `orders.php?id=${encodeURIComponent(order.id)}`, class: 'button button-primary', text: 'View my orders →' }), el('a', { href: 'catalog.php', class: 'button button-outline', text: 'Continue shopping' })));
  document.title = `${order.id} · Order confirmed | BAG’Oliya`;
}
function refreshShopping() {
  if (placingOrder) return;
  if (page === 'cart') renderCartPage();
  else if (page === 'checkout') updateCheckoutSummary(snapshot());
}

if (content) {
  if (page === 'cart') renderCartPage();
  else if (page === 'checkout') renderCheckoutPage();
  else if (page === 'confirmation') renderConfirmation();
  finishLoading(content);
  window.addEventListener('bagoliya:cart-updated', refreshShopping);
  window.addEventListener('storage', (event) => { if (event.key === CART_KEY || event.key === 'bagoliya:workspace:v1' || event.key === null) refreshShopping(); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) refreshShopping(); });
}
