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

test('frontend HTML is never stale-cached and missing CSS/JS assets return 404 instead of HTML', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const http = require('node:http');
  const distIndex = path.resolve(__dirname, '../../aurenza-frontend/dist/index.html');
  if (!fs.existsSync(distIndex)) return;

  const app = require('../src/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const rootRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(rootRes.status, 200);
    assert.match(rootRes.headers.get('cache-control') || '', /no-store/);
    assert.match(rootRes.headers.get('content-type') || '', /text\/html/);

    const missingCssRes = await fetch(`http://127.0.0.1:${port}/assets/nonexistent-stale.css`);
    assert.equal(missingCssRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('order confirmation HMAC tokens verify valid order/contact and reject tampered, mismatched, or expired tokens', () => {
  const {
    createOrderConfirmToken,
    verifyOrderConfirmToken,
    parseWhatsappConfirmMessage,
    timingSafeMatch,
  } = require('../src/utils/orderConfirmTokens');

  const secret = 'test-hmac-key-32-chars-minimum-length';
  const now = 1_750_000_000_000;
  const token = createOrderConfirmToken({
    orderNumber: 'AUR-998877-ABCD',
    contact: 'Ayesha@Example.com',
    ttlMs: 3600 * 1000,
    now,
    secret,
  });

  const ok = verifyOrderConfirmToken({
    token,
    expectedOrderNumber: 'AUR-998877-ABCD',
    expectedContacts: ['ayesha@example.com'],
    now: now + 10_000,
    secret,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.orderNumber, 'AUR-998877-ABCD');

  const wrongOrder = verifyOrderConfirmToken({
    token,
    expectedOrderNumber: 'AUR-000000-WXYZ',
    expectedContacts: ['ayesha@example.com'],
    now: now + 10_000,
    secret,
  });
  assert.equal(wrongOrder.valid, false);

  const expired = verifyOrderConfirmToken({
    token,
    expectedOrderNumber: 'AUR-998877-ABCD',
    now: now + 7200 * 1000,
    secret,
  });
  assert.equal(expired.valid, false);

  const tampered = `${token.slice(0, -4)}zzzz`;
  assert.equal(
    verifyOrderConfirmToken({
      token: tampered,
      expectedOrderNumber: 'AUR-998877-ABCD',
      now: now + 10_000,
      secret,
    }).valid,
    false
  );

  assert.equal(parseWhatsappConfirmMessage('CONFIRM ORDER AUR-998877-ABCD please'), 'AUR-998877-ABCD');
  assert.equal(parseWhatsappConfirmMessage('confirm aur-260301-demo'), 'AUR-260301-DEMO');
  assert.equal(parseWhatsappConfirmMessage('hello how much'), null);
  assert.equal(timingSafeMatch('abc123', 'abc123'), true);
  assert.equal(timingSafeMatch('abc123', 'abc124'), false);
});

test('buildOrderConfirmationEmail includes primary Confirm My Order CTA and WhatsApp confirmation prompt', () => {
  const html = buildOrderConfirmationEmail({
    order: {
      orderNumber: 'AUR-112233-CONF',
      paymentMethod: 'cod',
      giftPackaging: 'cotton_pouch',
      shippingPrice: 0,
      discountAmount: 0,
      totalPrice: 9500,
      guestInfo: { name: 'Hira', email: 'hira@example.com', phone: '03001234567' },
      items: [{ name: 'Solstice Medallion Pendant', price: 9500, quantity: 1 }],
    },
    customerName: 'Hira',
    confirmUrl: 'http://localhost:3000/track-order?order=AUR-112233-CONF&confirmToken=signed-tok',
  });

  assert.equal(html.includes('Confirm My Order'), true);
  assert.equal(html.includes('confirmToken=signed-tok'), true);
  assert.equal(html.includes('Awaiting Confirmation'), true);
  assert.equal(html.includes('Confirm via WhatsApp'), true);
});

test('guest order starts pending and confirms via signed email token or authenticated WhatsApp webhook', async () => {
  const http = require('node:http');
  const app = require('../src/server');
  const { PRODUCTS } = require('../src/utils/offlineCatalog');
  const { createOrderConfirmToken } = require('../src/utils/orderConfirmTokens');
  process.env.WHATSAPP_WEBHOOK_SECRET = 'wa-webhook-test-secret-key';

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const prod = PRODUCTS[0];
    const guestRes = await fetch(`${baseUrl}/api/v1/orders/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: prod._id, quantity: 1, variantSku: prod.variants?.[0]?.sku }],
        shippingAddress: {
          fullName: 'Zainab Tariq',
          phone: '03009876543',
          street: '22-C Model Town',
          city: 'Lahore',
        },
        paymentMethod: 'cod',
        guestName: 'Zainab Tariq',
        guestEmail: 'zainab@example.com',
        guestPhone: '03009876543',
      }),
    });
    assert.equal(guestRes.status, 201);
    const createdOrder = await guestRes.json();
    assert.equal(createdOrder.orderStatus, 'pending');
    assert.equal(createdOrder.confirmationChannel, 'none');

    // Invalid token rejected
    const badConfirm = await fetch(`${baseUrl}/api/v1/orders/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: createdOrder.orderNumber, token: 'tampered.sig' }),
    });
    assert.equal(badConfirm.status, 403);

    // Valid signed email token confirms order
    const validToken = createOrderConfirmToken({
      orderNumber: createdOrder.orderNumber,
      contact: 'zainab@example.com',
    });
    const okConfirm = await fetch(`${baseUrl}/api/v1/orders/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: createdOrder.orderNumber, token: validToken }),
    });
    assert.equal(okConfirm.status, 200);
    const confirmedBody = await okConfirm.json();
    assert.equal(confirmedBody.order.orderStatus, 'confirmed');
    assert.equal(confirmedBody.order.confirmationChannel, 'email_button');

    // Second order confirmed via WhatsApp webhook
    const waOrderRes = await fetch(`${baseUrl}/api/v1/orders/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: prod._id, quantity: 1, variantSku: prod.variants?.[0]?.sku }],
        shippingAddress: {
          fullName: 'Sara Ali',
          phone: '03211112233',
          street: '5-A DHA Phase 5',
          city: 'Lahore',
        },
        paymentMethod: 'cod',
        guestName: 'Sara Ali',
        guestEmail: 'sara@example.com',
        guestPhone: '03211112233',
      }),
    });
    const waOrder = await waOrderRes.json();
    assert.equal(waOrder.orderStatus, 'pending');

    const unauthWa = await fetch(`${baseUrl}/api/v1/orders/whatsapp-confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webhook-Secret': 'wrong' },
      body: JSON.stringify({ message: `CONFIRM ${waOrder.orderNumber}` }),
    });
    assert.equal(unauthWa.status, 401);

    const okWa = await fetch(`${baseUrl}/api/v1/orders/whatsapp-confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': process.env.WHATSAPP_WEBHOOK_SECRET,
      },
      body: JSON.stringify({ message: `CONFIRM ORDER ${waOrder.orderNumber}` }),
    });
    assert.equal(okWa.status, 200);
    const waConfirmed = await okWa.json();
    assert.equal(waConfirmed.order.orderStatus, 'confirmed');
    assert.equal(waConfirmed.order.confirmationChannel, 'whatsapp');
  } finally {
    delete process.env.WHATSAPP_WEBHOOK_SECRET;
    await new Promise((resolve) => server.close(resolve));
  }
});




