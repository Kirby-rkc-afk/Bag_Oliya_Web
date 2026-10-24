export const ITEM_STATUSES = Object.freeze(['Pending', 'Packed', 'Shipped', 'Delivered', 'Cancelled']);
export const ISSUE_TYPES = Object.freeze(['Item not received', 'Damaged item', 'Wrong item', 'Seller not responding', 'Other']);
const issueCodes = { 'Item not received': 'not_received', 'Damaged item': 'damaged', 'Wrong item': 'wrong_item', 'Seller not responding': 'seller_not_responding', Other: 'other' };
const nextItemStatus = { Pending: 'Packed', Packed: 'Shipped', Shipped: 'Delivered' };
const same = (left, right) => String(left) === String(right);
const fail = (error) => ({ ok: false, error });
const text = (value) => String(value || '').trim();
let sequence = 0;
const newId = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${++sequence}`}`;

function itemStatus(value) {
  if (value === 'Processing') return 'Packed';
  if (value === 'Completed') return 'Delivered';
  return ITEM_STATUSES.includes(value) ? value : 'Pending';
}

// Cancelled lines do not hold up remaining fulfillment. Mixed Pending/Packed
// work remains Processing; Shipped/Delivered work remains Shipped until complete.
export function orderStatusFromItems(items = []) {
  if (!items.length) return 'Pending';
  const active = items.filter((item) => item.status !== 'Cancelled');
  if (!active.length) return 'Cancelled';
  if (active.every((item) => item.status === 'Pending')) return 'Pending';
  if (active.every((item) => item.status === 'Delivered')) return 'Delivered';
  if (active.some((item) => ['Pending', 'Packed'].includes(item.status))) return 'Processing';
  return 'Shipped';
}

export function normalizeOrderState(state) {
  state.orders = (Array.isArray(state.orders) ? state.orders : []).map((order) => {
    const used = new Set();
    const items = (Array.isArray(order.items) ? order.items : []).map((item, index) => {
      let id = String(item.id || item.itemId || `${order.id}-item-${index + 1}`);
      if (used.has(id)) id = `${order.id}-item-${index + 1}`;
      used.add(id);
      const status = itemStatus(item.status || item.itemStatus || order.status);
      return { ...item, id, status, stockReserved: item.stockReserved ?? status !== 'Cancelled', stockRestored: item.stockRestored ?? status === 'Cancelled' };
    });
    return { ...order, items, status: orderStatusFromItems(items) };
  });
  state.issues = (Array.isArray(state.issues) ? state.issues : []).map((issue) => ({ ...issue, reporterRole: issue.reporterRole || 'Customer', typeCode: issue.typeCode || issueCodes[issue.type] || 'other', responses: Array.isArray(issue.responses) ? issue.responses : [], editHistory: Array.isArray(issue.editHistory) ? issue.editHistory : [] }));
  state.orderModelVersion = 2;
  return state;
}

export function allItemsPending(order) {
  return Boolean(order?.items?.length) && order.items.every((item) => item.status === 'Pending');
}

export function canCancelOrder(order, customerId) {
  return Boolean(order) && same(order.customerId ?? order.userId, customerId) && allItemsPending(order);
}

export function sellerOrderItems(order, sellerId) {
  return (order?.items || []).filter((item) => same(item.sellerId, sellerId));
}

function lookup(state, orderId, itemId) {
  const order = (state.orders || []).find((entry) => same(entry.id, orderId));
  const item = order?.items.find((entry) => same(entry.id, itemId));
  return { order, item };
}

function restoreReservedStock(state, item) {
  if (item.stockRestored || item.stockReserved === false) return;
  const product = (state.products || []).find((entry) => same(entry.id, item.productId));
  if (product) product.stock = Math.max(0, Number(product.stock) || 0) + Math.max(0, Number(item.quantity) || 0);
  item.stockRestored = true;
}

export function advanceSellerItem(state, { orderId, itemId, sellerId, nextStatus }) {
  const { order, item } = lookup(state, orderId, itemId);
  if (!item || !same(item.sellerId, sellerId)) return fail('You can update only order items belonging to your shop.');
  if (!ITEM_STATUSES.includes(nextStatus) || !nextItemStatus[item.status] || nextItemStatus[item.status] !== nextStatus) return fail('Follow Pending → Packed → Shipped → Delivered. Finished or cancelled items cannot advance.');
  item.status = nextStatus;
  item.updatedAt = new Date().toISOString();
  order.status = orderStatusFromItems(order.items);
  return { ok: true, order, item };
}

export function cancelCustomerOrder(state, { orderId, customerId }) {
  const order = (state.orders || []).find((entry) => same(entry.id, orderId));
  if (!canCancelOrder(order, customerId)) return fail('You can cancel your order only while every item is Pending.');
  const now = new Date().toISOString();
  for (const item of order.items) {
    restoreReservedStock(state, item);
    item.status = 'Cancelled';
    item.updatedAt = now;
  }
  order.status = orderStatusFromItems(order.items);
  return { ok: true, order };
}

export function createOrderIssue(state, { orderId, itemId, customerId, sellerId, type, description }) {
  const { order, item } = lookup(state, orderId, itemId);
  const sellerReporting = sellerId != null && text(sellerId) !== '';
  if (!item || (sellerReporting ? !same(item.sellerId, sellerId) : !same(order.customerId ?? order.userId, customerId))) return fail('You can report only an order item that belongs to you as buyer or seller.');
  if (!ISSUE_TYPES.includes(type)) return fail('Choose an issue type.');
  const message = text(description);
  if (message.length < 20 || message.length > 500) return fail('Describe the issue in 20 to 500 characters.');
  state.issues ||= [];
  if (state.issues.some((issue) => !issue.deletedAt && same(issue.orderId, orderId) && same(issue.itemId, itemId) && issue.status !== 'Resolved')) return fail('An open issue already exists for this item. Follow its updates below.');
  const reporter = sellerReporting ? (state.creators || []).find((entry) => same(entry.sellerId, sellerId)) : (state.users || []).find((entry) => same(entry.id, customerId));
  const issue = { id: newId('ISSUE'), orderId: order.id, itemId: item.id, customerId: order.customerId ?? order.userId, sellerId: item.sellerId, reporterRole: sellerReporting ? 'Seller' : 'Customer', reporterName: reporter?.name || (sellerReporting ? 'Seller' : order.customer?.name || 'Customer'), reportedBy: sellerReporting ? reporter?.userId ?? null : customerId, type, typeCode: issueCodes[type], description: message, status: 'Open', createdAt: new Date().toISOString(), responses: [], resolutionNote: '', resolutionAction: '', resolvedAt: '', resolvedBy: null };
  state.issues.unshift(issue);
  return { ok: true, issue };
}

export function canEditCustomerIssue(issue, customerId) {
  return Boolean(issue) && !issue.deletedAt && issue.status === 'Open' && (issue.reporterRole || 'Customer') === 'Customer'
    && same(issue.customerId, customerId) && same(issue.reportedBy ?? issue.customerId, customerId);
}

export function updateCustomerIssue(state, { issueId, customerId, type, description }) {
  const customer = (state.users || []).find((entry) => same(entry.id, customerId));
  if (!customer || customer.role !== 'Customer' || customer.status === 'Disabled') return fail('An active Customer must edit their own issue report.');
  const issue = (state.issues || []).find((entry) => same(entry.id, issueId));
  if (!canEditCustomerIssue(issue, customerId)) return fail('Only your own open, unarchived report can be edited.');
  const { order, item } = lookup(state, issue.orderId, issue.itemId);
  if (!item || !same(order.customerId ?? order.userId, customerId)) return fail('You can edit only an issue for your own order.');
  if (!ISSUE_TYPES.includes(type)) return fail('Choose an issue type.');
  const message = text(description);
  if (message.length < 20 || message.length > 500) return fail('Describe the issue in 20 to 500 characters.');
  if (type === issue.type && message === issue.description) return fail('Change the issue type or description before saving.');
  issue.editHistory ||= [];
  issue.editHistory.push({ type: issue.type, description: issue.description, editedAt: issue.editedAt || issue.createdAt || '', editedBy: issue.editedBy ?? issue.reportedBy ?? issue.customerId });
  Object.assign(issue, { type, typeCode: issueCodes[type], description: message, editedAt: new Date().toISOString(), editedBy: customer.id });
  return { ok: true, issue };
}

export function archiveIssue(state, { issueId, adminId, reason }) {
  const admin = (state.users || []).find((entry) => same(entry.id, adminId));
  if (!admin || !['Administrator', 'Admin'].includes(admin.role) || admin.status === 'Disabled') return fail('An active administrator must archive this issue.');
  const issue = (state.issues || []).find((entry) => same(entry.id, issueId));
  if (!issue || issue.deletedAt) return fail('Choose an unarchived issue.');
  const message = text(reason);
  if (!message || message.length > 500) return fail('Add an archive reason of up to 500 characters.');
  Object.assign(issue, { deletedAt: new Date().toISOString(), deletedBy: admin.id, deletionReason: message });
  return { ok: true, issue };
}

export function respondToIssue(state, { issueId, sellerId, message, authorName }) {
  const issue = (state.issues || []).find((entry) => same(entry.id, issueId));
  const { item } = issue ? lookup(state, issue.orderId, issue.itemId) : {};
  if (!issue || !item || !same(item.sellerId, sellerId) || !same(issue.sellerId, sellerId)) return fail('You can respond only to issues concerning your own items.');
  if (issue.deletedAt || issue.status !== 'Open') return fail('Only open, unarchived issues can receive replies.');
  const response = text(message);
  if (!response || response.length > 500) return fail('Write a response of up to 500 characters.');
  issue.responses ||= [];
  issue.responses.push({ id: newId('REPLY'), authorRole: 'Seller', sellerId, authorName: text(authorName) || 'Seller', message: response, createdAt: new Date().toISOString() });
  return { ok: true, issue };
}

export function resolveOrderIssue(state, { issueId, action, note, adminId }) {
  const admin = (state.users || []).find((entry) => same(entry.id, adminId));
  if (!admin || !['Administrator', 'Admin'].includes(admin.role) || admin.status === 'Disabled') return fail('An active administrator must resolve this issue.');
  const issue = (state.issues || []).find((entry) => same(entry.id, issueId));
  if (!issue || issue.deletedAt || issue.status !== 'Open') return fail('Choose an open, unarchived issue to resolve.');
  if (!['cancel-item', 'mark-delivered', 'no-change'].includes(action)) return fail('Choose a resolution action.');
  const message = text(note);
  if (!message || message.length > 500) return fail('Add a resolution note of up to 500 characters.');
  const { order, item } = lookup(state, issue.orderId, issue.itemId);
  if (!item) return fail('The reported order item could not be found.');
  if (action !== 'no-change' && item.status === 'Cancelled') return fail('Cancelled items cannot change status. Resolve the issue without a status change.');
  const now = new Date().toISOString();
  if (action === 'cancel-item') {
    // Return reserved stock before dispatch. Shipped/delivered goods are not
    // automatically counted as returned inventory.
    if (['Pending', 'Packed'].includes(item.status)) restoreReservedStock(state, item);
    item.status = 'Cancelled';
    item.updatedAt = now;
  } else if (action === 'mark-delivered') {
    item.status = 'Delivered';
    item.updatedAt = now;
  }
  order.status = orderStatusFromItems(order.items);
  Object.assign(issue, { status: 'Resolved', resolutionNote: message, resolutionAction: action, resolvedBy: adminId, resolvedAt: now });
  return { ok: true, issue, order, item };
}
