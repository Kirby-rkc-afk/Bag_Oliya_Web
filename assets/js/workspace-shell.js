import { getDemoState, CURRENT_SELLER_ID, CURRENT_ADMIN_ID } from './demo-store.js';
import { finishLoading } from './loading.js';

const sellerLinks = [['dashboard', 'Overview'], ['products', 'My products'], ['product-form', 'Add product'], ['shop', 'Shop profile'], ['orders', 'Orders & fulfillment'], ['issues', 'Order issues']];
const adminLinks = [['dashboard', 'Overview'], ['sellers', 'Seller applications'], ['orders', 'Order oversight'], ['issues', 'Order issues'], ['products', 'Product moderation'], ['categories', 'Categories'], ['creators', 'Shop moderation'], ['users', 'Users'], ['reviews', 'Review moderation'], ['recovery', 'Password recovery'], ['logs', 'Activity logs']];
let navigationListeners;

export function mountWorkspaceShell({ role, active = 'dashboard', title = 'Overview', description = '' }) {
  const admin = role === 'Administrator' || role === 'Admin';
  const page = admin ? 'admin.php' : 'seller.php';
  const links = admin ? adminLinks : sellerLinks;
  const placeholder = document.getElementById('workspace-shell');
  if (!placeholder) return;
  navigationListeners?.abort();
  navigationListeners = new AbortController();
  const { signal } = navigationListeners;
  document.body.classList.add('workspace-body');
  placeholder.innerHTML = `<a class="skip-link" href="#workspace-content">Skip to content</a>
    <aside class="workspace-sidebar">
      <button class="workspace-sidebar-close" type="button" aria-label="Close workspace navigation">×</button>
      <a class="workspace-brand" href="index.php"><img src="assets/images/brand-mark.svg" alt="" width="30" height="36"><span>BAG’Oliya<small>${admin ? 'ADMINISTRATOR' : 'SELLER STUDIO'}</small></span></a>
      <p class="sidebar-eyebrow">YOUR WORKSPACE</p>
      <nav id="workspace-nav" aria-label="${admin ? 'Administrator' : 'Seller'} navigation">${links.map(([key, label]) => `<a href="${page}?view=${key}"${key === active ? ' class="active" aria-current="page"' : ''}><span class="sidebar-nav-mark" aria-hidden="true">${{ dashboard: '◫', products: '▣', 'product-form': '+', shop: '⌂', orders: '≡', issues: '!', sellers: '◇', categories: '⊞', creators: '◉', users: '♙', reviews: '★', recovery: '↻', logs: '◷' }[key]}</span>${label}</a>`).join('')}</nav>
      <div class="workspace-sidebar-bottom"><p>Inspired by craft.<br>Made for your everyday.</p><a href="settings.php">Account settings</a><a href="index.php">← Back to storefront</a></div>
    </aside>
    <div class="workspace-main">
      <header class="workspace-topbar"><button class="workspace-menu-button" aria-expanded="false" aria-controls="workspace-nav" aria-label="Toggle workspace navigation">☰</button><span class="workspace-path">BAG’Oliya <span>/</span> ${admin ? 'Administration' : 'Seller studio'}</span><a class="workspace-account-link" href="account.php">My account</a><span class="workspace-avatar" aria-label="${admin ? 'Alex Reyes' : 'Lina Mendoza'}">${admin ? 'AR' : 'LM'}</span></header>
      <main id="main" class="workspace-main-content"><div class="workspace-page-heading"><div><p class="eyebrow">${admin ? 'KEEP THINGS RUNNING BEAUTIFULLY' : 'A LITTLE CRAFT. A LOT OF POSSIBILITY.'}</p><h1 id="workspace-title" tabindex="-1"></h1><p id="workspace-description"></p></div><span class="workspace-demo-badge">CONNECTED</span></div><div id="workspace-content"></div><p class="workspace-footnote">Changes are saved to your BAG’Oliya account.</p></main>
    </div>`;
  document.getElementById('workspace-title').textContent = title;
  document.getElementById('workspace-description').textContent = description;
  const state = getDemoState();
  const person = admin ? state.users.find((user) => String(user.id) === String(CURRENT_ADMIN_ID)) : state.creators.find((creator) => creator.sellerId === CURRENT_SELLER_ID);
  const personName = person?.name || (admin ? 'Administrator' : 'Seller');
  const avatar = document.querySelector('.workspace-avatar');
  avatar.textContent = personName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  avatar.setAttribute('aria-label', personName);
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
      const links = [...sidebar.querySelectorAll('a[href], button:not(:disabled)')];
      const first = links[0];
      const last = links.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }, { signal });
  mobile.addEventListener('change', () => setNavigation(false), { signal });
  setNavigation(false);
  finishLoading(placeholder);
}

