import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ATELIER_EASE,
  VIEWPORT_ONCE,
  folioClipReveal,
  folioFadeUp,
  getStaggerDelay,
  signatureInkReveal,
} from './motionPresets.js';

test('ATELIER_EASE defines valid cubic-bezier coordinates', () => {
  assert.equal(ATELIER_EASE.length, 4);
  assert.ok(ATELIER_EASE[0] >= 0 && ATELIER_EASE[0] <= 1);
  assert.ok(ATELIER_EASE[2] >= 0 && ATELIER_EASE[2] <= 1);
});

test('getStaggerDelay increments smoothly and clamps at maxDelay', () => {
  assert.equal(getStaggerDelay(0), 0);
  assert.equal(getStaggerDelay(2, 0.06, 0.3), 0.12);
  assert.equal(getStaggerDelay(20, 0.06, 0.3), 0.3);
  assert.equal(getStaggerDelay(-4, 0.05, 0.3), 0);
});

test('folio motion variants target GPU-friendly transforms and clip paths', () => {
  const up = folioFadeUp.visible(0.1);
  assert.equal(up.opacity, 1);
  assert.equal(up.y, 0);
  assert.equal(up.transition.delay, 0.1);

  assert.equal(folioClipReveal.hidden.clipPath, 'inset(7% 0% 0% 0%)');
  assert.equal(folioClipReveal.visible().clipPath, 'inset(0% 0% 0% 0%)');

  assert.equal(signatureInkReveal.hidden.clipPath, 'inset(0% 100% 0% 0%)');
  assert.equal(signatureInkReveal.visible.clipPath, 'inset(0% 0% 0% 0%)');
  assert.equal(VIEWPORT_ONCE.once, true);
});
