import { getDemoState, CURRENT_SELLER_ID, CURRENT_ADMIN_ID } from './demo-store.js';
import { requestApi } from './backend.js';
import { el, withButtonBusy, getLiveNotifications, markLocalNotifIdsRead, formatNotificationTime } from './ui-utils.js';
import { finishLoading } from './loading.js';

const sellerLinks = [['dashboard', 'Overview'], ['products', 'My products'], ['product-form', 'Add product'], ['shop', 'Shop profile'], ['orders', 'Orders & fulfillment'], ['issues', 'Order issues']];
const adminLinks = [['dashboard', 'Overview'], ['sellers', 'Seller applications'], ['orders', 'Order oversight'], ['issues', 'Order issues'], ['products', 'Product moderation'], ['categories', 'Categories'], ['creators', 'Shop moderation'], ['users', 'Users'], ['reviews', 'Review moderation'], ['recovery', 'Password recovery']];
let navigationListeners;

function setFeedback(id, message, error = false) {
  const target = document.getElementById(id);
  if (!target) return;
  target.textContent = message;
  target.hidden = !message;
  target.classList.toggle('is-error', Boolean(error));
}

function workspaceNotifs(state, admin) {
  const roleOverride = admin ? 'Administrator' : 'Seller';
  return getLiveNotifications(state, { roleOverride, sellerIdOverride: admin ? '' : CURRENT_SELLER_ID });
}

function renderWorkspaceNotifications(container, admin, syncBadge) {
  let saving = false;
  const roleOverride = admin ? 'Administrator' : 'Seller';
  const render = () => {
    const state = getDemoState();
    const notifications = workspaceNotifs(state, admin);
    const unread = notifications.filter((item) => !item.read).length;
    syncBadge();

    const feedback = el('p', { id: 'notifications-feedback', class: 'workspace-form-feedback', role: 'status', hidden: true });
    const updatesRegion = el('div', { id: 'notifications-content' });

    const markRead = async (button, item = null) => {
      if (saving) return;
      saving = true;
      feedback.hidden = true;
      try {
        if (item) {
          markLocalNotifIdsRead(state, [item.id], roleOverride);
          if (item.dbId) await withButtonBusy(button, () => requestApi('notifications-read', { id: item.dbId }), 'Marking as read');
        } else {
          markLocalNotifIdsRead(state, notifications.map((n) => n.id), roleOverride);
          if (notifications.some((n) => n.dbId)) await withButtonBusy(button, () => requestApi('notifications-read', { all: true }), 'Marking all as read');
        }
        render();
        setFeedback('notifications-feedback', item ? 'Message marked as read.' : 'All messages marked as read.');
      } catch (error) {
        setFeedback('notifications-feedback', error.message || 'Could not update notification status.', true);
      } finally {
        saving = false;
      }
    };

    if (!notifications.length) {
      updatesRegion.append(
        el('div', { class: 'notification-empty' },
          el('h3', { text: 'No live notifications right now.' }),
          el('p', { class: 'ui-muted', text: 'Incoming order updates, customer messages, and account alerts will appear here.' }),
        ),
      );
    } else {
      const markAll = el('button', { type: 'button', class: 'button button-outline', disabled: !unread, text: 'Mark all as read' });
      markAll.addEventListener('click', () => markRead(markAll, null));
      const tools = el('div', { class: 'notification-tools' }, el('p', { class: 'ui-muted', text: 'Click any message to open the conversation or order directly.' }), markAll);
      const list = el('ul', { class: 'notification-list', 'aria-label': 'Live notifications' });
      for (const notification of notifications) {
        const titleId = `notification-title-${notification.id}`;
        const item = el('li', { class: `notification-card${notification.read ? '' : ' is-unread'}`, 'data-notification-id': notification.id },
          el('div', { class: 'notification-card-heading' },
            el('h3', { id: titleId, text: notification.title }),
            notification.read ? null : el('span', { class: 'notification-unread-label', text: 'New' }),
          ),
          el('p', { class: 'notification-message', text: notification.message }),
          notification.createdAt ? el('time', { datetime: notification.createdAt, text: formatNotificationTime(notification.createdAt) }) : null,
        );
        const openLink = el('a', { href: notification.href, text: notification.actionLabel || 'Open message →' });
        openLink.addEventListener('click', () => markLocalNotifIdsRead(state, [notification.id], roleOverride));
        const actions = el('div', { class: 'notification-actions' }, openLink);
        if (!notification.read) {
          const readBtn = el('button', { type: 'button', class: 'text-button', 'aria-describedby': titleId, text: 'Mark as read' });
          readBtn.addEventListener('click', () => markRead(readBtn, notification));
          actions.append(readBtn);
        }
        item.append(actions);
        list.append(item);
      }
      updatesRegion.append(tools, list);
    }

    const updatesCard = el('section', { class: 'ui-card workspace-account-card', 'aria-labelledby': 'workspace-updates-title' },
      el('div', { class: 'workspace-card-heading' },
        el('h2', { id: 'workspace-updates-title', text: 'Live notifications' }),
        el('span', { id: 'notifications-unread', class: 'status-pill', 'data-status': unread ? 'Pending' : 'Resolved', text: unread ? `${unread} unread` : 'All caught up' }),
      ),
      feedback,
      updatesRegion,
    );
    container.replaceChildren(updatesCard);
  };
  render();
}

export function mountWorkspaceShell({ role, active = 'dashboard', title = 'Overview', description = '' }) {
  const admin = role === 'Administrator' || role === 'Admin';
  const roleOverride = admin ? 'Administrator' : 'Seller';
  const page = admin ? 'admin.php' : 'seller.php';
  const links = admin ? adminLinks : sellerLinks;
  const placeholder = document.getElementById('workspace-shell');
  if (!placeholder) return;
  navigationListeners?.abort();
  navigationListeners = new AbortController();
  const { signal } = navigationListeners;
  const notificationsView = new URLSearchParams(location.search).get('view') === 'notifications';
  const effectiveTitle = notificationsView ? 'Notifications.' : title;
  const effectiveDescription = notificationsView ? 'Live messages, customer inquiries, and order updates for your workspace.' : description;
  const contentId = notificationsView ? 'workspace-shared-content' : 'workspace-content';

  document.body.classList.add('workspace-body');
  placeholder.innerHTML = `<a class="skip-link" href="#${contentId}">Skip to content</a>
    <aside class="workspace-sidebar">
      <button class="workspace-sidebar-close" type="button" aria-label="Close workspace navigation">×</button>
      <a class="workspace-brand" href="index.php"><img src="assets/images/brand-mark.svg" alt="" width="30" height="36"><span>BAG’Oliya<small>${admin ? 'ADMINISTRATOR' : 'SELLER STUDIO'}</small></span></a>
      <p class="sidebar-eyebrow">YOUR WORKSPACE</p>
      <nav id="workspace-nav" aria-label="${admin ? 'Administrator' : 'Seller'} navigation">${links.map(([key, label]) => `<a href="${page}?view=${key}"${!notificationsView && key === active ? ' class="active" aria-current="page"' : ''}><span class="sidebar-nav-mark" aria-hidden="true">${{ dashboard: '◫', products: '▣', 'product-form': '+', shop: '⌂', orders: '≡', issues: '!', sellers: '◇', categories: '⊞', creators: '◉', users: '♙', reviews: '★', recovery: '↻', logs: '◷' }[key]}</span>${label}</a>`).join('')}</nav>
      <div class="workspace-sidebar-bottom">
        <div class="workspace-user">
          <span class="workspace-avatar" aria-hidden="true"></span>
          <span class="workspace-user-copy"><strong class="workspace-user-name"></strong><small>${admin ? 'Administrator' : 'Seller'}</small></span>
        </div>
        <a class="workspace-back-link" href="account.php">← Back to my account</a>
      </div>
    </aside>
    <div class="workspace-main">
      <header class="workspace-topbar">
        <button class="workspace-menu-button" aria-expanded="false" aria-controls="workspace-nav" aria-label="Toggle workspace navigation">☰</button>
        <span class="workspace-path">BAG’Oliya <span>/</span> ${admin ? 'Administration' : 'Seller studio'}</span>
        <div class="workspace-topbar-actions">
          <button id="workspace-notifications-open" type="button" class="workspace-notif-button${notificationsView ? ' active' : ''}" aria-label="Notifications" aria-expanded="false" aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            <span id="workspace-notifications-count" class="workspace-notif-badge" hidden>0</span>
          </button>
          <div id="workspace-notif-dropdown" class="workspace-notif-dropdown" role="dialog" aria-label="Live notifications" hidden></div>
        </div>
      </header>
      <main id="main" class="workspace-main-content"><div class="workspace-page-heading"><div><p class="eyebrow">${admin ? 'KEEP THINGS RUNNING BEAUTIFULLY' : 'A LITTLE CRAFT. A LOT OF POSSIBILITY.'}</p><h1 id="workspace-title" tabindex="-1"></h1><p id="workspace-description"></p></div><span class="workspace-demo-badge">CONNECTED</span></div><div id="${contentId}"></div><p class="workspace-footnote">Changes are saved to your BAG’Oliya account.</p></main>
    </div>`;
  document.getElementById('workspace-title').textContent = effectiveTitle;
  document.getElementById('workspace-description').textContent = effectiveDescription;
  const state = getDemoState();
  const person = admin ? state.users.find((user) => String(user.id) === String(CURRENT_ADMIN_ID)) : state.creators.find((creator) => creator.sellerId === CURRENT_SELLER_ID);
  const personName = person?.name || state.profile?.name || (admin ? 'Administrator' : 'Seller');
  placeholder.querySelector('.workspace-avatar').textContent = personName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  placeholder.querySelector('.workspace-user-name').textContent = personName;

  const syncWorkspaceNotifications = () => {
    const current = getDemoState();
    const unread = workspaceNotifs(current, admin).filter((item) => !item.read).length;
    const bell = placeholder.querySelector('#workspace-notifications-open');
    const badge = placeholder.querySelector('#workspace-notifications-count');
    if (!bell || !badge) return;
    badge.textContent = String(unread);
    badge.hidden = unread < 1;
    bell.setAttribute('aria-label', unread ? `Notifications (${unread} unread)` : 'Notifications');
  };
  syncWorkspaceNotifications();
  window.addEventListener('storage', () => syncWorkspaceNotifications(), { signal });

  const bell = placeholder.querySelector('#workspace-notifications-open');
  const dropdown = placeholder.querySelector('#workspace-notif-dropdown');

  const renderDropdown = () => {
    if (!dropdown) return;
    const current = getDemoState();
    const notifications = workspaceNotifs(current, admin);
    const unread = notifications.filter((item) => !item.read).length;

    dropdown.replaceChildren();

    const title = el('h3', { text: 'Live notifications' });
    const pill = el('span', { class: 'status-pill', 'data-status': unread ? 'Pending' : 'Resolved', text: unread ? `${unread} new` : 'All read' });
    const headerRight = el('div', { style: 'display:flex;align-items:center;gap:8px;' }, pill);

    if (unread > 0) {
      const markAllBtn = el('button', { type: 'button', class: 'text-button', style: 'font-size:10px;', text: 'Mark all read' });
      markAllBtn.addEventListener('click', async () => {
        markLocalNotifIdsRead(current, notifications.map((n) => n.id), roleOverride);
        if (notifications.some((n) => n.dbId)) {
          try { await requestApi('notifications-read', { all: true }); } catch {}
        }
        syncWorkspaceNotifications();
        renderDropdown();
      });
      headerRight.append(markAllBtn);
    }

    dropdown.append(el('div', { class: 'workspace-notif-dropdown-header' }, title, headerRight));

    if (notifications.length === 0) {
      dropdown.append(el('div', { class: 'workspace-notif-dropdown-empty', text: 'No new messages or order alerts.' }));
    } else {
      const list = el('ul', { class: 'workspace-notif-dropdown-list' });
      notifications.slice(0, 6).forEach((item) => {
        const link = el('a', { class: 'workspace-notif-dropdown-link', href: item.href },
          el('strong', { text: item.title }),
          el('p', { text: item.message }),
          item.createdAt ? el('time', { text: formatNotificationTime(item.createdAt) }) : null,
        );
        link.addEventListener('click', () => {
          markLocalNotifIdsRead(current, [item.id], roleOverride);
          if (item.dbId) requestApi('notifications-read', { id: item.dbId }).catch(() => {});
        });

        const card = el('li', { class: `workspace-notif-dropdown-item${item.read ? '' : ' is-unread'}` }, link);
        if (!item.read) {
          const markReadBtn = el('button', { type: 'button', class: 'text-button workspace-notif-mark-btn', text: 'Mark read' });
          markReadBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            markLocalNotifIdsRead(current, [item.id], roleOverride);
            if (item.dbId) {
              try { await requestApi('notifications-read', { id: item.dbId }); } catch {}
            }
            syncWorkspaceNotifications();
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

  bell?.addEventListener('click', (event) => {
    if (window.matchMedia('(max-width: 768px)').matches) {
      window.location.assign('notifications.php');
      return;
    }
    event.stopPropagation();
    if (!dropdown) return;
    const isClosed = dropdown.hidden;
    dropdown.hidden = !isClosed;
    bell.classList.toggle('is-open', isClosed);
    bell.setAttribute('aria-expanded', String(isClosed));
    if (isClosed) renderDropdown();
  });

  document.addEventListener('click', (event) => {
    if (!dropdown || dropdown.hidden) return;
    if (!dropdown.contains(event.target) && !bell.contains(event.target)) {
      dropdown.hidden = true;
      bell.classList.remove('is-open');
      bell.setAttribute('aria-expanded', 'false');
    }
  }, { signal });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dropdown && !dropdown.hidden) {
      dropdown.hidden = true;
      bell.classList.remove('is-open');
      bell.setAttribute('aria-expanded', 'false');
      bell.focus();
    }
  }, { signal });
  if (notificationsView) renderWorkspaceNotifications(document.getElementById('workspace-shared-content'), admin, syncWorkspaceNotifications);

  const sidebar = placeholder.querySelector('.workspace-sidebar');
  const toggle = placeholder.querySelector('.workspace-menu-button');
  const close = placeholder.querySelector('.workspace-sidebar-close');
  const main = placeholder.querySelector('.workspace-main');
  const mobile = window.matchMedia('(max-width: 760px)');
  function setNavigation(open, returnFocus = false) {
    const expanded = mobile.matches && open;
    document.body.classList.toggle('workspace-nav-open', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    sidebar.inert = mobile.matches && !expanded;
    main.inert = expanded;
    if (expanded) close.focus({ preventScroll: true });
    else if (returnFocus && mobile.matches) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => setNavigation(!document.body.classList.contains('workspace-nav-open')));
  close.addEventListener('click', () => setNavigation(false, true));
  document.addEventListener('keydown', (event) => {
    if (!mobile.matches || !document.body.classList.contains('workspace-nav-open')) return;
    if (event.key === 'Escape') { event.preventDefault(); setNavigation(false, true); }
    if (event.key === 'Tab') {
      const focusable = [...sidebar.querySelectorAll('a[href], button:not(:disabled)')];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }, { signal });
  mobile.addEventListener('change', () => setNavigation(false), { signal });
  setNavigation(false);
  finishLoading(placeholder);
}
