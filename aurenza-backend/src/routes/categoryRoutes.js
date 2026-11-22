const express = require('express');
const router = express.Router();
const { getCategories, getAllCategories, createCategory, updateCategory, deleteCategory } = require('../controllers/categoryController');
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');

router.get('/', getCategories);
router.get('/admin/all', protect, admin.require('products.read'), getAllCategories);
router.post('/', protect, admin.require('products.write'), createCategory);
router.put('/:id', protect, admin.require('products.write'), updateCategory);
router.delete('/:id', protect, admin.require('products.write'), deleteCategory);

module.exports = router;
