import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INDEX_CATEGORIES,
  filterProductsByIndex,
  formatPlateNumber,
  getPlateSpecimen,
  getProductCategoryKey,
} from './cataloguePlates';

test('formatPlateNumber formats zero-padded plate labels', () => {
  assert.equal(formatPlateNumber(0), 'Plate 01');
  assert.equal(formatPlateNumber(8), 'Plate 09');
  assert.equal(formatPlateNumber(11), 'Plate 12');
});

test('getProductCategoryKey classifies necklaces, earrings, bracelets, rings, and sets', () => {
  assert.equal(getProductCategoryKey({ name: 'Solstice Medallion', category: { name: 'Necklaces' } }), 'necklaces');
  assert.equal(getProductCategoryKey({ name: 'Emerald Solitaire Ring', slug: 'emerald-atelier-ring' }), 'rings');
  assert.equal(getProductCategoryKey({ name: 'Mehndi Floral Dome Jhumkas', category: { name: 'Earrings' } }), 'earrings');
  assert.equal(getProductCategoryKey({ name: 'Fluted Architectural Bangles', category: { name: 'Bracelets' } }), 'bracelets');
  assert.equal(getProductCategoryKey({ name: 'Nizam Kundan & Emerald Suite', category: { name: 'Jewellery Sets' } }), 'sets');
});

test('filterProductsByIndex filters accurately and returns all for indexKey all', () => {
  const sample = [
    { _id: '1', name: 'Ring', category: { name: 'Rings' } },
    { _id: '2', name: 'Pendant', category: { name: 'Necklaces' } },
    { _id: '3', name: 'Drops', category: { name: 'Earrings' } },
  ];

  assert.equal(filterProductsByIndex(sample, 'all').length, 3);
  assert.deepEqual(filterProductsByIndex(sample, 'rings').map((p) => p._id), ['1']);
  assert.deepEqual(filterProductsByIndex(sample, 'earrings').map((p) => p._id), ['3']);
  assert.equal(INDEX_CATEGORIES[0].number, '00');
});

test('getPlateSpecimen attaches real human names, museum metal/weight/size specs, and uneven slot classes', () => {
  const specimen = getPlateSpecimen(
    {
      slug: 'solstice-pendant-necklace',
      name: 'Solstice Medallion Pendant',
      price: 8500,
      category: { name: 'Necklaces' },
    },
    0
  );

  assert.equal(specimen.plateNo, 'Plate 01');
  assert.equal(specimen.humanName, 'Noor');
  assert.match(specimen.title, /^Noor — /);
  assert.equal(specimen.weight, '14.2 g');
  assert.ok(specimen.metal.length > 0);
  assert.ok(specimen.size.length > 0);
  assert.equal(specimen.slotClass, 'plate--wide');
});
