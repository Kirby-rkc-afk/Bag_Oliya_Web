// Export the current frontend's illustrative records without reading browser data.
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getDemoState } from '../assets/js/demo-store.js';

const state = getDemoState();
const makerAccounts = [
  { creatorId: 3, id: 8, email: 'mila@example.com', phone: '09241234567' },
  { creatorId: 4, id: 9, email: 'rosa@example.com', phone: '09251234567' },
  { creatorId: 5, id: 10, email: 'ana@example.com', phone: '09261234567' },
];
for (const account of makerAccounts) {
  const creator = state.creators.find((entry) => entry.id === account.creatorId);
  if (!creator) throw new Error(`Missing seed creator ${account.creatorId}`);
  creator.userId = account.id;
  if (!state.users.some((user) => user.id === account.id)) state.users.push({ id: account.id, name: creator.name, email: account.email, phone: account.phone, role: 'Seller', status: 'Active' });
}
const firstCustomer = state.users.find((user) => user.id === state.profile?.id);
if (firstCustomer) Object.assign(firstCustomer, state.profile);
for (const user of state.users) {
  delete user.password;
  delete user.passwordHash;
}
for (const issue of state.issues) {
  issue.reporterRole ||= 'Customer';
  issue.reportedBy ??= issue.customerId;
  issue.reporterName ||= state.users.find((user) => user.id === issue.customerId)?.name || 'Customer';
}
delete state.session;
delete state.profile;
delete state.sellerApplication;
state.revision = 0;
await mkdir(new URL('../database/', import.meta.url), { recursive: true });
const destination = new URL('../database/seed.json', import.meta.url);
await writeFile(destination, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
console.log(`Exported ${state.users.length} accounts, ${state.products.length} products and ${state.orders.length} orders to ${fileURLToPath(destination)}.`);
