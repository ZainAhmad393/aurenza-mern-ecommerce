const StoreSettings = require('../models/StoreSettings');
const StoreContent = require('../models/StoreContent');
const { isDbReady } = require('./offlineCatalog');
const { isSafeUrl } = require('./securityHelpers');

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const ALLOWED_DISPLAY_FONTS = [
  'Playfair Display',
  'Cormorant Garamond',
  'Cinzel',
  'Lora',
  'Outfit',
  'Georgia',
];

const ALLOWED_BODY_FONTS = [
  'Jost',
  'DM Sans',
  'Plus Jakarta Sans',
  'Manrope',
  'Outfit',
  'system-ui',
];

const ALLOWED_HEADER_STYLES = ['glass', 'solid', 'bordered'];
const ALLOWED_SECTION_PADDING = ['compact', 'balanced', 'spacious'];
const ALLOWED_SHADOWS = ['none', 'soft', 'deep'];
const ALLOWED_HEADING_WEIGHTS = [400, 500, 600, 700];

const DEFAULT_DESIGN_CONFIG = {
  presetId: 'midnight-blue-charcoal',
  colorBg: '#12161C',
  colorSurface: '#1A2029',
  colorSurfaceSubtle: '#0E1B2E',
  colorPrimary: '#14365D',
  colorPrimaryHover: '#1D4F87',
  colorPrimaryText: '#8BB8F0',
  colorOnPrimary: '#F2F5F9',
  colorAccent: '#4A8FE7',
  colorAccentText: '#8BB8F0',
  colorAccentOnDark: '#9CC4F4',
  colorInk: '#F2F5F9',
  colorInkSecondary: '#C8D3E0',
  colorInkMuted: '#93A4B8',
  colorBorder: '#283342',
  colorBorderStrong: '#3C4D63',
  colorSuccess: '#5CB892',
  colorDanger: '#E06C65',

  headerBg: '#12161C',
  headerText: '#F2F5F9',
  headerWordmarkColor: '#8BB8F0',
  headerAnnouncementBg: '#14365D',
  headerAnnouncementText: '#9CC4F4',
  headerHeight: 72,
  headerStyle: 'glass',

  footerBg: '#14365D',
  footerText: '#F2F5F9',
  footerAccent: '#9CC4F4',

  fontDisplay: 'Playfair Display',
  fontSans: 'Jost',
  baseFontSize: 16,
  headingScale: 1,
  headingWeight: 500,

  containerMaxWidth: 1280,
  sectionPaddingY: 'spacious',
  radiusCard: 12,
  radiusButton: 999,
  radiusImage: 16,
  productGridCols: 4,
  shadowStrength: 'soft',
};

function clampDesignNum(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function validDesignHex(value, fallback) {
  const s = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return HEX_COLOR_RE.test(s) ? s : fallback;
}

function sanitizeDesignConfig(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_DESIGN_CONFIG };
  }
  const out = { ...DEFAULT_DESIGN_CONFIG };

  for (const [key, defVal] of Object.entries(DEFAULT_DESIGN_CONFIG)) {
    if (typeof defVal === 'string' && HEX_COLOR_RE.test(defVal) && raw[key] !== undefined) {
      out[key] = validDesignHex(raw[key], defVal);
    }
  }

  if (typeof raw.presetId === 'string' && raw.presetId.trim()) {
    out.presetId = raw.presetId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || DEFAULT_DESIGN_CONFIG.presetId;
  }

  if (ALLOWED_DISPLAY_FONTS.includes(raw.fontDisplay)) out.fontDisplay = raw.fontDisplay;
  if (ALLOWED_BODY_FONTS.includes(raw.fontSans)) out.fontSans = raw.fontSans;
  if (ALLOWED_HEADER_STYLES.includes(raw.headerStyle)) out.headerStyle = raw.headerStyle;
  if (ALLOWED_SECTION_PADDING.includes(raw.sectionPaddingY)) out.sectionPaddingY = raw.sectionPaddingY;
  if (ALLOWED_SHADOWS.includes(raw.shadowStrength)) out.shadowStrength = raw.shadowStrength;

  if (raw.headerHeight !== undefined) out.headerHeight = Math.round(clampDesignNum(raw.headerHeight, 60, 96, 72));
  if (raw.baseFontSize !== undefined) out.baseFontSize = Math.round(clampDesignNum(raw.baseFontSize, 14, 18, 16));
  if (raw.headingScale !== undefined) out.headingScale = Number(clampDesignNum(raw.headingScale, 0.85, 1.25, 1).toFixed(2));
  if (raw.headingWeight !== undefined) {
    const w = Math.round(Number(raw.headingWeight));
    out.headingWeight = ALLOWED_HEADING_WEIGHTS.includes(w) ? w : 500;
  }
  if (raw.containerMaxWidth !== undefined) {
    out.containerMaxWidth = Math.round(clampDesignNum(raw.containerMaxWidth, 1080, 1560, 1280));
  }
  if (raw.radiusCard !== undefined) out.radiusCard = Math.round(clampDesignNum(raw.radiusCard, 0, 24, 12));
  if (raw.radiusImage !== undefined) out.radiusImage = Math.round(clampDesignNum(raw.radiusImage, 0, 28, 16));
  if (raw.radiusButton !== undefined) {
    const b = Math.round(Number(raw.radiusButton));
    out.radiusButton = [0, 8, 12, 999].includes(b) ? b : Math.round(clampDesignNum(b, 0, 999, 999));
  }
  if (raw.productGridCols !== undefined) {
    out.productGridCols = Number(raw.productGridCols) === 3 ? 3 : 4;
  }

  return out;
}

const DEFAULT_STORE_CONFIG = {
  announcementActive: false,
  announcementTitle: 'Lahore Atelier Dispatch',
  announcementText: 'Complimentary insured courier across Pakistan on orders above Rs. 8,000.',
  heroEyebrow: '✨ Lahore Fine Jewellery Atelier · PKR',
  heroTitle: 'Gold & *pearl* shaped for quiet *permanence.*',
  heroSubtitle:
    'Hand-cast 18k & 22k gold-dipped brass, natural baroque pearls, and uncut polki kundan—individually weighed at our Gulberg workbench for Eid gatherings through valima nights.',
  heroPrimaryCtaText: '✨ Explore Collection',
  heroSecondaryCtaText: '💎 Virtual Try-On',
  heroSealText: 'Hand finished ✨',
  marqueeItems: [
    '🚚 Free insured Pakistan delivery over Rs. 8,000',
    '✨ Hand-finished 18k & 22k plated brass in Lahore',
    '🎁 Complimentary cedar & cotton gift wrapping',
    '💎 Anatomical Virtual Try-On Studio',
    '🔒 Cash on Delivery & Bank Transfer strictly in PKR',
    '↩️ 7-day complimentary link & sizing care',
  ],
  spotlightEyebrow: '✨ Signature Piece Spotlight',
  activeOfferBanner: '',
  activeOfferCode: '',
  freeShippingThreshold: 8000,
  standardShippingFee: 250,
  cedarBoxFee: 450,
  studioWhatsapp: '+923413651855',
  supportEmail: 'atelier@aurenza.pk',
  adminAlertEmail: process.env.ADMIN_ALERT_EMAIL || 'zainahmad3393@gmail.com',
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

const offlineConfigOverrides = {};

const LEGACY_KEY_MAP = {
  free_shipping_threshold_pkr: 'freeShippingThreshold',
  standard_shipping_pkr: 'standardShippingFee',
  studio_whatsapp: 'studioWhatsapp',
  bank_transfer_iban: 'bankMeezanIban',
};

function sanitizeStoreConfigPatch(raw = {}) {
  const clean = {};
  if (!raw || typeof raw !== 'object') return clean;

  const normalizedInput = { ...raw };
  for (const [legacyKey, canonicalKey] of Object.entries(LEGACY_KEY_MAP)) {
    if (normalizedInput[legacyKey] !== undefined && normalizedInput[canonicalKey] === undefined) {
      normalizedInput[canonicalKey] = normalizedInput[legacyKey];
    }
  }

  const boolKeys = ['announcementActive', 'emailOrderAlertsEnabled', 'emailBroadcastEnabled'];
  for (const k of boolKeys) {
    if (normalizedInput[k] !== undefined) {
      clean[k] = normalizedInput[k] === true || normalizedInput[k] === 'true';
    }
  }

  const numKeys = [
    ['freeShippingThreshold', 0, 500000],
    ['standardShippingFee', 0, 50000],
    ['cedarBoxFee', 0, 25000],
  ];
  for (const [k, min, max] of numKeys) {
    if (normalizedInput[k] !== undefined) {
      const val = Number(normalizedInput[k]);
      if (Number.isFinite(val) && val >= min && val <= max) {
        clean[k] = Math.round(val);
      }
    }
  }

  const strLimits = {
    announcementTitle: 120,
    announcementText: 280,
    heroEyebrow: 120,
    heroTitle: 200,
    heroSubtitle: 500,
    heroPrimaryCtaText: 80,
    heroSecondaryCtaText: 80,
    heroSealText: 40,
    spotlightEyebrow: 100,
    activeOfferBanner: 240,
    activeOfferCode: 40,
    studioWhatsapp: 40,
    supportEmail: 140,
    adminAlertEmail: 140,
    footerTagline: 400,
    bankMeezanTitle: 120,
    bankMeezanAccount: 80,
    bankMeezanIban: 80,
    bankHblTitle: 120,
    bankHblAccount: 80,
    bankHblIban: 80,
    bankInstructions: 400,
  };
  for (const [k, maxLen] of Object.entries(strLimits)) {
    if (normalizedInput[k] !== undefined && normalizedInput[k] !== null) {
      clean[k] = String(normalizedInput[k]).trim().slice(0, maxLen);
    }
  }

  for (const urlKey of ['instagramUrl', 'facebookUrl', 'tiktokUrl']) {
    if (normalizedInput[urlKey] !== undefined) {
      const v = String(normalizedInput[urlKey] || '').trim();
      clean[urlKey] = v && isSafeUrl(v, { allowRelative: false, blockPrivateHosts: true }) ? v.slice(0, 300) : '';
    }
  }

  if (normalizedInput.marqueeItems !== undefined) {
    const arr = Array.isArray(normalizedInput.marqueeItems)
      ? normalizedInput.marqueeItems
      : String(normalizedInput.marqueeItems || '').split(/\r?\n/);
    const filtered = arr
      .map((s) => String(s || '').trim().slice(0, 140))
      .filter(Boolean)
      .slice(0, 12);
    if (filtered.length > 0) clean.marqueeItems = filtered;
  }

  if (normalizedInput.designConfig !== undefined) {
    clean.designConfig = sanitizeDesignConfig(normalizedInput.designConfig);
  }

  return clean;
}

async function getStoreConfig({ includePrivate = false } = {}) {
  const merged = { ...DEFAULT_STORE_CONFIG, ...offlineConfigOverrides };

  if (isDbReady()) {
    try {
      const [settings, announcement] = await Promise.all([
        StoreSettings.find().select('key value').lean(),
        StoreContent.findOne({ key: 'homepage-announcement' }).lean(),
      ]);
      const dbRaw = {};
      for (const s of settings) {
        if (s?.key) dbRaw[s.key] = s.value;
      }
      if (announcement) {
        dbRaw.announcementActive = Boolean(announcement.isPublished && announcement.body);
        if (announcement.title) dbRaw.announcementTitle = announcement.title;
        if (announcement.body) dbRaw.announcementText = announcement.body;
      }
      Object.assign(merged, sanitizeStoreConfigPatch(dbRaw));
    } catch {
      // fall back to merged defaults + overrides
    }
  }

  merged.designConfig = sanitizeDesignConfig(merged.designConfig);

  if (!includePrivate) {
    const { adminAlertEmail, ...publicView } = merged;
    return publicView;
  }
  return merged;
}

async function saveStoreConfigPatch(rawPatch, userId = null) {
  const clean = sanitizeStoreConfigPatch(rawPatch);
  Object.assign(offlineConfigOverrides, clean);

  if (isDbReady()) {
    const ops = Object.entries(clean).map(([key, value]) =>
      StoreSettings.findOneAndUpdate(
        { key },
        { $set: { value, updatedBy: userId || undefined } },
        { new: true, upsert: true }
      )
    );
    await Promise.all(ops);

    if (
      clean.announcementActive !== undefined ||
      clean.announcementText !== undefined ||
      clean.announcementTitle !== undefined
    ) {
      const current = await getStoreConfig({ includePrivate: true });
      await StoreContent.findOneAndUpdate(
        { key: 'homepage-announcement' },
        {
          $set: {
            title: current.announcementTitle || '',
            body: current.announcementText || '',
            isPublished: Boolean(current.announcementActive && current.announcementText),
            updatedBy: userId || undefined,
          },
          $setOnInsert: { key: 'homepage-announcement', sortOrder: 0 },
        },
        { new: true, upsert: true }
      );
    }
  }

  return getStoreConfig({ includePrivate: true });
}

function getPublicBankDetailsFromConfig(cfg) {
  const banks = [];
  if (cfg.bankMeezanTitle || cfg.bankMeezanAccount || cfg.bankMeezanIban) {
    banks.push({
      bank: 'Meezan Bank',
      accountTitle: cfg.bankMeezanTitle || 'Aurenza Atelier Jewellery',
      accountNumber: cfg.bankMeezanAccount || '',
      iban: cfg.bankMeezanIban || '',
    });
  }
  if (cfg.bankHblTitle && cfg.bankHblAccount) {
    banks.push({
      bank: 'HBL',
      accountTitle: cfg.bankHblTitle,
      accountNumber: cfg.bankHblAccount,
      iban: cfg.bankHblIban || '',
    });
  }
  if (banks.length === 0) {
    banks.push({
      bank: 'Meezan Bank',
      accountTitle: DEFAULT_STORE_CONFIG.bankMeezanTitle,
      accountNumber: DEFAULT_STORE_CONFIG.bankMeezanAccount,
      iban: DEFAULT_STORE_CONFIG.bankMeezanIban,
    });
  }
  return {
    banks,
    instructions: cfg.bankInstructions || DEFAULT_STORE_CONFIG.bankInstructions,
  };
}

module.exports = {
  DEFAULT_DESIGN_CONFIG,
  DEFAULT_STORE_CONFIG,
  LEGACY_KEY_MAP,
  sanitizeDesignConfig,
  sanitizeStoreConfigPatch,
  getStoreConfig,
  saveStoreConfigPatch,
  getPublicBankDetailsFromConfig,
};
