export const GIFT_OCCASIONS = [
  { id: 'all', label: 'Any Occasion', emoji: '✨' },
  { id: 'eid', label: 'Eid Gathering', emoji: '🌙' },
  { id: 'mehndi', label: 'Mehndi & Sangeet', emoji: '🌼' },
  { id: 'nikkah', label: 'Nikkah & Ivory', emoji: '🤍' },
  { id: 'wedding', label: 'Valima & Reception', emoji: '💍' },
  { id: 'general', label: 'Everyday & Milestone', emoji: '🎁' },
];

export const GIFT_BUDGETS = [
  { id: 'any', label: 'Any Budget (PKR)', min: 0, max: Infinity },
  { id: 'under_8000', label: 'Under Rs. 8,000', min: 0, max: 7999 },
  { id: '8000_15000', label: 'Rs. 8,000 – Rs. 15,000', min: 8000, max: 15000 },
  { id: 'above_15000', label: 'Above Rs. 15,000', min: 15001, max: Infinity },
];

export const GIFT_METALS = [
  { id: 'any', label: 'Any Finish' },
  { id: '18k', label: '18k Champagne Gold' },
  { id: '22k', label: '22k Antique Gold' },
  { id: 'pearl_kundan', label: 'Pearl & Polki Kundan' },
];

export function matchesMetalFilter(product, metalId) {
  if (!metalId || metalId === 'any') return true;
  const blob = `${product?.material || ''} ${product?.name || ''} ${product?.description || ''} ${(product?.tags || []).join(' ')}`.toLowerCase();

  if (metalId === '18k') {
    return /18k|champagne gold/.test(blob);
  }
  if (metalId === '22k') {
    return /22k|antique|brass/.test(blob);
  }
  if (metalId === 'pearl_kundan') {
    return /pearl|kundan|polki|emerald|zircon/.test(blob);
  }
  return true;
}

export function matchesBudgetFilter(product, budgetId) {
  if (!budgetId || budgetId === 'any') return true;
  const rule = GIFT_BUDGETS.find((b) => b.id === budgetId);
  if (!rule) return true;
  const price = Number(product?.price || 0);
  return price >= rule.min && price <= rule.max;
}

export function matchesOccasionFilter(product, occasionId) {
  if (!occasionId || occasionId === 'all') return true;
  const tags = Array.isArray(product?.eventTags)
    ? product.eventTags.map((t) => String(t).toLowerCase())
    : [];
  if (tags.includes(occasionId.toLowerCase())) return true;
  if (occasionId === 'general' && tags.length === 0) return true;
  return false;
}

export function findGiftMatches(products, { occasion = 'all', budget = 'any', metal = 'any' } = {}) {
  if (!Array.isArray(products)) return { items: [], exactCount: 0, isFallback: false };

  const activeProducts = products.filter((p) => p && p.isActive !== false);
  const exact = activeProducts.filter(
    (p) =>
      matchesOccasionFilter(p, occasion) &&
      matchesBudgetFilter(p, budget) &&
      matchesMetalFilter(p, metal)
  );

  if (exact.length > 0) {
    return {
      items: exact.slice(0, 6),
      exactCount: exact.length,
      isFallback: false,
    };
  }

  // Fallback: match at least occasion OR budget so users always see useful suggestions
  const relaxed = activeProducts.filter(
    (p) => matchesOccasionFilter(p, occasion) || matchesBudgetFilter(p, budget)
  );

  return {
    items: (relaxed.length > 0 ? relaxed : activeProducts).slice(0, 4),
    exactCount: 0,
    isFallback: true,
  };
}
