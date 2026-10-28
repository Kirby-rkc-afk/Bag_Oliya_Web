import { getDemoState } from './demo-store.js';
import { requestApi } from './backend.js';
import { el, getLiveNotifications, markLocalNotifIdsRead, formatNotificationTime } from './ui-utils.js';

// Shared storefront chrome. Only trusted, repository-owned markup is inserted here.
const headerMarkup = `<svg class="icon-definitions" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
    <symbol id="i-search" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></symbol>
    <symbol id="i-heart" viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></symbol>
    <symbol id="i-bag" viewBox="0 0 24 24"><path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></symbol>
    <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></symbol>
    <symbol id="i-bell" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></symbol>
    <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></symbol>
    <symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></symbol>
    <symbol id="i-leaf" viewBox="0 0 24 24"><path d="M20 3S3 1 3 13a7 7 0 0 0 14 0c0-4 3-10 3-10Z"/><path d="m3 21 12-13"/></symbol>
    <symbol id="i-home" viewBox="0 0 24 24"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></symbol>
    <symbol id="i-hand" viewBox="0 0 24 24"><path d="m4 14 4-1 4 2 5-4c3-2 5 0 3 2l-7 7H7l-3-6Z"/><path d="M4 13v8H1v-8h3ZM12 10s-5-3-5-6c0-3 4-3 5 0 1-3 5-3 5 0 0 3-5 6-5 6Z"/></symbol>
    <symbol id="i-grid" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></symbol>
  </defs></svg>
<a class="skip-link" href="#main">Skip to content</a>
<div class="announcement"><span>Rooted in tradition. Made for your everyday.</span><span class="announcement-note">A celebration of Filipino craft <span aria-hidden="true">✦</span></span></div>
<header class="site-header">
  <div class="header-main container">
    <div class="header-brand-group">
      <button class="icon-button customer-nav-toggle" id="customer-menu-toggle" type="button" aria-label="Open account navigation" aria-controls="customer-nav" aria-expanded="false"><svg class="icon"><use href="#i-menu"/></svg></button>
      <a class="brand" href="index.php" aria-label="BAG’Oliya home"><img src="assets/images/brand-mark.svg" alt="" width="35" height="40"><span>BAG<span class="brand-apostrophe">’</span>Oliya<small>CARRY A LITTLE HERITAGE</small></span></a>
    </div>
    <nav id="primary-nav" class="primary-nav" aria-label="Main navigation">
      <a href="index.php" data-nav-page="home">Home</a>
      <a href="catalog.php" data-nav-page="catalog">Shop</a>
      <a href="makers.php" data-nav-page="makers">Makers</a>
      <a href="our-story.php" data-nav-page="story">Our Story</a>
    </nav>
    <div class="header-actions">
      <a class="icon-button header-account" id="account-open" href="account.php" aria-label="My account"><svg class="icon"><use href="#i-user"/></svg></a>
      <a class="icon-button" id="saved-toggle" href="wishlist.php" aria-label="My wishlist"><svg class="icon"><use href="#i-heart"/></svg><span class="count-badge saved-count" data-saved-count>0</span></a>
      <button class="icon-button cart-trigger" id="cart-open" aria-label="Open shopping bag"><svg class="icon"><use href="#i-bag"/></svg><span class="count-badge" data-cart-count>0</span></button>
      <div class="header-notif-wrap">
        <a class="icon-button header-notifications" id="notifications-open" href="notifications.php" aria-label="Notifications" aria-haspopup="dialog" aria-expanded="false" hidden><svg class="icon"><use href="#i-bell"/></svg><span class="count-badge" id="notifications-count" hidden>0</span></a>
        <div id="site-notif-dropdown" class="workspace-notif-dropdown" role="dialog" aria-label="Live notifications" hidden></div>
      </div>
      <button class="icon-button menu-toggle" id="mobile-menu-toggle" aria-label="Toggle navigation" aria-controls="primary-nav" aria-expanded="false"><svg class="icon"><use href="#i-menu"/></svg></button>
    </div>
  </div>
  <div class="header-search-row container">
    <form id="search-form" class="header-search" action="catalog.php" method="get" role="search">
      <label class="visually-hidden" for="catalog-search">Search bags</label>
      <svg class="icon"><use href="#i-search"/></svg>
      <input id="catalog-search" name="q" type="search" placeholder="Search bags, materials, or makers…" autocomplete="off">
      <button class="search-submit" type="submit" aria-label="Search catalog"><svg class="icon"><use href="#i-arrow"/></svg></button>
    </form>
    <span class="header-search-note"><svg class="icon"><use href="#i-leaf"/></svg> Thoughtfully chosen. Locally inspired.</span>
  </div>
</header>
<nav class="mobile-bottom-nav" id="mobile-bottom-nav" aria-label="Mobile navigation">
  <a href="index.php" class="mobile-nav-item" data-bottom-page="home">
    <svg class="icon"><use href="#i-home"/></svg>
    <span>Home</span>
  </a>
  <a href="catalog.php" class="mobile-nav-item" data-bottom-page="catalog">
    <svg class="icon"><use href="#i-bag"/></svg>
    <span>Shop</span>
  </a>
  <a href="makers.php" class="mobile-nav-item" data-bottom-page="makers">
    <svg class="icon"><use href="#i-hand"/></svg>
    <span>Makers</span>
  </a>
  <a href="our-story.php" class="mobile-nav-item" data-bottom-page="story">
    <svg class="icon"><use href="#i-leaf"/></svg>
    <span>Our Story</span>
  </a>
  <a href="account.php" class="mobile-nav-item" id="mobile-bottom-account" data-bottom-page="account">
    <svg class="icon"><use href="#i-user"/></svg>
    <span>Profile</span>
  </a>
</nav>`;

const footerMarkup = `<footer class="site-footer"><div class="container footer-inner"><div class="footer-top"><div class="footer-brand"><a class="brand" href="index.php"><img src="assets/images/brand-mark.svg" alt="" width="35" height="40"><span>BAG’Oliya<small>CARRY A LITTLE HERITAGE</small></span></a><p>Thoughtful bags. Local craft.<br>A little heritage, every day.</p></div><nav class="footer-links" aria-label="Footer navigation"><div><h2>Shop</h2><a href="catalog.php">All bags</a><a href="catalog.php?sort=newest">New arrivals</a><a href="makers.php">Our makers</a></div><div><h2>Customer Care</h2><a href="orders.php">My orders</a><a href="wishlist.php">Wishlist</a><a href="delivery.php">Delivery details</a><a href="settings.php">Account settings</a></div><div><h2>About</h2><a href="our-story.php">Our story</a><a href="seller-application.php">Become a seller</a><button class="text-button" data-open-dialog="privacy-dialog">About BAG’Oliya</button></div></nav></div><div class="footer-bottom"><span>© 2026 BAG’Oliya</span><span>A student web systems project · Sample products and maker profiles.</span></div></div></footer>`;

const dialogsMarkup = `<dialog id="cart-dialog" class="drawer" aria-labelledby="cart-title"><div class="dialog-heading"><div><p class="eyebrow">YOUR EVERYDAY FINDS</p><h2 id="cart-title">Your shopping bag</h2></div><button class="icon-button" data-close-dialog aria-label="Close shopping bag"><svg class="icon"><use href="#i-close"/></svg></button></div><div id="cart-empty" class="empty-state"><svg class="icon"><use href="#i-bag"/></svg><h3>Your next favorite is waiting.</h3><p>Discover a little craft to carry with you.</p><button class="button button-primary" data-close-dialog>Keep exploring</button></div><div id="cart-items" class="cart-items"></div><div id="cart-summary" class="cart-summary" hidden><div><span>Subtotal</span><strong id="cart-subtotal">₱0</strong></div><div><span>Shipping</span><span>Complimentary</span></div><div class="cart-total"><span>Total</span><strong id="cart-total">₱0</strong></div><a class="cart-page-link" href="cart.php">View and edit your bag →</a><button class="button button-primary full-width" id="checkout-open">Continue to checkout <svg class="icon"><use href="#i-arrow"/></svg></button><p class="small-note">Orders are saved to your account. Card payments are simulated.</p></div></dialog>
  <dialog id="confirm-dialog" class="small-dialog" aria-labelledby="confirm-title"><h2 id="confirm-title">Remove this bag?</h2><p id="confirm-message">Remove this item from your shopping bag?</p><div class="dialog-actions"><button class="button button-outline" data-close-dialog>Keep it</button><button class="button button-primary" id="confirm-accept">Remove item</button></div></dialog>
  <dialog id="privacy-dialog" class="small-dialog" aria-labelledby="preview-title"><div class="dialog-heading"><h2 id="preview-title">About BAG’Oliya</h2><button class="icon-button" data-close-dialog aria-label="Close preview information"><svg class="icon"><use href="#i-close"/></svg></button></div><p>BAG’Oliya is a student project in development. Products, prices, photos, and maker profiles are illustrative. The hero image is AI generated.</p><p>Your shopping bag, wishlist, and orders are saved to your account. Cash on delivery and simulated card payment are available; no live card payment is processed.</p></dialog>
  <div id="toast" class="toast" role="status" aria-live="polite" aria-atomic="true"></div>`;

function bindSiteNotificationDropdown() {
  const bell = document.getElementById('notifications-open');
  const dropdown = document.getElementById('site-notif-dropdown');
  if (!bell || !dropdown || bell.dataset.bound === '1') return;
  bell.dataset.bound = '1';

  const renderDropdown = () => {
    const state = getDemoState();
    const notifications = getLiveNotifications(state);
    const unread = notifications.filter((item) => !item.read).length;

    dropdown.replaceChildren();
    const title = el('h3', { text: 'Live notifications' });
    const pill = el('span', { class: 'status-pill', 'data-status': unread ? 'Pending' : 'Resolved', text: unread ? `${unread} new` : 'All read' });
    const headerRight = el('div', { style: 'display:flex;align-items:center;gap:8px;' }, pill);

    if (unread > 0) {
      const markAllBtn = el('button', { type: 'button', class: 'text-button', style: 'font-size:10px;', text: 'Mark all read' });
      markAllBtn.addEventListener('click', async () => {
        markLocalNotifIdsRead(state, notifications.map((n) => n.id));
        if (notifications.some((n) => n.dbId)) {
          try { await requestApi('notifications-read', { all: true }); } catch {}
        }
        syncNotificationBadge();
        renderDropdown();
      });
      headerRight.append(markAllBtn);
    }

    dropdown.append(el('div', { class: 'workspace-notif-dropdown-header' }, title, headerRight));

    if (notifications.length === 0) {
      dropdown.append(el('div', { class: 'workspace-notif-dropdown-empty', text: 'No new messages or delivery alerts.' }));
    } else {
      const list = el('ul', { class: 'workspace-notif-dropdown-list' });
      notifications.slice(0, 6).forEach((item) => {
        const link = el('a', { class: 'workspace-notif-dropdown-link', href: item.href || 'notifications.php' },
          el('strong', { text: item.title }),
          el('p', { text: item.message }),
          item.createdAt ? el('time', { text: formatNotificationTime(item.createdAt) }) : null,
        );
        link.addEventListener('click', () => {
          markLocalNotifIdsRead(state, [item.id]);
          if (item.dbId) requestApi('notifications-read', { id: item.dbId }).catch(() => {});
        });
        const card = el('li', { class: `workspace-notif-dropdown-item${item.read ? '' : ' is-unread'}` }, link);
        if (!item.read) {
          const markReadBtn = el('button', { type: 'button', class: 'text-button workspace-notif-mark-btn', text: 'Mark read' });
          markReadBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            markLocalNotifIdsRead(state, [item.id]);
            if (item.dbId) {
              try { await requestApi('notifications-read', { id: item.dbId }); } catch {}
            }
            syncNotificationBadge();
            renderDropdown();
          });
          card.append(markReadBtn);
        }
        list.append(card);
      });
      dropdown.append(list);
    }

    dropdown.append(
      el('div', { class: 'workspace-notif-dropdown-footer' },
        el('a', { href: 'notifications.php', class: 'text-button', text: 'See all notifications →' }),
      ),
    );
  };

  bell.addEventListener('click', (event) => {
    if (window.matchMedia('(max-width: 768px)').matches) {
      window.location.assign('notifications.php');
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const isClosed = dropdown.hidden;
    dropdown.hidden = !isClosed;
    bell.setAttribute('aria-expanded', String(isClosed));
    if (isClosed) renderDropdown();
  });

  document.addEventListener('click', (event) => {
    if (dropdown.hidden) return;
    if (!dropdown.contains(event.target) && !bell.contains(event.target)) {
      dropdown.hidden = true;
      bell.setAttribute('aria-expanded', 'false');
    }
  });
}

function finishShellHydration(page) {
  const account = document.getElementById('account-open');
  const state = getDemoState();
  const session = state.session;
  syncNotificationBadge();
  bindSiteNotificationDropdown();
  if (account) {
    account.href = session ? 'account.php' : 'login.php';
    const profileName = state.profile?.name || session?.name;
    if (session && profileName) {
      const initials = profileName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || 'U';
      account.innerHTML = `<span class="header-avatar" aria-hidden="true">${initials}</span>`;
      account.setAttribute('aria-label', `${profileName} — My account`);
      account.classList.add('has-avatar');
    } else {
      account.innerHTML = '<svg class="icon"><use href="#i-user"/></svg>';
      account.setAttribute('aria-label', session ? 'My account' : 'Sign in');
      account.classList.remove('has-avatar');
    }
  }
  const navPage = page === 'product' ? 'catalog' : (page === 'maker' ? 'makers' : page);
  const active = document.querySelector('[data-nav-page="' + navPage + '"]');
  if (active) {
    active.classList.add('nav-active');
    if (page !== 'product' && page !== 'maker') active.setAttribute('aria-current', 'page');
  }
  const bottomAccount = document.getElementById('mobile-bottom-account');
  if (bottomAccount) {
    bottomAccount.href = session ? 'account.php' : 'login.php';
    const profileName = state.profile?.name || session?.name;
    if (session && profileName) {
      const initials = profileName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || 'U';
      bottomAccount.innerHTML = `<span class="mobile-avatar-icon" aria-hidden="true">${initials}</span><span>Profile</span>`;
      bottomAccount.setAttribute('aria-label', `${profileName} — My account`);
    } else {
      bottomAccount.innerHTML = '<svg class="icon"><use href="#i-user"/></svg><span>Profile</span>';
      bottomAccount.setAttribute('aria-label', session ? 'My account' : 'Sign in');
    }
  }
  const bottomPage = page === 'product' ? 'catalog' : (page === 'maker' ? 'makers' : (['delivery', 'orders', 'wishlist', 'notifications', 'settings', 'login', 'register', 'seller', 'admin'].includes(page) ? 'account' : page));
  const activeBottom = document.querySelector('[data-bottom-page="' + bottomPage + '"]');
  if (activeBottom) activeBottom.classList.add('nav-active');
  const isCustomerPage = ['account', 'orders', 'wishlist', 'delivery', 'settings', 'notifications'].includes(page);
  if (isCustomerPage) {
    document.body.classList.add('is-customer-page');
    const toggle = document.getElementById('customer-menu-toggle');
    if (toggle && !toggle.dataset.bound) {
      toggle.dataset.bound = '1';
      toggle.addEventListener('click', () => {
        const open = document.body.classList.toggle('customer-nav-open');
        toggle.setAttribute('aria-expanded', String(open));
      });
    }
  }
  const form = document.getElementById('search-form');
  const search = document.getElementById('catalog-search');
  if (!form || !search) return;
  const searchingMakers = page === 'makers' || page === 'maker';
  form.action = searchingMakers ? 'makers.php' : 'catalog.php';
  search.value = new URLSearchParams(location.search).get('q') || '';
  search.placeholder = searchingMakers ? 'Search makers, shops, or craft…' : 'Search bags, materials, or makers…';
  document.querySelector('label[for="catalog-search"]').textContent = searchingMakers ? 'Search makers' : 'Search bags';
  form.querySelector('[type="submit"]').setAttribute('aria-label', searchingMakers ? 'Search makers' : 'Search bags');
  if (page === 'makers') {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      search.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('maker-directory-grid')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    });
  }
}

function syncNotificationBadge() {
  const state = getDemoState();
  const link = document.getElementById('notifications-open');
  const badge = document.getElementById('notifications-count');
  if (!link || !badge) return;
  link.hidden = !state.session;
  const unread = getLiveNotifications(state).filter((item) => !item.read).length;
  badge.textContent = String(unread);
  badge.hidden = unread === 0;
  link.setAttribute('aria-label', unread ? `Notifications, ${unread} unread` : 'Notifications');
}
window.addEventListener('storage', (event) => {
  if (!event.key || event.key === 'bagoliya:workspace:v1' || event.key.startsWith('bagoliya:read-notifs:')) syncNotificationBadge();
});

export function mountSiteShell() {
  const page = document.body.dataset.page;
  const mount = () => {
    for (const [id, markup] of [['site-header', headerMarkup], ['site-footer', footerMarkup], ['site-dialogs', dialogsMarkup]]) {
      const placeholder = document.getElementById(id);
      if (!placeholder) continue;
      if (id === 'site-footer' && page !== 'home') placeholder.remove();
      else placeholder.outerHTML = markup;
    }
    finishShellHydration(page);
    window.dispatchEvent(new CustomEvent('bagoliya:shell-mounted', { detail: { page } }));
  };
  mount();
}
