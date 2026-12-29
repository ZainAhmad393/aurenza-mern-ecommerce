import { DEFAULT_DESIGN_CONFIG, sanitizeDesignConfig } from './themeDesign.js';

export const DEFAULT_STORE_CONFIG = {
  announcementActive: false,
  announcementTitle: 'Lahore Atelier Dispatch',
  announcementText: 'Complimentary insured courier across Pakistan on orders above Rs. 8,000.',
  heroEyebrow: 'Lahore Fine Jewellery Atelier',
  heroTitle: 'Gold & *pearl* shaped for quiet *permanence.*',
  heroSubtitle:
    'Hand-cast 18k & 22k gold-dipped brass, natural baroque pearls, and uncut polki kundan—individually weighed at our Gulberg workbench for Eid gatherings through valima nights.',
  heroPrimaryCtaText: 'Explore Collection',
  heroSecondaryCtaText: 'Virtual Try-On',
  heroSealText: 'Hand finished in Lahore',
  marqueeItems: [
    'Free insured Pakistan delivery over Rs. 8,000',
    'Hand-finished 18k & 22k plated brass in Lahore',
    'Complimentary cotton pouch & gift packaging',
    'Live Virtual Try-On Studio',
    'Cash on Delivery & Bank Transfer in PKR',
  ],
  spotlightEyebrow: 'Signature Piece Spotlight',
  activeOfferBanner: '',
  activeOfferCode: '',
  freeShippingThreshold: 8000,
  standardShippingFee: 250,
  cedarBoxFee: 450,
  studioWhatsapp: '+923413651855',
  supportEmail: 'atelier@aurenza.pk',
  emailOrderAlertsEnabled: true,
  emailBroadcastEnabled: true,
  footerTagline:
    'Small-batch 18k and 22k gold-dipped brass, freshwater pearls, and uncut polki kundan finished by hand in Gulberg, Lahore.',
  instagramUrl: '',
  facebookUrl: '',
  tiktokUrl: '',
  bankMeezanTitle: 'Aurenza Atelier Jewellery',
  bankMeezanAccount: '0214-0108945120',
  bankMeezanIban: 'PK34MEZN0002140108945120',
  bankHblTitle: '',
  bankHblAccount: '',
  bankHblIban: '',
  bankInstructions:
    'Bank transfers remain pending until an authorized administrator verifies receipt. Never share banking passwords or PINs.',
  designConfig: { ...DEFAULT_DESIGN_CONFIG },
};

const EMOJI_STRIP_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu;

export function stripEmojis(value) {
  if (typeof value !== 'string') return '';
  return value.replace(EMOJI_STRIP_RE, '').replace(/\s{2,}/g, ' ').trim();
}

export function mergeStoreConfig(remote) {
  if (!remote || typeof remote !== 'object') return { ...DEFAULT_STORE_CONFIG };
  const merged = { ...DEFAULT_STORE_CONFIG, ...remote };
  const textKeys = [
    'announcementTitle',
    'announcementText',
    'heroEyebrow',
    'heroTitle',
    'heroSubtitle',
    'heroPrimaryCtaText',
    'heroSecondaryCtaText',
    'heroSealText',
    'spotlightEyebrow',
    'activeOfferBanner',
    'footerTagline',
  ];
  for (const key of textKeys) {
    if (typeof merged[key] === 'string') {
      merged[key] = stripEmojis(merged[key]);
    }
  }
  merged.freeShippingThreshold = Math.max(0, Number(merged.freeShippingThreshold ?? 8000));
  merged.standardShippingFee = Math.max(0, Number(merged.standardShippingFee ?? 250));
  merged.cedarBoxFee = Math.max(0, Number(merged.cedarBoxFee ?? 450));
  if (!Array.isArray(merged.marqueeItems) || merged.marqueeItems.length === 0) {
    merged.marqueeItems = [...DEFAULT_STORE_CONFIG.marqueeItems];
  } else {
    merged.marqueeItems = merged.marqueeItems.map((item) => stripEmojis(item)).filter(Boolean);
    if (merged.marqueeItems.length === 0) {
      merged.marqueeItems = [...DEFAULT_STORE_CONFIG.marqueeItems];
    }
  }
  merged.designConfig = sanitizeDesignConfig(merged.designConfig);
  return merged;
}

/**
 * Splits a string containing *italic* markers into safe plain-text tokens
 * so headlines render italic spans cleanly without dangerouslySetInnerHTML.
 */
export function parseHeroTitleSegments(input) {
  const source = typeof input === 'string' && input.trim()
    ? input
    : DEFAULT_STORE_CONFIG.heroTitle;

  const segments = [];
  const pattern = /\*([^*]+)\*/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(source)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: source.slice(lastIndex, match.index), italic: false });
    }
    if (match[1]) {
      segments.push({ text: match[1], italic: true });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < source.length) {
    segments.push({ text: source.slice(lastIndex), italic: false });
  }

  return segments.length ? segments : [{ text: source, italic: false }];
}

export function formatWhatsappHref(rawNumber, message = '') {
  const digits = String(rawNumber || DEFAULT_STORE_CONFIG.studioWhatsapp).replace(/\D/g, '');
  const cleanDigits = digits || '923413651855';
  const base = `https://wa.me/${cleanDigits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function computePkrOrderPricing({
  subtotal = 0,
  discount = 0,
  packaging = 'cotton_pouch',
  config = DEFAULT_STORE_CONFIG,
}) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  const safeDiscount = Math.max(0, Math.min(safeSubtotal, Number(discount) || 0));
  const netSubtotal = Math.max(0, safeSubtotal - safeDiscount);
  const freeThreshold = Math.max(0, Number(config?.freeShippingThreshold ?? DEFAULT_STORE_CONFIG.freeShippingThreshold));
  const stdShipping = Math.max(0, Number(config?.standardShippingFee ?? DEFAULT_STORE_CONFIG.standardShippingFee));
  const cedarFeeUnit = Math.max(0, Number(config?.cedarBoxFee ?? DEFAULT_STORE_CONFIG.cedarBoxFee));

  const packagingFee = safeSubtotal > 0 && packaging === 'cedar_box' ? cedarFeeUnit : 0;
  const remainingForFreeShipping = Math.max(0, freeThreshold - netSubtotal);
  const shippingProgress = freeThreshold > 0
    ? Math.min(100, Math.round((netSubtotal / freeThreshold) * 100))
    : 100;
  const shippingFee = netSubtotal >= freeThreshold || freeThreshold === 0 ? 0 : stdShipping;
  const total = Math.max(0, netSubtotal + packagingFee + shippingFee);

  return {
    subtotal: safeSubtotal,
    discount: safeDiscount,
    netSubtotal,
    packagingFee,
    shippingFee,
    freeShippingThreshold: freeThreshold,
    standardShippingFee: stdShipping,
    cedarBoxFee: cedarFeeUnit,
    remainingForFreeShipping,
    shippingProgress,
    total,
  };
}
