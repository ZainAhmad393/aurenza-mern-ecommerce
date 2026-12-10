const asyncHandler = require('express-async-handler');
const { v4: uuidv4 } = require('uuid');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { sendEmail } = require('../utils/sendEmail');
const {
  buildOrderConfirmationEmail,
  buildOrderStatusEmail,
  buildRefundConfirmationEmail,
  buildAdminAlertEmail,
} = require('../utils/emailTemplates');
const Coupon = require('../models/Coupon');
const InventoryMovement = require('../models/InventoryMovement');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const { getStoreConfig } = require('../utils/storeConfig');
const { createNotificationSafe, recordAuditSafe } = require('../utils/offlineOpsStore');
const {
  isDbReady,
  createOfflineGuestOrder,
  findOfflineTrackOrder,
  queryOfflineOrders,
  findOfflineOrderByIdOrNumber,
} = require('../utils/offlineCatalog');
const {
  createOrderConfirmToken,
  verifyOrderConfirmToken,
  timingSafeMatch,
  parseWhatsappConfirmMessage,
  normalizeConfirmationChannel,
} = require('../utils/orderConfirmTokens');

async function calculateCoupon(code, subtotal, userId, items = []) {
  if (!code) return { code: undefined, discount: 0, coupon: null };
  const normalized = String(code).trim().toUpperCase();
  const now = new Date();
  const coupon = await Coupon.findOne({ code: normalized, isActive: true });
  if (
    !coupon ||
    (coupon.startsAt && coupon.startsAt > now) ||
    (coupon.expiresAt && coupon.expiresAt < now) ||
    (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) ||
    subtotal < coupon.minOrderAmount
  ) {
    throw Object.assign(new Error('Coupon is invalid, expired, or the minimum order is not met.'), { status: 400 });
  }
  if (userId && coupon.perCustomerLimit) {
    const used = await Order.countDocuments({ user: userId, couponCode: normalized });
    if (used >= coupon.perCustomerLimit) {
      throw Object.assign(new Error('Coupon usage limit reached for this account.'), { status: 400 });
    }
  }
  let eligibleSubtotal = subtotal;
  if (coupon.eligibleProducts?.length || coupon.eligibleCategories?.length) {
    const products = await Product.find({ _id: { $in: items.map((i) => i.product) } })
      .select('_id category')
      .lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const eligible = items.filter((i) => {
      const p = byId.get(String(i.product));
      return (
        p &&
        (coupon.eligibleProducts.some((id) => String(id) === String(i.product)) ||
          coupon.eligibleCategories.some((id) => String(id) === String(p.category)))
      );
    });
    eligibleSubtotal = eligible.reduce((sum, i) => sum + i.price * i.quantity, 0);
    if (eligibleSubtotal <= 0) {
      throw Object.assign(new Error('This coupon does not apply to the items in your cart.'), { status: 400 });
    }
  }
  let discount = coupon.type === 'percentage' ? (eligibleSubtotal * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount !== undefined) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(eligibleSubtotal, Math.max(0, Math.round(discount * 100) / 100));
  return { code: normalized, discount, coupon };
}

const generateOrderNumber = () => `AUR-${Date.now().toString().slice(-6)}-${uuidv4().slice(0, 4).toUpperCase()}`;
const allowedPayments = ['bank_transfer', 'cod'];

function dispatchOrderPlacedSideEffects({ order, customerEmail, customerName, storeConfig }) {
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const contactForToken = customerEmail || order.shippingAddress?.phone || order.guestInfo?.phone || '';
  const confirmToken = createOrderConfirmToken({
    orderNumber: order.orderNumber,
    contact: contactForToken,
  });
  const confirmUrl = `${clientBase}/track-order?order=${encodeURIComponent(order.orderNumber)}${
    contactForToken ? `&contact=${encodeURIComponent(contactForToken)}` : ''
  }&confirmToken=${encodeURIComponent(confirmToken)}`;

  if (storeConfig?.emailOrderAlertsEnabled !== false && customerEmail) {
    Promise.resolve(
      sendEmail({
        to: customerEmail,
        subject: `Please Confirm Order — ${order.orderNumber} (PKR)`,
        type: 'order_confirmation',
        html: buildOrderConfirmationEmail({ order, customerName, storeConfig, confirmUrl }),
      })
    ).catch(() => {});
  }

  Promise.resolve(
    createNotificationSafe({
      audience: 'admin',
      title: `New PKR Order ${order.orderNumber} (Pending Confirmation)`,
      message: `${customerName || 'Guest'} placed an order for Rs. ${Number(order.totalPrice || 0).toLocaleString('en-PK')} (${order.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'COD'}) — awaiting email/WhatsApp/admin confirmation.`,
      type: 'order',
      link: '/admin/orders',
    })
  ).catch(() => {});

  if (storeConfig?.emailOrderAlertsEnabled !== false && storeConfig?.adminAlertEmail) {
    Promise.resolve(
      sendEmail({
        to: storeConfig.adminAlertEmail,
        subject: `New AURENZA Order Alert — ${order.orderNumber}`,
        type: 'admin_alert',
        html: buildAdminAlertEmail({
          title: `New Order Received (${order.orderNumber})`,
          message: `A customer placed a ${order.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Cash on Delivery'} order in PKR (currently awaiting confirmation).`,
          orderNumber: order.orderNumber,
          customerName,
          totalPrice: order.totalPrice,
        }),
      })
    ).catch(() => {});
  }
}

const createOrder = asyncHandler(async (req, res) => {
  const { shippingAddress, paymentMethod, couponCode, giftPackaging, giftNote, hideGiftPrice } = req.body || {};
  const idempotencyKey = String(req.get('Idempotency-Key') || req.body?.requestId || '').slice(0, 120);
  if (idempotencyKey) {
    const existing = await Order.findOne({ user: req.user._id, idempotencyKey });
    if (existing) return res.status(200).json(existing);
  }
  if (
    !shippingAddress ||
    !shippingAddress.fullName ||
    !shippingAddress.phone ||
    !shippingAddress.street ||
    !shippingAddress.city
  ) {
    return res.status(400).json({ success: false, message: 'Complete shipping name, phone, street, and city are required.' });
  }
  if (!allowedPayments.includes(paymentMethod)) {
    return res.status(400).json({ success: false, message: 'Choose a supported payment method.' });
  }
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || cart.items.length === 0) {
    return res.status(400).json({ success: false, message: 'Your cart is empty.' });
  }

  const storeConfig = await getStoreConfig({ includePrivate: true });
  const reserved = [];
  let order;
  let couponUsed = null;
  try {
    const items = [];
    for (const cartItem of cart.items) {
      if (!Number.isInteger(cartItem.quantity) || cartItem.quantity < 1 || cartItem.quantity > 50) {
        throw Object.assign(new Error('Cart contains an invalid quantity.'), { status: 400 });
      }
      let product;
      let itemPrice;
      if (!cartItem.variantSku && (await Product.exists({ _id: cartItem.product, variants: { $elemMatch: { isActive: true } } }))) {
        throw Object.assign(new Error('Choose a variant for each product that has variants before checkout.'), { status: 400 });
      }
      if (cartItem.variantSku) {
        product = await Product.findOneAndUpdate(
          {
            _id: cartItem.product,
            isActive: true,
            stock: { $gte: cartItem.quantity },
            variants: { $elemMatch: { sku: cartItem.variantSku, isActive: true, stock: { $gte: cartItem.quantity } } },
          },
          { $inc: { 'variants.$.stock': -cartItem.quantity, stock: -cartItem.quantity } },
          { new: true }
        );
        const variant = product?.variants.find((v) => v.sku === cartItem.variantSku);
        itemPrice = variant?.price ?? product?.price;
      } else {
        product = await Product.findOneAndUpdate(
          { _id: cartItem.product, isActive: true, stock: { $gte: cartItem.quantity } },
          { $inc: { stock: -cartItem.quantity } },
          { new: true }
        );
        itemPrice = product?.price;
      }
      if (!product) {
        throw Object.assign(new Error('A product or variant is unavailable or no longer has enough stock. Please review your cart.'), { status: 409 });
      }
      reserved.push({ productId: product._id, variantSku: cartItem.variantSku, quantity: cartItem.quantity });
      items.push({
        product: product._id,
        variantSku: cartItem.variantSku,
        name: product.name,
        image: product.images?.[0],
        quantity: cartItem.quantity,
        price: itemPrice,
      });
    }

    const itemsPrice = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const coupon = await calculateCoupon(couponCode, itemsPrice, req.user._id, items);
    const threshold = Number(storeConfig.freeShippingThreshold ?? 8000);
    const standardFee = Number(storeConfig.standardShippingFee ?? 250);
    const shippingPrice = itemsPrice - coupon.discount >= threshold ? 0 : standardFee;
    const packaging = giftPackaging === 'cedar_box' ? 'cedar_box' : 'cotton_pouch';
    const packagingFee = packaging === 'cedar_box' ? Number(storeConfig.cedarBoxFee ?? 450) : 0;

    order = await Order.create({
      user: req.user._id,
      idempotencyKey: idempotencyKey || undefined,
      orderNumber: generateOrderNumber(),
      items,
      shippingAddress,
      paymentMethod,
      paymentStatus: 'pending',
      giftPackaging: packaging,
      giftNote: typeof giftNote === 'string' ? giftNote.trim().slice(0, 300) : '',
      hideGiftPrice: Boolean(hideGiftPrice),
      couponCode: coupon.code,
      discountAmount: coupon.discount,
      itemsPrice,
      shippingPrice,
      totalPrice: Math.max(0, itemsPrice - coupon.discount + shippingPrice + packagingFee),
    });

    if (coupon.coupon) {
      const updated = await Coupon.updateOne(
        { _id: coupon.coupon._id, isActive: true, ...(coupon.coupon.usageLimit ? { usedCount: { $lt: coupon.coupon.usageLimit } } : {}) },
        { $inc: { usedCount: 1 } }
      );
      if (!updated.modifiedCount) {
        await Order.deleteOne({ _id: order._id });
        order = null;
        throw Object.assign(new Error('Coupon usage limit was reached. Please try again.'), { status: 409 });
      }
      couponUsed = coupon.coupon._id;
    }

    for (const item of reserved) {
      const product = await Product.findById(item.productId).select('stock variants');
      const variant = item.variantSku ? product?.variants.find((v) => v.sku === item.variantSku) : null;
      const after = variant ? variant.stock : product?.stock;
      await InventoryMovement.create({
        product: item.productId,
        variantSku: item.variantSku,
        change: -item.quantity,
        before: after + item.quantity,
        after,
        reason: 'Checkout stock reservation',
        order: order._id,
        actor: req.user._id,
        kind: 'sale',
      }).catch(() => {});
    }

    await AuditLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'order.create',
      resourceType: 'Order',
      resourceId: String(order._id),
      summary: `Created order ${order.orderNumber}`,
      ip: req.ip,
    }).catch(() => {});

    await Notification.create({
      user: req.user._id,
      audience: 'customer',
      title: 'Order received',
      message: `Order ${order.orderNumber} (Rs. ${Number(order.totalPrice || 0).toLocaleString('en-PK')}) has been received.`,
      type: 'order',
      link: '/orders',
    }).catch(() => {});

    cart.items = [];
    await cart.save();
  } catch (err) {
    if (order?._id) await Order.deleteOne({ _id: order._id }).catch(() => {});
    if (couponUsed) await Coupon.updateOne({ _id: couponUsed, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }).catch(() => {});
    for (const item of reserved) {
      const update = item.variantSku ? { $inc: { 'variants.$.stock': item.quantity, stock: item.quantity } } : { $inc: { stock: item.quantity } };
      const query = item.variantSku ? { _id: item.productId, 'variants.sku': item.variantSku } : { _id: item.productId };
      await Product.updateOne(query, update).catch(() => {});
    }
    if (err.code === 11000 && idempotencyKey) {
      const existing = await Order.findOne({ user: req.user._id, idempotencyKey });
      if (existing) return res.status(200).json(existing);
    }
    throw err;
  }

  dispatchOrderPlacedSideEffects({
    order,
    customerEmail: req.user.email,
    customerName: req.user.name,
    storeConfig,
  });

  res.status(201).json(order);
});

const createGuestOrder = asyncHandler(async (req, res) => {
  const {
    items: requestedItems,
    shippingAddress,
    paymentMethod,
    guestName,
    guestEmail,
    guestPhone,
    couponCode,
    giftPackaging,
    giftNote,
    hideGiftPrice,
  } = req.body || {};
  const idempotencyKey = String(req.get('Idempotency-Key') || req.body?.requestId || '').slice(0, 120);
  if (idempotencyKey && isDbReady()) {
    const existing = await Order.findOne({
      idempotencyKey,
      isGuestOrder: true,
      'guestInfo.email': String(guestEmail || '').trim().toLowerCase(),
    });
    if (existing) return res.status(200).json(existing);
  }
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 50) {
    return res.status(400).json({ success: false, message: 'Your cart is empty or too large.' });
  }
  if (!guestName || !/^\S+@\S+\.\S+$/.test(String(guestEmail || '')) || !guestPhone) {
    return res.status(400).json({ success: false, message: 'Valid name, email and phone are required for guest checkout.' });
  }
  if (
    !shippingAddress ||
    !shippingAddress.fullName ||
    !shippingAddress.phone ||
    !shippingAddress.street ||
    !shippingAddress.city
  ) {
    return res.status(400).json({ success: false, message: 'Complete shipping name, phone, street, and city are required.' });
  }
  if (!allowedPayments.includes(paymentMethod)) {
    return res.status(400).json({ success: false, message: 'Choose a supported payment method.' });
  }

  const storeConfig = await getStoreConfig({ includePrivate: true });

  if (!isDbReady()) {
    const order = createOfflineGuestOrder({
      items: requestedItems,
      shippingAddress,
      paymentMethod,
      guestName,
      guestEmail,
      guestPhone,
      couponCode,
      giftPackaging,
      giftNote,
      hideGiftPrice,
      freeShippingThreshold: storeConfig.freeShippingThreshold,
      standardShippingFee: storeConfig.standardShippingFee,
      cedarBoxFee: storeConfig.cedarBoxFee,
    });
    dispatchOrderPlacedSideEffects({
      order,
      customerEmail: order.guestInfo.email,
      customerName: order.guestInfo.name,
      storeConfig,
    });
    return res.status(201).json(order);
  }

  const reserved = [];
  let order;
  let couponUsed = null;
  try {
    const items = [];
    for (const requested of requestedItems) {
      const quantity = Number(requested.quantity);
      const productId = requested.productId;
      const variantSku = requested.variantSku;
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50 || !productId) {
        throw Object.assign(new Error('Cart contains an invalid product or quantity.'), { status: 400 });
      }
      let product;
      let itemPrice;
      if (!variantSku && (await Product.exists({ _id: productId, variants: { $elemMatch: { isActive: true } } }))) {
        throw Object.assign(new Error('Choose a variant for each product that has variants before checkout.'), { status: 400 });
      }
      if (variantSku) {
        product = await Product.findOneAndUpdate(
          {
            _id: productId,
            isActive: true,
            stock: { $gte: quantity },
            variants: { $elemMatch: { sku: variantSku, isActive: true, stock: { $gte: quantity } } },
          },
          { $inc: { 'variants.$.stock': -quantity, stock: -quantity } },
          { new: true }
        );
        const variant = product?.variants.find((v) => v.sku === variantSku);
        itemPrice = variant?.price ?? product?.price;
      } else {
        product = await Product.findOneAndUpdate(
          { _id: productId, isActive: true, stock: { $gte: quantity } },
          { $inc: { stock: -quantity } },
          { new: true }
        );
        itemPrice = product?.price;
      }
      if (!product) {
        throw Object.assign(new Error('A product or variant is unavailable or no longer has enough stock. Please review your cart.'), { status: 409 });
      }
      reserved.push({ productId: product._id, variantSku, quantity });
      items.push({
        product: product._id,
        variantSku,
        name: product.name,
        image: product.images?.[0],
        quantity,
        price: itemPrice,
      });
    }

    const itemsPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const coupon = await calculateCoupon(couponCode, itemsPrice, null, items);
    const threshold = Number(storeConfig.freeShippingThreshold ?? 8000);
    const standardFee = Number(storeConfig.standardShippingFee ?? 250);
    const shippingPrice = itemsPrice - coupon.discount >= threshold ? 0 : standardFee;
    const packaging = giftPackaging === 'cedar_box' ? 'cedar_box' : 'cotton_pouch';
    const packagingFee = packaging === 'cedar_box' ? Number(storeConfig.cedarBoxFee ?? 450) : 0;

    order = await Order.create({
      isGuestOrder: true,
      guestInfo: {
        name: String(guestName).trim().slice(0, 120),
        email: String(guestEmail).trim().toLowerCase(),
        phone: String(guestPhone).trim().slice(0, 40),
      },
      orderNumber: generateOrderNumber(),
      idempotencyKey: idempotencyKey || undefined,
      items,
      shippingAddress,
      paymentMethod,
      paymentStatus: 'pending',
      giftPackaging: packaging,
      giftNote: typeof giftNote === 'string' ? giftNote.trim().slice(0, 300) : '',
      hideGiftPrice: Boolean(hideGiftPrice),
      couponCode: coupon.code,
      discountAmount: coupon.discount,
      itemsPrice,
      shippingPrice,
      totalPrice: Math.max(0, itemsPrice - coupon.discount + shippingPrice + packagingFee),
    });

    if (coupon.coupon) {
      const updated = await Coupon.updateOne(
        { _id: coupon.coupon._id, isActive: true, ...(coupon.coupon.usageLimit ? { usedCount: { $lt: coupon.coupon.usageLimit } } : {}) },
        { $inc: { usedCount: 1 } }
      );
      if (!updated.modifiedCount) {
        await Order.deleteOne({ _id: order._id });
        order = null;
        throw Object.assign(new Error('Coupon usage limit was reached. Please try again.'), { status: 409 });
      }
      couponUsed = coupon.coupon._id;
    }

    for (const item of reserved) {
      const product = await Product.findById(item.productId).select('stock variants');
      const variant = item.variantSku ? product?.variants.find((v) => v.sku === item.variantSku) : null;
      const after = variant ? variant.stock : product?.stock;
      await InventoryMovement.create({
        product: item.productId,
        variantSku: item.variantSku,
        change: -item.quantity,
        before: after + item.quantity,
        after,
        reason: 'Guest checkout stock reservation',
        order: order._id,
        actor: req.user?._id,
        kind: 'sale',
      }).catch(() => {});
    }

    dispatchOrderPlacedSideEffects({
      order,
      customerEmail: order.guestInfo.email,
      customerName: order.guestInfo.name,
      storeConfig,
    });

    return res.status(201).json(order);
  } catch (err) {
    if (order?._id) await Order.deleteOne({ _id: order._id }).catch(() => {});
    if (couponUsed) await Coupon.updateOne({ _id: couponUsed, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }).catch(() => {});
    for (const item of reserved) {
      const update = item.variantSku ? { $inc: { 'variants.$.stock': item.quantity, stock: item.quantity } } : { $inc: { stock: item.quantity } };
      const query = item.variantSku ? { _id: item.productId, 'variants.sku': item.variantSku } : { _id: item.productId };
      await Product.updateOne(query, update).catch(() => {});
    }
    if (err.code === 11000 && idempotencyKey) {
      const existing = await Order.findOne({
        idempotencyKey,
        isGuestOrder: true,
        'guestInfo.email': String(guestEmail || '').trim().toLowerCase(),
      });
      if (existing) return res.status(200).json(existing);
    }
    throw err;
  }
});

const getMyOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    Order.find({ user: req.user._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments({ user: req.user._id }),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
  const canAdminView = req.user.role === 'admin' || (req.user.role === 'staff' && req.user.permissions?.includes('orders.read'));
  if ((!order.user || order.user._id.toString() !== req.user._id.toString()) && !canAdminView) {
    return res.status(403).json({ success: false, message: 'Not authorized to view this order.' });
  }
  res.json(order);
});

const getAllOrders = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    return res.json(queryOfflineOrders(req.query));
  }
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const filter = {};
  if (req.query.orderStatus) filter.orderStatus = req.query.orderStatus;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
  if (req.query.q) {
    filter.orderNumber = {
      $regex: String(req.query.q).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      $options: 'i',
    };
  }
  const [items, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
});

const transitions = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

const updateOrderStatus = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const offlineOrder = findOfflineOrderByIdOrNumber(req.params.id);
    if (!offlineOrder) return res.status(404).json({ success: false, message: 'Order not found.' });
    const oldStatus = offlineOrder.orderStatus;
    const nextStatus = req.body?.orderStatus;
    if (nextStatus && nextStatus !== offlineOrder.orderStatus && !(transitions[offlineOrder.orderStatus] || []).includes(nextStatus)) {
      return res.status(400).json({ success: false, message: `Invalid order status transition: ${offlineOrder.orderStatus} → ${nextStatus}.` });
    }
    if (nextStatus) {
      offlineOrder.orderStatus = nextStatus;
      if (nextStatus === 'confirmed' && oldStatus === 'pending') {
        offlineOrder.confirmationChannel = normalizeConfirmationChannel(req.body?.confirmationChannel, 'admin_manual');
        offlineOrder.confirmedAt = offlineOrder.confirmedAt || new Date().toISOString();
      }
    }
    if (typeof req.body?.courier === 'string') offlineOrder.courier = req.body.courier.trim().slice(0, 80);
    if (typeof req.body?.trackingNumber === 'string') offlineOrder.trackingNumber = req.body.trackingNumber.trim().slice(0, 100);
    if (offlineOrder.orderStatus === 'shipped' && !offlineOrder.shippedAt) offlineOrder.shippedAt = new Date().toISOString();
    if (offlineOrder.orderStatus === 'delivered' && !offlineOrder.deliveredAt) offlineOrder.deliveredAt = new Date().toISOString();
    if (offlineOrder.orderStatus === 'returned' && !offlineOrder.returnedAt) offlineOrder.returnedAt = new Date().toISOString();

    if (oldStatus !== offlineOrder.orderStatus) {
      await recordAuditSafe({
        actor: req.user._id,
        actorRole: req.user.role,
        action: 'order.status',
        resourceType: 'Order',
        resourceId: String(offlineOrder._id),
        summary: `Order ${offlineOrder.orderNumber} changed from ${oldStatus} to ${offlineOrder.orderStatus}${offlineOrder.orderStatus === 'confirmed' ? ` (${offlineOrder.confirmationChannel})` : ''}`,
        ip: req.ip,
      });
      if (offlineOrder.guestInfo?.email) {
        Promise.resolve(
          sendEmail({
            to: offlineOrder.guestInfo.email,
            subject: `Order Update — ${offlineOrder.orderNumber} (${offlineOrder.orderStatus.toUpperCase()})`,
            type: 'order_status',
            html: buildOrderStatusEmail({ order: offlineOrder, customerName: offlineOrder.guestInfo.name }),
          })
        ).catch(() => {});
      }
    }
    return res.json(offlineOrder);
  }

  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

  const nextStatus = req.body.orderStatus;
  if (nextStatus && nextStatus !== order.orderStatus && !(transitions[order.orderStatus] || []).includes(nextStatus)) {
    return res.status(400).json({ success: false, message: `Invalid order status transition: ${order.orderStatus} → ${nextStatus}.` });
  }
  if (req.body.paymentStatus && req.body.paymentStatus !== order.paymentStatus) {
    if (!['pending', 'paid', 'failed', 'refunded'].includes(req.body.paymentStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid payment status.' });
    }
    return res.status(400).json({ success: false, message: 'Payment status must be updated through a verified payment workflow.' });
  }

  const oldStatus = order.orderStatus;
  if (nextStatus) {
    order.orderStatus = nextStatus;
    if (nextStatus === 'confirmed' && oldStatus === 'pending') {
      order.confirmationChannel = normalizeConfirmationChannel(req.body?.confirmationChannel, 'admin_manual');
      order.confirmedAt = order.confirmedAt || new Date();
    }
  }
  if (typeof req.body?.courier === 'string') {
    order.courier = req.body.courier.trim().slice(0, 80);
  }
  if (typeof req.body?.trackingNumber === 'string') {
    order.trackingNumber = req.body.trackingNumber.trim().slice(0, 100);
  }
  if (order.orderStatus === 'shipped' && !order.shippedAt) order.shippedAt = new Date();
  if (order.orderStatus === 'delivered' && !order.deliveredAt) order.deliveredAt = new Date();
  if (order.orderStatus === 'returned' && !order.returnedAt) order.returnedAt = new Date();
  await order.save();

  if ((order.orderStatus === 'cancelled' || order.orderStatus === 'returned') && oldStatus !== order.orderStatus) {
    const kind = order.orderStatus === 'returned' ? 'return' : 'cancellation';
    const reason = `Admin marked order ${order.orderStatus}`;
    for (const item of order.items) {
      const p = await Product.findById(item.product);
      if (p) {
        if (item.variantSku) {
          const v = p.variants.find((x) => x.sku === item.variantSku);
          if (v) {
            const before = v.stock;
            v.stock += item.quantity;
            p.stock += item.quantity;
            await p.save();
            await InventoryMovement.create({
              product: p._id,
              variantSku: item.variantSku,
              change: item.quantity,
              before,
              after: v.stock,
              reason,
              order: order._id,
              actor: req.user._id,
              kind,
            }).catch(() => {});
          }
        } else {
          const before = p.stock;
          p.stock += item.quantity;
          await p.save();
          await InventoryMovement.create({
            product: p._id,
            change: item.quantity,
            before,
            after: p.stock,
            reason,
            order: order._id,
            actor: req.user._id,
            kind,
          }).catch(() => {});
        }
      }
    }
  }

  if (oldStatus !== order.orderStatus) {
    await AuditLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'order.status',
      resourceType: 'Order',
      resourceId: String(order._id),
      summary: `Order status changed from ${oldStatus} to ${order.orderStatus}`,
      ip: req.ip,
    }).catch(() => {});
    if (order.user?._id) {
      await Notification.create({
        user: order.user._id,
        audience: 'customer',
        title: `Order ${order.orderNumber} updated`,
        message: `Your order status is now ${order.orderStatus}${order.trackingNumber ? ` (${order.courier || 'Courier'} #${order.trackingNumber})` : ''}.`,
        type: 'order',
        link: '/orders',
      }).catch(() => {});
    }
    const recipient = order.user?.email || order.guestInfo?.email;
    const recipientName = order.user?.name || order.guestInfo?.name;
    if (recipient) {
      Promise.resolve(
        sendEmail({
          to: recipient,
          subject: `Order Update — ${order.orderNumber} (${order.orderStatus.toUpperCase()})`,
          type: 'order_status',
          html: buildOrderStatusEmail({ order, customerName: recipientName }),
        })
      ).catch(() => {});
    }
  }
  res.json(order);
});

const trackOrder = asyncHandler(async (req, res) => {
  const orderNumber = String(req.body?.orderNumber || req.query?.orderNumber || '').trim().toUpperCase();
  const contactRaw = String(
    req.body?.contact || req.body?.email || req.body?.phone || req.query?.contact || req.query?.email || ''
  ).trim();
  const contactLower = contactRaw.toLowerCase();

  if (!orderNumber || !contactRaw) {
    return res.status(400).json({
      success: false,
      message: 'Order number and your email address or phone number are required to track an order.',
    });
  }

  if (!isDbReady()) {
    const offlineOrder = findOfflineTrackOrder(orderNumber, contactRaw);
    if (!offlineOrder) {
      return res.status(404).json({
        success: false,
        message: 'No matching order found for this order number and contact detail.',
      });
    }
    return res.json({ success: true, order: offlineOrder });
  }

  const orConditions = [{ 'guestInfo.email': contactLower }];
  if (contactLower.includes('@')) {
    const userAccount = await User.findOne({ email: contactLower }).select('_id');
    if (userAccount) orConditions.push({ user: userAccount._id });
  } else {
    const digits = contactRaw.replace(/\D+/g, '');
    const tail = digits.length > 9 ? digits.slice(-10) : digits;
    if (digits.length >= 7) {
      const candidates = Array.from(new Set([contactRaw, digits, `0${tail}`, `+92${tail}`, `92${tail}`]));
      orConditions.push(
        { 'guestInfo.phone': { $in: candidates } },
        { 'shippingAddress.phone': { $in: candidates } }
      );
    }
  }

  const order = await Order.findOne({ orderNumber, $or: orConditions })
    .select('orderNumber orderStatus confirmationChannel confirmedAt paymentStatus paymentMethod items shippingAddress itemsPrice shippingPrice discountAmount totalPrice giftPackaging hideGiftPrice courier trackingNumber shippedAt createdAt deliveredAt returnRequested returnedAt refundedAt')
    .lean();

  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'No matching order found for this order number and contact detail.',
    });
  }

  res.json({ success: true, order });
});

async function applyOrderConfirmation({ order, channel, ip, actor = null, actorRole = 'customer', isOffline = false }) {
  if (['cancelled', 'returned'].includes(order.orderStatus)) {
    throw Object.assign(new Error(`Order ${order.orderNumber} is already ${order.orderStatus} and cannot be confirmed.`), { status: 400 });
  }

  if (order.orderStatus !== 'pending') {
    return { order, alreadyConfirmed: true };
  }

  const cleanChannel = normalizeConfirmationChannel(channel, 'email_button');
  order.orderStatus = 'confirmed';
  order.confirmationChannel = cleanChannel;
  order.confirmedAt = isOffline ? new Date().toISOString() : new Date();

  if (!isOffline) {
    await order.save();
    await AuditLog.create({
      actor: actor || order.user?._id || undefined,
      actorRole,
      action: 'order.confirm',
      resourceType: 'Order',
      resourceId: String(order._id),
      summary: `Order ${order.orderNumber} confirmed via ${cleanChannel}`,
      ip,
    }).catch(() => {});
  } else {
    await recordAuditSafe({
      actor: actor || 'customer',
      actorRole,
      action: 'order.confirm',
      resourceType: 'Order',
      resourceId: String(order._id),
      summary: `Order ${order.orderNumber} confirmed via ${cleanChannel}`,
      ip,
    });
  }

  await createNotificationSafe({
    audience: 'admin',
    title: `Order Confirmed — ${order.orderNumber}`,
    message: `Customer confirmed order ${order.orderNumber} via ${cleanChannel.replace('_', ' ')} (Rs. ${Number(order.totalPrice || 0).toLocaleString('en-PK')}).`,
    type: 'order',
    link: '/admin/orders',
  });

  const recipient = order.user?.email || order.guestInfo?.email;
  const recipientName = order.user?.name || order.guestInfo?.name || order.shippingAddress?.fullName;
  if (recipient) {
    Promise.resolve(
      sendEmail({
        to: recipient,
        subject: `Order Confirmed — ${order.orderNumber}`,
        type: 'order_status',
        html: buildOrderStatusEmail({ order, customerName: recipientName }),
      })
    ).catch(() => {});
  }

  return { order, alreadyConfirmed: false };
}

const confirmOrderPublic = asyncHandler(async (req, res) => {
  const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
  const token = String(req.body?.token || '').trim();
  const channel = req.body?.channel === 'whatsapp' ? 'whatsapp' : 'email_button';

  if (!orderNumber || !token) {
    return res.status(400).json({ success: false, message: 'Order number and confirmation token are required.' });
  }

  if (!isDbReady()) {
    const offlineOrder = findOfflineOrderByIdOrNumber(orderNumber);
    if (!offlineOrder) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    const check = verifyOrderConfirmToken({
      token,
      expectedOrderNumber: offlineOrder.orderNumber,
      expectedContacts: [offlineOrder.guestInfo?.email, offlineOrder.guestInfo?.phone, offlineOrder.shippingAddress?.phone],
    });
    if (!check.valid) {
      return res.status(403).json({ success: false, message: check.reason || 'Invalid or expired confirmation token.' });
    }
    const result = await applyOrderConfirmation({ order: offlineOrder, channel, ip: req.ip, isOffline: true });
    return res.json({ success: true, ...result });
  }

  const order = await Order.findOne({ orderNumber }).populate('user', 'name email phone');
  if (!order) {
    return res.status(404).json({ success: false, message: 'Order not found.' });
  }

  const check = verifyOrderConfirmToken({
    token,
    expectedOrderNumber: order.orderNumber,
    expectedContacts: [order.user?.email, order.user?.phone, order.guestInfo?.email, order.guestInfo?.phone, order.shippingAddress?.phone],
  });
  if (!check.valid) {
    return res.status(403).json({ success: false, message: check.reason || 'Invalid or expired confirmation token.' });
  }

  const result = await applyOrderConfirmation({ order, channel, ip: req.ip, isOffline: false });
  res.json({ success: true, ...result });
});

const whatsappConfirmWebhook = asyncHandler(async (req, res) => {
  const expectedSecret = process.env.WHATSAPP_WEBHOOK_SECRET;
  if (!expectedSecret || !String(expectedSecret).trim()) {
    return res.status(503).json({ success: false, message: 'WhatsApp webhook secret is not configured.' });
  }

  const authHeader = String(req.get('Authorization') || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const providedSecret = String(req.get('X-Webhook-Secret') || bearer || '').trim();
  if (!timingSafeMatch(providedSecret, expectedSecret.trim())) {
    return res.status(401).json({ success: false, message: 'Invalid webhook signature.' });
  }

  const explicitOrderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
  const parsedFromMessage = parseWhatsappConfirmMessage(req.body?.message || req.body?.Body || req.body?.text || '');
  const orderNumber = explicitOrderNumber || parsedFromMessage;
  if (!orderNumber) {
    return res.status(400).json({ success: false, message: 'No valid AURENZA order number found in WhatsApp message.' });
  }

  if (!isDbReady()) {
    const offlineOrder = findOfflineOrderByIdOrNumber(orderNumber);
    if (!offlineOrder) return res.status(404).json({ success: false, message: 'Order not found.' });
    const result = await applyOrderConfirmation({ order: offlineOrder, channel: 'whatsapp', actorRole: 'webhook', ip: req.ip, isOffline: true });
    return res.json({ success: true, ...result });
  }

  const order = await Order.findOne({ orderNumber }).populate('user', 'name email');
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
  const result = await applyOrderConfirmation({ order, channel: 'whatsapp', actorRole: 'webhook', ip: req.ip, isOffline: false });
  res.json({ success: true, ...result });
});

const confirmMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).populate('user', 'name email');
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
  const result = await applyOrderConfirmation({
    order,
    channel: 'customer_account',
    actor: req.user._id,
    actorRole: req.user.role || 'customer',
    ip: req.ip,
    isOffline: false,
  });
  res.json({ success: true, ...result });
});

const processRefund = asyncHandler(async (req, res) => {
  const { reason, restock = true, refundAmount } = req.body || {};
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

  if (order.paymentStatus === 'refunded') {
    return res.status(400).json({ success: false, message: 'This order has already been refunded.' });
  }
  if (order.paymentStatus !== 'paid') {
    return res.status(400).json({ success: false, message: 'Only paid orders can be refunded.' });
  }

  const amount = Number(refundAmount) || order.totalPrice;
  order.paymentStatus = 'refunded';
  order.orderStatus = 'returned';
  order.refundedAt = new Date();
  order.returnedAt = new Date();
  order.refundAmount = amount;
  await order.save();

  if (restock) {
    for (const item of order.items) {
      const p = await Product.findById(item.product);
      if (p) {
        if (item.variantSku) {
          const v = p.variants.find((x) => x.sku === item.variantSku);
          if (v) {
            const before = v.stock;
            v.stock += item.quantity;
            p.stock += item.quantity;
            await p.save();
            await InventoryMovement.create({
              product: p._id,
              variantSku: item.variantSku,
              change: item.quantity,
              before,
              after: v.stock,
              reason: `Refund restocking: ${reason || 'Admin processed refund'}`,
              order: order._id,
              actor: req.user._id,
              kind: 'return',
            }).catch(() => {});
          }
        } else {
          const before = p.stock;
          p.stock += item.quantity;
          await p.save();
          await InventoryMovement.create({
            product: p._id,
            change: item.quantity,
            before,
            after: p.stock,
            reason: `Refund restocking: ${reason || 'Admin processed refund'}`,
            order: order._id,
            actor: req.user._id,
            kind: 'return',
          }).catch(() => {});
        }
      }
    }
  }

  await AuditLog.create({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'order.refund',
    resourceType: 'Order',
    resourceId: String(order._id),
    summary: `Processed refund of Rs. ${amount} for order ${order.orderNumber} (Restocked: ${Boolean(restock)})`,
    ip: req.ip,
  }).catch(() => {});

  if (order.user?._id) {
    await Notification.create({
      user: order.user._id,
      audience: 'customer',
      title: 'Refund processed',
      message: `A refund of Rs. ${amount.toLocaleString('en-PK')} was processed for order ${order.orderNumber}.`,
      type: 'order',
      link: '/orders',
    }).catch(() => {});
  }

  const recipient = order.user?.email || order.guestInfo?.email;
  const recipientName = order.user?.name || order.guestInfo?.name;
  if (recipient) {
    Promise.resolve(
      sendEmail({
        to: recipient,
        subject: `Refund Confirmation — ${order.orderNumber}`,
        type: 'refund',
        html: buildRefundConfirmationEmail({ order, customerName: recipientName, amount }),
      })
    ).catch(() => {});
  }

  res.json({ success: true, message: 'Refund processed successfully.', order });
});

const requestReturn = asyncHandler(async (req, res) => {
  const { reason } = req.body || {};
  if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
    return res.status(400).json({ success: false, message: 'Please provide a reason for the return (at least 5 characters).' });
  }

  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

  if (order.orderStatus !== 'delivered') {
    return res.status(400).json({ success: false, message: 'Returns can only be requested for delivered orders.' });
  }

  if (order.returnRequested) {
    return res.status(400).json({ success: false, message: 'A return has already been requested for this order.' });
  }

  order.returnRequested = true;
  order.returnReason = reason.trim().slice(0, 500);
  await order.save();

  await AuditLog.create({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'order.return_requested',
    resourceType: 'Order',
    resourceId: String(order._id),
    summary: `Customer requested return for ${order.orderNumber}: ${order.returnReason}`,
    ip: req.ip,
  }).catch(() => {});

  await createNotificationSafe({
    audience: 'admin',
    title: 'Return requested',
    message: `Return requested for order ${order.orderNumber}: ${order.returnReason}`,
    type: 'order',
    link: '/admin/orders',
  });

  res.json({ success: true, message: 'Return request submitted. Our team will review it shortly.', order });
});

module.exports = {
  createOrder,
  createGuestOrder,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  trackOrder,
  confirmOrderPublic,
  whatsappConfirmWebhook,
  confirmMyOrder,
  processRefund,
  requestReturn,
};
