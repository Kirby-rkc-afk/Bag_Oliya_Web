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

export const confirmAction = (message) => window.confirm(message);
