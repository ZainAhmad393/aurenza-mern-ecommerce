const crypto = require('crypto');

let claimedAdmin = null;
let offlineTokenVersion = 1;

function scryptHash(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function timingEqualStrings(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hasEnvConfiguredAdmin() {
  return Boolean(
    process.env.ADMIN_EMAIL &&
    process.env.ADMIN_PASSWORD &&
    String(process.env.ADMIN_PASSWORD).length >= 8
  );
}

function needsOfflineBootstrap() {
  return !hasEnvConfiguredAdmin() && !claimedAdmin;
}

function claimOfflineAdmin({ name, email, password }) {
  if (!needsOfflineBootstrap()) {
    throw Object.assign(new Error('An administrator account has already been initialized.'), { status: 403 });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  claimedAdmin = {
    _id: 'offline-admin',
    name: String(name || 'Studio Administrator').trim().slice(0, 120),
    email: String(email).trim().toLowerCase(),
    salt,
    passwordHash: scryptHash(password, salt),
    role: 'admin',
    permissions: [],
    isActive: true,
    subscribedToOffers: false,
    addresses: [],
  };
  return getOfflineAdminPublic();
}

function verifyOfflineAdminCredentials(email, password) {
  const normalized = String(email || '').trim().toLowerCase();
  if (hasEnvConfiguredAdmin()) {
    const envEmail = String(process.env.ADMIN_EMAIL).trim().toLowerCase();
    const okEmail = timingEqualStrings(normalized, envEmail);
    const okPass = timingEqualStrings(String(password || ''), String(process.env.ADMIN_PASSWORD));
    if (okEmail && okPass) {
      return {
        _id: 'offline-admin',
        name: process.env.ADMIN_NAME || 'Studio Administrator',
        email: envEmail,
        role: 'admin',
        permissions: [],
        isActive: true,
        subscribedToOffers: false,
        addresses: [],
      };
    }
  }

  if (claimedAdmin && timingEqualStrings(normalized, claimedAdmin.email)) {
    const candidateHash = scryptHash(password, claimedAdmin.salt);
    if (timingEqualStrings(candidateHash, claimedAdmin.passwordHash)) {
      return getOfflineAdminPublic();
    }
  }

  return null;
}

function getOfflineAdminPublic() {
  if (claimedAdmin) {
    return {
      _id: claimedAdmin._id,
      name: claimedAdmin.name,
      email: claimedAdmin.email,
      role: 'admin',
      permissions: [],
      isActive: true,
      subscribedToOffers: false,
      addresses: [],
      tokenVersion: offlineTokenVersion,
    };
  }
  if (hasEnvConfiguredAdmin()) {
    return {
      _id: 'offline-admin',
      name: process.env.ADMIN_NAME || 'Studio Administrator',
      email: String(process.env.ADMIN_EMAIL).trim().toLowerCase(),
      role: 'admin',
      permissions: [],
      isActive: true,
      subscribedToOffers: false,
      addresses: [],
      tokenVersion: offlineTokenVersion,
    };
  }
  return null;
}

function getOfflineTokenVersion() {
  return offlineTokenVersion;
}

function revokeOfflineAdminSessions() {
  offlineTokenVersion += 1;
  return offlineTokenVersion;
}

module.exports = {
  hasEnvConfiguredAdmin,
  needsOfflineBootstrap,
  claimOfflineAdmin,
  verifyOfflineAdminCredentials,
  getOfflineAdminPublic,
  getOfflineTokenVersion,
  revokeOfflineAdminSessions,
};
