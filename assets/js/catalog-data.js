/** Deterministic sample inventory. Prices and calculated totals are whole pesos. */
export const products = [
  {
    id: 1, name: 'Isla Abaca Tote', price: 1200, stock: 12,
    category: 'Casual', material: 'Abaca', color: 'Natural',
    creator: 'Lina Mendoza', maker: 'Lina Mendoza', location: 'Albay, Bicol',
    image: 'assets/images/catalog-bags.png', imagePosition: '0% 0%', badge: 'Community favorite',
    description: 'A light, easygoing tote with a generous shape and beautifully textured abaca weave. Made for market mornings and everything after.',
    story: 'Lina works with locally sourced abaca in Albay. Each tote celebrates the small variations that make handwoven pieces feel personal.',
    details: ['Handwoven abaca fiber', 'Comfortable woven handles', 'Open top with cotton lining', 'Approximately 35 × 30 × 12 cm'],
  },
  {
    id: 2, name: 'Sinta Rattan Crossbody', price: 1850, stock: 8,
    category: 'Premium', material: 'Rattan', color: 'Honey',
    creator: 'Elena Reyes', maker: 'Elena Reyes', location: 'Cebu, Central Visayas',
    image: 'assets/images/catalog-bags.png', imagePosition: '33.333% 0%', badge: 'Handwoven',
    description: 'A rounded rattan crossbody that keeps your little essentials close. Its warm honey finish brings a little sunshine to your everyday.',
    story: 'Elena shapes and weaves rattan in small batches in Cebu, combining a familiar craft with a silhouette you can take anywhere.',
    details: ['Handwoven rattan body', 'Adjustable shoulder strap', 'Fabric-lined interior', 'Approximately 20 × 20 × 8 cm'],
  },
  {
    id: 3, name: 'Amara Woven Shopper', price: 950, stock: 15,
    category: 'Casual', material: 'Pandan', color: 'Natural',
    creator: 'Mila Santos', maker: 'Mila Santos', location: 'Laguna, Calabarzon',
    image: 'assets/images/catalog-bags.png', imagePosition: '66.667% 0%', badge: '',
    description: 'Room for your daily finds, woven into a simple silhouette. A practical pandan shopper with an inviting natural finish.',
    story: 'Mila brings years of family weaving knowledge to each piece, carefully preparing pandan leaves before weaving them into useful everyday companions.',
    details: ['Handwoven pandan leaves', 'Wide, easy-carry handles', 'Roomy open compartment', 'Approximately 38 × 32 × 13 cm'],
  },
  {
    id: 4, name: 'Likha Inabel Shoulder Bag', price: 2400, stock: 6,
    category: 'Premium', material: 'Inabel', color: 'Terracotta',
    creator: 'Rosa Villanueva', maker: 'Rosa Villanueva', location: 'Ilocos Sur, Ilocos Region',
    image: 'assets/images/catalog-bags.png', imagePosition: '100% 0%', badge: 'Small batch',
    description: 'Expressive woven texture meets a clean shoulder shape. A warm terracotta piece that lets traditional Inabel textile take the lead.',
    story: 'Rosa works with Inabel textiles inspired by the weaving traditions of Ilocos, keeping the fabric at the heart of her contemporary designs.',
    details: ['Inabel woven textile exterior', 'Soft cotton lining', 'Secure zip closure', 'Approximately 28 × 22 × 9 cm'],
  },
  {
    id: 5, name: 'Hiraya Rattan Handbag', price: 3250, stock: 4,
    category: 'Deluxe', material: 'Rattan', color: 'Honey',
    creator: 'Elena Reyes', maker: 'Elena Reyes', location: 'Cebu, Central Visayas',
    image: 'assets/images/catalog-bags.png', imagePosition: '0% 90%', badge: 'Only 4 available',
    description: 'A sculptural rattan handbag with a polished, considered shape. An occasion piece with the warmth and character of a handmade object.',
    story: 'Made in Elena’s small Cebu workshop, Hiraya gives the natural structure of rattan room to shine through precise, patient weaving.',
    details: ['Structured handwoven rattan', 'Rounded top handle', 'Fabric-lined compartment', 'Approximately 25 × 23 × 10 cm'],
  },
  {
    id: 6, name: 'Tala Everyday Tote', price: 850, stock: 20,
    category: 'Casual', material: 'Canvas', color: 'Olive',
    creator: 'Ana Dela Cruz', maker: 'Ana Dela Cruz', location: 'Marikina, Metro Manila',
    image: 'assets/images/catalog-bags.png', imagePosition: '33.333% 90%', badge: '',
    description: 'An uncomplicated canvas tote in earthy olive. Easy to bring, easy to love, with just the right amount of room for your day.',
    story: 'Ana designs practical carryalls in Marikina, pairing careful stitching with an appreciation for quiet, useful details.',
    details: ['Durable canvas exterior', 'Reinforced shoulder straps', 'Interior slip pocket', 'Approximately 36 × 34 × 11 cm'],
  },
  {
    id: 7, name: 'Alon Abaca Bucket Bag', price: 1650, stock: 7,
    category: 'Premium', material: 'Abaca', color: 'Natural',
    creator: 'Lina Mendoza', maker: 'Lina Mendoza', location: 'Albay, Bicol',
    image: 'assets/images/catalog-bags.png', imagePosition: '66.667% 90%', badge: 'Handwoven',
    description: 'A relaxed bucket silhouette with plenty of woven character. Natural abaca and a soft drawstring lining make it a lovely everyday companion.',
    story: 'Lina’s Alon design pairs the familiar texture of Bicol abaca with a relaxed silhouette, assembled by hand in small batches.',
    details: ['Handwoven abaca fiber', 'Cotton drawstring lining', 'Adjustable carry strap', 'Approximately 22 × 26 × 16 cm'],
  },
  {
    id: 8, name: 'Dalisay Evening Clutch', price: 2850, stock: 5,
    category: 'Deluxe', material: 'Pandan', color: 'Cocoa',
    creator: 'Mila Santos', maker: 'Mila Santos', location: 'Laguna, Calabarzon',
    image: 'assets/images/catalog-bags.png', imagePosition: '100% 90%', badge: 'Small batch',
    description: 'A neatly woven evening clutch in a rich cocoa tone. Compact, tactile, and ready for the moments you want to carry a little less.',
    story: 'Mila finishes each clutch by hand, letting the fine pandan weave and a simple silhouette create an understated statement.',
    details: ['Finely handwoven pandan', 'Secure magnetic closure', 'Lined interior', 'Approximately 24 × 14 × 5 cm'],
  },
];

/** Filter without modifying the inventory or the caller’s saved IDs. */
export function filterProducts(inventory, filters = {}, savedIds = []) {
  const saved = savedIds instanceof Set ? savedIds : new Set(Array.isArray(savedIds) ? savedIds.map(Number) : []);
  const search = String(filters.search ?? '').trim().toLocaleLowerCase();
  const maximum = filters.maxPrice === '' || filters.maxPrice == null ? Infinity : Number(filters.maxPrice);
  const minimum = filters.minPrice === '' || filters.minPrice == null ? 0 : Number(filters.minPrice);
  const result = inventory.filter((product) => {
    const matches = (key) => !filters[key] || filters[key] === 'All' || product[key] === filters[key];
    const searchable = [product.name, product.creator, product.maker, product.material, product.color, product.category, product.location].join(' ').toLocaleLowerCase();
    return (!search || searchable.includes(search))
      && matches('category') && matches('material') && matches('color') && matches('creator')
      && (!Number.isFinite(maximum) || product.price <= maximum)
      && (!Number.isFinite(minimum) || product.price >= minimum)
      && (!filters.savedOnly || saved.has(product.id));
  });
  switch (filters.sort) {
    case 'price-asc': case 'price-low': result.sort((a, b) => a.price - b.price || a.id - b.id); break;
    case 'price-desc': case 'price-high': result.sort((a, b) => b.price - a.price || a.id - b.id); break;
    case 'name': case 'name-asc': result.sort((a, b) => a.name.localeCompare(b.name)); break;
    case 'newest': result.sort((a, b) => b.id - a.id); break;
    default: break;
  }
  return result;
}

export function paginateProducts(inventory, requestedPage = 1, pageSize = 8) {
  const size = [4, 8, 12].includes(Number(pageSize)) ? Number(pageSize) : 8;
  const pageCount = Math.max(1, Math.ceil(inventory.length / size));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(requestedPage) || 1)));
  const start = (page - 1) * size;
  return { items: inventory.slice(start, start + size), page, pageCount, total: inventory.length, from: inventory.length ? start + 1 : 0, to: Math.min(start + size, inventory.length) };
}

/** Sanitize persisted entries, combine duplicates, and cap each line at available stock. */
export function cartTotals(cart, inventory = products) {
  const quantities = new Map();
  const productMap = new Map(inventory.map((product) => [product.id, product]));
  const entries = Array.isArray(cart) ? cart : (cart && typeof cart === 'object' ? Object.entries(cart).map(([id, quantity]) => ({ id, quantity })) : []);
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const id = Number(entry.id);
    const product = productMap.get(id);
    const quantity = Number(entry.quantity);
    if (!Number.isInteger(id) || !product || !Number.isFinite(quantity) || quantity < 1) continue;
    quantities.set(id, Math.min(product.stock, (quantities.get(id) || 0) + Math.floor(quantity)));
  }
  const items = [...quantities].filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({ product: productMap.get(id), quantity, lineTotal: productMap.get(id).price * quantity }));
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  return { items, itemCount, subtotal, shipping: 0, total: subtotal };
}
