import './app.js';
import { requestApi } from './backend.js';
import { getDemoState } from './demo-store.js';
import { el, showToast, withButtonBusy, getLiveNotifications, markLocalNotifIdsRead, formatNotificationTime } from './ui-utils.js';
import { finishLoading } from './loading.js';

const region = document.getElementById('notifications-content');
const feedback = document.getElementById('notifications-feedback');
let saving = false;

function mountNotificationsNav() {
  const nav = document.getElementById('customer-nav');
  if (!nav || nav.classList.contains('customer-sidebar')) return;
  const state = getDemoState() || {};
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

async function markRead(button, item = null, allNotifications = []) {
  if (saving) return;
  saving = true;
  if (feedback) feedback.hidden = true;
  const state = getDemoState();
  try {
    if (item) {
      markLocalNotifIdsRead(state, [item.id]);
      if (item.dbId) {
        await withButtonBusy(button, () => requestApi('notifications-read', { id: item.dbId }), 'Marking update as read');
      }
    } else {
      markLocalNotifIdsRead(state, allNotifications.map((n) => n.id));
      if (allNotifications.some((n) => n.dbId)) {
        await withButtonBusy(button, () => requestApi('notifications-read', { all: true }), 'Marking updates as read');
      }
    }
    mountNotificationsNav();
    renderNotifications();
    if (feedback) {
      feedback.textContent = item ? 'Notification marked as read.' : 'All notifications marked as read.';
      feedback.classList.remove('is-error');
      feedback.hidden = false;
    }
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel('bagoliya:records'); channel.postMessage('changed'); channel.close();
    }
  } catch (error) {
    if (feedback) {
      feedback.textContent = error.message || 'Your notifications could not be saved. Please try again.';
      feedback.classList.add('is-error');
      feedback.hidden = false;
    }
  } finally {
    saving = false;
  }
}

export function renderNotifications() {
  if (!region) return;
  const state = getDemoState();
  const notifications = getLiveNotifications(state);
  const unread = notifications.filter((item) => !item.read).length;
  const unreadEl = document.getElementById('notifications-unread');
  if (unreadEl) unreadEl.textContent = unread ? `${unread} unread` : 'All caught up';
  region.replaceChildren();
  if (!notifications.length) {
    region.append(el('div', { class: 'notification-empty' }, el('h2', {}, 'Your updates will arrive here.'), el('p', {}, 'When a seller packs, ships, or delivers your bag, or replies to your inquiry, you can follow the live update here.'), el('a', { class: 'button button-outline', href: 'orders.php' }, 'View my orders')));
    finishLoading(region);
    return;
  }
  const all = el('button', { type: 'button', class: 'button button-outline', disabled: !unread }, 'Mark all as read');
  all.addEventListener('click', () => markRead(all, null, notifications));
  const tools = el('div', { class: 'notification-tools' }, el('p', {}, 'Your live delivery milestones, messages, and account updates in one place.'), all);
  const list = el('ul', { class: 'notification-list', 'aria-label': 'Live notifications' });
  for (const notification of notifications) {
    const titleId = `notification-title-${notification.id}`;
    const item = el('li', { class: `notification-card${notification.read ? '' : ' is-unread'}`, 'data-notification-id': notification.id },
      el('div', { class: 'notification-card-heading' }, el('h2', { id: titleId }, notification.title), notification.read ? null : el('span', { class: 'notification-unread-label' }, 'Unread')),
      el('p', { class: 'notification-message' }, notification.message),
      notification.createdAt ? el('time', { datetime: notification.createdAt }, formatNotificationTime(notification.createdAt)) : null);
    const openLink = el('a', { href: notification.href || 'orders.php' }, notification.actionLabel || 'View details →');
    openLink.addEventListener('click', () => markLocalNotifIdsRead(state, [notification.id]));
    const actions = el('div', { class: 'notification-actions' }, openLink);
    if (!notification.read) {
      const read = el('button', { type: 'button', class: 'text-button', 'aria-describedby': titleId }, 'Mark as read');
      read.addEventListener('click', () => markRead(read, notification, notifications));
      actions.append(read);
    }
    item.append(actions);
    list.append(item);
  }
  region.append(tools, list);
  finishLoading(region);
}

mountNotificationsNav();
renderNotifications();
window.addEventListener('storage', (event) => {
  if (!event.key || event.key === 'bagoliya:workspace:v1' || event.key.startsWith('bagoliya:read-notifs:')) {
    mountNotificationsNav();
    renderNotifications();
  }
});
