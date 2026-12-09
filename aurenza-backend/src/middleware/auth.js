const jwt = require('jsonwebtoken');
const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const { isDbReady } = require('../utils/offlineCatalog');
const { getOfflineAdminPublic, getOfflineTokenVersion } = require('../utils/offlineAdminStore');

function readToken(req) {
  const authorization = req.headers.authorization;
  if (authorization && authorization.startsWith('Bearer ')) return authorization.slice(7).trim();
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)aurenza_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

const protect = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (!token) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!isDbReady() && decoded.id === 'offline-admin') {
      const offlineAdmin = getOfflineAdminPublic();
      if (!offlineAdmin || (decoded.tokenVersion ?? 0) !== getOfflineTokenVersion()) {
        return res.status(401).json({ success: false, message: 'Session was invalidated. Please sign in again.' });
      }
      req.user = offlineAdmin;
      return next();
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive || (decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.status(401).json({
        success: false,
        message: 'Account is unavailable or your session was invalidated. Please sign in again.',
      });
    }
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
  }
});

const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!isDbReady() && decoded.id === 'offline-admin') {
        const offlineAdmin = getOfflineAdminPublic();
        req.user =
          offlineAdmin && (decoded.tokenVersion ?? 0) === getOfflineTokenVersion()
            ? offlineAdmin
            : null;
        return next();
      }
      const user = await User.findOne({ _id: decoded.id, isActive: true }).select('-password');
      req.user = user && (decoded.tokenVersion ?? 0) === (user.tokenVersion ?? 0) ? user : null;
    } catch (_) {
      req.user = null;
    }
  }
  next();
});

module.exports = { protect, optionalAuth, readToken };
