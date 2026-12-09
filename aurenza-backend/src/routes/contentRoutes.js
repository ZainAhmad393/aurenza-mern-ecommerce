const express = require('express');
const router = express.Router();
const c = require('../controllers/adminOpsController');

router.get('/', c.publicContent);
router.get('/store-config', c.publicStoreConfig);

module.exports = router;
