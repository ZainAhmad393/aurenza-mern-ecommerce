import solsticePendantImg from '../assets/generated/jewellery_solstice_pendant_1796451477988.jpg';
import pearlEarringsImg from '../assets/generated/jewellery_pearl_earrings_1796451479609.jpg';
import goldenBanglesImg from '../assets/generated/jewellery_golden_bangles_1796451478836.jpg';
import bridalKundanImg from '../assets/generated/jewellery_bridal_kundan_set_1796451479940.jpg';
import emeraldRingImg from '../assets/generated/jewellery_emerald_ring_1796451480433.jpg';
import tryonPortraitImg from '../assets/generated/tryon_editorial_portrait_1796451479392.jpg';

const ASSET = '/assets/';

export const TRYON_MODEL_PORTRAIT = tryonPortraitImg;

export const STORE_IMAGES = {
  hero: solsticePendantImg,
  editorial: `${ASSET}aurenza-editorial-jewellery-styling.webp`,
  earrings: pearlEarringsImg,
  pearlDrop: pearlEarringsImg,
  solsticePendant: solsticePendantImg,
  goldenHour: goldenBanglesImg,
  celebrationSet: bridalKundanImg,
  emeraldRing: emeraldRingImg,
  rings: emeraldRingImg,
  necklaces: solsticePendantImg,
  bracelets: goldenBanglesImg,
  sets: bridalKundanImg,
  eid: `${ASSET}occasion-eid-jewellery.webp`,
  mehndi: `${ASSET}occasion-mehndi-jewellery.webp`,
  nikkah: `${ASSET}occasion-nikkah-jewellery.webp`,
  wedding: `${ASSET}occasion-wedding-guest-jewellery.webp`,
};

const FALLBACKS = [
  solsticePendantImg,
  pearlEarringsImg,
  goldenBanglesImg,
  bridalKundanImg,
  emeraldRingImg,
];

export function normalizeImage(image) {
  if (typeof image === 'string') return image.trim();
  if (image && typeof image === 'object') return String(image.url || image.src || image.path || '').trim();
  return '';
}

export function getProductImageSrc(product, index = 0) {
  const images = Array.isArray(product?.images) ? product.images : [];
  const candidate =
    normalizeImage(images[index]) ||
    normalizeImage(product?.image) ||
    normalizeImage(product?.imageUrl);
  if (candidate) return candidate;

  const category =
    typeof product?.category === 'object'
      ? `${product.category?.name || ''} ${product.category?.slug || ''}`
      : String(product?.category || '');
  const description = `${product?.name || ''} ${product?.slug || ''} ${category}`.toLowerCase();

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
  if (images.length) return images;
  return [getProductImageSrc(product)];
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

