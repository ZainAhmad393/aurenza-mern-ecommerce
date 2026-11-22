const ASSET = '/assets/';

export const STORE_IMAGES = {
  hero: `${ASSET}aurenza-hero-necklace-pearls.webp`,
  editorial: `${ASSET}aurenza-editorial-jewellery-styling.webp`,
  earrings: `${ASSET}category-earrings-gold-pearl.webp`,
  pearlDrop: `${ASSET}pearl-drop-earrings.webp`,
  solsticePendant: `${ASSET}solstice-pendant-necklace.webp`,
  goldenHour: `${ASSET}golden-hour-bangles.webp`,
  celebrationSet: `${ASSET}celebration-jewellery-set.webp`,
  necklaces: `${ASSET}category-necklaces-pendant.webp`,
  bracelets: `${ASSET}category-bracelets-gold-bangles.webp`,
  sets: `${ASSET}category-jewellery-sets-celebration.webp`,
  eid: `${ASSET}occasion-eid-jewellery.webp`,
  mehndi: `${ASSET}occasion-mehndi-jewellery.webp`,
  nikkah: `${ASSET}occasion-nikkah-jewellery.webp`,
  wedding: `${ASSET}occasion-wedding-guest-jewellery.webp`,
};

const FALLBACKS = [STORE_IMAGES.earrings, STORE_IMAGES.necklaces, STORE_IMAGES.bracelets, STORE_IMAGES.sets];

export function normalizeImage(image) {
  if (typeof image === 'string') return image.trim();
  if (image && typeof image === 'object') return String(image.url || image.src || image.path || '').trim();
  return '';
}

export function getProductImageSrc(product, index = 0) {
  const images = Array.isArray(product?.images) ? product.images : [];
  const candidate = normalizeImage(images[index]) || normalizeImage(product?.image) || normalizeImage(product?.imageUrl);
  if (candidate) return candidate;

  const category = typeof product?.category === 'object'
    ? `${product.category?.name || ''} ${product.category?.slug || ''}`
    : String(product?.category || '');
  const description = `${product?.name || ''} ${product?.slug || ''} ${category}`.toLowerCase();
  if (/pearl[ -]?drop/.test(description)) return STORE_IMAGES.pearlDrop;
  if (/solstice|pendant/.test(description)) return STORE_IMAGES.solsticePendant;
  if (/golden[ -]?hour/.test(description)) return STORE_IMAGES.goldenHour;
  if (/celebration|jewellery[ -]?set|bridal/.test(description)) return STORE_IMAGES.celebrationSet;
  if (/earring/.test(description)) return STORE_IMAGES.earrings;
  if (/necklace|chain/.test(description)) return STORE_IMAGES.necklaces;
  if (/bracelet|bangle|cuff/.test(description)) return STORE_IMAGES.bracelets;
  if (/set/.test(description)) return STORE_IMAGES.sets;
  return FALLBACKS[Math.abs(Number(index) || 0) % FALLBACKS.length];
}

export function getProductGalleryImages(product) {
  const images = (Array.isArray(product?.images) ? product.images : [])
    .map(normalizeImage)
    .filter(Boolean);
  if (images.length) return images;
  return [getProductImageSrc(product)];
}
