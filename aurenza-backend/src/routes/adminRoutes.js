const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getAllCustomers,
  toggleCustomerStatus,
  broadcastOffer,
  getInventory,
  updateStock,
} = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');

router.use(protect);
router.get('/dashboard', admin.require('reports.read'), getDashboardStats);
router.get('/customers', admin.require('customers.read'), getAllCustomers);
router.put('/customers/:id/toggle', admin.require('customers.write'), toggleCustomerStatus);
router.post('/broadcast', admin, broadcastOffer);
router.get('/inventory', admin.require('inventory.read'), getInventory);
router.put('/inventory/:id', admin.require('inventory.write'), updateStock);

module.exports = router;
