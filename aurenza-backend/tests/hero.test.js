const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.PORT = '0';
process.env.MONGOMS_MD5_CHECK = 'false';
process.env.MONGOMS_VERSION = '6.0.14';
process.env.JWT_SECRET = 'aurenza_test_super_secure_jwt_secret_key_minimum_32_chars';
process.env.CLIENT_URL = 'http://localhost:5173';

const app = require('../src/server');
const { _resetBuckets } = require('../src/middleware/rateLimit');
const { clearHeroCache } = require('../src/controllers/heroController');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Category = require('../src/models/Category');
const Combo = require('../src/models/Combo');
const StoreSettings = require('../src/models/StoreSettings');

let mongo;
let server;
let baseUrl;
let adminCookie;

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

function extractCookie(headers) {
  const match = headers.get('set-cookie')?.match(/aurenza_session=([^;]+)/);
  return match ? `aurenza_session=${match[1]}` : '';
}

async function resetDatabase() {
  const collections = mongoose.connection.collections;
  for (const [name, collection] of Object.entries(collections)) {
    if (name === 'users') continue;
    await collection.deleteMany({});
  }
  clearHeroCache();
  _resetBuckets();
}

test.before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  await User.create({
    name: 'Hero Admin',
    email: 'hero-admin@test.com',
    password: 'AdminPassword123!',
    role: 'admin',
  });
  const login = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'hero-admin@test.com', password: 'AdminPassword123!' },
  });
  adminCookie = extractCookie(login.headers);
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test.beforeEach(resetDatabase);

test('public payload shape and empty state', async () => {
  const res = await request('/api/hero');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=60');
  assert.deepEqual(res.data.items, []);
  assert.equal(res.data.mode, 'products');
  assert.equal(res.data.autoplayMs, 5000);
});

test('public payload includes only selected products, orders them, and flags stock', async () => {
  const category = await Category.create({ name: 'Necklaces', slug: 'necklaces', image: 'https://cdn.example.com/necklaces.jpg' });
  const first = await Product.create({ name: 'Solstice Pendant', slug: 'solstice-pendant', category: category._id, price: 8500, compareAtPrice: 9800, stock: 35, images: ['https://cdn.example.com/solstice.jpg'], description: 'd', material: 'gold' });
  const second = await Product.create({ name: 'Pearl Drop', slug: 'pearl-drop', category: category._id, price: 6200, stock: 0, images: ['https://cdn.example.com/pearl.jpg'], description: 'd', material: 'gold' });

  await request(`/api/admin/products/${first._id}/hero`, { method: 'PATCH', headers: { Cookie: adminCookie } });
  await request(`/api/admin/products/${second._id}/hero`, { method: 'PATCH', headers: { Cookie: adminCookie } });
  await request('/api/admin/hero/order', { method: 'PUT', headers: { Cookie: adminCookie }, body: { type: 'products', ids: [String(second._id), String(first._id)] } });

  const res = await request('/api/hero');
  assert.equal(res.status, 200);
  assert.equal(res.data.items.length, 2);
  assert.equal(res.data.items[0].id, String(second._id));
  assert.equal(res.data.items[0].type, 'product');
  assert.equal(res.data.items[0].inStock, false);
  assert.equal(res.data.items[1].id, String(first._id));
  assert.equal(res.data.items[1].inStock, true);
  assert.equal(res.data.items[1].compareAt, 9800);
  assert.equal(res.data.items[1].href, `/product/${first.slug}`);
  assert.ok(res.data.items[1].image);
  assert.ok(res.data.items[1].image1000);
});

test('items without images are rejected and excluded', async () => {
  const category = await Category.create({ name: 'Rings', slug: 'rings', image: 'https://cdn.example.com/rings.jpg' });
  const noImage = await Product.create({ name: 'No Image', slug: 'no-image', category: category._id, price: 1000, stock: 5, images: [], description: 'd', material: 'gold' });
  const rejected = await request(`/api/admin/products/${noImage._id}/hero`, { method: 'PATCH', headers: { Cookie: adminCookie } });
  assert.equal(rejected.status, 400);
  assert.match(rejected.data.message, /image/i);

  const payload = await request('/api/hero');
  assert.equal(payload.data.items.length, 0);
});

test('admin order marks others false and rejects image and limit errors', async () => {
  const category = await Category.create({ name: 'Rings', slug: 'rings', image: 'https://cdn.example.com/rings.jpg' });
  const products = await Product.create([
    { name: 'A', slug: 'a', category: category._id, price: 1, stock: 1, images: ['a.jpg'], description: 'd', material: 'gold' },
    { name: 'B', slug: 'b', category: category._id, price: 2, stock: 1, images: ['b.jpg'], description: 'd', material: 'gold' },
    { name: 'C', slug: 'c', category: category._id, price: 3, stock: 1, images: ['c.jpg'], description: 'd', material: 'gold' },
    { name: 'D', slug: 'd', category: category._id, price: 4, stock: 1, images: ['d.jpg'], description: 'd', material: 'gold' },
  ]);

  const ordered = await request('/api/admin/hero/order', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: { type: 'products', ids: [String(products[2]._id), String(products[0]._id)] },
  });
  assert.equal(ordered.status, 200);
  assert.equal(ordered.data.count, 2);

  const selected = await Product.find({ showInHero: true }).sort({ heroOrder: 1 });
  assert.equal(selected.length, 2);
  assert.equal(String(selected[0]._id), String(products[2]._id));
  assert.equal(String(selected[1]._id), String(products[0]._id));
  assert.equal((await Product.findById(products[1]._id)).showInHero, false);

  await request('/api/admin/hero/settings', {
    method: 'PATCH',
    headers: { Cookie: adminCookie },
    body: { maxItems: 3 },
  });
  const tooMany = await request('/api/admin/hero/order', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: { type: 'products', ids: products.map((p) => String(p._id)) },
  });
  assert.equal(tooMany.status, 400);
  assert.match(tooMany.data.message, /more than/i);

  const noImage = await Product.create({ name: 'No Img', slug: 'no-img', category: category._id, price: 1, stock: 1, images: [], description: 'd', material: 'gold' });
  const missing = await request('/api/admin/hero/order', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: { type: 'products', ids: [String(products[0]._id), String(noImage._id)] },
  });
  assert.equal(missing.status, 400);
  assert.match(missing.data.message, /image/i);
});

test('settings validation, cache clearing, and admin auth', async () => {
  const badMs = await request('/api/admin/hero/settings', { method: 'PATCH', headers: { Cookie: adminCookie }, body: { autoplayMs: 1000 } });
  assert.equal(badMs.status, 400);
  const badMax = await request('/api/admin/hero/settings', { method: 'PATCH', headers: { Cookie: adminCookie }, body: { maxItems: 2 } });
  assert.equal(badMax.status, 400);
  const badMode = await request('/api/admin/hero/settings', { method: 'PATCH', headers: { Cookie: adminCookie }, body: { mode: 'invalid' } });
  assert.equal(badMode.status, 400);

  await request('/api/hero');
  const updated = await request('/api/admin/hero/settings', {
    method: 'PATCH',
    headers: { Cookie: adminCookie },
    body: { mode: 'collections', autoplayMs: 7000, maxItems: 5 },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.settings.autoplayMs, 7000);

  const publicPayload = await request('/api/hero');
  assert.equal(publicPayload.data.mode, 'collections');
  assert.equal(publicPayload.data.autoplayMs, 7000);

  const unauthenticated = await request('/api/admin/hero');
  assert.equal(unauthenticated.status, 401);

  await request('/api/v1/auth/register', { method: 'POST', body: { name: 'Regular', email: 'regular@test.com', password: 'Password123!' } });
  const regularLogin = await request('/api/v1/auth/login', { method: 'POST', body: { email: 'regular@test.com', password: 'Password123!' } });
  const regularCookie = extractCookie(regularLogin.headers);
  const forbidden = await request('/api/admin/hero', { headers: { Cookie: regularCookie } });
  assert.equal(forbidden.status, 403);

  const adminPayload = await request('/api/admin/hero', { headers: { Cookie: adminCookie } });
  assert.equal(adminPayload.status, 200);
  assert.ok(Array.isArray(adminPayload.data.products));
  assert.ok(Array.isArray(adminPayload.data.collections));
  assert.ok(Array.isArray(adminPayload.data.combos));
});

test('collections and combos use their current mode payload', async () => {
  const collection = await Category.create({ name: 'Bridal', slug: 'bridal', image: 'https://cdn.example.com/bridal.jpg', showInHero: true, heroOrder: 0 });
  await Combo.create({ name: 'Nikkah Set', slug: 'nikkah-set', image: 'https://cdn.example.com/nikkah.jpg', comboPrice: 22000, originalPrice: 26000, showInHero: true, heroOrder: 0 });
  await StoreSettings.setHeroSettings({ mode: 'collections', autoplayMs: 5000, maxItems: 9 });

  const collectionPayload = await request('/api/hero');
  assert.equal(collectionPayload.data.mode, 'collections');
  assert.equal(collectionPayload.data.items.length, 1);
  assert.equal(collectionPayload.data.items[0].id, String(collection._id));
  assert.equal(collectionPayload.data.items[0].type, 'collection');

  await StoreSettings.setHeroSettings({ mode: 'combos', autoplayMs: 5000, maxItems: 9 });
  clearHeroCache();
  const comboPayload = await request('/api/hero');
  assert.equal(comboPayload.data.mode, 'combos');
  assert.equal(comboPayload.data.items.length, 1);
  assert.equal(comboPayload.data.items[0].type, 'combo');
});
