const express = require('express');
const router = express.Router();
const {
  getProducts,
  getProductBySlug,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  requestRestockAlert,
} = require('../controllers/productController');
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');

// Public routes
router.get('/', getProducts);
router.get('/slug/:slug', getProductBySlug);
router.get('/:id', getProductById);
router.post('/:id/restock-alert', requestRestockAlert);

// Admin routes
router.post('/', protect, admin.require('products.write'), createProduct);
router.put('/:id', protect, admin.require('products.write'), updateProduct);
router.delete('/:id', protect, admin.require('products.write'), deleteProduct);

module.exports = router;