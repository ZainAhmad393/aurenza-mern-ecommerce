const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');
const c = require('../controllers/adminOpsController');

router.use(protect);

router.get('/payments/pending', admin.require('orders.read'), c.pendingPayments);
router.post('/orders/:id/verify-payment', admin.require('orders.write'), c.verifyPayment);
router.post('/payments/:id/verify', admin.require('orders.write'), c.verifyPayment);

router.get('/coupons', admin.require('products.read'), c.listCoupons);
router.post('/coupons', admin.require('products.write'), c.createCoupon);
router.put('/coupons/:id', admin.require('products.write'), c.updateCoupon);
router.delete('/coupons/:id', admin.require('products.write'), c.deleteCoupon);

router.get('/reviews', admin.require('reviews.moderate'), c.listReviews);
router.put('/reviews/:id/moderate', admin.require('reviews.moderate'), c.moderateReview);

router.get('/tickets', admin.require('support.manage'), c.listTickets);
router.put('/tickets/:id', admin.require('support.manage'), c.updateTicket);

router.get('/customizations', admin.require('support.manage'), c.listCustomizations);
router.put('/customizations/:id', admin.require('support.manage'), c.updateCustomization);

router.get('/content', admin.require('content.manage'), c.getContent);
router.put('/content', admin.require('content.manage'), c.saveContent);

router.get('/settings', admin.require('content.manage'), c.getSettings);
router.put('/settings', admin.require('content.manage'), c.saveSetting);

router.get('/store-config', admin.require('content.manage'), c.getStoreConfigAdmin);
router.put('/store-config', admin.require('content.manage'), c.saveStoreConfigAdmin);

router.get('/inventory/movements', admin.require('inventory.read'), c.inventoryHistory);
router.get('/restock-alerts', admin.require('inventory.read'), c.listRestockAlerts);
router.put('/restock-alerts/:id', admin.require('inventory.write'), c.updateRestockAlert);

router.get('/analytics', admin.require('reports.read'), c.analytics);
router.get('/reports/orders.csv', admin.require('reports.read'), c.exportOrders);

router.get('/staff', admin, c.listStaff);
router.post('/staff', admin, c.createStaff);
router.put('/staff/:id', admin, c.updateStaff);

router.get('/audit-logs', admin, c.auditLogs);
router.get('/security', admin, c.getSecurityStatus);

router.get('/notifications', admin.require('orders.read'), c.adminNotifications);
router.put('/notifications/read-all', admin.require('orders.read'), c.markAllAdminNotificationsRead);
router.put('/notifications/:id/read', admin.require('orders.read'), c.markAdminNotificationRead);

router.get('/emails', admin, c.listEmailOutbox);
router.post('/emails/test', admin, c.sendTestEmail);

router.get('/newsletter', admin.require('customers.read'), c.listNewsletter);
router.delete('/newsletter/:id', admin.require('customers.write'), c.removeNewsletter);

module.exports = router;
