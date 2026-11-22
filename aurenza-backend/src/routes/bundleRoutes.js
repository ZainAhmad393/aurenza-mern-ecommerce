const express = require('express');
const router = express.Router();
const { createBundle, getMyBundles } = require('../controllers/bundleController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.post('/', createBundle);
router.get('/mine', getMyBundles);

module.exports = router;
