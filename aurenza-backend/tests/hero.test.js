const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.PORT = '0';
process.env.JWT_SECRET = 'aurenza_test_super_secure_jwt_secret_key_minimum_32_chars';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27018/aurenza_hero_test';
process.env.CLIENT_URL = 'http://localhost:5173';

const app = require('../src/server');
const { _resetBuckets } = require('../src/middleware/rateLimit');
const { clearHeroCache } = require('../src/controllers/heroController');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Category = require('../src/models/Category');
const Combo = require('../src/models/Combo');

let server;
let baseUrl;
let adminCookie;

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
  if (contentType.includes('application/json')) data = await res.json();
  else data = await res.text();
  return { status: res.status, headers: res.headers, data };
}

function extractCookie(headers) {
  const cookieHeader = headers.get('set-cookie');
  if (!cookieHeader) return '';
  const match = cookieHeader.match(/aurenza_session=([^;]+)/);
  return match ? `aurenza_session=${match[1]}` : '';
}

test.before(async () => {
  if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGODB_URI);
  const collections = Object.values(mongoose.connection.collections);
  for (const collection of collections) await collection.deleteMany({});
  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;

  const admin = await User.create({ name: 'Hero Admin', email: 'hero-admin@test.com', password: 'AdminPassword123!', role: 'admin' });
  const loginRes = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'hero-admin@test.com', password: 'AdminPassword123!' },
  });
  adminCookie = extractCookie(loginRes.headers);
});
test.describe('Hero public endpoint GET /api/hero', () => {
  let catId, p1, p2, p3;

  test.before(async () => {
    const cat = await Category.create({ name: 'Necklaces', slug: 'necklaces', image: 'https://cdn.example.com/necklaces.jpg' });
    catId = cat._id;
    p1 = await Product.create({
      name: 'Solstice Pendant', slug: 'solstice-pendant', category: catId, price: 8500, compareAtPrice: 9800, stock: 35,
      images: ['https://cdn.example.com/solstice.jpg'], description: 'd', material: 'gold',
    });
    p2 = await Product.create({
      name: 'Pearl Drop', slug: 'pearl-drop', category: catId, price: 6200, stock: 0,
      images: ['https://cdn.example.com/pearl.jpg'], description: 'd', material: 'gold',
    });
    p3 = await Product.create({
      name: 'No Image Product', slug: 'no-image', category: catId, price: 1000, stock: 5,
      images: [], description: 'd', material: 'gold',
    });
  });

  test('returns empty items and default settings when nothing is selected', async () => {
    const res = await request('/api/hero');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'public, max-age=60');
    assert.equal(res.data.mode, 'products');
    assert.equal(res.data.autoplayMs, 5000);
    assert.deepEqual(res.data.items, []);
  });

  test('public payload shows only selected products in heroOrder, out of stock flagged', async () => {
    await request(`/api/admin/products/${p1._id}/hero`, { method: 'PATCH', headers: { Cookie: adminCookie } });
    await request(`/api/admin/products/${p2._id}/hero`, { method: 'PATCH', headers: { Cookie: adminCookie } });

    const res = await request('/api/hero');
    assert.equal(res.status, 200);
    assert.equal(res.data.mode, 'products');
    assert.equal(res.data.items.length, 2);
    assert.equal(res.data.items[0].id, String(p1._id));
    assert.equal(res.data.items[0].name, 'Solstice Pendant');
    assert.equal(res.data.items[0].subtitle, 'Necklaces');
    assert.equal(res.data.items[0].price, 8500);
    assert.equal(res.data.items[0].compareAt, 9800);
    assert.equal(res.data.items[0].inStock, true);
    assert.ok(res.data.items[0].image);
    assert.equal(res.data.items[1].id, String(p2._id));
    assert.equal(res.data.items[1].inStock, false);
    assert.equal(res.data.items[1].type, 'product');
    assert.equal(res.data.items[0].href, `/product/${p1.slug}`);
  });

  test('excludes products without an image from the public payload', async () => {
    await request(`/api/admin/products/${p3._id}/hero`, { method: 'PATCH', headers: { Cookie: adminCookie } });
    const res = await request('/api/hero');
    assert.equal(res.status, 200);
    assert.ok(!res.data.items.some((i) => i.id === String(p3._id)), 'no-image product must not appear');
  });

  test('cache-control is public max-age=60 and payload is cached 60 s', async () => {
    const res = await request('/api/hero');
    assert.equal(res.headers.get('cache-control'), 'public, max-age=60');
    const second = await request('/api/hero');
    assert.equal(second.status, 200);
    assert.equal(second.data.items.length, res.data.items.length);
  });
});


test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  const collections = Object.values(mongoose.connection.collections);
test.describe('Hero admin order & limits', () => {
  let catId, p1, p2, p3, p4;

  test.before(async () => {
    const cat = await Category.create({ name: 'Rings', slug: 'rings', image: 'https://cdn.example.com/rings.jpg' });
    catId = cat._id;
    p1 = await Product.create({ name: 'Ring A', slug: 'ring-a', category: catId, price: 1000, stock: 5, images: ['https://cdn.example.com/a.jpg'], description: 'd', material: 'gold' });
    p2 = await Product.create({ name: 'Ring B', slug: 'ring-b', category: catId, price: 2000, stock: 5, images: ['https://cdn.example.com/b.jpg'], description: 'd', material: 'gold' });
    p3 = await Product.create({ name: 'Ring C', slug: 'ring-c', category: catId, price: 3000, stock: 5, images: ['https://cdn.example.com/c.jpg'], description: 'd', material: 'gold' });
    p4 = await Product.create({ name: 'Ring D', slug: 'ring-d', category: catId, price: 4000, stock: 5, images: ['https://cdn.example.com/d.jpg'], description: 'd', material: 'gold' });
  });

  test('setting order marks selected showInHero=true and others false, ordered by index', async () => {
    const res = await request('/api/admin/hero/order', {
      method: 'PUT',
      headers: { Cookie: adminCookie },
      body: { type: 'products', ids: [String(p3._id), String(p1._id), String(p2._id)] },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.count, 3);

    const db = await Product.find({}).sort({ heroOrder: 1, updatedAt: -1 });
    const selected = db.filter((p) => p.showInHero);
    assert.equal(selected.length, 3);
    assert.equal(String(selected[0]._id), String(p3._id));
    assert.equal(selected[0].heroOrder, 0);
    assert.equal(String(selected[1]._id), String(p1._id));
    assert.equal(String(selected[2]._id), String(p2._id));
    assert.equal(String(db.find((p) => String(p._id) === String(p4._id)).showInHero), 'false');

    const publicRes = await request('/api/hero');
    assert.equal(publicRes.data.items.length, 3);
    assert.equal(publicRes.data.items[0].id, String(p3._id));
    assert.equal(publicRes.data.items[1].id, String(p1._id));
  });

  test('rejects more than maxItems', async () => {
    const res = await request('/api/admin/hero/order', {
      method: 'PUT',
      headers: { Cookie: adminCookie },
      body: { type: 'products', ids: [String(p1._id), String(p2._id), String(p3._id), String(p4._id), String(p1._id)] },
    });
    assert.equal(res.status, 400);
    assert.ok(res.data.message.includes('more than'), res.data.message);
  });

  test('rejects items without an image', async () => {
    const noImg = await Product.create({ name: 'No Img', slug: 'no-img', category: catId, price: 1, stock: 1, images: [], description: 'd', material: 'gold' });
    const res = await request('/api/admin/hero/order', {
      method: 'PUT',
      headers: { Cookie: adminCookie },
      body: { type: 'products', ids: [String(p1._id), String(noImg._id)] },
    });
    assert.equal(res.status, 400);
    assert.ok(res.data.message.includes('image'), res.data.message);
  });

  test('toggle rejects if it would exceed maxItems', async () => {
    await request('/api/admin/hero/order', {
      method: 'PUT', headers: { Cookie: adminCookie }, body: { type: 'products', ids: [String(p1._id), String(p2._id), String(p3._id), String(p4._id)] },
    });
    const p5 = await Product.create({ name: 'Ring E', slug: 'ring-e', category: catId, price: 5000, stock: 1, images: ['https://cdn.example.com/e.jpg'], description: 'd', material: 'gold' });
    const over = await request(`/api/admin/products/${p5._id}/hero`, { method: 'PATCH', headers: { Cookie: adminCookie } });
    assert.equal(over.status, 400);
    assert.ok(over.data.message.includes('limit'), over.data.message);
  });
});

  for (const collection of collections) await collection.deleteMany({});
  await mongoose.disconnect();
});

test.beforeEach(() => {
  _resetBuckets();
  clearHeroCache();
});

test.describe('Hero settings validation', () => {
  test('rejects out-of-range autoplayMs and maxItems', async () => {
    const badMs = await request('/api/admin/hero/settings', {
      method: 'PATCH', headers: { Cookie: adminCookie }, body: { autoplayMs: 1000 },
    });
    assert.equal(badMs.status, 400);
    const badMax = await request('/api/admin/hero/settings', {
      method: 'PATCH', headers: { Cookie: adminCookie }, body: { maxItems: 2 },
    });
    assert.equal(badMax.status, 400);
    const badMode = await request('/api/admin/hero/settings', {
      method: 'PATCH', headers: { Cookie: adminCookie }, body: { mode: 'invalid' },
    });
    assert.equal(badMode.status, 400);
  });

  test('updates settings and clears cache', async () => {
    const res = await request('/api/admin/hero/settings', {
      method: 'PATCH', headers: { Cookie: adminCookie }, body: { mode: 'collections', autoplayMs: 7000, maxItems: 5 },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.settings.mode, 'collections');
    assert.equal(res.data.settings.autoplayMs, 7000);
    assert.equal(res.data.settings.maxItems, 5);

    const publicRes = await request('/api/hero');
    assert.equal(publicRes.data.mode, 'collections');
    assert.equal(publicRes.data.autoplayMs, 7000);
  });

  test('GET /api/admin/hero returns settings plus candidates for all modes', async () => {
    const res = await request('/api/admin/hero', { headers: { Cookie: adminCookie } });
    assert.equal(res.status, 200);
    assert.ok(res.data.settings);
    assert.ok(Array.isArray(res.data.products));
    assert.ok(Array.isArray(res.data.collections));
    assert.ok(Array.isArray(res.data.combos));
    assert.ok(res.data.products.some((p) => p.id && typeof p.showInHero === 'boolean'));
  });

  test('non-admin is rejected from admin hero endpoints', async () => {
    const reg = await request('/api/v1/auth/register', { method: 'POST', body: { name: 'Regular', email: 'reg@test.com', password: 'Password123!' } });
    const cookie = extractCookie(reg.headers);
    const res = await request('/api/admin/hero', { headers: { Cookie: cookie } });
    assert.equal(res.status, 403);
  });
});
