import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEarringPlacements,
  computeNecklacePlacement,
  computeRingPlacement,
  computeBraceletPlacement,
  getStudioFallbackLandmarks,
  isBorderBackgroundPixel,
  smoothLandmarks,
} from './tryOnMath.js';

test('computeEarringPlacements positions earrings below cheek at earlobe level and mirrors right side', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-portrait');
  const res = computeEarringPlacements(landmarks, 1000, 1200);
  assert.ok(res);
  assert.equal(res.placements.length, 2);
  const [left, right] = res.placements;
  assert.equal(left.side, 'left');
  assert.equal(right.side, 'right');
  assert.equal(left.flipX, false);
  assert.equal(right.flipX, true);
  assert.ok(left.y > 516);
  assert.ok(right.y > 516);
  assert.ok(left.x < 340);
  assert.ok(right.x > 660);
});

test('computeEarringPlacements respects earSide toggle and side-profile yaw occlusion', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-portrait');
  const onlyLeft = computeEarringPlacements(landmarks, 1000, 1000, { earSide: 'left' });
  assert.equal(onlyLeft.placements.length, 1);
  assert.equal(onlyLeft.placements[0].side, 'left');

  const turned = landmarks.map((p) => ({ ...p }));
  turned[1] = { x: 0.65, y: 0.45 };
  const yawRes = computeEarringPlacements(turned, 1000, 1000);
  assert.equal(yawRes.placements.length, 1);
  assert.equal(yawRes.placements[0].side, 'left');
});

test('computeNecklacePlacement drops smoothly onto collarbone well below chin', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-portrait');
  const res = computeNecklacePlacement(landmarks, 1000, 1000);
  assert.ok(res);
  const chinY = landmarks[152].y * 1000;
  // Drop should sit meaningfully onto the collarbone (~0.56 * faceWidth below chin)
  assert.ok(res.y >= chinY + res.faceWidth * 0.5);
  assert.ok(res.width > res.faceWidth);
});

test('computeRingPlacement aligns perpendicular to vertical finger, computes fingerWidthPx, and tracks studio diagonal ring finger', () => {
  const verticalHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  verticalHand[5] = { x: 0.35, y: 0.7 };
  verticalHand[17] = { x: 0.65, y: 0.7 };
  verticalHand[13] = { x: 0.55, y: 0.7 };
  verticalHand[14] = { x: 0.55, y: 0.5 };

  const vRes = computeRingPlacement(verticalHand, 1000, 1000, 'ring');
  assert.ok(Math.abs(vRes.rotation) < 0.001);
  assert.ok(Math.abs(vRes.y - 596) < 5);
  assert.ok(vRes.fingerWidthPx > 0);
  assert.ok(vRes.width <= vRes.fingerWidthPx * 1.15);

  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  const angledRes = computeRingPlacement(landmarks, 1000, 1000, 'ring');
  assert.ok(Math.abs(angledRes.rotation) > 0.35);
});

test('computeBraceletPlacement positions cuff cleanly on bare wrist forearm perpendicular to hand axis', () => {
  const { landmarks } = getStudioFallbackLandmarks('studio-hand');
  const bRes = computeBraceletPlacement(landmarks, 1000, 1000);
  assert.ok(bRes);
  assert.ok(bRes.wristWidthPx > 0);
  assert.ok(bRes.y < 330);
  assert.ok(bRes.x > 660);
});

test('smoothLandmarks blends landmark coordinates smoothly toward target without NaN', () => {
  const a = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 0 }];
  const b = [{ x: 1, y: 0, z: 0.2 }, { x: 0, y: 1, z: 0.4 }];
  const smoothed = smoothLandmarks(a, b, 0.5);
  assert.equal(smoothed.length, 2);
  assert.ok(Math.abs(smoothed[0].x - 0.5) < 0.001);
  assert.ok(Math.abs(smoothed[1].x - 0.5) < 0.001);
  assert.ok(Math.abs(smoothed[0].z - 0.1) < 0.001);
});

test('isBorderBackgroundPixel matches cream/white backdrop pixels within tolerance and rejects deep emerald/gold', () => {
  assert.equal(isBorderBackgroundPixel(248, 242, 234, 250, 245, 238, 45), true);
  assert.equal(isBorderBackgroundPixel(15, 61, 51, 250, 245, 238, 45), false);
  assert.equal(isBorderBackgroundPixel(196, 152, 72, 250, 245, 238, 45), false);
});
