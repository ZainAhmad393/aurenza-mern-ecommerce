const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { sendEmail } = require('../utils/sendEmail');
const crypto = require('crypto');

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SAME_SITE === 'none',
  sameSite: process.env.COOKIE_SAME_SITE || 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});
const publicUser = (user) => ({ _id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone, addresses: user.addresses, subscribedToOffers: user.subscribedToOffers, isActive: user.isActive });
const establishSession = (res, user) => {
  res.cookie('aurenza_session', generateToken(user._id, user.tokenVersion || 0), cookieOptions());
};

const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone, subscribedToOffers } = req.body || {};
  if (!name || !String(name).trim() || !email || !/^\S+@\S+\.\S+$/.test(String(email)) || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ success: false, message: 'Provide a name, valid email, and password of at least 8 characters.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  // Never accept a role from public registration.
  const user = await User.create({ name: String(name).trim().slice(0, 120), email: normalizedEmail, password, phone, subscribedToOffers: subscribedToOffers === true, role: 'customer' });
  establishSession(res, user);
  Promise.resolve(sendEmail({ to: user.email, subject: 'Welcome to Aurenza', html: `<h2>Welcome to Aurenza, ${user.name.replace(/[<>]/g, '')}!</h2><p>Thank you for joining Aurenza.</p>` })).catch(() => {});
  res.status(201).json(publicUser(user));
});

const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ success: false, message: 'Email and password are required.' });
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !user.isActive || !(await user.matchPassword(password))) return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  establishSession(res, user);
  res.json(publicUser(user));
});

const logoutUser = asyncHandler(async (req, res) => {
  res.clearCookie('aurenza_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SAME_SITE === 'none', sameSite: process.env.COOKIE_SAME_SITE || 'lax', path: '/' });
  res.json({ message: 'Signed out successfully.' });
});

const requestPasswordReset = asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
  const user = await User.findOne({ email, isActive: true });
  // Always return the same response so this endpoint does not disclose account existence.
  if (user) {
    const raw = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    const base = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const link = `${base}/reset-password?token=${raw}&email=${encodeURIComponent(user.email)}`;
    try { await sendEmail({ to: user.email, subject: 'Reset your Aurenza password', html: `<p>A password reset was requested for your Aurenza account.</p><p><a href="${link}">Reset password</a></p><p>This link expires in 30 minutes. If you did not request it, ignore this email.</p>` }); }
    catch (e) { console.error('[Password reset email] delivery failed:', e.message); }
  }
  res.json({ message: 'If an active account exists for that email, password reset instructions will be sent.' });
});
const resetPassword = asyncHandler(async (req, res) => {
  const { email, token, password } = req.body || {};
  if (typeof email !== 'string' || typeof token !== 'string' || typeof password !== 'string' || password.length < 8) return res.status(400).json({ message: 'Valid reset details and a password of at least 8 characters are required.' });
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({ email: email.trim().toLowerCase(), passwordResetTokenHash: hash, passwordResetExpiresAt: { $gt: new Date() }, isActive: true }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  if (!user) return res.status(400).json({ message: 'This password reset link is invalid or expired.' });
  user.password = password; user.tokenVersion = (user.tokenVersion || 0) + 1; user.passwordResetTokenHash = undefined; user.passwordResetExpiresAt = undefined; await user.save();
  res.json({ message: 'Password reset successfully. You can now sign in.' });
});

const Wishlist = require('../models/Wishlist');

const getMe = asyncHandler(async (req, res) => {
  const wishlist = await Wishlist.findOne({ user: req.user._id });
  const wishlistIds = (wishlist?.products || []).map((id) => String(id));
  res.json({ ...publicUser(req.user), wishlistIds });
});
const getSession = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.json({ authenticated: false, user: null });
  }
  const wishlist = await Wishlist.findOne({ user: req.user._id });
  const wishlistIds = (wishlist?.products || []).map((id) => String(id));
  return res.json({ authenticated: true, user: { ...publicUser(req.user), wishlistIds } });
});
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
  const { name, phone, subscribedToOffers, addresses } = req.body || {};
  if (name !== undefined) { if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ success: false, message: 'Name cannot be empty.' }); user.name = name.trim().slice(0, 120); }
  if (phone !== undefined) user.phone = String(phone).trim().slice(0, 40);
  if (subscribedToOffers !== undefined) user.subscribedToOffers = Boolean(subscribedToOffers);
  if (addresses !== undefined) {
    if (!Array.isArray(addresses) || addresses.length > 20) return res.status(400).json({ success: false, message: 'Addresses must be a list of at most 20 entries.' });
    const fields = ['label','fullName','phone','street','city','province','postalCode','isDefault'];
    const normalized = addresses.map((a) => { if (!a || typeof a !== 'object') throw Object.assign(new Error('Each address must be an object.'), { status: 400 }); const entry = Object.fromEntries(fields.filter((k) => a[k] !== undefined).map((k) => [k, a[k]])); for (const k of ['fullName','phone','street','city']) if (typeof entry[k] !== 'string' || !entry[k].trim()) throw Object.assign(new Error(`Address ${k} is required.`), { status: 400 }); entry.isDefault = Boolean(entry.isDefault); return entry; });
    let defaultSeen = false; user.addresses = normalized.map((a, i) => { if (a.isDefault && !defaultSeen) { defaultSeen = true; return a; } return { ...a, isDefault: false }; }); if (user.addresses.length && !defaultSeen) user.addresses[0].isDefault = true;
  }
  await user.save();
  res.json(publicUser(user));
});
module.exports = { registerUser, loginUser, logoutUser, getMe, getSession, updateProfile, requestPasswordReset, resetPassword };
