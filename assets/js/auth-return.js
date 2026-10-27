// Keep account and review links on known local PHP pages.
export function authReturnPath(value) {
  if (typeof value !== 'string') return null;
  const next = value.endsWith('.html') ? `${value.slice(0, -5)}.php` : value;
  const allowed = ['account.php', 'delivery.php', 'orders.php', 'wishlist.php', 'settings.php', 'seller-application.php', 'cart.php', 'checkout.php', 'notifications.php'];
  if (allowed.includes(next)) return next;
  return /^(?:product|reviews)\.php\?id=[1-9]\d{0,8}(?:#product-reviews)?$/.test(next) ? next : null;
}
