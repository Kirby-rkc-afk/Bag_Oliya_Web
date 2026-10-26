// Feedback follows actual requests; it never blocks controls or simulates progress.
let pending = 0;
let writes = 0;
let timer;
let status;
let warning;

export function clearConnectionWarning() {
  warning?.remove();
  warning = null;
}

// Keep already loaded content and unsaved form choices available while offline.
export function showConnectionWarning(message, retry) {
  if (typeof document === 'undefined' || !document.createElement || !document.body) return;
  if (!warning?.isConnected) {
    warning = document.createElement('aside');
    warning.id = 'connection-warning';
    warning.className = 'connection-warning';
    warning.setAttribute('role', 'status');
    warning.setAttribute('aria-live', 'polite');
    const copy = document.createElement('p');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button-outline';
    button.textContent = 'Retry connection';
    button.addEventListener('click', async () => {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      try { await retry(); }
      catch { /* The failed refresh updates this same connection notice. */ }
      finally { button.disabled = false; button.removeAttribute('aria-busy'); }
    });
    warning.append(copy, button);
    document.body.append(warning);
  }
  warning.querySelector('p').textContent = `Updates paused. ${message}`;
}
function update() {
  if (typeof document === 'undefined' || !document.createElement || !document.body) return;
  if (!status?.isConnected) {
    status = document.createElement('div');
    status.id = 'connection-status';
    status.className = 'connection-status';
    status.hidden = true;
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.body.append(status);
  }
  status.dataset.state = 'busy';
  status.textContent = writes ? 'Saving changes…' : 'Connecting…';
  status.hidden = pending === 0;
}
export function trackRequest(isWrite) {
  pending += 1;
  if (isWrite) writes += 1;
  if (pending === 1) timer = setTimeout(update, 500);
  else if (status && !status.hidden) update();
  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    pending -= 1;
    if (isWrite) writes -= 1;
    if (!pending) { clearTimeout(timer); if (status) status.hidden = true; }
    else if (status && !status.hidden) update();
  };
}
