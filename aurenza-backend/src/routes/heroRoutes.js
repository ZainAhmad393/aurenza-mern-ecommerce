const express = require('express');
const router = express.Router();
const {
  getHero,
  getAdminHero,
  updateHeroSettings,
  setHeroOrder,
  toggleHeroItem,
} = require('../controllers/heroController');
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');
const { apiLimiter } = require('../middleware/rateLimit');

const asType = (type) => (req, res, next) => {
  req.params.type = type;
  next();
};

// Public hero payload — no auth, cached 60 s in memory + Cache-Control.
router.get('/hero', apiLimiter, getHero);

// Admin hero management — protect + admin on every route.
router.use('/admin', protect, admin);
router.get('/admin/hero', getAdminHero);
router.patch('/admin/hero/settings', updateHeroSettings);
router.put('/admin/hero/order', setHeroOrder);
router.patch('/admin/products/:id/hero', asType('products'), toggleHeroItem);
router.patch('/admin/categories/:id/hero', asType('categories'), toggleHeroItem);
router.patch('/admin/combos/:id/hero', asType('combos'), toggleHeroItem);

module.exports = router;
