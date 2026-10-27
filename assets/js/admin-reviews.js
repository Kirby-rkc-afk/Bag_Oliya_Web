import { backendState, requestApi } from './backend.js';
import { el, clearFieldErrors, setFieldError, withButtonBusy, showToast } from './ui-utils.js';

const dateText = value => new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });

export function renderReviewModeration(initialState, onUpdated) {
  let state = initialState;
  const root = el('section', { class: 'admin-review-moderation', 'aria-label': 'Customer review moderation' });
  const search = el('input', { id: 'review-moderation-search', type: 'search', placeholder: 'Search reviews, people, or bags' });
  const status = el('select', { id: 'review-moderation-status' }, el('option', { value: '' }, 'All reviews'), el('option', { value: 'visible' }, 'Visible'), el('option', { value: 'hidden' }, 'Hidden'));
  const list = el('div', { class: 'admin-review-list' });
  const count = el('p', { class: 'admin-review-count', role: 'status' });
  root.append(el('p', { class: 'admin-review-help' }, 'Hide reviews that breach your community guidelines, or restore them after review. Every decision retains its reason and the text reviewed.'),
    el('div', { class: 'admin-review-filters' }, el('label', { for: 'review-moderation-search' }, 'Search', search), el('label', { for: 'review-moderation-status' }, 'Visibility', status)), count, list);

  function moderate(review, trigger) {
    const hide = !review.hidden;
    const headingId = 'review-moderation-dialog-title';
    const reason = el('textarea', { id: 'review-moderation-reason', name: 'reason', rows: 4, minlength: 10, maxlength: 500, required: true, 'aria-describedby': 'review-moderation-reason-help' });
    const feedback = el('p', { class: 'admin-review-error', role: 'alert', hidden: true });
    const cancel = el('button', { type: 'button', class: 'button button-outline' }, 'Cancel');
    const submit = el('button', { type: 'submit', class: 'button button-primary' }, hide ? 'Hide review' : 'Restore review');
    const form = el('form', { id: 'review-moderation-form', novalidate: '' }, el('h2', { id: headingId }, hide ? 'Hide this review?' : 'Restore this review?'),
      el('p', {}, hide ? 'The review will leave public ratings. Its text and history will be retained, and its author can still see the reason.' : 'The review will appear publicly and count toward this bag’s rating again.'),
      el('label', { class: 'admin-review-reason-field', for: reason.id }, 'Reason for this decision', reason),
      el('p', { id: 'review-moderation-reason-help', class: 'admin-review-help' }, 'Use 10–500 characters. The review’s author can see the latest reason.'), feedback,
      el('div', { class: 'admin-review-dialog-actions' }, cancel, submit));
    const dialog = el('dialog', { class: 'admin-review-dialog', 'aria-labelledby': headingId }, form);
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      const nextAction = list.querySelector(`[data-review-id="${review.id}"] button`);
      (trigger.isConnected ? trigger : nextAction || status).focus({ preventScroll: true });
    });
    form.addEventListener('submit', async event => {
      event.preventDefault(); clearFieldErrors(form); feedback.hidden = true;
      const text = reason.value.trim();
      if (Array.from(text).length < 10 || Array.from(text).length > 500) { setFieldError(reason, 'Enter a reason in 10–500 characters.'); reason.focus(); return; }
      cancel.disabled = true;
      try {
        await withButtonBusy(submit, () => requestApi('review-moderate', { reviewId: review.id, hidden: hide, reason: text }), 'Saving review decision');
        state = backendState();
        renderList();
        dialog.close();
        showToast(hide ? 'Review hidden. Its history is retained.' : 'Review restored.');
        onUpdated?.(state);
        if (typeof BroadcastChannel === 'function') { const channel = new BroadcastChannel('bagoliya:records'); channel.postMessage('changed'); channel.close(); }
      } catch (error) { feedback.textContent = error.message; feedback.hidden = false; }
      finally { cancel.disabled = false; }
    });
    document.body.append(dialog); dialog.showModal(); reason.focus();
  }

  function renderList() {
    const query = search.value.trim().toLowerCase();
    const reviews = (state.reviews || []).filter(review => {
      const product = state.products.find(item => item.id === review.productId);
      return (!status.value || (status.value === 'hidden') === Boolean(review.hidden)) && `${review.authorName} ${review.comment} ${product?.name || ''}`.toLowerCase().includes(query);
    });
    count.textContent = `${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}`;
    list.replaceChildren();
    if (!reviews.length) { list.append(el('p', { class: 'admin-review-empty' }, 'No reviews match these filters.')); return; }
    for (const review of reviews) {
      const product = state.products.find(item => item.id === review.productId);
      const action = el('button', { type: 'button', class: 'button button-outline' }, review.hidden ? 'Restore review' : 'Hide review');
      action.addEventListener('click', () => moderate(review, action));
      const starVisual = '★'.repeat(Number(review.rating) || 0) + '☆'.repeat(Math.max(0, 5 - (Number(review.rating) || 0)));
      const card = el('article', { class: 'admin-review-card', 'data-review-id': review.id },
        el('div', { class: 'admin-review-card-heading' }, el('div', {}, el('h2', {}, product?.name || 'Retained product review'), el('p', { class: 'admin-review-help' }, `${review.authorName} · ${starVisual} (${review.rating}/5) · ${dateText(review.createdAt)}`)), el('span', { class: 'status-pill', 'data-status': review.hidden ? 'Hidden' : 'Visible' }, review.hidden ? 'Hidden' : 'Visible')),
        el('p', { class: 'admin-review-text' }, review.comment), action);
      if (review.moderationReason) card.append(el('p', { class: 'admin-review-current-reason' }, el('strong', {}, 'Latest reason: '), review.moderationReason));
      const history = (state.reviewModerationHistory || []).filter(item => item.reviewId === review.id);
      if (history.length) {
        const entries = el('ol', { class: 'admin-review-history' });
        for (const item of history) {
          const actor = state.users.find(user => user.id === item.moderatedBy)?.name || 'Administrator';
          entries.append(el('li', {}, el('strong', {}, item.hidden ? 'Hidden' : 'Restored'), el('span', { class: 'admin-review-help' }, `${dateText(item.createdAt)} · ${actor}`), el('p', {}, item.reason), item.comment ? el('blockquote', {}, `${item.rating} out of 5 stars: ${item.comment}`) : null));
        }
        card.append(el('details', {}, el('summary', {}, `Moderation history (${history.length})`), entries));
      }
      list.append(card);
    }
  }
  search.addEventListener('input', renderList); status.addEventListener('change', renderList); renderList();
  return root;
}
