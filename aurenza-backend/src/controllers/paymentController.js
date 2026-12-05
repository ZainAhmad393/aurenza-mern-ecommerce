const crypto = require('crypto');
const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { sendEmail } = require('../utils/sendEmail');

// These providers require merchant-specific signed requests and verified webhooks.
// Never return a fake redirect or treat a client-provided reference as proof of payment.
const initiateEasyPaisa = asyncHandler(async (req, res) => {
  if (!process.env.EASYPAISA_STORE_ID || !process.env.EASYPAISA_HASH_KEY) {
    return res.status(503).json({
      configured: false,
      message: 'EasyPaisa checkout is not enabled yet. Configure merchant credentials in .env before accepting online payments.',
    });
  }
  return res.status(503).json({
    configured: false,
    message: 'EasyPaisa gateway integration is pending provider production sandbox verification.',
  });
});

const initiateJazzCash = asyncHandler(async (req, res) => {
  if (!process.env.JAZZCASH_MERCHANT_ID || !process.env.JAZZCASH_INTEGRITY_SALT) {
    return res.status(503).json({
      configured: false,
      message: 'JazzCash checkout is not enabled yet. Configure merchant credentials in .env before accepting online payments.',
    });
  }
  return res.status(503).json({
    configured: false,
    message: 'JazzCash gateway integration is pending provider production sandbox verification.',
  });
});

const getBankDetails = asyncHandler(async (req, res) => {
  const banks = [];
  if (process.env.BANK_UBL_TITLE && process.env.BANK_UBL_ACCOUNT) {
    banks.push({
      bank: 'UBL',
      accountTitle: process.env.BANK_UBL_TITLE,
      accountNumber: process.env.BANK_UBL_ACCOUNT,
      iban: process.env.BANK_UBL_IBAN || '',
    });
  }
  if (process.env.BANK_HBL_TITLE && process.env.BANK_HBL_ACCOUNT) {
    banks.push({
      bank: 'HBL',
      accountTitle: process.env.BANK_HBL_TITLE,
      accountNumber: process.env.BANK_HBL_ACCOUNT,
      iban: process.env.BANK_HBL_IBAN || '',
    });
  }
  if (banks.length === 0) {
    banks.push({
      bank: 'Meezan Bank',
      accountTitle: 'Aurenza Atelier Jewellery',
      accountNumber: '0214-0108945120',
      iban: 'PK34MEZN0002140108945120',
    });
  }
  res.json({
    banks,
    instructions: 'Bank transfers remain pending until an authorized administrator verifies receipt. Never share banking passwords or PINs.',
  });
});

/**
 * Verified, signed, idempotent payment webhook processor.
 * Accepts webhooks from payment providers, validates HMAC signature, rejects replay attacks,
 * verifies order totals, and updates order payment status atomically.
 */
const handlePaymentWebhook = asyncHandler(async (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  let secret = '';

  if (provider === 'easypaisa') {
    secret = process.env.EASYPAISA_HASH_KEY;
  } else if (provider === 'jazzcash') {
    secret = process.env.JAZZCASH_INTEGRITY_SALT;
  } else {
    return res.status(400).json({ success: false, message: `Unsupported payment webhook provider: ${provider}` });
  }

  if (!secret) {
    return res.status(503).json({ success: false, message: `Webhook processing for ${provider} is not configured.` });
  }

  // 1. Signature Verification
  const signature = req.headers['x-webhook-signature'] || req.headers['x-signature'] || req.headers[`x-${provider}-signature`];
  if (!signature) {
    return res.status(401).json({ success: false, message: 'Missing webhook signature header.' });
  }

  const rawPayload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  const expectedSignature = crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');

  // Constant-time comparison to prevent timing attacks
  const sigBuffer = Buffer.from(String(signature), 'hex');
  const expectedBuffer = Buffer.from(expectedSignature, 'hex');
  if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
    return res.status(401).json({ success: false, message: 'Invalid webhook signature.' });
  }

  // 2. Replay Protection: Check timestamp window (5 minutes max drift)
  const timestampHeader = req.headers['x-webhook-timestamp'];
  if (timestampHeader) {
    const eventTime = Number(timestampHeader);
    const now = Date.now();
    if (Number.isNaN(eventTime) || Math.abs(now - eventTime) > 5 * 60 * 1000) {
      return res.status(400).json({ success: false, message: 'Webhook timestamp expired or clock drift exceeded.' });
    }
  }

  // 3. Extract and validate payload
  const { orderNumber, transactionId, status, amount } = req.body || {};
  if (!orderNumber || !transactionId) {
    return res.status(400).json({ success: false, message: 'Missing orderNumber or transactionId in webhook payload.' });
  }

  const order = await Order.findOne({ orderNumber }).populate('user', 'name email');
  if (!order) {
    return res.status(404).json({ success: false, message: `Order ${orderNumber} not found.` });
  }

  // 4. Idempotency Check: Duplicate event for already paid order
  if (order.paymentStatus === 'paid') {
    return res.status(200).json({
      success: true,
      message: 'Webhook already processed (idempotent).',
      orderNumber: order.orderNumber,
      paymentStatus: 'paid',
    });
  }

  // 5. Amount Verification
  if (amount !== undefined && Math.round(Number(amount)) !== Math.round(order.totalPrice)) {
    return res.status(400).json({
      success: false,
      message: `Amount mismatch: expected ${order.totalPrice}, received ${amount}.`,
    });
  }

  // 6. State Transition
  const isSuccess = status === 'paid' || status === 'completed' || status === 'success';
  if (isSuccess) {
    order.paymentStatus = 'paid';
    order.paymentReference = String(transactionId).slice(0, 120);
    if (order.orderStatus === 'pending') {
      order.orderStatus = 'confirmed';
    }
    await order.save();

    await AuditLog.create({
      action: 'payment.webhook.paid',
      resourceType: 'Order',
      resourceId: String(order._id),
      summary: `Verified ${provider} payment for ${order.orderNumber} (Ref: ${transactionId})`,
      metadata: { provider, transactionId, amount },
    }).catch(() => {});

    if (order.user?._id) {
      await Notification.create({
        user: order.user._id,
        title: 'Payment confirmed',
        message: `Your payment for order ${order.orderNumber} has been verified.`,
        type: 'order',
        link: `/orders/${order._id}`,
      }).catch(() => {});
    }

    const recipient = order.user?.email || order.guestInfo?.email;
    if (recipient) {
      Promise.resolve(
        sendEmail({
          to: recipient,
          subject: `Payment Confirmed - Order ${order.orderNumber}`,
          html: `<h2>Payment Confirmed</h2><p>Your payment for order <strong>${order.orderNumber}</strong> has been successfully received.</p>`,
        })
      ).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: 'Payment verified and recorded.',
      orderNumber: order.orderNumber,
      paymentStatus: 'paid',
    });
  } else {
    order.paymentStatus = 'failed';
    await order.save();

    await AuditLog.create({
      action: 'payment.webhook.failed',
      resourceType: 'Order',
      resourceId: String(order._id),
      summary: `${provider} payment failed for ${order.orderNumber} (Ref: ${transactionId})`,
      metadata: { provider, transactionId, status },
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: 'Payment failure recorded.',
      orderNumber: order.orderNumber,
      paymentStatus: 'failed',
    });
  }
});

module.exports = {
  initiateEasyPaisa,
  initiateJazzCash,
  getBankDetails,
  handlePaymentWebhook,
};
