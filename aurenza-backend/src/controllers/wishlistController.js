const asyncHandler = require('express-async-handler');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const mongoose = require('mongoose');

const getWishlist = asyncHandler(async (req, res) => {
  let wishlist = await Wishlist.findOne({ user: req.user._id }).populate('products');
  if (!wishlist) {
    wishlist = await Wishlist.create({ user: req.user._id, products: [] });
  }
  const products = wishlist.products || [];
  res.json({
    _id: wishlist._id,
    user: wishlist.user,
    products,
    productIds: products.map((p) => String(p._id || p)),
  });
});

const toggleWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body || {};
  if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: 'A valid productId is required.' });
  if (!(await Product.exists({ _id: productId, isActive: true }))) return res.status(404).json({ message: 'Product not found.' });
  let wishlist = await Wishlist.findOne({ user: req.user._id });
  if (!wishlist) wishlist = await Wishlist.create({ user: req.user._id, products: [] });

  const exists = wishlist.products.some((p) => p.toString() === productId);
  if (exists) {
    wishlist.products = wishlist.products.filter((p) => p.toString() !== productId);
  } else {
    wishlist.products.push(productId);
  }
  await wishlist.save();
  const populated = await wishlist.populate('products');
  const products = populated.products || [];
  res.json({
    _id: populated._id,
    user: populated.user,
    products,
    productIds: products.map((p) => String(p._id || p)),
    added: !exists,
  });
});

module.exports = { getWishlist, toggleWishlist };
