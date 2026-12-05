const asyncHandler = require('express-async-handler');
const Bundle = require('../models/Bundle');
const Product = require('../models/Product');

const BUNDLE_DISCOUNT_TIERS = [
  { minItems: 2, discount: 5 },
  { minItems: 3, discount: 10 },
  { minItems: 5, discount: 15 },
];

const getDiscountForCount = (count) => {
  let discount = 0;
  for (const tier of BUNDLE_DISCOUNT_TIERS) {
    if (count >= tier.minItems) discount = tier.discount;
  }
  return discount;
};

const { isDbReady, prodById } = require('../utils/offlineCatalog');

// @desc Create/preview a "Build Your Own Bundle"
const createBundle = asyncHandler(async (req, res) => {
  const { items, name } = req.body; // items: [{ productId, quantity }]
  if (!items || items.length < 2) {
    res.status(400);
    throw new Error('Select at least 2 products to build a bundle');
  }

  if (!isDbReady()) {
    let originalTotal = 0;
    const resolvedItems = [];
    for (const it of items) {
      const product = prodById.get(String(it.productId));
      if (!product) continue;
      const qty = Math.max(1, Number(it.quantity) || 1);
      originalTotal += product.price * qty;
      resolvedItems.push({ product, quantity: qty });
    }
    const totalItemCount = resolvedItems.reduce((sum, i) => sum + i.quantity, 0);
    const discountPercent = getDiscountForCount(totalItemCount);
    const finalTotal = Math.round(originalTotal * (1 - discountPercent / 100));
    return res.status(201).json({
      _id: `bundle-${Date.now()}`,
      name: name || 'My Custom Bundle',
      items: resolvedItems,
      originalTotal,
      discountPercent,
      finalTotal,
    });
  }

  let originalTotal = 0;
  const resolvedItems = [];
  for (const it of items) {
    const product = await Product.findById(it.productId);
    if (!product) continue;
    const qty = it.quantity || 1;
    originalTotal += product.price * qty;
    resolvedItems.push({ product: product._id, quantity: qty });
  }

  const totalItemCount = resolvedItems.reduce((sum, i) => sum + i.quantity, 0);
  const discountPercent = getDiscountForCount(totalItemCount);
  const finalTotal = Math.round(originalTotal * (1 - discountPercent / 100));

  const bundle = await Bundle.create({
    user: req.user ? req.user._id : undefined,
    name: name || 'My Custom Bundle',
    items: resolvedItems,
    originalTotal,
    discountPercent,
    finalTotal,
  });

  const populated = await bundle.populate('items.product');
  res.status(201).json(populated);
});

const getMyBundles = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json([]);
  const bundles = await Bundle.find({ user: req.user._id }).populate('items.product');
  res.json(bundles);
});

module.exports = { createBundle, getMyBundles };
