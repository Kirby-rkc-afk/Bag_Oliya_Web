import { backendState, requestApi } from './backend.js';
import { isProductVisible } from './demo-store.js';
import { bundledImageUrl, isCatalogSprite } from './image-assets.js';
import { el, money, clearFieldErrors, setFieldError, withButtonBusy, enhanceTextareaCounters } from './ui-utils.js';

const section = document.getElementById('product-reviews');
const productId = new URLSearchParams(window.location.search).get('id');
const isDedicatedPage = document.body.dataset.page === 'reviews';
const REVIEWS_PER_PAGE = isDedicatedPage ? 8 : 4;
let formOwner = null;
let form = null;
let posting = false;
let activeStarFilter = 0;
let activeSort = 'newest';
let activeSearch = '';
let activePage = 1;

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
    const returnTo = isDedicatedPage ? `reviews.php?id=${encodeURIComponent(productId)}` : `product.php?id=${encodeURIComponent(productId)}#product-reviews`;
    target.append(el('a', { class: 'button button-outline', href: `login.php?next=${encodeURIComponent(returnTo)}` }, 'Sign in to review'));
    return;
  }
  if (!canReview(state)) {
    target.append(el('p', { class: 'review-eligibility' }, state.session.role === 'Customer' ? 'You can review this bag once your order item is marked Delivered.' : 'Product reviews are available to customers with a delivered purchase.'));
    return;
  }

  const starText = value => '★'.repeat(value) + '☆'.repeat(5 - value);
  const starDescriptions = { 1: '1 star — Not for me', 2: '2 stars — Could be better', 3: '3 stars — Good', 4: '4 stars — Really good', 5: '5 stars — Loved it' };
  const rating = el('select', { id: 'review-rating', name: 'rating', required: true }, el('option', { value: '' }, 'Choose a star rating'), [5, 4, 3, 2, 1].map(value => el('option', { value }, `${starText(value)}  ${value} ${value === 1 ? 'star' : 'stars'}`)));
  const starStatus = el('span', { class: 'review-star-caption' }, 'Click a star to rate');
  const starButtons = [1, 2, 3, 4, 5].map(value => {
    const btn = el('button', { type: 'button', class: 'review-star-btn', 'data-value': value, 'aria-label': `Rate ${value} out of 5 stars`, 'aria-pressed': 'false' }, el('span', { 'aria-hidden': 'true' }, '★'));
    btn.addEventListener('click', () => {
      rating.value = String(value);
      rating.dispatchEvent(new Event('change', { bubbles: true }));
    });
    btn.addEventListener('mouseenter', () => syncStars(value));
    return btn;
  });
  const starPicker = el('div', { class: 'review-star-picker', role: 'group', 'aria-label': 'Star rating selector' },
    el('div', { class: 'review-star-buttons', onmouseleave: () => syncStars(Number(rating.value) || 0) }, ...starButtons),
    starStatus
  );
  function syncStars(activeValue) {
    const selected = Number(rating.value) || 0;
    const display = activeValue || selected;
    starButtons.forEach((btn, idx) => {
      const filled = idx + 1 <= display;
      btn.classList.toggle('is-active', filled);
      btn.setAttribute('aria-pressed', String(idx + 1 === selected));
    });
    starStatus.textContent = starDescriptions[display] || 'Click a star to rate';
  }
  rating.addEventListener('change', () => syncStars(0));
  const comment = el('textarea', { id: 'review-comment', name: 'comment', rows: 5, required: true, minlength: 10, maxlength: 1000, 'aria-describedby': 'review-comment-help', placeholder: 'How does the bag feel, fit, and work in your everyday life?' });
  rating.value = ownReview ? String(ownReview.rating) : '';
  syncStars(0);
  comment.value = ownReview?.comment || '';
  const button = el('button', { type: 'submit', class: 'button button-primary' }, ownReview ? 'Save review changes' : 'Publish review');
  form = el('form', { id: 'product-review-form', novalidate: '' },
    el('div', { class: 'review-field' }, el('label', { for: 'review-rating' }, 'Your rating'), starPicker, rating),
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
  enhanceTextareaCounters(form, [['comment', 10, 1000]]);
}

function renderReviewCard(review) {
  const date = reviewDate(review.updatedAt || review.createdAt);
  return el('article', { class: 'product-review', 'data-review-id': review.id },
    el('div', { class: 'review-meta' }, el('strong', {}, review.authorName || 'Customer', review.isOwn ? ' (you)' : ''), el('span', { class: 'review-verified' }, 'Verified purchase')),
    el('div', { class: 'review-rating-row' }, stars(review.rating), date ? el('time', { datetime: review.updatedAt || review.createdAt, class: 'review-muted' }, date) : null),
    el('p', { class: 'review-comment' }, review.comment));
}

function filterAndSortReviews(reviews, starFilter, sortMode, searchQuery = '') {
  const query = searchQuery.trim().toLowerCase();
  const filtered = reviews.filter(r => {
    if (starFilter > 0 && Number(r.rating) !== starFilter) return false;
    if (query && !`${r.authorName || ''} ${r.comment || ''}`.toLowerCase().includes(query)) return false;
    return true;
  });
  return filtered.sort((a, b) => {
    if (sortMode === 'highest') return b.rating - a.rating || String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    if (sortMode === 'lowest') return a.rating - b.rating || String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
  });
}

function renderDedicatedHeader(state, product, reviews) {
  if (!isDedicatedPage) return;
  const notFound = document.getElementById('product-not-found');
  const banner = document.getElementById('reviews-product-banner');
  const breakdownTarget = document.getElementById('reviews-page-breakdown');
  const breadcrumb = document.getElementById('reviews-breadcrumb-product');
  const backLink = document.getElementById('back-to-product');

  if (!product || !isProductVisible(state, product)) {
    if (notFound) notFound.hidden = false;
    if (banner) banner.hidden = true;
    return;
  }
  if (notFound) notFound.hidden = true;
  const productHref = `product.php?id=${encodeURIComponent(product.id)}`;
  if (breadcrumb) {
    breadcrumb.textContent = product.name;
    breadcrumb.setAttribute('href', productHref);
  }
  if (backLink) {
    backLink.setAttribute('href', productHref);
    backLink.replaceChildren(el('span', { 'aria-hidden': 'true' }, '←'), ` Back to ${product.name}`);
  }
  document.title = `Reviews for ${product.name} | BAG’Oliya`;

  if (banner) {
    banner.hidden = false;
    const rawImage = product.image || product.images?.[0] || 'assets/images/hero-bags.png';
    const imageUrl = bundledImageUrl(rawImage);
    const photo = el('span', {
      class: 'reviews-banner-photo',
      role: 'img',
      'aria-label': product.name,
      style: `background-image:url('${imageUrl}');background-position:${product.imagePosition || 'center'};${isCatalogSprite(rawImage) ? '' : 'background-size:cover'}`,
    });
    const effectivePrice = Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price) ? Number(product.salePrice) : Number(product.price);
    banner.replaceChildren(
      el('div', { class: 'reviews-banner-card' },
        photo,
        el('div', { class: 'reviews-banner-info' },
          el('p', { class: 'eyebrow', style: 'margin:0 0 4px;' }, `${product.category} · ${product.material}`),
          el('h2', { style: 'margin:0 0 4px;font-family:var(--serif);font-size:24px;' }, el('a', { href: productHref }, product.name)),
          el('p', { class: 'review-muted', style: 'margin:0;' }, `Handcrafted by ${product.creator || 'Local maker'} · ${money(effectivePrice)}`)),
        el('a', { class: 'button button-outline', href: productHref }, 'View bag details →'))
    );
  }

  if (breakdownTarget) {
    breakdownTarget.hidden = reviews.length === 0;
    if (reviews.length) {
      const average = (reviews.reduce((t, r) => t + r.rating, 0) / reviews.length).toFixed(1);
      const breakdownRows = [5, 4, 3, 2, 1].map(star => {
        const count = reviews.filter(r => Number(r.rating) === star).length;
        const pct = Math.round((count / reviews.length) * 100);
        const rowBtn = el('button', {
          type: 'button',
          class: `review-breakdown-row ${activeStarFilter === star ? 'is-active' : ''}`,
          'aria-label': `Filter by ${star} stars (${count} reviews)`,
        },
          el('span', { class: 'review-breakdown-label' }, `${star} ★`),
          el('span', { class: 'review-breakdown-bar' }, el('span', { class: 'review-breakdown-fill', style: `width:${pct}%` })),
          el('span', { class: 'review-breakdown-count' }, `${count} (${pct}%)`));
        rowBtn.addEventListener('click', () => {
          activeStarFilter = activeStarFilter === star ? 0 : star;
          activePage = 1;
          renderReviews();
        });
        return rowBtn;
      });

      breakdownTarget.replaceChildren(
        el('div', { class: 'review-modal-overview' },
          el('div', { class: 'review-modal-score' },
            el('strong', { class: 'review-modal-avg' }, average),
            stars(Math.max(1, Math.min(5, Math.round(Number(average))))),
            el('span', { class: 'review-muted' }, `Based on ${reviews.length} verified ${reviews.length === 1 ? 'review' : 'reviews'}`)),
          el('div', { class: 'review-breakdown-list' }, ...breakdownRows))
      );
    } else {
      breakdownTarget.replaceChildren();
    }
  }
}

function renderReviews() {
  if (!section) return;
  const state = backendState();
  const product = state?.products?.find(item => String(item.id) === productId);
  renderDedicatedHeader(state, product, (state?.reviews || []).filter(r => String(r.productId) === productId && !r.hidden));
  section.hidden = !state || !isProductVisible(state, product);
  if (section.hidden) return;
  const allReviews = (state.reviews || []).filter(review => String(review.productId) === productId);
  const reviews = allReviews.filter(review => !review.hidden);
  const summary = section.querySelector('#product-review-summary');
  const list = section.querySelector('#product-review-list');
  summary.replaceChildren();
  if (reviews.length) {
    const average = reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
    const rounded = Math.max(1, Math.min(5, Math.round(average)));
    summary.append(el('strong', { class: 'review-average', 'data-stars': '★'.repeat(rounded) + '☆'.repeat(5 - rounded) }, average.toFixed(1)), el('span', {}, `out of 5 · ${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}`));
  } else summary.append(el('span', { class: 'review-muted' }, 'No ratings yet'));
  list.replaceChildren();
  if (!reviews.length) {
    list.append(el('p', { class: 'review-empty' }, 'This bag is waiting for its first review. After delivery, tell others what you loved and what could be better.'));
  } else {
    const pills = [0, 5, 4, 3, 2, 1].map(star => {
      const count = star === 0 ? reviews.length : reviews.filter(r => Number(r.rating) === star).length;
      if (star > 0 && count === 0 && !isDedicatedPage && reviews.length <= 2) return null;
      const btn = el('button', {
        type: 'button',
        class: `review-filter-pill ${activeStarFilter === star ? 'is-active' : ''}`,
        'aria-pressed': String(activeStarFilter === star),
      }, star === 0 ? `All (${count})` : `${star} ★ (${count})`);
      btn.addEventListener('click', () => { activeStarFilter = star; activePage = 1; renderReviews(); });
      return btn;
    }).filter(Boolean);

    const sortSelect = el('select', { class: 'review-sort-select', 'aria-label': 'Sort customer reviews' },
      el('option', { value: 'newest' }, 'Newest first'),
      el('option', { value: 'highest' }, 'Highest rated'),
      el('option', { value: 'lowest' }, 'Lowest rated'));
    sortSelect.value = activeSort;
    sortSelect.addEventListener('change', () => { activeSort = sortSelect.value; activePage = 1; renderReviews(); });

    const controlsRight = el('div', { class: 'review-controls-right' }, sortSelect);
    if (isDedicatedPage) {
      const searchInput = el('input', {
        type: 'search',
        class: 'review-search-input',
        placeholder: 'Search reviews…',
        'aria-label': 'Search customer reviews',
        value: activeSearch,
      });
      searchInput.addEventListener('input', () => {
        activeSearch = searchInput.value;
        activePage = 1;
        renderReviews();
        const nextInput = list.querySelector('.review-search-input');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(activeSearch.length, activeSearch.length);
        }
      });
      controlsRight.prepend(searchInput);
    }

    list.append(el('div', { class: 'review-toolbar' }, el('div', { class: 'review-filter-pills' }, ...pills), controlsRight));

    const matching = filterAndSortReviews(reviews, activeStarFilter, activeSort, activeSearch);
    const totalPages = Math.max(1, Math.ceil(matching.length / REVIEWS_PER_PAGE));
    if (activePage > totalPages) activePage = totalPages;
    const pageItems = matching.slice((activePage - 1) * REVIEWS_PER_PAGE, activePage * REVIEWS_PER_PAGE);

    if (!pageItems.length) {
      list.append(el('p', { class: 'review-empty' }, 'No reviews match your current filter.'));
    } else {
      for (const review of pageItems) {
        list.append(renderReviewCard(review));
      }
    }

    const footerActions = el('div', { class: 'review-list-footer' });
    if (totalPages > 1) {
      const prevBtn = el('button', { type: 'button', class: 'button button-outline review-page-btn', disabled: activePage <= 1 }, '← Previous');
      const nextBtn = el('button', { type: 'button', class: 'button button-outline review-page-btn', disabled: activePage >= totalPages }, 'Next →');
      prevBtn.addEventListener('click', () => { if (activePage > 1) { activePage -= 1; renderReviews(); } });
      nextBtn.addEventListener('click', () => { if (activePage < totalPages) { activePage += 1; renderReviews(); } });
      footerActions.append(el('div', { class: 'review-pagination' }, prevBtn, el('span', { class: 'review-page-status' }, `Page ${activePage} of ${totalPages}`), nextBtn));
    }
    if (!isDedicatedPage) {
      footerActions.append(el('a', {
        class: 'button button-outline review-view-all-btn',
        href: `reviews.php?id=${encodeURIComponent(productId)}`,
      }, `Open dedicated reviews page (${reviews.length}) →`));
    }
    if (footerActions.childNodes.length) list.append(footerActions);
  }
  renderForm(state, allReviews.find(review => review.isOwn));
}

renderReviews();
window.addEventListener('storage', event => {
  if (event.key === 'bagoliya:workspace:v1') renderReviews();
});
