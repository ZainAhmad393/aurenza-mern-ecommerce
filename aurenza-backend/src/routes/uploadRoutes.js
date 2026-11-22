const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { uploadImages, createCutout, deleteImage } = require('../controllers/uploadController');
const { protect } = require('../middleware/auth');
const admin = require('../middleware/admin');

router.use(protect, admin);
router.post('/', upload.array('images', 8), uploadImages);
router.post('/cutout', createCutout);
router.delete('/', deleteImage);

module.exports = router;