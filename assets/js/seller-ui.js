/**
 * ============================================================================
 * BAG'OLIYA — ARTISAN SELLER STUDIO CONTROLLER (assets/js/seller-ui.js)
 * ============================================================================
 * Pinamamahalaan ang self-service workspace ng bawat lokal na weaver:
 * 1. 90/10 COMMISSION LEDGER: Awtomatikong 90% net payout sa artisan at 10% platform fee.
 * 2. AUTONOMOUS FULFILLMENT: Bawat artisan ay sariling bayong lamang ang pwedeng i-pack at i-ship.
 * 3. PRODUCT CATALOG MANAGEMENT: Pagdaragdag at pag-update ng presyo, larawan, at imbentaryo.
 * 4. FINANCIAL STATEMENTS: One-click export ng payout history (CSV, Excel, at Resibo).
 * ============================================================================
 */
import { getDemoState, saveDemoState, getSaveError, logActivity, CURRENT_SELLER_ID } from './demo-store.js';
import { bundledImageUrl, isCatalogSprite } from './image-assets.js';
import { ITEM_STATUSES, ISSUE_TYPES, sellerOrderItems, advanceSellerItem, createOrderIssue, respondToIssue } from './order-model.js';
import { mountWorkspaceShell } from './workspace-shell.js';
import { el, money, showToast, setFieldError, clearFieldErrors, confirmAction, iconSvg, downloadCsv, downloadExcelReport, printCorporateReport, createExportDropdown } from './ui-utils.js';
import { buildReport } from './reporting.js';

const parameters = new URLSearchParams(location.search);
const requestedView = parameters.get('view') || 'dashboard';
const view = ['dashboard', 'products', 'product-form', 'shop', 'orders', 'issues'].includes(requestedView) ? requestedView : 'dashboard';
const views = {
  dashboard: ['Your craft, at a glance.', 'A little overview of your shop and the pieces finding their people.'],
  products: ['Your collection', 'Create, refine, and care for the pieces in your shop.'],
  'product-form': [parameters.has('id') ? 'Edit a piece' : 'Add a new piece', 'Give your bag a thoughtful introduction.'],
  shop: ['Your shop, your story', 'Help people get to know the hands and heart behind your collection.'],
  orders: ['Fulfill your shop orders', 'Pack and ship your own pieces, then keep each item’s delivery status up to date.'],
  issues: ['Product issues', 'Reply to customers about your products. The administrator handles resolution.'],
};
mountWorkspaceShell({ role: 'Seller', active: view, title: views[view][0], description: views[view][1] });
const content = document.getElementById('workspace-content');
const owned = (state) => state.products.filter((product) => product.sellerId === CURRENT_SELLER_ID);
const creatorFor = (state) => state.creators.find((creator) => creator.sellerId === CURRENT_SELLER_ID);
const ownItems = (order) => sellerOrderItems(order, CURRENT_SELLER_ID);
const ownOriginalValue = (order) => ownItems(order).reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
const ownRemainingValue = (order) => ownItems(order).filter((item) => item.status !== 'Cancelled').reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
const hasOwnCancelledItem = (order) => ownItems(order).some((item) => item.status === 'Cancelled');
const sellerOrders = (state) => state.orders.filter((order) => ownItems(order).length > 0).sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')) || String(b.id).localeCompare(String(a.id)));
const ownIssues = (state) => (state.issues || []).filter((issue) => issue.sellerId === CURRENT_SELLER_ID);
const sellerName = (state) => creatorFor(state)?.name || state.users.find((user) => user.id === creatorFor(state)?.userId)?.name || 'Shop seller';
const availableProduct = (product) => product.active !== false && !product.hidden && !product.removed;
const productVisibility = (product) => product.removed ? 'Removed by Admin' : product.hidden ? 'Hidden by Admin' : product.active === false ? 'Hidden by you' : 'Active';
const dateText = (value) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? String(value || '') : new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Shanghai' }).format(date); };
const itemStatus = (item) => ITEM_STATUSES.includes(item.status) ? item.status : 'Pending';
const issueNeedsReply = (issue) => !issue.deletedAt && issue.status !== 'Resolved' && (issue.responses?.length ? (issue.responses.at(-1).authorRole || issue.responses.at(-1).role) !== 'Seller' : issue.reporterRole !== 'Seller');
const textValue = (form, name) => String(form.elements.namedItem(name)?.value || '').trim();
const queryLink = (next, id) => `seller.php?view=${next}${id ? `&id=${id}` : ''}`;
let savePending = false;

function photoUrl(value) {
  return typeof value === 'string' && (/^assets\/[a-zA-Z0-9_./-]+$/.test(value) || /^api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)$/.test(value) || /^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(value)) ? bundledImageUrl(value) : '';
}

function productPhoto(product, extra = '') {
  const src = photoUrl(product.image || product.images?.[0]);
  if (src && product.imagePosition && isCatalogSprite(src)) return el('span', { class: `seller-product-photo ${extra}`, role: 'img', 'aria-label': product.name, style: `background-image:url('${src}');background-position:${product.imagePosition}` });
  return src ? el('img', { class: `seller-product-photo ${extra}`, src, alt: product.name }) : el('span', { class: `seller-product-photo seller-photo-placeholder ${extra}`, role: 'img', 'aria-label': 'No product photo', text: 'BO' });
}

function badge(status) { return el('span', { class: 'status-pill', 'data-status': status, text: status }); }
function card(title, ...children) { return el('section', { class: 'ui-card seller-panel' }, el('h2', { text: title }), ...children); }
function empty(title, detail, action) { return el('div', { class: 'seller-empty' }, el('span', { class: 'seller-empty-mark', 'aria-hidden': 'true', text: '✦' }), el('h3', { text: title }), el('p', { text: detail }), action); }
async function save(state, action, details) {
  if (savePending) return false;
  savePending = true;
  const buttons = [...document.querySelectorAll('button:not(:disabled)')];
  buttons.forEach((button) => { button.disabled = true; });
  logActivity(state, action, details, sellerName(state));
  try {
    if (!await saveDemoState(state)) {
      const failure = getSaveError() || 'Your changes could not be saved. Please try again.';
      showToast(failure, 'error'); return false;
    }
    return true;
  } catch (error) {
    showToast(error.message || 'Your changes could not be saved. Please try again.', 'error'); return false;
  } finally {
    savePending = false;
    buttons.forEach((button) => { button.disabled = false; });
  }
}
function table(headers, rows, label) {
  return el('div', { class: 'table-scroll' }, el('table', { class: 'ui-table seller-table' }, el('caption', { class: 'visually-hidden', text: label }), el('thead', {}, el('tr', {}, ...headers.map((heading) => el('th', { scope: 'col', text: heading })))), el('tbody', {}, ...rows)));
}
function field(label, input, hint) { return el('label', { class: 'ui-field' }, el('span', { text: label }), input, hint ? el('small', { text: hint }) : null); }
function input(name, value = '', attrs = {}) { return el('input', { name, value: value ?? '', ...attrs }); }
function textarea(name, value, rows = 4) { return el('textarea', { name, rows, text: Array.isArray(value) ? value.join('\n\n') : value || '' }); }
function select(name, values, selected) {
  return el('select', { name }, ...values.map((value) => el('option', { value, ...(value === selected ? { selected: true } : {}), text: value })));
}
function feedback(form, message, success = false) {
  const target = form.querySelector('.seller-form-feedback');
  if (target) { target.textContent = message; target.classList.toggle('is-success', success); }
}
function errorsFor(form) {
  const fields = [];
  return {
    add(name, message) { const control = form.elements.namedItem(name); if (control) { setFieldError(control, message); fields.push(control); } },
    finish() { if (!fields.length) return false; fields[0].focus(); feedback(form, 'Check the highlighted fields. Your other details are still here.'); return true; },
  };
}

function exportSellerReport(report, creator, format = 'xls', prefix = 'sales') {
  const today = new Date().toISOString().slice(0, 10);
  const shopName = creator?.shopName || 'Artisan Shop';
  const shopSlug = shopName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const headers = ['Order Reference', 'Order Date', 'Customer Name', 'Handcrafted Piece', 'Qty', 'Unit Price', 'Gross Amount', 'Platform Fee (10%)', 'Net Shop Earnings (90%)', 'Fulfillment Status', 'Payment Method'];
  const rows = report.lines.map((l) => [l.orderId, l.date, l.customerName, l.productName, l.quantity, money(l.unitPrice), money(l.lineTotal), money(l.commission), money(l.netEarnings), l.status, l.payment]);
  const totals = ['GRAND TOTAL (Non-Cancelled)', '', '', '', report.totals.units, '', money(report.totals.orderValue), money(report.financials.platformCommission), money(report.financials.sellerNetOrderValue), `Delivered Net: ${money(report.financials.sellerNetDelivered)}`, ''];
  const config = {
    filename: `${shopSlug}-${prefix}-${today}`,
    title: `${shopName} — Partner Shop Sales & Earnings Statement`,
    subtitle: 'Official itemized order ledger, 10% platform commission deduction, and 90% net artisan payout statement.',
    preparedFor: `${shopName} (${creator?.name || 'Artisan Partner'})`,
    period: 'All recorded shop orders',
    summary: [
      ['Gross Shop Sales (GMV)', money(report.totals.orderValue), `${report.totals.units} non-cancelled pieces ordered`],
      ['Platform Commission (10%)', money(report.financials.platformCommission), 'BAG’Oliya marketplace service fee'],
      ['Net Shop Earnings (90%)', money(report.financials.sellerNetOrderValue), 'Expected net payout after 10% fee'],
      ['Delivered Payout Ready', money(report.financials.sellerNetDelivered), `Gross delivered: ${money(report.totals.deliveredValue)}`],
    ],
    headers,
    rows,
    totals,
  };
  if (format === 'csv') {
    downloadCsv(`${config.filename}.csv`, headers, rows, {
      preamble: [
        ['BAG’OLIYA HANDCRAFTED MARKETPLACE — OFFICIAL PARTNER SHOP FINANCIAL STATEMENT'],
        ['Partner Shop', shopName, 'Artisan Owner', creator?.name || 'Shop Owner', 'Generated Date', today],
        ['Gross Shop Sales (GMV)', money(report.totals.orderValue), 'Platform Commission (10%)', money(report.financials.platformCommission), 'Net Shop Earnings (90%)', money(report.financials.sellerNetOrderValue), 'Realized Delivered Payout', money(report.financials.sellerNetDelivered)],
      ],
      totals,
    });
    showToast('CSV (.csv) shop statement downloaded.');
    return;
  }
  if (format === 'pdf') {
    printCorporateReport(config);
    showToast('PDF (.pdf) shop statement downloaded.');
    return;
  }
  downloadExcelReport({ ...config, filename: `${config.filename}.xls` });
  showToast('Excel (.xls) shop statement downloaded.');
}

function dashboard() {
  const state = getDemoState();
  const products = owned(state).filter((product) => !product.removed);
  const orders = sellerOrders(state);
  const items = orders.flatMap(ownItems);
  const pending = items.filter((item) => itemStatus(item) === 'Pending');
  const packed = items.filter((item) => itemStatus(item) === 'Packed');
  const issues = ownIssues(state).filter((issue) => !issue.deletedAt && issue.status !== 'Resolved');
  const creator = creatorFor(state);
  const report = buildReport(state, { sellerId: CURRENT_SELLER_ID });
  const lowList = products.filter((product) => Number(product.stock) > 0 && Number(product.stock) <= 5);
  const soldOutList = products.filter((product) => Number(product.stock) <= 0);
  const awaitingReplyCount = issues.filter(issueNeedsReply).length;
  const metrics = [
    ['Net shop earnings (90%)', money(report.financials.sellerNetOrderValue), `Delivered payout: ${money(report.financials.sellerNetDelivered)} · after 10% fee`, queryLink('orders')],
    ['Gross shop sales (GMV)', money(report.totals.orderValue), `${report.totals.units} pieces sold · 10% fee: ${money(report.financials.platformCommission)}`, queryLink('orders')],
    ['Fulfillment queue', `${pending.length + packed.length} items`, `${pending.length} to pack · ${packed.length} ready to ship`, queryLink('orders') + '&status=Pending'],
    ['Customer care & stock', `${awaitingReplyCount + lowList.length + soldOutList.length} alerts`, `${awaitingReplyCount} inquiries · ${lowList.length + soldOutList.length} stock alerts`, queryLink('issues') + '&status=Open'],
  ];
  const exportMenu = createExportDropdown((fmt) => exportSellerReport(report, creator, fmt, 'financial-statement'), 'Export');
  content.append(el('div', { class: 'seller-welcome-banner' }, el('div', {}, el('p', { class: 'eyebrow', text: 'YOUR SHOP TODAY' }), el('h2', { text: 'Welcome back' + (creator?.name ? ', ' + creator.name.split(' ')[0] : '') + '.' }), el('p', { text: 'Track your 90% net shop earnings, scale your best-sellers, and care for your buyers.' })), el('div', { class: 'sales-report-tools' }, exportMenu, el('a', { class: 'button button-primary', href: queryLink('product-form'), text: '+ Add a piece' }))));
  content.append(el('div', { class: 'metric-grid seller-metric-grid' }, ...metrics.map(([label, value, detail, href]) => el('a', { class: 'metric-card seller-metric-link', href }, el('p', { text: label }), el('strong', { text: value }), el('small', { text: detail }), el('span', { class: 'seller-metric-arrow', 'aria-hidden': 'true', text: '↗' })))));
  if (creator?.hidden) content.append(el('aside', { class: 'seller-info-banner', text: 'Your public shop is hidden by the administrator. You can continue managing existing orders and updating your shop details.' }));
  const missing = [];
  if (!creator?.story?.trim()) missing.push('your story');
  if (!creator?.location?.trim() || creator.location === 'Location not added yet') missing.push('shop location');
  if (!photoUrl(creator?.profilePhoto)) missing.push('a profile photo');
  if (missing.length) content.append(el('aside', { class: 'seller-completion-note' }, el('div', {}, el('strong', { text: 'Help customers get to know your shop' }), el('p', { text: 'Add ' + missing.join(', ') + ' to complete your public profile.' })), el('a', { href: queryLink('shop'), class: 'text-button', text: 'Complete shop profile →' })));

  const rankedProducts = [...report.products].filter((entry) => !entry.product.removed);
  const allTopSellers = rankedProducts.filter((entry) => entry.units > 0).sort((a, b) => b.netEarnings - a.netEarnings || b.units - a.units);
  const stockAlerts = [...soldOutList, ...lowList];
  const moreNote = (total, limit, href, label) => total > limit ? el('a', { href, class: 'text-button seller-more-link', text: `+ ${total - limit} more ${label} →` }) : null;

  const stock = card(
    'Piece performance & stock',
    el('div', { class: 'seller-stock-heading' }, el('h3', { text: 'Top-earning pieces (90% net)' }), el('span', { text: String(allTopSellers.length) })),
    allTopSellers.length
      ? el('ul', { class: 'seller-attention-list' }, ...allTopSellers.slice(0, 3).map(({ product, units, netEarnings }) => el('li', {}, productPhoto(product), el('div', {}, el('strong', { text: product.name }), el('small', { text: `${units} sold · Net: ${money(netEarnings)} · ${product.stock} in stock` })), el('a', { href: queryLink('product-form', product.id), text: Number(product.stock) <= 5 ? 'Restock →' : 'Edit →', 'aria-label': 'Edit ' + product.name }))))
      : el('p', { class: 'seller-soft-copy', text: 'Sales rankings will appear once your pieces receive orders.' }),
    moreNote(allTopSellers.length, 3, queryLink('products'), 'selling pieces'),
    el('div', { class: 'seller-stock-heading' }, el('h3', { text: 'Stock alerts (sold out & low stock)' }), el('span', { text: String(stockAlerts.length) })),
    stockAlerts.length
      ? el('ul', { class: 'seller-attention-list' }, ...stockAlerts.slice(0, 3).map((product) => el('li', {}, productPhoto(product), el('div', {}, el('strong', { text: product.name }), el('small', { text: Number(product.stock) <= 0 ? 'Sold out' : `${product.stock} left in stock` })), el('a', { href: queryLink('product-form', product.id), text: 'Restock →', 'aria-label': 'Update stock for ' + product.name }))))
      : el('p', { class: 'seller-soft-copy', text: 'All active pieces are well-stocked (more than 5 units each).' }),
    moreNote(stockAlerts.length, 3, queryLink('products'), 'stock alerts'),
    el('a', { class: 'button button-outline full-width', href: queryLink('products'), text: 'Manage your collection' })
  );

  const needsReply = issues.filter(issueNeedsReply);
  const issueCard = card(
    'Customers waiting for a reply',
    needsReply.length
      ? el('ul', { class: 'seller-issue-preview-list' }, ...needsReply.slice(0, 3).map((issue) => el('li', {}, el('a', { href: queryLink('issues', issue.id) }, el('strong', { text: issue.type || 'Product issue' }), el('span', { text: issue.orderId })), el('p', { text: issue.description }))))
      : el('p', { class: 'seller-soft-copy', text: 'You have no open issues awaiting your reply.' }),
    moreNote(needsReply.length, 3, queryLink('issues') + '&status=Open', 'open inquiries'),
    el('a', { href: queryLink('issues'), class: 'text-button', text: 'View product issues →' })
  );
  content.append(el('div', { class: 'seller-dashboard-grid' }, stock, issueCard));
}

function productList() {
  const state = getDemoState();
  const allProducts = owned(state);
  const search = input('search', '', { type: 'search', placeholder: 'Search your collection…', 'aria-label': 'Search your products' });
  const category = select('category', ['All categories', ...new Set(allProducts.map((product) => product.category))], 'All categories');
  category.setAttribute('aria-label', 'Filter product category');
  const status = select('status', ['All statuses', 'Active', 'Hidden by you', 'Hidden by Admin', 'Removed by Admin', 'Out of stock'], 'All statuses');
  status.setAttribute('aria-label', 'Filter product status');
  const target = el('div', { id: 'seller-products-table' });
  const count = el('p', { class: 'seller-result-count', role: 'status', 'aria-live': 'polite' });
  content.append(el('div', { class: 'seller-page-actions' }, el('p', { class: 'seller-soft-copy', text: 'A thoughtful collection, one piece at a time.' }), el('a', { class: 'button button-primary', href: queryLink('product-form'), text: '+ Add a piece' })), el('section', { class: 'ui-card seller-panel' }, el('div', { class: 'seller-table-toolbar' }, search, category, status), count, target));
  function render() {
    const query = search.value.toLocaleLowerCase().trim();
    const rows = owned(getDemoState()).filter((product) => (!query || [product.name, product.material, product.category].join(' ').toLocaleLowerCase().includes(query)) && (category.value === 'All categories' || category.value === product.category) && (status.value === 'All statuses' || (status.value === 'Active' && availableProduct(product)) || status.value === productVisibility(product) || (status.value === 'Out of stock' && !product.removed && Number(product.stock) === 0)));
    count.textContent = `${rows.length} ${rows.length === 1 ? 'piece' : 'pieces'} in your collection`;
    target.replaceChildren(rows.length ? table(['Piece', 'Category', 'Price', 'Stock', 'Visibility', 'Actions'], rows.map((product) => {
      const remove = el('button', { type: 'button', class: 'button button-outline button-action-icon seller-delete', 'aria-label': `Delete ${product.name}`, title: 'Delete piece' }, iconSvg('trash'), el('span', { text: 'Delete' }));
      remove.disabled = Boolean(product.removed);
      remove.addEventListener('click', async () => {
        if (product.removed) return;
        const referenced = (state) => state.orders.some((order) => order.items.some((item) => String(item.productId) === String(product.id)));
        const historyMessage = 'This product is part of an order and must stay in your history. Edit it and turn off “Visible in my shop” to unpublish it.';
        if (referenced(getDemoState())) { showToast(historyMessage); return; }
        if (!await confirmAction(`Delete ${product.name} from your collection? This removes the listing from your shop.`, { title: 'Delete piece', danger: true })) return;
        const next = getDemoState();
        const current = owned(next).find((item) => item.id === product.id);
        if (!current || current.removed) { showToast('This listing is no longer available for deletion.'); return; }
        if (referenced(next)) { showToast(historyMessage); return; }
        next.products = next.products.filter((item) => !(item.id === product.id && item.sellerId === CURRENT_SELLER_ID));
        if (await save(next, 'Product deleted', product.name)) { showToast('Piece removed from your collection.'); render(); }
      });
      return el('tr', {}, el('td', {}, el('div', { class: 'seller-product-cell' }, productPhoto(product), el('div', {}, el('strong', { text: product.name }), el('small', { text: `${product.material} · ${product.color || 'Natural'}` })))), el('td', { text: product.category }), el('td', {}, el('strong', { text: money(product.salePrice || product.price) }), product.salePrice ? el('small', { class: 'seller-old-price', text: money(product.price) }) : null), el('td', {}, el('span', { class: product.stock <= 5 ? 'seller-low-stock' : '', text: `${product.stock} pieces` })), el('td', {}, badge(productVisibility(product))), el('td', {}, el('div', { class: 'seller-table-actions' }, el('a', { href: queryLink('product-form', product.id), class: 'button button-outline button-action-icon', title: product.removed ? 'View moderation notice' : 'Edit piece', 'aria-label': `${product.removed ? 'View notice for' : 'Edit'} ${product.name}` }, iconSvg(product.removed ? 'eye' : 'edit'), el('span', { text: product.removed ? 'Notice' : 'Edit' })), remove)));
    }), 'Your products') : empty('No pieces here, just yet.', 'Try another search or add something new to your collection.', el('a', { href: queryLink('product-form'), class: 'button button-outline', text: 'Add your first piece' })));
  }
  search.addEventListener('input', render); category.addEventListener('change', render); status.addEventListener('change', render); render();
}

async function readImage(file) {
  if (!file) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !/\.(?:jpe?g|png|webp)$/i.test(file.name)) throw new Error('Choose a JPG, PNG, or WebP image.');
  if (file.size > 2097152) throw new Error('Choose an image smaller than or equal to 2 MB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result)));
    reader.addEventListener('error', () => reject(new Error('This image could not be read. Try another file.')));
    reader.readAsDataURL(file);
  });
}

function imageField(label, name, current, hint, originalProduct) {
  const upload = input(name, '', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const preview = el('div', { class: `seller-upload-preview ${name === 'coverPhoto' ? 'is-cover' : ''}` });
  const resetPreview = () => {
    preview.replaceChildren();
    if (originalProduct) preview.append(productPhoto(originalProduct));
  
  
  };
  resetPreview();
  const clearBtn = el('button', {
    type: 'button',
    class: 'button button-outline seller-clear-photo-btn',
    style: 'display:none;margin-top:8px;font-size:11px;padding:6px 12px;gap:6px;',
    'aria-label': 'Cancel chosen photo',
  }, iconSvg('trash'), el('span', { text: 'Cancel / Remove chosen file' }));


  upload.addEventListener('change', async () => {
    if (!upload.files[0]) return;
    try { const src = await readImage(upload.files[0]); preview.replaceChildren(el('img', { src, alt: `${label} preview` })); clearBtn.style.display = 'inline-flex'; }
    catch (error) { setFieldError(upload, error.message); }
  });
  clearBtn.addEventListener('click', () => {
    upload.value = '';
    clearFieldErrors(upload.form || document);
    resetPreview();
    clearBtn.style.display = 'none';
    upload.dispatchEvent(new Event('change', { bubbles: true }));
  });
  return el('div', { class: 'seller-upload-field' }, field(label, upload, hint || 'JPG, PNG, or WebP. Maximum 2 MB.'), preview, clearBtn);
}

function productForm() {
  const state = getDemoState();
  const idText = parameters.get('id');
  const original = idText ? owned(state).find((product) => product.id === Number(idText)) : null;
  if (idText && !original) { content.append(card('This piece isn’t in your collection.', el('p', { text: 'Choose a piece from your own shop to edit.' }), el('a', { class: 'button button-outline', href: queryLink('products'), text: 'Back to your collection' }))); return; }
  if (original?.removed) { content.append(card('This listing was removed by the administrator.', el('p', { class: 'seller-soft-copy', text: original.moderationNote || 'You cannot edit or republish a removed listing. Its order history remains available.' }), el('a', { class: 'button button-outline', href: queryLink('products'), text: 'Back to your collection' }))); return; }
  if (original?.hidden) content.append(el('aside', { class: 'seller-info-banner', text: 'This listing is hidden by the administrator. ' + (original.moderationNote || 'You may update its details, but only the administrator can restore its marketplace visibility.') }));
  const product = original || { name: '', category: 'Casual', material: 'Abaca', color: 'Natural', price: '', salePrice: '', stock: 0, description: '', active: true };
  const form = el('form', { id: 'seller-product-form', class: 'seller-edit-form', novalidate: true });
  const active = input('active', '', { type: 'checkbox', ...(product.active !== false ? { checked: true } : {}) });
  const categoryValues = [...new Set([...(state.categories || []).map((item) => item.name), 'Casual', 'Premium', 'Deluxe', ...state.products.map((item) => item.category)])];
  form.append(el('div', { class: 'seller-form-layout' }, card('The essentials', el('div', { class: 'ui-form-grid' }, el('div', { class: 'seller-span-full' }, field('Piece name', input('name', product.name, { maxlength: 100, placeholder: 'Give your piece a name' }))), field('Category', select('category', categoryValues, product.category)), field('Material', input('material', product.material, { placeholder: 'e.g. Abaca', maxlength: 60 })), field('Color', input('color', product.color, { placeholder: 'e.g. Natural', maxlength: 40 })), field('Regular price (₱)', input('price', product.price, { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal' })), field('Sale price (₱)', input('salePrice', product.salePrice ?? '', { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal', placeholder: 'Optional' }), 'Leave blank to use the regular price.'), field('Stock available', input('stock', product.stock, { type: 'number', min: 0, step: 1, inputmode: 'numeric' })), el('div', { class: 'seller-span-full' }, field('About this piece', textarea('description', product.description, 5), 'Share the details, materials, and little things that make it special.')), el('label', { class: 'seller-checkbox seller-span-full' }, active, el('span', {}, el('strong', { text: 'Visible in my shop' }), el('small', { text: 'You control your shop visibility. Administrator moderation still applies.' }))))), el('aside', { class: 'ui-card seller-panel' }, el('h2', { text: 'A photo worth a closer look' }), imageField('Main product image', 'image', product.image, 'JPG, PNG, or WebP. Maximum 2 MB. Your first photo is the main image.', original), el('p', { class: 'seller-soft-copy', text: 'Use a clear photo of the actual piece, with a little room around the edges.' }))));
  const submit = el('button', { class: 'button button-primary', type: 'submit', text: original ? 'Save changes' : 'Add to my collection' });
  form.append(el('p', { class: 'seller-form-feedback', role: 'status' }), el('div', { class: 'seller-form-actions' }, el('a', { class: 'button button-outline', href: queryLink('products'), text: 'Cancel' }), submit));
  const priceCtrl = form.elements.namedItem('price');
  const saleCtrl = form.elements.namedItem('salePrice');
  const payoutHint = el('small', { 'data-bo-live-hint': 'payout', hidden: true, style: 'display:block;font-size:10.5px;font-weight:600;margin-top:5px;' });
  saleCtrl?.parentElement?.append(payoutHint);
  const syncPayoutHint = (isBlur = false) => {
    const p = Number(priceCtrl?.value || 0);
    const sTxt = String(saleCtrl?.value || '').trim();
    const s = sTxt ? Number(sTxt) : null;
    if (s !== null && p > 0 && (s <= 0 || s >= p)) {
      payoutHint.hidden = false;
      payoutHint.textContent = `⚠ Sale price must be lower than regular price (${money(p)}).`;
      payoutHint.style.color = 'var(--error, #b43c2f)';
      return;
    }
    const activePrice = s !== null && s > 0 ? s : p;
    if (activePrice > 0 && !isBlur) {
      payoutHint.hidden = false;
      payoutHint.textContent = `✓ 90% Seller Net Payout: ${money(activePrice * 0.9)} · 10% Platform Fee: ${money(activePrice * 0.1)}`;
      payoutHint.style.color = 'var(--green, #2e6b3e)';
    } else {
      payoutHint.hidden = true;
    }
  };
  priceCtrl?.addEventListener('input', () => syncPayoutHint(false));
  saleCtrl?.addEventListener('input', () => syncPayoutHint(false));
  priceCtrl?.addEventListener('blur', () => syncPayoutHint(true));
  saleCtrl?.addEventListener('blur', () => syncPayoutHint(true));
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); if (savePending || submit.disabled) return;
    clearFieldErrors(form); feedback(form, '');
    const errors = errorsFor(form);
    const price = Number(textValue(form, 'price')); const saleText = textValue(form, 'salePrice'); const salePrice = saleText ? Number(saleText) : null; const stock = Number(textValue(form, 'stock'));
    if (textValue(form, 'name').length < 2) errors.add('name', 'Enter a name with at least 2 characters.');
    if (!textValue(form, 'material')) errors.add('material', 'Tell customers what this piece is made from.');
    if (!textValue(form, 'color')) errors.add('color', 'Enter the color of this piece.');
    if (!Number.isFinite(price) || price <= 0) errors.add('price', 'Enter a price greater than ₱0.');
    if (saleText && (!Number.isFinite(salePrice) || salePrice <= 0 || salePrice >= price)) errors.add('salePrice', 'Use a sale price greater than ₱0 and lower than the regular price.');
    if (textValue(form, 'stock') === '' || !Number.isInteger(stock) || stock < 0) errors.add('stock', 'Enter stock as a whole number, 0 or more.');
    if (textValue(form, 'description').length < 10) errors.add('description', 'Add a description with at least 10 characters.');
    if (!original && !form.elements.image.files[0]) errors.add('image', 'Add a photo so customers can see your piece.');
    if (errors.finish()) return;
    submit.disabled = true;
    let uploaded = null;
    try { uploaded = await readImage(form.elements.image.files[0]); }
    catch (error) { submit.disabled = false; setFieldError(form.elements.image, error.message); form.elements.image.focus(); feedback(form, 'Please check your product image.'); return; }
    const next = getDemoState(); const latest = original && owned(next).find((item) => item.id === original.id);
    if (original && (!latest || latest.removed)) { submit.disabled = false; feedback(form, 'This listing is no longer available in your shop. Return to your collection.'); return; }
    const creator = creatorFor(next);
    const result = { ...(latest || {}), id: latest?.id || Math.max(0, ...next.products.map((item) => Number(item.id) || 0)) + 1, sellerId: CURRENT_SELLER_ID, creatorId: creator?.id || 1, creator: creator?.name || 'Lina Mendoza', maker: creator?.name || 'Lina Mendoza', location: creator?.location || '', name: textValue(form, 'name'), category: textValue(form, 'category'), material: textValue(form, 'material'), color: textValue(form, 'color'), price, salePrice, stock, description: textValue(form, 'description'), active: active.checked, image: uploaded || latest?.image || '', imagePosition: uploaded ? '' : latest?.imagePosition || '', details: latest?.details || ['Handcrafted in a small batch', 'See the maker profile for the story behind this piece'], story: latest?.story || creator?.story || '', badge: latest?.badge || 'New from the maker' };
    if (uploaded) result.images = [uploaded];
    if (latest) next.products = next.products.map((item) => item.id === latest.id && item.sellerId === CURRENT_SELLER_ID ? result : item); else next.products.push(result);
    if (await save(next, latest ? 'Product updated' : 'Product created', result.name)) location.assign(`${queryLink('products')}&notice=saved`);
    else { submit.disabled = false; feedback(form, getSaveError() || 'Your changes could not be saved. Please try again.'); }
  });
  content.append(form);
}

function shopEditor() {
  const creator = creatorFor(getDemoState());
  if (!creator) { content.append(empty('Your shop profile is unavailable.', 'Try returning to the workspace dashboard.')); return; }
  if (creator.hidden) content.append(el('aside', { class: 'seller-info-banner', text: 'Your public shop is currently hidden by the administrator. You can update this profile; its moderation status stays in place.' }));
  const form = el('form', { id: 'seller-shop-form', class: 'seller-edit-form', novalidate: true });
  const tagline = input('tagline', creator.tagline || '', { maxlength: 120, placeholder: 'A short introduction to your craft' });
  const count = el('small', { class: 'seller-character-count', text: `${tagline.value.length}/120 characters` });
  tagline.addEventListener('input', () => { count.textContent = `${tagline.value.length}/120 characters`; });
  form.append(el('div', { class: 'seller-page-actions' }, el('p', { class: 'seller-soft-copy', text: 'Let your story be part of what people carry.' }), el('a', { class: 'button button-outline', href: `maker.php?id=${creator.id}`, target: '_blank', rel: 'noopener', text: 'Preview public shop ↗' })), el('div', { class: 'seller-form-layout' }, card('Introduce your shop', el('div', { class: 'ui-form-grid' }, field('Shop name', input('shopName', creator.shopName, { maxlength: 80 })), field('Location', input('location', creator.location, { maxlength: 100, placeholder: 'City or province, region' })), el('div', { class: 'seller-span-full' }, field('A few words about your shop', tagline), count), el('div', { class: 'seller-span-full' }, field('Your story', textarea('story', creator.story, 6), 'What brought you to your craft? What do you hope people feel?')), el('div', { class: 'seller-span-full' }, field('Your process', textarea('process', creator.process, 5), 'Tell people a little about your materials and how a piece comes together.')))), el('aside', { class: 'ui-card seller-panel' }, el('h2', { text: 'Put a face to your craft' }), imageField('Profile photo', 'profilePhoto', creator.profilePhoto), imageField('Shop cover photo', 'coverPhoto', creator.coverPhoto, 'A landscape image works beautifully. JPG, PNG, or WebP, up to 2 MB.'))));
  const submit = el('button', { type: 'submit', class: 'button button-primary', text: 'Save shop profile' });
  form.append(el('p', { class: 'seller-form-feedback', role: 'status' }), el('div', { class: 'seller-form-actions' }, el('a', { href: `maker.php?id=${creator.id}`, class: 'text-button', text: 'View public shop ↗' }), submit));
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); if (savePending || submit.disabled) return;
    clearFieldErrors(form); feedback(form, ''); const errors = errorsFor(form);
    if (textValue(form, 'shopName').length < 2) errors.add('shopName', 'Enter a shop name with at least 2 characters.');
    if (textValue(form, 'location').length < 2) errors.add('location', 'Enter your shop location.');
    if (textValue(form, 'tagline').length > 120) errors.add('tagline', 'Keep your introduction to 120 characters or fewer.');
    if (textValue(form, 'story').length < 20) errors.add('story', 'Share a little more of your story (at least 20 characters).');
    if (textValue(form, 'process').length < 10) errors.add('process', 'Describe your process in at least 10 characters.');
    if (errors.finish()) return;
    submit.disabled = true;
    const images = {};
    for (const name of ['profilePhoto', 'coverPhoto']) {
      try { const value = await readImage(form.elements.namedItem(name).files[0]); if (value) images[name] = value; }
      catch (error) { submit.disabled = false; setFieldError(form.elements.namedItem(name), error.message); form.elements.namedItem(name).focus(); feedback(form, 'Please check the highlighted image.'); return; }
    }
    submit.disabled = true;
    const next = getDemoState(); const current = creatorFor(next);
    if (!current) { submit.disabled = false; feedback(form, 'Your shop profile is unavailable.'); return; }
    Object.assign(current, { shopName: textValue(form, 'shopName'), tagline: textValue(form, 'tagline'), location: textValue(form, 'location'), story: textValue(form, 'story'), process: textValue(form, 'process'), ...images });
    if (await save(next, 'Shop profile updated', current.shopName)) { feedback(form, 'Your shop profile is saved. Your public maker page now shows these changes.', true); showToast('Your shop story is up to date.'); }
    else feedback(form, getSaveError() || 'Your profile could not be saved. Please try again.');
    submit.disabled = false;
  });
  content.append(form);
}

function orderTable(orders) {
  return table(['Order ID', 'Customer', 'Your pieces', 'Original item value', 'Item status', 'Action'], orders.map((order) => {
    const items = ownItems(order);
    const statuses = [...new Set(items.map(itemStatus))];
    return el('tr', {}, el('td', {}, el('a', { class: 'seller-order-link', href: queryLink('orders', order.id), text: order.id }), el('small', { text: dateText(order.createdAt || order.date) })), el('td', { text: order.customer?.name || 'Customer' }), el('td', {}, el('ul', { class: 'seller-order-items' }, ...items.map((item) => el('li', { text: item.name + ' × ' + item.quantity })))), el('td', {}, el('strong', { text: money(ownOriginalValue(order)) }), hasOwnCancelledItem(order) ? el('small', { text: 'Remaining: ' + money(ownRemainingValue(order)) }) : null), el('td', {}, el('div', { class: 'seller-status-stack' }, ...statuses.map(badge))), el('td', {}, el('a', { href: queryLink('orders', order.id), class: 'button button-outline button-action-icon', title: 'Manage items for ' + order.id, 'aria-label': 'Manage items for ' + order.id }, iconSvg('arrow-right'), el('span', { text: 'Manage' }))));
  }), 'Orders containing your shop’s products');
}

function reportIssueForm(order) {
  const items = ownItems(order);
  const requestedItem = parameters.get('item');
  const itemSelect = el('select', { name: 'itemId' }, ...items.map((item, index) => el('option', { value: item.id, selected: requestedItem ? String(item.id) === requestedItem : index === 0, text: item.name + ' · ' + itemStatus(item) })));
  const type = select('type', ISSUE_TYPES, ISSUE_TYPES[0]);
  const description = textarea('description', '', 4);
  description.maxLength = 500;
  description.placeholder = 'Describe the problem and the help you need…';
  const notice = el('div', { class: 'seller-report-notice', role: 'status' });
  const submit = el('button', { class: 'button button-outline', type: 'submit', text: 'Report issue' });
  const form = el('form', { class: 'seller-edit-form seller-report-form', novalidate: true }, el('div', { class: 'ui-form-grid' }, field('Your order item', itemSelect), field('Issue type', type)), field('What happened?', description, 'Describe the issue in 20–500 characters. The administrator will review your report.'), notice, el('p', { class: 'seller-form-feedback', role: 'status' }), submit);
  function updateNotice() {
    const issue = ownIssues(getDemoState()).find((entry) => !entry.deletedAt && String(entry.orderId) === String(order.id) && String(entry.itemId) === itemSelect.value && entry.status !== 'Resolved');
    notice.replaceChildren();
    submit.disabled = Boolean(issue);
    if (issue) notice.append(el('p', { text: 'This item already has an open issue. Follow its conversation before creating another report.' }), el('a', { href: queryLink('issues', issue.id), text: 'View open issue →' }));
  }
  itemSelect.addEventListener('change', updateNotice);
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form); feedback(form, '');
    const message = description.value.trim();
    if (message.length < 20 || message.length > 500) { setFieldError(description, 'Describe the issue in 20–500 characters.'); description.focus(); return; }
    const next = getDemoState();
    const result = createOrderIssue(next, { orderId: order.id, itemId: itemSelect.value, sellerId: CURRENT_SELLER_ID, type: type.value, description: message });
    if (!result.ok) { feedback(form, result.error || 'This issue could not be reported.'); updateNotice(); return; }
    if (await save(next, 'ORDER_ISSUE_REPORTED', result.issue.id + ' / ' + order.id)) location.assign(queryLink('issues', result.issue.id));
    else feedback(form, getSaveError() || 'Your issue could not be recorded. Please try again.');
  });
  updateNotice();
  return card('Report an order item', el('p', { class: 'seller-soft-copy', text: 'You can report an issue about any of your own order items. Only one open issue is allowed for each item.' }), form);
}

function orderDetail(order) {
  const items = ownItems(order);
  const nextStatuses = { Pending: 'Packed', Packed: 'Shipped', Shipped: 'Delivered' };
  const labels = { Packed: 'Mark packed', Shipped: 'Mark shipped', Delivered: 'Mark delivered' };
  content.append(el('a', { href: queryLink('orders'), class: 'seller-back-link', text: '← All shop orders' }));
  content.append(el('div', { class: 'seller-page-actions' }, el('div', {}, el('h2', { class: 'seller-detail-title', text: order.id }), el('p', { class: 'seller-soft-copy', text: 'Placed ' + dateText(order.createdAt || order.date) })), el('div', { class: 'seller-order-subtotal' }, el('span', { text: 'Original item value' }), el('strong', { text: money(ownOriginalValue(order)) }), hasOwnCancelledItem(order) ? el('small', { class: 'seller-remaining-value', text: 'Remaining item value: ' + money(ownRemainingValue(order)) }) : null)));
  content.append(el('p', { class: 'seller-info-banner', text: 'Update each of your items as you fulfill it: Pending → Packed → Shipped → Delivered. Cancelled and Delivered items are final. The administrator handles reported issues.' }));
  if (hasOwnCancelledItem(order)) content.append(el('p', { class: 'seller-soft-copy seller-cancelled-value-note', text: 'Original item value includes cancelled lines. Remaining item value excludes them.' }));
  const rows = items.map((item) => {
    const status = itemStatus(item);
    const nextStatus = nextStatuses[status];
    const icons = { Packed: 'package', Shipped: 'truck', Delivered: 'check' };
    const action = nextStatus ? el('button', { type: 'button', class: 'button button-outline button-action-icon seller-fulfill-button', 'aria-label': labels[nextStatus] + ': ' + item.name }, iconSvg(icons[nextStatus] || 'check'), el('span', { text: labels[nextStatus] })) : el('span', { class: 'seller-soft-copy', text: status === 'Cancelled' ? 'Cancelled' : 'Complete' });
    if (nextStatus) action.addEventListener('click', async () => {
      const next = getDemoState();
      const result = advanceSellerItem(next, { orderId: order.id, itemId: item.id, sellerId: CURRENT_SELLER_ID, nextStatus });
      if (!result.ok) { showToast(result.error || 'This item could not be updated.'); return; }
      if (await save(next, 'ORDER_ITEM_' + nextStatus.toUpperCase(), order.id + ' / ' + item.name + ': ' + status + ' → ' + nextStatus)) { showToast(item.name + ' marked ' + nextStatus.toLowerCase() + '.'); content.replaceChildren(); ordersView(); }
    });
    return el('tr', {}, el('td', {}, el('strong', { text: item.name })), el('td', { text: String(item.quantity) }), el('td', { text: money(item.unitPrice) }), el('td', { text: money(item.quantity * item.unitPrice) }), el('td', {}, badge(status)), el('td', {}, action));
  });
  const customer = order.customer || {};
  content.append(card('Your order items', table(['Piece', 'Quantity', 'Unit price', 'Original line value', 'Status', 'Next step'], rows, 'Your items in ' + order.id)));
  content.append(el('div', { class: 'seller-order-context' }, card('Delivery details', el('dl', { class: 'seller-details-list' }, el('dt', { text: 'Customer' }), el('dd', { text: customer.name || 'Not provided' }), el('dt', { text: 'Contact' }), el('dd', { text: customer.phone || 'Not provided' }), el('dt', { text: 'Delivery address' }), el('dd', { text: [customer.address, customer.city, customer.province, customer.postalCode].filter(Boolean).join(', ') || 'Not provided' }))), card('Need to review a reported problem?', el('p', { class: 'seller-soft-copy', text: 'Answer questions about your products in Product issues. Administrator decisions and notes appear there.' }), el('a', { href: queryLink('issues') + '&order=' + encodeURIComponent(order.id), class: 'text-button', text: 'View issues for this order →' }))));
  content.append(el('div', { class: 'seller-report-section' }, reportIssueForm(order)));
}

function ordersView() {
  const state = getDemoState();
  const requestedId = parameters.get('id');
  if (requestedId) {
    const order = sellerOrders(state).find((entry) => String(entry.id) === requestedId);
    if (!order) { content.append(empty('This order is unavailable.', 'Only orders containing your products appear in your workspace.', el('a', { href: queryLink('orders'), class: 'button button-outline', text: 'Back to shop orders' }))); return; }
    orderDetail(order); return;
  }
  const selectedStatus = ITEM_STATUSES.includes(parameters.get('status')) ? parameters.get('status') : 'All statuses';
  const status = select('status', ['All statuses', ...ITEM_STATUSES], selectedStatus);
  status.setAttribute('aria-label', 'Filter your items by fulfillment status');
  const search = input('search', '', { type: 'search', placeholder: 'Search order, customer, or your piece…', 'aria-label': 'Search shop orders' });
  const results = el('div'); const count = el('p', { class: 'seller-result-count', role: 'status', 'aria-live': 'polite' });
  const report = buildReport(state, { sellerId: CURRENT_SELLER_ID });
  const exportOrdersMenu = createExportDropdown((fmt) => exportSellerReport(report, creatorFor(getDemoState()), fmt, 'orders-ledger'), 'Export');
  content.append(el('p', { class: 'seller-info-banner', text: `Gross shop sales: ${money(report.totals.orderValue)} · Net shop earnings (90%): ${money(report.financials.sellerNetOrderValue)} · Delivered payout: ${money(report.financials.sellerNetDelivered)} · Units ordered: ${report.totals.units}.` }), el('section', { class: 'ui-card seller-panel' }, el('div', { class: 'seller-table-toolbar' }, search, status, el('div', { class: 'sales-report-tools' }, exportOrdersMenu)), count, results));
  function render() {
    const query = search.value.toLocaleLowerCase().trim();
    const orders = sellerOrders(getDemoState()).filter((order) => (status.value === 'All statuses' || ownItems(order).some((item) => itemStatus(item) === status.value)) && (!query || [order.id, order.customer?.name || '', ...ownItems(order).map((item) => item.name)].join(' ').toLocaleLowerCase().includes(query)));
    const matchingItems = orders.flatMap(ownItems).filter((item) => status.value === 'All statuses' || itemStatus(item) === status.value);
    count.textContent = orders.length + ' shop ' + (orders.length === 1 ? 'order' : 'orders') + ' · ' + matchingItems.length + ' matching ' + (matchingItems.length === 1 ? 'item' : 'items');
    results.replaceChildren(orders.length ? orderTable(orders) : empty('No orders in this view.', 'Try another item status or search.'));
  }
  search.addEventListener('input', render); status.addEventListener('change', render); render();
}

function issuesView() {
  const requested = parameters.get('status');
  const archivedDetail = ownIssues(getDemoState()).some((issue) => String(issue.id) === parameters.get('id') && issue.deletedAt);
  const selected = ['Open', 'Resolved', 'Archived'].includes(requested) ? requested : archivedDetail ? 'Archived' : 'All statuses';
  const status = select('status', ['All statuses', 'Open', 'Resolved', 'Archived'], selected);
  status.setAttribute('aria-label', 'Filter product issue status');
  const search = input('search', '', { type: 'search', placeholder: 'Search issue, order, or description…', 'aria-label': 'Search your product issues' });
  const target = el('div', { class: 'seller-issues-list' });
  const count = el('p', { class: 'seller-result-count', role: 'status', 'aria-live': 'polite' });
  content.append(el('p', { class: 'seller-info-banner', text: 'Reply to issues involving your own products. Report an issue from your order details. The administrator reviews reports; deleted conversations remain read-only in Archived history.' }), el('section', { class: 'ui-card seller-panel' }, el('div', { class: 'seller-table-toolbar' }, search, status), count, target));
  function render() {
    const state = getDemoState();
    const query = search.value.toLocaleLowerCase().trim();
    const issues = ownIssues(state).filter((issue) => (status.value === 'Archived' ? Boolean(issue.deletedAt) : !issue.deletedAt && (status.value === 'All statuses' || issue.status === status.value)) && (!parameters.get('id') || String(issue.id) === parameters.get('id')) && (!parameters.get('order') || String(issue.orderId) === parameters.get('order')) && (!query || [issue.id, issue.orderId, issue.type, issue.description].join(' ').toLocaleLowerCase().includes(query))).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    count.textContent = issues.length + ' product ' + (issues.length === 1 ? 'issue' : 'issues');
    target.replaceChildren();
    if (!issues.length) { target.append(empty('No issues in this view.', 'Reported issues about your products and customer conversations will appear here.')); return; }
    for (const issue of issues) {
      const order = sellerOrders(state).find((entry) => entry.id === issue.orderId);
      const item = order && ownItems(order).find((entry) => entry.id === issue.itemId);
      const entry = el('article', { class: 'seller-issue-card' }, el('div', { class: 'seller-issue-heading' }, el('div', {}, el('p', { class: 'eyebrow', text: issue.id }), el('h3', { text: issue.type || 'Product issue' }), el('p', { class: 'seller-soft-copy', text: issue.orderId + (item ? ' · ' + item.name : '') + ' · ' + dateText(issue.createdAt) })), badge(issue.deletedAt ? 'Archived' : issue.status)), el('p', { class: 'seller-issue-reporter', text: 'Reported by ' + (issue.reporterRole === 'Seller' ? 'seller' : 'customer') }), el('p', { class: 'seller-issue-description', text: issue.description }));
      if (issue.deletedAt) entry.append(el('div', { class: 'seller-resolution-note' }, el('strong', { text: 'Archived by the administrator' }), el('p', { text: issue.deletionReason || 'This conversation was removed from active issues.' }), el('small', { text: 'Archived ' + dateText(issue.deletedAt) + ' · Original status: ' + issue.status + '. This history is read-only.' })));
      if (issue.editHistory?.length) entry.append(el('details', { 'data-issue-history': issue.id }, el('summary', { text: `Edit history (${issue.editHistory.length})` }), ...issue.editHistory.map((version) => el('article', { class: 'seller-resolution-note' }, el('strong', { text: version.type }), el('p', { text: version.description }), el('time', { text: dateText(version.editedAt) })))));
      const replies = issue.responses || [];
      if (replies.length) entry.append(el('ol', { class: 'seller-issue-thread' }, ...replies.map((reply) => el('li', {}, el('div', {}, el('strong', { text: reply.authorName || reply.author || 'Participant' }), el('time', { text: dateText(reply.createdAt) })), el('p', { text: reply.message || reply.text || '' })))));
      if (issue.status === 'Resolved') {
        entry.append(el('div', { class: 'seller-resolution-note' }, el('strong', { text: 'Administrator resolution' }), el('p', { text: issue.resolutionNote || 'This issue has been resolved.' }), issue.resolutionAction ? el('small', { text: ({ 'cancel-item': 'Affected item cancelled', 'mark-delivered': 'Affected item marked delivered', 'no-change': 'Resolved without an item status change' })[issue.resolutionAction] || issue.resolutionAction.replaceAll('-', ' ') }) : null));
      } else if (!issue.deletedAt) {
        const reply = textarea('message', '', 3);
        reply.maxLength = 500;
        reply.placeholder = 'Explain what happened or how you can help…';
        const form = el('form', { class: 'seller-issue-reply seller-edit-form', novalidate: true }, field('Your reply', reply, 'Keep your reply helpful and specific. Up to 500 characters.'), el('p', { class: 'seller-form-feedback', role: 'status' }), el('button', { type: 'submit', class: 'button button-outline', text: 'Send reply' }));
        form.addEventListener('submit', async (event) => {
          event.preventDefault(); clearFieldErrors(form); feedback(form, '');
          const message = reply.value.trim();
          if (!message || message.length > 500) { setFieldError(reply, 'Write a reply in 1–500 characters.'); reply.focus(); return; }
          const next = getDemoState();
          const result = respondToIssue(next, { issueId: issue.id, sellerId: CURRENT_SELLER_ID, message, authorName: sellerName(next) });
          if (!result.ok) { feedback(form, result.error || 'Your reply could not be sent.'); return; }
          if (await save(next, 'ISSUE_REPLIED', issue.id + ' / ' + issue.orderId)) { showToast('Your reply was added to the issue.'); render(); }
          else feedback(form, getSaveError() || 'Your reply could not be saved. Please try again.');
        });
        entry.append(form);
      }
      if (order) entry.append(el('a', { href: queryLink('orders', order.id), class: 'seller-detail-link', text: 'View your order items →' }));
      target.append(entry);
    }
  }
  search.addEventListener('input', render); status.addEventListener('change', render); render();
}

if (content) {
  content.replaceChildren();
  if (view === 'dashboard') dashboard();
  else if (view === 'products') productList();
  else if (view === 'product-form') productForm();
  else if (view === 'shop') shopEditor();
  else if (view === 'issues') issuesView();
  else ordersView();
  if (parameters.get('notice') === 'saved') showToast('Your collection is up to date.');
}
