const test = require('node:test');
const assert = require('node:assert/strict');
const {
  escapeHtml,
  sanitizeInput,
  isSafeUrl,
  checkLoginThrottle,
  recordFailedLogin,
  clearLoginFailures,
  _resetLoginThrottle,
  MAX_FAILED_LOGIN_ATTEMPTS,
} = require('../src/utils/securityHelpers');
const { sanitizeStoreConfigPatch, DEFAULT_STORE_CONFIG } = require('../src/utils/storeConfig');
const { buildOrderConfirmationEmail, buildOfferBroadcastEmail } = require('../src/utils/emailTemplates');

test('sanitizeInput strips MongoDB $ operators, prototype keys, and null bytes recursively', () => {
  const payload = {
    email: 'client@example.com\0',
    $gt: '',
    nested: {
      $where: '1===1',
      ok: 'safe\0value',
      __proto__: { polluted: true },
      constructor: { prototype: { hacked: true } },
    },
    items: [{ $ne: null, qty: 2 }],
  };

  const cleaned = sanitizeInput(payload);
  assert.equal(cleaned.email, 'client@example.com');
  assert.equal('$gt' in cleaned, false);
  assert.equal('$where' in cleaned.nested, false);
  assert.equal(cleaned.nested.ok, 'safevalue');
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.nested, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.nested, 'constructor'), false);
  assert.equal(({}).polluted, undefined);
  assert.deepEqual(cleaned.items, [{ qty: 2 }]);
});

test('isSafeUrl blocks javascript:, protocol-relative, and loopback SSRF hosts', () => {
  assert.equal(isSafeUrl('https://instagram.com/aurenza.pk'), true);
  assert.equal(isSafeUrl('/collections'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('//evil.example.com'), false);
  assert.equal(isSafeUrl('http://127.0.0.1:8080/admin'), false);
  assert.equal(isSafeUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafeUrl('http://localhost:3000'), false);
});

test('brute-force throttle locks after 6 failures and clears on success', () => {
  _resetLoginThrottle();
  const email = 'admin@aurenza.pk';
  const ip = '203.0.113.10';
  const baseTime = 1_700_000_000_000;

  for (let i = 1; i < MAX_FAILED_LOGIN_ATTEMPTS; i += 1) {
    const res = recordFailedLogin(email, ip, baseTime + i * 1000);
    assert.equal(res.locked, false);
  }

  const locked = recordFailedLogin(email, ip, baseTime + 7000);
  assert.equal(locked.locked, true);
  assert.equal(locked.justLocked, true);
  assert.equal(checkLoginThrottle(email, ip, baseTime + 8000).locked, true);

  clearLoginFailures(email, ip);
  assert.equal(checkLoginThrottle(email, ip, baseTime + 9000).locked, false);
});

test('sanitizeStoreConfigPatch validates numeric bounds, booleans, and safe social URLs', () => {
  const patch = sanitizeStoreConfigPatch({
    announcementActive: 'true',
    freeShippingThreshold: -500,
    standardShippingFee: 350,
    cedarBoxFee: 999999,
    heroTitle: 'Handcrafted *gold* heirloom',
    instagramUrl: 'https://instagram.com/aurenza',
    facebookUrl: 'javascript:alert(1)',
    tiktokUrl: 'http://127.0.0.1/internal',
  });

  assert.equal(patch.announcementActive, true);
  assert.equal(patch.freeShippingThreshold, undefined);
  assert.equal(patch.standardShippingFee, 350);
  assert.equal(patch.cedarBoxFee, undefined);
  assert.equal(patch.heroTitle, 'Handcrafted *gold* heirloom');
  assert.equal(patch.instagramUrl, 'https://instagram.com/aurenza');
  assert.equal(patch.facebookUrl, '');
  assert.equal(patch.tiktokUrl, '');
  assert.equal(DEFAULT_STORE_CONFIG.freeShippingThreshold, 8000);
});

test('email templates escape XSS payloads and format PKR totals safely', () => {
  const orderHtml = buildOrderConfirmationEmail({
    order: {
      orderNumber: 'AUR-2026-0099',
      paymentMethod: 'cod',
      giftPackaging: 'cedar_box',
      shippingPrice: 0,
      discountAmount: 500,
      couponCode: '<img src=x onerror=alert(1)>',
      totalPrice: 7500,
      guestInfo: { name: '<script>alert(1)</script>', email: 'client@example.com' },
      items: [{ name: 'Polki Drop <b onmouseover=alert(1)>', price: 8000, quantity: 1 }],
    },
    customerName: '<script>alert(1)</script>',
  });

  assert.equal(orderHtml.includes('<script>alert(1)</script>'), false);
  assert.equal(orderHtml.includes('<img src=x onerror=alert(1)>'), false);
  assert.equal(orderHtml.includes('AUR-2026-0099'), true);
  assert.equal(orderHtml.includes('Rs. 7,500'), true);

  const offerHtml = buildOfferBroadcastEmail({
    subject: 'Eid Atelier',
    headline: 'Eid Privé <script>x()</script>',
    message: 'Enjoy 15% off today.\nLimited batch.',
    couponCode: 'AURENZA15',
    ctaUrl: 'javascript:alert(1)',
    ctaLabel: 'Shop Now',
  });

  assert.equal(offerHtml.includes('<script>x()</script>'), false);
  assert.equal(offerHtml.includes('javascript:alert(1)'), false);
  assert.equal(offerHtml.includes('AURENZA15'), true);
});

test('recordEmailLogSafe normalizes recipients and returns outbox entries via listEmailLogsSafe', async () => {
  const { recordEmailLogSafe, listEmailLogsSafe } = require('../src/utils/offlineOpsStore');
  await recordEmailLogSafe({
    to: ['vip1@example.com', 'vip2@example.com'],
    recipientCount: 2,
    subject: 'Eid Privé Release',
    type: 'offer_broadcast',
    status: 'logged_no_smtp',
    preview: 'Enjoy 15% off today with AURENZA15',
  });

  const outbox = await listEmailLogsSafe({ page: 1, limit: 10 });
  assert.equal(outbox.items.length >= 1, true);
  assert.equal(outbox.items[0].to, 'vip1@example.com, vip2@example.com');
  assert.equal(outbox.items[0].preview, 'Enjoy 15% off today with AURENZA15');
  assert.equal(outbox.items[0].recipientCount, 2);
});

