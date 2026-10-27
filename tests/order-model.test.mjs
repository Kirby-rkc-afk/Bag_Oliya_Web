import assert from 'node:assert/strict';
import test from 'node:test';
import { getDemoState, isProductVisible } from '../assets/js/demo-store.js';
import { normalizeOrderState, orderStatusFromItems, canCancelOrder, advanceSellerItem, cancelCustomerOrder, createOrderIssue, respondToIssue, resolveOrderIssue, canEditCustomerIssue, updateCustomerIssue, archiveIssue } from '../assets/js/order-model.js';
import { buildReport, reportDate } from '../assets/js/reporting.js';

test('legacy orders retain stable line identities and migrate Processing to Packed', () => {
  const state = { orders: [{ id: 'OLD-1', customerId: 1, status: 'Processing', items: [{ productId: 7, sellerId: 'seller-1', quantity: 1, unitPrice: 1650 }] }] };
  normalizeOrderState(state);
  assert.equal(state.orders[0].items[0].id, 'OLD-1-item-1');
  assert.equal(state.orders[0].items[0].status, 'Packed');
  assert.equal(state.orders[0].status, 'Processing');
  normalizeOrderState(state);
  assert.equal(state.orders[0].items[0].id, 'OLD-1-item-1');
  assert.deepEqual(state.issues, []);
});

test('overall status reflects mixed fulfillment and ignores cancelled lines', () => {
  assert.equal(orderStatusFromItems([{ status: 'Pending' }, { status: 'Pending' }]), 'Pending');
  assert.equal(orderStatusFromItems([{ status: 'Pending' }, { status: 'Packed' }]), 'Processing');
  assert.equal(orderStatusFromItems([{ status: 'Pending' }, { status: 'Delivered' }]), 'Processing');
  assert.equal(orderStatusFromItems([{ status: 'Shipped' }, { status: 'Delivered' }]), 'Shipped');
  assert.equal(orderStatusFromItems([{ status: 'Cancelled' }, { status: 'Delivered' }]), 'Delivered');
  assert.equal(orderStatusFromItems([{ status: 'Cancelled' }]), 'Cancelled');
});

test('seller ownership and the next allowed item status are enforced', () => {
  const state = getDemoState();
  const request = { orderId: 'BO-2026-1001', itemId: 'BO-2026-1001-item-1', sellerId: 'seller-2', nextStatus: 'Packed' };
  assert.equal(advanceSellerItem(state, request).ok, false);
  assert.equal(state.orders[0].items[0].status, 'Pending');
  assert.equal(advanceSellerItem(state, { ...request, sellerId: 'seller-1', nextStatus: 'Delivered' }).ok, false);
  assert.equal(advanceSellerItem(state, { ...request, sellerId: 'seller-1' }).ok, true);
  assert.equal(state.orders[0].items[0].status, 'Packed');
  assert.equal(state.orders[0].items[1].status, 'Pending');
  assert.equal(state.orders[0].status, 'Processing');
  assert.equal(canCancelOrder(state.orders[0], 1), false);
  assert.equal(advanceSellerItem(state, { orderId: 'BO-2026-1005', itemId: 'BO-2026-1005-item-1', sellerId: 'seller-2' }).ok, false);
  assert.equal(state.orders[4].items[0].status, 'Cancelled');
});

test('customers cancel only their own entirely Pending order and restore reserved stock once', () => {
  const state = getDemoState();
  assert.equal(cancelCustomerOrder(state, { orderId: 'BO-2026-1001', customerId: 4 }).ok, false);
  assert.equal(cancelCustomerOrder(state, { orderId: 'BO-2026-1002', customerId: 1 }).ok, false);
  assert.equal(cancelCustomerOrder(state, { orderId: 'BO-2026-1001', customerId: 1 }).ok, true);
  assert.equal(state.orders[0].status, 'Cancelled');
  assert.equal(state.products[0].stock, 14);
  assert.equal(state.products[1].stock, 9);
  assert.equal(cancelCustomerOrder(state, { orderId: 'BO-2026-1001', customerId: 1 }).ok, false);
  assert.equal(state.products[0].stock, 14);
  assert.equal(state.products[1].stock, 9);
});

test('both buyer and owning seller may report an item with one open issue per item', () => {
  const state = getDemoState();
  const request = { orderId: 'BO-2026-1001', itemId: 'BO-2026-1001-item-1', type: 'Other', description: 'Please help confirm the delivery address before I pack this piece.' };
  assert.equal(createOrderIssue(state, { ...request, customerId: 4 }).ok, false);
  assert.equal(createOrderIssue(state, { ...request, sellerId: 'seller-2' }).ok, false);
  assert.equal(createOrderIssue(state, { ...request, customerId: 1, description: 'Too short.' }).ok, false);
  const sellerReport = createOrderIssue(state, { ...request, sellerId: 'seller-1' });
  assert.equal(sellerReport.ok, true);
  assert.equal(sellerReport.issue.reporterRole, 'Seller');
  assert.equal(sellerReport.issue.customerId, 1);
  assert.equal(sellerReport.issue.typeCode, 'other');
  assert.equal(createOrderIssue(state, { ...request, customerId: 1 }).ok, false);
  const buyerReport = createOrderIssue(state, { ...request, itemId: 'BO-2026-1001-item-2', customerId: 1 });
  assert.equal(buyerReport.ok, true);
  assert.equal(buyerReport.issue.reporterRole, 'Customer');
  assert.equal(buyerReport.issue.sellerId, 'seller-2');
});

test('issue reports follow the proposal limits and allow reporting an owned cancelled item', () => {
  const state = getDemoState();
  const request = { orderId: 'BO-2026-1005', itemId: 'BO-2026-1005-item-1', customerId: 4, type: 'Other' };
  assert.equal(createOrderIssue(state, { ...request, description: 'x'.repeat(501) }).ok, false);
  assert.equal(createOrderIssue(state, { ...request, description: 'Please help explain the cancellation of my order item.' }).ok, true);
});

test('only the item seller can respond, and responding leaves resolution to Admin', () => {
  const state = getDemoState();
  assert.equal(respondToIssue(state, { issueId: 'ISSUE-1001', sellerId: 'seller-2', message: 'Checking.', authorName: 'Elena Reyes' }).ok, false);
  assert.equal(respondToIssue(state, { issueId: 'ISSUE-1001', sellerId: 'seller-1', message: '', authorName: 'Lina Mendoza' }).ok, false);
  assert.equal(respondToIssue(state, { issueId: 'ISSUE-1001', sellerId: 'seller-1', message: 'Checking.', authorName: 'Lina Mendoza' }).ok, true);
  assert.equal(state.issues[0].status, 'Open');
  assert.equal(state.issues[0].responses[0].authorRole, 'Seller');
  assert.equal(state.issues[0].responses[0].authorName, 'Lina Mendoza');
});

test('Customers edit only their own open self-reported issue and retain prior text and replies', () => {
  const state = getDemoState();
  const issue = state.issues[0];
  const request = { issueId: 'ISSUE-1001', customerId: 1, type: 'Other', description: 'Please confirm the revised dispatch date for this item.' };
  assert.equal(canEditCustomerIssue(issue, 4), false);
  assert.equal(updateCustomerIssue(state, { ...request, customerId: 4 }).ok, false);
  assert.equal(updateCustomerIssue(state, { ...request, customerId: 2 }).ok, false);
  assert.equal(updateCustomerIssue(state, { ...request, type: 'Invalid' }).ok, false);
  assert.equal(updateCustomerIssue(state, { ...request, description: 'Too short.' }).ok, false);
  assert.equal(updateCustomerIssue(state, { ...request, description: 'x'.repeat(501) }).ok, false);
  respondToIssue(state, { issueId: 'ISSUE-1001', sellerId: 'seller-1', message: 'Checking the dispatch date.', authorName: 'Lina Mendoza' });
  assert.equal(updateCustomerIssue(state, request).ok, true);
  assert.equal(issue.description, 'Please confirm the revised dispatch date for this item.');
  assert.equal(issue.typeCode, 'other');
  assert.equal(issue.editedBy, 1);
  assert.match(issue.editedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(issue.editHistory, [{ type: 'Seller not responding', description: 'Please confirm when this piece will be handed over for delivery. I have not received an update yet.', editedAt: '2026-10-22T10:00:00+08:00', editedBy: 1 }]);
  assert.equal(issue.responses[0].message, 'Checking the dispatch date.');
  assert.equal(issue.status, 'Open');
  assert.equal(issue.orderId, 'BO-2026-1002');
  assert.equal(issue.itemId, 'BO-2026-1002-item-1');
  assert.equal(state.orders[1].items[0].status, 'Packed');
  assert.equal(state.products[6].stock, 7);
  assert.equal(updateCustomerIssue(state, request).ok, false);
  issue.reporterRole = 'Seller'; issue.reportedBy = 2;
  assert.equal(canEditCustomerIssue(issue, 1), false);
  issue.reporterRole = 'Customer'; issue.reportedBy = 4;
  assert.equal(canEditCustomerIssue(issue, 1), false);
  issue.reportedBy = 1; issue.status = 'Resolved';
  assert.equal(updateCustomerIssue(state, { ...request, type: 'Wrong item' }).ok, false);
});

test('Admin issue archive preserves history and blocks all edits, replies and resolutions', () => {
  const state = getDemoState();
  const request = { issueId: 'ISSUE-1001', adminId: 3, reason: 'Duplicate support record retained for audit.' };
  assert.equal(archiveIssue(state, { ...request, adminId: 1 }).ok, false);
  assert.equal(archiveIssue(state, { ...request, reason: '' }).ok, false);
  assert.equal(archiveIssue(state, { ...request, reason: 'x'.repeat(501) }).ok, false);
  assert.equal(archiveIssue(state, request).ok, true);
  assert.equal(state.issues[0].deletedBy, 3);
  assert.equal(state.issues[0].deletionReason, 'Duplicate support record retained for audit.');
  assert.equal(state.issues[0].status, 'Open');
  assert.equal(state.issues[0].description, 'Please confirm when this piece will be handed over for delivery. I have not received an update yet.');
  assert.equal(state.orders[1].items[0].status, 'Packed');
  assert.equal(state.products[6].stock, 7);
  assert.equal(archiveIssue(state, request).ok, false);
  assert.equal(updateCustomerIssue(state, { issueId: 'ISSUE-1001', customerId: 1, type: 'Other', description: 'Please confirm the revised dispatch date for this item.' }).ok, false);
  assert.equal(respondToIssue(state, { issueId: 'ISSUE-1001', sellerId: 'seller-1', message: 'Checking.', authorName: 'Lina Mendoza' }).ok, false);
  assert.equal(resolveOrderIssue(state, { issueId: 'ISSUE-1001', action: 'cancel-item', note: 'Must be rejected.', adminId: 3 }).ok, false);
  assert.equal(createOrderIssue(state, { orderId: 'BO-2026-1002', itemId: 'BO-2026-1002-item-1', customerId: 1, type: 'Other', description: 'Please confirm the revised dispatch date for this item.' }).ok, true);
  assert.equal(state.issues.length, 3);
  assert.equal(state.issues[1].id, 'ISSUE-1001');
  assert.equal(state.products[6].stock, 7);
});

test('archiving a resolved issue retains its resolution and seller responses', () => {
  const state = getDemoState();
  assert.equal(resolveOrderIssue(state, { issueId: 'ISSUE-1002', action: 'no-change', note: 'Seller and buyer confirmed delivery is still in progress.', adminId: 3 }).ok, true);
  assert.equal(archiveIssue(state, { issueId: 'ISSUE-1002', adminId: 3, reason: 'Support record closed and archived.' }).ok, true);
  const issue = state.issues[1];
  assert.equal(issue.status, 'Resolved');
  assert.equal(issue.resolutionAction, 'no-change');
  assert.equal(issue.resolutionNote, 'Seller and buyer confirmed delivery is still in progress.');
  assert.equal(issue.resolvedBy, 3);
  assert.equal(issue.responses[0].message, 'The piece has been dispatched. I am checking the delivery details for this order.');
  assert.equal(state.orders[2].items[0].status, 'Shipped');
  assert.equal(state.products[3].stock, 6);
});

test('Admin resolution requires its role and a note, then records the exceptional item change', () => {
  const state = getDemoState();
  const request = { issueId: 'ISSUE-1001', action: 'mark-delivered', note: 'Delivery confirmed by the buyer.', adminId: 3 };
  assert.equal(resolveOrderIssue(state, { ...request, adminId: 1 }).ok, false);
  assert.equal(resolveOrderIssue(state, { ...request, note: '' }).ok, false);
  assert.equal(resolveOrderIssue(state, request).ok, true);
  assert.equal(state.orders[1].items[0].status, 'Delivered');
  assert.equal(state.orders[1].status, 'Delivered');
  assert.equal(state.issues[0].status, 'Resolved');
  assert.equal(state.issues[0].resolutionNote, 'Delivery confirmed by the buyer.');
  assert.equal(state.issues[0].resolvedBy, 3);
  assert.equal(resolveOrderIssue(state, request).ok, false);
});

test('pre-dispatch issue cancellation restores stock once; shipped goods do not auto-restock', () => {
  const state = getDemoState();
  assert.equal(resolveOrderIssue(state, { issueId: 'ISSUE-1001', action: 'cancel-item', note: 'Cancelled before dispatch.', adminId: 3 }).ok, true);
  assert.equal(state.products[6].stock, 8);
  assert.equal(state.orders[1].items[0].status, 'Cancelled');
  assert.equal(resolveOrderIssue(state, { issueId: 'ISSUE-1001', action: 'cancel-item', note: 'Cancelled before dispatch.', adminId: 3 }).ok, false);
  assert.equal(state.products[6].stock, 8);
  assert.equal(resolveOrderIssue(state, { issueId: 'ISSUE-1002', action: 'cancel-item', note: 'Cancelled after issue review.', adminId: 3 }).ok, true);
  assert.equal(state.products[3].stock, 6);
});

test('reports count item lines separately from units and use historical non-cancelled values', () => {
  const state = getDemoState();
  state.products[0].price = 5000;
  const report = buildReport(state);
  assert.deepEqual(report.totals, { lineCount: 6, orderCount: 5, units: 6, orderValue: 9150, deliveredValue: 850, cancelledLines: 1, openIssues: 2 });
  assert.deepEqual(report.statusCounts, [{ status: 'Pending', count: 2 }, { status: 'Packed', count: 1 }, { status: 'Shipped', count: 1 }, { status: 'Delivered', count: 1 }, { status: 'Cancelled', count: 1 }]);
  assert.equal(report.lines[0].unitPrice, 1200);
  assert.equal(report.lines[0].lineTotal, 2400);
  assert.equal(report.lines[0].commission, 240);
  assert.equal(report.lines[0].netEarnings, 2160);
  assert.deepEqual(report.financials, { commissionRate: 0.1, platformCommission: 915, deliveredCommission: 85, sellerNetOrderValue: 8235, sellerNetDelivered: 765 });
  assert.equal(archiveIssue(state, { issueId: 'ISSUE-1001', adminId: 3, reason: 'Retain this report in archived history.' }).ok, true);
  assert.deepEqual(buildReport(state).totals, { lineCount: 6, orderCount: 5, units: 6, orderValue: 9150, deliveredValue: 850, cancelledLines: 1, openIssues: 1 });
  assert.equal(buildReport(state, { sellerId: 'seller-1' }).totals.openIssues, 0);
});

test('seller and reporting date filters retain only matching historical order lines', () => {
  const state = getDemoState();
  const own = buildReport(state, { sellerId: 'seller-1' });
  assert.deepEqual(own.totals, { lineCount: 2, orderCount: 2, units: 3, orderValue: 4050, deliveredValue: 0, cancelledLines: 0, openIssues: 1 });
  assert.equal(own.sellers.length, 1);
  const period = buildReport(state, { from: '2026-10-18', to: '2026-10-20' });
  assert.equal(period.totals.lineCount, 3);
  assert.equal(period.totals.units, 4);
  assert.equal(period.totals.orderValue, 5900);
  assert.equal(reportDate('2026-10-17T17:00:00Z'), '2026-10-18');
  assert.equal(reportDate(null), '');
  assert.equal(reportDate(undefined), '');
  assert.equal(reportDate(''), '');
});

test('Seller publishing cannot override Admin moderation of a product or shop', () => {
  const state = getDemoState();
  const product = state.products[0];
  assert.equal(isProductVisible(state, product), true);
  product.hidden = true; product.active = true;
  assert.equal(isProductVisible(state, product), false);
  product.hidden = false; product.removed = true;
  assert.equal(isProductVisible(state, product), false);
  product.removed = false; state.creators[0].hidden = true;
  assert.equal(isProductVisible(state, product), false);
});

test('logged-in workspace identities preserve saved records without inheriting another seller shop', async () => {
  const browserState = getDemoState();
  browserState.users.push({ id: 8, name: 'Nora Cruz', role: 'Seller', status: 'Active' });
  browserState.profile = { ...browserState.profile, id: 8, name: 'Nora Cruz' };
  browserState.session = { userId: 8, role: 'Seller' };
  const originalStorage = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => JSON.stringify(browserState) };
  try {
    const sellerModule = await import('../assets/js/demo-store.js?unlinked-seller-test');
    assert.equal(sellerModule.CURRENT_SELLER_ID, 'seller-user-8');
    assert.equal(sellerModule.getDemoState().products.length, 8);
    assert.equal(sellerModule.getDemoState().orders[0].total, 4250);
    browserState.users[7].role = 'Administrator';
    browserState.session.role = 'Administrator';
    const adminModule = await import('../assets/js/demo-store.js?current-admin-test');
    assert.equal(adminModule.CURRENT_ADMIN_ID, 8);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
  }
});
