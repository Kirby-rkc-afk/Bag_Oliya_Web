// Shared presentation for native file inputs. Each page owns validation and previews.
let uploadSequence = 0;
const enhancedUploads = new WeakSet();
const updateUploads = new WeakMap();

const fileTypeLabels = {
  'image/jpeg': 'JPG', '.jpg': 'JPG', '.jpeg': 'JPG',
  'image/png': 'PNG', '.png': 'PNG',
  'image/webp': 'WebP', '.webp': 'WebP',
  'application/pdf': 'PDF', '.pdf': 'PDF',
  'image/*': 'Images',
};

function acceptedTypes(input) {
  const types = input.accept.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
  return [...new Set(types.map((type) => fileTypeLabels[type] || type))].join(', ') || 'Files';
}

function span(className, text = '') {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

function enhanceUpload(input) {
  if (enhancedUploads.has(input) || input.closest('.ui-upload')) return;
  enhancedUploads.add(input);
  const oldCustomerControl = input.closest('.customer-upload');
  // The old customer control contains decorative copy; keep its actual field
  // label as the name when that copy is hidden below.
  const fieldLabels = [...(input.labels || [])].filter((label) => !label.classList.contains('customer-upload'));
  if (oldCustomerControl && !input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
    const labelText = fieldLabels.map((label) => label.textContent.trim()).filter(Boolean).join(' ');
    input.setAttribute('aria-label', labelText || (input.id === 'sample-photos' ? 'Sample product photos' : input.id === 'maker-proof' ? 'Maker proof' : 'Choose a file'));
  }
  if (oldCustomerControl) {
    oldCustomerControl.classList.add('has-ui-upload');
    [...oldCustomerControl.children].filter((child) => child !== input && !child.classList.contains('ui-field-error')).forEach((child) => child.classList.add('ui-upload-old-decoration'));
  }

  // Spans keep the existing wrapping label valid and retain its accessible name.
  const control = span('ui-upload');
  const visual = span('ui-upload-visual');
  visual.setAttribute('aria-hidden', 'true');
  const icon = span('ui-upload-icon', '↑');
  const copy = span('ui-upload-copy');
  copy.append(span('ui-upload-title', input.multiple ? 'Choose photos' : 'Choose a file'));
  copy.append(span('ui-upload-action', 'Browse files or drag and drop here'));
  const requirements = span('ui-upload-requirements', `${acceptedTypes(input)} · up to 2 MB${input.multiple ? ' each' : ''}`);
  requirements.id = `upload-requirements-${++uploadSequence}`;
  const selection = span('ui-upload-selection', 'No new file selected');
  copy.append(requirements, selection);
  visual.append(icon, copy);
  input.before(control);
  control.append(visual, input);
  input.classList.add('ui-upload-input');
  input.setAttribute('aria-describedby', [...new Set([...(input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean), requirements.id])].join(' '));

  function updateSelection() {
    const files = [...(input.files || [])];
    const text = files.length === 0 ? 'No new file selected' : files.length === 1 ? files[0].name : `${files.length} files selected`;
    if (selection.textContent !== text) selection.textContent = text;
    selection.title = files.map((file) => file.name).join(', ');
    control.classList.toggle('has-selection', files.length > 0);
  }
  input.addEventListener('change', updateSelection);
  updateUploads.set(input, updateSelection);
  input.form?.addEventListener('reset', () => requestAnimationFrame(updateSelection));

  let dragDepth = 0;
  const isFileDrag = (event) => [...(event.dataTransfer?.types || [])].includes('Files');
  control.addEventListener('dragenter', (event) => {
    if (!isFileDrag(event) || input.disabled) return;
    event.preventDefault(); dragDepth += 1; control.classList.add('is-dragging');
  });
  control.addEventListener('dragover', (event) => {
    if (!isFileDrag(event) || input.disabled) return;
    event.preventDefault(); event.dataTransfer.dropEffect = 'copy';
  });
  control.addEventListener('dragleave', (event) => {
    event.preventDefault(); dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) control.classList.remove('is-dragging');
  });
  control.addEventListener('drop', (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault(); event.stopPropagation();
    dragDepth = 0; control.classList.remove('is-dragging');
    if (input.disabled || !event.dataTransfer.files.length) return;
    // Use the same native change path as the file picker, including page validation.
    try {
      const transfer = new DataTransfer();
      const files = [...event.dataTransfer.files];
      (input.multiple ? files : files.slice(0, 1)).forEach((file) => transfer.items.add(file));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } catch {
      selection.textContent = 'Use Browse files to choose this file.';
    }
    input.focus({ preventScroll: true });
  });
  updateSelection();
}

function enhanceWithin(root) {
  if (root instanceof Element && root.matches('input[type="file"]')) enhanceUpload(root);
  root.querySelectorAll?.('input[type="file"]').forEach(enhanceUpload);
}

enhanceWithin(document);
// Seller forms and administrator dialogs are mounted after the initial document.
new MutationObserver((mutations) => {
  for (const mutation of mutations) for (const node of mutation.addedNodes) {
    if (node instanceof Element) enhanceWithin(node);
  }
  // Existing preview handlers may clear the picker after preparing images, or
  // when a user removes a saved proof. Reflect that without changing their data.
  document.querySelectorAll('input.ui-upload-input[type="file"]').forEach((input) => updateUploads.get(input)?.());
}).observe(document.documentElement, { childList: true, subtree: true });
