import { getDemoState, CURRENT_SELLER_ID, CURRENT_ADMIN_ID } from './demo-store.js';
import { requestApi } from './backend.js';
import { el, withButtonBusy } from './ui-utils.js';
import { finishLoading } from './loading.js';

const sellerLinks = [['dashboard', 'Overview'], ['products', 'My products'], ['product-form', 'Add product'], ['shop', 'Shop profile'], ['orders', 'Orders & fulfillment'], ['issues', 'Order issues']];
const adminLinks = [['dashboard', 'Overview'], ['sellers', 'Seller applications'], ['orders', 'Order oversight'], ['issues', 'Order issues'], ['products', 'Product moderation'], ['categories', 'Categories'], ['creators', 'Shop moderation'], ['users', 'Users'], ['reviews', 'Review moderation'], ['recovery', 'Password recovery'], ['logs', 'Activity logs']];
let navigationListeners;

function workspaceAlerts(state, admin) {
  if (admin) {
    const pendingApps = (state.applications || []).filter((item) => !item.deletedAt && item.status === 'Pending').length;
    const openIssues = (state.issues || []).filter((item) => !item.deletedAt && item.status !== 'Resolved').length;
    const pendingRecovery = (state.recoveryRequests || []).filter((item) => item.status === 'Pending').length;
    return [
      { title: 'Pending seller applications', count: pendingApps, detail: pendingApps ? `${pendingApps} maker application${pendingApps === 1 ? '' : 's'} awaiting review.` : 'No pending seller applications right now.', href: 'admin.php?view=sellers&status=Pending', action: 'Review applications' },
      { title: 'Open order issues', count: openIssues, detail: openIssues ? `${openIssues} customer or seller report${openIssues === 1 ? '' : 's'} awaiting resolution.` : 'All reported order issues are resolved.', href: 'admin.php?view=issues&status=Open', action: 'Review issues' },
      { title: 'Password recovery requests', count: pendingRecovery, detail: pendingRecovery ? `${pendingRecovery} account recovery request${pendingRecovery === 1 ? '' : 's'} awaiting verification.` : 'No pending password recovery requests.', href: 'admin.php?view=recovery&status=Pending', action: 'Open recovery queue' },
    ];
  }
  const pendingItems = (state.orders || []).reduce((sum, order) => sum + (order.items || []).filter((item) => String(item.sellerId) === String(CURRENT_SELLER_ID) && ['Pending', 'Packed'].includes(item.status)).length, 0);
  const openIssues = (state.issues || []).filter((item) => !item.deletedAt && String(item.sellerId) === String(CURRENT_SELLER_ID) && item.status !== 'Resolved').length;
  const lowStock = (state.products || []).filter((item) => String(item.sellerId) === String(CURRENT_SELLER_ID) && !item.removed && Number(item.stock) <= 2).length;
  return [
    { title: 'Order items to fulfill', count: pendingItems, detail: pendingItems ? `${pendingItems} item${pendingItems === 1 ? '' : 's'} currently Pending or Packed and awaiting shipment.` : 'All your shop order items are shipped or up to date.', href: 'seller.php?view=orders', action: 'Manage orders' },
    { title: 'Open product issues', count: openIssues, detail: openIssues ? `${openIssues} customer issue${openIssues === 1 ? '' : 's'} open for your shop.` : 'No open product issues for your shop.', href: 'seller.php?view=issues', action: 'View issues' },
    { title: 'Low or out-of-stock pieces', count: lowStock, detail: lowStock ? `${lowStock} piece${lowStock === 1 ? '' : 's'} with 2 or fewer left in stock.` : 'All active pieces have healthy stock.', href: 'seller.php?view=products', action: 'Check inventory' },
  ];
}

function setFeedback(id, message, error = false) {
  const target = document.getElementById(id);
  if (!target) return;
  target.textContent = message;
  target.hidden = !message;
  target.classList.toggle('is-error', Boolean(error));
}

function renderWorkspaceNotifications(container, admin, syncBadge) {
  let saving = false;
  const dateLabel = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
  };
  const render = () => {
    const state = getDemoState();
    const alerts = workspaceAlerts(state, admin);
    const activeAlerts = alerts.reduce((sum, item) => sum + item.count, 0);
    const notifications = state.notifications || [];
    const unread = notifications.filter((item) => !item.readAt).length;
    syncBadge();

    const alertCard = el('section', { class: 'ui-card workspace-account-card', 'aria-labelledby': 'workspace-alerts-title' },
      el('div', { class: 'workspace-card-heading' },
        el('h2', { id: 'workspace-alerts-title', text: admin ? 'Administration queue' : 'Studio action items' }),
        el('span', { class: 'status-pill', 'data-status': activeAlerts ? 'Pending' : 'Resolved', text: activeAlerts ? `${activeAlerts} needing attention` : 'All clear' }),
      ),
      el('p', { class: 'ui-muted workspace-card-lead', text: admin ? 'Direct shortcuts to pending reviews and open reports in your workspace.' : 'Direct shortcuts to order items and customer questions in your studio.' }),
      el('div', { class: 'workspace-alert-list' }, ...alerts.map((item) => el('article', { class: 'workspace-alert-item' },
        el('div', { class: 'workspace-alert-copy' },
          el('div', { class: 'workspace-alert-heading' },
            el('h3', { text: item.title }),
            el('span', { class: 'status-pill', 'data-status': item.count ? 'Pending' : 'Resolved', text: item.count ? `${item.count} active` : 'Up to date' }),
          ),
          el('p', { class: 'ui-muted', text: item.detail }),
        ),
        el('a', { class: 'button button-outline', href: item.href, text: `${item.action} →` }),
      ))),
    );

    const feedback = el('p', { id: 'notifications-feedback', class: 'workspace-form-feedback', role: 'status', hidden: true });
    const updatesRegion = el('div', { id: 'notifications-content' });
    const markRead = async (button, body) => {
      if (saving) return;
      saving = true;
      feedback.hidden = true;
      try {
        await withButtonBusy(button, () => requestApi('notifications-read', body), 'Marking updates as read');
        render();
        setFeedback('notifications-feedback', body.all ? 'All your account updates are marked as read.' : 'Update marked as read.');
      } catch (error) {
        setFeedback('notifications-feedback', error.message || 'Your updates could not be saved. Please try again.', true);
      } finally { saving = false; }
    };

    if (!notifications.length) {
      updatesRegion.append(
        el('div', { class: 'notification-empty' },
          el('h3', { text: 'No account updates yet.' }),
          el('p', { class: 'ui-muted', text: 'Order and account notifications saved to your profile will appear here.' }),
        ),
      );
    } else {
      const markAll = el('button', { type: 'button', class: 'button button-outline', disabled: !unread, text: 'Mark all as read' });
      markAll.addEventListener('click', () => markRead(markAll, { all: true }));
      const tools = el('div', { class: 'notification-tools' }, el('p', { class: 'ui-muted', text: 'Your latest account and delivery updates.' }), markAll);
      const list = el('ul', { class: 'notification-list', 'aria-label': 'Account updates' });
      for (const notification of notifications) {
        const titleId = `notification-title-${notification.id}`;
        const item = el('li', { class: `notification-card${notification.readAt ? '' : ' is-unread'}`, 'data-notification-id': notification.id },
          el('div', { class: 'notification-card-heading' },
            el('h3', { id: titleId, text: notification.title }),
            notification.readAt ? null : el('span', { class: 'notification-unread-label', text: 'Unread' }),
          ),
          el('p', { class: 'notification-message', text: notification.message }),
          el('time', { datetime: notification.createdAt, text: dateLabel(notification.createdAt) }),
        );
        const actions = el('div', { class: 'notification-actions' },
          el('a', { href: `${admin ? 'admin.php' : 'seller.php'}?view=orders`, text: 'View workspace orders' }),
        );
        if (!notification.readAt) {
          const readBtn = el('button', { type: 'button', class: 'text-button', 'aria-describedby': titleId, text: 'Mark as read' });
          readBtn.addEventListener('click', () => markRead(readBtn, { id: notification.id }));
          actions.append(readBtn);
        }
        item.append(actions);
        list.append(item);
      }
      updatesRegion.append(tools, list);
    }

    const updatesCard = el('section', { class: 'ui-card workspace-account-card', 'aria-labelledby': 'workspace-updates-title' },
      el('div', { class: 'workspace-card-heading' },
        el('h2', { id: 'workspace-updates-title', text: 'Account & delivery updates' }),
        el('span', { id: 'notifications-unread', class: 'status-pill', 'data-status': unread ? 'Pending' : 'Resolved', text: unread ? `${unread} unread` : 'All caught up' }),
      ),
      feedback,
      updatesRegion,
    );
    container.replaceChildren(alertCard, updatesCard);
  };
  render();
}

export function mountWorkspaceShell({ role, active = 'dashboard', title = 'Overview', description = '' }) {
  const admin = role === 'Administrator' || role === 'Admin';
  const page = admin ? 'admin.php' : 'seller.php';
  const links = admin ? adminLinks : sellerLinks;
  const placeholder = document.getElementById('workspace-shell');
  if (!placeholder) return;
  navigationListeners?.abort();
  navigationListeners = new AbortController();
  const { signal } = navigationListeners;
  const notificationsView = new URLSearchParams(location.search).get('view') === 'notifications';
  const effectiveTitle = notificationsView ? 'Notifications.' : title;
  const effectiveDescription = notificationsView ? (admin ? 'Stay on top of pending applications, order issues, recovery requests, and account updates.' : 'Stay on top of order fulfillment, customer issues, and account updates.') : description;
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
          <a id="workspace-notifications-open" class="workspace-notif-button${notificationsView ? ' active' : ''}" href="${page}?view=notifications"${notificationsView ? ' aria-current="page"' : ''} aria-label="Notifications">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            <span id="workspace-notifications-count" class="workspace-notif-badge" hidden>0</span>
          </a>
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
    const unread = (current.notifications || []).filter((item) => !item.readAt).length;
    const total = unread + workspaceAlerts(current, admin).reduce((sum, item) => sum + item.count, 0);
    const bell = placeholder.querySelector('#workspace-notifications-open');
    const badge = placeholder.querySelector('#workspace-notifications-count');
    if (!bell || !badge) return;
    badge.textContent = String(total);
    badge.hidden = total < 1;
    bell.setAttribute('aria-label', total ? `Notifications (${total} active)` : 'Notifications');
  };
  syncWorkspaceNotifications();
  window.addEventListener('storage', () => syncWorkspaceNotifications(), { signal });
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
