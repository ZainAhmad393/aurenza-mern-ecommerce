import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cachedFetch,
  getCachedSync,
  invalidateApiCache,
  setCachedValue,
} from './apiCache.js';

test('cachedFetch deduplicates concurrent in-flight requests for the same key', async () => {
  invalidateApiCache();
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return [{ _id: '1', name: 'Noor' }];
  };

  const [a, b] = await Promise.all([
    cachedFetch('products:all', fetcher),
    cachedFetch('products:all', fetcher),
  ]);

  assert.equal(calls, 1);
  assert.deepEqual(a, b);
  assert.deepEqual(getCachedSync('products:all'), [{ _id: '1', name: 'Noor' }]);
});

test('getCachedSync expires entries past ttlMs and invalidateApiCache clears prefixes', async () => {
  invalidateApiCache();
  setCachedValue('categories:active', ['Rings']);
  setCachedValue('products:all', ['Noor']);

  assert.deepEqual(getCachedSync('categories:active', 5000), ['Rings']);
  assert.equal(getCachedSync('categories:active', -1), null);

  invalidateApiCache('categories:');
  assert.equal(getCachedSync('categories:active', 5000), null);
  assert.deepEqual(getCachedSync('products:all', 5000), ['Noor']);
});
