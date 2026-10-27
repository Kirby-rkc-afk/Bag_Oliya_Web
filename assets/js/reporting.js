import { ITEM_STATUSES } from './order-model.js';

const same = (left, right) => String(left) === String(right);
const rounded = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function reportDate(value) {
  const input = String(value || '');
  if (!input) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export const PLATFORM_COMMISSION_RATE = 0.10;

export function buildReport(state, { sellerId = '', from = '', to = '' } = {}) {
  const lines = [];
  for (const order of state.orders || []) {
    const date = reportDate(order.date || order.createdAt);
    if ((from && (!date || date < from)) || (to && (!date || date > to))) continue;
    for (const item of order.items || []) {
      if (sellerId && !same(item.sellerId, sellerId)) continue;
      const creator = (state.creators || []).find((entry) => same(entry.sellerId, item.sellerId));
      const lineTotal = rounded(Number(item.quantity) * Number(item.unitPrice));
      const cancelled = item.status === 'Cancelled';
      const commission = cancelled ? 0 : rounded(lineTotal * PLATFORM_COMMISSION_RATE);
      const netEarnings = cancelled ? 0 : rounded(lineTotal - commission);
      lines.push({ orderId: order.id, itemId: item.id, date, customerName: order.customer?.name || 'Customer', shopName: creator?.shopName || creator?.name || 'Unavailable shop', productName: item.name, sellerId: item.sellerId, productId: item.productId, quantity: Number(item.quantity) || 0, unitPrice: rounded(item.unitPrice), lineTotal, commission, netEarnings, status: item.status, payment: order.payment || order.paymentMethod || 'Cash on delivery' });
    }
  }
  const active = lines.filter((line) => line.status !== 'Cancelled');
  const delivered = active.filter((line) => line.status === 'Delivered');
  const lineIds = new Set(lines.map((line) => `${line.orderId}:${line.itemId}`));
  const openIssues = (state.issues || []).filter((issue) => !issue.deletedAt && issue.status !== 'Resolved' && (!sellerId || same(issue.sellerId, sellerId)) && lineIds.has(`${issue.orderId}:${issue.itemId}`)).length;
  const totals = { lineCount: lines.length, orderCount: new Set(lines.map((line) => line.orderId)).size, units: active.reduce((sum, line) => sum + line.quantity, 0), orderValue: rounded(active.reduce((sum, line) => sum + line.lineTotal, 0)), deliveredValue: rounded(delivered.reduce((sum, line) => sum + line.lineTotal, 0)), cancelledLines: lines.filter((line) => line.status === 'Cancelled').length, openIssues };
  const financials = {
    commissionRate: PLATFORM_COMMISSION_RATE,
    platformCommission: rounded(active.reduce((sum, line) => sum + line.commission, 0)),
    deliveredCommission: rounded(delivered.reduce((sum, line) => sum + line.commission, 0)),
    sellerNetOrderValue: rounded(active.reduce((sum, line) => sum + line.netEarnings, 0)),
    sellerNetDelivered: rounded(delivered.reduce((sum, line) => sum + line.netEarnings, 0)),
  };
  const statusCounts = ITEM_STATUSES.map((status) => ({ status, count: lines.filter((line) => line.status === status).length }));
  const dayMap = new Map();
  for (const line of active) {
    const day = dayMap.get(line.date) || { date: line.date, units: 0, value: 0 };
    day.units += line.quantity; day.value = rounded(day.value + line.lineTotal); dayMap.set(line.date, day);
  }
  const days = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const products = (state.products || []).filter((product) => !sellerId || same(product.sellerId, sellerId)).map((product) => {
    const own = active.filter((line) => same(line.productId, product.id) && same(line.sellerId, product.sellerId));
    const stock = Math.max(0, Number(product.stock) || 0);
    const orderValue = rounded(own.reduce((sum, line) => sum + line.lineTotal, 0));
    const netEarnings = rounded(own.reduce((sum, line) => sum + line.netEarnings, 0));
    return { product, units: own.reduce((sum, line) => sum + line.quantity, 0), orderValue, netEarnings, stockFlag: stock === 0 ? 'Out of stock' : stock <= 5 ? 'Low stock' : 'OK' };
  });
  const sellers = (state.creators || []).filter((creator) => !sellerId || same(creator.sellerId, sellerId)).map((creator) => {
    const own = lines.filter((line) => same(line.sellerId, creator.sellerId));
    const included = own.filter((line) => line.status !== 'Cancelled');
    const ownDelivered = included.filter((line) => line.status === 'Delivered');
    const orderValue = rounded(included.reduce((sum, line) => sum + line.lineTotal, 0));
    const deliveredValue = rounded(ownDelivered.reduce((sum, line) => sum + line.lineTotal, 0));
    const commission = rounded(included.reduce((sum, line) => sum + line.commission, 0));
    const netPayout = rounded(included.reduce((sum, line) => sum + line.netEarnings, 0));
    const deliveredNetPayout = rounded(ownDelivered.reduce((sum, line) => sum + line.netEarnings, 0));
    return { creator, productCount: (state.products || []).filter((product) => same(product.sellerId, creator.sellerId) && !product.removed).length, units: included.reduce((sum, line) => sum + line.quantity, 0), orderValue, deliveredValue, commission, netPayout, deliveredNetPayout, cancelledLines: own.filter((line) => line.status === 'Cancelled').length };
  });
  return { lines, totals, financials, statusCounts, days, products, sellers };
}
