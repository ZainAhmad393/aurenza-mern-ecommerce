const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const User = require('../models/User');
const Wishlist = require('../models/Wishlist');
const generateToken = require('../utils/generateToken');
const { sendEmail } = require('../utils/sendEmail');
const { wrapAtelierEmail } = require('../utils/emailTemplates');
const { isDbReady } = require('../utils/offlineCatalog');
const {
  checkLoginThrottle,
  recordFailedLogin,
  clearLoginFailures,
} = require('../utils/securityHelpers');
const {
  hasEnvConfiguredAdmin,
  needsOfflineBootstrap,
  claimOfflineAdmin,
  verifyOfflineAdminCredentials,
  getOfflineTokenVersion,
  revokeOfflineAdminSessions,
} = require('../utils/offlineAdminStore');
const { createNotificationSafe, recordAuditSafe } = require('../utils/offlineOpsStore');

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SAME_SITE === 'none',
  sameSite: process.env.COOKIE_SAME_SITE || 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  addresses: user.addresses,
  subscribedToOffers: user.subscribedToOffers,
  isActive: user.isActive,
});

const establishSession = (res, user) => {
  res.cookie('aurenza_session', generateToken(user._id, user.tokenVersion || 0), cookieOptions());
};

const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone, subscribedToOffers } = req.body || {};
  if (
    !name ||
    !String(name).trim() ||
    !email ||
    !/^\S+@\S+\.\S+$/.test(String(email)) ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    return res.status(400).json({
      success: false,
      message: 'Provide a name, valid email, and password of at least 8 characters.',
    });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  }
  const user = await User.create({
    name: String(name).trim().slice(0, 120),
    email: normalizedEmail,
    password,
    phone,
    subscribedToOffers: subscribedToOffers === true,
    role: 'customer',
  });
  establishSession(res, user);
  Promise.resolve(
    sendEmail({
      to: user.email,
      subject: 'Welcome to Aurenza',
      type: 'auth',
      html: wrapAtelierEmail({
        eyebrow: 'WELCOME TO AURENZA',
        title: `Welcome, ${user.name}`,
        bodyHtml: '<p>Your AURENZA atelier account is ready. Track orders, curate wishlists, and save delivery details in PKR.</p>',
      }),
    })
  ).catch(() => {});
  res.status(201).json(publicUser(user));
});

const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const clientIp = req.ip || req.socket?.remoteAddress || '';

  const throttle = checkLoginThrottle(normalizedEmail, clientIp);
  if (throttle.locked) {
    return res.status(429).json({
      success: false,
      message: `Too many failed sign-in attempts. Locked for ${Math.ceil(throttle.retryAfterSec / 60)} minute(s).`,
    });
  }

  if (!isDbReady()) {
    const offlineAdmin = verifyOfflineAdminCredentials(normalizedEmail, password);
    if (!offlineAdmin) {
      const failState = recordFailedLogin(normalizedEmail, clientIp);
      await recordAuditSafe({
        actorRole: 'system',
        action: failState.justLocked ? 'security.lockout' : 'security.login_failed',
        resourceType: 'Security',
        summary: `Failed sign-in attempt for ${normalizedEmail}`,
        ip: clientIp,
      });
      if (failState.justLocked) {
        await createNotificationSafe({
          audience: 'admin',
          title: 'Security Lockout Triggered',
          message: `Repeated failed sign-in attempts locked ${normalizedEmail} from ${clientIp || 'unknown IP'}.`,
          type: 'system',
          link: '/admin/operations?tab=security',
        });
      }
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    clearLoginFailures(normalizedEmail, clientIp);
    establishSession(res, { _id: offlineAdmin._id, tokenVersion: getOfflineTokenVersion() });
    await recordAuditSafe({
      actor: offlineAdmin._id,
      actorRole: 'admin',
      action: 'auth.login',
      resourceType: 'User',
      resourceId: offlineAdmin._id,
      summary: `Administrator ${offlineAdmin.email} signed in.`,
      ip: clientIp,
    });
    return res.json(publicUser(offlineAdmin));
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user || !user.isActive || !(await user.matchPassword(password))) {
    const failState = recordFailedLogin(normalizedEmail, clientIp);
    await recordAuditSafe({
      actorRole: 'system',
      action: failState.justLocked ? 'security.lockout' : 'security.login_failed',
      resourceType: 'Security',
      summary: `Failed sign-in attempt for ${normalizedEmail}`,
      ip: clientIp,
    });
    if (failState.justLocked) {
      await createNotificationSafe({
        audience: 'admin',
        title: 'Security Lockout Triggered',
        message: `Repeated failed sign-in attempts locked ${normalizedEmail} from ${clientIp || 'unknown IP'}.`,
        type: 'system',
        link: '/admin/operations?tab=security',
      });
    }
    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  }

  clearLoginFailures(normalizedEmail, clientIp);
  establishSession(res, user);
  if (['admin', 'staff'].includes(user.role)) {
    await recordAuditSafe({
      actor: user._id,
      actorRole: user.role,
      action: 'auth.login',
      resourceType: 'User',
      resourceId: String(user._id),
      summary: `${user.role} ${user.email} signed in.`,
      ip: clientIp,
    });
  }
  res.json(publicUser(user));
});

const getAdminBootstrapStatus = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    return res.json({
      needsBootstrap: needsOfflineBootstrap(),
      envConfigured: hasEnvConfiguredAdmin(),
      mode: 'offline',
    });
  }
  const adminCount = await User.countDocuments({ role: 'admin' });
  const envConfigured = hasEnvConfiguredAdmin();
  return res.json({
    needsBootstrap: adminCount === 0 && !envConfigured,
    envConfigured,
    mode: 'database',
  });
});

const bootstrapAdmin = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    !/^\S+@\S+\.\S+$/.test(email.trim()) ||
    typeof password !== 'string' ||
    password.length < 12
  ) {
    return res.status(400).json({
      success: false,
      message: 'Provide your name, valid admin email, and a strong password of at least 12 characters.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = name.trim().slice(0, 120);

  if (!isDbReady()) {
    const claimed = claimOfflineAdmin({ name: cleanName, email: normalizedEmail, password });
    establishSession(res, { _id: claimed._id, tokenVersion: getOfflineTokenVersion() });
    await recordAuditSafe({
      actor: claimed._id,
      actorRole: 'admin',
      action: 'security.admin_claimed',
      resourceType: 'Security',
      summary: `First-run admin account claimed by ${normalizedEmail}.`,
      ip: req.ip,
    });
    return res.status(201).json(publicUser(claimed));
  }

  if (hasEnvConfiguredAdmin() || (await User.countDocuments({ role: 'admin' })) > 0) {
    return res.status(403).json({
      success: false,
      message: 'An administrator account has already been initialized.',
    });
  }

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists.',
    });
  }

  const adminUser = await User.create({
    name: cleanName,
    email: normalizedEmail,
    password,
    role: 'admin',
    isActive: true,
    subscribedToOffers: false,
  });

  establishSession(res, adminUser);
  await recordAuditSafe({
    actor: adminUser._id,
    actorRole: 'admin',
    action: 'security.admin_claimed',
    resourceType: 'Security',
    resourceId: String(adminUser._id),
    summary: `First-run admin account claimed by ${normalizedEmail}.`,
    ip: req.ip,
  });

  return res.status(201).json(publicUser(adminUser));
});

const revokeAllSessions = asyncHandler(async (req, res) => {
  if (!isDbReady() && req.user._id === 'offline-admin') {
    revokeOfflineAdminSessions();
    res.clearCookie('aurenza_session', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SAME_SITE === 'none',
      sameSite: process.env.COOKIE_SAME_SITE || 'lax',
      path: '/',
    });
    await recordAuditSafe({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'security.sessions_revoked',
      resourceType: 'Security',
      summary: 'Administrator revoked all active sessions.',
      ip: req.ip,
    });
    return res.json({ success: true, message: 'All active sessions revoked. Please sign in again.' });
  }

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ success: false, message: 'Account not found.' });
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save({ validateBeforeSave: false });
  res.clearCookie('aurenza_session', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SAME_SITE === 'none',
    sameSite: process.env.COOKIE_SAME_SITE || 'lax',
    path: '/',
  });
  await recordAuditSafe({
    actor: user._id,
    actorRole: user.role,
    action: 'security.sessions_revoked',
    resourceType: 'User',
    resourceId: String(user._id),
    summary: `Revoked all active sessions for ${user.email}.`,
    ip: req.ip,
  });
  return res.json({ success: true, message: 'All active sessions revoked. Please sign in again.' });
});

const logoutUser = asyncHandler(async (req, res) => {
  res.clearCookie('aurenza_session', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SAME_SITE === 'none',
    sameSite: process.env.COOKIE_SAME_SITE || 'lax',
    path: '/',
  });
  res.json({ message: 'Signed out successfully.' });
});

const requestPasswordReset = asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
  const user = await User.findOne({ email, isActive: true });
  if (user) {
    const raw = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    const base = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
    const link = `${base}/reset-password?token=${raw}&email=${encodeURIComponent(user.email)}`;
    try {
      await sendEmail({
        to: user.email,
        subject: 'Reset your Aurenza password',
        type: 'auth',
        html: wrapAtelierEmail({
          eyebrow: 'PASSWORD RESET',
          title: 'Reset your password',
          bodyHtml: '<p>A password reset was requested for your AURENZA account. This link expires in 30 minutes.</p>',
          ctaLabel: 'Reset Password',
          ctaUrl: link,
        }),
      });
    } catch (e) {
      console.error('[Password reset email] delivery failed:', e.message);
    }
  }
  res.json({ message: 'If an active account exists for that email, password reset instructions will be sent.' });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { email, token, password } = req.body || {};
  if (
    typeof email !== 'string' ||
    typeof token !== 'string' ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    return res.status(400).json({
      message: 'Valid reset details and a password of at least 8 characters are required.',
    });
  }
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    email: email.trim().toLowerCase(),
    passwordResetTokenHash: hash,
    passwordResetExpiresAt: { $gt: new Date() },
    isActive: true,
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  if (!user) return res.status(400).json({ message: 'This password reset link is invalid or expired.' });
  user.password = password;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();
  res.json({ message: 'Password reset successfully. You can now sign in.' });
});

const getMe = asyncHandler(async (req, res) => {
  if (!isDbReady() && req.user?._id === 'offline-admin') {
    return res.json({ ...publicUser(req.user), wishlistIds: [] });
  }
  const wishlist = await Wishlist.findOne({ user: req.user._id });
  const wishlistIds = (wishlist?.products || []).map((id) => String(id));
  res.json({ ...publicUser(req.user), wishlistIds });
});

const getSession = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.json({ authenticated: false, user: null });
  }
  if (!isDbReady() && req.user._id === 'offline-admin') {
    return res.json({ authenticated: true, user: { ...publicUser(req.user), wishlistIds: [] } });
  }
  const wishlist = await Wishlist.findOne({ user: req.user._id });
  const wishlistIds = (wishlist?.products || []).map((id) => String(id));
  return res.json({ authenticated: true, user: { ...publicUser(req.user), wishlistIds } });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
  const { name, phone, subscribedToOffers, addresses } = req.body || {};
  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
    }
    user.name = name.trim().slice(0, 120);
  }
  if (phone !== undefined) user.phone = String(phone).trim().slice(0, 40);
  if (subscribedToOffers !== undefined) user.subscribedToOffers = Boolean(subscribedToOffers);
  if (addresses !== undefined) {
    if (!Array.isArray(addresses) || addresses.length > 20) {
      return res.status(400).json({ success: false, message: 'Addresses must be a list of at most 20 entries.' });
    }
    const fields = ['label', 'fullName', 'phone', 'street', 'city', 'province', 'postalCode', 'isDefault'];
    const normalized = addresses.map((a) => {
      if (!a || typeof a !== 'object') {
        throw Object.assign(new Error('Each address must be an object.'), { status: 400 });
      }
      const entry = Object.fromEntries(fields.filter((k) => a[k] !== undefined).map((k) => [k, a[k]]));
      for (const k of ['fullName', 'phone', 'street', 'city']) {
        if (typeof entry[k] !== 'string' || !entry[k].trim()) {
          throw Object.assign(new Error(`Address ${k} is required.`), { status: 400 });
        }
      }
      entry.isDefault = Boolean(entry.isDefault);
      return entry;
    });
    let defaultSeen = false;
    user.addresses = normalized.map((a) => {
      if (a.isDefault && !defaultSeen) {
        defaultSeen = true;
        return a;
      }
      return { ...a, isDefault: false };
    });
    if (user.addresses.length && !defaultSeen) user.addresses[0].isDefault = true;
  }
  await user.save();
  res.json(publicUser(user));
});

module.exports = {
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
};
