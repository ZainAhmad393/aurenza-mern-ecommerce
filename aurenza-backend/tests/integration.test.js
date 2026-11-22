const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('crypto');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.PORT = '0';
process.env.JWT_SECRET = 'aurenza_test_super_secure_jwt_secret_key_minimum_32_chars';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27018/aurenza_test';
process.env.EASYPAISA_STORE_ID = 'test_store_123';
process.env.EASYPAISA_HASH_KEY = 'test_easypaisa_secret_hash_key_12345';
process.env.JAZZCASH_MERCHANT_ID = 'test_jazz_123';
process.env.JAZZCASH_INTEGRITY_SALT = 'test_jazzcash_salt_key_12345';
process.env.CLIENT_URL = 'http://localhost:5173';

const app = require('../src/server');
const { _resetBuckets } = require('../src/middleware/rateLimit');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Category = require('../src/models/Category');
const Cart = require('../src/models/Cart');
const Order = require('../src/models/Order');
const Coupon = require('../src/models/Coupon');
const Wishlist = require('../src/models/Wishlist');
const SupportTicket = require('../src/models/SupportTicket');
const AuditLog = require('../src/models/AuditLog');
const InventoryMovement = require('../src/models/InventoryMovement');
const Review = require('../src/models/Review');

let server;
let baseUrl;

async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
  });
  let data;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = await res.text();
  }
  return { status: res.status, headers: res.headers, data };
}

function extractCookie(headers) {
  const cookieHeader = headers.get('set-cookie');
  if (!cookieHeader) return '';
  const match = cookieHeader.match(/aurenza_session=([^;]+)/);
  return match ? `aurenza_session=${match[1]}` : '';
}

test.before(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI);
  }
  // Clear any leftover test data
  const collections = Object.values(mongoose.connection.collections);
  for (const collection of collections) {
    await collection.deleteMany({});
  }

  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  const collections = Object.values(mongoose.connection.collections);
  for (const collection of collections) {
    await collection.deleteMany({});
  }
  await mongoose.disconnect();
});

test.beforeEach(() => {
  _resetBuckets();
});

test.describe('1. Security Headers & Startup', () => {
  test('returns standard security headers on API responses', async () => {
    const res = await request('/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.data.status, 'ok');
  });

  test('rate limiter blocks requests when threshold exceeded', async () => {
    for (let i = 0; i < 10; i++) {
      await request('/api/v1/auth/login', {
        method: 'POST',
        body: { email: 'bad@test.com', password: 'wrongpassword' },
      });
    }
    const blockedRes = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'bad@test.com', password: 'wrongpassword' },
    });
    assert.equal(blockedRes.status, 429);
    assert.equal(blockedRes.data.success, false);
    _resetBuckets();
  });
});

test.describe('2. Authentication & Authorization & Security', () => {
  test('rejects registration with short password (< 8 chars)', async () => {
    const res = await request('/api/v1/auth/register', {
      method: 'POST',
      body: { name: 'Short PW', email: 'short@test.com', password: '123' },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.success, false);
  });

  test('public registration strictly forces customer role even if admin is requested', async () => {
    const res = await request('/api/v1/auth/register', {
      method: 'POST',
      body: { name: 'Sneaky Attacker', email: 'attacker@test.com', password: 'Password123!', role: 'admin' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.role, 'customer');

    const dbUser = await User.findOne({ email: 'attacker@test.com' });
    assert.equal(dbUser.role, 'customer');
  });

  test('login with valid credentials establishes HttpOnly session cookie', async () => {
    const res = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'attacker@test.com', password: 'Password123!' },
    });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie.includes('aurenza_session='));
    assert.ok(setCookie.includes('HttpOnly'));
  });

  test('login with invalid password returns 401', async () => {
    const res = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'attacker@test.com', password: 'IncorrectPassword999!' },
    });
    assert.equal(res.status, 401);
    assert.equal(res.data.success, false);
  });

  test('profile update ignores any attempt to elevate role', async () => {
    const loginRes = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'attacker@test.com', password: 'Password123!' },
    });
    const cookie = extractCookie(loginRes.headers);

    const updateRes = await request('/api/v1/auth/profile', {
      method: 'PUT',
      headers: { Cookie: cookie },
      body: { name: 'Still Customer', role: 'admin' },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.role, 'customer');

    const dbUser = await User.findOne({ email: 'attacker@test.com' });
    assert.equal(dbUser.role, 'customer');
  });

  test('password reset workflow: generate token, verify reset, prevent token reuse', async () => {
    // 1. Request reset
    const reqRes = await request('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: { email: 'attacker@test.com' },
    });
    assert.equal(reqRes.status, 200);

    const userWithToken = await User.findOne({ email: 'attacker@test.com' }).select('+passwordResetTokenHash +passwordResetExpiresAt');
    assert.ok(userWithToken.passwordResetTokenHash);
    assert.ok(userWithToken.passwordResetExpiresAt > new Date());

    // 2. Perform reset using raw token simulation
    const rawToken = 'test-token-simulation-value-32chars';
    const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
    userWithToken.passwordResetTokenHash = hash;
    userWithToken.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await userWithToken.save();

    const resetRes = await request('/api/v1/auth/reset-password', {
      method: 'POST',
      body: { email: 'attacker@test.com', token: rawToken, password: 'BrandNewPassword123!' },
    });
    assert.equal(resetRes.status, 200);

    // 3. Verify old password no longer works
    const oldLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'attacker@test.com', password: 'Password123!' },
    });
    assert.equal(oldLogin.status, 401);

    // 4. Verify new password works
    const newLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'attacker@test.com', password: 'BrandNewPassword123!' },
    });
    assert.equal(newLogin.status, 200);

    // 5. Attempt replay with the same reset token (must fail)
    const replayRes = await request('/api/v1/auth/reset-password', {
      method: 'POST',
      body: { email: 'attacker@test.com', token: rawToken, password: 'AnotherNewPassword123!' },
    });
    assert.equal(replayRes.status, 400);
  });
});

test.describe('3. Catalog, Variants & Inventory', () => {
  let adminCookie;
  let categoryId;
  let productId;

  test.before(async () => {
    // Create admin user directly in DB
    const admin = await User.create({
      name: 'Super Admin',
      email: 'admin@aurenza.com',
      password: 'AdminPassword123!',
      role: 'admin',
    });
    const loginRes = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@aurenza.com', password: 'AdminPassword123!' },
    });
    adminCookie = extractCookie(loginRes.headers);
  });

  test('admin can create category', async () => {
    const res = await request('/api/v1/categories', {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: { name: 'Necklaces & Pendants', description: 'Handcrafted luxury necklaces' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.name, 'Necklaces & Pendants');
    assert.equal(res.data.slug, 'necklaces-pendants');
    categoryId = res.data._id;
  });

  test('admin can create product with variants and initial stock', async () => {
    const res = await request('/api/v1/products', {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: {
        name: 'The Celestia Diamond Pendant',
        description: 'A breathtaking pendant featuring lab-grown diamond in 18k champagne gold.',
        category: categoryId,
        price: 45000,
        stock: 15,
        variants: [
          { sku: 'CEL-DIA-GLD', name: '18k Champagne Gold', price: 45000, stock: 10 },
          { sku: 'CEL-DIA-PLT', name: 'Platinum Finish', price: 48000, stock: 5 },
        ],
        images: ['https://images.unsplash.com/photo-celestia-1.jpg'],
        tags: ['diamond', 'pendant', 'gold'],
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.name, 'The Celestia Diamond Pendant');
    assert.equal(res.data.variants.length, 2);
    productId = res.data._id;
  });

  test('public can query products with search and filtering', async () => {
    const res = await request(`/api/v1/products?q=Celestia&category=${categoryId}`);
    assert.equal(res.status, 200);
    assert.ok(res.data.products.length >= 1);
    assert.equal(res.data.products[0].name, 'The Celestia Diamond Pendant');
  });

  test('non-admin user is rejected from modifying products', async () => {
    const regRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: { name: 'Regular User', email: 'regular@test.com', password: 'Password123!' },
    });
    const regularCookie = extractCookie(regRes.headers);

    const deleteRes = await request(`/api/v1/products/${productId}`, {
      method: 'DELETE',
      headers: { Cookie: regularCookie },
    });
    assert.equal(deleteRes.status, 403);
  });
});

test.describe('4. Cart, Checkout, Concurrency & Idempotency', () => {
  let customerCookie;
  let customerUser;
  let testProduct;

  test.before(async () => {
    customerUser = await User.create({
      name: 'Shopper One',
      email: 'shopper1@test.com',
      password: 'Password123!',
      role: 'customer',
    });
    const loginRes = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'shopper1@test.com', password: 'Password123!' },
    });
    customerCookie = extractCookie(loginRes.headers);

    const category = await Category.findOne();
    testProduct = await Product.create({
      name: 'Eternity Solitaire Ring',
      slug: 'eternity-solitaire-ring',
      description: 'Classic solitary design.',
      category: category._id,
      price: 25000,
      stock: 4,
      variants: [
        { sku: 'ETRN-RING-SZ6', name: 'Size 6', price: 25000, stock: 2 },
        { sku: 'ETRN-RING-SZ7', name: 'Size 7', price: 25000, stock: 2 },
      ],
      images: ['https://images.unsplash.com/ring-1.jpg'],
    });
  });

  test('guest cart merging endpoint /api/v1/cart/merge imports items atomically', async () => {
    const mergeRes = await request('/api/v1/cart/merge', {
      method: 'POST',
      headers: { Cookie: customerCookie },
      body: {
        items: [
          { productId: testProduct._id, variantSku: 'ETRN-RING-SZ6', quantity: 1 },
        ],
      },
    });
    assert.equal(mergeRes.status, 200);
    assert.equal(mergeRes.data.items.length, 1);
    assert.equal(mergeRes.data.items[0].variantSku, 'ETRN-RING-SZ6');
  });

  test('checkout enforces server pricing and atomic inventory deduction', async () => {
    const orderRes = await request('/api/v1/orders', {
      method: 'POST',
      headers: { Cookie: customerCookie, 'Idempotency-Key': 'IDEM-TEST-KEY-001' },
      body: {
        paymentMethod: 'cod',
        shippingAddress: {
          fullName: 'Shopper One',
          phone: '03001234567',
          street: '123 Luxury Lane',
          city: 'Lahore',
        },
      },
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.items[0].price, 25000);
    assert.equal(orderRes.data.paymentStatus, 'pending');

    // Verify stock was decremented conditionally
    const updatedProduct = await Product.findById(testProduct._id);
    const variant = updatedProduct.variants.find((v) => v.sku === 'ETRN-RING-SZ6');
    assert.equal(variant.stock, 1); // Reduced from 2 to 1
    assert.equal(updatedProduct.stock, 3); // Reduced from 4 to 3
  });

  test('duplicate order with same Idempotency-Key returns original order without re-deducting stock', async () => {
    // Add item to cart again
    await request('/api/v1/cart/merge', {
      method: 'POST',
      headers: { Cookie: customerCookie },
      body: {
        items: [{ productId: testProduct._id, variantSku: 'ETRN-RING-SZ6', quantity: 1 }],
      },
    });

    const duplicateRes = await request('/api/v1/orders', {
      method: 'POST',
      headers: { Cookie: customerCookie, 'Idempotency-Key': 'IDEM-TEST-KEY-001' },
      body: {
        paymentMethod: 'cod',
        shippingAddress: {
          fullName: 'Shopper One',
          phone: '03001234567',
          street: '123 Luxury Lane',
          city: 'Lahore',
        },
      },
    });
    assert.equal(duplicateRes.status, 200); // 200 Idempotent replay

    // Verify stock was NOT decremented a second time
    const updatedProduct = await Product.findById(testProduct._id);
    const variant = updatedProduct.variants.find((v) => v.sku === 'ETRN-RING-SZ6');
    assert.equal(variant.stock, 1);
  });

  test('oversell prevention: ordering more than available stock is rejected with 409', async () => {
    // Set cart quantity to 10 when only 1 is in stock
    const cart = await Cart.findOne({ user: customerUser._id });
    cart.items = [{ product: testProduct._id, variantSku: 'ETRN-RING-SZ6', quantity: 10 }];
    await cart.save();

    const orderRes = await request('/api/v1/orders', {
      method: 'POST',
      headers: { Cookie: customerCookie },
      body: {
        paymentMethod: 'cod',
        shippingAddress: {
          fullName: 'Shopper One',
          phone: '03001234567',
          street: '123 Luxury Lane',
          city: 'Lahore',
        },
      },
    });
    assert.equal(orderRes.status, 409);

    // Stock remains intact
    const updatedProduct = await Product.findById(testProduct._id);
    const variant = updatedProduct.variants.find((v) => v.sku === 'ETRN-RING-SZ6');
    assert.equal(variant.stock, 1);
  });
});

test.describe('5. Order Restocking & Customer Ownership Isolation', () => {
  let customerACookie, customerBCookie;
  let customerAId, customerBId;
  let orderAId;
  let productItem;

  test.before(async () => {
    const category = await Category.findOne();
    productItem = await Product.create({
      name: 'Royal Kundan Choker',
      slug: 'royal-kundan-choker',
      description: 'Regal elegance.',
      category: category._id,
      price: 30000,
      stock: 5,
      images: ['https://images.unsplash.com/choker.jpg'],
    });

    const userA = await User.create({
      name: 'Customer A',
      email: 'customera@test.com',
      password: 'Password123!',
      role: 'customer',
    });
    customerAId = userA._id;
    const loginA = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'customera@test.com', password: 'Password123!' },
    });
    customerACookie = extractCookie(loginA.headers);

    const userB = await User.create({
      name: 'Customer B',
      email: 'customerb@test.com',
      password: 'Password123!',
      role: 'customer',
    });
    customerBId = userB._id;
    const loginB = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'customerb@test.com', password: 'Password123!' },
    });
    customerBCookie = extractCookie(loginB.headers);

    // Customer A places an order
    await Cart.create({
      user: customerAId,
      items: [{ product: productItem._id, quantity: 2 }],
    });
    productItem.stock = 3; // 5 - 2
    await productItem.save();

    const order = await Order.create({
      user: customerAId,
      orderNumber: 'AUR-TEST-A1',
      items: [{ product: productItem._id, name: productItem.name, quantity: 2, price: 30000 }],
      shippingAddress: { fullName: 'Customer A', phone: '03001111111', street: 'Street 1', city: 'Karachi' },
      paymentMethod: 'bank_transfer',
      paymentStatus: 'pending',
      orderStatus: 'pending',
      itemsPrice: 60000,
      shippingPrice: 0,
      totalPrice: 60000,
    });
    orderAId = order._id;
  });

  test('customer B is forbidden from accessing customer A order details', async () => {
    const res = await request(`/api/v1/orders/${orderAId}`, {
      headers: { Cookie: customerBCookie },
    });
    assert.equal(res.status, 403);
  });

  test('public guest order tracking via /api/v1/orders/track requires matching orderNumber & email', async () => {
    // 1. Mismatched email fails
    const failRes = await request('/api/v1/orders/track', {
      method: 'POST',
      body: { orderNumber: 'AUR-TEST-A1', email: 'wrong@test.com' },
    });
    assert.equal(failRes.status, 404);

    // 2. Matching email succeeds
    const okRes = await request('/api/v1/orders/track', {
      method: 'POST',
      body: { orderNumber: 'AUR-TEST-A1', email: 'customera@test.com' },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.order.orderNumber, 'AUR-TEST-A1');
    assert.equal(okRes.data.order.totalPrice, 60000);
  });

  test('customer order cancellation atomically restocks inventory exactly once', async () => {
    const cancelRes = await request(`/api/v1/customer/orders/${orderAId}/cancel`, {
      method: 'POST',
      headers: { Cookie: customerACookie },
    });
    assert.equal(cancelRes.status, 200);

    const recheckedProduct = await Product.findById(productItem._id);
    assert.equal(recheckedProduct.stock, 5); // 3 + 2 = 5 restored

    // Second cancellation attempt on already cancelled order fails with 400 and does NOT restock again
    const secondCancelRes = await request(`/api/v1/customer/orders/${orderAId}/cancel`, {
      method: 'POST',
      headers: { Cookie: customerACookie },
    });
    assert.equal(secondCancelRes.status, 400);

    const checkAgain = await Product.findById(productItem._id);
    assert.equal(checkAgain.stock, 5); // Still 5, never double-restocked!
  });

  test('wishlist operations correctly manage and return productIds', async () => {
    // Add to wishlist
    const addRes = await request('/api/v1/customer/wishlist', {
      method: 'POST',
      headers: { Cookie: customerACookie },
      body: { productId: productItem._id },
    });
    assert.equal(addRes.status, 200);
    assert.equal(addRes.data.added, true);

    // Fetch wishlist
    const getRes = await request('/api/v1/customer/wishlist', {
      headers: { Cookie: customerACookie },
    });
    assert.equal(getRes.status, 200);
    assert.ok(getRes.data.productIds.includes(String(productItem._id)));

    // Remove from wishlist
    const removeRes = await request('/api/v1/customer/wishlist', {
      method: 'DELETE',
      headers: { Cookie: customerACookie },
      body: { productId: productItem._id },
    });
    assert.equal(removeRes.status, 200);
    assert.equal(removeRes.data.added, false);
  });
});

test.describe('6. Payment Webhook Security & Signature Verification', () => {
  let webhookOrder;

  test.before(async () => {
    const category = await Category.findOne();
    const product = await Product.findOne({ category: category._id });
    const user = await User.findOne({ email: 'customera@test.com' });

    webhookOrder = await Order.create({
      user: user._id,
      orderNumber: 'AUR-PAY-999',
      items: [{ product: product._id, name: product.name, quantity: 1, price: 15000 }],
      shippingAddress: { fullName: 'Customer A', phone: '03001111111', street: 'Street 1', city: 'Karachi' },
      paymentMethod: 'bank_transfer',
      paymentStatus: 'pending',
      orderStatus: 'pending',
      itemsPrice: 15000,
      shippingPrice: 0,
      totalPrice: 15000,
    });
  });

  test('rejects webhook without signature header with 401', async () => {
    const payload = { orderNumber: 'AUR-PAY-999', transactionId: 'TXN-001', status: 'paid', amount: 15000 };
    const res = await request('/api/v1/payments/webhook/easypaisa', {
      method: 'POST',
      body: payload,
    });
    assert.equal(res.status, 401);
  });

  test('rejects webhook with invalid signature with 401', async () => {
    const payload = { orderNumber: 'AUR-PAY-999', transactionId: 'TXN-001', status: 'paid', amount: 15000 };
    const res = await request('/api/v1/payments/webhook/easypaisa', {
      method: 'POST',
      headers: {
        'x-webhook-signature': '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff',
      },
      body: payload,
    });
    assert.equal(res.status, 401);
  });

  test('rejects webhook with expired timestamp (replay protection)', async () => {
    const payload = { orderNumber: 'AUR-PAY-999', transactionId: 'TXN-001', status: 'paid', amount: 15000 };
    const rawPayload = JSON.stringify(payload);
    const signature = crypto.createHmac('sha256', process.env.EASYPAISA_HASH_KEY).update(rawPayload).digest('hex');
    const staleTimestamp = Date.now() - 10 * 60 * 1000; // 10 minutes ago (> 5 min window)

    const res = await request('/api/v1/payments/webhook/easypaisa', {
      method: 'POST',
      headers: {
        'x-webhook-signature': signature,
        'x-webhook-timestamp': String(staleTimestamp),
      },
      body: payload,
    });
    assert.equal(res.status, 400);
  });

  test('valid signed webhook marks payment as paid atomically', async () => {
    const payload = { orderNumber: 'AUR-PAY-999', transactionId: 'TXN-VALID-001', status: 'paid', amount: 15000 };
    const rawPayload = JSON.stringify(payload);
    const signature = crypto.createHmac('sha256', process.env.EASYPAISA_HASH_KEY).update(rawPayload).digest('hex');

    const res = await request('/api/v1/payments/webhook/easypaisa', {
      method: 'POST',
      headers: {
        'x-webhook-signature': signature,
        'x-webhook-timestamp': String(Date.now()),
      },
      body: payload,
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.paymentStatus, 'paid');

    const updatedOrder = await Order.findOne({ orderNumber: 'AUR-PAY-999' });
    assert.equal(updatedOrder.paymentStatus, 'paid');
    assert.equal(updatedOrder.paymentReference, 'TXN-VALID-001');
    assert.equal(updatedOrder.orderStatus, 'confirmed');
  });

  test('duplicate webhook event is idempotent and returns 200 without side effects', async () => {
    const payload = { orderNumber: 'AUR-PAY-999', transactionId: 'TXN-VALID-001', status: 'paid', amount: 15000 };
    const rawPayload = JSON.stringify(payload);
    const signature = crypto.createHmac('sha256', process.env.EASYPAISA_HASH_KEY).update(rawPayload).digest('hex');

    const res = await request('/api/v1/payments/webhook/easypaisa', {
      method: 'POST',
      headers: {
        'x-webhook-signature': signature,
        'x-webhook-timestamp': String(Date.now()),
      },
      body: payload,
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.message.includes('idempotent'));
  });
});

test.describe('7. Admin Operations, Permissions & Dashboard Revenue Accuracy', () => {
  let adminCookie;
  let staffCookie;
  let testOrderId;

  test.before(async () => {
    // Admin login
    const adminLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'admin@aurenza.com', password: 'AdminPassword123!' },
    });
    adminCookie = extractCookie(adminLogin.headers);

    // Create staff user with only 'inventory.read'
    await User.create({
      name: 'Inventory Staff',
      email: 'staff@aurenza.com',
      password: 'StaffPassword123!',
      role: 'staff',
      permissions: ['inventory.read'],
    });
    const staffLogin = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'staff@aurenza.com', password: 'StaffPassword123!' },
    });
    staffCookie = extractCookie(staffLogin.headers);

    const user = await User.findOne({ email: 'customera@test.com' });
    const product = await Product.findOne();

    // Create one paid active order, one paid cancelled order, one paid returned order
    const orderActive = await Order.create({
      user: user._id,
      orderNumber: 'AUR-REV-ACTIVE',
      items: [{ product: product._id, name: product.name, quantity: 1, price: 10000 }],
      shippingAddress: { fullName: 'A', phone: '1', street: 'S', city: 'C' },
      paymentMethod: 'bank_transfer',
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
      itemsPrice: 10000,
      totalPrice: 10000,
    });
    testOrderId = orderActive._id;

    await Order.create({
      user: user._id,
      orderNumber: 'AUR-REV-CANCELLED',
      items: [{ product: product._id, name: product.name, quantity: 1, price: 20000 }],
      shippingAddress: { fullName: 'A', phone: '1', street: 'S', city: 'C' },
      paymentMethod: 'bank_transfer',
      paymentStatus: 'paid',
      orderStatus: 'cancelled',
      itemsPrice: 20000,
      totalPrice: 20000,
    });

    await Order.create({
      user: user._id,
      orderNumber: 'AUR-REV-RETURNED',
      items: [{ product: product._id, name: product.name, quantity: 1, price: 30000 }],
      shippingAddress: { fullName: 'A', phone: '1', street: 'S', city: 'C' },
      paymentMethod: 'bank_transfer',
      paymentStatus: 'paid',
      orderStatus: 'returned',
      itemsPrice: 30000,
      totalPrice: 30000,
    });
  });

  test('staff without orders.write permission is denied with 403', async () => {
    const res = await request(`/api/v1/orders/${testOrderId}/status`, {
      method: 'PUT',
      headers: { Cookie: staffCookie },
      body: { orderStatus: 'shipped' },
    });
    assert.equal(res.status, 403);
  });

  test('admin dashboard statistics strictly exclude cancelled and returned orders from revenue', async () => {
    const res = await request('/api/v1/admin/dashboard', {
      headers: { Cookie: adminCookie },
    });
    assert.equal(res.status, 200);

    // Total paid revenue must include AUR-REV-ACTIVE (10000) and AUR-PAY-999 (15000) = 25000,
    // and MUST NOT include AUR-REV-CANCELLED (20000) or AUR-REV-RETURNED (30000).
    assert.equal(res.data.totalRevenue, 25000);
  });

  test('admin process refund marks paymentStatus refunded and records audit log', async () => {
    const refundRes = await request(`/api/v1/orders/${testOrderId}/refund`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: { reason: 'Customer returned item in original condition', restock: true },
    });
    assert.equal(refundRes.status, 200);
    assert.equal(refundRes.data.order.paymentStatus, 'refunded');
    assert.equal(refundRes.data.order.orderStatus, 'returned');

    const audit = await AuditLog.findOne({ action: 'order.refund', resourceId: String(testOrderId) });
    assert.ok(audit);
    assert.ok(audit.summary.includes('refund'));
  });
});
