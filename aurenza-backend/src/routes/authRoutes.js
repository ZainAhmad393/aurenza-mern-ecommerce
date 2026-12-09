const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
  getSession,
  updateProfile,
  requestPasswordReset,
  resetPassword,
  getAdminBootstrapStatus,
  bootstrapAdmin,
  revokeAllSessions,
} = require('../controllers/authController');
const { protect, optionalAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

router.post('/register', authLimiter, registerUser);
router.post('/login', authLimiter, loginUser);
router.post('/logout', logoutUser);
router.get('/admin-status', getAdminBootstrapStatus);
router.post('/admin-bootstrap', authLimiter, bootstrapAdmin);
router.post('/revoke-sessions', protect, revokeAllSessions);

router.post('/password-reset/request', authLimiter, requestPasswordReset);
router.post('/forgot-password', authLimiter, requestPasswordReset);
router.post('/password-reset/confirm', authLimiter, resetPassword);
router.post('/reset-password', authLimiter, resetPassword);

router.get('/session', optionalAuth, getSession);
router.get('/me', protect, getMe);
router.put('/me', protect, updateProfile);
router.put('/profile', protect, updateProfile);

module.exports = router;
