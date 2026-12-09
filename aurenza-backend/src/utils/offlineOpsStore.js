const { v4: uuidv4 } = require('uuid');
const Notification = require('../models/Notification');
const EmailLog = require('../models/EmailLog');
const NewsletterSubscriber = require('../models/NewsletterSubscriber');
const AuditLog = require('../models/AuditLog');
const { isDbReady } = require('./offlineCatalog');

const offlineNotifications = [
  {
    _id: 'notif-seed-1',
    audience: 'admin',
    title: 'AURENZA Security Active',
    message: 'CORS lock, brute-force protection, and strict PKR enforcement are active.',
    type: 'system',
    link: '/admin/operations?tab=security',
    readAt: null,
    createdAt: new Date().toISOString(),
  },
];

const offlineEmailLogs = [];
const offlineNewsletterSubscribers = new Map([
  [
    'zoya.collector@aurenza.pk',
    {
      _id: 'nl-seed-1',
      email: 'zoya.collector@aurenza.pk',
      name: 'Zoya Qureshi',
      source: 'footer',
      isSubscribed: true,
      createdAt: '2026-02-18T10:00:00.000Z',
    },
  ],
]);
const offlineSecurityLogs = [];

async function createNotificationSafe({ user = null, audience = 'customer', title, message, type = 'system', link = '' }) {
  const payload = {
    user: user || undefined,
    audience,
    title: String(title || 'Notification').slice(0, 160),
    message: String(message || '').slice(0, 2000),
    type,
    link: link ? String(link).slice(0, 300) : undefined,
    readAt: null,
  };

  if (isDbReady()) {
    try {
      return await Notification.create(payload);
    } catch {
      return null;
    }
  }

  const record = {
    _id: `notif-${uuidv4().slice(0, 8)}`,
    ...payload,
    createdAt: new Date().toISOString(),
  };
  offlineNotifications.unshift(record);
  if (offlineNotifications.length > 200) offlineNotifications.length = 200;
  return record;
}

async function listAdminNotificationsSafe({ page = 1, limit = 20 } = {}) {
  if (isDbReady()) {
    const filter = { $or: [{ audience: 'admin' }, { audience: 'all' }] };
    const [items, total, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, readAt: null }),
    ]);
    return { items, total, unread, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  const adminList = offlineNotifications.filter((n) => n.audience === 'admin' || n.audience === 'all');
  const unread = adminList.filter((n) => !n.readAt).length;
  const total = adminList.length;
  const items = adminList.slice((page - 1) * limit, page * limit);
  return { items, total, unread, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

async function markAdminNotificationReadSafe(id) {
  if (isDbReady()) {
    return Notification.findOneAndUpdate(
      { _id: id, $or: [{ audience: 'admin' }, { audience: 'all' }] },
      { $set: { readAt: new Date() } },
      { new: true }
    );
  }
  const found = offlineNotifications.find((n) => String(n._id) === String(id));
  if (!found) return null;
  if (!found.readAt) found.readAt = new Date().toISOString();
  return found;
}

async function markAllAdminNotificationsReadSafe() {
  if (isDbReady()) {
    await Notification.updateMany(
      { $or: [{ audience: 'admin' }, { audience: 'all' }], readAt: null },
      { $set: { readAt: new Date() } }
    );
    return { ok: true };
  }
  const now = new Date().toISOString();
  for (const n of offlineNotifications) {
    if ((n.audience === 'admin' || n.audience === 'all') && !n.readAt) {
      n.readAt = now;
    }
  }
  return { ok: true };
}

async function listCustomerNotificationsSafe(userId, { page = 1, limit = 20 } = {}) {
  if (isDbReady()) {
    const filter = { $or: [{ user: userId }, { audience: 'all' }] };
    const [items, total, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, readAt: null }),
    ]);
    return { items, total, unread, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }
  const list = offlineNotifications.filter(
    (n) => n.audience === 'all' || (n.user && String(n.user) === String(userId))
  );
  const unread = list.filter((n) => !n.readAt).length;
  const total = list.length;
  const items = list.slice((page - 1) * limit, page * limit);
  return { items, total, unread, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

async function markCustomerNotificationReadSafe(id, userId) {
  if (isDbReady()) {
    return Notification.findOneAndUpdate(
      { _id: id, $or: [{ user: userId }, { audience: 'all' }], readAt: null },
      { $set: { readAt: new Date() } },
      { new: true }
    );
  }
  const found = offlineNotifications.find(
    (n) => String(n._id) === String(id) && (n.audience === 'all' || String(n.user) === String(userId))
  );
  if (!found) return null;
  if (!found.readAt) found.readAt = new Date().toISOString();
  return found;
}

async function markAllCustomerNotificationsReadSafe(userId) {
  if (isDbReady()) {
    await Notification.updateMany(
      { $or: [{ user: userId }, { audience: 'all' }], readAt: null },
      { $set: { readAt: new Date() } }
    );
    return { ok: true };
  }
  const now = new Date().toISOString();
  for (const n of offlineNotifications) {
    if ((n.audience === 'all' || String(n.user) === String(userId)) && !n.readAt) {
      n.readAt = now;
    }
  }
  return { ok: true };
}

async function recordEmailLogSafe({ to, recipientCount = 1, subject, type = 'other', status = 'sent', preview = '', errorMessage = '' }) {
  const normalizedTo = Array.isArray(to) ? to.map((item) => String(item || '').trim()).filter(Boolean).join(', ') : String(to || '');
  const entry = {
    to: normalizedTo.slice(0, 320),
    recipientCount: Number(recipientCount) || 1,
    subject: String(subject || '').slice(0, 240),
    type,
    status,
    preview: String(preview || '').slice(0, 400),
    errorMessage: String(errorMessage || '').slice(0, 400),
  };

  if (isDbReady()) {
    try {
      return await EmailLog.create(entry);
    } catch {
      return null;
    }
  }

  const offlineEntry = {
    _id: `eml-${uuidv4().slice(0, 8)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  offlineEmailLogs.unshift(offlineEntry);
  if (offlineEmailLogs.length > 200) offlineEmailLogs.length = 200;
  return offlineEntry;
}

async function listEmailLogsSafe({ page = 1, limit = 30 } = {}) {
  if (isDbReady()) {
    const [items, total] = await Promise.all([
      EmailLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      EmailLog.countDocuments(),
    ]);
    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }
  const total = offlineEmailLogs.length;
  const items = offlineEmailLogs.slice((page - 1) * limit, page * limit);
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

async function recordAuditSafe({ actor = null, actorRole = 'system', action, resourceType = 'Security', resourceId = '', summary = '', ip = '', metadata }) {
  const doc = {
    actor: actor || undefined,
    actorRole,
    action: String(action || 'system.event').slice(0, 120),
    resourceType: String(resourceType || 'System').slice(0, 80),
    resourceId: resourceId ? String(resourceId).slice(0, 160) : undefined,
    summary: String(summary || '').slice(0, 400),
    ip: String(ip || '').slice(0, 80),
    metadata,
  };
  if (isDbReady()) {
    try {
      return await AuditLog.create(doc);
    } catch {
      return null;
    }
  }
  const offline = {
    _id: `aud-${uuidv4().slice(0, 8)}`,
    ...doc,
    actor: actor ? { name: actorRole === 'admin' ? 'Admin' : 'Staff', role: actorRole } : { name: 'System' },
    createdAt: new Date().toISOString(),
  };
  offlineSecurityLogs.unshift(offline);
  if (offlineSecurityLogs.length > 300) offlineSecurityLogs.length = 300;
  return offline;
}

async function listAuditSafe({ actionPrefix = '', page = 1, limit = 40 } = {}) {
  if (isDbReady()) {
    const filter = actionPrefix
      ? { action: { $regex: `^${String(actionPrefix).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` } }
      : {};
    const [items, total] = await Promise.all([
      AuditLog.find(filter).populate('actor', 'name email role').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      AuditLog.countDocuments(filter),
    ]);
    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }
  const list = actionPrefix
    ? offlineSecurityLogs.filter((l) => String(l.action || '').startsWith(actionPrefix))
    : offlineSecurityLogs;
  const total = list.length;
  const items = list.slice((page - 1) * limit, page * limit);
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

async function subscribeNewsletterSafe({ email, name = '', source = 'footer' }) {
  const normalized = String(email || '').trim().toLowerCase();
  if (isDbReady()) {
    const doc = await NewsletterSubscriber.findOneAndUpdate(
      { email: normalized },
      { $set: { isSubscribed: true, source }, $setOnInsert: { name: String(name || '').trim().slice(0, 120) } },
      { upsert: true, new: true }
    );
    return doc;
  }

  const existing = offlineNewsletterSubscribers.get(normalized);
  if (existing) {
    existing.isSubscribed = true;
    if (name) existing.name = String(name).trim().slice(0, 120);
    return existing;
  }
  const entry = {
    _id: `nl-${uuidv4().slice(0, 8)}`,
    email: normalized,
    name: String(name || '').trim().slice(0, 120),
    source,
    isSubscribed: true,
    createdAt: new Date().toISOString(),
  };
  offlineNewsletterSubscribers.set(normalized, entry);
  return entry;
}

async function listNewsletterSubscribersSafe({ page = 1, limit = 50 } = {}) {
  if (isDbReady()) {
    const [items, total] = await Promise.all([
      NewsletterSubscriber.find({ isSubscribed: true }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      NewsletterSubscriber.countDocuments({ isSubscribed: true }),
    ]);
    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }
  const all = Array.from(offlineNewsletterSubscribers.values())
    .filter((s) => s.isSubscribed)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const total = all.length;
  const items = all.slice((page - 1) * limit, page * limit);
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

async function unsubscribeNewsletterSafe(id) {
  if (isDbReady()) {
    return NewsletterSubscriber.findByIdAndUpdate(id, { $set: { isSubscribed: false } }, { new: true });
  }
  for (const entry of offlineNewsletterSubscribers.values()) {
    if (String(entry._id) === String(id)) {
      entry.isSubscribed = false;
      return entry;
    }
  }
  return null;
}

module.exports = {
  createNotificationSafe,
  listAdminNotificationsSafe,
  markAdminNotificationReadSafe,
  markAllAdminNotificationsReadSafe,
  listCustomerNotificationsSafe,
  markCustomerNotificationReadSafe,
  markAllCustomerNotificationsReadSafe,
  recordEmailLogSafe,
  listEmailLogsSafe,
  recordAuditSafe,
  listAuditSafe,
  subscribeNewsletterSafe,
  listNewsletterSubscribersSafe,
  unsubscribeNewsletterSafe,
  offlineNotifications,
  offlineEmailLogs,
  offlineNewsletterSubscribers,
};
