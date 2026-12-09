import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STORE_CONFIG,
  mergeStoreConfig,
  parseHeroTitleSegments,
  formatWhatsappHref,
  computePkrOrderPricing,
} from './storeConfigHelpers.js';

test('parseHeroTitleSegments safely tokenizes *italic* markers without HTML', () => {
  const segments = parseHeroTitleSegments('Gold & *pearl* shaped for quiet *permanence.*');
  assert.deepEqual(segments, [
    { text: 'Gold & ', italic: false },
    { text: 'pearl', italic: true },
    { text: ' shaped for quiet ', italic: false },
    { text: 'permanence.', italic: true },
  ]);

  const fallback = parseHeroTitleSegments('   ');
  assert.equal(fallback.some((seg) => seg.italic), true);
});

test('formatWhatsappHref strips punctuation and preserves message query', () => {
  assert.equal(formatWhatsappHref('+92 341-3651855'), 'https://wa.me/923413651855');
  assert.equal(
    formatWhatsappHref('+923413651855', 'Salam Aurenza'),
    'https://wa.me/923413651855?text=Salam%20Aurenza'
  );
});

test('computePkrOrderPricing respects live admin threshold, shipping fee, and cedar box fee', () => {
  const customConfig = mergeStoreConfig({
    freeShippingThreshold: 10000,
    standardShippingFee: 300,
    cedarBoxFee: 500,
  });

  const under = computePkrOrderPricing({
    subtotal: 6500,
    discount: 500,
    packaging: 'cedar_box',
    config: customConfig,
  });
  assert.equal(under.netSubtotal, 6000);
  assert.equal(under.packagingFee, 500);
  assert.equal(under.shippingFee, 300);
  assert.equal(under.remainingForFreeShipping, 4000);
  assert.equal(under.shippingProgress, 60);
  assert.equal(under.total, 6800);

  const over = computePkrOrderPricing({
    subtotal: 12000,
    discount: 0,
    packaging: 'cotton_pouch',
    config: customConfig,
  });
  assert.equal(over.shippingFee, 0);
  assert.equal(over.remainingForFreeShipping, 0);
  assert.equal(over.shippingProgress, 100);
  assert.equal(over.total, 12000);
  assert.equal(DEFAULT_STORE_CONFIG.freeShippingThreshold, 8000);
});
