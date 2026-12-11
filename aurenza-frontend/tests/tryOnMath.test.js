import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNecklacePlacement,
  computeRingPlacement,
  smoothLandmarks,
} from '../src/utils/tryOnMath.js';

test('smoothLandmarks applies EMA smoothing with alpha = 0.3', () => {
  const prev = [{ x: 0.4, y: 0.4, z: 0 }];
  const next = [{ x: 0.5, y: 0.6, z: -0.1 }];
  const out = smoothLandmarks(prev, next, 0.3);
  assert.ok(Math.abs(out[0].x - 0.43) < 1e-6);
  assert.ok(Math.abs(out[0].y - 0.46) < 1e-6);
  assert.ok(Math.abs(out[0].z - -0.03) < 1e-6);
});

test('computeRingPlacement anchors at 42.5% between MCP and PIP and scales with depth z', () => {
  const hand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  hand[5] = { x: 0.60, y: 0.60, z: 0 };
  hand[17] = { x: 0.36, y: 0.60, z: 0 };
  hand[13] = { x: 0.44, y: 0.60, z: -0.05 };
  hand[14] = { x: 0.44, y: 0.40, z: -0.05 };

  const farHand = hand.map((p) => ({ ...p, z: 0.1 }));

  const nearRing = computeRingPlacement(hand, 1000, 1000, 'ring', { scale: 1 });
  const farRing = computeRingPlacement(farHand, 1000, 1000, 'ring', { scale: 1 });

  assert.ok(Math.abs(nearRing.x - 440) < 1e-4);
  assert.ok(Math.abs(nearRing.y - (600 - 200 * 0.425)) < 1e-4);
  assert.ok(Math.abs(nearRing.rotation - 0) < 1e-4);
  assert.ok(nearRing.width > farRing.width, 'closer hand (negative z) renders larger ring width');
});

test('computeNecklacePlacement uses Pose shoulders (11,12) and FaceMesh chin (152) when visible', () => {
  const face = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  face[33] = { x: 0.42, y: 0.25, z: 0 };
  face[263] = { x: 0.58, y: 0.25, z: 0 };
  face[234] = { x: 0.38, y: 0.30, z: 0 };
  face[454] = { x: 0.62, y: 0.30, z: 0 };
  face[152] = { x: 0.50, y: 0.40, z: 0 };

  const pose = [];
  pose[11] = { x: 0.30, y: 0.60, z: 0, visibility: 0.99 };
  pose[12] = { x: 0.70, y: 0.60, z: 0, visibility: 0.99 };

  const res = computeNecklacePlacement(face, 1000, 1000, { poseLandmarks: pose });
  assert.ok(Math.abs(res.x - 500) < 1e-4);
  assert.ok(Math.abs(res.y - 484) < 1e-4);
  assert.ok(Math.abs(res.width - 192) < 1e-4);
  assert.equal(res.anchorYRatio, 0.24);
});
