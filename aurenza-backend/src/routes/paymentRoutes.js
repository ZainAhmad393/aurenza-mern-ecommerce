const express = require('express');
const router = express.Router();
const {
  initiateEasyPaisa,
  initiateJazzCash,
  getBankDetails,
  handlePaymentWebhook,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

// Public endpoints
router.get('/bank-details', getBankDetails);
router.post('/webhook/:provider', handlePaymentWebhook);

// Protected customer endpoints
router.use(protect);
router.post('/easypaisa', initiateEasyPaisa);
router.post('/jazzcash', initiateJazzCash);

module.exports = router;
