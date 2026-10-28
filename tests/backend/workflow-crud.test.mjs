import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Run serially after api.test.mjs: this file resets only the isolated test DB.
const base = process.env.BAGOLIYA_TEST_URL || 'http://127.0.0.1:4181';
const root = fileURLToPath(new URL('../../', import.meta.url));
const password = process.env.APP_SEED_PASSWORD || 'BagOliya2026!';
const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+nD1UAAAAASUVORK5CYII=';
const proof = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Count 0 /Kids [] >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n').toString('base64');
const forgedTime = '1970-01-01T00:00:00Z';
const replacementDescription = 'The delivered bag has a different design from the item shown in my order. Please check the original item details.';

class Client {
  cookies = new Map();
  csrf = '';
  state = null;
  async request(action = 'state', body) {
    const headers = { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') };
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = this.csrf; }
    const response = await fetch(`${base}/api/index.php?action=${action}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    for (const cookie of response.headers.getSetCookie()) {
      const first = cookie.split(';')[0]; const position = first.indexOf('=');
      this.cookies.set(first.slice(0, position), first.slice(position + 1));
    }
    const raw = await response.text();
    let data; try { data = JSON.parse(raw); } catch { throw new Error(`Non-JSON HTTP ${response.status}: ${raw.slice(0, 300)}`); }
    if (data.csrf) this.csrf = data.csrf;
    if (data.state) this.state = data.state;
    return { status: response.status, data };
  }
  async refresh() { const result = await this.request(); ok(result); return result.data; }
  async login(email) { await this.refresh(); return this.request('login', { email, password }); }
  async commit(command, change) {
    await this.refresh();
    const state = structuredClone(this.state); change(state);
    return this.request('commit', { command, revision: this.state.revision, state });
  }
  async media(path) { return fetch(`${base}/${path}`, { redirect: 'manual', headers: { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') } }); }
}

const find = (rows, id) => rows.find((row) => row.id === id);
const ok = (result) => assert.equal(result.status, 200, JSON.stringify(result.data));
const applicationInput = () => ({
  id: 'APP-CLIENT-CHOSEN', userId: 3, name: 'Forged Administrator', status: 'Approved', submittedAt: forgedTime,
  shopName: 'Workflow Weaves', craftStory: 'Our family prepares natural pandan and abaca fibers and weaves useful bags in small batches. We finish every piece carefully by hand in our home workshop and continue the weaving skills passed down to us.',
  phone: '09201234567', pickupAddress: '18 Rizal Street, Legazpi City, Albay', socialUrl: '', termsAccepted: true,
  samplePhotos: [{ name: 'Front sample', dataUrl: photo }, { name: 'Side sample', dataUrl: photo }, { name: 'Craft sample', dataUrl: photo }],
  proof: { name: 'Workflow proof.pdf', dataUrl: proof },
});
const issueInput = (id, orderId, itemId) => ({ id, orderId, itemId, type: 'Other', description: 'Please check this order item and confirm the next step for this report.' });

// Literal seed values: issue changes and archival never reserve or restore stock.
function assertUnchangedCommerce(state) {
  assert.deepEqual(state.products.map(({ id, stock }) => ({ id, stock })), [
    { id: 1, stock: 12 }, { id: 2, stock: 8 }, { id: 3, stock: 15 }, { id: 4, stock: 6 },
    { id: 5, stock: 4 }, { id: 6, stock: 20 }, { id: 7, stock: 7 }, { id: 8, stock: 5 },
  ]);
  const packed = find(state.orders, 'BO-2026-1002');
  assert.equal(packed.status, 'Processing'); assert.equal(packed.total, 1650);
  assert.equal(packed.items[0].status, 'Packed'); assert.equal(packed.items[0].stockRestored, false);
  const shipped = find(state.orders, 'BO-2026-1003');
  assert.equal(shipped.status, 'Shipped'); assert.equal(shipped.total, 2400);
  assert.equal(shipped.items[0].status, 'Shipped'); assert.equal(shipped.items[0].unitPrice, 2400);
  assert.equal(shipped.items[0].stockRestored, false);
}

test('PHP/MySQL workflow CRUD: ownership, retained history, and archival safeguards', { timeout: 600000 }, async (t) => {
  const healthResponse = await fetch(`${base}/api/index.php?action=health`);
  assert.equal(healthResponse.status, 200);
  assert.equal((await healthResponse.json()).testing, true, 'Refusing to reset a server outside APP_ENV=testing.');
  execFileSync(process.env.PHP_BINARY || 'C:/xampp/php/php.exe', ['scripts/setup.php', '--reset'], { cwd: root, env: { ...process.env, APP_ENV: 'testing', DB_NAME: 'bagoliya_test_db' }, stdio: 'pipe', windowsHide: true });
  const guest = new Client(); const carlo = new Client(); const dianne = new Client(); const maria = new Client(); const lina = new Client(); const rosa = new Client(); const admin = new Client();
  ok(await carlo.login('carlo@example.com')); ok(await dianne.login('dianne@example.com')); ok(await maria.login('maria@example.com'));
  ok(await lina.login('lina@example.com')); ok(await rosa.login('rosa@example.com')); ok(await admin.login('admin@example.com'));
  let carloApplicationId; let dianneApplicationId; let archivedProofPath;

  await t.test('only the applicant Customer can withdraw a Pending application', async () => {
    await guest.refresh();
    assert.equal((await guest.commit('APPLICATION_WITHDRAWN', (state) => state.applications.push({ id: 'APP-1001', status: 'Withdrawn' }))).status, 401);
    assert.equal((await maria.commit('APPLICATION_WITHDRAWN', (state) => state.applications.push({ id: 'APP-1001', userId: 1, status: 'Withdrawn' }))).status, 422);
    assert.equal((await lina.commit('APPLICATION_WITHDRAWN', (state) => state.applications.push({ id: 'APP-1001', status: 'Withdrawn' }))).status, 403);
    const withdrawn = await carlo.commit('APPLICATION_WITHDRAWN', (state) => Object.assign(find(state.applications, 'APP-1001'), { status: 'Withdrawn', userId: 3, shopName: 'Forged shop', withdrawnBy: 3, withdrawnAt: forgedTime, proof: { dataUrl: 'forged' } }));
    ok(withdrawn);
    const application = find(withdrawn.data.state.applications, 'APP-1001');
    assert.equal(application.status, 'Withdrawn'); assert.equal(application.userId, 4); assert.equal(application.shopName, 'Amihan Weaves');
    assert.equal(application.withdrawnBy, 4); assert.notEqual(application.withdrawnAt, forgedTime); assert.match(application.withdrawnAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(application.samplePhotos.length, 3); assert.equal(application.samplePhotos[0].name, 'Abaca tote sample'); assert.equal(application.proof, null);
    assert.equal(withdrawn.data.state.sellerApplication, null);
    assert.equal(find((await carlo.refresh()).state.applications, 'APP-1001').status, 'Withdrawn');
    assert.equal((await carlo.commit('APPLICATION_WITHDRAWN', (state) => { find(state.applications, 'APP-1001').status = 'Pending'; })).status, 422);
  });

  await t.test('reapplication creates a fresh server ID and keeps withdrawn history', async () => {
    const reapplied = await carlo.commit('SELLER_APPLICATION_SUBMITTED', (state) => state.applications.push(applicationInput()));
    ok(reapplied);
    const application = reapplied.data.state.sellerApplication; carloApplicationId = application.id;
    assert.match(carloApplicationId, /^APP-[a-f0-9]{20}$/); assert.notEqual(carloApplicationId, 'APP-CLIENT-CHOSEN');
    assert.equal(application.status, 'Pending'); assert.equal(application.userId, 4); assert.equal(application.name, 'Carlo Garcia'); assert.notEqual(application.submittedAt, forgedTime);
    assert.equal(reapplied.data.state.applications.length, 2); assert.equal(find(reapplied.data.state.applications, 'APP-1001').status, 'Withdrawn');
    assert.equal((await carlo.refresh()).state.sellerApplication.id, carloApplicationId);
    assert.equal((await carlo.commit('SELLER_APPLICATION_SUBMITTED', (state) => state.applications.push(applicationInput()))).status, 422);
    assert.deepEqual((await maria.refresh()).state.applications, []);
    assert.equal((await dianne.refresh()).state.applications.length, 1);
  });

  await t.test('Admin archives an application with a reason while preserving its applicant history', async () => {
    assert.equal((await carlo.commit('APPLICATION_DELETED', (state) => Object.assign(find(state.applications, 'APP-1001'), { deletedAt: forgedTime, deletionReason: 'Applicant cannot archive records.' }))).status, 403);
    assert.equal((await admin.commit('APPLICATION_DELETED', (state) => Object.assign(find(state.applications, 'APP-1001'), { deletedAt: forgedTime, deletionReason: '' }))).status, 422);
    const archived = await admin.commit('APPLICATION_DELETED', (state) => Object.assign(find(state.applications, 'APP-1001'), { deletedAt: forgedTime, deletedBy: 4, deletionReason: 'Superseded withdrawn application; retain verification history.', shopName: 'Forged shop', samplePhotos: [] }));
    ok(archived);
    const application = find(archived.data.state.applications, 'APP-1001');
    assert.equal(application.status, 'Withdrawn'); assert.equal(application.shopName, 'Amihan Weaves'); assert.equal(application.samplePhotos.length, 3);
    assert.equal(application.deletedBy, 3); assert.notEqual(application.deletedAt, forgedTime);
    assert.equal(application.deletionReason, 'Superseded withdrawn application; retain verification history.');
    assert.equal(find((await carlo.refresh()).state.applications, 'APP-1001').deletedBy, 3);
    assert.equal(carlo.state.sellerApplication.id, carloApplicationId);
  });

  await t.test('archiving the active application permits reapplication and preserves private proof access', async () => {
    ok(await admin.commit('APPLICATION_DELETED', (state) => Object.assign(find(state.applications, 'APP-1002'), { deletedAt: forgedTime, deletionReason: 'Applicant is preparing a complete new submission.' })));
    assert.equal((await dianne.refresh()).state.sellerApplication, null);
    const reapplied = await dianne.commit('SELLER_APPLICATION_SUBMITTED', (state) => state.applications.push(applicationInput()));
    ok(reapplied); dianneApplicationId = reapplied.data.state.sellerApplication.id;
    assert.match(dianneApplicationId, /^APP-[a-f0-9]{20}$/); assert.notEqual(dianneApplicationId, 'APP-1002');
    archivedProofPath = reapplied.data.state.sellerApplication.proof.dataUrl;
    assert.match(archivedProofPath, /^api\/media\.php\?file=[a-f0-9]{40}\.pdf$/);
    ok(await admin.commit('APPLICATION_DELETED', (state) => Object.assign(find(state.applications, dianneApplicationId), { deletedAt: forgedTime, deletionReason: 'Duplicate review material retained in the application archive.' })));
    const persisted = (await dianne.refresh()).state;
    assert.equal(persisted.applications.length, 2); assert.equal(persisted.sellerApplication, null);
    assert.equal(find(persisted.applications, dianneApplicationId).proof.dataUrl, archivedProofPath);
    assert.equal((await dianne.media(archivedProofPath)).status, 200); assert.equal((await admin.media(archivedProofPath)).status, 200);
    assert.equal((await guest.media(archivedProofPath)).status, 403); assert.equal((await carlo.media(archivedProofPath)).status, 403); assert.equal((await lina.media(archivedProofPath)).status, 403);
  });

  await t.test('Approved and linked Seller verification records cannot be archived or withdrawn', async () => {
    ok(await admin.commit('SELLER_APPROVED', (state) => { find(state.applications, carloApplicationId).status = 'Approved'; }));
    const protectedAttempt = await admin.commit('APPLICATION_DELETED', (state) => Object.assign(find(state.applications, carloApplicationId), { status: 'Rejected', creatorId: null, sellerId: null, deletedAt: forgedTime, deletionReason: 'Attempt to remove verified Seller history.' }));
    assert.equal(protectedAttempt.status, 422); assert.match(protectedAttempt.data.error, /Approved applications and linked Seller/);
    const application = find((await admin.refresh()).state.applications, carloApplicationId);
    assert.equal(application.status, 'Approved'); assert.equal(application.userId, 4); assert.equal(application.creatorId, 6); assert.equal(application.sellerId, 'seller-6'); assert.equal(application.deletedAt, undefined);
    assert.equal((await carlo.refresh()).state.session.role, 'Seller');
    assert.equal((await carlo.commit('APPLICATION_WITHDRAWN', (state) => { find(state.applications, carloApplicationId).status = 'Withdrawn'; })).status, 403);
  });

  await t.test('issue editing requires the reporting Customer and a valid description', async () => {
    assert.equal((await dianne.commit('ORDER_ISSUE_UPDATED', (state) => state.issues.push({ id: 'ISSUE-1002', type: 'Wrong item', description: replacementDescription }))).status, 403);
    assert.equal((await rosa.commit('ORDER_ISSUE_UPDATED', (state) => Object.assign(find(state.issues, 'ISSUE-1002'), { type: 'Wrong item', description: replacementDescription }))).status, 403);
    assert.equal((await maria.commit('ORDER_ISSUE_UPDATED', (state) => { find(state.issues, 'ISSUE-1002').description = 'Too short'; })).status, 422);
    assert.equal(find((await maria.refresh()).state.issues, 'ISSUE-1002').description, 'The order is marked as shipped, but the bag has not arrived. Please help confirm its delivery status.');
  });

  await t.test('Customer edits retain original report and replies while ignoring immutable-field tampering', async () => {
    const edited = await maria.commit('ORDER_ISSUE_UPDATED', (state) => Object.assign(find(state.issues, 'ISSUE-1002'), {
      type: 'Wrong item', description: replacementDescription, orderId: 'BO-2026-1005', itemId: 'BO-2026-1005-item-1', customerId: 7, sellerId: 'seller-2', reporterRole: 'Seller', reportedBy: 3,
      responses: [], resolutionNote: 'Forged resolution', status: 'Resolved', editedAt: forgedTime, editedBy: 3, editHistory: [],
    }));
    ok(edited);
    const issue = find(edited.data.state.issues, 'ISSUE-1002');
    assert.equal(issue.type, 'Wrong item'); assert.equal(issue.typeCode, 'wrong_item'); assert.equal(issue.description, replacementDescription);
    assert.equal(issue.orderId, 'BO-2026-1003'); assert.equal(issue.itemId, 'BO-2026-1003-item-1'); assert.equal(issue.customerId, 1); assert.equal(issue.sellerId, 'seller-4');
    assert.equal(issue.reporterRole, 'Customer'); assert.equal(issue.reportedBy, 1); assert.equal(issue.status, 'Open'); assert.equal(issue.resolutionNote, '');
    assert.equal(issue.editedBy, 1); assert.notEqual(issue.editedAt, forgedTime);
    assert.deepEqual(issue.editHistory, [{ type: 'Item not received', description: 'The order is marked as shipped, but the bag has not arrived. Please help confirm its delivery status.', editedAt: '2026-10-22T14:00:00+08:00', editedBy: 1 }]);
    assert.deepEqual(issue.responses, [{ id: 'REPLY-1001', authorRole: 'Seller', sellerId: 'seller-4', authorName: 'Rosa Villanueva', message: 'The piece has been dispatched. I am checking the delivery details for this order.', createdAt: '2026-10-22T15:00:00+08:00' }]);
    assert.deepEqual(find((await maria.refresh()).state.issues, 'ISSUE-1002'), issue);
    await admin.refresh(); assertUnchangedCommerce(admin.state);
  });

  await t.test('a Customer cannot edit a Seller-authored issue for the same customer order', async () => {
    const reported = await lina.commit('ORDER_ISSUE_REPORTED', (state) => state.issues.unshift({ ...issueInput('ISSUE-CRUD-SELLER', 'BO-2026-1001', 'BO-2026-1001-item-1'), reporterRole: 'Seller' }));
    ok(reported); assert.equal(find(reported.data.state.issues, 'ISSUE-CRUD-SELLER').reportedBy, 2);
    const denied = await maria.commit('ORDER_ISSUE_UPDATED', (state) => { find(state.issues, 'ISSUE-CRUD-SELLER').description = replacementDescription; });
    assert.equal(denied.status, 403);
  });

  await t.test('only Admin can archive issues and a reason is required', async () => {
    assert.equal((await maria.commit('ORDER_ISSUE_DELETED', (state) => Object.assign(find(state.issues, 'ISSUE-1002'), { deletedAt: forgedTime, deletionReason: 'Customer archive attempt.' }))).status, 403);
    assert.equal((await rosa.commit('ORDER_ISSUE_DELETED', (state) => Object.assign(find(state.issues, 'ISSUE-1002'), { deletedAt: forgedTime, deletionReason: 'Seller archive attempt.' }))).status, 403);
    assert.equal((await admin.commit('ORDER_ISSUE_DELETED', (state) => Object.assign(find(state.issues, 'ISSUE-1002'), { deletedAt: forgedTime, deletionReason: '' }))).status, 422);
    const archived = await admin.commit('ORDER_ISSUE_DELETED', (state) => Object.assign(find(state.issues, 'ISSUE-1002'), { deletedAt: forgedTime, deletedBy: 1, deletionReason: 'Duplicate case archived; original report and conversation retained.', type: 'Other', description: 'Forged overwrite', responses: [], status: 'Resolved' }));
    ok(archived);
    const issue = find(archived.data.state.issues, 'ISSUE-1002');
    assert.equal(issue.deletedBy, 3); assert.notEqual(issue.deletedAt, forgedTime); assert.equal(issue.deletionReason, 'Duplicate case archived; original report and conversation retained.');
    assert.equal(issue.type, 'Wrong item'); assert.equal(issue.description, replacementDescription); assert.equal(issue.status, 'Open'); assert.equal(issue.responses.length, 1); assert.equal(issue.responses[0].id, 'REPLY-1001'); assert.equal(issue.editHistory.length, 1);
    assertUnchangedCommerce(archived.data.state);
    assert.equal(find((await maria.refresh()).state.issues, 'ISSUE-1002').deletedBy, 3);
    assert.equal(find((await rosa.refresh()).state.issues, 'ISSUE-1002').deletionReason, 'Duplicate case archived; original report and conversation retained.');
  });

  await t.test('archived issues reject edits, replies, and resolutions and allow a new report', async () => {
    assert.equal((await maria.commit('ORDER_ISSUE_UPDATED', (state) => { find(state.issues, 'ISSUE-1002').description = 'This archived report must remain read-only even for its original author.'; })).status, 422);
    assert.equal((await rosa.commit('ISSUE_REPLIED', (state) => find(state.issues, 'ISSUE-1002').responses.push({ id: 'REPLY-CRUD-ARCHIVED', message: 'This archived conversation must remain read-only.' }))).status, 422);
    assert.equal((await admin.commit('ORDER_ISSUE_RESOLVED', (state) => Object.assign(find(state.issues, 'ISSUE-1002'), { status: 'Resolved', resolutionAction: 'cancel-item', resolutionNote: 'Cannot change stock through an archived issue.' }))).status, 422);
    assert.equal((await admin.commit('ORDER_ISSUE_DELETED', (state) => { find(state.issues, 'ISSUE-1002').deletionReason = 'Attempt to rewrite archive reason.'; })).status, 422);
    const replacement = await maria.commit('ORDER_ISSUE_REPORTED', (state) => state.issues.unshift(issueInput('ISSUE-CRUD-REPLACEMENT', 'BO-2026-1003', 'BO-2026-1003-item-1')));
    ok(replacement); assert.equal(find(replacement.data.state.issues, 'ISSUE-CRUD-REPLACEMENT').status, 'Open'); assert.equal(find(replacement.data.state.issues, 'ISSUE-1002').deletedBy, 3);
    assert.equal((await maria.commit('ORDER_ISSUE_REPORTED', (state) => state.issues.unshift(issueInput('ISSUE-CRUD-DUPLICATE', 'BO-2026-1003', 'BO-2026-1003-item-1')))).status, 422);
    await admin.refresh(); assertUnchangedCommerce(admin.state);
  });

  await t.test('archiving a resolved issue preserves its Administrator resolution', async () => {
    ok(await admin.commit('ORDER_ISSUE_RESOLVED', (state) => Object.assign(find(state.issues, 'ISSUE-1001'), { status: 'Resolved', resolutionAction: 'no-change', resolutionNote: 'Seller confirmed the existing fulfillment status; retain the order unchanged.' })));
    assert.equal((await maria.commit('ORDER_ISSUE_UPDATED', (state) => { find(state.issues, 'ISSUE-1001').description = replacementDescription; })).status, 422);
    const archived = await admin.commit('ORDER_ISSUE_DELETED', (state) => Object.assign(find(state.issues, 'ISSUE-1001'), { deletedAt: forgedTime, deletionReason: 'Resolved case retained for historical reference.', resolutionNote: 'Forged replacement note', resolutionAction: 'cancel-item', resolvedBy: 1 }));
    ok(archived); const issue = find(archived.data.state.issues, 'ISSUE-1001');
    assert.equal(issue.status, 'Resolved'); assert.equal(issue.resolvedBy, 3); assert.equal(issue.resolutionAction, 'no-change');
    assert.equal(issue.resolutionNote, 'Seller confirmed the existing fulfillment status; retain the order unchanged.'); assert.match(issue.resolvedAt, /^\d{4}-\d{2}-\d{2}T/);
    assertUnchangedCommerce(archived.data.state);
  });

  await t.test('fresh API projections retain scoped history and audited actors', async () => {
    await guest.refresh(); assert.deepEqual(guest.state.applications, []); assert.deepEqual(guest.state.issues, []); assert.deepEqual(guest.state.logs, []);
    await dianne.refresh(); assert.equal(dianne.state.applications.length, 2); assert.deepEqual(dianne.state.issues, []);
    await lina.refresh(); assert.equal(find(lina.state.issues, 'ISSUE-1002'), undefined); assert.equal(find(lina.state.issues, 'ISSUE-1001').deletedBy, 3);
    await admin.refresh(); assert.equal(admin.state.applications.length, 4); assert.equal(admin.state.issues.length, 4);
    assert.ok(admin.state.logs.some((log) => log.action === 'APPLICATION_WITHDRAWN' && log.userId === 4 && log.user === 'Carlo Garcia'));
    assert.ok(admin.state.logs.some((log) => log.action === 'APPLICATION_DELETED' && log.userId === 3 && log.user === 'Alex Reyes'));
    assert.ok(admin.state.logs.some((log) => log.action === 'ORDER_ISSUE_UPDATED' && log.userId === 1 && log.user === 'Maria Santos'));
    assert.ok(admin.state.logs.some((log) => log.action === 'ORDER_ISSUE_DELETED' && log.userId === 3 && log.user === 'Alex Reyes'));
    assert.equal(JSON.stringify(admin.state).includes('passwordHash'), false);
    assertUnchangedCommerce(admin.state);
  });
});
