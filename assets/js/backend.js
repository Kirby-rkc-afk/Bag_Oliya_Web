/**
 * ============================================================================
 * BAG'OLIYA — CLIENT-SIDE BACKEND & API CLIENT ENGINE (assets/js/backend.js)
 * ============================================================================
 * Ito ang nag-iisang bridge sa pagitan ng frontend DOM at ng PHP backend:
 * 1. IN-MEMORY SNAPSHOT: Pinapanatili ang live state sa browser memory para sa zero-lag UI updates.
 * 2. AUTOMATIC CSRF ATTACHMENT: Bawat POST mutation ay nilalagyan ng X-CSRF-Token header.
 * 3. REVISION ORDERING: Tinitingnan ang global revision number; hindi pinapayagang i-overwrite
 *    ng lumang response ang mas bagong estado (anti-stale race condition defense).
 * 4. MULTI-TAB BROADCAST: Gumagamit ng BroadcastChannel API ('bagoliya:records')
 *    upang mag-sync ang ibang bukas na tabs kapag nagbago ang session o data.
 * 5. RETRY & EXPIRY RECOVERY: Kapag nag-expire ang session habang nakabukas ang form,
 *    awtomatikong kumukuha ng bagong CSRF token at nagre-retry nang minsan.
 * ============================================================================
 */
import { trackRequest, showConnectionWarning, clearConnectionWarning } from './connection.js';
// Server records are kept in memory for rendering; PHP remains authoritative.
export const backendEnabled = typeof window !== 'undefined' && typeof document !== 'undefined';
let snapshot = null;
let lists = { cart: [], savedIds: [] };
let confirmedLists = { cart: [], savedIds: [] };
let listVersion = 0;
let pendingListVersion = 0;
let csrf = '';
let lastError = '';
let listQueue = Promise.resolve(true);
let refreshInFlight = null;
let requestSequence = 0;
let acceptedSequence = 0;
let initialized = false;
let authGeneration = 0;
const sessionActions = new Set(['login', 'logout', 'register', 'password', 'recovery-reset']);
let authQueue = null;
function notifyTabs() {
  if (typeof BroadcastChannel !== 'function') return;
  const channel = new BroadcastChannel('bagoliya:records'); channel.postMessage('changed'); channel.close();
}
const copy = (value) => JSON.parse(JSON.stringify(value));
export function backendState() { return snapshot ? copy(snapshot) : null; }
export function readLists() { return copy(lists); }
export function getSaveError() { return lastError || 'The server could not save your changes. Please try again.'; }
function accept(result, requestListVersion, sequence) {
  // Background reads can arrive after a committed mutation on a slow tunnel.
  const stale = result.state && snapshot && Number(result.state.revision) < Number(snapshot.revision);
  const newer = result.state && (!snapshot || Number(result.state.revision) > Number(snapshot.revision));
  const current = !stale && (newer || sequence >= acceptedSequence);
  if (result.state && current) snapshot = result.state;
  // A refresh can finish after a save while still carrying its earlier lists.
  if (current && result.lists && !pendingListVersion && requestListVersion === listVersion) {
    confirmedLists = copy(result.lists); lists = copy(confirmedLists);
  }
  if (current) {
    if (result.csrf) csrf = result.csrf;
    acceptedSequence = Math.max(acceptedSequence, sequence);
  }
}
export function requestApi(action, payload = null, options) {
  const execute = async () => {
    try { return await performRequest(action, payload, options); }
    catch (error) {
      // An expired/replaced session can leave an open login form holding its
      // previous CSRF token. The server rejects that request before any login
      // work, so fetch the current session and retry this sign-in exactly once.
      if (action !== 'login' || error.status !== 403 || error.message !== 'Your session changed. Refresh the page and try again.') throw error;
      await performRequest('state');
      return performRequest(action, payload, options);
    }
  };
  if (!sessionActions.has(action)) return execute();
  // Capture generation, CSRF, and the deadline when this auth operation starts,
  // after the preceding operation has installed its rotated session state.
  const request = authQueue ? authQueue.then(execute) : execute();
  const settled = request.then(() => {}, () => {});
  authQueue = settled;
  settled.then(() => { if (authQueue === settled) authQueue = null; });
  return request;
}
async function performRequest(action, payload = null, { timeoutMs = payload === null ? 30000 : 60000 } = {}) {
  const requestListVersion = pendingListVersion ? -1 : listVersion;
  const sequence = ++requestSequence;
  const generation = authGeneration;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const finish = trackRequest(payload !== null);
  try {
  const response = await fetch(`api/index.php?action=${encodeURIComponent(action)}`, { method: payload === null ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store', signal: controller.signal, ...(action === 'lists' ? { keepalive: true } : {}), headers: payload === null ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Accept: 'application/json' }, ...(payload === null ? {} : { body: JSON.stringify(payload) }) });
  let result;
  try { result = await response.json(); } catch (error) {
    if (controller.signal.aborted) throw error;
    throw new Error('The server could not complete this request. Please try again in a moment.');
  }
  if (!response.ok) { lastError = result.error || 'This request could not be completed.'; const error = new Error(lastError); error.status = response.status; throw error; }
  if (generation !== authGeneration) {
    const error = new Error('Your session changed. Refresh the page and try again.'); error.status = 409; throw error;
  }
  const changesSession = sessionActions.has(action);
  if (changesSession) {
    authGeneration += 1;
    snapshot = null; acceptedSequence = 0;
    lists = { cart: [], savedIds: [] }; confirmedLists = copy(lists);
    listVersion += 1; pendingListVersion = 0; listQueue = Promise.resolve(true);
  }
  accept(result, changesSession ? listVersion : requestListVersion, sequence);
  if (changesSession) notifyTabs();
  return result;
  } catch (error) {
    if (controller.signal.aborted) throw new Error(payload === null ? 'The connection timed out. Check your connection and try again.' : 'The connection timed out. Refresh to check whether your change was saved before trying again.');
    if (error instanceof TypeError || /^(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.)$/.test(error.message)) throw new Error('Unable to connect. Check your internet connection and try again.');
    throw error;
  } finally { clearTimeout(timeout); finish(); }
}
export async function saveBackend(state) {
  try {
    const command = state.logs?.[0]?.action;
    if (!command) throw new Error('The update has no action. Refresh the page and try again.');
    await requestApi('commit', { revision: state.revision, command, state });
    lastError = '';
    notifyTabs();
    return true;
  } catch (error) { if ([401,409].includes(error.status)) await refreshBackend().catch(() => {}); lastError = error.message; return false; }
}
export function saveLists(next) {
  if (!snapshot?.session) { window.location.assign('login.php'); return Promise.resolve(false); }
  const generation = authGeneration;
  const owner = snapshot.session.userId;
  const version = ++listVersion;
  pendingListVersion = version;
  lists = { cart: copy(next.cart || []), savedIds: copy(next.savedIds || []) };
  const submitted = copy(lists);
  listQueue = listQueue.then(async () => {
    if (generation !== authGeneration || String(snapshot?.session?.userId) !== String(owner)) return false;
    try {
      const result = await requestApi('lists', submitted);
      confirmedLists = copy(result.lists);
      if (pendingListVersion === version) { pendingListVersion = 0; lists = copy(confirmedLists); }
      lastError = ''; return true;
    } catch (error) {
      if (generation !== authGeneration || String(snapshot?.session?.userId) !== String(owner)) return false;
      if (pendingListVersion === version) { pendingListVersion = 0; lists = copy(confirmedLists); }
      await refreshBackend().catch(() => {});
      lastError = error.message;
      window.dispatchEvent(new Event('bagoliya:cart-updated')); window.dispatchEvent(new CustomEvent('bagoliya:server-error', { detail: lastError })); return false;
    }
  });
  return listQueue;
}
export async function flushLists() {
  let pending;
  let saved;
  do { pending = listQueue; saved = await pending; } while (pending !== listQueue);
  return saved;
}
export function refreshBackend() {
  if (!refreshInFlight) {
    const before = snapshot?.session;
    refreshInFlight = requestApi('state').then((result) => {
      clearConnectionWarning();
      const after = snapshot?.session;
      if (initialized && (String(before?.userId || '') !== String(after?.userId || '') || before?.role !== after?.role)) window.location.reload();
      return result;
    }).catch((error) => {
      if (initialized) showConnectionWarning(error.message, async () => {
        await refreshBackend();
        window.dispatchEvent(new StorageEvent('storage', { key: 'bagoliya:workspace:v1' }));
      });
      throw error;
    }).finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}
if (backendEnabled) {
  try {
    await refreshBackend();
    const page = document.body.dataset.page || document.body.dataset.workspace;
    const privatePages = ['account','delivery','settings','wishlist','orders','notifications','seller-application','cart','checkout','confirmation','seller','admin'];
    if (privatePages.includes(page) && !snapshot.session) { window.location.replace('login.php'); throw new Error('Please sign in to continue.'); }
    if ((page === 'admin' && snapshot.session?.role !== 'Administrator') || (page === 'seller' && snapshot.session?.role !== 'Seller')) { window.location.replace('access-denied.php'); throw new Error('This workspace requires the appropriate account role.'); }
    initialized = true;
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel('bagoliya:records');
      channel.onmessage = async () => { await refreshBackend().catch(() => {}); window.dispatchEvent(new StorageEvent('storage', { key: 'bagoliya:workspace:v1' })); };
    }
    window.addEventListener('focus', () => refreshBackend().then(() => window.dispatchEvent(new StorageEvent('storage', { key: 'bagoliya:workspace:v1' }))).catch(() => {}));
    window.addEventListener('pageshow', (event) => { if (event.persisted) refreshBackend().then(() => window.dispatchEvent(new StorageEvent('storage', { key: 'bagoliya:workspace:v1' }))).catch(() => {}); });
  } catch (error) {
    const alert = document.createElement('main'); alert.className = 'container connection-recovery'; alert.style.padding = '4rem 1.5rem';
    const title = document.createElement('h1'); title.textContent = 'BAG’Oliya needs a connection';
    const message = document.createElement('p'); message.textContent = error.message;
    const help = document.createElement('p'); help.textContent = 'Your connection may have paused. Check your connection, then reload to reconnect.';
    const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'button button-primary'; retry.textContent = 'Try again';
    retry.addEventListener('click', () => window.location.reload());
    alert.append(title, message, help, retry); document.body.replaceChildren(alert); throw error;
  }
}
