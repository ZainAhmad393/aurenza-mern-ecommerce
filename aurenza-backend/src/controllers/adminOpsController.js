const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const Coupon = require('../models/Coupon');
const Review = require('../models/Review');
const SupportTicket = require('../models/SupportTicket');
const Notification = require('../models/Notification');
const CustomizationRequest = require('../models/CustomizationRequest');
const InventoryMovement = require('../models/InventoryMovement');
const StoreSettings = require('../models/StoreSettings');
const StoreContent = require('../models/StoreContent');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const RestockAlert = require('../models/RestockAlert');
const { sendEmail, isSmtpConfigured } = require('../utils/sendEmail');
const {
  buildPaymentVerifiedEmail,
  buildRestockAlertEmail,
  wrapAtelierEmail,
} = require('../utils/emailTemplates');
const {
  getStoreConfig,
  saveStoreConfigPatch,
} = require('../utils/storeConfig');
const {
  createNotificationSafe,
  listAdminNotificationsSafe,
  markAdminNotificationReadSafe,
  markAllAdminNotificationsReadSafe,
  listEmailLogsSafe,
  recordAuditSafe,
  listAuditSafe,
  listNewsletterSubscribersSafe,
  unsubscribeNewsletterSafe,
} = require('../utils/offlineOpsStore');
const {
  isDbReady,
  validateOfflineCoupon,
  offlineRestockAlerts,
  offlineOrders,
  findOfflineOrderByIdOrNumber,
} = require('../utils/offlineCatalog');

const audit = (req, action, type, id, summary, metadata) =>
  recordAuditSafe({
    actor: req.user?._id,
    actorRole: req.user?.role || 'admin',
    action,
    resourceType: type,
    resourceId: id ? String(id) : undefined,
    summary,
    ip: req.ip,
    metadata,
  });

const pageArgs = (q) => ({
  page: Math.max(1, parseInt(q.page, 10) || 1),
  limit: Math.min(100, Math.max(1, parseInt(q.limit, 10) || 20)),
});

exports.pendingPayments = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const items = Array.from(offlineOrders.values()).filter(
      (o) => o.paymentStatus === 'pending' && ['cod', 'bank_transfer'].includes(o.paymentMethod)
    );
    return res.json({ items, total: items.length, page: 1, limit: 20, pages: 1 });
  }
  const { page, limit } = pageArgs(req.query);
  const filter = { paymentStatus: 'pending', paymentMethod: { $in: ['cod', 'bank_transfer'] } };
  const [items, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

exports.verifyPayment = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const order = findOfflineOrderByIdOrNumber(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.paymentStatus === 'paid') return res.json({ message: 'Payment is already verified.', order });
    if (order.orderStatus === 'cancelled') return res.status(400).json({ message: 'Cancelled orders cannot be marked paid.' });
    if (order.paymentMethod === 'cod' && order.orderStatus !== 'delivered') {
      return res.status(400).json({ message: 'Cash on delivery can only be marked paid after delivery is confirmed.' });
    }
    if (order.paymentMethod === 'bank_transfer' && (!req.body.reference || String(req.body.reference).trim().length < 3)) {
      return res.status(400).json({ message: 'Enter the bank transfer reference after confirming receipt.' });
    }
    order.paymentStatus = 'paid';
    if (order.paymentMethod === 'bank_transfer') {
      order.paymentReference = String(req.body.reference).trim().slice(0, 120);
    }
    await audit(req, 'payment.verify', 'Order', order._id, `Verified ${order.paymentMethod} payment for ${order.orderNumber}`);
    if (order.guestInfo?.email) {
      Promise.resolve(
        sendEmail({
          to: order.guestInfo.email,
          subject: `Payment Confirmed — ${order.orderNumber}`,
          type: 'payment_verified',
          html: buildPaymentVerifiedEmail({ order, customerName: order.guestInfo.name }),
        })
      ).catch(() => {});
    }
    return res.json({ message: 'Payment verified.', order });
  }

  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (order.paymentStatus === 'paid') return res.json({ message: 'Payment is already verified.', order });
  if (order.paymentStatus !== 'pending') return res.status(400).json({ message: 'Only pending payments can be verified.' });
  if (order.orderStatus === 'cancelled') {
    return res.status(400).json({ message: 'Cancelled orders cannot be marked paid through this workflow.' });
  }
  if (order.paymentMethod === 'cod' && order.orderStatus !== 'delivered') {
    return res.status(400).json({ message: 'Cash on delivery can only be marked paid after delivery is confirmed.' });
  }
  if (order.paymentMethod === 'bank_transfer' && (!req.body.reference || String(req.body.reference).trim().length < 3)) {
    return res.status(400).json({ message: 'Enter the bank transfer reference after confirming receipt.' });
  }
  if (!['cod', 'bank_transfer'].includes(order.paymentMethod)) {
    return res.status(400).json({ message: 'This payment method requires a verified provider webhook and cannot be manually marked paid.' });
  }
  order.paymentStatus = 'paid';
  if (order.paymentMethod === 'bank_transfer') {
    order.paymentReference = String(req.body.reference).trim().slice(0, 120);
  }
  await order.save();
  await audit(req, 'payment.verify', 'Order', order._id, `Verified ${order.paymentMethod} payment for ${order.orderNumber}`);
  if (order.user?._id) {
    await Notification.create({
      user: order.user._id,
      audience: 'customer',
      title: 'Payment confirmed',
      message: `Payment for order ${order.orderNumber} has been confirmed.`,
      type: 'order',
      link: '/orders',
    }).catch(() => {});
  }
  const recipient = order.user?.email || order.guestInfo?.email;
  if (recipient) {
    Promise.resolve(
      sendEmail({
        to: recipient,
        subject: `Payment Confirmed — ${order.orderNumber}`,
        type: 'payment_verified',
        html: buildPaymentVerifiedEmail({
          order,
          customerName: order.user?.name || order.guestInfo?.name,
        }),
      })
    ).catch(() => {});
  }
  res.json({ message: 'Payment verified.', order });
});

exports.listCoupons = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json({ items: [], total: 0, page: 1, limit: 20, pages: 1 });
  const { page, limit } = pageArgs(req.query);
  const filter = {};
  if (req.query.active === 'true') filter.isActive = true;
  if (req.query.active === 'false') filter.isActive = false;
  const [items, total] = await Promise.all([
    Coupon.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Coupon.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

exports.createCoupon = asyncHandler(async (req, res) => {
  const b = req.body || {};
  if (
    !b.code ||
    !['percentage', 'fixed'].includes(b.type) ||
    !Number.isFinite(Number(b.value)) ||
    Number(b.value) <= 0 ||
    (b.type === 'percentage' && Number(b.value) > 100)
  ) {
    return res.status(400).json({ message: 'Provide a code, valid type, and positive discount value (percentage max 100).' });
  }
  const allowed = [
    'type',
    'value',
    'minOrderAmount',
    'maxDiscount',
    'startsAt',
    'expiresAt',
    'usageLimit',
    'perCustomerLimit',
    'eligibleProducts',
    'eligibleCategories',
    'isActive',
  ];
  const payload = {
    code: String(b.code).trim().toUpperCase(),
    type: b.type,
    value: Number(b.value),
    createdBy: req.user._id,
  };
  for (const key of allowed) if (b[key] !== undefined) payload[key] = b[key];
  payload.usedCount = 0;
  const c = await Coupon.create(payload);
  await audit(req, 'coupon.create', 'Coupon', c._id, `Created coupon ${c.code}`);
  res.status(201).json(c);
});

exports.updateCoupon = asyncHandler(async (req, res) => {
  const allowed = [
    'type',
    'value',
    'minOrderAmount',
    'maxDiscount',
    'startsAt',
    'expiresAt',
    'usageLimit',
    'perCustomerLimit',
    'eligibleProducts',
    'eligibleCategories',
    'isActive',
  ];
  const data = {};
  for (const k of allowed) if (req.body[k] !== undefined) data[k] = req.body[k];
  const current = await Coupon.findById(req.params.id);
  if (!current) return res.status(404).json({ message: 'Coupon not found.' });
  const nextType = data.type ?? current.type;
  const nextValue = data.value === undefined ? current.value : Number(data.value);
  if (
    !['percentage', 'fixed'].includes(nextType) ||
    !Number.isFinite(nextValue) ||
    nextValue <= 0 ||
    (nextType === 'percentage' && nextValue > 100)
  ) {
    return res.status(400).json({ message: 'Discount must be positive; percentage discounts cannot exceed 100%.' });
  }
  for (const key of ['minOrderAmount', 'maxDiscount']) {
    if (data[key] !== undefined && (!Number.isFinite(Number(data[key])) || Number(data[key]) < 0)) {
      return res.status(400).json({ message: `${key} must be a non-negative number.` });
    }
  }
  for (const key of ['usageLimit', 'perCustomerLimit']) {
    if (data[key] !== undefined && (!Number.isInteger(Number(data[key])) || Number(data[key]) < 1)) {
      return res.status(400).json({ message: `${key} must be a positive integer.` });
    }
  }
  const starts = data.startsAt === undefined ? current.startsAt : data.startsAt ? new Date(data.startsAt) : null;
  const expires = data.expiresAt === undefined ? current.expiresAt : data.expiresAt ? new Date(data.expiresAt) : null;
  if ((starts && Number.isNaN(starts.getTime())) || (expires && Number.isNaN(expires.getTime()))) {
    return res.status(400).json({ message: 'Coupon dates must be valid dates.' });
  }
  if (starts && expires && expires <= starts) {
    return res.status(400).json({ message: 'Coupon expiry must be later than its start date.' });
  }
  Object.assign(current, data);
  await current.save();
  await audit(req, 'coupon.update', 'Coupon', current._id, `Updated coupon ${current.code}`);
  res.json(current);
});

exports.deleteCoupon = asyncHandler(async (req, res) => {
  const c = await Coupon.findByIdAndDelete(req.params.id);
  if (!c) return res.status(404).json({ message: 'Coupon not found.' });
  await audit(req, 'coupon.delete', 'Coupon', c._id, `Deleted coupon ${c.code}`);
  res.json({ message: 'Coupon deleted.' });
});

exports.validateCoupon = asyncHandler(async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const requested = req.body?.items;
  if (!code || !Array.isArray(requested) || requested.length < 1 || requested.length > 50) {
    return res.status(400).json({ message: 'Coupon code and a valid cart item list are required.' });
  }
  if (!isDbReady()) {
    const out = validateOfflineCoupon(code, requested);
    if (out.error) return res.status(400).json({ message: out.error });
    return res.json(out);
  }
  const ids = [];
  for (const item of requested) {
    if (
      !mongoose.isValidObjectId(item?.productId) ||
      !Number.isInteger(Number(item?.quantity)) ||
      Number(item.quantity) < 1 ||
      Number(item.quantity) > 50
    ) {
      return res.status(400).json({ message: 'Cart contains an invalid product or quantity.' });
    }
    ids.push(String(item.productId));
  }
  const products = await Product.find({ _id: { $in: ids }, isActive: true }).select('price stock variants category').lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const priced = [];
  for (const item of requested) {
    const p = byId.get(String(item.productId));
    if (!p) return res.status(400).json({ message: 'A product in your cart is unavailable.' });
    const hasVariants = (p.variants || []).some((v) => v.isActive !== false);
    let price = p.price;
    if (hasVariants && !item.variantSku) {
      return res.status(400).json({ message: 'Choose a variant for each product that has variants.' });
    }
    if (item.variantSku) {
      const v = (p.variants || []).find((x) => x.sku === item.variantSku && x.isActive !== false);
      if (!v) return res.status(400).json({ message: 'A selected product variant is unavailable.' });
      if (Number(item.quantity) > Number(v.stock)) {
        return res.status(409).json({ message: 'Cart quantity exceeds available variant stock.' });
      }
      price = v.price ?? p.price;
    } else if (Number(item.quantity) > Number(p.stock)) {
      return res.status(409).json({ message: 'Cart quantity exceeds available stock.' });
    }
    priced.push({ product: p, quantity: Number(item.quantity), price: Number(price) });
  }
  const subtotal = priced.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const c = await Coupon.findOne({ code, isActive: true });
  const now = new Date();
  if (
    !c ||
    (c.startsAt && c.startsAt > now) ||
    (c.expiresAt && c.expiresAt < now) ||
    (c.usageLimit && c.usedCount >= c.usageLimit) ||
    subtotal < c.minOrderAmount
  ) {
    return res.status(400).json({ message: 'Coupon is invalid, expired, unavailable, or the minimum order is not met.' });
  }
  if (req.user && c.perCustomerLimit) {
    const uses = await Order.countDocuments({ user: req.user._id, couponCode: code });
    if (uses >= c.perCustomerLimit) {
      return res.status(400).json({ message: 'Coupon usage limit reached for this account.' });
    }
  }
  let eligibleSubtotal = subtotal;
  if (c.eligibleProducts?.length || c.eligibleCategories?.length) {
    eligibleSubtotal = priced
      .filter(
        (i) =>
          c.eligibleProducts.some((id) => String(id) === String(i.product._id)) ||
          c.eligibleCategories.some((id) => String(id) === String(i.product.category))
      )
      .reduce((sum, i) => sum + i.price * i.quantity, 0);
    if (eligibleSubtotal <= 0) {
      return res.status(400).json({ message: 'This coupon does not apply to the items in your cart.' });
    }
  }
  let discount = c.type === 'percentage' ? (eligibleSubtotal * Number(c.value)) / 100 : Number(c.value);
  if (c.maxDiscount !== undefined) discount = Math.min(discount, c.maxDiscount);
  discount = Math.min(eligibleSubtotal, Math.max(0, Math.round(discount * 100) / 100));
  res.json({
    code: c.code,
    subtotal,
    eligibleSubtotal,
    discount,
    subtotalAfterDiscount: Math.max(0, Math.round((subtotal - discount) * 100) / 100),
  });
});

exports.listReviews = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json({ items: [], total: 0, page: 1, limit: 20, pages: 1 });
  const { page, limit } = pageArgs(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name email')
      .populate('product', 'name slug')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Review.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

exports.moderateReview = asyncHandler(async (req, res) => {
  if (!['approved', 'rejected', 'hidden'].includes(req.body.status)) {
    return res.status(400).json({ message: 'Invalid review moderation status.' });
  }
  const r = await Review.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body.status, moderatedBy: req.user._id, moderatedAt: new Date() } },
    { new: true }
  );
  if (!r) return res.status(404).json({ message: 'Review not found.' });
  const stats = await Review.aggregate([
    { $match: { product: r.product, status: 'approved' } },
    { $group: { _id: '$product', rating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: r.product },
    { $set: { rating: stats[0]?.rating || 0, numReviews: stats[0]?.count || 0 } }
  );
  await audit(req, 'review.moderate', 'Review', r._id, `Review status changed to ${r.status}`);
  res.json(r);
});

exports.listTickets = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json({ items: [], total: 0, page: 1, limit: 20, pages: 1 });
  const { page, limit } = pageArgs(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    SupportTicket.find(filter)
      .populate('user', 'name email')
      .populate('assignedTo', 'name email')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    SupportTicket.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

exports.updateTicket = asyncHandler(async (req, res) => {
  const t = await SupportTicket.findById(req.params.id);
  if (!t) return res.status(404).json({ message: 'Ticket not found.' });
  if (req.body.status && ['open', 'in_progress', 'resolved', 'closed'].includes(req.body.status)) {
    t.status = req.body.status;
  }
  if (req.body.priority && ['low', 'normal', 'high'].includes(req.body.priority)) {
    t.priority = req.body.priority;
  }
  if (req.body.assignedTo !== undefined) {
    if (req.body.assignedTo && !mongoose.isValidObjectId(req.body.assignedTo)) {
      return res.status(400).json({ message: 'Invalid assignee.' });
    }
    t.assignedTo = req.body.assignedTo || null;
  }
  if (req.body.message) {
    t.messages.push({
      author: req.user._id,
      authorRole: req.user.role,
      body: String(req.body.message).trim().slice(0, 5000),
    });
    await Notification.create({
      user: t.user,
      audience: 'customer',
      title: 'Support ticket updated',
      message: `A reply was added to “${t.subject}”.`,
      type: 'support',
    }).catch(() => {});
  }
  await t.save();
  await audit(req, 'support.update', 'SupportTicket', t._id, 'Updated support ticket');
  res.json(t);
});

exports.listCustomizations = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json({ items: [], total: 0, page: 1, limit: 20, pages: 1 });
  const { page, limit } = pageArgs(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    CustomizationRequest.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    CustomizationRequest.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

exports.updateCustomization = asyncHandler(async (req, res) => {
  const allowed = ['status', 'adminNotes', 'quotedPrice'];
  const data = {};
  for (const k of allowed) if (req.body[k] !== undefined) data[k] = req.body[k];
  const x = await CustomizationRequest.findByIdAndUpdate(
    req.params.id,
    { $set: data },
    { new: true, runValidators: true }
  );
  if (!x) return res.status(404).json({ message: 'Request not found.' });
  await Notification.create({
    user: x.user,
    audience: 'customer',
    title: 'Personalized request updated',
    message: `Your request status is now ${x.status}.`,
    type: 'support',
  }).catch(() => {});
  await audit(req, 'customization.update', 'CustomizationRequest', x._id, 'Updated personalized request');
  res.json(x);
});

exports.getContent = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json([]);
  res.json(await StoreContent.find().sort({ sortOrder: 1, createdAt: 1 }));
});

exports.saveContent = asyncHandler(async (req, res) => {
  const b = req.body || {};
  if (!b.key || !/^[a-zA-Z0-9_-]{2,80}$/.test(b.key)) {
    return res.status(400).json({ message: 'Content key must be 2–80 letters, numbers, underscores, or hyphens.' });
  }
  if (!isDbReady()) {
    if (b.key === 'homepage-announcement') {
      await saveStoreConfigPatch(
        {
          announcementTitle: b.title,
          announcementText: b.body,
          announcementActive: Boolean(b.isPublished),
        },
        req.user?._id
      );
    }
    return res.json({
      _id: b.key,
      key: b.key,
      title: String(b.title || ''),
      body: String(b.body || ''),
      isPublished: Boolean(b.isPublished),
    });
  }
  const data = {
    title: String(b.title || '').slice(0, 200),
    body: String(b.body || '').slice(0, 10000),
    image: typeof b.image === 'string' && b.image.startsWith('https://') ? b.image : '',
    links: Array.isArray(b.links)
      ? b.links.slice(0, 30).map((x) => ({
          label: String(x.label || '').slice(0, 100),
          url: String(x.url || '').slice(0, 500),
        }))
      : [],
    isPublished: Boolean(b.isPublished),
    sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : 0,
    seoTitle: String(b.seoTitle || '').slice(0, 160),
    seoDescription: String(b.seoDescription || '').slice(0, 300),
    updatedBy: req.user._id,
  };
  const c = await StoreContent.findOneAndUpdate(
    { key: b.key },
    { $set: data, $setOnInsert: { key: b.key } },
    { new: true, upsert: true, runValidators: true }
  );
  if (b.key === 'homepage-announcement') {
    await saveStoreConfigPatch(
      {
        announcementTitle: data.title,
        announcementText: data.body,
        announcementActive: data.isPublished,
      },
      req.user._id
    );
  }
  await audit(req, 'content.save', 'StoreContent', c._id, `Saved content ${c.key}`);
  res.json(c);
});

exports.publicContent = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const cfg = await getStoreConfig({ includePrivate: false });
    if (cfg.announcementActive && cfg.announcementText) {
      return res.json([
        {
          _id: 'homepage-announcement',
          key: 'homepage-announcement',
          title: cfg.announcementTitle || '',
          body: cfg.announcementText,
          isPublished: true,
        },
      ]);
    }
    return res.json([]);
  }
  res.json(await StoreContent.find({ isPublished: true }).select('-updatedBy').sort({ sortOrder: 1 }));
});

exports.publicStoreConfig = asyncHandler(async (req, res) => {
  const config = await getStoreConfig({ includePrivate: false });
  res.json(config);
});

exports.getStoreConfigAdmin = asyncHandler(async (req, res) => {
  const config = await getStoreConfig({ includePrivate: true });
  res.json({
    ...config,
    smtpConfigured: isSmtpConfigured(),
  });
});

exports.saveStoreConfigAdmin = asyncHandler(async (req, res) => {
  const updated = await saveStoreConfigPatch(req.body || {}, req.user?._id);
  await audit(req, 'settings.store_config', 'StoreSettings', undefined, 'Updated storefront & operations settings');
  res.json({
    ...updated,
    smtpConfigured: isSmtpConfigured(),
  });
});

exports.getSettings = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const cfg = await getStoreConfig({ includePrivate: true });
    return res.json(Object.entries(cfg).map(([key, value]) => ({ key, value })));
  }
  res.json(await StoreSettings.find().select('key value updatedAt'));
});

exports.saveSetting = asyncHandler(async (req, res) => {
  const { key, value } = req.body || {};
  if (!key || !/^[a-zA-Z0-9_.-]{2,100}$/.test(key)) {
    return res.status(400).json({ message: 'Invalid setting key.' });
  }
  await saveStoreConfigPatch({ [key]: value }, req.user?._id);
  if (!isDbReady()) {
    await audit(req, 'settings.update', 'StoreSettings', key, `Updated setting ${key}`);
    return res.json({ key, value, updatedAt: new Date().toISOString() });
  }
  const setting = await StoreSettings.findOneAndUpdate(
    { key },
    { $set: { value, updatedBy: req.user._id } },
    { new: true, upsert: true, runValidators: true }
  );
  await audit(req, 'settings.update', 'StoreSettings', setting._id, `Updated setting ${key}`);
  res.json({ key: setting.key, value: setting.value, updatedAt: setting.updatedAt });
});

exports.inventoryHistory = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json({ items: [], total: 0, page: 1, limit: 20, pages: 1 });
  const { page, limit } = pageArgs(req.query);
  const filter = {};
  if (req.query.product && mongoose.isValidObjectId(req.query.product)) filter.product = req.query.product;
  const [items, total] = await Promise.all([
    InventoryMovement.find(filter)
      .populate('product', 'name sku')
      .populate('actor', 'name email')
      .populate('order', 'orderNumber')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    InventoryMovement.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

exports.analytics = asyncHandler(async (req, res) => {
  const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
  const to = req.query.to ? new Date(req.query.to) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    return res.status(400).json({ message: 'Invalid date range.' });
  }
  if (!isDbReady()) {
    const all = Array.from(offlineOrders.values());
    const paid = all.filter((o) => o.paymentStatus === 'paid' && !['cancelled', 'returned'].includes(o.orderStatus));
    const revenue = paid.reduce((s, o) => s + Number(o.totalPrice || 0), 0);
    return res.json({
      from,
      to,
      orders: all.length,
      paidOrders: paid.length,
      revenue,
      averageOrderValue: paid.length ? revenue / paid.length : 0,
      topProducts: [],
      byDay: [],
    });
  }
  const match = { createdAt: { $gte: from, $lte: to } };
  const paidMatch = { ...match, paymentStatus: 'paid', orderStatus: { $nin: ['cancelled', 'returned'] } };
  const [orders, revenue, topProducts, byDay] = await Promise.all([
    Order.countDocuments(match),
    Order.aggregate([{ $match: paidMatch }, { $group: { _id: null, total: { $sum: '$totalPrice' }, count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: paidMatch },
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
      { $limit: 20 },
    ]),
    Order.aggregate([
      { $match: paidMatch },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalPrice' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  res.json({
    from,
    to,
    orders,
    paidOrders: revenue[0]?.count || 0,
    revenue: revenue[0]?.total || 0,
    averageOrderValue: revenue[0]?.count ? revenue[0].total / revenue[0].count : 0,
    topProducts,
    byDay,
  });
});

exports.exportOrders = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const orders = Array.from(offlineOrders.values());
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = [
      ['orderNumber', 'customerName', 'customerEmail', 'createdAt', 'orderStatus', 'paymentStatus', 'paymentMethod', 'totalPrice'].join(','),
      ...orders.map((o) =>
        [o.orderNumber, o.guestInfo?.name, o.guestInfo?.email, o.createdAt, o.orderStatus, o.paymentStatus, o.paymentMethod, o.totalPrice]
          .map(q)
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aurenza-orders.csv"');
    return res.send(rows.join('\r\n'));
  }
  const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 365 * 86400000);
  const to = req.query.to ? new Date(req.query.to) : new Date();
  const orders = await Order.find({ createdAt: { $gte: from, $lte: to } })
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .limit(20000)
    .lean();
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [
    ['orderNumber', 'customerName', 'customerEmail', 'createdAt', 'orderStatus', 'paymentStatus', 'paymentMethod', 'totalPrice'].join(','),
    ...orders.map((o) =>
      [o.orderNumber, o.user?.name || o.guestInfo?.name, o.user?.email || o.guestInfo?.email, o.createdAt?.toISOString(), o.orderStatus, o.paymentStatus, o.paymentMethod, o.totalPrice]
        .map(q)
        .join(',')
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="aurenza-orders.csv"');
  res.send(rows.join('\r\n'));
});

exports.listStaff = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json([]);
  res.json(await User.find({ role: 'staff' }).select('name email role permissions isActive createdAt').sort({ createdAt: -1 }));
});

exports.createStaff = asyncHandler(async (req, res) => {
  const { name, email, password, permissions = [] } = req.body || {};
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    typeof password !== 'string' ||
    password.length < 12
  ) {
    return res.status(400).json({ message: 'Name, valid email, and a password of at least 12 characters are required.' });
  }
  const allowed = [
    'products.read',
    'products.write',
    'orders.read',
    'orders.write',
    'inventory.read',
    'inventory.write',
    'customers.read',
    'customers.write',
    'reviews.moderate',
    'support.manage',
    'content.manage',
    'reports.read',
  ];
  if (!Array.isArray(permissions) || permissions.some((p) => !allowed.includes(p))) {
    return res.status(400).json({ message: 'One or more permissions are invalid.' });
  }
  const user = await User.create({
    name: name.trim().slice(0, 120),
    email: email.trim().toLowerCase(),
    password,
    role: 'staff',
    permissions,
    isActive: true,
  });
  await audit(req, 'staff.create', 'User', user._id, `Created staff account ${user.email}`, { permissions });
  res.status(201).json({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: user.permissions,
  });
});

exports.updateStaff = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: 'staff' });
  if (!user) return res.status(404).json({ message: 'Staff account not found.' });
  const allowed = [
    'products.read',
    'products.write',
    'orders.read',
    'orders.write',
    'inventory.read',
    'inventory.write',
    'customers.read',
    'customers.write',
    'reviews.moderate',
    'support.manage',
    'content.manage',
    'reports.read',
  ];
  if (req.body.permissions !== undefined) {
    if (!Array.isArray(req.body.permissions) || req.body.permissions.some((p) => !allowed.includes(p))) {
      return res.status(400).json({ message: 'Invalid permissions.' });
    }
    user.permissions = req.body.permissions;
  }
  if (req.body.isActive !== undefined) user.isActive = Boolean(req.body.isActive);
  await user.save();
  await audit(req, 'staff.update', 'User', user._id, 'Updated staff permissions/status');
  res.json({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: user.permissions,
    isActive: user.isActive,
  });
});

exports.auditLogs = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  const actionPrefix = req.query.action ? String(req.query.action).slice(0, 100) : '';
  res.json(await listAuditSafe({ actionPrefix, page, limit }));
});

exports.adminNotifications = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  res.json(await listAdminNotificationsSafe({ page, limit }));
});

exports.markAdminNotificationRead = asyncHandler(async (req, res) => {
  const updated = await markAdminNotificationReadSafe(req.params.id);
  if (!updated) return res.status(404).json({ message: 'Notification not found.' });
  res.json(updated);
});

exports.markAllAdminNotificationsRead = asyncHandler(async (req, res) => {
  res.json(await markAllAdminNotificationsReadSafe());
});

exports.listEmailOutbox = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  const data = await listEmailLogsSafe({ page, limit });
  res.json({ ...data, smtpConfigured: isSmtpConfigured() });
});

exports.sendTestEmail = asyncHandler(async (req, res) => {
  const cfg = await getStoreConfig({ includePrivate: true });
  const to = String(req.body?.to || cfg.adminAlertEmail || req.user?.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(to)) {
    return res.status(400).json({ message: 'Enter a valid email recipient.' });
  }
  const result = await sendEmail({
    to,
    subject: 'AURENZA Atelier — Email Dispatch Test',
    type: 'test',
    html: wrapAtelierEmail({
      eyebrow: 'ATELIER EMAIL DIAGNOSTIC',
      title: 'Email Dispatch Active',
      bodyHtml: `<p>Your AURENZA notification engine is active and formatted cleanly in PKR for studio alerts and client broadcasts.</p>`,
    }),
  });
  await createNotificationSafe({
    audience: 'admin',
    title: 'Test Email Processed',
    message: `Diagnostic email to ${to} (${result.status}).`,
    type: 'system',
    link: '/admin/operations?tab=emails',
  });
  res.json({
    success: true,
    status: result.status,
    message:
      result.status === 'sent'
        ? `Test email delivered to ${to}.`
        : `SMTP env not configured — preview email recorded cleanly in Email Outbox for ${to}.`,
  });
});

exports.getSecurityStatus = asyncHandler(async (req, res) => {
  const [recentEvents, failedEvents] = await Promise.all([
    listAuditSafe({ page: 1, limit: 35 }),
    listAuditSafe({ actionPrefix: 'security.', page: 1, limit: 25 }),
  ]);

  res.json({
    controls: [
      { id: 'jwt', label: 'Session Signing Secret', active: true, detail: process.env.JWT_SECRET ? 'Configured / Process-isolated cryptographic key' : 'Ephemeral secret' },
      { id: 'cors', label: 'Strict CORS Allowlist', active: true, detail: 'Blocks untrusted cross-site origins with cookie credentials' },
      { id: 'csrf', label: 'Origin & Referer CSRF Guard', active: true, detail: 'Validates Origin on cookie-authenticated mutations' },
      { id: 'sanitizer', label: 'NoSQL & Prototype Sanitizer', active: true, detail: 'Strips $-operators, __proto__, constructor & null bytes' },
      { id: 'bruteforce', label: 'Login Brute-Force Lockout', active: true, detail: 'Locks after 6 failed attempts per email/IP for 15 minutes' },
      { id: 'pkr', label: 'Strict PKR Settlement Lock', active: true, detail: 'Server validates prices, shipping thresholds & coupons in PKR' },
    ],
    smtpConfigured: isSmtpConfigured(),
    securityEvents: failedEvents.items || [],
    recentAudit: recentEvents.items || [],
  });
});

exports.listNewsletter = asyncHandler(async (req, res) => {
  const { page, limit } = pageArgs(req.query);
  res.json(await listNewsletterSubscribersSafe({ page, limit }));
});

exports.removeNewsletter = asyncHandler(async (req, res) => {
  const removed = await unsubscribeNewsletterSafe(req.params.id);
  if (!removed) return res.status(404).json({ message: 'Subscriber not found.' });
  await audit(req, 'newsletter.remove', 'NewsletterSubscriber', req.params.id, `Unsubscribed ${removed.email}`);
  res.json({ success: true });
});

exports.listRestockAlerts = asyncHandler(async (req, res) => {
  if (!isDbReady()) return res.json({ items: offlineRestockAlerts, total: offlineRestockAlerts.length, page: 1, limit: 50, pages: 1 });
  const { page, limit } = pageArgs(req.query);
  const filter = {};
  if (req.query.status && ['waiting', 'notified'].includes(req.query.status)) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    RestockAlert.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    RestockAlert.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

exports.updateRestockAlert = asyncHandler(async (req, res) => {
  const status = req.body?.status;
  if (!['waiting', 'notified'].includes(status)) {
    return res.status(400).json({ message: 'Invalid restock alert status.' });
  }
  if (!isDbReady()) {
    const found = offlineRestockAlerts.find((a) => a._id === req.params.id);
    if (!found) return res.status(404).json({ message: 'Restock alert not found.' });
    found.status = status;
    if (status === 'notified' && found.channel === 'email' && /^\S+@\S+\.\S+$/.test(found.contact)) {
      Promise.resolve(
        sendEmail({
          to: found.contact,
          subject: `${found.productName || 'Piece'} is back in stock — AURENZA`,
          type: 'restock_alert',
          html: buildRestockAlertEmail({ productName: found.productName, variantSku: found.variantSku }),
        })
      ).catch(() => {});
    }
    return res.json(found);
  }
  const updated = await RestockAlert.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true });
  if (!updated) return res.status(404).json({ message: 'Restock alert not found.' });
  if (status === 'notified' && updated.channel === 'email' && /^\S+@\S+\.\S+$/.test(updated.contact)) {
    Promise.resolve(
      sendEmail({
        to: updated.contact,
        subject: `${updated.productName || 'Piece'} is back in stock — AURENZA`,
        type: 'restock_alert',
        html: buildRestockAlertEmail({ productName: updated.productName, variantSku: updated.variantSku }),
      })
    ).catch(() => {});
  }
  await audit(req, 'restock.update', 'RestockAlert', updated._id, `Marked restock alert ${status}`);
  res.json(updated);
});
