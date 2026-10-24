import { products as catalogProducts } from './catalog-data.js';
import { normalizeOrderState } from './order-model.js';
import { backendEnabled, backendState, saveBackend } from './backend.js';
export { getSaveError } from './backend.js';

const KEY = 'bagoliya:workspace:v1';

const creatorNames = ['Lina Mendoza', 'Elena Reyes', 'Mila Santos', 'Rosa Villanueva', 'Ana Dela Cruz'];
const creatorLocations = ['Albay, Bicol', 'Cebu, Central Visayas', 'Laguna, Calabarzon', 'Ilocos Sur, Ilocos Region', 'Marikina, Metro Manila'];
const shopNames = ['Bicol Loom Collective', 'Cebu Artisan Studio', 'Laguna Leaf & Loom', 'Heritage Weave Studio', 'Everyday Carry Studio'];
const profile = { id: 1, name: 'Maria Santos', email: 'maria@example.com', phone: '09171234567', address: '123 Mabini Street, Barangay Uno', city: 'Quezon City', province: 'Metro Manila', postalCode: '1100' };
const customer = { name: profile.name, email: profile.email, phone: profile.phone, address: '123 Mabini Street, Barangay Uno, Quezon City, Metro Manila 1100' };

function seedState() {
  return {
    version: 1,
    profile: { ...profile },
    session: { role: 'Customer', userId: 1 },
    sellerApplication: null,
    products: catalogProducts.map((product) => ({ ...product, details: [...product.details], creatorId: creatorNames.indexOf(product.creator) + 1, sellerId: `seller-${creatorNames.indexOf(product.creator) + 1}`, active: true, salePrice: null })),
    creators: creatorNames.map((name, index) => ({ id: index + 1, userId: index === 0 ? 2 : index === 1 ? 5 : null, sellerId: `seller-${index + 1}`, name, shopName: shopNames[index], tagline: ['Natural fibers. Everyday stories.', 'Warm textures, carefully woven.', 'Thoughtful pieces from patient hands.', 'Heritage textiles for a modern day.', 'Simple shapes, made for real life.'][index], location: creatorLocations[index], story: `${shopNames[index]} is an illustrative maker profile celebrating the textures and traditions that inspire Filipino bag design. We pair familiar materials with practical shapes, making room for the small details that give every piece its own character.`, process: 'We begin with carefully selected materials, prepare each piece, weave or sew the structure, and finish the details by hand. Every sample design celebrates patient, considered craft.', memberSince: 2020 + index, profilePhoto: '', coverPhoto: '', active: true })),
    categories: [{ id: 1, name: 'Casual', description: 'Easy everyday bags and practical carryalls.' }, { id: 2, name: 'Premium', description: 'Considered details and distinctive woven textures.' }, { id: 3, name: 'Deluxe', description: 'Statement pieces for special moments.' }],
    users: [{ id: 1, name: profile.name, email: profile.email, phone: profile.phone, role: 'Customer', status: 'Active' }, { id: 2, name: 'Lina Mendoza', email: 'lina@example.com', phone: '09181234567', role: 'Seller', status: 'Active' }, { id: 3, name: 'Alex Reyes', email: 'admin@example.com', phone: '09191234567', role: 'Administrator', status: 'Active' }, { id: 4, name: 'Carlo Garcia', email: 'carlo@example.com', phone: '09201234567', role: 'Customer', status: 'Active' }, { id: 5, name: 'Elena Reyes', email: 'elena@example.com', phone: '09211234567', role: 'Seller', status: 'Active' }, { id: 6, name: 'Bea Cruz', email: 'bea@example.com', phone: '09221234567', role: 'Customer', status: 'Disabled' }, { id: 7, name: 'Dianne Flores', email: 'dianne@example.com', phone: '09231234567', role: 'Customer', status: 'Active' }],
    applications: [{ id: 'APP-1001', userId: 4, name: 'Carlo Garcia', email: 'carlo@example.com', shopName: 'Amihan Weaves', craftStory: 'We work with natural fibers and draw on family weaving traditions to create useful bags for everyday life. Each piece is prepared, woven, and finished in small batches in our home workshop.', story: 'A small family workshop creating thoughtful handwoven everyday bags.', phone: '09201234567', pickupAddress: '18 Rizal Street, Legazpi City, Albay', status: 'Pending', submittedAt: '2026-10-21T10:00:00+08:00', applied: '2026-10-21', reason: '', samplePhotos: [{ name: 'Abaca tote sample', dataUrl: 'assets/images/hero-bags.png' }, { name: 'Collection sample', dataUrl: 'assets/images/catalog-bags.png' }, { name: 'Craft details', dataUrl: 'assets/images/hero-bags.png' }], termsAccepted: true, socialUrl: '', proof: null }, { id: 'APP-1002', userId: 7, name: 'Dianne Flores', email: 'dianne@example.com', shopName: 'Habi by Dianne', craftStory: 'Our bags combine heritage-inspired textile patterns with clean everyday shapes. We source materials locally, sew carefully, and finish every sample piece in our small studio.', story: 'Heritage-inspired textile bags made in small batches.', phone: '09231234567', pickupAddress: '45 Luna Street, Vigan City, Ilocos Sur', status: 'Pending', submittedAt: '2026-10-22T08:00:00+08:00', applied: '2026-10-22', reason: '', samplePhotos: [], termsAccepted: true, socialUrl: '', proof: null }],
    orders: [
      { id: 'BO-2026-1001', customerId: 1, date: '2026-10-20', status: 'Pending', payment: 'Cash on delivery', total: 4250, customer: { ...customer }, items: [{ productId: 1, name: 'Isla Abaca Tote', quantity: 2, unitPrice: 1200, sellerId: 'seller-1' }, { productId: 2, name: 'Sinta Rattan Crossbody', quantity: 1, unitPrice: 1850, sellerId: 'seller-2' }] },
      { id: 'BO-2026-1002', customerId: 1, date: '2026-10-18', status: 'Processing', payment: 'Simulated card', total: 1650, customer: { ...customer }, items: [{ productId: 7, name: 'Alon Abaca Bucket Bag', quantity: 1, unitPrice: 1650, sellerId: 'seller-1' }] },
      { id: 'BO-2026-1003', customerId: 1, date: '2026-10-16', status: 'Shipped', payment: 'Cash on delivery', total: 2400, customer: { ...customer }, items: [{ productId: 4, name: 'Likha Inabel Shoulder Bag', quantity: 1, unitPrice: 2400, sellerId: 'seller-4' }] },
      { id: 'BO-2026-1004', customerId: 1, date: '2026-10-12', status: 'Delivered', payment: 'Cash on delivery', total: 850, customer: { ...customer }, items: [{ productId: 6, name: 'Tala Everyday Tote', quantity: 1, unitPrice: 850, sellerId: 'seller-5' }] },
      { id: 'BO-2026-1005', customerId: 4, date: '2026-10-10', status: 'Cancelled', payment: 'Simulated card', total: 3250, customer: { name: 'Carlo Garcia', email: 'carlo@example.com', phone: '09201234567', address: '18 Rizal Street, Legazpi City, Albay' }, items: [{ productId: 5, name: 'Hiraya Rattan Handbag', quantity: 1, unitPrice: 3250, sellerId: 'seller-2' }] },
    ],
    issues: [
      { id: 'ISSUE-1001', orderId: 'BO-2026-1002', itemId: 'BO-2026-1002-item-1', customerId: 1, sellerId: 'seller-1', type: 'Seller not responding', description: 'Please confirm when this piece will be handed over for delivery. I have not received an update yet.', status: 'Open', createdAt: '2026-10-22T10:00:00+08:00', responses: [], resolutionNote: '', resolutionAction: '', resolvedAt: '', resolvedBy: null },
      { id: 'ISSUE-1002', orderId: 'BO-2026-1003', itemId: 'BO-2026-1003-item-1', customerId: 1, sellerId: 'seller-4', type: 'Item not received', description: 'The order is marked as shipped, but the bag has not arrived. Please help confirm its delivery status.', status: 'Open', createdAt: '2026-10-22T14:00:00+08:00', responses: [{ id: 'REPLY-1001', authorRole: 'Seller', sellerId: 'seller-4', authorName: 'Rosa Villanueva', message: 'The piece has been dispatched. I am checking the delivery details for this order.', createdAt: '2026-10-22T15:00:00+08:00' }], resolutionNote: '', resolutionAction: '', resolvedAt: '', resolvedBy: null },
    ],
    logs: [{ id: 'LOG-1003', time: '2026-10-22T09:10:00+08:00', user: 'Lina Mendoza', action: 'ORDER_ITEM_STATUS_CHANGED', details: 'Alon Abaca Bucket Bag in BO-2026-1002 moved to Packed.' }, { id: 'LOG-1002', time: '2026-10-21T14:30:00+08:00', user: 'Lina Mendoza', action: 'PRODUCT_CREATED', details: 'Alon Abaca Bucket Bag added to the sample collection.' }, { id: 'LOG-1001', time: '2026-10-21T09:00:00+08:00', user: 'Alex Reyes', action: 'LOGIN', details: 'Administrator workspace preview opened.' }],
  };
}

export function getDemoState() {
  if (backendEnabled) return normalizeOrderState(backendState());
  const defaults = seedState();
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!stored || stored.version !== 1 || typeof stored !== 'object') return normalizeOrderState(defaults);
    const state = { ...defaults, ...stored, profile: { ...defaults.profile, ...stored.profile } };
    for (const key of ['products', 'creators', 'categories', 'users', 'applications', 'orders', 'logs']) {
      if (!Array.isArray(state[key])) state[key] = defaults[key];
    }
    state.creators = state.creators.map((creator) => ({ ...creator, userId: creator.userId ?? (creator.sellerId === 'seller-1' ? 2 : creator.sellerId === 'seller-2' ? 5 : null) }));
    // Existing browser profiles receive the item-status schema without losing
    // products, accounts, or orders. Seed issues only when their order exists.
    if (!Array.isArray(stored.issues)) state.issues = defaults.issues.filter((issue) => state.orders.some((order) => String(order.id) === String(issue.orderId) && String(order.customerId) === String(issue.customerId)));
    return normalizeOrderState(state);
  } catch { return normalizeOrderState(defaults); }
}

export async function saveDemoState(state) {
  if (backendEnabled) return saveBackend(state);
  try { normalizeOrderState(state); localStorage.setItem(KEY, JSON.stringify({ ...state, version: 1 })); return true; }
  catch { return false; }
}

export function logActivity(state, action, details, user = state.profile?.name || 'Workspace preview') {
  state.logs.unshift({ id: `LOG-${Date.now()}`, time: new Date().toISOString(), user, action: String(action).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_'), details });
  state.logs = state.logs.slice(0, 200);
}

export function approveSellerApplication(state, application) {
  let user = state.users.find((item) => String(item.id) === String(application.userId));
  if (!user) {
    const id = application.userId && !state.users.some((item) => String(item.id) === String(application.userId)) ? application.userId : Math.max(0, ...state.users.map((item) => Number(item.id) || 0)) + 1;
    user = { id, name: application.name || application.shopName, email: application.email || '', phone: application.phone || '', role: 'Seller', status: 'Active' };
    state.users.push(user);
    application.userId = id;
  }
  user.role = 'Seller';
  let creator = state.creators.find((item) => String(item.userId) === String(user.id));
  if (!creator) {
    const id = Math.max(0, ...state.creators.map((item) => Number(item.id) || 0)) + 1;
    creator = { id, userId: user.id, sellerId: `seller-${id}`, name: user.name, shopName: application.shopName, tagline: 'Thoughtfully crafted. Made for your everyday.', location: 'Location not added yet', story: application.craftStory || application.story || '', process: '', memberSince: 2026, profilePhoto: '', coverPhoto: '', active: true };
    state.creators.push(creator);
  }
  application.status = 'Approved';
  application.creatorId = creator.id;
  application.sellerId = creator.sellerId;
  return creator;
}

function currentSellerId() {
  const state = getDemoState();
  const userId = state.session?.userId ?? state.profile?.id;
  const creator = state.creators.find((item) => item.userId != null && String(item.userId) === String(userId));
  if (creator) return creator.sellerId;
  // A Seller awaiting a linked shop must never inherit another seller's records.
  return state.session?.role === 'Seller' ? `seller-user-${userId}` : 'seller-1';
}

export const CURRENT_SELLER_ID = currentSellerId();

function currentAdminId() {
  const state = getDemoState();
  const user = state.users.find((entry) => String(entry.id) === String(state.session?.userId) && ['Administrator', 'Admin'].includes(entry.role));
  return user?.id ?? 3;
}

export const CURRENT_ADMIN_ID = currentAdminId();

export function isProductVisible(state, product) {
  if (!product || product.active === false || product.hidden || product.removed) return false;
  const creator = (state.creators || []).find((entry) => String(entry.id) === String(product.creatorId) || String(entry.sellerId) === String(product.sellerId));
  return Boolean(creator) && creator.active !== false && !creator.hidden;
}
