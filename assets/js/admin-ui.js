/**
 * ============================================================================
 * BAG'OLIYA — ADMINISTRATOR WORKSPACE & GOVERNANCE UI (assets/js/admin-ui.js)
 * ============================================================================
 * Pinamamahalaan ang buong platform governance at administrative workflows:
 * 1. PRODUCT MODERATION: Pag-moderate ng mga produkto gamit ang live indicator pills (Visible, Low stock, Hidden).
 * 2. SELLER KYC VETTING: Pagsusuri ng proof of craft at approval ng artisan applications.
 * 3. ORDER & DISPUTE RESOLUTION: Global fulfillment oversight at issue resolution.
 * 4. AUDIT & REPORTING: Activity logging at one-click financial export (CSV, Excel, at Printable reports).
 * ============================================================================
 */
import { getDemoState, saveDemoState, getSaveError, logActivity, approveSellerApplication, CURRENT_ADMIN_ID } from './demo-store.js';
import { bundledImageUrl, isCatalogSprite } from './image-assets.js';
import { el, money, showToast, setFieldError, clearFieldErrors, confirmAction, iconSvg, downloadCsv, downloadExcelReport, printCorporateReport, createExportDropdown } from './ui-utils.js';
import { mountWorkspaceShell } from './workspace-shell.js';
import { ITEM_STATUSES, resolveOrderIssue, archiveIssue } from './order-model.js';
import { buildReport, reportDate } from './reporting.js';
import { renderRecovery } from './admin-recovery.js';
import { renderReviewModeration } from './admin-reviews.js';

const views = {
  dashboard: ['Dashboard', 'Marketplace oversight, seller reviews, and order insights.'],
  sellers: ['Seller applications', 'Meet the makers ready to join the BAG’Oliya community.'],
  orders: ['Orders', 'Monitor item fulfillment across shops. Sellers handle their own order items.'],
  issues: ['Order issues', 'Review customer and seller reports, then record a resolution.'],
  products: ['Product moderation', 'Feature pieces and moderate visibility. Sellers manage product details and stock.'],
  categories: ['Categories', 'Keep your collection easy to explore.'],
  creators: ['Shop moderation', 'Review public shops and manage their visibility. Sellers own their shop profiles.'],
  users: ['Community', 'Manage the people in your community.'],
  logs: ['Activity log', 'A read-only record of marketplace activity.'],
  recovery: ['Password recovery', 'Verify account ownership and issue secure, short-lived reset links.'],
  reviews: ['Review moderation', 'Manage review visibility while retaining feedback and moderation history.'],
};
const filters = {};
const filterKeys = ['status', 'stock', 'visibility', 'search', 'from', 'to', 'date', 'category', 'role', 'user', 'action'];
let state = getDemoState();
let view = viewFromUrl();
let savePending = false;
restoreFilters();

function viewFromUrl() { const value = new URLSearchParams(location.search).get('view'); return Object.hasOwn(views, value) ? value : 'dashboard'; }
function validFilterDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function restoreFilters() {
  const parameters = new URLSearchParams(location.search);
  filters[view] = {};
  for (const key of filterKeys) {
    const value = parameters.get(key);
    if (value && (!['from', 'to', 'date'].includes(key) || validFilterDate(value))) filters[view][key] = value;
  }
}
function syncFilterUrl() {
  const url = new URL(location.href);
  url.searchParams.set('view', view);
  for (const key of filterKeys) {
    const value = getFilter(key);
    if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
  }
  history.replaceState({}, '', url);
}
function collection(key) { return Array.isArray(state[key]) ? state[key] : (state[key] = []); }
function same(a, b) { return String(a) === String(b); }
function titleCase(value) { return String(value || '').replace(/^./, (letter) => letter.toUpperCase()); }
function dateText(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
  return date.toLocaleString('en-PH', dateOnly ? { dateStyle: 'medium', timeZone: 'UTC' } : { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' });
}
function localDate(value) { return reportDate(value); }
function idFor(key) {
  const existing = collection(key).map((item) => Number(item.id) || 0);
  if (key === 'products') collection('orders').forEach((order) => (order.items || []).forEach((item) => existing.push(Number(item.productId) || 0)));
  if (key === 'users') { collection('applications').forEach((item) => existing.push(Number(item.userId) || 0)); collection('orders').forEach((item) => existing.push(Number(item.customerId) || 0)); }
  return Math.max(0, ...existing) + 1;
}
function rowButton(label, action, danger = false) { const button = el('button', { type: 'button', class: `text-button${danger ? ' admin-danger' : ''}` }, label); button.addEventListener('click', action); return button; }
function actionIcon(label, icon, action, title = label, danger = false) { const button = el('button', { type: 'button', class: `button button-outline button-action-icon${danger ? ' admin-danger' : ''}`, title, 'aria-label': title }, iconSvg(icon), el('span', {}, label)); button.addEventListener('click', action); return button; }
function actionButton(label, action, kind = 'primary') { const button = el('button', { type: 'button', class: `button button-${kind}` }, label); button.addEventListener('click', action); return button; }
function statusPill(value) { return el('span', { class: 'status-pill', 'data-status': value }, value || 'Unknown'); }
function rowActions(...buttons) { return el('div', { class: 'admin-row-actions' }, ...buttons); }
function titleCell(name, subtitle) { return el('div', {}, el('span', { class: 'admin-cell-title' }, name || '—'), subtitle ? el('span', { class: 'admin-cell-subtitle' }, subtitle) : null); }
function section(title, description, action) { return el('div', { class: 'admin-section-heading' }, el('div', {}, el('h2', {}, title), description ? el('p', {}, description) : null), action || null); }
function table(headers, rows, empty = 'Nothing to show here just yet.') {
  const body = el('tbody');
  if (rows.length) rows.forEach((cells) => body.append(el('tr', {}, ...cells.map((cell) => el('td', {}, cell)))));
  else body.append(el('tr', {}, el('td', { colspan: headers.length, class: 'admin-table-empty' }, empty)));
  return el('div', { class: 'table-scroll' }, el('table', { class: 'ui-table' }, el('thead', {}, el('tr', {}, ...headers.map((header) => el('th', { scope: 'col' }, header || 'Actions')))), body));
}
function getFilter(name, fallback = '') { return filters[view]?.[name] ?? fallback; }
function filterField(label, name, options) {
  const dateControl = ['date', 'from', 'to'].includes(name);
  const control = options ? el('select', { 'data-admin-filter': name, 'aria-label': label }, ...options.map((option) => el('option', { value: typeof option === 'string' ? option : option.value }, typeof option === 'string' ? option : option.label))) : el('input', { type: dateControl ? 'date' : 'search', placeholder: label, 'data-admin-filter': name, 'aria-label': label });
  control.value = getFilter(name);
  const update = () => {
    if (dateControl && (control.validity.badInput || (control.value && !validFilterDate(control.value)))) return;
    if (control.value === getFilter(name)) return;
    filters[view] ||= {};
    filters[view][name] = control.value;
    syncFilterUrl();
    renderContent({ preserveToolbar: true, announce: true });
  };
  control.addEventListener(options ? 'change' : 'input', update);
  if (dateControl) control.addEventListener('change', update);
  return el('label', { class: `ui-field${name === 'search' ? ' admin-search' : ''}` }, el('span', {}, label), control);
}
function allOption(label) { return { value: '', label }; }
function toolbar(...fields) { return el('div', { class: 'admin-toolbar', role: 'group', 'aria-label': 'Filter results' }, ...fields, rowButton('Reset filters', () => { filters[view] = {}; syncFilterUrl(); renderContent({ preserveToolbar: true, announce: true }); })); }
function rangeError() { return getFilter('from') && getFilter('to') && getFilter('from') > getFilter('to') ? 'Choose a start date on or before the end date.' : ''; }
function rangeLabel() {
  const format = (value) => new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
  const from = getFilter('from'); const to = getFilter('to');
  if (from && to) return from === to ? format(from) : `${format(from)} – ${format(to)}`;
  if (from) return `From ${format(from)}`;
  if (to) return `Through ${format(to)}`;
  return 'All dates';
}
function reportSummary(count, subject = 'orders') { return el('p', { class: 'admin-filter-summary', 'data-admin-summary': '' }, el('strong', {}, rangeLabel()), el('span', {}, `${count} ${subject} · Dates apply automatically.`)); }
function dateErrorNote() { return el('p', { id: 'admin-date-error', class: 'ui-note', role: 'alert' }, rangeError()); }
function matchesSearch(values) { const query = getFilter('search').trim().toLowerCase(); return !query || values.join(' ').toLowerCase().includes(query); }
async function commit(action, details, message = 'Changes saved.') {
  if (savePending) return false;
  savePending = true;
  const buttons = [...document.querySelectorAll('button:not(:disabled)')];
  buttons.forEach((button) => { button.disabled = true; });
  logActivity(state, action, details, collection('users').find((user) => same(user.id, CURRENT_ADMIN_ID))?.name || 'Administrator');
  try {
    const saved = await saveDemoState(state);
    state = getDemoState();
    if (!saved) {
      const failure = getSaveError() || 'Your changes could not be saved. Please try again.';
      const open = document.querySelector('.admin-dialog[open]');
      if (open) { open.querySelector('.admin-save-error')?.remove(); open.append(el('p', { class: 'ui-note admin-save-error', role: 'alert' }, failure)); }
      showToast(failure, 'error'); return false;
    }
    renderContent(); showToast(message); return true;
  } catch (error) {
    state = getDemoState();
    const failure = error.message || 'Your changes could not be saved. Please try again.';
    const open = document.querySelector('.admin-dialog[open]');
    if (open) { open.querySelector('.admin-save-error')?.remove(); open.append(el('p', { class: 'ui-note admin-save-error', role: 'alert' }, failure)); }
    showToast(failure, 'error'); return false;
  } finally {
    savePending = false;
    buttons.forEach((button) => { button.disabled = false; });
  }
}
function navigate(next, criteria = {}) { view = next; filters[next] = { ...criteria }; const url = new URL(location.href); url.search = ''; url.searchParams.set('view', next); Object.entries(criteria).forEach(([key, value]) => { if (value) url.searchParams.set(key, value); }); history.pushState({}, '', url); mount(); document.getElementById('workspace-title')?.focus({ preventScroll: true }); }
function mount() {
  mountWorkspaceShell({ role: 'Administrator', active: view, title: views[view][0], description: views[view][1] });
  document.getElementById('workspace-content')?.after(el('p', { id: 'admin-filter-announcement', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }));
  renderContent();
}
function dialog(title, description = '') {
  const trigger = document.activeElement;
  const element = el('dialog', { class: 'ui-dialog admin-dialog', 'aria-label': title });
  const close = rowButton('×', () => element.close()); close.className = 'admin-dialog-close'; close.setAttribute('aria-label', `Close ${title.toLowerCase()}`);
  element.append(section(title, description, close));
  element.addEventListener('close', () => { element.remove(); (trigger?.isConnected ? trigger : document.getElementById('workspace-title'))?.focus({ preventScroll: true }); }, { once: true });
  document.body.append(element); element.showModal(); return element;
}
function formField(form, label, name, value = '', options = {}) {
  let control;
  if (options.options) control = el('select', { name }, ...options.options.map((option) => el('option', { value: typeof option === 'string' ? option : option.value }, typeof option === 'string' ? option : option.label)));
  else if (options.textarea) control = el('textarea', { name, rows: options.rows || 3 });
  else control = el('input', { name, type: options.type || 'text', ...(options.type === 'number' ? { step: options.integer ? '1' : '0.01', min: '0', inputmode: options.integer ? 'numeric' : 'decimal' } : {}) });
  control.id = `${form.id}-${name}`;
  if (options.type === 'checkbox') control.checked = Boolean(value); else if (options.type !== 'file') control.value = value ?? '';
  if (options.required) { control.required = true; control.setAttribute('aria-required', 'true'); }
  if (options.type === 'file') control.accept = 'image/jpeg,image/png,image/webp';
  const wrapper = el('label', { class: `ui-field${options.wide ? ' admin-form-wide' : ''}${options.type === 'checkbox' ? ' admin-check-field' : ''}`, for: control.id }, ...(options.type === 'checkbox' ? [control, el('span', {}, label)] : [el('span', {}, label), control]));
  if (options.type === 'file') wrapper.append(el('small', { class: 'admin-upload-hint' }, 'JPG, PNG or WEBP · up to 2 MB. Leave blank to keep the current photo.'));
  form.querySelector('.ui-form-grid').append(wrapper);
  return control;
}
function editForm(modal, name, saveLabel = 'Save changes') {
  const form = el('form', { id: `admin-${name}-form`, novalidate: '' }, el('div', { class: 'ui-form-grid' }));
  form.noValidate = true;
  const submit = el('button', { type: 'submit', class: 'button button-primary' }, saveLabel);
  form.append(el('div', { class: 'admin-dialog-actions' }, actionButton('Cancel', () => modal.close(), 'outline'), submit));
  modal.append(form); return { form, submit };
}
function value(field) { return String(field.value || '').trim(); }
function invalid(form) { const first = form.querySelector('[aria-invalid="true"]'); first?.focus(); return Boolean(first); }
function validEmail(text) { return text.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text); }
function validPhone(text) { return text.length <= 30 && /^(?:0|\+?63)9\d{9}$/.test(text.replace(/[\s()-]/g, '')); }
function validatePhoto(field) { const file = field.files?.[0]; if (!file) return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) setFieldError(field, 'Choose a JPG, PNG or WEBP photo.'); else if (file.size > 2097152) setFieldError(field, 'Choose a photo of 2 MB or smaller.'); }
function photoData(field) { const file = field.files?.[0]; return file ? new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('The photo could not be read. Choose it again.')); reader.readAsDataURL(file); }) : Promise.resolve(null); }
function safePhoto(source) { return typeof source === 'string' && /^(?:assets\/images\/[\w./-]+|api\/media\.php\?file=[a-f0-9]{40}\.(?:jpg|png|webp)|data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/.test(source) ? bundledImageUrl(source) : ''; }
function thumbnail(product) { const source = safePhoto(product.image) || 'assets/images/catalog-bags.webp'; const image = el('span', { class: `admin-product-thumbnail${isCatalogSprite(source) ? '' : ' is-upload'}`, role: 'img', 'aria-label': product.name }); image.style.backgroundImage = `url("${source}")`; if (isCatalogSprite(source)) image.style.backgroundPosition = product.imagePosition || '0% 0%'; return image; }
function details(entries) { return el('dl', { class: 'admin-detail-grid' }, ...entries.map(([label, text, wide]) => el('div', { class: wide ? 'admin-form-wide' : '' }, el('dt', {}, label), el('dd', {}, text || '—')))); }

function shopName(sellerId) { return collection('creators').find((creator) => same(creator.sellerId, sellerId))?.shopName || sellerId || 'Shop unavailable'; }
function stockPill(stock) { return statusPill(Number(stock) <= 0 ? 'Sold out' : Number(stock) <= 5 ? 'Low stock' : 'In stock'); }
function dashboardMetric(label, amount, hint, next, criteria = {}, attention = false) {
  const control = el('button', { type: 'button', class: 'metric-card admin-metric-link' + (attention ? ' is-attention' : '') }, el('span', { class: 'admin-metric-label' }, label), el('strong', {}, amount), el('span', { class: 'admin-muted' }, hint), el('span', { class: 'admin-metric-arrow', 'aria-hidden': 'true' }, '↗'));
  control.addEventListener('click', () => navigate(next, criteria)); return control;
}
function exportAdminReport(r, format = 'xls', prefix = 'marketplace-statement') {
  const today = new Date().toISOString().slice(0, 10);
  const from = getFilter('from');
  const to = getFilter('to');
  const periodLabel = from || to ? `${from || 'Start'} to ${to || 'Present'}` : 'All recorded marketplace dates';
  const headers = ['Order Reference', 'Order Date', 'Customer Name', 'Partner Shop', 'Handcrafted Piece', 'Qty', 'Unit Price', 'Gross Amount', 'BAG’Oliya Fee (10%)', 'Net Shop Payout (90%)', 'Fulfillment Status', 'Payment Method'];
  const rows = r.lines.map((l) => [l.orderId, l.date, l.customerName, l.shopName, l.productName, l.quantity, money(l.unitPrice), money(l.lineTotal), money(l.commission), money(l.netEarnings), l.status, l.payment]);
  const totals = ['GRAND TOTAL (Non-Cancelled)', '', '', '', '', r.totals.units, '', money(r.totals.orderValue), money(r.financials.platformCommission), money(r.financials.sellerNetOrderValue), `Delivered Fee: ${money(r.financials.deliveredCommission)}`, ''];
  const config = {
    filename: `bagoliya-${prefix}-${today}`,
    title: 'BAG’Oliya Corporate Marketplace Revenue & Partner Payout Statement',
    subtitle: 'Executive summary of gross merchandise value (GMV), 10% platform commission revenue, and 90% partner shop settlements.',
    preparedFor: 'BAG’Oliya Executive Administration & Partner Corporations',
    period: periodLabel,
    summary: [
      ['Gross Marketplace Sales (GMV)', money(r.totals.orderValue), `${r.totals.units} units across ${r.totals.orderCount} orders`],
      ['Platform Commission (10% Fee)', money(r.financials.platformCommission), `Realized delivered fee: ${money(r.financials.deliveredCommission)}`],
      ['Net Partner Payouts (90%)', money(r.financials.sellerNetOrderValue), `Delivered payout ready: ${money(r.financials.sellerNetDelivered)}`],
      ['Delivered Merchandise Value', money(r.totals.deliveredValue), `${r.totals.cancelledLines} cancelled lines excluded`],
    ],
    partnerRows: r.sellers.map((s) => [
      s.creator.shopName || s.creator.name,
      s.creator.name || 'Artisan Partner',
      s.productCount,
      s.units,
      money(s.orderValue),
      money(s.commission),
      money(s.netPayout),
      money(s.deliveredNetPayout),
      s.cancelledLines,
    ]),
    headers,
    rows,
    totals,
  };
  if (format === 'csv') {
    downloadCsv(`${config.filename}.csv`, headers, rows, {
      preamble: [
        ['BAG’OLIYA HANDCRAFTED MARKETPLACE — CORPORATE REVENUE & PARTNER SETTLEMENT STATEMENT'],
        ['Prepared For', 'BAG’Oliya Executive Administration & Partner Corporations', 'Reporting Period', periodLabel, 'Generated Date', today],
        ['Gross Marketplace Sales (GMV)', money(r.totals.orderValue), 'BAG’Oliya Commission Revenue (10%)', money(r.financials.platformCommission), 'Net Partner Payouts (90%)', money(r.financials.sellerNetOrderValue), 'Realized Delivered GMV', money(r.totals.deliveredValue)],
      ],
      totals,
    });
    showToast('CSV (.csv) corporate statement downloaded.');
    return;
  }
  if (format === 'pdf') {
    printCorporateReport(config);
    showToast('PDF (.pdf) corporate statement downloaded.');
    return;
  }
  downloadExcelReport({ ...config, filename: `${config.filename}.xls` });
  showToast('Excel (.xls) corporate statement downloaded.');
}

function renderDashboard() {
  const period = toolbar(filterField('From date', 'from'), filterField('To date', 'to'));
  const exportMenu = createExportDropdown((fmt) => exportAdminReport(buildReport(state, { from: getFilter('from'), to: getFilter('to') }), fmt, 'corporate-statement'), 'Export');
  const heading = section('Marketplace overview', 'Track platform commission revenue, partner shop payouts, and operational queues.', el('div', { class: 'sales-report-tools' }, exportMenu));
  if (rangeError()) return [heading, period, dateErrorNote()];
  const report = buildReport(state, { from: getFilter('from'), to: getFilter('to') });
  const pending = collection('applications').filter((application) => !application.deletedAt && application.status === 'Pending');
  const issues = collection('issues').filter((issue) => !issue.deletedAt && issue.status === 'Open');
  const products = collection('products').filter((product) => !product.removed);
  const stockAlerts = products.filter((product) => Number(product.stock) <= 5);
  const metricGrid = el('div', { class: 'metric-grid admin-metrics' },
    dashboardMetric('Platform commission (10%)', money(report.financials.platformCommission), `Delivered fee: ${money(report.financials.deliveredCommission)} · BAG’Oliya revenue`, 'orders'),
    dashboardMetric('Gross marketplace sales', money(report.totals.orderValue), `${report.totals.units} units · Delivered GMV: ${money(report.totals.deliveredValue)}`, 'orders'),
    dashboardMetric('Net partner payouts (90%)', money(report.financials.sellerNetOrderValue), `Delivered payout: ${money(report.financials.sellerNetDelivered)} to shops`, 'creators'),
    dashboardMetric('Action queues', String(pending.length + issues.length), `${pending.length} pending applications · ${issues.length} open issues`, pending.length ? 'sellers' : 'issues', pending.length ? { status: 'Pending' } : { status: 'Open' }, (pending.length + issues.length) > 0));
  const review = el('section', { class: 'ui-card' }, section('Seller applications', 'Awaiting your review', rowButton('View all', () => navigate('sellers', { status: 'Pending' }))));
  if (!pending.length) review.append(el('p', { class: 'admin-muted' }, 'No applications are waiting for review.'));
  pending.slice(0, 3).forEach((application) => review.append(el('div', { class: 'admin-overview-link' }, titleCell(application.shopName, applicantName(application)), rowButton('Review', () => applicationDialog(application.id)))));
  const attention = el('section', { class: 'ui-card' }, section('Order issues', 'Reports needing a resolution', rowButton('View all', () => navigate('issues', { status: 'Open' }))));
  if (!issues.length) attention.append(el('p', { class: 'admin-muted' }, 'No unresolved order reports.'));
  issues.slice(0, 3).forEach((issue) => attention.append(el('div', { class: 'admin-overview-link' }, titleCell(issue.type, issue.orderId + ' · ' + shopName(issue.sellerId)), rowButton('Review', () => issueDialog(issue.id)))));
  const statusSection = el('section', { class: 'ui-card' }, section('Fulfillment by item', 'Order lines in the selected period. One line can contain several units.'));
  const maxCount = Math.max(1, ...report.statusCounts.map((entry) => entry.count));
  const statusList = el('div', { class: 'admin-status-bars' });
  report.statusCounts.forEach(({ status, count }) => {
    const fill = el('span', { class: 'admin-status-fill', 'data-status': status }); fill.style.width = String(count / maxCount * 100) + '%';
    const button = el('button', { type: 'button', class: 'admin-status-row', 'aria-label': status + ': ' + count + ' order lines. View orders.' }, el('span', {}, status), el('span', { class: 'admin-status-track', 'aria-hidden': 'true' }, fill), el('strong', {}, String(count)));
    button.addEventListener('click', () => navigate('orders', { status })); statusList.append(button);
  });
  statusSection.append(statusList, el('p', { class: 'admin-muted admin-report-note' }, String(report.totals.lineCount) + ' order lines · ' + String(report.totals.units) + ' non-cancelled units'));
  const dailySection = el('section', { class: 'ui-card' }, section('Daily order value', 'Non-cancelled items by order date. Unfulfilled items are included.'));
  const days = report.days.slice(-10);
  const maxValue = Math.max(1, ...days.map((day) => day.value));
  if (days.length) {
    const chart = el('div', { class: 'admin-daily-chart', role: 'list', 'aria-label': 'Daily non-cancelled order value' });
    days.forEach((day) => {
      const bar = el('span', { class: 'admin-daily-bar', 'aria-hidden': 'true' }); bar.style.height = String(Math.max(day.value > 0 ? 3 : 0, day.value / maxValue * 100)) + '%';
      chart.append(el('div', { class: 'admin-daily-column', role: 'listitem', 'aria-label': day.date + ': ' + money(day.value) + ', ' + day.units + ' units', title: day.date + ' · ' + money(day.value) }, el('div', { class: 'admin-daily-track' }, bar), el('span', { 'aria-hidden': 'true' }, day.date.slice(5))));
    });
    dailySection.append(chart);
    const data = el('details', { class: 'admin-report-data', 'data-admin-disclosure': 'daily-figures' }, el('summary', {}, 'View daily figures'), table(['Date', 'Units', 'Order value'], report.days.map((day) => [day.date, String(day.units), money(day.value)])));
    dailySection.append(data, el('p', { class: 'admin-muted admin-report-note' }, 'Chart shows the latest ' + days.length + ' dates with activity. The table contains all dates in the period.'));
  } else dailySection.append(el('p', { class: 'admin-muted' }, 'No order activity in this period.'));
  const sellerSection = el('section', { class: 'ui-card admin-subsection' }, section('Partner shop settlements & performance', 'Gross sales, 10% BAG’Oliya platform fee, and 90% net partner payouts for the selected period.'), table(['Partner shop', 'Pieces', 'Units', 'Gross sales (GMV)', 'BAG’Oliya fee (10%)', 'Net shop payout (90%)', 'Cancelled'], report.sellers.map((seller) => [titleCell(seller.creator.shopName || seller.creator.name, seller.creator.name), String(seller.productCount), String(seller.units), money(seller.orderValue), money(seller.commission), money(seller.netPayout), String(seller.cancelledLines)]), 'No sellers to show.'));
  const inventory = el('section', { class: 'ui-card' }, section('Inventory attention', 'Current stock · sellers manage restocking', rowButton('View products', () => navigate('products', { stock: 'attention' }))), table(['Product', 'Shop', 'Stock', 'Status'], stockAlerts.slice(0, 6).map((product) => [titleCell(product.name), shopName(product.sellerId), String(product.stock), stockPill(product.stock)]), 'No sold-out or low-stock products.'));
  return [heading, period, reportSummary(report.totals.orderCount), el('p', { class: 'admin-muted admin-period-help' }, 'Order values, fulfillment and seller figures follow these dates. Review queues and inventory show their current state.'), metricGrid, el('div', { class: 'admin-split admin-subsection' }, review, attention), el('div', { class: 'admin-split' }, statusSection, dailySection), sellerSection, el('div', { class: 'admin-subsection' }, inventory)];
}

function applicantName(application) { return application.name || collection('users').find((user) => same(user.id, application.userId))?.name || (same(state.profile?.id, application.userId) ? state.profile?.name : '') || 'Applicant'; }
function renderSellers() {
  const archived = getFilter('status') === 'Archived';
  const rows = collection('applications').filter((application) => (archived ? Boolean(application.deletedAt) : !application.deletedAt && (!getFilter('status') || application.status === getFilter('status'))) && matchesSearch([application.shopName, applicantName(application), application.email || '']));
  return [section('Meet your next makers.', 'Review applications here. Deleted records remain in Archived history.'), toolbar(filterField('Search shops or applicants', 'search'), filterField('Application status', 'status', [allOption('All active statuses'), 'Pending', 'Approved', 'Rejected', 'Withdrawn', 'Archived'])), el('section', { class: 'ui-card' }, table(['Shop / applicant', 'Submitted', 'Status', 'Actions'], rows.map((application) => [titleCell(application.shopName, applicantName(application)), dateText(application.submittedAt || application.applied), el('div', { class: 'admin-order-statuses' }, statusPill(application.status), application.deletedAt ? statusPill('Archived') : null), rowActions(actionIcon(application.deletedAt ? 'History' : 'Review', 'eye', () => applicationDialog(application.id), (application.deletedAt ? 'View history for ' : 'Review application for ') + application.shopName), !application.deletedAt && !applicationHasSeller(application) ? actionIcon('Delete', 'trash', () => applicationDeleteDialog(application.id), 'Delete application ' + application.shopName, true) : null)]), archived ? 'No archived applications match these filters.' : 'No applications match these filters.'))];
}
function applicationHasSeller(application) {
  return application.status === 'Approved' || collection('users').some((user) => same(user.id, application.userId) && user.role === 'Seller') || collection('creators').some((creator) => (application.userId != null && creator.userId != null && same(creator.userId, application.userId)) || (application.creatorId != null && same(creator.id, application.creatorId)) || (application.sellerId && same(creator.sellerId, application.sellerId)));
}
function applicationDeleteDialog(id) {
  const application = collection('applications').find((item) => same(item.id, id));
  if (!application || application.deletedAt || applicationHasSeller(application)) { showToast('Approved or linked seller applications must remain in the marketplace history.', 'error'); return; }
  const modal = dialog('Delete application', application.id + ' · ' + application.shopName);
  modal.append(el('p', { class: 'admin-review-note' }, 'This removes the application from active queues. Its original details and review history remain available in Archived history.'));
  const { form } = editForm(modal, 'application-delete', 'Delete application');
  const reason = formField(form, 'Deletion reason', 'reason', '', { textarea: true, required: true, wide: true });
  reason.maxLength = 500;
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (!value(reason) || value(reason).length > 500) setFieldError(reason, 'Enter a deletion reason in 1 to 500 characters.');
    if (invalid(form) || !await confirmAction('Delete ' + application.id + ' from active applications?', { title: 'Delete application', danger: true })) return;
    const current = collection('applications').find((item) => same(item.id, id));
    if (!current || current.deletedAt || applicationHasSeller(current)) { setFieldError(reason, 'This application can no longer be deleted. Refresh to review its current status.'); return; }
    current.deletedAt = new Date().toISOString(); current.deletedBy = CURRENT_ADMIN_ID; current.deletionReason = value(reason);
    syncSellerApplication(current);
    if (await commit('APPLICATION_DELETED', current.id + ': ' + value(reason), 'Application deleted from active queues. Its history is retained.')) modal.close();
  });
}
function applicationDialog(id) {
  const application = collection('applications').find((item) => same(item.id, id)); if (!application) return;
  const modal = dialog('A closer look at their craft', `${application.id} · ${application.shopName}`);
  modal.append(details([['Applicant', applicantName(application)], ['Email', application.email || collection('users').find((user) => same(user.id, application.userId))?.email], ['Phone', application.phone], ['Submitted', dateText(application.submittedAt || application.applied)], ['Pickup address', application.pickupAddress, true], ['Shop story', application.craftStory || application.story, true], ['Social / portfolio', application.socialUrl, true], ['Application status', application.status], ['Terms accepted', application.termsAccepted || application.terms ? 'Yes' : 'Not recorded']]));
  const photos = el('div', { class: 'admin-photo-strip' });
  (application.samplePhotos || []).forEach((photo) => { const source = safePhoto(typeof photo === 'string' ? photo : photo.dataUrl || photo.url || photo.src); if (source) photos.append(el('img', { src: source, alt: typeof photo === 'object' ? photo.name || 'Sample of the applicant’s craft' : 'Sample of the applicant’s craft' })); });
  if (photos.childElementCount) modal.append(el('h3', {}, 'Their sample pieces'), photos);
  const proofSource = application.proof?.dataUrl || application.proof?.url || '';
  const proof = safePhoto(proofSource);
  if (proof) modal.append(el('details', {}, el('summary', {}, 'Application proof document'), el('div', { class: 'admin-photo-strip' }, el('img', { src: proof, alt: 'Application proof document' }))));
  else if (/^api\/media\.php\?file=[a-f0-9]{40}\.pdf$/.test(proofSource)) modal.append(el('p', { class: 'admin-muted' }, el('a', { href: proofSource, target: '_blank', rel: 'noopener', class: 'text-button' }, 'Open application proof PDF ↗')));
  if (application.reason) modal.append(el('p', { class: 'admin-review-note' }, `Review note: ${application.reason}`));
  if (application.deletedAt) {
    modal.append(el('h3', {}, 'Archived application'), details([['Deleted', dateText(application.deletedAt)], ['Deletion reason', application.deletionReason, true]]), el('p', { class: 'admin-muted' }, 'This retained record is read-only. Its original application and review details are preserved.'), el('div', { class: 'admin-dialog-actions' }, actionButton('Close', () => modal.close(), 'outline'))); return;
  }
  if (application.status !== 'Pending') { modal.append(el('div', { class: 'admin-dialog-actions' }, actionButton('Close', () => modal.close(), 'outline'))); return; }
  const { form } = editForm(modal, 'seller-review', 'Reject application');
  const reason = formField(form, 'Review note / rejection reason', 'reason', '', { textarea: true, wide: true });
  reason.placeholder = 'Explain what needs to change before this shop can join.';
  const approve = actionButton('Approve seller', async () => {
    const current = collection('applications').find((item) => same(item.id, id));
    if (!current || current.deletedAt || current.status !== 'Pending') { showToast('This application has already been reviewed or deleted.', 'error'); return; }
    if (!await confirmAction(`Approve ${application.shopName} as a seller?`, { title: 'Approve seller' })) return;
    approveSellerApplication(state, current); current.reason = value(reason);
    syncSellerApplication(current);
    if (await commit('Seller approved', `${application.shopName} (${application.id})`, 'Seller application approved.')) modal.close();
  });
  form.querySelector('.admin-dialog-actions').prepend(approve);
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (value(reason).length < 10) setFieldError(reason, 'Add a helpful rejection reason of at least 10 characters.');
    if (invalid(form) || !await confirmAction(`Reject ${application.shopName} with this review note?`, { title: 'Reject application', danger: true })) return;
    const current = collection('applications').find((item) => same(item.id, id));
    if (!current || current.deletedAt || current.status !== 'Pending') { showToast('This application has already been reviewed or deleted.', 'error'); return; }
    current.status = 'Rejected'; current.reason = value(reason); syncSellerApplication(current);
    if (await commit('Seller rejected', `${current.shopName} (${current.id}): ${current.reason}`, 'Seller application reviewed.')) modal.close();
  });
}
function syncSellerApplication(application) {
  const current = state.sellerApplication;
  if (current && (same(current.id, application.id) || (application.userId != null && same(current.userId, application.userId)))) state.sellerApplication = { ...current, ...application };
}

function itemStatus(item) { return ITEM_STATUSES.includes(item.status) ? item.status : 'Pending'; }
function orderStatusSummary(order) {
  const counts = new Map(); (order.items || []).forEach((item) => counts.set(itemStatus(item), (counts.get(itemStatus(item)) || 0) + 1));
  return el('div', { class: 'admin-order-statuses' }, ...Array.from(counts, ([status, count]) => el('span', {}, statusPill(status), el('small', {}, ' × ' + count))));
}
function renderOrders() {
  const exportOrdersMenu = createExportDropdown((fmt) => exportAdminReport(buildReport(state), fmt, 'orders-oversight'), 'Export');
  const heading = section('Order oversight', 'Review item statuses and delivery details. Each seller fulfills their own items.', el('div', { class: 'sales-report-tools' }, exportOrdersMenu));
  const controls = toolbar(filterField('Search order or customer', 'search'), filterField('Item status', 'status', [allOption('All statuses'), ...ITEM_STATUSES]));
  controls.classList.add('orders-toolbar');
  const rows = collection('orders').filter((order) => {
    return (!getFilter('status') || (order.items || []).some((item) => itemStatus(item) === getFilter('status'))) && matchesSearch([order.id, order.customer?.name || '', order.customer?.email || '']);
  });
  return [heading, controls, reportSummary(rows.length, 'matching orders'), el('section', { class: 'ui-card' }, table(['Order ID', 'Customer', 'Date', 'Placed value', 'Item statuses', 'Actions'], rows.map((order) => [titleCell(order.id, String(order.items?.length || 0) + ' items'), titleCell(order.customer?.name, order.customer?.email), dateText(order.date || order.createdAt), money(Number(order.total || 0)), orderStatusSummary(order), actionIcon('View', 'eye', () => orderDialog(order.id), 'View order ' + order.id)])), 'No orders match these filters.')];
}
function orderDialog(id) {
  const order = collection('orders').find((item) => same(item.id, id)); if (!order) return;
  const modal = dialog('Order details', 'Order ID: ' + order.id);
  modal.append(details([['Customer', order.customer?.name], ['Email', order.customer?.email], ['Phone', order.customer?.phone], ['Placed', dateText(order.date || order.createdAt)], ['Delivery address', order.customer?.address, true], ['Payment method', order.payment || 'Cash on delivery']]));
  modal.append(table(['Item / shop', 'Quantity', 'Line value', 'Status'], (order.items || []).map((item) => [titleCell(item.name, shopName(item.sellerId)), String(item.quantity), money(Number(item.quantity || 0) * Number(item.unitPrice || 0)), statusPill(itemStatus(item))])));
  const originalTotal = (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  const activeTotal = (order.items || []).filter((item) => itemStatus(item) !== 'Cancelled').reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  modal.append(el('div', { class: 'admin-order-total' }, el('span', {}, 'Non-cancelled item value'), el('span', {}, money(activeTotal))), el('p', { class: 'admin-muted' }, 'Original item value: ' + money(originalTotal)));
  const issues = collection('issues').filter((issue) => same(issue.orderId, order.id));
  if (issues.length) {
    modal.append(el('h3', { class: 'admin-subsection' }, 'Order reports'));
    issues.forEach((issue) => modal.append(el('div', { class: 'admin-overview-link' }, titleCell(issue.type, issue.deletedAt ? 'Archived · ' + issue.status : issue.status), rowButton(issue.deletedAt ? 'View history' : 'Review issue', () => { modal.close(); issueDialog(issue.id); }))));
  }
  modal.append(el('p', { class: 'admin-review-note' }, 'Routine fulfillment is managed by sellers. Administrative status changes require a reported issue and a recorded resolution.'), el('div', { class: 'admin-dialog-actions' }, actionButton('Close', () => modal.close(), 'outline')));
}
function issueReporter(issue) {
  const role = issue.reporterRole === 'Seller' ? 'Seller' : 'Customer';
  const name = issue.reporterName || (role === 'Seller' ? shopName(issue.sellerId) : collection('users').find((user) => same(user.id, issue.customerId))?.name) || role;
  return { role, name };
}
function renderIssues() {
  const archived = getFilter('status') === 'Archived';
  const rows = collection('issues').filter((issue) => (archived ? Boolean(issue.deletedAt) : !issue.deletedAt && (!getFilter('status') || issue.status === getFilter('status'))) && matchesSearch([issue.id, issue.orderId, issue.type, issue.description, issueReporter(issue).name, issueReporter(issue).role, shopName(issue.sellerId)]));
  return [section('Resolve order reports', 'Review each report before taking action. Deleted records remain in Archived history.'), toolbar(filterField('Search issue, order, or shop', 'search'), filterField('Issue status', 'status', [allOption('All active statuses'), 'Open', 'Resolved', 'Archived'])), el('section', { class: 'ui-card' }, table(['Issue / order', 'Reporter', 'Shop', 'Reported', 'Status', 'Actions'], rows.map((issue) => [titleCell(issue.type, issue.id + ' · ' + issue.orderId), titleCell(issueReporter(issue).name, issueReporter(issue).role), shopName(issue.sellerId), dateText(issue.createdAt), el('div', { class: 'admin-order-statuses' }, statusPill(issue.status), issue.deletedAt ? statusPill('Archived') : null), rowActions(actionIcon(issue.deletedAt ? 'History' : issue.status === 'Open' ? 'Review' : 'Resolution', 'eye', () => issueDialog(issue.id), 'Review issue'), issue.deletedAt ? null : actionIcon('Delete', 'trash', () => issueDeleteDialog(issue.id), 'Delete issue', true))]), archived ? 'No archived issues match these filters.' : 'No issues match these filters.'))];
}
function issueDeleteDialog(id) {
  const issue = collection('issues').find((item) => same(item.id, id)); if (!issue || issue.deletedAt) return;
  const modal = dialog('Delete issue', issue.id + ' · ' + issue.orderId);
  modal.append(el('p', { class: 'admin-review-note' }, 'This removes the issue from active queues. Its report, replies, and any resolution stay in Archived history. Order statuses and stock stay as recorded.'));
  const { form } = editForm(modal, 'issue-delete', 'Delete issue');
  const reason = formField(form, 'Deletion reason', 'reason', '', { textarea: true, required: true, wide: true });
  reason.maxLength = 500;
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (!value(reason) || value(reason).length > 500) setFieldError(reason, 'Enter a deletion reason in 1 to 500 characters.');
    if (invalid(form) || !await confirmAction('Delete ' + issue.id + ' from active issues?', { title: 'Delete issue', danger: true })) return;
    const result = archiveIssue(state, { issueId: issue.id, adminId: CURRENT_ADMIN_ID, reason: value(reason) });
    if (!result.ok) { setFieldError(reason, result.error || 'This issue can no longer be deleted.'); return; }
    if (await commit('ORDER_ISSUE_DELETED', issue.id + ': ' + value(reason), 'Issue deleted from active queues. Its history is retained.')) modal.close();
  });
}
function issueDialog(id) {
  const issue = collection('issues').find((entry) => same(entry.id, id)); if (!issue) return;
  const order = collection('orders').find((entry) => same(entry.id, issue.orderId));
  const item = order?.items?.find((entry) => same(entry.id, issue.itemId));
  const customer = collection('users').find((entry) => same(entry.id, issue.customerId));
  const reporter = issueReporter(issue);
  const modal = dialog('Order issue', issue.id + ' · ' + issue.orderId);
  modal.append(details([['Report type', issue.type], ['Reported', dateText(issue.createdAt)], ['Reported by', reporter.name], ['Reporter role', reporter.role], ['Customer', customer?.name || order?.customer?.name], ['Shop', shopName(issue.sellerId)], ['Order item', item?.name || 'Item unavailable'], ['Item status', item ? itemStatus(item) : 'Unavailable'], ['Issue status', issue.status]]));
  modal.append(el('h3', {}, reporter.role + ' report'), el('p', { class: 'admin-description admin-report-quote' }, issue.description || 'No description recorded.'));
  if (issue.editHistory?.length) modal.append(el('details', { 'data-issue-history': issue.id }, el('summary', {}, `Edit history (${issue.editHistory.length})`), ...issue.editHistory.map((version) => el('article', { class: 'admin-issue-response' }, el('strong', {}, version.type), el('p', { class: 'admin-description' }, version.description), el('time', { class: 'admin-muted' }, dateText(version.editedAt))))));
  modal.append(el('h3', { class: 'admin-subsection' }, 'Seller responses'));
  if (!issue.responses?.length) modal.append(el('p', { class: 'admin-muted' }, 'No seller response has been recorded yet.'));
  (issue.responses || []).forEach((response) => modal.append(el('article', { class: 'admin-issue-response' }, el('strong', {}, response.authorName || response.name || shopName(response.sellerId || issue.sellerId)), el('p', { class: 'admin-description' }, response.message || response.note || response.text || ''), el('time', { class: 'admin-muted' }, dateText(response.createdAt || response.time)))));
  if (issue.deletedAt) modal.append(el('h3', { class: 'admin-subsection' }, 'Archived issue'), details([['Deleted', dateText(issue.deletedAt)], ['Deletion reason', issue.deletionReason, true]]), el('p', { class: 'admin-muted' }, 'This retained conversation is read-only. Its original report, replies, and any recorded resolution are preserved.'));
  if (issue.status === 'Resolved') {
    const labels = { 'cancel-item': 'Cancel item', 'mark-delivered': 'Mark item delivered', 'no-change': 'No status change' };
    modal.append(el('h3', { class: 'admin-subsection' }, 'Recorded resolution'), details([['Action', labels[issue.resolutionAction] || issue.resolutionAction], ['Resolved', dateText(issue.resolvedAt)], ['Administrator note', issue.resolutionNote, true]]), el('div', { class: 'admin-dialog-actions' }, actionButton('Close', () => modal.close(), 'outline'))); return;
  }
  if (issue.deletedAt) { modal.append(el('div', { class: 'admin-dialog-actions' }, actionButton('Close', () => modal.close(), 'outline'))); return; }
  modal.append(el('p', { class: 'admin-review-note' }, 'A resolution note is required. The selected action applies only to this reported item.'));
  const { form } = editForm(modal, 'issue-resolution', 'Resolve issue');
  const options = [{ value: 'no-change', label: 'Resolve without changing item status' }];
  if (item && itemStatus(item) !== 'Cancelled') options.push({ value: 'cancel-item', label: 'Cancel reported item' });
  if (item && !['Delivered', 'Cancelled'].includes(itemStatus(item))) options.push({ value: 'mark-delivered', label: 'Mark reported item as delivered' });
  const action = formField(form, 'Resolution action', 'action', 'no-change', { options, required: true, wide: true });
  const note = formField(form, 'Resolution note', 'note', '', { textarea: true, required: true, wide: true });
  note.maxLength = 500; note.placeholder = 'Explain what you reviewed, the outcome, and the reason for this action.';
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (!value(note) || value(note).length > 500) setFieldError(note, 'Record a resolution note of 1 to 500 characters.');
    if (invalid(form) || !await confirmAction('Resolve ' + issue.id + ' with this action and note?', { title: 'Resolve issue' })) return;
    const result = resolveOrderIssue(state, { issueId: issue.id, action: action.value, note: value(note), adminId: CURRENT_ADMIN_ID });
    if (!result.ok) { setFieldError(action, result.error || 'This resolution is no longer available.'); return; }
    if (await commit('Order issue resolved', issue.id + ' · ' + issue.orderId + ' · ' + action.value + ': ' + value(note), 'Issue resolved and recorded.')) modal.close();
  });
}
function renderProducts() {
  const rows = collection('products').filter((product) => (!getFilter('category') || product.category === getFilter('category')) && (!getFilter('stock') || (getFilter('stock') === 'attention' ? Number(product.stock) <= 5 : getFilter('stock') === 'sold-out' ? Number(product.stock) <= 0 : Number(product.stock) > 0 && Number(product.stock) <= 5)) && (!getFilter('visibility') || (getFilter('visibility') === 'removed' ? product.removed === true : !product.removed && (getFilter('visibility') === 'hidden' ? product.hidden === true : product.hidden !== true))) && matchesSearch([product.name, product.creator || '', shopName(product.sellerId), product.material || '']));
  return [section('Product moderation', 'Feature selected pieces or manage visibility. Product details, prices, photos, and stock remain with the seller.'), toolbar(filterField('Search product or shop', 'search'), filterField('Category', 'category', [allOption('All categories'), ...collection('categories').map((category) => category.name)]), filterField('Visibility', 'visibility', [allOption('All visibility'), { value: 'visible', label: 'Not hidden by Admin' }, { value: 'hidden', label: 'Hidden by Admin' }, { value: 'removed', label: 'Removed' }]), filterField('Stock', 'stock', [allOption('All stock'), { value: 'attention', label: 'Sold out & low stock' }, { value: 'sold-out', label: 'Sold out' }, { value: 'low', label: 'Low stock' }])), el('section', { class: 'ui-card' }, table(['Product / shop', 'Category', 'Seller price', 'Stock', 'Visibility', 'Actions'], rows.map((product) => [el('div', { class: 'admin-product-cell' }, thumbnail(product), titleCell(product.name, shopName(product.sellerId))), product.category, titleCell(money(Number(product.price)), product.salePrice ? 'Sale ' + money(Number(product.salePrice)) : ''), el('div', { class: 'admin-stock-stack' }, el('strong', { class: 'admin-stock-num' }, String(product.stock) + ' units'), stockPill(product.stock)), el('div', { class: 'admin-order-statuses' }, statusPill(product.removed ? 'Removed' : product.hidden ? 'Hidden by Admin' : product.active === false ? 'Unpublished' : 'Visible'), product.featured ? statusPill('Featured') : null), product.removed ? el('span', { class: 'admin-muted' }, 'Removed · record retained') : rowActions(actionIcon(product.featured ? 'Unfeature' : 'Feature', 'star', () => toggleFeatured(product.id), product.featured ? 'Unfeature product' : 'Feature product'), actionIcon(product.hidden ? 'Show' : 'Hide', product.hidden ? 'eye' : 'ban', () => moderateProduct(product.id, product.hidden ? 'show' : 'hide'), product.hidden ? 'Show product' : 'Hide product'), actionIcon('Remove', 'trash', () => moderateProduct(product.id, 'remove'), 'Remove product', true))]), 'No products match these filters.'))];
}
async function toggleFeatured(id) {
  const product = collection('products').find((entry) => same(entry.id, id)); if (!product || product.removed) return;
  product.featured = !product.featured;
  await commit(product.featured ? 'Product featured' : 'Product unfeatured', product.name, product.featured ? 'Product featured.' : 'Product no longer featured.');
}
function moderateProduct(id, action) {
  const product = collection('products').find((entry) => same(entry.id, id)); if (!product || product.removed) return;
  const labels = { hide: 'Hide product', show: 'Show product', remove: 'Remove product' };
  const modal = dialog(labels[action], product.name + ' · ' + shopName(product.sellerId));
  modal.append(details([['Category', product.category], ['Seller price', money(Number(product.price))], ['Stock', String(product.stock)], ['Description', product.description, true]]));
  if (action === 'remove') modal.append(el('p', { class: 'admin-review-note' }, 'This removes the listing from shopping pages while retaining inventory and order records. A reason is required.'));
  const { form } = editForm(modal, 'product-moderation', labels[action]);
  const reason = formField(form, action === 'remove' ? 'Removal reason' : 'Moderation note (optional)', 'reason', '', { textarea: true, required: action === 'remove', wide: true });
  reason.maxLength = 500;
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (action === 'remove' && !value(reason)) setFieldError(reason, 'Enter the reason for removing this product.');
    else if (value(reason).length > 500) setFieldError(reason, 'Keep the moderation note within 500 characters.');
    if (invalid(form) || !await confirmAction(labels[action] + ': ' + product.name + '?', { title: labels[action], danger: action === 'remove' })) return;
    const current = collection('products').find((entry) => same(entry.id, id)); if (!current) { setFieldError(reason, 'This product is no longer available.'); return; }
    if (action === 'remove') { current.removed = true; current.hidden = true; current.moderationReason = value(reason); }
    else { current.hidden = action === 'hide'; current.moderationReason = value(reason); }
    if (await commit('Product ' + (action === 'remove' ? 'removed' : action === 'show' ? 'shown' : 'hidden'), product.name + (value(reason) ? ': ' + value(reason) : ''), labels[action] + ' complete.')) modal.close();
  });
}

function renderCategories() {
  return [section('A place for every kind of carry.', 'Organize the collection into thoughtful groups.', actionButton('Add category', () => categoryForm())), el('section', { class: 'ui-card' }, table(['Category', 'Description', 'Products', ''], collection('categories').map((category) => [titleCell(category.name), category.description || '—', String(collection('products').filter((product) => product.category === category.name).length), rowActions(actionIcon('Edit', 'edit', () => categoryForm(category.id), 'Edit category'), actionIcon('Delete', 'trash', () => deleteCategory(category.id), 'Delete category', true))]), 'Add your first category to begin organizing the collection.'))];
}
async function deleteCategory(id) {
  const category = collection('categories').find((item) => same(item.id, id)); if (!category) return;
  if (collection('products').some((product) => product.category === category.name)) { showToast('Move or remove the products in this category before deleting it.', 'error'); return; }
  if (!await confirmAction(`Delete the ${category.name} category?`, { title: 'Delete category', danger: true })) return;
  state.categories = collection('categories').filter((item) => !same(item.id, id)); await commit('Category deleted', category.name, 'Category deleted.');
}
function categoryForm(id) {
  const category = collection('categories').find((item) => same(item.id, id));
  const modal = dialog(category ? 'Refine this collection' : 'Give a collection its name');
  const { form } = editForm(modal, 'category', category ? 'Save category' : 'Add category');
  const name = formField(form, 'Category name', 'name', category?.name || '', { required: true, wide: true });
  const description = formField(form, 'Description', 'description', category?.description || '', { textarea: true, wide: true });
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (value(name).length < 2) setFieldError(name, 'Enter a category name with at least 2 characters.');
    else if (collection('categories').some((item) => !same(item.id, id) && item.name.toLowerCase() === value(name).toLowerCase())) setFieldError(name, 'A category with this name already exists.');
    if (invalid(form)) return;
    const updated = { id: category?.id ?? idFor('categories'), name: value(name), description: value(description) };
    if (category) {
      state.categories = collection('categories').map((item) => same(item.id, id) ? updated : item);
      state.products = collection('products').map((product) => product.category === category.name ? { ...product, category: updated.name } : product);
    } else collection('categories').push(updated);
    if (await commit(category ? 'Category updated' : 'Category added', updated.name, 'Category saved.')) modal.close();
  });
}

function creatorMatches(product, creator) { return product.creatorId != null ? same(product.creatorId, creator.id) : product.creator === creator.name; }
function renderCreators() {
  const rows = collection('creators').filter((creator) => (!getFilter('visibility') || (getFilter('visibility') === 'hidden' ? creator.hidden === true : creator.hidden !== true)) && matchesSearch([creator.name, creator.shopName, creator.location || '']));
  return [section('Shop moderation', 'Review the public profile and moderate visibility. Shop stories, photos, and details belong to the seller.'), toolbar(filterField('Search shops or makers', 'search'), filterField('Moderation', 'visibility', [allOption('All shops'), { value: 'visible', label: 'Not hidden by Admin' }, { value: 'hidden', label: 'Hidden by Admin' }])), el('section', { class: 'ui-card' }, table(['Maker', 'Shop', 'Location', 'Visibility', 'Actions'], rows.map((creator) => [titleCell(creator.name, 'Member since ' + (creator.memberSince || '—')), titleCell(creator.shopName, creator.tagline), creator.location || '—', statusPill(creator.hidden ? 'Hidden by Admin' : creator.active === false ? 'Unpublished' : 'Visible'), rowActions(actionIcon('Profile', 'eye', () => creatorDialog(creator.id), 'View profile'), actionIcon(creator.hidden ? 'Show' : 'Hide', creator.hidden ? 'eye' : 'ban', () => moderateCreator(creator.id), creator.hidden ? 'Show shop' : 'Hide shop'))]), 'No shops match these filters.'))];
}
function creatorDialog(id) {
  const creator = collection('creators').find((entry) => same(entry.id, id)); if (!creator) return;
  const modal = dialog('Shop profile', creator.shopName);
  modal.append(details([['Maker', creator.name], ['Location', creator.location], ['Tagline', creator.tagline, true], ['Shop story', creator.story, true], ['Making process', Array.isArray(creator.process) ? creator.process.join('\n') : creator.process, true], ['Products', String(collection('products').filter((product) => !product.removed && creatorMatches(product, creator)).length)], ['Visibility', creator.hidden ? 'Hidden by Admin' : creator.active === false ? 'Unpublished by seller' : 'Visible']]));
  if (creator.moderationReason) modal.append(el('p', { class: 'admin-review-note' }, 'Moderation note: ' + creator.moderationReason));
  modal.append(el('div', { class: 'admin-dialog-actions' }, actionButton('Close', () => modal.close(), 'outline')));
}
function moderateCreator(id) {
  const creator = collection('creators').find((entry) => same(entry.id, id)); if (!creator) return;
  const show = creator.hidden === true;
  const modal = dialog(show ? 'Show shop' : 'Hide shop', creator.shopName);
  modal.append(el('p', { class: 'admin-description' }, show ? 'Remove the administrative visibility restriction. The seller controls whether the shop is published.' : 'Hide this public shop and its products from shopping pages. The seller can still access their workspace.'));
  const { form } = editForm(modal, 'shop-moderation', show ? 'Show shop' : 'Hide shop');
  const reason = formField(form, 'Moderation note (optional)', 'reason', '', { textarea: true, wide: true });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!await confirmAction((show ? 'Show ' : 'Hide ') + creator.shopName + '?', { title: show ? 'Show shop' : 'Hide shop', danger: !show })) return;
    const current = collection('creators').find((entry) => same(entry.id, id));
    if (!current) { setFieldError(reason, 'This shop could not be found. Refresh the shop list.'); return; }
    current.hidden = !show; current.moderationReason = value(reason);
    if (await commit(show ? 'Shop shown' : 'Shop hidden', creator.shopName + (value(reason) ? ': ' + value(reason) : ''), show ? 'Shop visibility restriction removed.' : 'Shop hidden from public pages.')) modal.close();
  });
}

function activeAdminCount() { return collection('users').filter((user) => user.role === 'Administrator' && user.status === 'Active').length; }
function protectedAdmin(user) { return same(user.id, CURRENT_ADMIN_ID) || (user.role === 'Administrator' && user.status === 'Active' && activeAdminCount() <= 1); }
function renderUsers() {
  const rows = collection('users').filter((user) => (!getFilter('role') || user.role === getFilter('role')) && (!getFilter('status') || user.status === getFilter('status')) && matchesSearch([user.name, user.email, user.phone || '']));
  return [section('A community worth caring for.', 'Manage roles and the people behind every account.', actionButton('Add user', () => userForm())), toolbar(filterField('Search name or email', 'search'), filterField('Role', 'role', [allOption('All roles'), 'Customer', 'Seller', 'Administrator']), filterField('Status', 'status', [allOption('All statuses'), 'Active', 'Disabled'])), el('section', { class: 'ui-card' }, table(['Name', 'Email', 'Role', 'Status', ''], rows.map((user) => [titleCell(user.name, same(user.id, CURRENT_ADMIN_ID) ? 'Current administrator' : user.phone), user.email, user.role, statusPill(user.status), rowActions(actionIcon('Edit', 'edit', () => userForm(user.id), 'Edit user'), ...(protectedAdmin(user) ? [el('span', { class: 'admin-protected-label' }, 'Protected admin')] : [actionIcon(user.status === 'Active' ? 'Disable' : 'Enable', user.status === 'Active' ? 'ban' : 'check', () => toggleUser(user.id), user.status === 'Active' ? 'Disable user' : 'Enable user'), actionIcon('Delete', 'trash', () => deleteUser(user.id), 'Delete user', true)]))]), 'No users match these filters.'))];
}
async function toggleUser(id) {
  const user = collection('users').find((item) => same(item.id, id)); if (!user) return;
  if (user.status === 'Active' && protectedAdmin(user)) { showToast('Keep the current and last active administrator enabled.', 'error'); return; }
  const next = user.status === 'Active' ? 'Disabled' : 'Active';
  if (!await confirmAction(`${next === 'Active' ? 'Enable' : 'Disable'} ${user.name}?`, { title: `${next === 'Active' ? 'Enable' : 'Disable'} user` })) return;
  user.status = next; await commit('User status updated', `${user.name}: ${next}`, 'Account status updated.');
}
async function deleteUser(id) {
  const user = collection('users').find((item) => same(item.id, id)); if (!user) return;
  if (protectedAdmin(user)) { showToast('The current and last active administrator cannot be deleted.', 'error'); return; }
  if (!await confirmAction(`Delete ${user.name}’s user record? Historical orders keep their customer details.`, { title: 'Delete user', danger: true })) return;
  state.users = collection('users').filter((item) => !same(item.id, id)); await commit('User deleted', `${user.name} (${user.email})`, 'User record deleted.');
}
function userForm(id) {
  const user = collection('users').find((item) => same(item.id, id));
  const modal = dialog(user ? 'A little care for their account' : 'Welcome someone new');
  const { form } = editForm(modal, 'user', user ? 'Save user' : 'Add user');
  const name = formField(form, 'Full name', 'name', user?.name || '', { required: true });
  const email = formField(form, 'Email address', 'email', user?.email || '', { type: 'email', required: true });
  const phone = formField(form, 'Philippine mobile number (optional)', 'phone', user?.phone || '', { type: 'tel' });
  name.maxLength = 120; email.maxLength = 254; phone.maxLength = 30;
  const password = formField(form, user ? 'New password (optional)' : 'Password', 'password', '', { type: 'password', required: !user });
  password.autocomplete = 'new-password'; password.minLength = 8; password.maxLength = 72;
  password.parentElement.append(el('small', { class: 'admin-muted' }, user ? 'Leave blank to keep the existing password. Use at least 8 characters, a letter, and a number.' : 'Use at least 8 characters, a letter, and a number.'));
  const role = formField(form, 'Role', 'role', user?.role || 'Customer', { options: user?.role === 'Seller' ? ['Seller'] : ['Customer', 'Administrator'], required: true });
  const status = formField(form, 'Status', 'status', user?.status || 'Active', { options: ['Active', 'Disabled'], required: true });
  if (user?.role === 'Seller') { role.disabled = true; form.querySelector('.ui-form-grid').append(el('p', { class: 'admin-muted admin-form-wide' }, 'Seller access comes from an approved shop application. The seller role is retained for this account.')); }
  if (user && same(user.id, CURRENT_ADMIN_ID)) { role.disabled = true; status.disabled = true; form.querySelector('.ui-form-grid').append(el('p', { class: 'admin-muted admin-form-wide' }, 'The current administrator must remain active.')); }
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); clearFieldErrors(form);
    if (value(name).length < 2) setFieldError(name, 'Enter a name with at least 2 characters.');
    if (!validEmail(value(email))) setFieldError(email, 'Enter a valid email address.');
    else if (collection('users').some((item) => !same(item.id, id) && item.email.toLowerCase() === value(email).toLowerCase())) setFieldError(email, 'This email address is already in use.');
    if (value(phone) && !validPhone(value(phone))) setFieldError(phone, 'Enter 09XXXXXXXXX or +639XXXXXXXXX.');
    const passwordBytes = new TextEncoder().encode(password.value).length;
    if ((!user || password.value) && (passwordBytes < 8 || passwordBytes > 72 || password.value.includes('\0') || !/[A-Za-z]/.test(password.value) || !/\d/.test(password.value))) setFieldError(password, 'Use 8–72 bytes with at least one letter and one number.');
    if (user?.role === 'Administrator' && user.status === 'Active' && (role.value !== 'Administrator' || status.value !== 'Active') && activeAdminCount() <= 1) setFieldError(role, 'Keep at least one active administrator.');
    if (user && same(user.id, CURRENT_ADMIN_ID) && (role.value !== 'Administrator' || status.value !== 'Active')) setFieldError(role, 'Keep the current administrator active.');
    if (invalid(form)) return;
    const updated = { ...(user || {}), id: user?.id ?? idFor('users'), name: value(name), email: value(email), phone: value(phone), role: role.value, status: status.value };
    if (password.value) updated.password = password.value;
    if (user) state.users = collection('users').map((item) => same(item.id, id) ? updated : item); else collection('users').push(updated);
    if (same(updated.id, state.profile?.id)) state.profile = { ...state.profile, name: updated.name, email: updated.email, phone: updated.phone };
    if (await commit(user ? 'User updated' : 'User added', `${updated.name} · ${updated.role}`, 'User details saved.')) { password.value = ''; modal.close(); }
  });
}

function renderLogs() {
  const all = collection('logs');
  const users = [...new Set(all.map((log) => log.user).filter(Boolean))].sort();
  const actions = [...new Set(all.map((log) => log.action).filter(Boolean))].sort();
  const rows = all.filter((log) => (!getFilter('user') || log.user === getFilter('user')) && (!getFilter('action') || log.action === getFilter('action')) && (!getFilter('date') || localDate(log.time) === getFilter('date')) && matchesSearch([log.user || '', log.action || '', log.details || '']));
  return [section('A thoughtful record of every update.', 'Activity records are read-only in this workspace.'), toolbar(filterField('Search activity', 'search'), filterField('Person', 'user', [allOption('All people'), ...users]), filterField('Action', 'action', [allOption('All actions'), ...actions]), filterField('Date', 'date')), el('section', { class: 'ui-card' }, table(['When', 'Person', 'Action', 'Details'], rows.map((log) => [dateText(log.time), log.user || 'Account', titleCase(String(log.action || '').replaceAll('_', ' ').toLowerCase()), el('div', { class: 'admin-log-details' }, log.details || '—')]), 'No activity matches these filters.'))];
}

function renderContent({ preserveToolbar = false, announce = false } = {}) {
  const target = document.getElementById('workspace-content'); if (!target) return;
  const active = document.activeElement;
  const focusedFilter = active?.dataset?.adminFilter;
  let selection = null; try { selection = active?.selectionStart; } catch { /* Select controls have no text cursor. */ }
  const openDisclosures = new Set([...target.querySelectorAll('[data-admin-disclosure][open]')].map((node) => node.dataset.adminDisclosure));
  const renderers = { dashboard: renderDashboard, sellers: renderSellers, orders: renderOrders, issues: renderIssues, products: renderProducts, categories: renderCategories, creators: renderCreators, users: renderUsers, logs: renderLogs, recovery: () => [renderRecovery(state, next => { state = next; })], reviews: () => [renderReviewModeration(state, next => { state = next; })] };
  const children = renderers[view]();
  const previousToolbar = target.querySelector(':scope > .admin-toolbar');
  const toolbarIndex = children.findIndex((node) => node.classList.contains('admin-toolbar'));
  // The native date picker and search cursor must stay connected while results change.
  if (preserveToolbar && previousToolbar && toolbarIndex >= 0) {
    for (const child of [...target.childNodes]) if (child !== previousToolbar) child.remove();
    previousToolbar.before(...children.slice(0, toolbarIndex));
    previousToolbar.after(...children.slice(toolbarIndex + 1));
    previousToolbar.querySelectorAll('[data-admin-filter]').forEach((control) => {
      const value = getFilter(control.dataset.adminFilter);
      if (control.value !== value) control.value = value;
    });
  } else target.replaceChildren(...children);
  target.classList.toggle('admin-filter-refresh', preserveToolbar);
  target.querySelectorAll('[data-admin-disclosure]').forEach((node) => { node.open = openDisclosures.has(node.dataset.adminDisclosure); });
  const invalidRange = Boolean(rangeError());
  target.querySelectorAll('[data-admin-filter="from"], [data-admin-filter="to"]').forEach((control) => {
    if (invalidRange) { control.setAttribute('aria-invalid', 'true'); control.setAttribute('aria-describedby', 'admin-date-error'); }
    else { control.removeAttribute('aria-invalid'); control.removeAttribute('aria-describedby'); }
    const bound = control.dataset.adminFilter === 'from' ? 'max' : 'min';
    const limit = getFilter(control.dataset.adminFilter === 'from' ? 'to' : 'from');
    if (limit) control.setAttribute(bound, limit); else control.removeAttribute(bound);
  });
  if (announce) {
    const announcement = document.getElementById('admin-filter-announcement');
    const summary = target.querySelector('[data-admin-summary]');
    if (announcement) announcement.textContent = rangeError() || (summary ? `${rangeLabel()}. ${summary.lastElementChild.textContent}` : 'Filters updated.');
  }
  if (focusedFilter && !active?.isConnected) {
    const replacement = target.querySelector(`[data-admin-filter="${focusedFilter}"]`); replacement?.focus({ preventScroll: true });
    if (selection != null && replacement?.setSelectionRange) { try { replacement.setSelectionRange(selection, selection); } catch { /* A date input has no selectable text range. */ } }
  }
}

window.addEventListener('popstate', () => { view = viewFromUrl(); restoreFilters(); state = getDemoState(); mount(); });
window.addEventListener('storage', () => { state = getDemoState(); renderContent(); });
mount();
