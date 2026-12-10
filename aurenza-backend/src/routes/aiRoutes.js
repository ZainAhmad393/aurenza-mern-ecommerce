const express = require('express');
const router = express.Router();
const { chatWithAssistant } = require('../controllers/aiController');
const { optionalAuth } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');

router.post('/chat', aiLimiter, optionalAuth, chatWithAssistant);

module.exports = router;
