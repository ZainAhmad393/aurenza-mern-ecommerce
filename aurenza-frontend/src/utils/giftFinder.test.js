import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findGiftMatches,
  matchesBudgetFilter,
  matchesMetalFilter,
  matchesOccasionFilter,
} from './giftFinder.js';

const SAMPLE_PRODUCTS = [
  {
    _id: '1',
    name: 'Solstice Medallion Pendant',
    material: '18k Champagne Gold Plated Brass',
    price: 8500,
    eventTags: ['general', 'eid'],
    tags: ['gold', 'pendant'],
    isActive: true,
  },
  {
    _id: '2',
    name: 'Molten Baroque Pearl Drops',
    material: '18k Gold Plated Alloy & Freshwater Pearl',
    price: 6400,
    eventTags: ['general', 'nikkah', 'wedding'],
    tags: ['pearl', 'earrings'],
    isActive: true,
  },
  {
    _id: '3',
    name: 'Nizam Kundan & Emerald Suite',
    material: '22k Antique Gold Polish, Polki Kundan & Emeralds',
    price: 22500,
    eventTags: ['wedding', 'nikkah'],
    tags: ['kundan', 'emerald', 'bridal'],
    isActive: true,
  },
  {
    _id: '4',
    name: 'Fluted Architectural Bangles',
    material: '22k Brushed Gold Plated Brass',
    price: 11200,
    eventTags: ['mehndi', 'wedding', 'eid'],
    tags: ['bangles', 'gold'],
    isActive: true,
  },
];

test('matchesBudgetFilter evaluates PKR bands accurately', () => {
  assert.equal(matchesBudgetFilter({ price: 6400 }, 'under_8000'), true);
  assert.equal(matchesBudgetFilter({ price: 8500 }, 'under_8000'), false);
  assert.equal(matchesBudgetFilter({ price: 8500 }, '8000_15000'), true);
  assert.equal(matchesBudgetFilter({ price: 22500 }, 'above_15000'), true);
});

test('matchesMetalFilter matches 18k, 22k, and pearl_kundan finishes', () => {
  assert.equal(matchesMetalFilter(SAMPLE_PRODUCTS[0], '18k'), true);
  assert.equal(matchesMetalFilter(SAMPLE_PRODUCTS[2], '22k'), true);
  assert.equal(matchesMetalFilter(SAMPLE_PRODUCTS[2], 'pearl_kundan'), true);
  assert.equal(matchesMetalFilter(SAMPLE_PRODUCTS[1], 'pearl_kundan'), true);
  assert.equal(matchesMetalFilter(SAMPLE_PRODUCTS[3], 'pearl_kundan'), false);
});

test('matchesOccasionFilter handles explicit eventTags and all', () => {
  assert.equal(matchesOccasionFilter(SAMPLE_PRODUCTS[2], 'wedding'), true);
  assert.equal(matchesOccasionFilter(SAMPLE_PRODUCTS[2], 'eid'), false);
  assert.equal(matchesOccasionFilter(SAMPLE_PRODUCTS[2], 'all'), true);
});

test('findGiftMatches returns exact matches when available and relaxed fallback otherwise', () => {
  const exact = findGiftMatches(SAMPLE_PRODUCTS, {
    occasion: 'eid',
    budget: '8000_15000',
    metal: '18k',
  });
  assert.equal(exact.isFallback, false);
  assert.equal(exact.exactCount, 1);
  assert.equal(exact.items[0]._id, '1');

  const fallback = findGiftMatches(SAMPLE_PRODUCTS, {
    occasion: 'mehndi',
    budget: 'under_8000',
    metal: 'pearl_kundan',
  });
  assert.equal(fallback.isFallback, true);
  assert.equal(fallback.exactCount, 0);
  assert.ok(fallback.items.length > 0);
});
