import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiList } from '../src/utils/normalizeApiList.js';

test('normalizes an array response', () => {
  assert.deepEqual(normalizeApiList([{ _id: 'a' }]), [{ _id: 'a' }]);
});

test('normalizes the backend paginated items response', () => {
  assert.deepEqual(normalizeApiList({ items: [{ _id: 'a' }], total: 1, pages: 1 }), [{ _id: 'a' }]);
});

test('normalizes legacy product list response shapes', () => {
  assert.deepEqual(normalizeApiList({ products: [{ _id: 'a' }] }), [{ _id: 'a' }]);
  assert.deepEqual(normalizeApiList({ data: { items: [{ _id: 'b' }] } }), [{ _id: 'b' }]);
});

test('returns an empty list for malformed payloads', () => {
  assert.deepEqual(normalizeApiList(null), []);
  assert.deepEqual(normalizeApiList({ items: null }), []);
});
