const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Combo = require('../models/Combo');
const StoreSettings = require('../models/StoreSettings');
const AuditLog = require('../models/AuditLog');

const VALID_MODES = ['products', 'collections', 'combos'];

/* ---------- In-memory public cache (60 s) ---------- */
let heroCache = { data: null, ts: 0 };
const HERO_TTL = 60 * 1000;

const clearHeroCache = () => {
  heroCache = { data: null, ts: 0 };
};

/* ---------- Cloudinary optimisation helpers ---------- */
const isCloudinary = (url) => typeof url === 'string' && url.includes('cloudinary.com') && url.includes('/upload/');

const optimizeImage = (url, width) => {
  if (!isCloudinary(url)) return url || null;
  return url.replace(/\/upload\//, `/upload/f_auto,q_auto,c_limit,w_${width}/`);
};

const imagePair = (url) => {
  const base = optimizeImage(url, 600);
  const wide = url ? optimizeImage(url, 1000) : null;
  return { image: base, image1000: wide };
};

const { isDbReady, getOfflineHeroPayload } = require('../utils/offlineCatalog');

/* ---------- Public hero payload ---------- */
const getHero = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    res.set('Cache-Control', 'public, max-age=60');
    return res.json(getOfflineHeroPayload());
  }

  const now = Date.now();
  if (heroCache.data && now - heroCache.ts < HERO_TTL) {
    res.set('Cache-Control', 'public, max-age=60');
    return res.json(heroCache.data);
  }

  const settings = await StoreSettings.getHeroSettings();
  const mode = settings.mode || 'products';
  const maxItems = Math.max(3, Math.min(9, Number(settings.maxItems) || 9));
  const autoplayMs = Math.max(3000, Math.min(15000, Number(settings.autoplayMs) || 5000));

  let raw = [];
  let type = 'products';

  if (mode === 'products') {
    type = 'product';
    raw = await Product.find({
      showInHero: true,
      isActive: true,
      $or: [{ images: { $exists: true, $not: { $size: 0 } } }, { cutoutImage: { $exists: true, $ne: '' } }],
    })
      .populate('category', 'name slug')
      .sort({ heroOrder: 1, updatedAt: -1 })
      .limit(maxItems)
      .lean();
  } else if (mode === 'collections') {
    type = 'collection';
    raw = await Category.find({
      showInHero: true,
      isActive: true,
      $or: [{ heroImage: { $exists: true, $ne: '' } }, { image: { $exists: true, $ne: '' } }],
    })
      .sort({ heroOrder: 1, updatedAt: -1 })
      .limit(maxItems)
      .lean();
  } else if (mode === 'combos') {
    type = 'combo';
    raw = await Combo.find({
      showInHero: true,
      isActive: true,
      $or: [{ cutoutImage: { $exists: true, $ne: '' } }, { image: { $exists: true, $ne: '' } }],
    })
      .sort({ heroOrder: 1, updatedAt: -1 })
      .limit(maxItems)
      .lean();
  }

  const items = await Promise.all(
    raw.map(async (doc) => {
      const image = type === 'product' ? (doc.cutoutImage || (doc.images && doc.images[0])) : doc.heroImage || doc.image || doc.cutoutImage;
      const cutout = type === 'product' ? (doc.cutoutImage || null) : null;
      const pair = image ? imagePair(image) : { image: null, image1000: null };
      let subtitle = '';
      let price = null;
      let compareAt = null;
      let href = '';
      let inStock = true;

      if (type === 'product') {
        const catName = typeof doc.category === 'object' ? (doc.category.name || 'Jewellery') : String(doc.category || 'Jewellery');
        subtitle = catName;
        price = Number(doc.price || 0);
        compareAt = doc.compareAtPrice ? Number(doc.compareAtPrice) : null;
        href = `/product/${doc.slug || doc._id}`;
        inStock = typeof doc.stock === 'number' ? doc.stock > 0 : true;
      } else if (type === 'collection') {
        const count = await Product.countDocuments({ category: doc._id, isActive: true });
        subtitle = doc.description ? String(doc.description).slice(0, 60) : `${count} pieces`;
        href = `/collections?category=${doc._id}`;
      } else if (type === 'combo') {
        subtitle = doc.eventTag ? `${String(doc.eventTag).toUpperCase()} EDIT` : 'CURATED SET';
        price = Number(doc.comboPrice || 0);
        compareAt = doc.originalPrice ? Number(doc.originalPrice) : null;
        href = `/combos`;
      }

      return {
        type,
        id: String(doc._id),
        slug: doc.slug || String(doc._id),
        name: doc.name || 'Aurenza Piece',
        subtitle,
        description: doc.description || '',
        material: doc.material || '',
        images: Array.isArray(doc.images) ? doc.images : [],
        variants: Array.isArray(doc.variants) ? doc.variants : [],
        rating: doc.rating || 0,
        numReviews: doc.numReviews || 0,
        tryOnType: doc.tryOnType || 'none',
        stock: typeof doc.stock === 'number' ? doc.stock : null,
        price,
        compareAt,
        ...pair,
        cutout: cutout ? optimizeImage(cutout, 600) : null,
        href,
        inStock,
      };
    })
  );

  const payload = { mode, autoplayMs, items };
  heroCache = { data: payload, ts: now };
  res.set('Cache-Control', 'public, max-age=60');
  res.json(payload);
});

/* ---------- Admin: settings + all candidates ---------- */
const getAdminHero = asyncHandler(async (req, res) => {
  const settings = await StoreSettings.getHeroSettings();

  const products = await Product.find({})
    .select('name slug images cutoutImage showInHero heroOrder stock category updatedAt')
    .sort({ heroOrder: 1, updatedAt: -1 })
    .lean();
  const categories = await Category.find({})
    .select('name image heroImage showInHero heroOrder updatedAt')
    .sort({ heroOrder: 1, updatedAt: -1 })
    .lean();
  const combos = await Combo.find({})
    .select('name image cutoutImage showInHero heroOrder comboPrice originalPrice updatedAt')
    .sort({ heroOrder: 1, updatedAt: -1 })
    .lean();

  const withImage = (doc) => {
    const images = Array.isArray(doc.images) ? doc.images : [];
    return Boolean(doc.cutoutImage || doc.heroImage || doc.image || (images.length && images[0]));
  };

  res.json({
    settings,
    products: products.map((p) => ({ id: String(p._id), name: p.name, image: p.cutoutImage || (p.images && p.images[0]), showInHero: !!p.showInHero, heroOrder: p.heroOrder, eligible: withImage(p) })),
    collections: categories.map((c) => ({ id: String(c._id), name: c.name, image: c.heroImage || c.image, showInHero: !!c.showInHero, heroOrder: c.heroOrder, eligible: withImage(c) })),
    combos: combos.map((c) => ({ id: String(c._id), name: c.name, image: c.cutoutImage || c.image, showInHero: !!c.showInHero, heroOrder: c.heroOrder, eligible: withImage(c) })),
  });
});


/* ---------- Admin: update settings ---------- */
const updateHeroSettings = asyncHandler(async (req, res) => {
  const { mode, autoplayMs, maxItems } = req.body || {};
  const patch = {};
  if (mode !== undefined) {
    if (!VALID_MODES.includes(mode)) return res.status(400).json({ success: false, message: 'mode must be products, collections or combos.' });
    patch.mode = mode;
  }
  if (autoplayMs !== undefined) {
    const n = Number(autoplayMs);
    if (!Number.isFinite(n) || n < 3000 || n > 15000) return res.status(400).json({ success: false, message: 'autoplayMs must be between 3000 and 15000.' });
    patch.autoplayMs = n;
  }
  if (maxItems !== undefined) {
    const n = Number(maxItems);
    if (!Number.isFinite(n) || n < 3 || n > 9) return res.status(400).json({ success: false, message: 'maxItems must be between 3 and 9.' });
    patch.maxItems = n;
  }
  if (Object.keys(patch).length === 0) return res.status(400).json({ success: false, message: 'No valid fields to update.' });

  const next = await StoreSettings.setHeroSettings(patch, req.user && req.user._id);
  clearHeroCache();
  await AuditLog.create({
    actor: req.user && req.user._id,
    actorRole: req.user && req.user.role,
    action: 'hero.settings.update',
    resourceType: 'StoreSettings',
    resourceId: 'hero',
    summary: `Hero settings updated: ${JSON.stringify(patch)}`,
    ip: req.ip,
  }).catch(() => {});
  res.json({ settings: next });
});

/* ---------- Admin: set order for a type ---------- */
const setHeroOrder = asyncHandler(async (req, res) => {
  const { type, ids } = req.body || {};
  if (!VALID_MODES.includes(type)) return res.status(400).json({ success: false, message: 'type must be products, collections or combos.' });
  if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ success: false, message: 'ids must be a non-empty array.' });

  const settings = await StoreSettings.getHeroSettings();
  if (ids.length > settings.maxItems) {
    return res.status(400).json({ success: false, message: `Cannot select more than ${settings.maxItems} items for the hero.` });
  }

  const Model = type === 'products' ? Product : type === 'collections' ? Category : Combo;

  const docs = await Model.find({ _id: { $in: ids } }).lean();
  if (docs.length !== ids.length) return res.status(400).json({ success: false, message: 'One or more ids were not found.' });

  const missingImage = docs.filter((d) => {
    if (type === 'products') return !(d.cutoutImage || (Array.isArray(d.images) && d.images.length > 0));
    if (type === 'collections') return !(d.heroImage || d.image);
    return !(d.cutoutImage || d.image);
  });
  if (missingImage.length > 0) {
    return res.status(400).json({ success: false, message: 'Every hero item must have an image. Add an image first: ' + missingImage.map((d) => d.name).join(', ') + '.' });
  }

  const ops = [];
  ops.push({ updateMany: { filter: { showInHero: true }, update: { $set: { showInHero: false } } } });
  ids.forEach((id, index) => {
    ops.push({
      updateOne: {
        filter: { _id: id },
        update: { $set: { showInHero: true, heroOrder: index } },
      },
    });
  });

  await Model.bulkWrite(ops);
  clearHeroCache();
  await AuditLog.create({
    actor: req.user && req.user._id,
    actorRole: req.user && req.user.role,
    action: 'hero.order.update',
    resourceType: type.charAt(0).toUpperCase() + type.slice(1),
    resourceId: ids.join(',').slice(0, 200),
    summary: `Hero ${type} order set: ${ids.join(', ')}`,
    ip: req.ip,
  }).catch(() => {});
  res.json({ ok: true, count: ids.length });
});

/* ---------- Admin: toggle single item ---------- */
const toggleHeroItem = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const id = req.params.id;
  if (!VALID_MODES.includes(type)) return res.status(400).json({ success: false, message: 'Invalid type.' });

  const Model = type === 'products' ? Product : type === 'collections' ? Category : Combo;
  const doc = await Model.findById(id);
  if (!doc) return res.status(404).json({ success: false, message: 'Item not found.' });

  const hasImage = type === 'products'
    ? Boolean(doc.cutoutImage || (Array.isArray(doc.images) && doc.images.length > 0))
    : type === 'collections'
    ? Boolean(doc.heroImage || doc.image)
    : Boolean(doc.cutoutImage || doc.image);
  if (!hasImage) return res.status(400).json({ success: false, message: 'Cannot add an item without an image to the hero.' });

  const settings = await StoreSettings.getHeroSettings();
  const currently = Boolean(doc.showInHero);

  if (!currently) {
    const count = await Model.countDocuments({ showInHero: true });
    if (count >= settings.maxItems) {
      return res.status(400).json({ success: false, message: `Hero limit reached (${settings.maxItems} items). Remove an item before adding this one.` });
    }
    doc.showInHero = true;
    doc.heroOrder = count;
  } else {
    doc.showInHero = false;
  }
  await doc.save();
  clearHeroCache();
  await AuditLog.create({
    actor: req.user && req.user._id,
    actorRole: req.user && req.user.role,
    action: `hero.${currently ? 'remove' : 'add'}.${type}`,
    resourceType: type.charAt(0).toUpperCase() + type.slice(1),
    resourceId: String(id),
    summary: `${currently ? 'Removed' : 'Added'} ${doc.name} from hero ${type}`,
    ip: req.ip,
  }).catch(() => {});
  res.json({ ok: true, showInHero: doc.showInHero, heroOrder: doc.heroOrder });
});

module.exports = { getHero, getAdminHero, updateHeroSettings, setHeroOrder, toggleHeroItem, clearHeroCache };
