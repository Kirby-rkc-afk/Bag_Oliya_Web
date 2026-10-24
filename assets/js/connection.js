// Feedback follows actual requests; it never blocks controls or simulates progress.
let pending = 0;
let writes = 0;
let timer;
let status;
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
