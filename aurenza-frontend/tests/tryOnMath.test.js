import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNecklacePlacement,
  computeRingPlacement,
  smoothLandmarks,
  smoothNecklaceTransition,
} from '../src/utils/tryOnMath.js';

test('smoothLandmarks applies EMA smoothing with alpha = 0.3', () => {
  const prev = [{ x: 0.4, y: 0.4, z: 0 }];
  const next = [{ x: 0.5, y: 0.6, z: -0.1 }];
  const out = smoothLandmarks(prev, next, 0.3);
  assert.ok(Math.abs(out[0].x - 0.43) < 1e-6);
  assert.ok(Math.abs(out[0].y - 0.46) < 1e-6);
  assert.ok(Math.abs(out[0].z - -0.03) < 1e-6);
});

test('computeRingPlacement uses knuckleSpan * 0.30 base width, honors config, and scales with depth z', () => {
  const hand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  hand[5] = { x: 0.60, y: 0.60, z: 0 };
  hand[17] = { x: 0.36, y: 0.60, z: 0 }; // knuckleSpan = 240 -> base = 240 * 0.30 = 72
  hand[13] = { x: 0.44, y: 0.60, z: -0.05 };
  hand[14] = { x: 0.44, y: 0.40, z: -0.05 }; // segmentLength = 200

  const farHand = hand.map((p) => ({ ...p, z: 0.1 }));

  const nearRing = computeRingPlacement(hand, 1000, 1000, 'ring', { scale: 1 });
  const farRing = computeRingPlacement(farHand, 1000, 1000, 'ring', { scale: 1 });

  assert.ok(Math.abs(nearRing.x - 440) < 1e-4);
  assert.ok(Math.abs(nearRing.y - (600 - 200 * 0.425)) < 1e-4);
  assert.ok(Math.abs(nearRing.rotation - 0) < 1e-4);
  assert.ok(Math.abs(farRing.fingerWidthPx - 72) < 1e-4);
  assert.ok(nearRing.width > farRing.width, 'closer hand (negative z) renders larger ring width');
  assert.ok(nearRing.debug.p5 && nearRing.debug.p17 && nearRing.debug.ring13 && nearRing.debug.ring14);
  assert.ok(Math.abs(nearRing.debug.segmentLength - 200) < 1e-4);
  assert.ok(nearRing.debug.depthScale > 1);

  const customRing = computeRingPlacement(hand, 1000, 1000, 'ring', {
    config: { seatT: 0.5, anchorY: 0.68, widthMul: 1.2, rotationOffsetDeg: 15 },
  });
  assert.ok(Math.abs(customRing.y - 500) < 1e-4);
  assert.equal(customRing.anchorYRatio, 0.68);
  assert.ok(Math.abs(customRing.width - nearRing.width * 1.2) < 1e-4);
  assert.ok(Math.abs(customRing.rotation - (15 * Math.PI) / 180) < 1e-4);
});

test('computeNecklacePlacement anchors mainly to Pose shoulders (11,12), normalizes offsets, and blends smoothly over 300ms', () => {
  const face = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  face[33] = { x: 0.42, y: 0.25, z: 0 };
  face[263] = { x: 0.58, y: 0.25, z: 0 };
  face[234] = { x: 0.38, y: 0.30, z: 0 };
  face[454] = { x: 0.62, y: 0.30, z: 0 };
  face[152] = { x: 0.50, y: 0.40, z: 0 };

  const pose = [];
  pose[11] = { x: 0.30, y: 0.60, z: 0, visibility: 0.99 };
  pose[12] = { x: 0.70, y: 0.60, z: 0, visibility: 0.99 };

  // shoulderDist = 400, midShoulderY = 600, neckBaseY = 600 - 400*0.16 = 536, y = 536 + (400 - 536)*0.10 = 522.4
  const poseRes = computeNecklacePlacement(face, 1000, 1000, { poseLandmarks: pose });
  assert.ok(Math.abs(poseRes.x - 500) < 1e-4);
  assert.ok(Math.abs(poseRes.y - 522.4) < 1e-4);
  assert.ok(Math.abs(poseRes.width - 192) < 1e-4);
  assert.equal(poseRes.anchorYRatio, 0.24);
  assert.equal(poseRes.usesPose, true);

  const offsetPoseRes = computeNecklacePlacement(face, 1000, 1000, {
    poseLandmarks: pose,
    offsetX: 0.1,
    offsetY: -0.05,
    config: { anchorY: 0.3, widthMul: 1.15 },
  });
  assert.ok(Math.abs(offsetPoseRes.x - 540) < 1e-4);
  assert.ok(Math.abs(offsetPoseRes.y - 502.4) < 1e-4);
  assert.ok(Math.abs(offsetPoseRes.width - 192 * 1.15) < 1e-4);
  assert.equal(offsetPoseRes.anchorYRatio, 0.3);

  const fallbackRes = computeNecklacePlacement(face, 1000, 1000, { poseLandmarks: null });
  const step0 = smoothNecklaceTransition(null, poseRes, 1000, 300);
  const stepStart = smoothNecklaceTransition(step0.state, fallbackRes, 1150, 300);
  const stepMid = smoothNecklaceTransition(stepStart.state, fallbackRes, 1300, 300);
  const stepEnd = smoothNecklaceTransition(stepMid.state, fallbackRes, 1450, 300);

  assert.ok(Math.abs(stepStart.placement.y - poseRes.y) < 1e-4);
  assert.ok(Math.abs(stepMid.placement.y - (poseRes.y + fallbackRes.y) * 0.5) < 1e-4);
  assert.ok(Math.abs(stepEnd.placement.y - fallbackRes.y) < 1e-4);
});
