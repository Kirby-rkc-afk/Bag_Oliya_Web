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
  ['Metro Manila', 'Quezon City', '1100', '123 Mabini Street, Barangay Uno'],
  ['Metro Manila', 'Caloocan City', '1403', '88 Rizal Avenue Ext., Grace Park East'],
  ['Metro Manila', 'Manila', '1000', '45 Taft Avenue, Barangay Ermita'],
  ['Metro Manila', 'Makati City', '1200', '102 Ayala Avenue, Barangay Bel-Air'],
  ['Metro Manila', 'Taguig City', '1630', '5th Avenue, Bonifacio Global City, Brgy. Fort Bonifacio'],
  ['Metro Manila', 'Pasig City', '1600', '24 Shaw Boulevard, Barangay Kapitolyo'],
  ['Metro Manila', 'Mandaluyong City', '1550', '18 EDSA Greenfield District, Brgy. Highway Hills'],
  ['Metro Manila', 'Marikina City', '1800', '32 Shoe Avenue, Barangay San Roque'],
  ['Metro Manila', 'Pasay City', '1300', 'Seaside Boulevard, Barangay 76'],
  ['Metro Manila', 'Parañaque City', '1700', '40 Aguirre Avenue, Barangay BF Homes'],
  ['Metro Manila', 'Las Piñas City', '1740', 'Alabang-Zapote Road, Barangay Almanza Uno'],
  ['Metro Manila', 'Muntinlupa City', '1770', 'Commerce Avenue, Barangay Ayala Alabang'],
  ['Metro Manila', 'Valenzuela City', '1440', 'McArthur Highway, Barangay Karuhatan'],
  ['Metro Manila', 'San Juan City', '1500', 'Ortigas Avenue, Barangay Greenhills'],
  ['Albay', 'Legazpi City', '4500', '18 Rizal Street, Barangay Cabangan'],
  ['Albay', 'Daraga', '4501', '21 National Road, Barangay Sagpon'],
  ['Cebu', 'Cebu City', '6000', '56 Osmeña Boulevard, Barangay Capitol Site'],
  ['Cebu', 'Mandaue City', '6014', 'A.S. Fortuna Street, Barangay Bakilid'],
  ['Cebu', 'Lapu-Lapu City', '6015', 'M.L. Quezon National Highway, Barangay Pusok'],
  ['Laguna', 'Calamba City', '4027', 'National Highway, Barangay Real'],
  ['Laguna', 'Santa Rosa City', '4026', ' Paseo de Santa Rosa, Barangay Don Jose'],
  ['Laguna', 'San Pablo City', '4000', 'Rizal Avenue, Barangay Poblacion'],
  ['Cavite', 'Bacoor City', '4102', 'Aguinaldo Highway, Barangay Talaba'],
  ['Cavite', 'Imus City', '4103', 'Nueno Avenue, Barangay Poblacion'],
  ['Cavite', 'Dasmariñas City', '4114', 'Governor’s Drive, Barangay Sampaloc'],
  ['Cavite', 'Tagaytay City', '4120', 'Tagaytay-Nasugbu Highway, Barangay Kaybagal South'],
  ['Bulacan', 'Malolos City', '3000', 'Paseo del Congreso, Barangay Catmon'],
  ['Bulacan', 'Meycauayan City', '3020', 'McArthur Highway, Barangay Calvario'],
  ['Rizal', 'Antipolo City', '1870', 'Sumulong Highway, Barangay Dela Paz'],
  ['Rizal', 'Cainta', '1900', 'Ortigas Avenue Extension, Barangay Santo Domingo'],
  ['Pampanga', 'San Fernando City', '2000', 'Jose Abad Santos Avenue, Barangay Dolores'],
  ['Pampanga', 'Angeles City', '2009', 'McArthur Highway, Barangay Balibago'],
  ['Batangas', 'Batangas City', '4200', 'P. Burgos Street, Barangay Poblacion'],
  ['Batangas', 'Lipa City', '4217', 'J.P. Laurel Highway, Barangay Tambo'],
  ['Benguet', 'Baguio City', '2600', 'Session Road, Barangay Kabayanihan'],
  ['Ilocos Sur', 'Vigan City', '2700', '45 Crisologo Street, Barangay Poblacion'],
  ['Iloilo', 'Iloilo City', '5000', 'Benigno Aquino Ave., Barangay Mandurriao'],
  ['Davao del Sur', 'Davao City', '8000', 'J.P. Laurel Avenue, Barangay Bajada'],
];

export function enhanceAddressFields(form) {
  if (!form || form.dataset.addressEnhanced === '1') return;
  form.dataset.addressEnhanced = '1';
  const addressInput = form.elements.namedItem('address');
  const cityInput = form.elements.namedItem('city');
  const provinceInput = form.elements.namedItem('province');
  const postalInput = form.elements.namedItem('postalCode');
  if (!cityInput || !provinceInput || !postalInput) return;

  const provinces = [...new Set(PH_LOCATIONS.map(([prov]) => prov))];
  const provDatalistId = 'bo-ph-provinces-list';
  const cityDatalistId = 'bo-ph-cities-list';
  const addrDatalistId = 'bo-ph-streets-list';

  let provList = document.getElementById(provDatalistId);
  if (!provList) {
    provList = el('datalist', { id: provDatalistId }, ...provinces.map((p) => el('option', { value: p })));
    document.body.append(provList);
  }
  let cityList = document.getElementById(cityDatalistId);
  if (!cityList) {
    cityList = el('datalist', { id: cityDatalistId });
    document.body.append(cityList);
  }
  let addrList = document.getElementById(addrDatalistId);
  if (!addrList) {
    addrList = el('datalist', { id: addrDatalistId }, ...PH_LOCATIONS.map(([, c, , street]) => el('option', { value: street, label: c })));
    document.body.append(addrList);
  }

  provinceInput.setAttribute('list', provDatalistId);
  cityInput.setAttribute('list', cityDatalistId);
  if (addressInput && addressInput.tagName === 'INPUT') addressInput.setAttribute('list', addrDatalistId);

  const syncCityOptions = (selectedProv) => {
    const matches = selectedProv
      ? PH_LOCATIONS.filter(([p]) => p.toLowerCase() === selectedProv.trim().toLowerCase())
      : PH_LOCATIONS;
    const source = matches.length ? matches : PH_LOCATIONS;
    cityList.replaceChildren(...source.map(([p, c, zip]) => el('option', { value: c, label: `${p} · ${zip}` })));
  };
  syncCityOptions(provinceInput.value);

  const applyLocationMatch = (entry, fillSampleStreet = false) => {
    if (!entry) return;
    const [prov, city, zip, sampleStreet] = entry;
    provinceInput.value = prov;
    cityInput.value = city;
    postalInput.value = zip;
    if (addressInput && (fillSampleStreet || !addressInput.value.trim())) {
      addressInput.value = sampleStreet;
    }
    syncCityOptions(prov);
    [provinceInput, cityInput, postalInput, addressInput].forEach((input) => {
      if (input) input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  provinceInput.addEventListener('input', () => syncCityOptions(provinceInput.value));
  cityInput.addEventListener('change', () => {
    const val = cityInput.value.trim().toLowerCase();
    const match = PH_LOCATIONS.find(([, c]) => c.toLowerCase() === val);
    if (match) {
      if (!provinceInput.value.trim()) provinceInput.value = match[0];
      postalInput.value = match[2];
    }
  });

  const quickSelect = el('select', {
    class: 'ui-input bo-quick-address-select',
    'aria-label': 'Quick-choose a Philippine city & postal code',
    style: 'margin-top:6px;font-size:11.5px;padding:8px 10px;border-radius:6px;border:1px solid var(--line,#d5c4b0);background:var(--field-surface,#fffdf9);color:var(--ink);width:100%;cursor:pointer;',
  },
    el('option', { value: '', text: '✦ Quick-choose City / Province (auto-fills Postal Code & Street)…' }),
    ...provinces.map((prov) => el('optgroup', { label: prov },
      ...PH_LOCATIONS.filter(([p]) => p === prov).map(([, city, zip, street]) => el('option', {
        value: `${prov}|${city}`,
        text: `${city}, ${prov} (${zip}) — e.g. ${street}`,
      })),
    )),
  );

  quickSelect.addEventListener('change', () => {
    if (!quickSelect.value) return;
    const [prov, city] = quickSelect.value.split('|');
    const match = PH_LOCATIONS.find(([p, c]) => p === prov && c === city);
    applyLocationMatch(match, !addressInput?.value.trim());
  });

  const addressWrapper = addressInput?.closest('.ui-field, .shopping-field') || cityInput.closest('.ui-field, .shopping-field');
  if (addressWrapper) {
    const helperWrap = el('div', {
      class: 'bo-address-quick-picker',
      style: 'grid-column:1 / -1;margin-bottom:8px;padding:10px 12px;border:1px dashed var(--line,#d5c4b0);border-radius:8px;background:var(--surface-alt,#f5efe6);',
    },
      el('span', { style: 'display:block;font-size:10.5px;font-weight:600;color:var(--brown,#4a2f23);', text: 'Easy Address Picker — Choose your City/Province to auto-fill your Postal Code & Barangay:' }),
      quickSelect,
    );
    addressWrapper.parentElement?.insertBefore(helperWrap, addressWrapper.parentElement.firstChild);
  }
}
