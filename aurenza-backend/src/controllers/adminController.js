const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { sendBulkEmail } = require('../utils/sendEmail');
const InventoryMovement = require('../models/InventoryMovement');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const getDashboardStats = asyncHandler(async (req, res) => {
  const [totalOrders, totalCustomers, totalProducts, revenueRows, pendingOrders, processingOrders, lowStockProducts, outOfStockProducts, recentOrders, bestSellers, statusRows] = await Promise.all([
    Order.countDocuments(), User.countDocuments({ role: 'customer' }), Product.countDocuments({ isActive: true }),
    Order.aggregate([{ $match: { paymentStatus: 'paid', orderStatus: { $nin: ['cancelled', 'returned'] } } }, { $group: { _id: null, total: { $sum: '$totalPrice' } } }]),
    Order.countDocuments({ orderStatus: 'pending' }), Order.countDocuments({ orderStatus: 'processing' }),
    Product.find({ stock: { $gt: 0, $lte: Number(process.env.LOW_STOCK_THRESHOLD || 5) }, isActive: true }).select('name stock sku').limit(50),
    Product.countDocuments({ stock: { $lte: 0 }, isActive: true }),
    Order.find().select('orderNumber totalPrice orderStatus paymentStatus createdAt').populate('user', 'name email').sort({ createdAt: -1 }).limit(8),
    Order.aggregate([{ $match: { paymentStatus: 'paid', orderStatus: { $nin: ['cancelled', 'returned'] } } }, { $unwind: '$items' }, { $group: { _id: '$items.product', name: { $first: '$items.name' }, units: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } }, { $sort: { units: -1 } }, { $limit: 5 }]),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
  ]);
  const statusBreakdown = Object.fromEntries((statusRows || []).map((r) => [r._id, r.count]));
  res.json({ totalOrders, totalCustomers, totalProducts, totalRevenue: revenueRows[0]?.total || 0, pendingOrders, processingOrders, lowStockProducts, outOfStockProducts, recentOrders, bestSellers, statusBreakdown });
});
const getAllCustomers = asyncHandler(async (req, res) => { const page = Math.max(1, parseInt(req.query.page, 10) || 1); const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50)); const filter = { role: 'customer' }; if (req.query.q) { const q = String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); filter.$or = [{ name: { $regex: q.slice(0, 60), $options: 'i' } }, { email: { $regex: q, $options: 'i' } }]; } const [items, total] = await Promise.all([User.find(filter).select('-password').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), User.countDocuments(filter)]); res.json({ items, total, page, limit, pages: Math.ceil(total / limit) }); });
const toggleCustomerStatus = asyncHandler(async (req, res) => { const user = await User.findOne({ _id: req.params.id, role: 'customer' }); if (!user) return res.status(404).json({ success: false, message: 'Customer not found.' }); user.isActive = !user.isActive; await user.save(); await AuditLog.create({actor:req.user._id,actorRole:req.user.role,action:'customer.status',resourceType:'User',resourceId:String(user._id),summary:`Customer account ${user.isActive?'activated':'deactivated'}`,ip:req.ip}); res.json({ _id: user._id, name: user.name, email: user.email, isActive: user.isActive }); });
const broadcastOffer = asyncHandler(async (req, res) => { const { subject, message } = req.body || {}; if (!subject || !message || String(subject).length > 160 || String(message).length > 10000) return res.status(400).json({ success: false, message: 'A subject (max 160 characters) and message (max 10,000 characters) are required.' }); const subscribers = await User.find({ role: 'customer', subscribedToOffers: true, isActive: true }).select('email'); const escaped = String(message).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); const html = `<div style="font-family:Georgia,serif;max-width:600px;margin:auto"><h2 style="color:#1A4331">Aurenza — Exclusive Offer</h2><p>${escaped.replace(/\n/g, '<br>')}</p><p style="font-size:12px;color:#999">You're receiving this because you subscribed to Aurenza offers.</p></div>`; await sendBulkEmail(subscribers.map((s) => s.email), String(subject), html); res.json({ message: `Offer broadcast processed for ${subscribers.length} subscribers.` }); });
const getInventory = asyncHandler(async (req, res) => { const products = await Product.find().select('name sku stock price category isActive variants').populate('category', 'name').sort({ stock: 1 }).limit(1000); res.json(products); });
const updateStock = asyncHandler(async (req, res) => {
  const stock = Number(req.body?.stock);
  const variantSku = typeof req.body?.variantSku === 'string' ? req.body.variantSku.trim() : '';
  const reason = typeof req.body?.reason === 'string' && req.body.reason.trim() ? req.body.reason.trim().slice(0, 300) : 'Admin stock adjustment';
  if (!Number.isInteger(stock) || stock < 0) return res.status(400).json({ success: false, message: 'Stock must be a non-negative integer.' });
  const product = await Product.findById(req.params.id).select('name sku stock price category variants');
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  const hasVariants = Array.isArray(product.variants) && product.variants.some((v) => v.isActive !== false);
  if (hasVariants && !variantSku) {
    return res.status(400).json({ success: false, message: 'Select a specific variant SKU to adjust its stock.' });
  }

  let before = product.stock;
  let after = stock;

  if (variantSku) {
    const targetVariant = (product.variants || []).find((v) => v.sku === variantSku);
    if (!targetVariant) return res.status(404).json({ success: false, message: 'Variant SKU not found.' });
    before = Number(targetVariant.stock || 0);
    targetVariant.stock = stock;
    product.stock = product.variants
      .filter((v) => v.isActive !== false)
      .reduce((sum, v) => sum + Number(v.stock || 0), 0);
  } else {
    product.stock = stock;
  }

  await product.save();
  await InventoryMovement.create({ product: product._id, variantSku: variantSku || undefined, change: after - before, before, after, reason, actor: req.user._id, kind: 'adjustment' });
  await AuditLog.create({ actor: req.user._id, actorRole: req.user.role, action: 'inventory.adjust', resourceType: 'Product', resourceId: String(product._id), summary: `${variantSku ? `${variantSku} ` : ''}stock changed from ${before} to ${after}`, ip: req.ip });
  if (after <= Number(process.env.LOW_STOCK_THRESHOLD || 5)) {
    await Notification.create({ audience: 'admin', title: 'Low stock alert', message: `${product.name}${variantSku ? ` (${variantSku})` : ''} now has ${after} units in stock.`, type: 'system' });
  }
  res.json(product);
});
module.exports = { getDashboardStats, getAllCustomers, toggleCustomerStatus, broadcastOffer, getInventory, updateStock };
