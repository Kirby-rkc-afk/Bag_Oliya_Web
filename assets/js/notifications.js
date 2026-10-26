import './app.js';
import { backendState, requestApi } from './backend.js';
import { el, showToast, withButtonBusy } from './ui-utils.js';
import { finishLoading } from './loading.js';

const region = document.getElementById('notifications-content');
const feedback = document.getElementById('notifications-feedback');
let saving = false;

function mountNotificationsNav() {
  const nav = document.getElementById('customer-nav');
  if (!nav || nav.classList.contains('customer-sidebar')) return;
  const state = backendState() || {};
  const links = [['account.php', 'Profile', 'account'], ['delivery.php', 'Delivery details', 'delivery'], ['orders.php', 'My orders', 'orders'], ['wishlist.php', 'Wishlist', 'wishlist'], ['seller-application.php', 'Seller application', 'seller-application'], ['notifications.php', 'Notifications', 'notifications'], ['settings.php', 'Settings', 'settings']];
  if (state.session?.role === 'Seller') links[4] = ['seller.php', 'Seller studio', 'seller'];
  else if (state.session?.role === 'Administrator') links[4] = ['admin.php', 'Administration', 'admin'];
  nav.className = 'customer-sidebar';
  nav.setAttribute('aria-label', 'Account');
  nav.replaceChildren(el('div', { class: 'customer-sidebar-heading' }, el('p', { class: 'eyebrow' }, 'MY ACCOUNT'), el('p', { id: 'account-nav-name', class: 'customer-sidebar-name' }, state.profile?.name || 'Your account')), el('div', { class: 'customer-sidebar-links' }, ...links.map(([href, label, key]) => el('a', { href, ...(key === 'notifications' ? { 'aria-current': 'page' } : {}) }, label))));
  const signout = el('button', { type: 'button', class: 'customer-signout' }, 'Log out');
  signout.addEventListener('click', async () => {
    signout.disabled = true;
    try { await requestApi('logout', {}); window.location.assign('login.php'); }
    catch (error) { showToast(error.message, 'error'); signout.disabled = false; }
  });
  nav.append(signout);
  const main = nav.closest('main');
  const content = el('div', { class: 'customer-account-content' }, ...[...main.children].filter((child) => child !== nav));
  const toggle = el('button', { type: 'button', class: 'customer-menu-toggle', 'aria-controls': 'customer-nav', 'aria-expanded': 'false' }, el('span', {}, 'Account menu'), el('span', { class: 'customer-menu-indicator', 'aria-hidden': 'true' }, '+'));
  const mobile = window.matchMedia('(max-width: 800px)');
  let expanded = false;
  const syncMenu = () => {
    toggle.hidden = !mobile.matches;
    nav.hidden = mobile.matches && !expanded;
    toggle.setAttribute('aria-expanded', String(mobile.matches && expanded));
    toggle.querySelector('.customer-menu-indicator').textContent = expanded ? '−' : '+';
  };
  toggle.addEventListener('click', () => { expanded = !expanded; syncMenu(); });
  nav.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobile.matches && expanded) { expanded = false; syncMenu(); toggle.focus(); }
  });
  mobile.addEventListener('change', syncMenu);
  main.classList.add('customer-account-page');
  main.replaceChildren(toggle, el('div', { class: 'customer-account-layout' }, nav, content));
  syncMenu();
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
}

async function markRead(button, body) {
  if (saving) return;
  saving = true;
  feedback.hidden = true;
  try {
    await withButtonBusy(button, () => requestApi('notifications-read', body), 'Marking updates as read');
    mountNotificationsNav();
renderNotifications();
    feedback.textContent = body.all ? 'All your delivery updates are marked as read.' : 'Delivery update marked as read.';
    feedback.classList.remove('is-error');
    feedback.hidden = false;
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel('bagoliya:records'); channel.postMessage('changed'); channel.close();
    }
    window.dispatchEvent(new StorageEvent('storage', { key: 'bagoliya:workspace:v1' }));
  } catch (error) {
    feedback.textContent = error.message || 'Your delivery updates could not be saved. Please try again.';
    feedback.classList.add('is-error'); feedback.hidden = false;
  } finally { saving = false; }
}

export function renderNotifications() {
  if (!region) return;
  const state = backendState();
  const notifications = state?.notifications || [];
  const unread = notifications.filter(item => !item.readAt).length;
  document.getElementById('notifications-unread').textContent = unread ? `${unread} unread` : 'All caught up';
  region.replaceChildren();
  if (!notifications.length) {
    region.append(el('div', { class: 'notification-empty' }, el('h2', {}, 'Your updates will arrive here.'), el('p', {}, 'When a seller packs, ships, or delivers your bag, you can follow the update here. Cancellations appear here too.'), el('a', { class: 'button button-outline', href: 'orders.php' }, 'View my orders')));
    finishLoading(region);
    return;
  }
  const all = el('button', { type: 'button', class: 'button button-outline', disabled: !unread }, 'Mark all as read');
  all.addEventListener('click', () => markRead(all, { all: true }));
  const tools = el('div', { class: 'notification-tools' }, el('p', {}, 'Your latest 100 delivery updates. These updates are saved in your account.'), all);
  const list = el('ul', { class: 'notification-list', 'aria-label': 'Delivery updates' });
  for (const notification of notifications) {
    const titleId = `notification-title-${notification.id}`;
    const item = el('li', { class: `notification-card${notification.readAt ? '' : ' is-unread'}`, 'data-notification-id': notification.id },
      el('div', { class: 'notification-card-heading' }, el('h2', { id: titleId }, notification.title), notification.readAt ? null : el('span', { class: 'notification-unread-label' }, 'Unread')),
      el('p', { class: 'notification-message' }, notification.message),
      el('time', { datetime: notification.createdAt }, dateLabel(notification.createdAt)));
    const actions = el('div', { class: 'notification-actions' }, el('a', { href: `orders.php?id=${encodeURIComponent(notification.orderId)}` }, 'View order'));
    if (!notification.readAt) {
      const read = el('button', { type: 'button', class: 'text-button', 'aria-describedby': titleId }, 'Mark as read');
      read.addEventListener('click', () => markRead(read, { id: notification.id }));
      actions.append(read);
    }
    item.append(actions); list.append(item);
  }
  region.append(tools, list);
  finishLoading(region);
}

mountNotificationsNav();
renderNotifications();
window.addEventListener('storage', event => { if (event.key === 'bagoliya:workspace:v1') mountNotificationsNav();
renderNotifications(); });
