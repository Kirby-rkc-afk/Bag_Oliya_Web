import { requestApi, backendState } from './backend.js';
import { el, withButtonBusy } from './ui-utils.js';

const dateLabel = value => value ? new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function renderRecovery(state, onUpdated) {
  const root = el('section', { class: 'admin-recovery', 'aria-label': 'Account recovery requests' });
  const feedback = el('p', { role: 'status', class: 'recovery-admin-note', hidden: true });
  root.append(el('h2', {}, 'Account recovery requests'), el('p', { class: 'recovery-admin-note' }, 'Verify the account holder’s identity before sharing a reset link privately. Links expire after 30 minutes and work once. Generating another link invalidates the earlier one. This site does not send recovery emails automatically.'), feedback);
  const rows = state.recoveryRequests || [];
  if (!rows.length) { root.append(el('p', { class: 'admin-empty' }, 'No account recovery requests yet.')); return root; }
  const body = el('tbody');
  for (const request of rows) {
    const action = el('span', {}, request.status === 'Completed' ? 'Password reset completed' : 'Closed');
    if (['Pending','Issued','Expired'].includes(request.status)) {
      const button = el('button', { type: 'button', class: 'button button-outline', 'aria-label': `Generate reset link for ${request.email}` }, request.status === 'Pending' ? 'Generate reset link' : 'Replace reset link');
      button.addEventListener('click', async () => {
        feedback.hidden = true;
        try {
          const result = await withButtonBusy(button, () => requestApi('recovery-issue', { requestId: request.id }), 'Generating reset link');
          const updatedState = backendState();
          const next = renderRecovery(updatedState, onUpdated);
          onUpdated?.(updatedState);
          root.replaceWith(next);
          const link = new URL('reset-password.php', location.href);
          link.hash = `token=${result.resetToken}`;
          const field = el('input', { id: 'issued-recovery-link', type: 'text', readOnly: true, autocomplete: 'off', 'aria-label': `Reset link for ${request.email}` });
          field.value = link.href;
          const copy = el('button', { type: 'button', class: 'button button-outline' }, 'Copy reset link');
          const message = el('p', { role: 'status' }, 'This link is shown only here. Share it only with the verified account holder.');
          copy.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(field.value); message.textContent = 'Reset link copied.'; }
            catch { field.focus(); field.select(); message.textContent = 'Select and copy the reset link above.'; }
          });
          next.append(el('section', { class: 'recovery-link-panel', 'aria-label': 'New reset link' }, el('h3', {}, `Reset link for ${request.name}`), el('p', {}, `Expires ${dateLabel(result.resetExpiresAt)}. A password reset signs this account out of existing sessions.`), field, copy, message));
          field.focus(); field.select();
        } catch (error) { feedback.hidden = false; feedback.setAttribute('role', 'alert'); feedback.textContent = error.message; }
      });
      action.replaceChildren(button);
    }
    body.append(el('tr', { 'data-recovery-id': request.id }, el('td', {}, request.name, el('small', {}, request.email)), el('td', {}, request.status), el('td', {}, dateLabel(request.requestedAt)), el('td', {}, dateLabel(request.expiresAt)), el('td', {}, action)));
  }
  root.append(el('div', { class: 'recovery-table-scroll' }, el('table', { class: 'recovery-table' }, el('thead', {}, el('tr', {}, ['Account','Status','Requested','Link expires','Action'].map(label => el('th', { scope: 'col' }, label)))), body)));
  return root;
}
