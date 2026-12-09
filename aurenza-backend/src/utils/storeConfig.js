const StoreSettings = require('../models/StoreSettings');
const StoreContent = require('../models/StoreContent');
const { isDbReady } = require('./offlineCatalog');
const { isSafeUrl } = require('./securityHelpers');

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
  DEFAULT_STORE_CONFIG,
  LEGACY_KEY_MAP,
  sanitizeStoreConfigPatch,
  getStoreConfig,
  saveStoreConfigPatch,
  getPublicBankDetailsFromConfig,
};
