const asyncHandler = require('express-async-handler');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { isDbReady } = require('../utils/offlineCatalog');

const isOfflineCartContext = (req) => !isDbReady() || req.user?._id === 'offline-admin';

const getCart = asyncHandler(async (req, res) => {
  if (isOfflineCartContext(req)) return res.json({ items: [] });
  let cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });
  res.json(cart);
});
const addToCart = asyncHandler(async (req, res) => {
  if (isOfflineCartContext(req)) return res.status(200).json({ items: [] });
  const { productId, variantSku } = req.body || {}; const quantity = Number(req.body?.quantity ?? 1);
  if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) return res.status(400).json({ success: false, message: 'Choose a valid product and quantity between 1 and 50.' });
  const product = await Product.findOne({ _id: productId, isActive: true }); if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });
  const hasVariants = product.variants.some(v=>v.isActive); if(hasVariants&&!variantSku)return res.status(400).json({success:false,message:'Choose a product variant before adding it to your cart.'}); const variant = variantSku ? product.variants.find(v => v.sku === variantSku && v.isActive) : null; if (variantSku && !variant) return res.status(400).json({ success:false, message:'Selected product variant is unavailable.' });
  const currentPrice = variant?.price ?? product.price; const availableStock = variant ? variant.stock : product.stock; if (quantity > availableStock) return res.status(409).json({ success:false, message:'Requested quantity exceeds available stock.' });
  let cart = await Cart.findOne({ user: req.user._id }); if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });
  const existingItem = cart.items.find((i) => i.product.toString() === productId && String(i.variantSku||'') === String(variantSku||''));
  if ((existingItem?.quantity || 0) + quantity > 50) return res.status(400).json({ success: false, message: 'Maximum quantity per product is 50.' }); if ((existingItem?.quantity||0)+quantity>availableStock) return res.status(409).json({success:false,message:'Requested quantity exceeds available stock.'});
  if (existingItem) { existingItem.quantity += quantity; existingItem.price = currentPrice; } else cart.items.push({ product: productId, variantSku: variantSku || undefined, quantity, price: currentPrice });
  await cart.save(); res.status(201).json(await cart.populate('items.product'));
});
const updateCartItem = asyncHandler(async (req, res) => {
  if (isOfflineCartContext(req)) return res.json({ items: [] });
  const quantity = Number(req.body?.quantity); if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) return res.status(400).json({ success: false, message: 'Quantity must be an integer between 1 and 50.' });
  const cart = await Cart.findOne({ user: req.user._id }); if (!cart) return res.status(404).json({ success: false, message: 'Cart not found.' });
  const item = cart.items.id(req.params.itemId); if (!item) return res.status(404).json({ success: false, message: 'Item not found in cart.' });
  const product = await Product.findOne({ _id: item.product, isActive: true }); if (!product) return res.status(409).json({ success: false, message: 'This product is no longer available.' });
  const hasVariants=product.variants.some(v=>v.isActive); if(hasVariants&&!item.variantSku)return res.status(409).json({success:false,message:'Choose a variant for this product and add it to your cart again.'}); const variant = item.variantSku ? product.variants.find(v=>v.sku===item.variantSku&&v.isActive) : null; if(item.variantSku&&!variant)return res.status(409).json({success:false,message:'This product variant is no longer available.'}); const availableStock=variant?variant.stock:product.stock; if(quantity>availableStock)return res.status(409).json({success:false,message:'Requested quantity exceeds available stock.'});
  item.quantity = quantity; item.price = variant?.price ?? product.price; await cart.save(); res.json(await cart.populate('items.product'));
});
const removeCartItem = asyncHandler(async (req, res) => { if (isOfflineCartContext(req)) return res.json({ items: [] }); const cart = await Cart.findOne({ user: req.user._id }); if (!cart) return res.status(404).json({ success: false, message: 'Cart not found.' }); cart.items = cart.items.filter((i) => i._id.toString() !== req.params.itemId); await cart.save(); res.json(await cart.populate('items.product')); });
const clearCart = asyncHandler(async (req, res) => { if (isOfflineCartContext(req)) return res.json({ message: 'Cart cleared.' }); const cart = await Cart.findOne({ user: req.user._id }); if (cart) { cart.items = []; await cart.save(); } res.json({ message: 'Cart cleared.' }); });

const mergeCart = asyncHandler(async (req, res) => {
  if (isOfflineCartContext(req)) return res.json({ items: [] });
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });

  for (const item of items) {
    const productId = item.productId || item.product?._id || item.product;
    const quantity = Number(item.quantity) || 1;
    const variantSku = item.variantSku || undefined;

    if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) continue;
    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) continue;

    const hasVariants = product.variants.some((v) => v.isActive);
    if (hasVariants && !variantSku) continue;
    const variant = variantSku ? product.variants.find((v) => v.sku === variantSku && v.isActive) : null;
    if (variantSku && !variant) continue;

    const currentPrice = variant?.price ?? product.price;
    const availableStock = variant ? variant.stock : product.stock;
    if (availableStock <= 0) continue;

    const existingItem = cart.items.find(
      (i) => i.product.toString() === String(productId) && String(i.variantSku || '') === String(variantSku || '')
    );

    if (existingItem) {
      existingItem.quantity = Math.min(50, Math.min(availableStock, existingItem.quantity + quantity));
      existingItem.price = currentPrice;
    } else {
      const allowedQty = Math.min(50, Math.min(availableStock, quantity));
      cart.items.push({
        product: productId,
        variantSku,
        quantity: allowedQty,
        price: currentPrice,
      });
    }
  }

  await cart.save();
  res.json(await cart.populate('items.product'));
});

module.exports = { getCart, addToCart, updateCartItem, removeCartItem, clearCart, mergeCart };

