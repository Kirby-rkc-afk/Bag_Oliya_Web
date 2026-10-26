export function initPasswordVisibility(root = document) {
  root.querySelectorAll('input[type="password"]').forEach((input, index) => {
    if (input.closest('.password-control')) return;
    const label = input.closest('label');
    if (!label) return;
    input.id ||= `account-password-${index}`;
    const field = document.createElement('div');
    field.className = label.className;
    label.replaceWith(field);
    field.append(label);
    label.className = 'password-label';
    label.htmlFor = input.id;
    const control = document.createElement('div');
    control.className = 'password-control';
    const help = label.querySelector('.customer-help');
    control.append(input);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'password-visibility';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const outline = document.createElementNS(svg.namespaceURI, 'path');
    outline.setAttribute('d', 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z');
    const pupil = document.createElementNS(svg.namespaceURI, 'circle');
    pupil.setAttribute('cx', '12'); pupil.setAttribute('cy', '12'); pupil.setAttribute('r', '3');
    const slash = document.createElementNS(svg.namespaceURI, 'path');
    slash.setAttribute('d', 'M3 3 21 21');
    slash.setAttribute('display', 'none');
    svg.append(outline, pupil, slash);
    button.append(svg);
    const labelText = label.textContent.replace(help?.textContent || '', '').trim().toLowerCase();
    const showLabel = `Show ${labelText}`;
    button.setAttribute('aria-label', showLabel);
    button.setAttribute('aria-controls', input.id);
    button.setAttribute('aria-pressed', 'false');
    const conceal = () => {
      input.type = 'password';
      slash.setAttribute('display', 'none');
      button.setAttribute('aria-label', showLabel);
      button.setAttribute('aria-pressed', 'false');
    };
    button.addEventListener('click', () => {
      if (input.type === 'text') { conceal(); return; }
      input.type = 'text';
      slash.removeAttribute('display');
      button.setAttribute('aria-label', showLabel.replace(/^Show /, 'Hide '));
      button.setAttribute('aria-pressed', 'true');
    });
    control.append(button);
    field.append(control);
    if (help) field.append(help);
    input.form?.addEventListener('reset', conceal);
    input.form?.addEventListener('submit', conceal);
    window.addEventListener('pagehide', conceal);
  });
}
