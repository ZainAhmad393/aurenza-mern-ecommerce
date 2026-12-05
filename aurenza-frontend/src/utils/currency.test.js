import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENCY_CODES,
  convertFromPkr,
  formatCurrency,
  normalizeCurrencyCode,
} from './currency.js';

test('normalizeCurrencyCode always resolves strictly to PKR', () => {
  assert.equal(normalizeCurrencyCode('usd'), 'PKR');
  assert.equal(normalizeCurrencyCode('GBP'), 'PKR');
  assert.equal(normalizeCurrencyCode(null), 'PKR');
  assert.deepEqual(CURRENCY_CODES, ['PKR']);
});

test('convertFromPkr preserves numeric PKR amount and guards invalid inputs', () => {
  assert.equal(convertFromPkr(4500, 'PKR'), 4500);
  assert.equal(convertFromPkr(2780, 'USD'), 2780);
  assert.equal(convertFromPkr('invalid', 'PKR'), 0);
});

test('formatCurrency formats strictly in PKR (Rs.)', () => {
  assert.equal(formatCurrency(6200, 'PKR'), 'Rs. 6,200');
  assert.equal(formatCurrency(2780, 'USD'), 'Rs. 2,780');
  assert.equal(formatCurrency(0), 'Rs. 0');
});
