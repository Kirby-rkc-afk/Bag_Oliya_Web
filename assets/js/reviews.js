import { backendState, requestApi } from './backend.js';
import { isProductVisible } from './demo-store.js';
import { el, clearFieldErrors, setFieldError, withButtonBusy } from './ui-utils.js';

const section = document.getElementById('product-reviews');
const productId = new URLSearchParams(window.location.search).get('id');
let formOwner = null;
let form = null;
let posting = false;

function ratingLabel(rating) {
  return `${rating} out of 5 stars`;
}

function reviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function stars(rating) {
  return el('span', { class: 'review-stars', role: 'img', 'aria-label': ratingLabel(rating) }, el('span', { 'aria-hidden': 'true' }, '★'.repeat(rating) + '☆'.repeat(5 - rating)));
}

function feedback(message, error = false) {
  const target = section.querySelector('#review-feedback');
  if (!target) return;
  target.textContent = message;
  target.hidden = !message;
  target.classList.toggle('is-error', error);
  target.setAttribute('role', error ? 'alert' : 'status');
}

function canReview(state) {
  return state.session?.role === 'Customer' && (state.orders || []).some(order => String(order.customerId) === String(state.session.userId) && (order.items || []).some(item => String(item.productId) === productId && item.status === 'Delivered'));
}

function renderForm(state, ownReview) {
  const owner = `${state.session?.userId || 'guest'}:${canReview(state)}`;
  const target = section.querySelector('#product-review-compose');
  if (formOwner === owner) {
    let notice = target.querySelector('.review-moderation-note');
    if (ownReview?.hidden) {
      if (!notice) { notice = el('p', { class: 'review-moderation-note', role: 'status' }); target.prepend(notice); }
      notice.textContent = `Your review is hidden from public view. ${ownReview.moderationReason || ''} You may edit it; an administrator must restore its visibility.`;
    } else notice?.remove();
    if (form) form.querySelector('[type="submit"]').textContent = ownReview ? 'Save review changes' : 'Publish review';
    return;
  }
  formOwner = owner;
  form = null;
  target.replaceChildren();
  const heading = el('h3', {}, 'Share your experience');
  const help = el('p', { class: 'review-muted' }, 'Reviews come from customers who have received this bag. One review per customer keeps every rating fair.');
  target.append(heading, help);
  if (ownReview?.hidden) target.append(el('p', { class: 'review-moderation-note', role: 'status' }, `Your review is hidden from public view. ${ownReview.moderationReason || ''} You may edit it; an administrator must restore its visibility.`));
  if (!state.session) {
    const returnTo = `product.php?id=${encodeURIComponent(productId)}#product-reviews`;
    target.append(el('a', { class: 'button button-outline', href: `login.php?next=${encodeURIComponent(returnTo)}` }, 'Sign in to review'));
    return;
  }
  if (!canReview(state)) {
    target.append(el('p', { class: 'review-eligibility' }, state.session.role === 'Customer' ? 'You can review this bag once your order item is marked Delivered.' : 'Product reviews are available to customers with a delivered purchase.'));
    return;
  }

  const rating = el('select', { id: 'review-rating', name: 'rating', required: true }, el('option', { value: '' }, 'Choose a rating'), [5, 4, 3, 2, 1].map(value => el('option', { value }, `${value} ${value === 1 ? 'star' : 'stars'}`)));
  const comment = el('textarea', { id: 'review-comment', name: 'comment', rows: 5, required: true, minlength: 10, maxlength: 1000, 'aria-describedby': 'review-comment-help', placeholder: 'How does the bag feel, fit, and work in your everyday life?' });
  rating.value = ownReview ? String(ownReview.rating) : '';
  comment.value = ownReview?.comment || '';
  const button = el('button', { type: 'submit', class: 'button button-primary' }, ownReview ? 'Save review changes' : 'Publish review');
  form = el('form', { id: 'product-review-form', novalidate: '' },
    el('div', { class: 'review-field' }, el('label', { for: 'review-rating' }, 'Your rating'), rating),
    el('div', { class: 'review-field' }, el('label', { for: 'review-comment' }, 'Your review'), comment, el('span', { id: 'review-comment-help', class: 'review-muted' }, '10–1,000 characters. Your name and review are public; your email stays private.')),
    el('p', { id: 'review-feedback', class: 'review-feedback', role: 'status', hidden: true }), button);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (posting) return;
    clearFieldErrors(form);
    feedback('');
    const selected = Number(rating.value);
    const text = comment.value.trim();
    if (!Number.isInteger(selected) || selected < 1 || selected > 5) setFieldError(rating, 'Choose a rating from 1 to 5 stars.');
    if (Array.from(text).length < 10 || Array.from(text).length > 1000) setFieldError(comment, 'Write your review in 10–1,000 characters.');
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) { invalid.focus(); return; }
    posting = true;
    const submittedForm = form;
    try {
      await withButtonBusy(button, () => requestApi('review', { productId: Number(productId), rating: selected, comment: text }), 'Saving your review');
      renderReviews();
      if (form === submittedForm) feedback('Your review is saved. Thank you for sharing your experience.');
      if (typeof BroadcastChannel === 'function') {
        const channel = new BroadcastChannel('bagoliya:records');
        channel.postMessage('changed');
        channel.close();
      }
    } catch (error) {
      if (form === submittedForm) feedback(error.message || 'Your review could not be saved. Please try again.', true);
    } finally { posting = false; }
  });
  target.append(form);
}

function renderReviews() {
  if (!section) return;
  const state = backendState();
  const product = state?.products?.find(item => String(item.id) === productId);
  section.hidden = !state || !isProductVisible(state, product);
  if (section.hidden) return;
  const allReviews = (state.reviews || []).filter(review => String(review.productId) === productId);
  const reviews = allReviews.filter(review => !review.hidden);
  const summary = section.querySelector('#product-review-summary');
  const list = section.querySelector('#product-review-list');
  summary.replaceChildren();
  if (reviews.length) {
    const average = reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
    summary.append(el('strong', { class: 'review-average' }, average.toFixed(1)), el('span', {}, `out of 5 · ${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}`));
  } else summary.append(el('span', { class: 'review-muted' }, 'No ratings yet'));
  list.replaceChildren();
  if (!reviews.length) list.append(el('p', { class: 'review-empty' }, 'This bag is waiting for its first review. After delivery, tell others what you loved and what could be better.'));
  for (const review of reviews) {
    const date = reviewDate(review.updatedAt || review.createdAt);
    list.append(el('article', { class: 'product-review', 'data-review-id': review.id },
      el('div', { class: 'review-meta' }, el('strong', {}, review.authorName || 'Customer', review.isOwn ? ' (you)' : ''), el('span', { class: 'review-verified' }, 'Verified purchase')),
      el('div', { class: 'review-rating-row' }, stars(review.rating), date ? el('time', { datetime: review.updatedAt || review.createdAt, class: 'review-muted' }, date) : null),
      el('p', { class: 'review-comment' }, review.comment)));
  }
  renderForm(state, allReviews.find(review => review.isOwn));
}

renderReviews();
window.addEventListener('storage', event => {
  if (event.key === 'bagoliya:workspace:v1') renderReviews();
});
