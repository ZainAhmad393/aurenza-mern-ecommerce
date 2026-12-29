const ASSET = '/assets/';

export const TRYON_MODEL_PORTRAIT = `${ASSET}tryon_editorial_portrait_1796451479392.jpg`;
export const TRYON_MODEL_HAND = `${ASSET}tryon-hand-pose.jpg`;

export const STORE_IMAGES = {
  hero: `${ASSET}aurenza-hero-necklace-pearls.webp`,
  editorial: `${ASSET}aurenza-editorial-jewellery-styling.webp`,
  earrings: `${ASSET}pearl-drop-earrings.webp`,
  pearlDrop: `${ASSET}pearl-drop-earrings.webp`,
  solsticePendant: `${ASSET}solstice-pendant-necklace.webp`,
  goldenHour: `${ASSET}golden-hour-bangles.webp`,
  celebrationSet: `${ASSET}celebration-jewellery-set.webp`,
  emeraldRing: `${ASSET}jewellery_emerald_ring_1796451480433.jpg`,
  rings: `${ASSET}jewellery_emerald_ring_1796451480433.jpg`,
  necklaces: `${ASSET}solstice-pendant-necklace.webp`,
  bracelets: `${ASSET}golden-hour-bangles.webp`,
  sets: `${ASSET}celebration-jewellery-set.webp`,
  eid: `${ASSET}occasion-eid-jewellery.webp`,
  mehndi: `${ASSET}occasion-mehndi-jewellery.webp`,
  nikkah: `${ASSET}occasion-nikkah-jewellery.webp`,
  wedding: `${ASSET}occasion-wedding-guest-jewellery.webp`,
};

const FALLBACKS = [
  `${ASSET}solstice-pendant-necklace.webp`,
  `${ASSET}pearl-drop-earrings.webp`,
  `${ASSET}golden-hour-bangles.webp`,
  `${ASSET}celebration-jewellery-set.webp`,
  `${ASSET}jewellery_emerald_ring_1796451480433.jpg`,
];

export function normalizeImage(image) {
  if (typeof image === 'string') return image.trim();
  if (image && typeof image === 'object') return String(image.url || image.src || image.path || '').trim();
  return '';
}

const LEGACY_OVERLAY_MAP = {
  '/assets/tryon-overlay-solstice-pendant.webp': '/virtual-tryon/assets/necklace-solstice.png',
  '/assets/tryon-overlay-solstice-pendant.jpg': '/virtual-tryon/assets/necklace-solstice.png',
  '/assets/tryon-overlay-emerald-ring.jpg': '/virtual-tryon/assets/ring-emerald.png',
  '/assets/tryon-overlay-pearl-drop-earrings.webp': '/assets/tryon-overlay-pearl-drop-earrings.jpg',
  '/assets/tryon-overlay-golden-hour-bangles.webp': '/assets/tryon-overlay-golden-hour-bangles.jpg',
  '/assets/tryon-overlay-celebration-set.webp': '/assets/tryon-overlay-celebration-set.jpg',
};

export function resolveTryOnOverlaySrc(product) {
  const raw = normalizeImage(product?.tryOnImage);
  if (raw && LEGACY_OVERLAY_MAP[raw]) return LEGACY_OVERLAY_MAP[raw];
  if (raw) return raw;

  const fallbackImg = getProductImageSrc(product);
  // Preserve transparent PNG product uploads directly
  if (/\.png(\?|$)/i.test(fallbackImg)) return fallbackImg;

  const t = String(product?.tryOnType || '').toLowerCase();
  const text = `${product?.name || ''} ${product?.slug || ''}`.toLowerCase();

  if (t === 'ring') {
    return /pave|diamond|eternity|band/.test(text)
      ? '/virtual-tryon/assets/ring-diamond-band.png'
      : '/virtual-tryon/assets/ring-emerald.png';
  }
  if (t === 'necklace') {
    if (/kundan|bridal|celebration|eid|choker|royal/.test(text)) {
      return '/assets/tryon-overlay-celebration-set.jpg';
    }
    if (/pearl|editorial|baroque|nikkah|haar/.test(text)) {
      return '/virtual-tryon/assets/necklace-celebration.png';
    }
    return '/virtual-tryon/assets/necklace-solstice.png';
  }
  if (t === 'earrings') return '/assets/tryon-overlay-pearl-drop-earrings.jpg';
  if (t === 'bracelet') return '/assets/tryon-overlay-golden-hour-bangles.jpg';

  return fallbackImg;
}

export function getProductImageSrc(product, index = 0) {
  const images = Array.isArray(product?.images) ? product.images : [];
  const candidate =
    normalizeImage(images[index]) ||
    normalizeImage(product?.image) ||
    normalizeImage(product?.imageUrl);

  const category =
    typeof product?.category === 'object'
      ? `${product.category?.name || ''} ${product.category?.slug || ''}`
      : String(product?.category || '');
  const description = `${product?.name || ''} ${product?.slug || ''} ${category}`.toLowerCase();

  // Fix legacy test items (e.g. "Ring Artificial" or mismatched generic placeholder images on rings)
  if (
    candidate &&
    /\bring\b/i.test(description) &&
    /solstice|necklace|bangle|earring|placeholder|sample/i.test(candidate)
  ) {
    return STORE_IMAGES.rings;
  }
  if (candidate) return candidate;

  if (/emerald|solitaire|ring/.test(description)) return STORE_IMAGES.rings;
  if (/pearl[ -]?drop|baroque pearl/.test(description)) return STORE_IMAGES.pearlDrop;
  if (/solstice|medallion|pendant/.test(description)) return STORE_IMAGES.solsticePendant;
  if (/golden[ -]?hour|fluted|bangle|cuff/.test(description)) return STORE_IMAGES.goldenHour;
  if (/celebration|kundan|nizam|bridal|jewellery[ -]?set/.test(description)) return STORE_IMAGES.celebrationSet;
  if (/earring|jhumka|hoop/.test(description)) return STORE_IMAGES.earrings;
  if (/necklace|chain|haar|choker/.test(description)) return STORE_IMAGES.necklaces;
  if (/bracelet/.test(description)) return STORE_IMAGES.bracelets;
  if (/set/.test(description)) return STORE_IMAGES.sets;
  return FALLBACKS[Math.abs(Number(index) || 0) % FALLBACKS.length];
}

export function getProductGalleryImages(product) {
  const images = (Array.isArray(product?.images) ? product.images : [])
    .map(normalizeImage)
    .filter(Boolean);
  const primary = getProductImageSrc(product);
  const secondary = getSecondaryHoverImage(product);
  if (images.length > 1) return images;
  if (images.length === 1) {
    if (primary !== images[0]) return [primary, secondary].filter(Boolean);
    return secondary && secondary !== primary ? [primary, secondary] : [primary];
  }
  return secondary && secondary !== primary ? [primary, secondary] : [primary];
}

export function getSecondaryHoverImage(product) {
  const images = (Array.isArray(product?.images) ? product.images : [])
    .map(normalizeImage)
    .filter(Boolean);
  if (images.length > 1) return images[1];

  const category =
    typeof product?.category === 'object'
      ? `${product.category?.name || ''} ${product.category?.slug || ''}`
      : String(product?.category || '');
  const blob = `${product?.name || ''} ${product?.slug || ''} ${category}`.toLowerCase();

  if (/emerald|solitaire|ring/.test(blob)) return `${ASSET}occasion-nikkah-jewellery.webp`;
  if (/earring|pearl|jhumka|hoop/.test(blob)) return `${ASSET}category-earrings-banner.webp`;
  if (/necklace|pendant|solstice|chain|choker/.test(blob)) return `${ASSET}category-necklaces-banner.webp`;
  if (/bracelet|bangle|cuff/.test(blob)) return `${ASSET}category-bracelets-banner.webp`;
  if (/set|kundan|bridal|nizam/.test(blob)) return `${ASSET}category-sets-banner.webp`;
  return `${ASSET}aurenza-editorial-jewellery-styling.webp`;
}

export function hasGemstoneHighlight(product) {
  const category =
    typeof product?.category === 'object' ? product.category?.name || '' : String(product?.category || '');
  const blob = `${product?.name || ''} ${product?.description || ''} ${product?.material || ''} ${category}`.toLowerCase();
  return /pearl|emerald|kundan|crystal|diamond|gem|polki|solitaire|stone|ruby|sapphire/.test(blob);
}
