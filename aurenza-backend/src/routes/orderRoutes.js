const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/orderController');
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');
const { orderLimiter, trackLimiter } = require('../middleware/rateLimit');

// Public routes with abuse rate limiting
router.post('/guest', orderLimiter, createGuestOrder);
router.post('/track', trackLimiter, trackOrder);
router.post('/confirm', trackLimiter, confirmOrderPublic);
router.post('/whatsapp-confirm', trackLimiter, whatsappConfirmWebhook);

// Protected routes
router.use(protect);
router.post('/', createOrder);
router.get('/mine', getMyOrders);
router.get('/all', admin.require('orders.read'), getAllOrders);
router.get('/:id', getOrderById);
router.post('/:id/confirm', confirmMyOrder);
router.post('/:id/return', requestReturn);
router.put('/:id/status', admin.require('orders.write'), updateOrderStatus);
router.post('/:id/refund', admin.require('orders.write'), processRefund);

module.exports = router;
