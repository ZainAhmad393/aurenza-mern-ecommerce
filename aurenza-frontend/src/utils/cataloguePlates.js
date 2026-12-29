const PLATE_SPECIMENS = {
  'solstice-pendant-necklace': {
    humanName: 'Noor',
    subtitle: 'Sun-crest medallion pendant',
    metal: '18k gold-dipped brass',
    weight: '14.2 g',
    size: '16" / 18" Venetian chain',
    benchNote: 'Beveled coin edge filed by hand before the final buff.',
  },
  'pearl-drop-earrings': {
    humanName: 'Meher',
    subtitle: 'Hammered link pearl drops',
    metal: '18k gold plate & freshwater pearl',
    weight: '6.8 g (pair)',
    size: '34 mm drop',
    benchNote: 'Matched two irregular baroque pearls on the north bench.',
  },
  'golden-hour-bangles': {
    humanName: 'Zara',
    subtitle: 'Fluted architectural bangles',
    metal: '22k brushed gold over brass',
    weight: '31.4 g (pair)',
    size: '2.4 / 2.6 wrist',
    benchNote: 'Matte-brushed ridges catch afternoon light without glare.',
  },
  'celebration-heritage-set': {
    humanName: 'Sana',
    subtitle: 'Kundan & emerald suite',
    metal: '22k antique polish, polki & emerald',
    weight: '64.0 g',
    size: 'Adjustable cord collar',
    benchNote: 'Each uncut polki stone set in hand-drawn foil bezel.',
  },
  'emerald-atelier-ring': {
    humanName: 'Layla',
    subtitle: 'Emerald-cut solitaire ring',
    metal: '18k champagne gold & zircon',
    weight: '4.6 g',
    size: 'Sizes 6, 7, 8',
    benchNote: 'Low cathedral gallery sits flush beside a wedding band.',
  },
  'gold-hoop-pearl-drops': {
    humanName: 'Hina',
    subtitle: 'Slim hoop & pearl drops',
    metal: '18k gold plate & cultured pearl',
    weight: '5.4 g (pair)',
    size: '26 mm hoop',
    benchNote: 'Removable pearl drops allow wear as bare gold hoops.',
  },
  'nikkah-pearl-haar': {
    humanName: 'Amina',
    subtitle: 'Two-strand pearl haar',
    metal: 'Freshwater pearls & 24k gold dip',
    weight: '48.2 g',
    size: '20" outer strand',
    benchNote: 'Hand-knotted silk cord between every twelfth pearl.',
  },
  'editorial-pearl-suite': {
    humanName: 'Roshni',
    subtitle: 'Baroque collar suite',
    metal: '18k champagne gold & pearl',
    weight: '38.5 g',
    size: '15.5" collar',
    benchNote: 'Pivoting hinge joints rest flat along the collarbone.',
  },
  'pendant-chain-necklace': {
    humanName: 'Farah',
    subtitle: 'Oval talisman chain',
    metal: '18k gold over solid brass',
    weight: '11.6 g',
    size: '18" cable chain',
    benchNote: 'Bezel stamped twice for crisp relief depth.',
  },
  'layered-gold-bangles': {
    humanName: 'Darya',
    subtitle: 'Layered ribbon cuffs',
    metal: '22k gold over brass',
    weight: '26.8 g',
    size: 'Open 58 mm cuff',
    benchNote: 'Tapered ends slide smoothly over the wrist bone.',
  },
  'eid-heritage-choker': {
    humanName: 'Kiran',
    subtitle: 'Filigree evening choker',
    metal: '22k antique gold polish',
    weight: '42.0 g',
    size: '14" with 3" extender',
    benchNote: 'Openwork lattice keeps weight balanced through late dinners.',
  },
  'mehndi-floral-jhumkas': {
    humanName: 'Talia',
    subtitle: 'Hand-pierced dome jhumkas',
    metal: '22k gold over jeweller alloy',
    weight: '12.4 g (pair)',
    size: '42 mm drop',
    benchNote: 'Hollow-spun domes ring softly without pulling the lobe.',
  },
  'royal-kundan-statement-set': {
    humanName: 'Mahira',
    subtitle: 'Bridal polki kundan set',
    metal: 'Bespoke polki kundan & pearls',
    weight: '72.0 g',
    size: 'Adjustable silk dori',
    benchNote: 'Hand-foiled kundan stones finished with meenakari backing.',
  },
};

const HUMAN_NAMES = [
  'Noor',
  'Meher',
  'Zara',
  'Sana',
  'Layla',
  'Hina',
  'Amina',
  'Roshni',
  'Farah',
  'Darya',
  'Kiran',
  'Talia',
];

const UNEVEN_LAYOUT_SLOTS = [
  'plate--wide',
  'plate--tall',
  'plate--offset',
  'plate--compact',
  'plate--feature',
  'plate--tall',
  'plate--offset',
  'plate--wide',
];

export const INDEX_CATEGORIES = [
  { key: 'all', number: '00', label: 'All Pieces' },
  { key: 'rings', number: '01', label: 'Rings' },
  { key: 'necklaces', number: '02', label: 'Necklaces' },
  { key: 'earrings', number: '03', label: 'Earrings' },
  { key: 'bracelets', number: '04', label: 'Bracelets' },
  { key: 'sets', number: '05', label: 'Suites' },
];

export function formatPlateNumber(index) {
  const num = Number(index) + 1;
  return `Plate ${String(num).padStart(2, '0')}`;
}

export function sanitizeProductDisplayName(rawName, categoryName = '') {
  const name = String(rawName || '').trim();
  if (!name) return 'Handcrafted Piece';
  if (/^ring\s+artificial$/i.test(name) || /^artificial\s+ring$/i.test(name)) {
    return 'Emerald Solitaire Ring';
  }
  if (/\bartificial\b/i.test(name)) {
    const cleaned = name.replace(/\bartificial\b/gi, '').replace(/\s{2,}/g, ' ').trim();
    if (cleaned) return `Atelier ${cleaned}`;
  }
  if (/^test\s+/i.test(name)) {
    const cleaned = name.replace(/^test\s+/i, '').trim();
    if (cleaned) return cleaned;
    return categoryName ? `Atelier ${categoryName}` : 'Signature Piece';
  }
  return name;
}

export function getProductCategoryKey(product) {
  const cat =
    typeof product?.category === 'object'
      ? `${product.category?.slug || ''} ${product.category?.name || ''}`
      : String(product?.category || '');
  const blob = `${cat} ${product?.slug || ''} ${product?.name || ''}`.toLowerCase();

  if (/\b(set|sets|suite|bridal collar)\b/.test(blob)) return 'sets';
  if (/\b(earring|earrings|jhumka|jhumkas|hoop|hoops)\b/.test(blob)) return 'earrings';
  if (/\b(ring|rings|solitaire)\b/.test(blob)) return 'rings';
  if (/\b(necklace|necklaces|pendant|chain|choker|haar)\b/.test(blob)) return 'necklaces';
  if (/\b(bracelet|bracelets|bangle|bangles|cuff)\b/.test(blob)) return 'bracelets';
  return 'necklaces';
}

export function filterProductsByIndex(products, indexKey) {
  if (!Array.isArray(products)) return [];
  if (!indexKey || indexKey === 'all') return products;
  return products.filter((p) => getProductCategoryKey(p) === indexKey);
}

export function getPlateSpecimen(product, index = 0) {
  const slug = String(product?.slug || '').toLowerCase();
  const known = PLATE_SPECIMENS[slug];
  const categoryName =
    typeof product?.category === 'object' ? product.category?.name || '' : '';
  const variantNames = Array.isArray(product?.variants)
    ? product.variants.filter((v) => v.isActive !== false).map((v) => v.name || v.sku)
    : [];

  const fallbackHuman = HUMAN_NAMES[Math.abs(Number(index) || 0) % HUMAN_NAMES.length];
  const displayName = sanitizeProductDisplayName(product?.name, categoryName);
  const rawName = displayName || fallbackHuman;

  const title = known
    ? `${known.humanName} — ${known.subtitle}`
    : `${fallbackHuman} — ${rawName.toLowerCase()}`;

  const metal =
    known?.metal ||
    product?.material ||
    '18k gold-dipped brass';

  const weight = known?.weight || (getProductCategoryKey(product) === 'sets' ? '44.0 g' : '11.5 g');
  const size =
    known?.size ||
    (variantNames.length ? variantNames.join(' / ') : 'Standard atelier fit');

  const benchNote =
    known?.benchNote ||
    'Finished by hand at our Lahore bench and wrapped in unbleached cotton.';

  const slotClass =
    UNEVEN_LAYOUT_SLOTS[Math.abs(Number(index) || 0) % UNEVEN_LAYOUT_SLOTS.length];

  return {
    plateNo: formatPlateNumber(index),
    humanName: known?.humanName || fallbackHuman,
    displayName,
    title,
    categoryLabel: categoryName || getProductCategoryKey(product),
    metal,
    weight,
    size,
    benchNote,
    slotClass,
    price: Number(product?.price || 0),
    compareAtPrice: Number(product?.compareAtPrice || 0),
  };
}
