// Keep one guest's add-to-bag choice in this tab until they sign in.
const KEY = 'bagoliya:cart-intent:v1';
const MAX_AGE = 60 * 60 * 1000;

function browserStorage() { try { return globalThis.sessionStorage; } catch { return null; } }
function write(intent, storage) {
  try { storage.setItem(KEY, JSON.stringify(intent)); return true; } catch { return false; }
}
export function clearCartIntent(storage = browserStorage()) {
  try { storage.removeItem(KEY); } catch { /* A completed target cannot add twice. */ }
}
export function readCartIntent(storage = browserStorage(), now = Date.now()) {
  try {
    const intent = JSON.parse(storage.getItem(KEY) || 'null');
    if (!intent) return null;
    if (!Number.isSafeInteger(intent.id) || intent.id < 1 || !Number.isSafeInteger(intent.quantity) || intent.quantity < 1
      || !Number.isFinite(intent.createdAt) || now < intent.createdAt || now - intent.createdAt > MAX_AGE
      || (intent.userId != null && (!Number.isSafeInteger(intent.userId) || intent.userId < 1))
      || (intent.targetQuantity != null && (!Number.isSafeInteger(intent.targetQuantity) || intent.targetQuantity < 1))) {
      clearCartIntent(storage); return null;
    }
    return intent;
  } catch { clearCartIntent(storage); return null; }
}
export function rememberCartIntent(id, quantity, storage = browserStorage(), now = Date.now()) {
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(quantity) || quantity < 1) return false;
  return write({ id, quantity, createdAt: now }, storage);
}

export async function resumeCartIntent({ userId, products, ownedSellerIds = [], readLists, saveLists, storage = browserStorage(), now = Date.now() }) {
  const intent = readCartIntent(storage, now);
  if (!intent || !userId) return { status: 'none' };
  if (intent.userId != null && intent.userId !== Number(userId)) {
    clearCartIntent(storage); return { status: 'different-account' };
  }
  const product = products.find((item) => item.id === intent.id);
  if (!product || product.stock < 1 || ownedSellerIds.includes(product.sellerId)) {
    clearCartIntent(storage); return { status: 'unavailable' };
  }
  const lists = readLists();
  const cart = lists.cart.map((line) => ({ ...line }));
  const line = cart.find((item) => item.id === intent.id);
  const current = line?.quantity || 0;
  // Persist an absolute target before saving. Retrying after a lost response
  // must not add the same quantity a second time or affect another account.
  const targetQuantity = Math.min(product.stock, intent.targetQuantity ?? current + intent.quantity);
  const claimed = { ...intent, userId: Number(userId), targetQuantity };
  if (!write(claimed, storage)) return { status: 'failed' };
  const quantity = Math.min(product.stock, Math.max(current, targetQuantity));
  if (quantity === current) {
    clearCartIntent(storage); return { status: 'full', name: product.name };
  }
  if (line) line.quantity = quantity;
  else cart.push({ id: product.id, quantity });
  if (!await saveLists({ ...lists, cart })) return { status: 'failed' };
  clearCartIntent(storage);
  return { status: 'added', name: product.name, added: Math.max(0, quantity - current), adjusted: quantity - current < intent.quantity };
}
