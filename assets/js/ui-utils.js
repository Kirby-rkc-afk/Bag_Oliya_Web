export function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null) continue;
    if (key === 'text') element.textContent = value;
    else if (key === 'class') element.className = value;
    else if (['hidden', 'disabled', 'checked', 'selected', 'required', 'multiple', 'readOnly'].includes(key)) element[key] = Boolean(value);
    else element.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) if (child != null) element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return element;
}

export const money = (value) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(value) || 0);
const busyButtons = new WeakMap();

// Keep the visible label/width in place while an actual operation is pending.
export async function withButtonBusy(button, task, accessibleLabel = 'Saving changes') {
  if (!(button instanceof HTMLButtonElement)) return task();
  const previous = busyButtons.get(button);
  if (previous) return previous.promise;
  const original = { disabled: button.disabled, busy: button.getAttribute('aria-busy'), label: button.getAttribute('aria-label'), loading: button.classList.contains('is-loading') };
  button.disabled = true;
  button.classList.add('is-loading');
  button.setAttribute('aria-busy', 'true');
  button.setAttribute('aria-label', accessibleLabel);
  const entry = {};
  const result = Promise.resolve().then(task).finally(() => {
    button.disabled = original.disabled;
    button.classList.toggle('is-loading', original.loading);
    if (original.busy == null) button.removeAttribute('aria-busy'); else button.setAttribute('aria-busy', original.busy);
    if (original.label == null) button.removeAttribute('aria-label'); else button.setAttribute('aria-label', original.label);
    if (busyButtons.get(button) === entry) busyButtons.delete(button);
  });
  entry.promise = result;
  busyButtons.set(button, entry);
  return result;
}
let toastTimer;
export function showToast(message, kind = 'success') {
  let toast = document.getElementById('ui-toast');
  if (!toast) { toast = el('div', { id: 'ui-toast', class: 'ui-toast', role: 'status', 'aria-live': 'polite' }); document.body.append(toast); }
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.dataset.kind = kind;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 4000);
}

export function clearFieldErrors(form) {
  form.querySelectorAll('.ui-field-error').forEach((error) => error.remove());
  form.querySelectorAll('[aria-invalid]').forEach((field) => {
    field.removeAttribute('aria-invalid');
    const description = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && !id.startsWith('ui-error-')).join(' ');
    if (description) field.setAttribute('aria-describedby', description); else field.removeAttribute('aria-describedby');
  });
}

export function setFieldError(field, message) {
  if (!field) return;
  const id = `ui-error-${field.form?.id || 'form'}-${field.name || field.id}`;
  document.getElementById(id)?.remove();
  field.setAttribute('aria-invalid', 'true');
  const descriptions = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter((value) => value && !value.startsWith('ui-error-'));
  field.setAttribute('aria-describedby', [...descriptions, id].join(' '));
  (field.closest('.password-control') || field).insertAdjacentElement('afterend', el('span', { class: 'ui-field-error', id, text: message }));
}

export function confirmAction(message, options = {}) {
  const config = typeof options === 'string' ? { title: options } : options;
  const {
    title = 'Please confirm',
    confirmText = 'Yes, continue',
    cancelText = 'Cancel',
    danger = false,
  } = config;

  if (typeof window !== 'undefined' && (window.navigator?.webdriver || window.__BAGOLIYA_NATIVE_CONFIRM__)) {
    return window.confirm(message);
  }

  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof HTMLDialogElement === 'undefined') {
      return resolve(typeof window !== 'undefined' && window.confirm ? window.confirm(message) : true);
    }
    const dialog = el('dialog', { class: 'ui-dialog ui-confirm-dialog', 'aria-labelledby': 'confirm-dialog-title' });
    const closeBtn = el('button', { type: 'button', class: 'ui-close', 'aria-label': 'Close dialog', text: '×' });
    const header = el('div', { class: 'ui-dialog-header' }, el('h2', { id: 'confirm-dialog-title', text: title }), closeBtn);
    const body = el('p', { class: 'ui-confirm-message', text: message });
    const cancelBtn = el('button', { type: 'button', class: 'button button-outline', text: cancelText });
    const confirmBtn = el('button', {
      type: 'button',
      class: `button ${danger ? 'button-primary ui-danger-btn' : 'button-primary'}`,
      text: confirmText,
    });
    const actions = el('div', { class: 'ui-dialog-actions ui-confirm-actions' }, cancelBtn, confirmBtn);
    dialog.append(header, body, actions);

    const closeWith = (result) => {
      dialog.close();
      dialog.remove();
      resolve(result);
    };

    closeBtn.addEventListener('click', () => closeWith(false));
    cancelBtn.addEventListener('click', () => closeWith(false));
    confirmBtn.addEventListener('click', () => closeWith(true));
    dialog.addEventListener('cancel', () => closeWith(false));

    document.body.append(dialog);
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    confirmBtn.focus();
  });
}

export function iconSvg(name, size = 14) {
  const span = el('span', { class: `bo-action-icon bo-icon-${name}`, 'aria-hidden': 'true' });
  const svgs = {
    edit: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`,
    eye: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    'arrow-right': `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    printer: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    download: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    check: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    package: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
    truck: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
    'log-out': `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
    star: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    ban: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
    user: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    store: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  };
  span.innerHTML = svgs[name] || '';
  return span;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename, headers, rows, options = {}) {
  const escapeCell = (cell) => `"${String(cell == null ? '' : cell).replace(/"/g, '""')}"`;
  const lines = [];
  if (Array.isArray(options.preamble) && options.preamble.length) {
    options.preamble.forEach((row) => lines.push(row.map(escapeCell).join(',')));
    lines.push('');
  }
  lines.push(headers.map(escapeCell).join(','));
  rows.forEach((row) => lines.push(row.map(escapeCell).join(',')));
  if (Array.isArray(options.totals) && options.totals.length) {
    lines.push(options.totals.map(escapeCell).join(','));
  }
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

function buildCorporateStatementHtml({ title, subtitle = '', preparedFor = '', period = 'All recorded dates', summary = [], partnerRows = [], headers = [], rows = [], totals = [] }) {
  const esc = (val) => String(val == null ? '' : val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const colSpan = Math.max(headers.length, 6);
  const generatedAt = new Date().toLocaleString('en-PH', { dateStyle: 'long', timeStyle: 'short' });
  const summaryHtml = summary.length ? `
    <tr><td colspan="${colSpan}" style="height:10px;"></td></tr>
    <tr><td colspan="${colSpan}" style="background:#EFE7DC;color:#4A2F23;font-weight:bold;font-size:11pt;padding:8px 12px;border:1px solid #D5C7B8;">EXECUTIVE FINANCIAL SUMMARY (10% PLATFORM COMMISSION · 90% ARTISAN PAYOUT)</td></tr>
    <tr>
      ${summary.map(([label, value, note]) => `<td colspan="2" style="background:#FBF8F3;border:1px solid #D5C7B8;padding:10px 12px;vertical-align:top;">
        <div style="font-size:8.5pt;color:#786B5E;text-transform:uppercase;">${esc(label)}</div>
        <div style="font-size:13pt;font-weight:bold;color:#4A2F23;margin:4px 0;">${esc(value)}</div>
        <div style="font-size:8.5pt;color:#6E6257;">${esc(note || '')}</div>
      </td>`).join('')}
    </tr>` : '';

  const partnerHtml = partnerRows.length ? `
    <tr><td colspan="${colSpan}" style="height:12px;"></td></tr>
    <tr><td colspan="${colSpan}" style="background:#EFE7DC;color:#4A2F23;font-weight:bold;font-size:11pt;padding:8px 12px;border:1px solid #D5C7B8;">PARTNER SHOP SETTLEMENT &amp; PAYOUT BREAKDOWN</td></tr>
    <tr>
      ${['Partner Shop', 'Artisan Owner', 'Active Pieces', 'Units Sold', 'Gross Sales (GMV)', 'BAG’Oliya Fee (10%)', 'Net Shop Payout (90%)', 'Delivered Payout Ready', 'Cancelled Lines'].map((h) => `<th style="background:#5C3D2E;color:#FFFFFF;font-weight:bold;font-size:9.5pt;padding:8px 10px;border:1px solid #4A2F23;text-align:left;">${esc(h)}</th>`).join('')}
    </tr>
    ${partnerRows.map((r, idx) => `<tr>${r.map((cell, cIdx) => `<td style="background:${idx % 2 === 0 ? '#FFFFFF' : '#FBF8F3'};padding:7px 10px;border:1px solid #E2D9CE;font-size:9.5pt;${cIdx >= 2 ? 'text-align:right;' : ''}">${esc(cell)}</td>`).join('')}</tr>`).join('')}
  ` : '';

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
  <head><meta charset="UTF-8"><title>${esc(title)}</title>
  <style>@page { size: landscape; margin: 12mm; } body { font-family: Calibri, Arial, sans-serif; color: #2B2118; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }</style>
  <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>BAG Oliya Report</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head>
  <body style="font-family:Calibri,Arial,sans-serif;color:#2B2118;">
    <table cellspacing="0" cellpadding="0" style="border-collapse:collapse;width:100%;">
      <tr>
        <td colspan="${colSpan}" style="background:#4A2F23;color:#FBF8F3;padding:16px 18px;border:1px solid #4A2F23;">
          <div style="font-size:9pt;letter-spacing:1.5px;text-transform:uppercase;color:#DFCBB5;">BAG’OLIYA HANDCRAFTED MARKETPLACE · ENTERPRISE FINANCIAL STATEMENT</div>
          <div style="font-size:16pt;font-weight:bold;margin-top:4px;font-family:Georgia,serif;">${esc(title)}</div>
          ${subtitle ? `<div style="font-size:10pt;color:#EFE7DC;margin-top:2px;">${esc(subtitle)}</div>` : ''}
        </td>
      </tr>
      <tr>
        <td colspan="${colSpan}" style="background:#F7F2EA;color:#4A2F23;padding:8px 14px;border:1px solid #D5C7B8;font-size:9.5pt;">
          <strong>Prepared For:</strong> ${esc(preparedFor || 'BAG’Oliya Management')} &nbsp;|&nbsp;
          <strong>Reporting Period:</strong> ${esc(period)} &nbsp;|&nbsp;
          <strong>Generated On:</strong> ${esc(generatedAt)}
        </td>
      </tr>
      ${summaryHtml}
      ${partnerHtml}
      <tr><td colspan="${colSpan}" style="height:12px;"></td></tr>
      <tr><td colspan="${colSpan}" style="background:#EFE7DC;color:#4A2F23;font-weight:bold;font-size:11pt;padding:8px 12px;border:1px solid #D5C7B8;">ITEMIZED ORDER &amp; EARNINGS LEDGER</td></tr>
      <tr>
        ${headers.map((h) => `<th style="background:#4A2F23;color:#FFFFFF;font-weight:bold;font-size:9.5pt;padding:8px 10px;border:1px solid #3A2319;text-align:left;">${esc(h)}</th>`).join('')}
      </tr>
      ${rows.length ? rows.map((row, rIdx) => `<tr>${row.map((cell) => {
        const isMoney = typeof cell === 'string' && cell.startsWith('₱');
        const isNum = typeof cell === 'number';
        return `<td style="background:${rIdx % 2 === 0 ? '#FFFFFF' : '#FBF8F3'};padding:7px 10px;border:1px solid #E2D9CE;font-size:9.5pt;${isMoney || isNum ? 'text-align:right;' : ''}">${esc(cell)}</td>`;
      }).join('')}</tr>`).join('') : `<tr><td colspan="${colSpan}" style="padding:14px;text-align:center;color:#786B5E;border:1px solid #E2D9CE;">No order lines recorded in this period.</td></tr>`}
      ${totals.length ? `<tr>${totals.map((cell) => `<td style="background:#EFE7DC;color:#4A2F23;font-weight:bold;padding:9px 10px;border:1px solid #C5B4A2;font-size:10pt;${String(cell).startsWith('₱') || typeof cell === 'number' ? 'text-align:right;' : ''}">${esc(cell)}</td>`).join('')}</tr>` : ''}
      <tr><td colspan="${colSpan}" style="padding:10px 4px;font-size:8.5pt;color:#786B5E;">Official system-generated statement from BAG’Oliya Handcrafted Marketplace. Cancelled items are excluded from Gross Sales, Commission, and Net Payout totals.</td></tr>
    </table>
  </body></html>`;
}

export function downloadExcelReport(config) {
  const html = buildCorporateStatementHtml(config);
  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const filename = config.filename || 'bagoliya-report.xls';
  triggerBlobDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
}

function pdfCleanText(val) {
  return String(val == null ? '' : val)
    .replace(/₱/g, 'PHP ')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, '-')
    .replace(/·/g, '|')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function pdfTruncate(val, maxChars) {
  const raw = String(val == null ? '' : val)
    .replace(/₱/g, 'PHP ')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, '-')
    .replace(/·/g, '|')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7E]/g, '');
  const clipped = raw.length > maxChars ? `${raw.slice(0, Math.max(1, maxChars - 2))}..` : raw;
  return clipped.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function downloadPdfReport({ filename = 'bagoliya-report.pdf', title = 'Financial Statement', subtitle = '', preparedFor = '', period = 'All recorded dates', summary = [], partnerRows = [], headers = [], rows = [], totals = [] }) {
  const W = 842;
  const H = 595;
  const M = 28;
  const usableW = W - M * 2;
  const generatedAt = new Date().toLocaleString('en-PH', { dateStyle: 'long', timeStyle: 'short' });
  const pages = [];
  let cmds = [];
  let y = H - M;

  const rectFill = (x, yTop, w, h, r, g, b) => cmds.push(`${r} ${g} ${b} rg ${x.toFixed(1)} ${(yTop - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  const rectStroke = (x, yTop, w, h, r, g, b, lw = 0.5) => cmds.push(`${lw} w ${r} ${g} ${b} RG ${x.toFixed(1)} ${(yTop - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
  const textAt = (x, yBase, str, font = 'F1', size = 8.5, r = 0.17, g = 0.13, b = 0.09) => {
    cmds.push(`BT /${font} ${size} Tf ${r} ${g} ${b} rg 1 0 0 1 ${x.toFixed(1)} ${yBase.toFixed(1)} Tm (${str}) Tj ET`);
  };

  const startPage = (isContinuation = false) => {
    if (cmds.length) pages.push(cmds.join('\n'));
    cmds = [];
    y = H - M;
    rectFill(M, y, usableW, isContinuation ? 34 : 54, 0.29, 0.184, 0.137);
    textAt(M + 12, y - 14, pdfCleanText("BAG'OLIYA HANDCRAFTED MARKETPLACE | OFFICIAL FINANCIAL STATEMENT"), 'F2', 7.5, 0.87, 0.8, 0.71);
    textAt(M + 12, y - 31, pdfTruncate(title + (isContinuation ? ' (Continued)' : ''), 95), 'F3', isContinuation ? 12 : 14, 0.98, 0.97, 0.95);
    if (!isContinuation && subtitle) {
      textAt(M + 12, y - 45, pdfTruncate(subtitle, 115), 'F1', 8, 0.94, 0.91, 0.86);
    }
    y -= isContinuation ? 34 : 54;
    rectFill(M, y, usableW, 20, 0.969, 0.949, 0.918);
    rectStroke(M, y, usableW, 20, 0.835, 0.78, 0.722);
    const metaLine = `Prepared For: ${preparedFor || "BAG'Oliya Management"}   |   Period: ${period}   |   Generated: ${generatedAt}`;
    textAt(M + 10, y - 13, pdfTruncate(metaLine, 125), 'F1', 8, 0.29, 0.184, 0.137);
    y -= 28;
  };

  const ensureSpace = (needed) => {
    if (y - needed < M + 22) startPage(true);
  };

  startPage(false);

  if (summary.length) {
    ensureSpace(68);
    rectFill(M, y, usableW, 18, 0.937, 0.906, 0.863);
    rectStroke(M, y, usableW, 18, 0.835, 0.78, 0.722);
    textAt(M + 8, y - 12, pdfCleanText('EXECUTIVE FINANCIAL SUMMARY (10% PLATFORM COMMISSION | 90% ARTISAN PAYOUT)'), 'F2', 8.5, 0.29, 0.184, 0.137);
    y -= 18;
    const cardW = usableW / summary.length;
    summary.forEach(([label, val, note], idx) => {
      const cx = M + idx * cardW;
      rectFill(cx, y, cardW, 44, 0.984, 0.973, 0.953);
      rectStroke(cx, y, cardW, 44, 0.835, 0.78, 0.722);
      textAt(cx + 8, y - 12, pdfTruncate(String(label).toUpperCase(), 32), 'F2', 7, 0.47, 0.42, 0.37);
      textAt(cx + 8, y - 27, pdfTruncate(val, 26), 'F2', 11.5, 0.29, 0.184, 0.137);
      textAt(cx + 8, y - 38, pdfTruncate(note || '', 36), 'F1', 7, 0.43, 0.38, 0.34);
    });
    y -= 54;
  }

  const drawTable = (sectionTitle, tblHeaders, tblRows, tblTotals = []) => {
    if (!tblHeaders.length) return;
    ensureSpace(56);
    rectFill(M, y, usableW, 18, 0.937, 0.906, 0.863);
    rectStroke(M, y, usableW, 18, 0.835, 0.78, 0.722);
    textAt(M + 8, y - 12, pdfCleanText(sectionTitle), 'F2', 8.5, 0.29, 0.184, 0.137);
    y -= 18;

    const weights = tblHeaders.map((h) => {
      const lower = String(h).toLowerCase();
      if (lower.includes('qty') || lower === 'active pieces' || lower === 'units sold' || lower === 'cancelled lines') return 0.65;
      if (lower.includes('piece') || lower.includes('shop') || lower.includes('customer') || lower.includes('reference')) return 1.35;
      return 1;
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const colWidths = weights.map((w) => (w / totalWeight) * usableW);

    const drawHeaderRow = () => {
      let cx = M;
      rectFill(M, y, usableW, 18, 0.29, 0.184, 0.137);
      tblHeaders.forEach((h, i) => {
        const maxC = Math.max(4, Math.floor(colWidths[i] / 4.2));
        textAt(cx + 4, y - 12, pdfTruncate(h, maxC), 'F2', 7.2, 1, 1, 1);
        cx += colWidths[i];
      });
      y -= 18;
    };

    drawHeaderRow();

    if (!tblRows.length) {
      rectFill(M, y, usableW, 20, 1, 1, 1);
      rectStroke(M, y, usableW, 20, 0.886, 0.851, 0.808);
      textAt(M + 10, y - 13, 'No order lines recorded in this period.', 'F1', 8, 0.47, 0.42, 0.37);
      y -= 20;
    } else {
      tblRows.forEach((row, rIdx) => {
        if (y - 17 < M + 22) {
          startPage(true);
          drawHeaderRow();
        }
        const bg = rIdx % 2 === 0 ? [1, 1, 1] : [0.984, 0.973, 0.953];
        rectFill(M, y, usableW, 16, bg[0], bg[1], bg[2]);
        rectStroke(M, y, usableW, 16, 0.886, 0.851, 0.808, 0.35);
        let cx = M;
        row.forEach((cell, cIdx) => {
          const w = colWidths[cIdx] || 50;
          const maxC = Math.max(4, Math.floor(w / 4.1));
          textAt(cx + 4, y - 11, pdfTruncate(cell, maxC), 'F1', 7.2, 0.17, 0.13, 0.09);
          cx += w;
        });
        y -= 16;
      });
    }

    if (tblTotals.length) {
      if (y - 18 < M + 22) startPage(true);
      rectFill(M, y, usableW, 18, 0.937, 0.906, 0.863);
      rectStroke(M, y, usableW, 18, 0.77, 0.7, 0.63, 0.6);
      let cx = M;
      tblTotals.forEach((cell, cIdx) => {
        const w = colWidths[cIdx] || 50;
        const maxC = Math.max(4, Math.floor(w / 4.1));
        textAt(cx + 4, y - 12, pdfTruncate(cell, maxC), 'F2', 7.4, 0.29, 0.184, 0.137);
        cx += w;
      });
      y -= 18;
    }
    y -= 10;
  };

  if (partnerRows.length) {
    drawTable(
      'PARTNER SHOP SETTLEMENT & PAYOUT BREAKDOWN',
      ['Partner Shop', 'Artisan Owner', 'Active Pieces', 'Units Sold', 'Gross Sales (GMV)', "BAG'Oliya Fee (10%)", 'Net Payout (90%)', 'Delivered Ready', 'Cancelled'],
      partnerRows,
    );
  }

  drawTable('ITEMIZED ORDER & EARNINGS LEDGER', headers, rows, totals);

  textAt(M, Math.max(M + 6, y - 4), pdfCleanText("Official system-generated statement from BAG'Oliya Handcrafted Marketplace. Cancelled items are excluded from Gross Sales, Commission, and Net Payout totals."), 'F1', 7.2, 0.47, 0.42, 0.37);
  pages.push(cmds.join('\n'));

  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj('');
  const pagesId = addObj('');
  const font1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const font2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const font3Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');

  const pageIds = pages.map((stream) => {
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    return addObj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${font1Id} 0 R /F2 ${font2Id} 0 R /F3 ${font3Id} 0 R >> >> /Contents ${contentId} 0 R >>`);
  });

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, idx) => {
    offsets.push(pdf.length);
    pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const cleanName = String(filename || 'bagoliya-report').replace(/\.(xls|csv|pdf)$/i, '') + '.pdf';
  triggerBlobDownload(blob, cleanName);
}

export function printCorporateReport(config) {
  downloadPdfReport(config);
}

let exportDocListenerAttached = false;
export function createExportDropdown(onSelectFormat, label = 'Export') {
  if (!exportDocListenerAttached && typeof document !== 'undefined') {
    exportDocListenerAttached = true;
    document.addEventListener('click', (e) => {
      document.querySelectorAll('.export-dropdown-menu:not([hidden])').forEach((menu) => {
        const wrapper = menu.closest('.export-dropdown');
        if (wrapper && !wrapper.contains(e.target)) {
          menu.hidden = true;
          wrapper.querySelector('.export-dropdown-btn')?.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  const btn = el('button', {
    type: 'button',
    class: 'button button-outline export-dropdown-btn',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
    title: 'Export financial report in Excel, CSV, or PDF format',
  }, iconSvg('download'), el('span', { text: label }), el('span', { class: 'export-dropdown-caret', 'aria-hidden': 'true', text: '▾' }));

  const options = [
    ['xls', 'Excel Workbook (.xls)', 'Styled corporate financial ledger'],
    ['csv', 'CSV Spreadsheet (.csv)', 'Humanized comma-separated table'],
    ['pdf', 'PDF Document (.pdf)', 'Official printable PDF financial statement'],
  ];

  const menu = el('div', { class: 'export-dropdown-menu', role: 'menu', hidden: true },
    ...options.map(([format, titleText, subText]) => {
      const item = el('button', { type: 'button', class: 'export-dropdown-item', role: 'menuitem' },
        el('strong', { text: titleText }),
        el('small', { text: subText }),
      );
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        onSelectFormat(format);
      });
      return item;
    }),
  );

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = menu.hidden;
    document.querySelectorAll('.export-dropdown-menu:not([hidden])').forEach((m) => {
      m.hidden = true;
      m.closest('.export-dropdown')?.querySelector('.export-dropdown-btn')?.setAttribute('aria-expanded', 'false');
    });
    menu.hidden = !willOpen;
    btn.setAttribute('aria-expanded', String(willOpen));
  });

  return el('div', { class: 'export-dropdown' }, btn, menu);
}

function notifStorageKey(state, roleOverride = '') {
  const userId = state?.session?.userId ?? state?.profile?.id ?? 1;
  const role = roleOverride || state?.session?.role || 'Customer';
  return `bagoliya:read-notifs:v2:${role}:${userId}`;
}

export function getLocalReadNotifIds(state, roleOverride = '') {
  try {
    return new Set(JSON.parse(localStorage.getItem(notifStorageKey(state, roleOverride)) || '[]'));
  } catch {
    return new Set();
  }
}

export function markLocalNotifIdsRead(state, ids, roleOverride = '') {
  try {
    const key = notifStorageKey(state, roleOverride);
    const set = getLocalReadNotifIds(state, roleOverride);
    ids.forEach((id) => set.add(String(id)));
    localStorage.setItem(key, JSON.stringify([...set]));
    window.dispatchEvent(new StorageEvent('storage', { key: 'bagoliya:workspace:v1' }));
  } catch {}
}

export function formatNotificationTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
}

export function getLiveNotifications(state, { roleOverride = '', sellerIdOverride = '' } = {}) {
  if (!state) return [];
  const role = roleOverride || state.session?.role || 'Customer';
  const isAdmin = role === 'Administrator' || role === 'Admin';
  const isSeller = role === 'Seller';
  const userId = state.session?.userId ?? state.profile?.id ?? 1;
  const creator = (state.creators || []).find((c) => (sellerIdOverride && String(c.sellerId) === String(sellerIdOverride)) || (c.userId != null && String(c.userId) === String(userId)));
  const sellerId = sellerIdOverride || creator?.sellerId || 'seller-1';
  const readSet = getLocalReadNotifIds(state, role);
  const items = [];
  const seenDbKeys = new Set();

  for (const n of state.notifications || []) {
    const id = `db-${n.id}`;
    if (n.orderId && n.itemId && n.status) seenDbKeys.add(`${n.orderId}:${n.itemId}:${n.status}`);
    items.push({
      id,
      dbId: n.id,
      orderId: n.orderId,
      title: n.title || 'Delivery update',
      message: n.message || '',
      createdAt: n.createdAt || '',
      read: Boolean(n.readAt) || readSet.has(id),
      href: n.orderId ? (isAdmin ? 'admin.php?view=orders' : isSeller ? `seller.php?view=orders&id=${encodeURIComponent(n.orderId)}` : `orders.php?id=${encodeURIComponent(n.orderId)}`) : 'orders.php',
      actionLabel: 'View order →',
    });
  }

  if (isAdmin) {
    for (const app of (state.applications || []).filter((a) => !a.deletedAt && a.status === 'Pending')) {
      const id = `app-${app.id}`;
      items.push({
        id,
        title: `New seller application · ${app.shopName}`,
        message: `${app.name} submitted an application for "${app.shopName}".`,
        createdAt: app.submittedAt || app.applied || '',
        read: readSet.has(id),
        href: 'admin.php?view=sellers&status=Pending',
        actionLabel: 'Review application →',
      });
    }
    for (const issue of (state.issues || []).filter((i) => !i.deletedAt && i.status !== 'Resolved')) {
      const id = `issue-${issue.id}`;
      items.push({
        id,
        title: `${issue.type} · ${issue.orderId}`,
        message: issue.description || 'Customer reported an order issue.',
        createdAt: issue.createdAt || '',
        read: readSet.has(id),
        href: 'admin.php?view=issues&status=Open',
        actionLabel: 'Review issue →',
      });
    }
    for (const req of (state.recoveryRequests || []).filter((r) => r.status === 'Pending')) {
      const id = `recovery-${req.id}`;
      items.push({
        id,
        title: `Password recovery · ${req.name || req.email || 'Account'}`,
        message: `Account recovery verification requested (${req.email || 'user'}).`,
        createdAt: req.createdAt || req.requestedAt || '',
        read: readSet.has(id),
        href: 'admin.php?view=recovery&status=Pending',
        actionLabel: 'Open recovery queue →',
      });
    }
  } else if (isSeller) {
    for (const issue of (state.issues || []).filter((i) => !i.deletedAt && String(i.sellerId) === String(sellerId) && i.status !== 'Resolved')) {
      const latestReply = (issue.responses || []).at(-1);
      const id = `issue-${issue.id}-${latestReply?.id || 'open'}`;
      items.push({
        id,
        title: `Customer message · ${issue.orderId} (${issue.type})`,
        message: latestReply ? `${latestReply.authorName}: "${latestReply.message}"` : `"${issue.description}"`,
        createdAt: latestReply?.createdAt || issue.createdAt || '',
        read: readSet.has(id),
        href: `seller.php?view=issues&id=${encodeURIComponent(issue.id)}`,
        actionLabel: 'Reply to customer →',
      });
    }
    for (const order of state.orders || []) {
      const sellerItems = (order.items || []).filter((item) => String(item.sellerId) === String(sellerId) && ['Pending', 'Packed'].includes(item.status));
      if (!sellerItems.length) continue;
      const id = `order-${order.id}-${sellerItems.map((i) => i.status).join('-')}`;
      const summary = sellerItems.map((i) => `${i.quantity}× ${i.name} (${i.status})`).join(', ');
      items.push({
        id,
        title: `Order ${order.id} · ${order.customer?.name || 'Customer'}`,
        message: `${summary} — awaiting fulfillment update.`,
        createdAt: order.createdAt || order.date || '',
        read: readSet.has(id),
        href: `seller.php?view=orders&id=${encodeURIComponent(order.id)}`,
        actionLabel: 'Manage order →',
      });
    }
  } else {
    const statusTitles = {
      Packed: 'Your bag is packed',
      Shipped: 'Your bag has shipped',
      Delivered: 'Your bag was delivered',
      Cancelled: 'Order item cancelled',
      Pending: 'Order placed · Awaiting packing',
    };
    for (const order of (state.orders || []).filter((o) => String(o.customerId) === String(userId))) {
      for (const item of order.items || []) {
        const status = item.status || 'Pending';
        const itemId = item.id || `${order.id}-${item.productId}`;
        if (seenDbKeys.has(`${order.id}:${itemId}:${status}`)) continue;
        const id = `cust-order-${order.id}-${itemId}-${status}`;
        items.push({
          id,
          orderId: order.id,
          title: `${statusTitles[status] || 'Order update'} · ${order.id}`,
          message: `${item.name} (${item.quantity}×) in order ${order.id} is currently ${status}.`,
          createdAt: order.createdAt || order.date || '',
          read: readSet.has(id),
          href: `orders.php?id=${encodeURIComponent(order.id)}`,
          actionLabel: 'View order →',
        });
      }
    }
    for (const issue of (state.issues || []).filter((i) => !i.deletedAt && String(i.customerId) === String(userId))) {
      if (issue.status === 'Resolved') {
        const id = `cust-issue-resolved-${issue.id}`;
        items.push({
          id,
          orderId: issue.orderId,
          title: `Issue resolved · ${issue.orderId} (${issue.type})`,
          message: issue.resolutionNote ? `Admin resolution: "${issue.resolutionNote}"` : `Your reported issue on ${issue.orderId} has been resolved.`,
          createdAt: issue.resolvedAt || issue.createdAt || '',
          read: readSet.has(id),
          href: `orders.php?id=${encodeURIComponent(issue.orderId)}`,
          actionLabel: 'View order →',
        });
      } else if ((issue.responses || []).length > 0) {
        const latest = issue.responses.at(-1);
        const id = `cust-issue-reply-${issue.id}-${latest.id || issue.responses.length}`;
        items.push({
          id,
          orderId: issue.orderId,
          title: `Seller replied · ${issue.orderId} (${issue.type})`,
          message: `${latest.authorName || 'Seller'}: "${latest.message}"`,
          createdAt: latest.createdAt || issue.createdAt || '',
          read: readSet.has(id),
          href: `orders.php?id=${encodeURIComponent(issue.orderId)}`,
          actionLabel: 'View reply →',
        });
      }
    }
    for (const app of (state.applications || []).filter((a) => !a.deletedAt && String(a.userId) === String(userId))) {
      const id = `cust-app-${app.id}-${app.status}`;
      items.push({
        id,
        title: `Seller application ${app.status} · ${app.shopName}`,
        message: app.status === 'Approved'
          ? `Your artisan shop "${app.shopName}" has been approved!`
          : app.status === 'Rejected'
          ? `Update on "${app.shopName}": ${app.reason || 'Please review application feedback.'}`
          : `Your seller application for "${app.shopName}" is currently ${app.status}.`,
        createdAt: app.submittedAt || app.applied || '',
        read: readSet.has(id),
        href: 'seller-application.php',
        actionLabel: 'View application →',
      });
    }
  }

  return items.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}

const PH_LOCATIONS = [
  // NCR — Metro Manila
  ['NCR', 'Metro Manila', 'Caloocan City', '1400'],
  ['NCR', 'Metro Manila', 'Las Piñas City', '1740'],
  ['NCR', 'Metro Manila', 'Makati City', '1200'],
  ['NCR', 'Metro Manila', 'Malabon City', '1470'],
  ['NCR', 'Metro Manila', 'Mandaluyong City', '1550'],
  ['NCR', 'Metro Manila', 'Manila', '1000'],
  ['NCR', 'Metro Manila', 'Marikina City', '1800'],
  ['NCR', 'Metro Manila', 'Muntinlupa City', '1770'],
  ['NCR', 'Metro Manila', 'Navotas City', '1485'],
  ['NCR', 'Metro Manila', 'Parañaque City', '1700'],
  ['NCR', 'Metro Manila', 'Pasay City', '1300'],
  ['NCR', 'Metro Manila', 'Pasig City', '1600'],
  ['NCR', 'Metro Manila', 'Pateros', '1620'],
  ['NCR', 'Metro Manila', 'Quezon City', '1100'],
  ['NCR', 'Metro Manila', 'San Juan City', '1500'],
  ['NCR', 'Metro Manila', 'Taguig City', '1630'],
  ['NCR', 'Metro Manila', 'Valenzuela City', '1440'],
  // Luzon
  ['Luzon', 'Albay', 'Legazpi City', '4500'],
  ['Luzon', 'Albay', 'Daraga', '4501'],
  ['Luzon', 'Albay', 'Tabaco City', '4511'],
  ['Luzon', 'Albay', 'Ligao City', '4504'],
  ['Luzon', 'Batangas', 'Batangas City', '4200'],
  ['Luzon', 'Batangas', 'Lipa City', '4217'],
  ['Luzon', 'Batangas', 'Tanauan City', '4232'],
  ['Luzon', 'Batangas', 'Sto. Tomas City', '4234'],
  ['Luzon', 'Benguet', 'Baguio City', '2600'],
  ['Luzon', 'Benguet', 'La Trinidad', '2601'],
  ['Luzon', 'Bulacan', 'Malolos City', '3000'],
  ['Luzon', 'Bulacan', 'Meycauayan City', '3020'],
  ['Luzon', 'Bulacan', 'San Jose del Monte City', '3023'],
  ['Luzon', 'Bulacan', 'Marilao', '3019'],
  ['Luzon', 'Bulacan', 'Bocaue', '3018'],
  ['Luzon', 'Camarines Sur', 'Naga City', '4400'],
  ['Luzon', 'Camarines Sur', 'Iriga City', '4431'],
  ['Luzon', 'Camarines Sur', 'Pili', '4418'],
  ['Luzon', 'Cavite', 'Bacoor City', '4102'],
  ['Luzon', 'Cavite', 'Cavite City', '4100'],
  ['Luzon', 'Cavite', 'Dasmariñas City', '4114'],
  ['Luzon', 'Cavite', 'General Trias City', '4107'],
  ['Luzon', 'Cavite', 'Imus City', '4103'],
  ['Luzon', 'Cavite', 'Tagaytay City', '4120'],
  ['Luzon', 'Cavite', 'Silang', '4118'],
  ['Luzon', 'Ilocos Norte', 'Laoag City', '2900'],
  ['Luzon', 'Ilocos Norte', 'Batac City', '2906'],
  ['Luzon', 'Ilocos Sur', 'Vigan City', '2700'],
  ['Luzon', 'Ilocos Sur', 'Candon City', '2710'],
  ['Luzon', 'La Union', 'San Fernando City', '2500'],
  ['Luzon', 'La Union', 'Bauang', '2501'],
  ['Luzon', 'Laguna', 'Biñan City', '4024'],
  ['Luzon', 'Laguna', 'Cabuyao City', '4025'],
  ['Luzon', 'Laguna', 'Calamba City', '4027'],
  ['Luzon', 'Laguna', 'San Pablo City', '4000'],
  ['Luzon', 'Laguna', 'San Pedro City', '4023'],
  ['Luzon', 'Laguna', 'Santa Rosa City', '4026'],
  ['Luzon', 'Laguna', 'Los Baños', '4030'],
  ['Luzon', 'Nueva Ecija', 'Cabanatuan City', '3100'],
  ['Luzon', 'Nueva Ecija', 'Gapan City', '3105'],
  ['Luzon', 'Pampanga', 'Angeles City', '2009'],
  ['Luzon', 'Pampanga', 'San Fernando City', '2000'],
  ['Luzon', 'Pampanga', 'Mabalacat City', '2010'],
  ['Luzon', 'Pangasinan', 'Dagupan City', '2400'],
  ['Luzon', 'Pangasinan', 'San Carlos City', '2420'],
  ['Luzon', 'Pangasinan', 'Urdaneta City', '2428'],
  ['Luzon', 'Quezon', 'Lucena City', '4301'],
  ['Luzon', 'Quezon', 'Tayabas City', '4327'],
  ['Luzon', 'Rizal', 'Antipolo City', '1870'],
  ['Luzon', 'Rizal', 'Cainta', '1900'],
  ['Luzon', 'Rizal', 'Taytay', '1920'],
  ['Luzon', 'Rizal', 'Binangonan', '1940'],
  ['Luzon', 'Tarlac', 'Tarlac City', '2300'],
  ['Luzon', 'Zambales', 'Olongapo City', '2200'],
  ['Luzon', 'Zambales', 'Subic', '2209'],
  // Visayas
  ['Visayas', 'Aklan', 'Kalibo', '5600'],
  ['Visayas', 'Aklan', 'Malay (Boracay)', '5608'],
  ['Visayas', 'Bohol', 'Tagbilaran City', '6300'],
  ['Visayas', 'Bohol', 'Panglao', '6340'],
  ['Visayas', 'Capiz', 'Roxas City', '5800'],
  ['Visayas', 'Cebu', 'Cebu City', '6000'],
  ['Visayas', 'Cebu', 'Lapu-Lapu City', '6015'],
  ['Visayas', 'Cebu', 'Mandaue City', '6014'],
  ['Visayas', 'Cebu', 'Talisay City', '6045'],
  ['Visayas', 'Iloilo', 'Iloilo City', '5000'],
  ['Visayas', 'Iloilo', 'Oton', '5020'],
  ['Visayas', 'Iloilo', 'Pavia', '5001'],
  ['Visayas', 'Leyte', 'Tacloban City', '6500'],
  ['Visayas', 'Leyte', 'Ormoc City', '6541'],
  ['Visayas', 'Negros Occidental', 'Bacolod City', '6100'],
  ['Visayas', 'Negros Occidental', 'Silay City', '6116'],
  ['Visayas', 'Negros Occidental', 'Talisay City', '6115'],
  ['Visayas', 'Negros Oriental', 'Dumaguete City', '6200'],
  // Mindanao
  ['Mindanao', 'Agusan del Norte', 'Butuan City', '8600'],
  ['Mindanao', 'Bukidnon', 'Malaybalay City', '8700'],
  ['Mindanao', 'Bukidnon', 'Valencia City', '8709'],
  ['Mindanao', 'Davao del Norte', 'Tagum City', '8100'],
  ['Mindanao', 'Davao del Norte', 'Panabo City', '8105'],
  ['Mindanao', 'Davao del Sur', 'Davao City', '8000'],
  ['Mindanao', 'Davao del Sur', 'Digos City', '8002'],
  ['Mindanao', 'Misamis Oriental', 'Cagayan de Oro City', '9000'],
  ['Mindanao', 'South Cotabato', 'General Santos City', '9500'],
  ['Mindanao', 'South Cotabato', 'Koronadal City', '9506'],
  ['Mindanao', 'Zamboanga del Sur', 'Zamboanga City', '7000'],
  ['Mindanao', 'Zamboanga del Sur', 'Pagadian City', '7016'],
];

export function extractPhSubscriber10(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('6309')) digits = digits.slice(3);
  else if (digits.startsWith('639')) digits = digits.slice(2);
  else if (digits.startsWith('09')) digits = digits.slice(1);
  else if (digits.startsWith('0') && digits.length > 1) digits = digits.slice(1);
  return digits.slice(0, 10);
}

export function formatGcashInput(raw) {
  const sub = extractPhSubscriber10(raw);
  if (sub.length <= 3) return sub;
  if (sub.length <= 6) return `${sub.slice(0, 3)} ${sub.slice(3)}`;
  return `${sub.slice(0, 3)} ${sub.slice(3, 6)} ${sub.slice(6, 10)}`;
}

export function formatPhMobileInput(raw) {
  const sub = extractPhSubscriber10(raw);
  return sub ? `0${sub}` : '';
}

export function formatPhMobileDisplay(raw) {
  const sub = extractPhSubscriber10(raw);
  if (!sub) return '';
  return `+63 ${formatGcashInput(sub)}`;
}

export function validatePhMobile(raw) {
  const sub = extractPhSubscriber10(raw);
  if (!sub) return { valid: false, message: 'Enter your 10-digit mobile number after +63 (e.g. 917 123 4567).' };
  if (!sub.startsWith('9')) return { valid: false, message: 'Philippine mobile numbers must start with 9 after +63 (e.g. +63 917 123 4567).' };
  if (sub.length >= 3) {
    const prefix = Number(sub.slice(0, 3));
    if (prefix < 905 || prefix > 999) {
      return { valid: false, message: `Invalid PH mobile prefix (+63 ${sub.slice(0, 3)}). Use 905–999.` };
    }
  }
  if (sub.length < 10) {
    return { valid: false, incomplete: true, message: `Enter ${10 - sub.length} more digit${10 - sub.length === 1 ? '' : 's'} (${sub.length}/10 digits)` };
  }
  if (/^9(\d)\1{8}$/.test(sub)) {
    return { valid: false, message: 'Enter a real Philippine mobile number (repeating digits are not valid).' };
  }
  const formatted = `+63 ${formatGcashInput(sub)}`;
  return { valid: true, normalized: `0${sub}`, e164: `+63${sub}`, formatted, message: `✓ Valid PH Mobile · ${formatted}` };
}

export function resetFormValidationHints(form) {
  if (!form) return;
  form.querySelectorAll('[data-bo-live-hint]').forEach((node) => { node.hidden = true; });
  form.querySelectorAll('[data-bo-otp-box]').forEach((node) => { node.hidden = true; });
}

export function enhancePhoneField(form) {
  if (!form || form.dataset.phoneEnhanced === '1') return;
  const phoneInput = form.elements?.namedItem('phone');
  if (!phoneInput || phoneInput.tagName !== 'INPUT') return;
  form.dataset.phoneEnhanced = '1';
  phoneInput.setAttribute('inputmode', 'numeric');
  phoneInput.setAttribute('autocomplete', 'shipping tel-national');
  phoneInput.setAttribute('placeholder', '917 123 4567');
  phoneInput.setAttribute('maxlength', '13');

  // Wrap input in a GCash-style "+63 |" prefix box
  const parent = phoneInput.parentElement;
  const isShoppingField = Boolean(parent?.classList.contains('shopping-field'));
  const gcashWrap = el('div', {
    class: 'bo-gcash-phone-wrap',
    style: `position:relative;display:flex;align-items:center;width:100%;margin-top:${isShoppingField ? '0' : '7px'};`,
  });
  const prefixBadge = el('span', {
    class: 'bo-gcash-prefix',
    'aria-hidden': 'true',
    style: 'position:absolute;left:1px;top:1px;bottom:1px;display:inline-flex;align-items:center;justify-content:center;padding:0 12px;font-size:12px;font-weight:600;color:var(--ink,inherit);opacity:0.85;background:transparent;border-right:1px solid rgba(160,140,120,0.3);pointer-events:none;user-select:none;z-index:1;',
    text: '+63',
  });
  phoneInput.style.setProperty('margin-top', '0', 'important');
  phoneInput.style.setProperty('padding-left', '56px', 'important');
  phoneInput.style.fontWeight = '500';
  phoneInput.style.letterSpacing = '0.4px';
  phoneInput.replaceWith(gcashWrap);
  gcashWrap.append(prefixBadge, phoneInput);

  // Format initial value silently without showing the green hint until touched
  if (phoneInput.value) {
    phoneInput.value = formatGcashInput(phoneInput.value);
  }

  const hintText = el('small', {
    class: 'bo-ph-phone-hint',
    style: 'font-size:10.5px;font-weight:500;color:var(--muted,#786b5e);margin:0;',
  });
  const hintRow = el('div', {
    'data-bo-live-hint': 'phone',
    hidden: true,
    style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:5px;',
  }, hintText);

  const syncPhone = (showHint = true, isBlur = false) => {
    const raw = phoneInput.value;
    const formatted10 = formatGcashInput(raw);
    if (raw !== formatted10 && raw.length > 0) {
      phoneInput.value = formatted10;
    }
    const check = validatePhMobile(phoneInput.value);
    if (!showHint) {
      hintRow.hidden = true;
      return;
    }
    hintRow.hidden = false;
    if (!phoneInput.value.trim()) {
      hintText.textContent = 'Enter 10 digits starting with 9 (e.g. +63 917 123 4567)';
      hintText.style.color = 'var(--muted, #786b5e)';
      return;
    }
    if (check.valid) {
      hintText.textContent = check.message;
      hintText.style.color = 'var(--green, #2e6b3e)';
      phoneInput.removeAttribute('aria-invalid');
      parent?.querySelector('.ui-field-error')?.remove();
    } else if (check.incomplete && !isBlur) {
      hintText.textContent = `+63 ${formatted10} · ${check.message}`;
      hintText.style.color = 'var(--muted, #786b5e)';
    } else {
      hintText.textContent = `⚠ ${check.message}`;
      hintText.style.color = 'var(--error, #b43c2f)';
      if (isBlur) setFieldError(phoneInput, check.message);
    }
  };

  phoneInput.addEventListener('input', () => syncPhone(true, false));
  phoneInput.addEventListener('blur', () => {
    const check = validatePhMobile(phoneInput.value);
    if (!check.valid && phoneInput.value.trim()) {
      syncPhone(true, true);
    }
  });
  form.addEventListener('submit', () => {
    setTimeout(() => {
      const check = validatePhMobile(phoneInput.value);
      if (check.valid) hintRow.hidden = true;
    }, 150);
  });
  parent?.append(hintRow);
}

export function verifyPhoneOtpModal(rawPhone, expectedCode = '123456') {
  const check = validatePhMobile(rawPhone);
  const formattedPhone = check.formatted || `+63 ${formatGcashInput(rawPhone)}`;
  const activeCode = String(expectedCode || '123456').trim();
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof HTMLDialogElement === 'undefined') {
      return resolve(true);
    }
    const dialog = el('dialog', {
      class: 'ui-dialog ui-confirm-dialog',
      'aria-labelledby': 'otp-dialog-title',
      style: 'max-width:400px;width:calc(100% - 32px);padding:24px;border-radius:12px;',
    });
    const closeBtn = el('button', { type: 'button', class: 'ui-close', 'aria-label': 'Close dialog', text: '×' });
    const header = el('div', { class: 'ui-dialog-header' }, el('h2', { id: 'otp-dialog-title', text: 'Verify your mobile number' }), closeBtn);
    const intro = el('p', {
      class: 'ui-confirm-message',
      style: 'margin:8px 0 14px;font-size:13px;line-height:1.5;',
      text: `We sent a 6-digit verification code via SMS to ${formattedPhone}. Enter the code below to confirm your mobile number.`,
    });

    const otpInput = el('input', {
      type: 'text',
      inputmode: 'numeric',
      autocomplete: 'one-time-code',
      maxlength: '6',
      placeholder: '••••••',
      'aria-label': '6-digit verification code',
      style: 'width:100%;min-height:46px;padding:8px 12px;font-size:19px;font-weight:700;letter-spacing:8px;text-align:center;border:1px solid var(--line,#d5c4b0);border-radius:8px;background:var(--surface,#fffdf9);color:var(--text,#2b211a);',
    });

    const statusMsg = el('small', {
      style: 'font-size:11px;font-weight:500;color:var(--muted,#786b5e);margin:0;',
      text: 'Enter the 6-digit code sent to your mobile.',
    });
    const resendBtn = el('button', {
      type: 'button',
      style: 'appearance:none;border:none;background:transparent;color:var(--brown,#4a2f23);font-size:11px;font-weight:600;text-decoration:underline;cursor:pointer;padding:2px 0;',
      text: 'Resend code',
    });
    const metaRow = el('div', {
      style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:8px;',
    }, statusMsg, resendBtn);

    const cancelBtn = el('button', { type: 'button', class: 'button button-outline', text: 'Cancel' });
    const verifyBtn = el('button', { type: 'button', class: 'button button-primary', text: 'Verify & Save' });
    const actions = el('div', { class: 'ui-dialog-actions ui-confirm-actions', style: 'margin-top:16px;' }, cancelBtn, verifyBtn);

    dialog.append(header, intro, otpInput, metaRow, actions);

    const closeWith = (result) => {
      dialog.close();
      dialog.remove();
      resolve(result);
    };

    const verifyNow = () => {
      const entered = otpInput.value.replace(/\D/g, '').trim();
      if (entered.length !== activeCode.length || entered !== activeCode) {
        statusMsg.textContent = '⚠ Invalid verification code. Please try again.';
        statusMsg.style.color = 'var(--error, #b43c2f)';
        otpInput.focus();
        return;
      }
      closeWith(true);
    };

    resendBtn.addEventListener('click', () => {
      otpInput.value = '';
      statusMsg.textContent = `A new code was sent to ${formattedPhone}.`;
      statusMsg.style.color = 'var(--muted, #786b5e)';
      showToast(`Verification code resent to ${formattedPhone}.`);
      otpInput.focus();
    });

    otpInput.addEventListener('input', () => {
      otpInput.value = otpInput.value.replace(/\D/g, '').slice(0, 6);
      statusMsg.textContent = 'Enter the 6-digit code sent to your mobile.';
      statusMsg.style.color = 'var(--muted, #786b5e)';
    });

    otpInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        verifyNow();
      }
    });

    closeBtn.addEventListener('click', () => closeWith(false));
    cancelBtn.addEventListener('click', () => closeWith(false));
    verifyBtn.addEventListener('click', verifyNow);
    dialog.addEventListener('cancel', () => closeWith(false));

    document.body.append(dialog);
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    showToast(`Verification code sent to ${formattedPhone}.`);
    otpInput.focus();
  });
}

const EMAIL_TYPOS = {
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
  'iclod.com': 'icloud.com',
};

export function enhanceEmailField(form) {
  if (!form || form.dataset.emailEnhanced === '1') return;
  const emailInput = form.elements?.namedItem('email');
  if (!emailInput || emailInput.tagName !== 'INPUT') return;
  form.dataset.emailEnhanced = '1';

  const hint = el('small', {
    'data-bo-live-hint': 'email',
    hidden: true,
    style: 'display:block;font-size:10.5px;font-weight:500;margin-top:4px;',
  });
  emailInput.parentElement?.append(hint);

  const checkEmail = (isBlur = false) => {
    const val = emailInput.value.trim();
    if (!val) {
      hint.hidden = true;
      return;
    }
    const parts = val.split('@');
    const domain = (parts[1] || '').toLowerCase();
    if (parts.length === 2 && EMAIL_TYPOS[domain]) {
      const suggested = `${parts[0]}@${EMAIL_TYPOS[domain]}`;
      hint.hidden = false;
      hint.style.color = 'var(--accent, #c2603a)';
      hint.replaceChildren(
        `⚠ Did you mean `,
        el('button', {
          type: 'button',
          style: 'appearance:none;border:0;background:transparent;color:inherit;font:inherit;font-weight:700;text-decoration:underline;cursor:pointer;padding:0;',
          text: suggested,
          onclick: () => {
            emailInput.value = suggested;
            checkEmail(false);
          },
        }),
        `?`,
      );
      return;
    }
    const valid = val.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
    if (valid) {
      hint.hidden = false;
      hint.textContent = '✓ Valid email address';
      hint.style.color = 'var(--green, #2e6b3e)';
      emailInput.removeAttribute('aria-invalid');
      emailInput.parentElement?.querySelector('.ui-field-error')?.remove();
    } else if (isBlur) {
      hint.hidden = false;
      hint.textContent = '⚠ Enter a valid email address (e.g. name@example.com).';
      hint.style.color = 'var(--error, #b43c2f)';
    } else {
      hint.hidden = true;
    }
  };

  emailInput.addEventListener('input', () => checkEmail(false));
  emailInput.addEventListener('blur', () => { if (!emailInput.value.trim()) hint.hidden = true; });
  form.addEventListener('submit', () => setTimeout(() => { if (!emailInput.getAttribute('aria-invalid')) hint.hidden = true; }, 100));
}

export function enhancePasswordFields(form) {
  if (!form || form.dataset.pwdEnhanced === '1') return;
  const pwdInput = form.elements?.namedItem('password');
  const confirmInput = form.elements?.namedItem('confirmPassword');
  if (!pwdInput || !confirmInput) return;
  form.dataset.pwdEnhanced = '1';

  const barSegments = [1, 2, 3, 4].map(() => el('span', {
    style: 'flex:1;height:4px;border-radius:999px;background:rgba(160,140,120,0.25);transition:background 0.2s ease;',
  }));
  const strengthLabel = el('span', { style: 'font-size:10px;font-weight:700;' });
  const rulesList = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px 12px;font-size:10px;margin-top:4px;' });
  const meterWrap = el('div', {
    'data-bo-live-hint': 'password',
    hidden: true,
    style: 'margin-top:6px;',
  },
    el('div', { style: 'display:flex;align-items:center;gap:8px;' },
      el('div', { style: 'display:flex;gap:4px;flex:1;' }, ...barSegments),
      strengthLabel,
    ),
    rulesList,
  );
  (pwdInput.closest('.ui-field') || pwdInput.parentElement)?.append(meterWrap);

  const matchHint = el('small', {
    'data-bo-live-hint': 'confirmPassword',
    hidden: true,
    style: 'display:block;font-size:10.5px;font-weight:500;margin-top:4px;',
  });
  (confirmInput.closest('.ui-field') || confirmInput.parentElement)?.append(matchHint);

  const syncPwd = (hideIfValid = false) => {
    const val = pwdInput.value;
    const conf = confirmInput.value;
    if (!val && !conf) {
      meterWrap.hidden = true;
      matchHint.hidden = true;
      return;
    }
    const lenOk = val.length >= 8 && val.length <= 72;
    const hasLetter = /[A-Za-z]/.test(val);
    const hasNum = /\d/.test(val);
    const hasStrong = /[^A-Za-z0-9]/.test(val) || (/[a-z]/.test(val) && /[A-Z]/.test(val)) || val.length >= 12;
    const score = [lenOk, hasLetter, hasNum, lenOk && hasLetter && hasNum && hasStrong].filter(Boolean).length;
    const colors = ['#b43c2f', '#c97a2b', '#7a8f45', '#2e6b3e'];
    const labels = ['Weak', 'Fair', 'Good', 'Strong'];
    barSegments.forEach((seg, idx) => {
      seg.style.background = idx < score ? colors[Math.max(0, score - 1)] : 'rgba(160,140,120,0.25)';
    });
    strengthLabel.textContent = labels[Math.max(0, score - 1)] || 'Weak';
    strengthLabel.style.color = colors[Math.max(0, score - 1)];

    rulesList.replaceChildren(
      ...[
        [lenOk, '8+ chars'],
        [hasLetter, '1+ letter'],
        [hasNum, '1+ number'],
      ].map(([ok, text]) => el('span', {
        style: `color:${ok ? 'var(--green,#2e6b3e)' : 'var(--muted,#786b5e)'};font-weight:${ok ? '600' : '400'};`,
        text: `${ok ? '✓' : '○'} ${text}`,
      })),
    );
    meterWrap.hidden = hideIfValid && lenOk && hasLetter && hasNum;

    if (conf) {
      const matches = conf === val;
      matchHint.hidden = hideIfValid && matches;
      matchHint.textContent = matches ? '✓ Passwords match' : '⚠ Passwords do not match yet';
      matchHint.style.color = matches ? 'var(--green, #2e6b3e)' : 'var(--error, #b43c2f)';
    } else {
      matchHint.hidden = true;
    }
  };

  pwdInput.addEventListener('input', () => syncPwd(false));
  confirmInput.addEventListener('input', () => syncPwd(false));
  form.addEventListener('reset', () => { meterWrap.hidden = true; matchHint.hidden = true; });
  form.addEventListener('submit', () => setTimeout(() => syncPwd(true), 100));
}

export function enhanceTextareaCounters(form, rules = []) {
  if (!form) return;
  for (const [fieldName, minLen, maxLen] of rules) {
    const ctrl = form.elements?.namedItem(fieldName);
    if (!ctrl || ctrl.dataset.counterEnhanced === '1') continue;
    ctrl.dataset.counterEnhanced = '1';
    const counter = el('small', {
      'data-bo-live-hint': fieldName,
      hidden: true,
      style: 'display:block;font-size:10px;font-weight:500;margin-top:4px;',
    });
    ctrl.parentElement?.append(counter);
    const sync = (isSubmit = false) => {
      const len = Array.from(ctrl.value.trim()).length;
      if (!len || isSubmit) {
        counter.hidden = true;
        return;
      }
      if (len >= minLen && (!maxLen || len <= maxLen)) {
        counter.hidden = false;
        counter.textContent = `✓ ${len}${maxLen ? `/${maxLen}` : ''} characters (minimum ${minLen} met)`;
        counter.style.color = 'var(--green, #2e6b3e)';
      } else {
        counter.hidden = false;
        counter.textContent = `${len}/${minLen} minimum characters (${Math.max(0, minLen - len)} more needed)`;
        counter.style.color = 'var(--muted, #786b5e)';
      }
    };
    ctrl.addEventListener('input', () => sync(false));
    form.addEventListener('submit', () => setTimeout(() => sync(true), 100));
  }
}

export function enhanceAddressFields(form) {
  if (!form || form.dataset.addressEnhanced === '1') return;
  form.dataset.addressEnhanced = '1';
  enhancePhoneField(form);
  enhanceEmailField(form);
  enhanceTextareaCounters(form, [['address', 10, 250]]);

  const addressInput = form.elements.namedItem('address');
  const cityOrig = form.elements.namedItem('city');
  const provOrig = form.elements.namedItem('province');
  const postalInput = form.elements.namedItem('postalCode');
  if (!cityOrig || !provOrig || !postalInput) return;

  if (addressInput) {
    addressInput.setAttribute('autocomplete', 'shipping street-address');
    addressInput.setAttribute('placeholder', 'House no., building, street, subdivision, barangay');
  }
  if (postalInput.tagName === 'INPUT') {
    postalInput.setAttribute('autocomplete', 'shipping postal-code');
    postalInput.setAttribute('inputmode', 'numeric');
    postalInput.setAttribute('pattern', '[0-9]{4}');
    postalInput.addEventListener('input', () => {
      const digits = postalInput.value.replace(/\D/g, '').slice(0, 4);
      if (postalInput.value !== digits) postalInput.value = digits;
    });
  }

  const initialProv = provOrig.value.trim();
  const initialCity = cityOrig.value.trim();
  const initialMatch = PH_LOCATIONS.find(([, p, c]) => c.toLowerCase() === initialCity.toLowerCase() || p.toLowerCase() === initialProv.toLowerCase());
  const initialRegion = initialMatch ? initialMatch[0] : (initialProv ? 'NCR' : '');

  const regionSelect = el('select', {
    name: 'region',
    class: provOrig.className || 'ui-input',
    'aria-label': 'Region',
  },
    el('option', { value: '', text: 'Select Region' }),
    el('option', { value: 'NCR', text: 'NCR — Metro Manila' }),
    el('option', { value: 'Luzon', text: 'Luzon' }),
    el('option', { value: 'Visayas', text: 'Visayas' }),
    el('option', { value: 'Mindanao', text: 'Mindanao' }),
  );

  const provSelect = el('select', {
    name: 'province',
    id: provOrig.id || '',
    class: provOrig.className || 'ui-input',
    autocomplete: 'shipping address-level1',
    required: provOrig.required,
  });

  const citySelect = el('select', {
    name: 'city',
    id: cityOrig.id || '',
    class: cityOrig.className || 'ui-input',
    autocomplete: 'shipping address-level2',
    required: cityOrig.required,
  });

  const provWrapper = provOrig.closest('.ui-field, .shopping-field');
  const cityWrapper = cityOrig.closest('.ui-field, .shopping-field');
  const postalWrapper = postalInput.closest('.ui-field, .shopping-field');

  // Insert Region field before Province field, and order cleanly: Region -> Province -> City -> Postal Code
  if (provWrapper && cityWrapper) {
    const regionWrapper = el('label', {
      class: provWrapper.className,
    },
      provWrapper.classList.contains('shopping-field') ? el('span', { text: 'Region' }) : 'Region',
      regionSelect,
    );
    provOrig.replaceWith(provSelect);
    cityOrig.replaceWith(citySelect);
    const grid = provWrapper.parentElement;
    if (grid) {
      grid.insertBefore(regionWrapper, cityWrapper);
      grid.insertBefore(provWrapper, cityWrapper);
      if (postalWrapper) grid.append(postalWrapper);
    }
  }

  const populateProvinces = (reg, selectedProv = '') => {
    const source = reg ? PH_LOCATIONS.filter(([r]) => r === reg) : PH_LOCATIONS;
    const provs = [...new Set(source.map(([, p]) => p))];
    if (selectedProv && !provs.includes(selectedProv)) provs.unshift(selectedProv);
    provSelect.replaceChildren(
      el('option', { value: '', text: 'Select Province' }),
      ...provs.map((p) => el('option', { value: p, text: p })),
    );
    provSelect.value = selectedProv && provs.includes(selectedProv) ? selectedProv : (provs.length === 1 ? provs[0] : '');
  };

  const populateCities = (prov, selectedCity = '') => {
    const source = prov ? PH_LOCATIONS.filter(([, p]) => p === prov) : [];
    const cities = source.map(([, , c, zip]) => [c, zip]);
    if (selectedCity && !cities.some(([c]) => c === selectedCity)) {
      cities.unshift([selectedCity, postalInput.value.trim() || '']);
    }
    citySelect.replaceChildren(
      el('option', { value: '', text: prov ? 'Select City / Municipality' : 'Choose Province first' }),
      ...cities.map(([c]) => el('option', { value: c, text: c })),
    );
    citySelect.value = selectedCity && cities.some(([c]) => c === selectedCity) ? selectedCity : '';
  };

  const syncPostalFromCity = () => {
    const match = PH_LOCATIONS.find(([, p, c]) => p === provSelect.value && c === citySelect.value)
      || PH_LOCATIONS.find(([, , c]) => c === citySelect.value);
    if (match) {
      postalInput.value = match[3];
      postalInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  regionSelect.addEventListener('change', () => {
    populateProvinces(regionSelect.value, '');
    populateCities(provSelect.value, '');
    if (provSelect.value) {
      const firstCity = PH_LOCATIONS.find(([, p]) => p === provSelect.value);
      if (firstCity) {
        citySelect.value = firstCity[2];
        syncPostalFromCity();
      }
    } else {
      postalInput.value = '';
    }
  });

  provSelect.addEventListener('change', () => {
    const matchReg = PH_LOCATIONS.find(([, p]) => p === provSelect.value);
    if (matchReg && !regionSelect.value) regionSelect.value = matchReg[0];
    populateCities(provSelect.value, '');
    const firstCity = PH_LOCATIONS.find(([, p]) => p === provSelect.value);
    if (firstCity) {
      citySelect.value = firstCity[2];
      syncPostalFromCity();
    } else {
      postalInput.value = '';
    }
  });

  citySelect.addEventListener('change', () => {
    syncPostalFromCity();
  });

  regionSelect.value = initialRegion;
  populateProvinces(initialRegion, initialProv);
  populateCities(provSelect.value || initialProv, initialCity);
  if (citySelect.value && !postalInput.value.trim()) {
    syncPostalFromCity();
  }
}
