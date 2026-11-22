const express = require('express');
const router = express.Router();
const { getCombos, getComboBySlug, createCombo, updateCombo, deleteCombo } = require('../controllers/comboController');
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');

router.get('/', getCombos);
router.get('/:slug', getComboBySlug);
router.post('/', protect, admin, createCombo);
router.put('/:id', protect, admin, updateCombo);
router.delete('/:id', protect, admin, deleteCombo);

module.exports = router;
