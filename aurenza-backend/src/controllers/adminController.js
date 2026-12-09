const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const NewsletterSubscriber = require('../models/NewsletterSubscriber');
const { sendBulkEmail } = require('../utils/sendEmail');
const { buildOfferBroadcastEmail } = require('../utils/emailTemplates');
const InventoryMovement = require('../models/InventoryMovement');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { isSafeUrl } = require('../utils/securityHelpers');
const {
  createNotificationSafe,
  recordAuditSafe,
  listNewsletterSubscribersSafe,
} = require('../utils/offlineOpsStore');
const {
  isDbReady,
  PRODUCTS,
  getOfflineDashboardStats,
} = require('../utils/offlineCatalog');

const getDashboardStats = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const stats = getOfflineDashboardStats();
    const nl = await listNewsletterSubscribersSafe({ limit: 1 });
    return res.json({ ...stats, totalSubscribers: nl.total || 0 });
  }
  const [
    totalOrders,
    totalCustomers,
    totalProducts,
    revenueRows,
    pendingOrders,
    processingOrders,
    lowStockProducts,
    outOfStockProducts,
    recentOrders,
    bestSellers,
    statusRows,
    totalSubscribers,
  ] = await Promise.all([
    Order.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments({ isActive: true }),
    Order.aggregate([
      { $match: { paymentStatus: 'paid', orderStatus: { $nin: ['cancelled', 'returned'] } } },
      { $group: { _id: null, total: { $sum: '$totalPrice' } } },
    ]),
    Order.countDocuments({ orderStatus: 'pending' }),
    Order.countDocuments({ orderStatus: 'processing' }),
    Product.find({
      stock: { $gt: 0, $lte: Number(process.env.LOW_STOCK_THRESHOLD || 5) },
      isActive: true,
    })
      .select('name stock sku')
      .limit(50),
    Product.countDocuments({ stock: { $lte: 0 }, isActive: true }),
    Order.find()
      .select('orderNumber totalPrice orderStatus paymentStatus createdAt')
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(8),
    Order.aggregate([
      { $match: { paymentStatus: 'paid', orderStatus: { $nin: ['cancelled', 'returned'] } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          units: { $sum: '$items.quantity' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        },
      },
      { $sort: { units: -1 } },
      { $limit: 5 },
    ]),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    NewsletterSubscriber.countDocuments({ isSubscribed: true }),
  ]);
  const statusBreakdown = Object.fromEntries((statusRows || []).map((r) => [r._id, r.count]));
  res.json({
    totalOrders,
    totalCustomers,
    totalProducts,
    totalSubscribers,
    totalRevenue: revenueRows[0]?.total || 0,
    pendingOrders,
    processingOrders,
    lowStockProducts,
    outOfStockProducts,
    recentOrders,
    bestSellers,
    statusBreakdown,
  });
});

const getAllCustomers = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    return res.json({ items: [], total: 0, page: 1, limit: 50, pages: 1 });
  }
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const filter = { role: 'customer' };
  if (req.query.q) {
    const q = String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: q.slice(0, 60), $options: 'i' } }, { email: { $regex: q, $options: 'i' } }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).select('-password').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

const toggleCustomerStatus = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: 'customer' });
  if (!user) return res.status(404).json({ success: false, message: 'Customer not found.' });
  user.isActive = !user.isActive;
  await user.save();
  await AuditLog.create({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'customer.status',
    resourceType: 'User',
    resourceId: String(user._id),
    summary: `Customer account ${user.isActive ? 'activated' : 'deactivated'}`,
    ip: req.ip,
  });
  res.json({ _id: user._id, name: user.name, email: user.email, isActive: user.isActive });
});

const broadcastOffer = asyncHandler(async (req, res) => {
  const {
    subject,
    headline,
    message,
    couponCode = '',
    ctaUrl = '/collections',
    ctaLabel = 'Shop Curated Pieces',
    offerBadge = 'PRIVATE ATELIER OFFER',
    audience = 'all',
  } = req.body || {};

  if (!subject || !message || String(subject).length > 160 || String(message).length > 10000) {
    return res.status(400).json({
      success: false,
      message: 'A subject (max 160 characters) and message (max 10,000 characters) are required.',
    });
  }

  const safeCtaUrl = isSafeUrl(ctaUrl, { allowRelative: true, blockPrivateHosts: false })
    ? String(ctaUrl).trim().slice(0, 200)
    : '/collections';

  const recipientEmails = [];
  let notifiedUsersCount = 0;

  if (isDbReady()) {
    if (audience === 'all' || audience === 'customers') {
      const accountSubscribers = await User.find({
        role: 'customer',
        subscribedToOffers: true,
        isActive: true,
      }).select('_id email');

      for (const u of accountSubscribers) {
        if (u.email) recipientEmails.push(u.email);
      }

      if (accountSubscribers.length > 0) {
        const promoTitle = String(headline || subject).slice(0, 140);
        const promoMsg = `${String(message).slice(0, 400)}${couponCode ? ` Use code ${String(couponCode).trim().toUpperCase()}.` : ''}`;
        await Notification.insertMany(
          accountSubscribers.map((u) => ({
            user: u._id,
            audience: 'customer',
            title: promoTitle,
            message: promoMsg,
            type: 'promotion',
            link: safeCtaUrl.startsWith('/') ? safeCtaUrl : '/collections',
          }))
        ).catch(() => {});
        notifiedUsersCount = accountSubscribers.length;
      }
    }

    if (audience === 'all' || audience === 'newsletter') {
      const nlList = await NewsletterSubscriber.find({ isSubscribed: true }).select('email');
      for (const n of nlList) {
        if (n.email) recipientEmails.push(n.email);
      }
    }
  } else {
    const nl = await listNewsletterSubscribersSafe({ limit: 500 });
    for (const s of nl.items || []) {
      if (s.email) recipientEmails.push(s.email);
    }
  }

  const html = buildOfferBroadcastEmail({
    subject: String(subject).trim(),
    headline: headline ? String(headline).trim() : String(subject).trim(),
    message: String(message).trim(),
    couponCode: String(couponCode || '').trim().toUpperCase(),
    ctaUrl: safeCtaUrl,
    ctaLabel: String(ctaLabel || 'Shop Curated Pieces').trim().slice(0, 60),
    offerBadge: String(offerBadge || 'PRIVATE ATELIER OFFER').trim().slice(0, 60),
  });

  const uniqueCount = new Set(recipientEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean)).size;
  const emailResult = await sendBulkEmail(recipientEmails, String(subject).trim(), html, 'offer_broadcast');

  await recordAuditSafe({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'offer.broadcast',
    resourceType: 'Promotion',
    summary: `Broadcast "${String(subject).trim()}" (${uniqueCount} email subscribers, ${notifiedUsersCount} in-app notifications)`,
    ip: req.ip,
  });

  await createNotificationSafe({
    audience: 'admin',
    title: 'Offer Broadcast Dispatched',
    message: `"${String(subject).trim()}" processed for ${uniqueCount} email recipient(s).`,
    type: 'promotion',
    link: '/admin/operations?tab=emails',
  });

  res.json({
    success: true,
    recipientCount: uniqueCount,
    notifiedUsersCount,
    deliveryStatus: emailResult.status,
    message: `Offer broadcast processed for ${uniqueCount} email subscriber(s)${notifiedUsersCount ? ` and ${notifiedUsersCount} customer inbox(es)` : ''}.`,
  });
});

const getInventory = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json(PRODUCTS);
  const products = await Product.find()
    .select('name sku stock price category isActive variants')
    .populate('category', 'name')
    .sort({ stock: 1 })
    .limit(1000);
  res.json(products);
});

const updateStock = asyncHandler(async (req, res) => {
  const stock = Number(req.body?.stock);
  const variantSku = typeof req.body?.variantSku === 'string' ? req.body.variantSku.trim() : '';
  const reason =
    typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim().slice(0, 300)
      : 'Admin stock adjustment';
  if (!Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ success: false, message: 'Stock must be a non-negative integer.' });
  }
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
  await InventoryMovement.create({
    product: product._id,
    variantSku: variantSku || undefined,
    change: after - before,
    before,
    after,
    reason,
    actor: req.user._id,
    kind: 'adjustment',
  });
  await AuditLog.create({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'inventory.adjust',
    resourceType: 'Product',
    resourceId: String(product._id),
    summary: `${variantSku ? `${variantSku} ` : ''}stock changed from ${before} to ${after}`,
    ip: req.ip,
  });
  if (after <= Number(process.env.LOW_STOCK_THRESHOLD || 5)) {
    await createNotificationSafe({
      audience: 'admin',
      title: 'Low stock alert',
      message: `${product.name}${variantSku ? ` (${variantSku})` : ''} now has ${after} units in stock.`,
      type: 'system',
      link: '/admin/inventory',
    });
  }
  res.json(product);
});

module.exports = {
  getDashboardStats,
  getAllCustomers,
  toggleCustomerStatus,
  broadcastOffer,
  getInventory,
  updateStock,
};
